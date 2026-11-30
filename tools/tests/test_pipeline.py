"""Testes do pipeline de dados com fixtures locais (sem download real da Caixa).

Etapa 0 · PR 1 (`ci/frontend-baseline`). Executado no CI via:
  python -m unittest discover -s tools/tests -v
"""

import importlib.util
import os
import sys
import unittest

TOOLS_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_module(name):
    path = os.path.join(TOOLS_DIR, f"{name}.py")
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


csv_to_json = load_module("csv_to_json")


class ParseTest(unittest.TestCase):
    def test_parse_decimal_formato_br(self):
        self.assertAlmostEqual(csv_to_json.parse_decimal("167.808,34"), 167808.34)
        self.assertAlmostEqual(csv_to_json.parse_decimal("250000"), 250000.0)

    def test_parse_decimal_vazio_e_invalido(self):
        self.assertIsNone(csv_to_json.parse_decimal(""))
        self.assertIsNone(csv_to_json.parse_decimal("   "))
        self.assertIsNone(csv_to_json.parse_decimal("abc"))

    def test_parse_percent_aceita_virgula_e_ponto(self):
        self.assertAlmostEqual(csv_to_json.parse_percent("64,97"), 64.97)
        self.assertAlmostEqual(csv_to_json.parse_percent("64.97"), 64.97)
        self.assertIsNone(csv_to_json.parse_percent(""))

    def test_parse_int_extraido_primeiro_numero(self):
        self.assertEqual(csv_to_json.parse_int("2 qto(s)"), 2)
        self.assertIsNone(csv_to_json.parse_int(""))
        self.assertIsNone(csv_to_json.parse_int("sem numero"))

    def test_parse_area_ponto_decimal(self):
        self.assertAlmostEqual(csv_to_json.parse_area("8640.00"), 8640.0)
        self.assertIsNone(csv_to_json.parse_area(""))


class ExtractFieldsTest(unittest.TestCase):
    def test_extrai_tipo_areas_quartos_vagas(self):
        descricao = "Apartamento, 72.50 de área privativa, 2 qto(s), 1 vaga(s)."
        tipo, total, priv, terreno, quartos, vagas = csv_to_json.extract_fields(descricao)
        self.assertEqual(tipo, "Apartamento")
        self.assertAlmostEqual(priv or 0, 72.5)
        self.assertEqual(quartos, 2)
        self.assertEqual(vagas, 1)
        self.assertIsNone(total)
        self.assertIsNone(terreno)

    def test_descricao_vazia_nao_quebra(self):
        self.assertEqual(
            csv_to_json.extract_fields(""),
            (None, None, None, None, None, None),
        )

    def test_area_zero_e_negativa_sao_descartadas(self):
        _, total, _, _, _, _ = csv_to_json.extract_fields("Casa, 0.00 de área total, 3 qto(s).")
        self.assertIsNone(total)


class ValorM2Test(unittest.TestCase):
    def test_prefere_privativa_sobre_total(self):
        imovel = {"precoVenda": 200000, "areaPrivativa": 100, "areaTerreno": 200, "areaTotal": 300}
        self.assertAlmostEqual(csv_to_json.calcular_valor_m2(imovel) or 0, 2000.0)

    def test_sem_area_ou_preco_retorna_none(self):
        self.assertIsNone(csv_to_json.calcular_valor_m2({"precoVenda": None, "areaPrivativa": 50}))
        self.assertIsNone(csv_to_json.calcular_valor_m2({"precoVenda": 100000, "areaPrivativa": None}))
        self.assertIsNone(csv_to_json.calcular_valor_m2({"precoVenda": 0, "areaPrivativa": 50}))


if __name__ == "__main__":
    unittest.main()
