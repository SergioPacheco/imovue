import type { Imovel } from '@/types'

/**
 * Etapa 0c · PR 7. Recorte geográfico por viewport (área visível do mapa).
 *
 * Puro, sem Leaflet/Vue: recebe limites e devolve a partição do conjunto
 * filtrado. Recorte aplicado e câmera não são o mesmo estado — desenho/raio
 * futuros (Etapa 0d) usam este mesmo contrato de partição.
 */

export interface Bounds {
  south: number
  north: number
  west: number
  east: number
}

export function isValidBounds(b: Bounds): boolean {
  return [b.south, b.north, b.west, b.east].every(Number.isFinite)
    && b.south <= b.north && b.west <= b.east
    && b.south >= -90 && b.north <= 90 && b.west >= -180 && b.east <= 180
}

export function pointInBounds(lat: number | null, lng: number | null, bounds: Bounds): boolean {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return false
  return lat >= bounds.south && lat <= bounds.north && lng >= bounds.west && lng <= bounds.east
}

export interface BoundsSplit {
  /** Posicionados dentro do recorte. */
  inside: Imovel[]
  /** Posicionados fora do recorte. */
  outside: Imovel[]
  /** Sem coordenadas: presença na área não pode ser confirmada; grupo acessível separado. */
  unpositioned: Imovel[]
}

export function splitByBounds(properties: Imovel[], bounds: Bounds | null): BoundsSplit {
  const inside: Imovel[] = []
  const outside: Imovel[] = []
  const unpositioned: Imovel[] = []
  for (const im of properties) {
    if (im.lat == null || im.lng == null) {
      unpositioned.push(im)
    } else if (bounds == null || pointInBounds(im.lat, im.lng, bounds)) {
      inside.push(im)
    } else {
      outside.push(im)
    }
  }
  return { inside, outside, unpositioned }
}
