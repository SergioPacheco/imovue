"""Histórico durável de snapshots do catálogo — Etapa 0b · PR 5.

Cada coleta aceita gera observações idempotentes endereçadas por `collectionId`.
Ausência em coleta válida é "não observado nesta coleta", nunca "vendido";
ausência em coleta falha não altera presença (coleta falha nem chega aqui:
a promoção é bloqueada antes). Geocodificação nunca cria observação de preço:
o hash de negócio exclui lat/lng e campos `geo*`.

Layout em `data/history/` (versionado no git — cópia durável, não artefato
temporário de CI):
  index.json                  — coleções registradas + política de retenção
  changes-{collectionId}.json — delta compacto vs. coleção anterior
  checkpoint-{collectionId}.json — snapshot completo (baseline e a cada 12
                                   coleções; permite reconstruir qualquer ponto)

Uso:
  python3 tools/history.py [--collection-id ID] [--data-dir D] [--history-dir H]
  Sem --collection-id, usa meta.json:collectionId (falha em dataset legado).
"""

import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from data_contract import SCHEMA_VERSION  # noqa: E402

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "frontend", "public", "data")
HISTORY_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "history")

# Campos de negócio: tudo que caracteriza o anúncio, exceto enriquecimento
# geográfico (lat/lng/geo*) — geocodificar não cria observação de preço.
BUSINESS_FIELDS = [
    "numeroImovel", "uf", "cidade", "bairro", "endereco",
    "precoVenda", "valorAvaliacao", "percentualDesconto", "financiamento",
    "descricao", "modalidadeVenda", "urlOficial", "tipoImovel",
    "areaTotal", "areaPrivativa", "areaTerreno", "quartos", "vagas",
]

CHECKPOINT_EVERY = 12  # coleções entre checkpoints completos


def business_hash(imovel: dict) -> str:
    canonical = json.dumps(
        {k: imovel.get(k) for k in BUSINESS_FIELDS},
        ensure_ascii=False, sort_keys=True, separators=(",", ":"),
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:16]


def observe(imovel: dict) -> dict:
    return {
        "propertyId": str(imovel.get("numeroImovel") or "").strip(),
        "uf": imovel.get("uf"),
        "price": imovel.get("precoVenda"),
        "discount": imovel.get("percentualDesconto"),
        "source": "caixa-listas",
        # A fonte não informa data de atualização por registro; data de build
        # ou de geocodificação nunca equivale à atualização da fonte.
        "sourceUpdatedAt": None,
        "hash": business_hash(imovel),
    }


