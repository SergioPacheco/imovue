"""Contrato de dados do catálogo — Etapa 0 · PR 4 (`fix/data-publication`).

Módulo compartilhado por `csv_to_json.py`, `validate_data.py`, `geocode.py` e
`build_summaries.py`. Documentação do esquema: `docs/DADOS.md`.
"""

import math

SCHEMA_VERSION = 1

UFS_ESPERADAS = [
    "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA",
    "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN",
    "RO", "RR", "RS", "SC", "SE", "SP", "TO",
]

# Baseline registrado na Etapa 0 (coleta de 05/10/2026, snapshot local de
# 11/10/2026: 17.887 imóveis em 27 UFs, sem IDs duplicados nem preços ausentes
# na contagem executada). Limites iniciais de guarda de volume: a publicação é
# bloqueada se o total ficar abaixo de 50% do baseline — variação anormal exige
# revisão humana antes de promover. Reavaliar após as primeiras coletas.
BASELINE_TOTAL = 17887
BASELINE_DATA = "2026-10-05"
VARIACAO_MINIMA_TOTAL = 0.5

# Campos obrigatórios em todo registro. `financiamento`, áreas, quartos/vagas e
# coordenadas podem ser null (desconhecido) — ausência de valor nunca é negativa.
CAMPOS_OBRIGATORIOS = ["numeroImovel", "uf", "cidade", "precoVenda"]


def validar_registro(imovel: dict, uf_esperada: str) -> list:
    """Valida TODOS os registros (não apenas o primeiro). Retorna lista de erros."""
    erros = []
    if not isinstance(imovel, dict):
        return ["registro não é um objeto"]
    if not imovel.get("numeroImovel") or not str(imovel["numeroImovel"]).strip():
        erros.append("numeroImovel ausente ou vazio")
    if imovel.get("uf") != uf_esperada:
        erros.append(f"uf {imovel.get('uf')!r} diverge da UF do arquivo ({uf_esperada})")
    if not imovel.get("cidade") or not str(imovel.get("cidade")).strip():
        erros.append("cidade ausente ou vazia")
    for field in ('precoVenda', 'valorAvaliacao'):
        value = imovel.get(field)
        if value is not None and (isinstance(value, bool) or not isinstance(value, (int, float))
                                  or not math.isfinite(value) or value <= 0):
            erros.append(f"{field} inválido: {value!r}")
    desconto = imovel.get("percentualDesconto")
    if desconto is not None and (
        not isinstance(desconto, (int, float)) or not math.isfinite(desconto) or desconto < 0 or desconto > 100
    ):
        erros.append(f"percentualDesconto fora de 0–100: {desconto!r}")
    lat, lng = imovel.get("lat"), imovel.get("lng")
    if (lat is None) != (lng is None):
        erros.append("lat/lng parcialmente ausentes")
    for valor, nome, minimo, maximo in ((lat, "lat", -90, 90), (lng, "lng", -180, 180)):
        if valor is not None and (
            not isinstance(valor, (int, float)) or not math.isfinite(valor) or valor < minimo or valor > maximo
        ):
            erros.append(f"{nome} fora do intervalo [{minimo}, {maximo}]: {valor!r}")
    return erros


def encontrar_duplicadas(imoveis: list) -> list:
    """IDs duplicados dentro de uma lista (por UF)."""
    vistos = set()
    duplicadas = set()
    for im in imoveis:
        numero = (im.get("numeroImovel") or "").strip() if isinstance(im, dict) else ""
        if not numero:
            continue
        if numero in vistos:
            duplicadas.add(numero)
        vistos.add(numero)
    return sorted(duplicadas)
