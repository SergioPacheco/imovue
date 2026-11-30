"""
Geocodifica imóveis usando Nominatim (OpenStreetMap) por BAIRRO (não endereço individual).
Fallback: centroide da cidade via tabela IBGE.
Cache local em tools/.geocode_cache.json para evitar re-requests.

OTIMIZAÇÃO: Geocodifica por bairro+cidade (1 request por bairro) em vez de por endereço
individual (1 request por imóvel). Reduz ~28k requests para ~3k.

Etapa 0 · PR 4: cada registro recebe origem, instante e nível de precisão
(`geoNivel`: bairro/cidade/desconhecido; `address` exige fonte que sustente
essa precisão). Coordenadas legadas sem evidência continuam aproximadas.
Falha de geocodificação nunca exclui o imóvel do catálogo nem altera
preço/presença/disponibilidade. Ver `docs/DADOS.md`.

Uso:
  python tools/geocode.py          # todas as UFs
  python tools/geocode.py SP       # apenas SP
  python tools/geocode.py SP --force  # ignora cache
"""

import json
import math
import os
import sys
import time
import unicodedata
from datetime import datetime, timezone

import requests

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_summaries import build as build_resumo  # noqa: E402

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "frontend", "public", "data")
CACHE_FILE = os.path.join(os.path.dirname(__file__), ".geocode_cache.json")
MUNICIPIOS_URL = "https://raw.githubusercontent.com/kelvins/Municipios-Brasileiros/main/csv/municipios.csv"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "Imovue/1.0 (https://imovue.com.br)"

# Nominatim rate limit: max 1 req/s
NOMINATIM_DELAY = 1.1

# Bairro precisa estar perto da sede do município (tabela IBGE): Nominatim
# devolve homônimos de outra cidade/UF para bairros genéricos ("Centro",
# "Cachoeira"...) e esse ponto errado envenena todo o grupo. Acima do limite,
# o ponto é descartado e vale o fallback do centroide (nivel=cidade).
MAX_BAIRRO_DIST_KM = 60.0

UF_CODES = {
    '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO',
    '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL',
    '28': 'SE', '29': 'BA', '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP', '41': 'PR',
    '42': 'SC', '43': 'RS', '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF',
}


def normalizar(texto: str) -> str:
    nfkd = unicodedata.normalize('NFKD', texto)
    return ''.join(c for c in nfkd if not unicodedata.combining(c)).upper().strip()


def load_city_lookup() -> dict:
    """Tabela IBGE: cidade|UF → (lat, lng) como fallback."""
    r = requests.get(MUNICIPIOS_URL, timeout=30)
    lines = r.text.strip().split('\n')[1:]
    lookup = {}
    for line in lines:
        parts = line.split(',')
        if len(parts) < 6:
            continue
        nome = normalizar(parts[1])
        lat, lng = float(parts[2]), float(parts[3])
        uf = UF_CODES.get(parts[5], '')
        if uf:
            lookup[f'{nome}|{uf}'] = (lat, lng)
    return lookup


def cache_path_for(uf_filter: str | None) -> str:
    """Cache por UF (jobs paralelos não disputam o mesmo arquivo).

    Na primeira execução, o cache da UF é semeado a partir do cache
    compartilhado legado, preservando o trabalho já feito.
    """
    if not uf_filter:
        return CACHE_FILE
    per_uf = os.path.join(os.path.dirname(__file__), f".geocode_cache_{uf_filter}.json")
    if not os.path.exists(per_uf) and os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE) as f:
                legacy = json.load(f)
            seed = {k: v for k, v in legacy.items() if k.endswith(f"|{uf_filter}")}
            with open(per_uf, "w", encoding="utf-8") as f:
                json.dump(seed, f, ensure_ascii=False)
            print(f"   cache {uf_filter} semeado com {len(seed)} entradas do cache legado")
        except Exception as exc:
            print(f"   aviso: semeadura do cache falhou ({exc}); começando vazio")
    return per_uf


