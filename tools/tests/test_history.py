"""Testes do histórico durável — Etapa 0b · PR 5."""

import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from history import (  # noqa: E402
    business_hash,
    load_items,
    observe,
    record,
)


def imovel(numero="1", preco=100000, desconto=50, lat=None, lng=None, **kw):
    base = {"numeroImovel": numero, "uf": "PE", "cidade": "RECIFE", "bairro": "CENTRO",
            "endereco": "RUA X", "precoVenda": preco, "valorAvaliacao": 200000,
            "percentualDesconto": desconto, "financiamento": "Sim", "descricao": "Casa",
            "modalidadeVenda": "Venda Online", "urlOficial": "https://x",
            "tipoImovel": "Casa", "areaTotal": None, "areaPrivativa": None,
            "areaTerreno": None, "quartos": 2, "vagas": 1, "lat": lat, "lng": lng}
    base.update(kw)
    return base


_SEQ = [0]


def montar_dataset(tmp, colecao, por_uf):
    _SEQ[0] += 1
    data_dir = os.path.join(tmp, f"data{_SEQ[0]}")
    os.makedirs(data_dir)
    total = sum(len(v) for v in por_uf.values())
    with open(os.path.join(data_dir, "manifest.json"), "w") as f:
        json.dump([{"uf": uf} for uf in por_uf], f)
    with open(os.path.join(data_dir, "meta.json"), "w") as f:
        json.dump({"collectionId": colecao, "finishedAt": "2026-10-12T00:00:00Z"}, f)
    for uf, imoveis in por_uf.items():
        with open(os.path.join(data_dir, f"{uf}.json"), "w") as f:
            json.dump(imoveis, f)
    return data_dir


class HistoricoTest(unittest.TestCase):
    def test_hash_ignora_coordenadas(self):
        a = imovel(lat=-8.0, lng=-34.0)
        b = imovel(lat=-9.0, lng=-35.0)
        self.assertEqual(observe(a)["hash"], observe(b)["hash"])
        self.assertEqual(business_hash(a), business_hash(b))

    def test_baseline_grava_checkpoint_e_delta_vazio(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = montar_dataset(tmp, "c1", {"PE": [imovel("1"), imovel("2")]})
            hist = os.path.join(tmp, "hist")
            result = record(data, hist)
            self.assertEqual(result["total"], 2)
            self.assertTrue(result["checkpoint"])
            self.assertTrue(os.path.exists(os.path.join(hist, "checkpoint-c1.json")))
            delta = json.load(open(os.path.join(hist, "changes-c1.json")))
            self.assertTrue(delta["baseline"])
            self.assertEqual(delta["new"], [])

    def test_diferenca_detecta_novos_removidos_e_alterados(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = montar_dataset(tmp, "c1", {"PE": [imovel("1"), imovel("2", preco=100)]})
            hist = os.path.join(tmp, "hist")
            record(data, hist)
            data2 = montar_dataset(tmp, "c2", {"PE": [imovel("1"), imovel("3"), imovel("2", preco=200)]})
            result = record(data2, hist, "c2")
            self.assertEqual((result["new"], result["removed"], result["changed"]), (1, 0, 1))
            # Ausência é "não observado", nunca "vendido".
            data3 = montar_dataset(tmp, "c3", {"PE": [imovel("1")]})
            result3 = record(data3, hist, "c3")
            delta3 = json.load(open(os.path.join(hist, "changes-c3.json")))
            self.assertEqual(result3["removed"], 2)
            self.assertNotIn("vendido", json.dumps(delta3).lower())

    def test_idempotencia_nao_duplica(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = montar_dataset(tmp, "c1", {"PE": [imovel("1")]})
            hist = os.path.join(tmp, "hist")
            record(data, hist)
            again = record(data, hist, "c1")
            self.assertTrue(again["idempotent"])
            index = json.load(open(os.path.join(hist, "index.json")))
            self.assertEqual(len(index["collections"]), 1)

    def test_reconstrucao_via_checkpoint_e_replay(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = montar_dataset(tmp, "c1", {"PE": [imovel("1"), imovel("2")]})
            hist = os.path.join(tmp, "hist")
            record(data, hist)
            data2 = montar_dataset(tmp, "c2", {"PE": [imovel("1", preco=150), imovel("3")]})
            record(data2, hist, "c2")
            rebuilt = load_items(hist, "c2")
            self.assertEqual(set(rebuilt), {"1", "2", "3"} - {"2"} | {"3"})
            self.assertEqual(rebuilt["1"]["price"], 150)
            rebuilt1 = load_items(hist, "c1")
            self.assertEqual(set(rebuilt1), {"1", "2"})

    def test_coleta_falha_nao_altera_historico(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = montar_dataset(tmp, "c1", {"PE": [imovel("1")]})
            hist = os.path.join(tmp, "hist")
            record(data, hist)
            antes = sorted(os.listdir(hist))
            # Dataset legado sem collectionId exige ID explícito: falha sem tocar o histórico.
            data_legado = montar_dataset(tmp, "cX", {"PE": [imovel("1")]})
            meta_path = os.path.join(data_legado, "meta.json")
            meta = json.load(open(meta_path))
            del meta["collectionId"]
            json.dump(meta, open(meta_path, "w"))
            with self.assertRaises(ValueError):
                record(data_legado, hist)
            self.assertEqual(sorted(os.listdir(hist)), antes)


if __name__ == "__main__":
    unittest.main()
