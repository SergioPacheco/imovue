"""
Converte CSVs da Caixa em JSONs estáticos para o frontend.
Gera um arquivo por UF + manifest.json em frontend/public/data/

Etapa 0 · PR 4: publicação em staging isolado com promoção atômica após
validação. Coleta incompleta (UF ausente), CSV malformado ou variação anormal
de volume BLOQUEIAM a promoção e preservam integralmente o último dataset
aceito. Ver `docs/DADOS.md`.
"""

import csv
import json
import math
import os
import re
import shutil
import statistics
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from data_contract import (  # noqa: E402
    BASELINE_DATA,
    BASELINE_TOTAL,
    SCHEMA_VERSION,
    UFS_ESPERADAS,
    VARIACAO_MINIMA_TOTAL,
    encontrar_duplicadas,
    validar_registro,
)
from validate_data import validar_diretorio  # noqa: E402
from build_summaries import build as build_resumo  # noqa: E402
from history import record as record_history  # noqa: E402
from build_history_public import build as build_historico_publico  # noqa: E402

INPUT_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "listas")
OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "..", "frontend", "public", "data")
HISTORY_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "history")
STAGING_DIR = os.path.join(OUTPUT_DIR, ".staging")


class PublicacaoBloqueada(Exception):
    """Coleta rejeitada: staging descartado, dataset anterior preservado."""


def parse_decimal(val: str):
    """Parse valor monetário formato BR: 167.808,34 → 167808.34"""
    if not val or not val.strip():
        return None
    val = val.strip().replace(".", "").replace(",", ".")
    try:
        return float(val)
    except ValueError:
        return None


def parse_area(val: str):
    """Parse área da descrição (ponto é separador decimal): 8640.00 → 8640.0"""
    if not val or not val.strip():
        return None
    val = val.strip().replace(",", ".")
    try:
        return float(val)
    except ValueError:
        return None


def parse_percent(val: str):
    """Parse percentual: 64.97 ou 64,97 → 64.97"""
    if not val or not val.strip():
        return None
    val = val.strip().replace(",", ".")
    try:
        return float(val)
    except ValueError:
        return None


def parse_int(val: str):
    if not val or not val.strip():
        return None
    m = re.search(r"\d+", val.strip())
    return int(m.group()) if m else None


def normalizar_endereco(e: str) -> str:
    """Remove complementos (Apto, BL, LT, QD, PAV, VAGA, etc.) para facilitar geocodificação."""
    e = re.sub(r',\s*(Apto|APT|BL|BLOCO|LT|QD|QUADRA|SL|SALA|COND|TORRE|TR|PAV|PV|VG|VAGA|BOX|CS|CASA|RES|LOT|SETOR|ÁREA|AREA|UND|UNID)\.?\s*[^,]*', '', e, flags=re.I)
    e = re.sub(r',?\s*N\.\s*(00|SN|S/N[º°]?)\b', '', e, flags=re.I)
    e = re.sub(r'\bN\.\s*', '', e)
    e = re.sub(r'\b(LT|QD|LOT|LOTE|QUADRA)\s*[\w\d\-/]+', '', e, flags=re.I)
    e = re.sub(r'\b(PAV|PV|PAVIMENTO|VG|VAGA|BOX|TORRE|BL|BLOCO)\s*[\w\d\-/]*', '', e, flags=re.I)
    e = re.sub(r'\d+º\s*(PAV|ANDAR)?', '', e, flags=re.I)
    e = re.sub(r',\s*,', ',', e)
    e = re.sub(r',\s*$', '', e)
    e = re.sub(r'^\s*,', '', e)
    e = re.sub(r'\s{2,}', ' ', e)
    return e.strip()


def extract_fields(descricao: str):
    """Extrai tipo, áreas, quartos e vagas da descrição."""
    tipo = None
    area_total = None
    area_privativa = None
    area_terreno = None
    quartos = None
    vagas = None

    if descricao:
        # Tipo é a primeira palavra antes da vírgula
        m = re.match(r"^([^,]+)", descricao)
        if m:
            tipo = m.group(1).strip()

        m = re.search(r"([\d.,]+)\s*de\s*[áa]rea\s*total", descricao)
        if m:
            v = parse_area(m.group(1))
            area_total = v if v and v > 0 else None

        m = re.search(r"([\d.,]+)\s*de\s*[áa]rea\s*privativa", descricao)
        if m:
            v = parse_area(m.group(1))
            area_privativa = v if v and v > 0 else None

        m = re.search(r"([\d.,]+)\s*de\s*[áa]rea\s*do\s*terreno", descricao)
        if m:
            v = parse_area(m.group(1))
            area_terreno = v if v and v > 0 else None

        m = re.search(r"(\d+)\s*qto", descricao)
        if m:
            quartos = int(m.group(1))

        m = re.search(r"(\d+)\s*vaga", descricao)
        if m:
            vagas = int(m.group(1))

    return tipo, area_total, area_privativa, area_terreno, quartos, vagas


