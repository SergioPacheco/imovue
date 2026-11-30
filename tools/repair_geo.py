"""
Repara pins envenenados por homônimo do Nominatim (uso único, 2026-10-13).

Diagnóstico: 76 grupos bairro|cidade|UF com ponto a +60 km da sede do
município — ex.: "CENTRO, PILAR/AL" em SP, "CACHOEIRINHA/CACHOEIRINHA/TO" no
RS. Causa: `geocode_bairro("Centro", cidade, uf)` devolve bairro homônimo de
outra cidade/UF e o ponto errado era aplicado a todo o grupo (e ao cache).
No `/mapa` por UF, esses outliers deslocavam pins para outro estado e o
enquadramento abria para o Brasil inteiro ("posição errada").

Reparo (sem rede Nominatim, só tabela IBGE + centroides):
  1. todo registro posicionado que contradiz a sede do município
     (`hit_compativel == False`) volta ao centroide IBGE com
     `geoNivel=cidade`, `geoOrigem=ibge-municipios` — precisão declarada,
     sem inventar bairro;
  2. chaves envenenadas são expurgadas dos caches
     (`tools/.geocode_cache*.json`) para a próxima coleta reconsultar com o
     guard de `geocode.py`;
  3. `resumo-brasil.json` é reconstruído (contagens por UF não mudam, só
     posições).

Sem centroide de referência, o ponto é preservado (nunca removemos posição
por falta de referência, só por contradição com ela). Preço, presença,
disponibilidade e histórico não são tocados — lat/lng não entram no hash.

Uso:
  python tools/repair_geo.py --dry-run   # só relata, sem escrever
  python tools/repair_geo.py             # repara dados + caches + resumo
"""

import glob
import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_summaries import build as build_resumo  # noqa: E402
from geocode import (  # noqa: E402
    DATA_DIR,
    hit_compativel,
    load_city_lookup,
    normalizar,
)

CACHE_GLOB = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".geocode_cache*.json")


def reparar_registros(data: list, city_lookup: dict, agora: str) -> tuple[int, list]:
    """Aplica o centroide a registros que contradizem a sede. Só escreve
    lat/lng/nivel/origem/atualizadoEm; nunca toca em preço, presença,
    disponibilidade ou histórico. Retorna (n_reparados, grupos)."""
    reparados = 0
    grupos: dict[str, int] = {}
    for im in data:
        lat, lng = im.get("lat"), im.get("lng")
        if lat is None or lng is None:
            continue
        cidade = im.get("cidade", "") or ""
        uf = im.get("uf", "") or ""
        if hit_compativel(lat, lng, cidade, uf, city_lookup):
            continue
        centro = city_lookup.get(f"{normalizar(cidade)}|{uf}")
        if centro is None:  # sem referência: preserva
            continue
        im["lat"], im["lng"] = centro
        im["geoNivel"] = "cidade"
        im["geoOrigem"] = "ibge-municipios"
        im["geoAtualizadoEm"] = agora
        reparados += 1
        chave = f"{im.get('bairro', '')}|{cidade}|{uf}"
        grupos[chave] = grupos.get(chave, 0) + 1
    return reparados, sorted(grupos.items(), key=lambda item: -item[1])


def expurgar_cache(cache: dict, city_lookup: dict) -> list:
    """Remove chaves cujo ponto contradiz a sede. Cobre o formato legado
    `[lat, lng]` e o formato atual `{lat, lng, ...}`. Retorna as removidas."""
    removidas = []
    for chave, valor in list(cache.items()):
        if isinstance(valor, (list, tuple)) and len(valor) == 2:
            lat, lng = valor
        elif isinstance(valor, dict) and "lat" in valor and "lng" in valor:
            lat, lng = valor["lat"], valor["lng"]
        else:
            continue  # None ou formato desconhecido: sem ponto a validar
        try:
            _bairro, cidade, uf = chave.rsplit("|", 2)
        except (ValueError, AttributeError):
            continue
        if not hit_compativel(lat, lng, cidade, uf, city_lookup):
            del cache[chave]
            removidas.append(chave)
    return sorted(removidas)


def run() -> int:
    dry = "--dry-run" in sys.argv
    print("🗺️  Reparando pins envenenados por homônimo" + (" (dry-run)" if dry else ""))
    city_lookup = load_city_lookup()
    print(f"   {len(city_lookup)} cidades de referência (IBGE)")
    agora = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")

    total_reparados = 0
    arquivos = 0
    for path in sorted(glob.glob(os.path.join(DATA_DIR, "[A-Z][A-Z].json"))):
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        reparados, grupos = reparar_registros(data, city_lookup, agora)
        if not reparados:
            continue
        arquivos += 1
        total_reparados += reparados
        print(f"   {os.path.basename(path)[:2]}: {reparados} imóveis em {len(grupos)} grupos")
        for chave, quantidade in grupos[:8]:
            print(f"      • {chave} ({quantidade})")
        if not dry:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False)

    total_expurgadas = 0
    for cache_path in sorted(glob.glob(CACHE_GLOB)):
        try:
            with open(cache_path, encoding="utf-8") as f:
                cache = json.load(f)
        except (json.JSONDecodeError, UnicodeDecodeError, OSError) as exc:
            print(f"   aviso: cache ilegível {os.path.basename(cache_path)} ({exc}); ignorado")
            continue
        removidas = expurgar_cache(cache, city_lookup)
        total_expurgadas += len(removidas)
        if removidas:
            print(f"   cache {os.path.basename(cache_path)}: {len(removidas)} chaves expurgadas")
            for chave in removidas[:8]:
                print(f"      • {chave}")
            if not dry:
                with open(cache_path, "w", encoding="utf-8") as f:
                    json.dump(cache, f, ensure_ascii=False)

    if not dry:
        resumo = build_resumo(DATA_DIR)
        print(f"📊 resumo-brasil.json reconstruído: {resumo['total']} imóveis, "
              f"{resumo['comLocalizacao']} com localização")

    print(f"\n✅ {total_reparados} imóveis reparados em {arquivos} UFs; "
          f"{total_expurgadas} chaves de cache expurgadas")
    return 0


if __name__ == "__main__":
    sys.exit(run())
