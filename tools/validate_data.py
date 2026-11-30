"""Valida JSONs do catálogo antes de commitar ou publicar.

Etapa 0 · PR 4: valida TODOS os registros (não apenas o primeiro), IDs únicos
(dentro da UF e entre UFs), UF correspondente, tipos, preços finitos,
coordenadas em intervalo válido e consistência entre arquivos, totais,
manifesto, metadados e resumo nacional. Variações anormais de volume e
qualquer erro bloqueiam a promoção; o dataset anterior é preservado.

Uso:
  python tools/validate_data.py      # todas as UFs
  python tools/validate_data.py SP   # apenas SP
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from data_contract import (  # noqa: E402
    BASELINE_DATA,
    BASELINE_TOTAL,
    UFS_ESPERADAS,
    encontrar_duplicadas,
    validar_registro,
)

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "frontend", "public", "data")


def validar_diretorio(data_dir: str, uf_filter: str | None = None) -> list:
    """Retorna a lista de erros (vazia = válido). Avisos vão para stdout."""
    erros = []

    manifest_path = os.path.join(data_dir, "manifest.json")
    if not os.path.exists(manifest_path):
        return ["manifest.json não encontrado"]
    with open(manifest_path, encoding="utf-8") as f:
        try:
            manifest = json.load(f)
        except (json.JSONDecodeError, UnicodeDecodeError) as e:
            return [f"manifest.json corrompido — {e}"]
    if not isinstance(manifest, list) or not manifest:
        return ["manifest.json está vazio"]
    if any(not isinstance(entry, dict) or entry.get('uf') not in UFS_ESPERADAS for entry in manifest):
        return ['manifest.json contém UF/registro inválido']
    manifest_ufs = [entry['uf'] for entry in manifest]
    if len(set(manifest_ufs)) != len(manifest_ufs):
        erros.append('manifest.json contém UFs duplicadas')

    ufs = [e["uf"] for e in manifest]
    if uf_filter:
        if uf_filter not in ufs:
            return [f"UF {uf_filter} não consta no manifest"]
        ufs = [uf_filter]

    total = 0
    sem_preco = 0
    sem_coordenada = 0
    vistos_global: dict[str, str] = {}
    duplicadas_global: set[str] = set()

    for uf in ufs:
        json_path = os.path.join(data_dir, f"{uf}.json")
        if not os.path.exists(json_path):
            erros.append(f"{uf}: arquivo não encontrado")
            continue
        try:
            with open(json_path, encoding="utf-8") as f:
                data = json.load(f)
        except (json.JSONDecodeError, UnicodeDecodeError) as e:
            erros.append(f"{uf}: JSON corrompido — {e}")
            continue
        if not isinstance(data, list):
            erros.append(f"{uf}: JSON não é uma lista")
            continue
        if len(data) == 0:
            print(f"⚠️ {uf}: nenhum imóvel disponível na lista atual")

        for idx, im in enumerate(data):
            for erro in validar_registro(im, uf):
                erros.append(f"{uf}#{idx}: {erro}")
                break  # um erro por registro basta para bloquear
            if isinstance(im, dict):
                if im.get("precoVenda") is None:
                    sem_preco += 1
                if im.get("lat") is None or im.get("lng") is None:
                    sem_coordenada += 1
                numero = str(im.get("numeroImovel") or "").strip()
                if numero:
                    if numero in vistos_global and vistos_global[numero] != uf:
                        duplicadas_global.add(numero)
                    vistos_global.setdefault(numero, uf)

        for numero in encontrar_duplicadas(data):
            erros.append(f"{uf}: numeroImovel duplicado — {numero}")

        entry = next((e for e in manifest if e["uf"] == uf), {})
        if entry.get("total") != len(data):
            erros.append(f"{uf}: manifest total={entry.get('total')} diverge do arquivo ({len(data)})")
        total += len(data)

    if duplicadas_global:
        erros.append(f"IDs presentes em mais de uma UF: {sorted(duplicadas_global)[:10]}")

    if not uf_filter:
        if total == 0:
            erros.append("dataset inteiro está vazio")
        faltantes = [uf for uf in UFS_ESPERADAS if uf not in [e["uf"] for e in manifest]]
        if faltantes:
            erros.append(f"UFs ausentes do manifest: {', '.join(faltantes)}")

        meta_path = os.path.join(data_dir, "meta.json")
        if os.path.exists(meta_path):
            with open(meta_path, encoding="utf-8") as f:
                meta = json.load(f)
            if meta.get("total") != total:
                erros.append(f"meta total={meta.get('total')} diverge da soma dos arquivos ({total})")
            if meta.get("ufs") != len(manifest):
                erros.append(f"meta ufs={meta.get('ufs')} diverge do manifest ({len(manifest)})")
            if not meta.get("collectionId"):
                print("⚠️ meta.json sem collectionId (dataset legado, anterior à Etapa 0)")
            else:
                collection_id = meta['collectionId']
                for entry in manifest:
                    if entry.get('collectionId') != collection_id:
                        erros.append(f"{entry['uf']}: collectionId diverge do meta")
                    expected_status = 'ok' if entry.get('total', 0) else 'ok-zero'
                    if entry.get('status') != expected_status:
                        erros.append(f"{entry['uf']}: status diverge do total")
                results = meta.get('resultadosPorUf')
                if (not isinstance(results, list)
                        or any(not isinstance(result, dict) for result in results)
                        or sorted(result.get('uf', '') for result in results) != sorted(manifest_ufs)):
                    erros.append('meta resultadosPorUf não cobre as mesmas UFs do manifest')
                else:
                    for result in results:
                        entry = next(entry for entry in manifest if entry['uf'] == result['uf'])
                        if result.get('registros') != entry.get('total') or result.get('status') != entry.get('status'):
                            erros.append(f"meta resultadosPorUf {result['uf']}: total/status divergente")

        resumo_path = os.path.join(data_dir, "resumo-brasil.json")
        if os.path.exists(resumo_path):
            with open(resumo_path, encoding="utf-8") as f:
                resumo = json.load(f)
            if resumo.get("total") != total:
                erros.append(f"resumo-brasil total={resumo.get('total')} diverge dos arquivos ({total})")
            if resumo.get("ufs") != len(manifest):
                erros.append(f"resumo-brasil ufs={resumo.get('ufs')} diverge do manifest ({len(manifest)})")

        historico_path = os.path.join(data_dir, "historico.json")
        if os.path.exists(historico_path):
            try:
                with open(historico_path, encoding="utf-8") as f:
                    historico = json.load(f)
            except (json.JSONDecodeError, UnicodeDecodeError) as e:
                erros.append(f"historico.json corrompido — {e}")
                historico = None
            if historico is not None:
                colecoes = historico.get("collections", [])
                if not colecoes:
                    erros.append("historico.json sem coletas registradas")
                if os.path.exists(meta_path):
                    with open(meta_path, encoding="utf-8") as f:
                        meta_check = json.load(f)
                    if meta_check.get("collectionId") and historico.get("datasetRef") != meta_check.get("collectionId"):
                        erros.append(f"historico datasetRef={historico.get('datasetRef')} diverge da coleta aceita ({meta_check.get('collectionId')})")

        print(f"ℹ️ cobertura: {total} imóveis, {sem_preco} sem preço, "
              f"{sem_coordenada} sem coordenadas (baseline {BASELINE_TOTAL} em {BASELINE_DATA})")

    return erros


def run():
    uf_filter = None
    for arg in sys.argv[1:]:
        if len(arg) == 2:
            uf_filter = arg.upper()

    erros = validar_diretorio(DATA_DIR, uf_filter)
    if erros:
        print("❌ Validação FALHOU — commit/publicação abortados; dataset anterior preservado:")
        for e in erros:
            print(f"   • {e}")
        sys.exit(1)

    scope = uf_filter or "todas as UFs"
    print(f"✅ Validação OK — {scope}")


if __name__ == "__main__":
    run()