def parse_csv(filepath: str, uf: str) -> list[dict]:
    imoveis = []
    with open(filepath, "r", encoding="latin-1") as f:
        # Pula linha de título
        lines = f.readlines()

    # Encontra linha de cabeçalho
    header_idx = None
    for i, line in enumerate(lines):
        if "Nº do imóvel" in line or "N\xba do im" in line or "imovel" in line.lower():
            header_idx = i
            break

    if header_idx is None:
        raise PublicacaoBloqueada(f"{uf}: cabeçalho não encontrado em {filepath} (CSV malformado)")

    reader = csv.reader(lines[header_idx:], delimiter=";")
    headers = next(reader)  # cabeçalho
    # Detecta se tem coluna "Financiamento" (12 cols) ou não (11 cols)
    has_financiamento = len(headers) >= 12

    for row in reader:
        if len(row) < 10 or not row[0].strip():
            continue

        numero = row[0].strip()

        if has_financiamento:
            preco = parse_decimal(row[5])
            avaliacao = parse_decimal(row[6])
            desconto_raw = parse_percent(row[7])
            financiamento = row[8].strip() if row[8].strip() else None
            descricao = row[9].strip()
            modalidade = row[10].strip() if len(row) > 10 else ""
            url = row[11].strip() if len(row) > 11 else ""
        else:
            preco = parse_decimal(row[5])
            avaliacao = parse_decimal(row[6])
            desconto_raw = parse_percent(row[7])
            financiamento = None
            descricao = row[8].strip()
            modalidade = row[9].strip() if len(row) > 9 else ""
            url = row[10].strip() if len(row) > 10 else ""

        tipo, area_total, area_priv, area_terreno, quartos, vagas = extract_fields(descricao)

        desconto = desconto_raw
        if desconto is None and preco and avaliacao and avaliacao > 0:
            desconto = round(((avaliacao - preco) / avaliacao) * 100, 2)
        if desconto is not None and (desconto < 0 or desconto > 100):
            desconto = None

        if not url.startswith("http"):
            url = f"https://venda-imoveis.caixa.gov.br/sistema/detalhe-imovel.asp?hdnimovel={numero}"

        imoveis.append({
            "numeroImovel": numero,
            "uf": uf,
            "cidade": row[2].strip(),
            "bairro": row[3].strip(),
            "endereco": normalizar_endereco(row[4].strip()),
            "precoVenda": preco,
            "valorAvaliacao": avaliacao,
            "percentualDesconto": desconto,
            "financiamento": financiamento,
            "descricao": descricao,
            "modalidadeVenda": modalidade,
            "urlOficial": url,
            "tipoImovel": tipo,
            "areaTotal": area_total,
            "areaPrivativa": area_priv,
            "areaTerreno": area_terreno,
            "quartos": quartos,
            "vagas": vagas,
            "lat": None,
            "lng": None,
        })

    return imoveis


def calcular_valor_m2(imovel: dict) -> float | None:
    """Calcula valor/m² usando área disponível (privativa > terreno > total)."""
    preco = imovel.get("precoVenda")
    if not preco or preco <= 0:
        return None
    area = imovel.get("areaPrivativa") or imovel.get("areaTerreno") or imovel.get("areaTotal")
    if not area or area <= 0:
        return None
    return preco / area


