"""Publica o histórico de preços para o frontend — Etapa 4 · PR 17.

Lê `data/history/` (somente coletas aceitas) e gera
`frontend/public/data/historico.json`: trilha de observações por imóvel, com
período observado, origem e lacunas. Ausência em coleta válida é "não
observado", nunca "vendido"; imóveis removidos mantêm a trilha até a última
observação (reaparecimentos visíveis). Geocodificação nunca gera observação.

Uso:
  python3 tools/build_history_public.py
  (também executado ao fim de csv_to_json.py, após o registro do histórico)
"""

import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from data_contract import SCHEMA_VERSION  # noqa: E402
from history import load_index, load_items  # noqa: E402

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "frontend", "public", "data")
HISTORY_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "history")


def build(history_dir: str = HISTORY_DIR) -> dict:
    index = load_index(history_dir)
    collections = [
        {"c": c["collectionId"], "t": c.get("observedAt")}
        for c in index.get("collections", [])
    ]
    trails: dict[str, dict] = {}
    for entry in collections:
        items = load_items(history_dir, entry["c"])
        for pid, obs in items.items():
            trail = trails.get(pid)
            if trail is None:
                trail = {
                    "uf": obs.get("uf"),
                    "firstSeen": entry["c"],
                    "lastSeen": entry["c"],
                    "seen": 0,
                    "observations": [],
                }
                trails[pid] = trail
            trail["lastSeen"] = entry["c"]
            trail["seen"] += 1
            trail["observations"].append({
                "c": entry["c"],
                "price": obs.get("price"),
                "discount": obs.get("discount"),
            })
    return {
        "schemaVersion": SCHEMA_VERSION,
        "generatedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "datasetRef": collections[-1]["c"] if collections else None,
        "collections": collections,
        "properties": trails,
    }


def run():
    public = build()
    out_path = os.path.join(DATA_DIR, "historico.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(public, f, ensure_ascii=False)
    print(f"✅ historico.json: {len(public['properties'])} imóveis com trilha em {len(public['collections'])} coleta(s)")


if __name__ == "__main__":
    run()