def snapshot_of(data_dir: str, collection_id: str | None = None) -> tuple:
    """Lê o dataset aceito. Retorna (collection_id, observed_at, items)."""
    with open(os.path.join(data_dir, "manifest.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    with open(os.path.join(data_dir, "meta.json"), encoding="utf-8") as f:
        meta = json.load(f)
    detected = meta.get("collectionId") or collection_id
    if not detected:
        raise ValueError("meta.json sem collectionId — informe --collection-id (dataset legado)")
    observed_at = meta.get("finishedAt") or meta.get("generatedAt")
    items = {}
    for entry in manifest:
        uf = entry["uf"]
        with open(os.path.join(data_dir, f"{uf}.json"), encoding="utf-8") as f:
            for im in json.load(f):
                obs = observe(im)
                if obs["propertyId"]:
                    items[obs["propertyId"]] = obs
    return detected, observed_at, items


def load_index(history_dir: str) -> dict:
    path = os.path.join(history_dir, "index.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    return {"schemaVersion": SCHEMA_VERSION, "retention": RETENTION_TEXT, "collections": []}


def load_items(history_dir: str, collection_id: str) -> dict:
    """Reconstrói os itens de uma coleção: checkpoint + replay de deltas."""
    index = load_index(history_dir)
    ids = [c["collectionId"] for c in index["collections"]]
    if collection_id not in ids:
        raise ValueError(f"coleção {collection_id} não registrada no histórico")
    # Checkpoint mais recente até a coleção alvo.
    base = None
    for c in index["collections"]:
        if c["collectionId"] > collection_id:
            break
        if c.get("checkpoint"):
            base = c["collectionId"]
    if base is None:
        raise ValueError(f"sem checkpoint para reconstruir {collection_id}")
    with open(os.path.join(history_dir, f"checkpoint-{base}.json"), encoding="utf-8") as f:
        items = {o["propertyId"]: o for o in json.load(f)["items"]}
    if base == collection_id:
        return items
    started = False
    for c in index["collections"]:
        if c["collectionId"] == base:
            started = True
            continue
        if not started:
            continue
        with open(os.path.join(history_dir, f"changes-{c['collectionId']}.json"), encoding="utf-8") as f:
            delta = json.load(f)
        for o in delta.get("new", []):
            items[o["propertyId"]] = o
        for r in delta.get("removed", []):
            items.pop(r["propertyId"], None)
        for ch in delta.get("changed", []):
            if ch["propertyId"] in items:
                items[ch["propertyId"]] = ch["after"]
        if c["collectionId"] == collection_id:
            break
    return items


def dump(obj: dict | list, path: str) -> None:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, sort_keys=True)


def record(data_dir: str = DATA_DIR, history_dir: str = HISTORY_DIR,
           collection_id: str | None = None) -> dict:
    """Registra a coleta aceita. Idempotente: reexecução verifica e não duplica."""
    os.makedirs(history_dir, exist_ok=True)
    detected, observed_at, items = snapshot_of(data_dir, collection_id)
    collection_id = collection_id or detected
    index = load_index(history_dir)
    index.setdefault("collections", [])

    if any(c["collectionId"] == collection_id for c in index["collections"]):
        # Reexecução idempotente: reconstrói e confere byte a byte.
        rebuilt = load_items(history_dir, collection_id)
        if rebuilt != items:
            raise ValueError(f"coleção {collection_id} já registrada com conteúdo divergente")
        return {"collectionId": collection_id, "idempotent": True, "total": len(items)}

    previous = index["collections"][-1]["collectionId"] if index["collections"] else None
    previous_items = load_items(history_dir, previous) if previous else {}

    new, removed, changed = [], [], []
    for pid, obs in items.items():
        prev = previous_items.get(pid)
        if prev is None:
            new.append(obs)
        elif prev["hash"] != obs["hash"]:
            changed.append({"propertyId": pid, "uf": obs["uf"], "before": prev, "after": obs})
    for pid, obs in previous_items.items():
        if pid not in items:
            # Não observado nesta coleta — nunca "vendido".
            removed.append({"propertyId": pid, "uf": obs["uf"], "lastSeen": previous})

    new.sort(key=lambda o: o["propertyId"])
    removed.sort(key=lambda o: o["propertyId"])
    changed.sort(key=lambda o: o["propertyId"])

    n = len(index["collections"])
    is_checkpoint = n == 0 or (n % CHECKPOINT_EVERY == 0)
    if previous is None:
        # Baseline: snapshot completo no checkpoint; delta só com contagens.
        dump({"schemaVersion": SCHEMA_VERSION, "collectionId": collection_id,
              "observedAt": observed_at, "items": sorted(items.values(), key=lambda o: o["propertyId"])},
             os.path.join(history_dir, f"checkpoint-{collection_id}.json"))
        delta: dict = {"schemaVersion": SCHEMA_VERSION, "collectionId": collection_id,
                       "previousCollectionId": None, "observedAt": observed_at,
                       "baseline": True, "counts": {"total": len(items)},
                       "new": [], "removed": [], "changed": []}
    else:
        delta = {"schemaVersion": SCHEMA_VERSION, "collectionId": collection_id,
                 "previousCollectionId": previous, "observedAt": observed_at,
                 "counts": {"total": len(items), "new": len(new),
                            "removed": len(removed), "changed": len(changed)},
                 "new": new, "removed": removed, "changed": changed}
        if is_checkpoint:
            dump({"schemaVersion": SCHEMA_VERSION, "collectionId": collection_id,
                  "observedAt": observed_at, "items": sorted(items.values(), key=lambda o: o["propertyId"])},
                 os.path.join(history_dir, f"checkpoint-{collection_id}.json"))
    dump(delta, os.path.join(history_dir, f"changes-{collection_id}.json"))

    index["collections"].append({
        "collectionId": collection_id, "observedAt": observed_at, "total": len(items),
        "new": len(items) if previous is None else len(new),
        "removed": 0 if previous is None else len(removed),
        "changed": 0 if previous is None else len(changed),
        "checkpoint": is_checkpoint,
    })
    index["retention"] = RETENTION_TEXT
    dump(index, os.path.join(history_dir, "index.json"))
    return {"collectionId": collection_id, "idempotent": False, "total": len(items),
            "new": len(new), "removed": len(removed), "changed": len(changed),
            "checkpoint": is_checkpoint}


RETENTION_TEXT = (
    "Reter deltas de 12 meses + checkpoints trimestrais; revisar quando "
    "data/history/ ultrapassar 50MB. Reconstrução: checkpoint + replay via "
    "tools/history.py. Geocodificação nunca gera observação."
)


def run():
    collection_id = None
    data_dir, history_dir = DATA_DIR, HISTORY_DIR
    args = sys.argv[1:]
    i = 0
    while i < len(args):
        if args[i] == "--collection-id":
            i += 1
            collection_id = args[i]
        elif args[i] == "--data-dir":
            i += 1
            data_dir = args[i]
        elif args[i] == "--history-dir":
            i += 1
            history_dir = args[i]
        i += 1
    result = record(data_dir, history_dir, collection_id)
    if result.get("idempotent"):
        print(f"✅ histórico: {result['collectionId']} já registrado e idêntico ({result['total']} observações)")
    else:
        print(f"✅ histórico: {result['collectionId']} — total {result['total']} "
              f"(+{result['new']} −{result['removed']} ~{result['changed']})"
              f"{' [checkpoint]' if result['checkpoint'] else ''}")


if __name__ == "__main__":
    run()