def gerar_estatisticas_bairros(todos_imoveis: dict[str, list[dict]], out_dir: str = OUTPUT_DIR):
    """Gera estatisticas_bairros.json com mediana de valor/m² por cidade+bairro."""
    stats = {}

    for uf, imoveis in todos_imoveis.items():
        # Agrupa por cidade+bairro
        grupos: dict[str, dict[str, list[float]]] = {}
        for im in imoveis:
            vm2 = calcular_valor_m2(im)
            if vm2 is None:
                continue
            cidade = im["cidade"]
            bairro = im["bairro"]
            grupos.setdefault(cidade, {}).setdefault(bairro, []).append(vm2)

        uf_stats = {}
        for cidade, bairros in grupos.items():
            cidade_stats = {}
            for bairro, valores in bairros.items():
                if len(valores) < 2:
                    continue  # precisa de pelo menos 2 imóveis para comparação
                cidade_stats[bairro] = {
                    "medianaM2": round(statistics.median(valores), 2),
                    "total": len(valores),
                }
            if cidade_stats:
                uf_stats[cidade] = cidade_stats
        if uf_stats:
            stats[uf] = uf_stats

    out_path = os.path.join(out_dir, "estatisticas_bairros.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False)

    total_bairros = sum(len(cidades) for uf in stats.values() for cidades in uf.values())
    print(f"\n📊 Estatísticas de bairro: {total_bairros} bairros com dados suficientes")


def carregar_coordenadas_vigentes() -> dict:
    """Carry-over: preserva lat/lng (+nível/origem) do dataset aceito por ID estável.

    A regeneração semanal não apaga o enriquecimento geográfico; a geocodificação
    diária preenche apenas o que falta. Mudanças de lat/lng nunca alteram preço,
    presença ou disponibilidade (ver `geocode.py`).
    """
    coords = {}
    for uf in UFS_ESPERADAS:
        path = os.path.join(OUTPUT_DIR, f"{uf}.json")
        if not os.path.exists(path):
            continue
        try:
            with open(path, encoding="utf-8") as f:
                data = json.load(f)
        except (json.JSONDecodeError, UnicodeDecodeError):
            continue
        for im in data:
            if not isinstance(im, dict):
                continue
            lat, lng = im.get("lat"), im.get("lng")
            if isinstance(lat, (int, float)) and isinstance(lng, (int, float)):
                if math.isfinite(lat) and math.isfinite(lng):
                    coords[(uf, str(im.get("numeroImovel") or "").strip())] = {
                        "lat": lat,
                        "lng": lng,
                        "geoNivel": im.get("geoNivel"),
                        "geoOrigem": im.get("geoOrigem"),
                        "geoAtualizadoEm": im.get("geoAtualizadoEm"),
                    }
    return coords


def aplicar_carry_over(imoveis: list, uf: str, coords: dict) -> int:
    reaproveitados = 0
    for im in imoveis:
        hit = coords.get((uf, str(im.get("numeroImovel") or "").strip()))
        if hit:
            im["lat"], im["lng"] = hit["lat"], hit["lng"]
            for campo in ("geoNivel", "geoOrigem", "geoAtualizadoEm"):
                if hit.get(campo) is not None:
                    im[campo] = hit[campo]
            reaproveitados += 1
    return reaproveitados


def run():
    started = datetime.now(timezone.utc).replace(microsecond=0)
    collection_id = started.strftime("coleta-%Y%m%dT%H%M%SZ")

    if not os.path.isdir(INPUT_DIR):
        print(f"❌ Diretório de CSVs não encontrado: {INPUT_DIR}")
        sys.exit(1)

    # Política de publicação: exige as 27 UFs na mesma coleta. CSV ausente
    # (download falhou) bloqueia a promoção; o dataset anterior é preservado.
    csvs_por_uf = {}
    for filename in sorted(os.listdir(INPUT_DIR)):
        if not filename.endswith(".csv"):
            continue
        m = re.search(r"Lista_imoveis_(\w{2})\.csv", filename)
        if m:
            csvs_por_uf[m.group(1)] = os.path.join(INPUT_DIR, filename)
    ausentes = [uf for uf in UFS_ESPERADAS if uf not in csvs_por_uf]
    if ausentes:
        print(f"❌ Publicação BLOQUEADA — CSVs ausentes: {', '.join(ausentes)}")
        print("   Dataset anterior preservado. Publicação parcial por UF exige contrato próprio.")
        sys.exit(1)

    if os.path.isdir(STAGING_DIR):
        shutil.rmtree(STAGING_DIR)
    os.makedirs(STAGING_DIR)
    coords_vigentes = carregar_coordenadas_vigentes()

    try:
        manifest = []
        resultados = []
        total_geral = 0
        todos_imoveis: dict[str, list[dict]] = {}

        print(f"📊 Convertendo {len(csvs_por_uf)} CSVs → staging ({collection_id})")
        print("=" * 40)

        for uf in UFS_ESPERADAS:
            filepath = csvs_por_uf[uf]
            imoveis = parse_csv(filepath, uf)
            if not imoveis:
                print(f"  ⚠️ {uf}: cabeçalho válido, nenhum registro — UF sem oferta nesta coleta")
            reaproveitados = aplicar_carry_over(imoveis, uf, coords_vigentes)

            for idx, im in enumerate(imoveis):
                erros = validar_registro(im, uf)
                if erros:
                    raise PublicacaoBloqueada(f"{uf}#{idx}: {'; '.join(erros)}")
            for numero in encontrar_duplicadas(imoveis):
                raise PublicacaoBloqueada(f"{uf}: numeroImovel duplicado — {numero}")

            with open(os.path.join(STAGING_DIR, f"{uf}.json"), "w", encoding="utf-8") as f:
                json.dump(imoveis, f, ensure_ascii=False)
            todos_imoveis[uf] = imoveis

            precos = [i["precoVenda"] for i in imoveis if i["precoVenda"]]
            descontos = [i["percentualDesconto"] for i in imoveis if i["percentualDesconto"] and 0 < i["percentualDesconto"] <= 100]
            financiaveis = sum(1 for i in imoveis if i.get("financiamento") == "Sim")
            altos = sum(1 for i in imoveis if (i["percentualDesconto"] or 0) >= 30)

            status = "ok" if imoveis else "ok-zero"
            manifest.append({
                "uf": uf,
                "total": len(imoveis),
                "precoMedio": round(sum(precos) / len(precos)) if precos else 0,
                "descontoMedio": round(sum(descontos) / len(descontos), 1) if descontos else 0,
                "maiorDesconto": round(max(descontos), 1) if descontos else 0,
                "financiaveis": financiaveis,
                "altosDescontos": altos,
                "collectionId": collection_id,
                "status": status,
            })
            resultados.append({"uf": uf, "registros": len(imoveis), "status": status,
                               "coordenadasReaproveitadas": reaproveitados})
            total_geral += len(imoveis)
            print(f"  {uf}: {len(imoveis)} imóveis ({reaproveitados} com coordenadas reaproveitadas)")

        # Guarda de volume: variação anormal bloqueia até revisão humana.
        if total_geral == 0:
            raise PublicacaoBloqueada("dataset inteiro está vazio")
        if total_geral < BASELINE_TOTAL * VARIACAO_MINIMA_TOTAL:
            raise PublicacaoBloqueada(
                f"volume anormal: {total_geral} imóveis (< {int(VARIACAO_MINIMA_TOTAL * 100)}% do baseline "
                f"{BASELINE_TOTAL} de {BASELINE_DATA}) — revisar antes de publicar")

        finished = datetime.now(timezone.utc).replace(microsecond=0)
        with open(os.path.join(STAGING_DIR, "manifest.json"), "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False)
        with open(os.path.join(STAGING_DIR, "meta.json"), "w", encoding="utf-8") as f:
            json.dump({
                "collectionId": collection_id,
                "schemaVersion": SCHEMA_VERSION,
                "startedAt": started.isoformat().replace("+00:00", "Z"),
                "finishedAt": finished.isoformat().replace("+00:00", "Z"),
                "generatedAt": finished.isoformat().replace("+00:00", "Z"),
                "total": total_geral,
                "ufs": len(manifest),
                "resultadosPorUf": resultados,
                "baseline": {"total": BASELINE_TOTAL, "data": BASELINE_DATA},
                "fonte": "listas públicas de venda de imóveis da Caixa (CSV por UF)",
            }, f, ensure_ascii=False, indent=2)

        gerar_estatisticas_bairros(todos_imoveis, STAGING_DIR)
        resumo = build_resumo(STAGING_DIR)

        erros = validar_diretorio(STAGING_DIR)
        if erros:
            raise PublicacaoBloqueada("validação do staging reprovou:\n  • " + "\n  • ".join(erros))

        # Histórico durável (Etapa 0b): só coletas aceitas geram observações.
        # Falha aqui também bloqueia a promoção.
        try:
            hist = record_history(STAGING_DIR, HISTORY_DIR, collection_id)
        except Exception as e:
            raise PublicacaoBloqueada(f"histórico rejeitado — {e}")
        print(f"📚 histórico: {hist['collectionId']} — total {hist['total']}"
              + ("" if hist.get("idempotent") else f" (+{hist['new']} −{hist['removed']} ~{hist['changed']})"))
        build_historico_publico()
        print("📚 historico.json público atualizado")

        for filename in sorted(os.listdir(STAGING_DIR)):
            os.replace(os.path.join(STAGING_DIR, filename), os.path.join(OUTPUT_DIR, filename))
        shutil.rmtree(STAGING_DIR, ignore_errors=True)

        print(f"\n✅ Publicado: {total_geral} imóveis em {len(manifest)} UFs ({collection_id})")
        print(f"📁 Output: {os.path.abspath(OUTPUT_DIR)}/")
        print(f"📊 Resumo nacional: {resumo['total']} imóveis, "
              f"{resumo['comLocalizacao']} com localização, {resumo['semLocalizacao']} sem")

    except PublicacaoBloqueada as e:
        shutil.rmtree(STAGING_DIR, ignore_errors=True)
        print(f"❌ Publicação BLOQUEADA — {e}")
        print("   Staging descartado; último dataset aceito preservado.")
        sys.exit(1)


if __name__ == "__main__":
    run()
