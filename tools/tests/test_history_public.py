"""Testes do histórico público — Etapa 4 · PR 17."""

import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from build_history_public import build  # noqa: E402
from history import record  # noqa: E402


def imovel(numero="1", preco=100000, desconto=50, uf="PE", lat=None, lng=None):
    return {"numeroImovel": numero, "uf": uf, "cidade": "RECIFE", "bairro": "CENTRO",
            "endereco": "RUA X", "precoVenda": preco, "valorAvaliacao": 200000,
            "percentualDesconto": desconto, "financiamento": "Sim", "descricao": "Casa",
            "modalidadeVenda": "Venda Online", "urlOficial": "https://x",
            "tipoImovel": "Casa", "areaTotal": None, "areaPrivativa": None,
            "areaTerreno": None, "quartos": 2, "vagas": 1, "lat": lat, "lng": lng}


def montar_dataset(tmp, colecao, imoveis):
    data_dir = os.path.join(tmp, f"data-{colecao}")
    os.makedirs(data_dir)
    with open(os.path.join(data_dir, "manifest.json"), "w") as f:
        json.dump([{"uf": "PE"}], f)
    with open(os.path.join(data_dir, "meta.json"), "w") as f:
        json.dump({"collectionId": colecao, "finishedAt": "2026-10-12T00:00:00Z"}, f)
    with open(os.path.join(data_dir, "PE.json"), "w") as f:
        json.dump(imoveis, f)
    return data_dir


class HistoricoPublicoTest(unittest.TestCase):
    def test_trilha_com_lacuna_e_removido_mantido(self):
        with tempfile.TemporaryDirectory() as tmp:
            hist = os.path.join(tmp, "hist")
            d1 = montar_dataset(tmp, "c1", [imovel("1", 100000, 50), imovel("2", 200000, 10)])
            record(d1, hist, "c1")
            d2 = montar_dataset(tmp, "c2", [imovel("1", 90000, 55)])
            record(d2, hist, "c2")

            public = build(hist)
            self.assertEqual(public["datasetRef"], "c2")
            self.assertEqual(len(public["collections"]), 2)

            t1 = public["properties"]["1"]
            self.assertEqual(t1["firstSeen"], "c1")
            self.assertEqual(t1["lastSeen"], "c2")
            self.assertEqual(t1["seen"], 2)
            self.assertEqual([o["price"] for o in t1["observations"]], [100000, 90000])

            # Removido em c2 mantém a trilha até a última observação.
            t2 = public["properties"]["2"]
            self.assertEqual(t2["lastSeen"], "c1")
            self.assertEqual(t2["seen"], 1)
            payload = json.dumps(public).lower()
            self.assertNotIn("vendido", payload)
            self.assertNotIn("vendida", payload)

    def test_idempotente_e_sem_geocodificacao(self):
        with tempfile.TemporaryDirectory() as tmp:
            hist = os.path.join(tmp, "hist")
            d1 = montar_dataset(tmp, "c1", [imovel("1", lat=-8.0, lng=-34.0)])
            record(d1, hist, "c1")
            antes = build(hist)
            depois = build(hist)
            self.assertEqual(antes, depois)
            obs = antes["properties"]["1"]["observations"][0]
            self.assertNotIn("lat", obs)
            self.assertNotIn("lng", obs)


if __name__ == "__main__":
    unittest.main()
