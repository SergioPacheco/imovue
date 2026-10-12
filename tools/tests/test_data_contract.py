"""Testes do contrato de dados — Etapa 0 · PR 4.

Executado no CI via: python -m unittest discover -s tools/tests -v
"""

import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from data_contract import (  # noqa: E402
    UFS_ESPERADAS,
    encontrar_duplicadas,
    validar_registro,
)


class ContratoTest(unittest.TestCase):
    def test_27_ufs_esperadas(self):
        self.assertEqual(len(UFS_ESPERADAS), 27)
        self.assertIn("SP", UFS_ESPERADAS)

    def test_registro_valido_passa(self):
        im = {"numeroImovel": "123", "uf": "SP", "cidade": "SÃO PAULO",
              "precoVenda": 200000, "percentualDesconto": 30,
              "lat": -23.5, "lng": -46.6}
        self.assertEqual(validar_registro(im, "SP"), [])

    def test_valida_todos_os_campos_criticos(self):
        im = {"numeroImovel": "", "uf": "RJ", "cidade": "",
              "precoVenda": -10, "percentualDesconto": 150,
              "lat": 999, "lng": None}
        erros = validar_registro(im, "SP")
        self.assertTrue(any("numeroImovel" in e for e in erros))
        self.assertTrue(any("diverge" in e for e in erros))
        self.assertTrue(any("cidade" in e for e in erros))
        self.assertTrue(any("precoVenda" in e for e in erros))
        self.assertTrue(any("percentualDesconto" in e for e in erros))
        self.assertTrue(any("lat/lng" in e for e in erros))

    def test_nulos_sao_desconhecidos_validos(self):
        im = {"numeroImovel": "1", "uf": "SP", "cidade": "X",
              "precoVenda": None, "percentualDesconto": None,
              "lat": None, "lng": None}
        self.assertEqual(validar_registro(im, "SP"), [])

    def test_encontra_duplicadas(self):
        imoveis = [{"numeroImovel": "1"}, {"numeroImovel": "2"}, {"numeroImovel": "1"}]
        self.assertEqual(encontrar_duplicadas(imoveis), ["1"])
        self.assertEqual(encontrar_duplicadas([{"numeroImovel": "1"}]), [])


class ResumoTest(unittest.TestCase):
    def test_resumo_agrega_totais_e_cobertura(self):
        from build_summaries import resumir_uf
        imoveis = [
            {"precoVenda": 100000, "percentualDesconto": 50, "financiamento": "Sim", "lat": -8.0, "lng": -34.0},
            {"precoVenda": 200000, "percentualDesconto": None, "financiamento": None, "lat": None, "lng": None},
        ]
        resumo = resumir_uf("PE", imoveis)
        self.assertEqual(resumo["total"], 2)
        self.assertEqual(resumo["comLocalizacao"], 1)
        self.assertEqual(resumo["semLocalizacao"], 1)
        self.assertEqual(resumo["precoMedio"], 150000)
        self.assertEqual(resumo["financiaveis"], 1)


class PublicacaoBloqueadaTest(unittest.TestCase):
    def test_csv_malformado_sem_cabecalho_bloqueia(self):
        import csv_to_json
        with tempfile.NamedTemporaryFile("w", suffix=".csv", delete=False) as f:
            f.write("lixo sem cabecalho\n1;2;3\n")
            path = f.name
        try:
            with self.assertRaises(csv_to_json.PublicacaoBloqueada):
                csv_to_json.parse_csv(path, "SP")
        finally:
            os.unlink(path)

    def test_carry_over_preserva_coordenadas_por_id(self):
        import csv_to_json
        coords = {("SP", "42"): {"lat": -23.0, "lng": -46.0, "geoNivel": "cidade",
                                 "geoOrigem": "ibge-municipios", "geoAtualizadoEm": "2026-10-01T00:00:00Z"}}
        imoveis = [{"numeroImovel": "42", "lat": None, "lng": None}, {"numeroImovel": "43", "lat": None, "lng": None}]
        self.assertEqual(csv_to_json.aplicar_carry_over(imoveis, "SP", coords), 1)
        self.assertEqual((imoveis[0]["lat"], imoveis[0]["lng"]), (-23.0, -46.0))
        self.assertEqual(imoveis[0]["geoNivel"], "cidade")
        self.assertIsNone(imoveis[1]["lat"])


if __name__ == "__main__":
    unittest.main()