def load_cache(path: str) -> dict:
    if os.path.exists(path):
        with open(path) as f:
            raw = json.load(f)
        # Compatibilidade: cache legado guarda [lat, lng] ou null.
        cache = {}
        for key, value in raw.items():
            if isinstance(value, (list, tuple)) and len(value) == 2:
                lat, lng = value
                if all(isinstance(v, (int, float)) and math.isfinite(v) for v in (lat, lng)):
                    cache[key] = {"lat": lat, "lng": lng, "nivel": "bairro", "origem": "nominatim (cache legado)"}
            elif isinstance(value, dict) and "lat" in value and "lng" in value:
                cache[key] = value
        return cache
    return {}


def save_cache(cache: dict, path: str | None = None):
    with open(path or CACHE_FILE, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False)


def geocode_bairro(bairro: str, cidade: str, uf: str) -> tuple[float, float] | None:
    """Consulta Nominatim por bairro+cidade. Retorna (lat, lng) ou None."""
    query = f"{bairro}, {cidade}, {uf}, Brasil"
    try:
        r = requests.get(NOMINATIM_URL, params={
            'q': query, 'format': 'json', 'limit': 1, 'countrycodes': 'br'
        }, headers={'User-Agent': USER_AGENT}, timeout=10)
        if r.status_code == 200 and r.json():
            result = r.json()[0]
            lat, lng = float(result['lat']), float(result['lon'])
            if math.isfinite(lat) and math.isfinite(lng) and -90 <= lat <= 90 and -180 <= lng <= 180:
                return lat, lng
    except Exception:
        pass
    return None


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Distância geodésica pura (sem rede/serviço); usada pelo guard e pelo reparo."""
    raio = 6371.0088
    para_rad = math.pi / 180
    d_lat = (lat2 - lat1) * para_rad
    d_lng = (lng2 - lng1) * para_rad
    seno = math.sin(d_lat / 2) ** 2 + math.cos(lat1 * para_rad) * math.cos(lat2 * para_rad) * math.sin(d_lng / 2) ** 2
    return 2 * raio * math.asin(min(1.0, math.sqrt(seno)))


def hit_compativel(lat: float, lng: float, cidade: str, uf: str, city_lookup: dict) -> bool:
    """Ponto de bairro precisa estar a até MAX_BAIRRO_DIST_KM da sede do município.

    Sem centroide de referência (região administrativa, grafia divergente),
    o ponto é aceito para preservar o comportamento atual — nunca removemos
    posição por falta de referência, só por contradição com ela.
    """
    centro = city_lookup.get(f"{normalizar(cidade)}|{uf}")
    if centro is None:
        return True
    return haversine_km(lat, lng, centro[0], centro[1]) <= MAX_BAIRRO_DIST_KM


def run():
    uf_filter = None
    force = '--force' in sys.argv
    for arg in sys.argv[1:]:
        if arg != '--force' and len(arg) == 2:
            uf_filter = arg.upper()

    print("🗺️  Geocodificando imóveis (por BAIRRO — otimizado)")
    city_lookup = load_city_lookup()
    print(f"   {len(city_lookup)} cidades no fallback IBGE")

    cache_file = cache_path_for(uf_filter)
    cache = {} if force else load_cache(cache_file)
    print(f"   {len(cache)} bairros em cache ({os.path.basename(cache_file)})")

    manifest_path = os.path.join(DATA_DIR, "manifest.json")
    with open(manifest_path) as f:
        manifest = json.load(f)

    ufs = [e["uf"] for e in manifest]
    if uf_filter:
        ufs = [u for u in ufs if u == uf_filter]

    stats = {'nominatim': 0, 'cache_hit': 0, 'fallback_city': 0, 'already_geocoded': 0, 'failed': 0, 'total': 0, 'rejeitado_longe': 0}
    requests_made = 0

    for uf in ufs:
        path = os.path.join(DATA_DIR, f"{uf}.json")
        with open(path) as f:
            data = json.load(f)

        # Agrupar imóveis por bairro+cidade (1 lookup por grupo)
        bairro_groups: dict[str, list] = {}
        for im in data:
            stats['total'] += 1

            # Skip se já tem coordenada válida
            if im.get('lat') and im.get('lng'):
                stats['already_geocoded'] += 1
                continue

            bairro = im.get('bairro', '') or ''
            cidade = im.get('cidade', '') or ''
            key = f"{bairro}|{cidade}|{uf}"

            if key not in bairro_groups:
                bairro_groups[key] = []
            bairro_groups[key].append(im)

        agora = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
        # Geocodificar por bairro (não por endereço individual)
        for key, imoveis in bairro_groups.items():
            bairro, cidade, uf_code = key.split('|', 2)
            cache_key = key  # cache por bairro+cidade+uf

            coords = None
            nivel = "desconhecido"
            origem = "sem-coordenada"

            # 1. Cache (com guard: entrada legada envenenada é ignorada e reconsultada)
            hit = cache.get(cache_key)
            if hit and hit_compativel(hit["lat"], hit["lng"], cidade, uf_code, city_lookup):
                coords = (hit["lat"], hit["lng"])
                nivel, origem = hit.get("nivel", "bairro"), hit.get("origem", "cache")
                stats['cache_hit'] += len(imoveis)
            else:
                if hit:
                    stats['rejeitado_longe'] += len(imoveis)
                    print(f"   ⚠️ cache rejeitado ({bairro or '—'}, {cidade}/{uf_code}): "
                          f"ponto fora da cidade; reconsultando")
                # 2. Nominatim (por bairro, com guard contra homônimo de outra cidade/UF)
                if bairro:
                    coords = geocode_bairro(bairro, cidade, uf_code)
                    requests_made += 1
                    time.sleep(NOMINATIM_DELAY)

                    if requests_made % 50 == 0:
                        save_cache(cache, cache_file)
                        print(f"   ... {requests_made} requests feitos")

                    if coords and not hit_compativel(coords[0], coords[1], cidade, uf_code, city_lookup):
                        print(f"   ⚠️ Nominatim rejeitado ({bairro}, {cidade}/{uf_code}): "
                              f"({coords[0]:.4f}, {coords[1]:.4f}) longe da sede; usando centroide")
                        stats['rejeitado_longe'] += len(imoveis)
                        coords = None

                if coords:
                    nivel, origem = "bairro", "nominatim"
                    cache[cache_key] = {"lat": coords[0], "lng": coords[1], "nivel": nivel, "origem": origem}
                    stats['nominatim'] += len(imoveis)
                else:
                    # 3. Fallback: centroide cidade (IBGE) — precisão de cidade, não de endereço.
                    city_key = f"{normalizar(cidade)}|{uf_code}"
                    if city_key in city_lookup:
                        coords = city_lookup[city_key]
                        nivel, origem = "cidade", "ibge-municipios"
                        stats['fallback_city'] += len(imoveis)
                    else:
                        stats['failed'] += len(imoveis)

            # Aplicar coordenadas a todos os imóveis do grupo. Falha nunca
            # exclui o imóvel nem altera preço/presença/disponibilidade.
            if coords:
                for im in imoveis:
                    im['lat'], im['lng'] = coords
                    im['geoNivel'] = nivel
                    im['geoOrigem'] = origem
                    im['geoAtualizadoEm'] = agora
            else:
                for im in imoveis:
                    im['lat'] = im['lng'] = None
                    im['geoNivel'] = "desconhecido"
                    im['geoOrigem'] = "sem-coordenada"

        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False)

        geocoded = sum(1 for i in data if i.get('lat'))
        print(f"   {uf}: {geocoded}/{len(data)} geocodificados ({len(bairro_groups)} bairros processados)")

    save_cache(cache, cache_file)

    print(f"\n✅ Resultado:")
    print(f"   Já geocodificados:    {stats['already_geocoded']}")
    print(f"   Nominatim (bairro):   {stats['nominatim']}")
    print(f"   Cache hit:            {stats['cache_hit']}")
    print(f"   Fallback (cidade):    {stats['fallback_city']}")
    print(f"   Rejeitado (longe):    {stats['rejeitado_longe']}")
    print(f"   Sem coordenada:       {stats['failed']}")
    print(f"   Total:                {stats['total']}")
    print(f"   Requests Nominatim:   {requests_made}")

    resumo = build_resumo(DATA_DIR)
    print(f"📊 resumo-brasil.json atualizado: {resumo['total']} imóveis, "
          f"{resumo['comLocalizacao']} com localização")


if __name__ == "__main__":
    run()
