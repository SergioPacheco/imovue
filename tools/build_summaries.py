"""Gera resumos leves por UF e nacional junto ao dataset aceito.

Etapa 0 · PR 4. A visão nacional do Explorer consome `resumo-brasil.json`
sem baixar todos os detalhes na entrada. O resumo é identificado pelo mesmo
`collectionId` do dataset; detalhes continuam carregados por UF/região.

Uso:
  python3 tools/build_summaries.py
"""

import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from data_contract import SCHEMA_VERSION, UFS_ESPERADAS  # noqa: E402

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "frontend", "public", "data")


def _tem_coordenada(im: dict) -> bool:
    lat, lng = im.get("lat"), im.get("lng")
    return (
        isinstance(lat, (int, float)) and isinstance(lng, (int, float))
        and lat == lat and lng == lng  # finitos
    )


def resumir_uf(uf: str, imoveis: list) -> dict:
    precos = [i["precoVenda"] for i in imoveis if isinstance(i.get("precoVenda"), (int, float))]
    descontos = [
        i["percentualDesconto"] for i in imoveis
        if isinstance(i.get("percentualDesconto"), (int, float)) and 0 < i["percentualDesconto"] <= 100
    ]
    com_localizacao = sum(1 for i in imoveis if _tem_coordenada(i))
    return {
        "uf": uf,
        "total": len(imoveis),
        "comLocalizacao": com_localizacao,
        "semLocalizacao": len(imoveis) - com_localizacao,
        "precoMedio": round(sum(precos) / len(precos)) if precos else 0,
        "descontoMedio": round(sum(descontos) / len(descontos), 1) if descontos else 0,
        "maiorDesconto": round(max(descontos), 1) if descontos else 0,
        "financiaveis": sum(1 for i in imoveis if i.get("financiamento") == "Sim"),
        "altosDescontos": sum(1 for i in imoveis if isinstance(i.get("percentualDesconto"), (int, float)) and i["percentualDesconto"] >= 30),
    }


def build(data_dir: str = DATA_DIR) -> dict:
    manifest_path = os.path.join(data_dir, "manifest.json")
    with open(manifest_path, encoding="utf-8") as f:
        manifest = json.load(f)
    meta_path = os.path.join(data_dir, "meta.json")
    dataset_ref = None
    if os.path.exists(meta_path):
        with open(meta_path, encoding="utf-8") as f:
            meta = json.load(f)
        dataset_ref = meta.get("collectionId") or meta.get("generatedAt")

    por_uf = []
    for entry in manifest:
        uf = entry["uf"]
        path = os.path.join(data_dir, f"{uf}.json")
        with open(path, encoding="utf-8") as f:
            imoveis = json.load(f)
        por_uf.append(resumir_uf(uf, imoveis))

    resumo = {
        "schemaVersion": SCHEMA_VERSION,
        "datasetRef": dataset_ref,
        "generatedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "total": sum(r["total"] for r in por_uf),
        "ufs": len(por_uf),
        "comLocalizacao": sum(r["comLocalizacao"] for r in por_uf),
        "semLocalizacao": sum(r["semLocalizacao"] for r in por_uf),
        "porUf": por_uf,
    }
    out_path = os.path.join(data_dir, "resumo-brasil.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(resumo, f, ensure_ascii=False)
    return resumo


def run():
    resumo = build()
    print(f"✅ resumo-brasil.json: {resumo['total']} imóveis em {resumo['ufs']} UFs "
          f"({resumo['comLocalizacao']} com localização, {resumo['semLocalizacao']} sem)")


if __name__ == "__main__":
    run()
