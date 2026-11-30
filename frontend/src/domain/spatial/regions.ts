import { bboxOfRing, haversineKm, pointInRing, ringSelfIntersects, type LatLng } from './geo'
import type { Imovel } from '@/types'

/**
 * Etapa 0d · PR 19. Regiões de seleção espacial (união, sem duplicatas).
 *
 * Tipos: polígono desenhado (GeoJSON, ordem lng/lat, anel fechado), raio
 * (centro + distância), cidade e bairro por atributo do catálogo (selecionar
 * o nome não implica conhecer o limite oficial). Limites operacionais:
 * 5 regiões, 200 vértices por polígono, 32 KiB por seleção serializada,
 * raio até 500 km. Recusas com mensagem, sem truncamento silencioso.
 */

export type Region =
  | { id: string; kind: 'polygon'; name: string; ring: [number, number][] }
  | { id: string; kind: 'radius'; name: string; center: LatLng; km: number }
  | { id: string; kind: 'city'; name: string; cidade: string }
  | { id: string; kind: 'neighborhood'; name: string; cidade: string; bairro: string }

export const MAX_REGIONS = 5
export const MAX_VERTICES = 200
export const MAX_SERIALIZED_BYTES = 32 * 1024
export const MAX_RADIUS_KM = 500

export type RegionError =
  | { ok: false; code: string; message: string }

export function validatePolygonRing(ring: [number, number][]): { ok: true; ring: [number, number][] } | RegionError {
  if (ring.length < 3) {
    return { ok: false, code: 'POLYGON_VERTICES', message: 'Polígono precisa de ao menos 3 vértices.' }
  }
  if (ring.length > MAX_VERTICES) {
    return { ok: false, code: 'POLYGON_TOO_LARGE', message: `Polígono acima do limite de ${MAX_VERTICES} vértices.` }
  }
  for (const [lng, lat] of ring) {
    if (!Number.isFinite(lng) || !Number.isFinite(lat) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return { ok: false, code: 'POLYGON_COORDS', message: 'Polígono com coordenadas inválidas.' }
    }
  }
  const closed: [number, number][] = [...ring]
  const [fx, fy] = closed[0]
  const [lx, ly] = closed[closed.length - 1]
  if (fx !== lx || fy !== ly) closed.push([fx, fy])
  const area = closed.reduce((sum, [x, y], i) => { const next = closed[(i + 1) % closed.length]; return sum + x * next[1] - next[0] * y }, 0)
  if (ringSelfIntersects(closed)) {
    return { ok: false, code: 'POLYGON_SELF_INTERSECT', message: 'Polígono com auto-interseção. Desenhe um contorno simples.' }
  }
  if (Math.abs(area) < 1e-12) return { ok: false, code: 'POLYGON_DEGENERATE', message: 'Polígono precisa delimitar uma área.' }
  return { ok: true, ring: closed }
}

export function validateRadius(center: LatLng, km: number): { ok: true } | RegionError {
  if (!Number.isFinite(center.lat) || !Number.isFinite(center.lng) || Math.abs(center.lat) > 90 || Math.abs(center.lng) > 180) {
    return { ok: false, code: 'RADIUS_CENTER', message: 'Ponto de referência inválido.' }
  }
  if (!Number.isFinite(km) || km <= 0) {
    return { ok: false, code: 'RADIUS_RANGE', message: 'Distância deve ser positiva (km).' }
  }
  if (km > MAX_RADIUS_KM) {
    return { ok: false, code: 'RADIUS_TOO_LARGE', message: `Raio acima do limite operacional de ${MAX_RADIUS_KM} km.` }
  }
  return { ok: true }
}

export function matchRegion(imovel: Imovel, region: Region): boolean {
  switch (region.kind) {
    case 'city':
      return imovel.cidade === region.cidade
    case 'neighborhood':
      return imovel.cidade === region.cidade && imovel.bairro === region.bairro
    case 'radius': {
      if (imovel.lat == null || imovel.lng == null) return false
      return haversineKm({ lat: imovel.lat, lng: imovel.lng }, region.center) <= region.km
    }
    case 'polygon': {
      if (imovel.lat == null || imovel.lng == null) return false
      const box = bboxOfRing(region.ring)
      if (imovel.lat < box.south || imovel.lat > box.north || imovel.lng < box.west || imovel.lng > box.east) return false
      return pointInRing({ lat: imovel.lat, lng: imovel.lng }, region.ring)
    }
  }
}

export interface RegionSplit {
  /** Dentro de ao menos uma região (união, sem duplicatas). */
  inside: Imovel[]
  /** Posicionados fora de todas as regiões. */
  outside: Imovel[]
  /** Sem coordenadas: presença na área não pode ser confirmada. */
  unpositioned: Imovel[]
}

/** União por numeroImovel; regiões de atributo valem para todos (com ou sem posição). */
export function applyRegions(properties: Imovel[], regions: Region[]): RegionSplit {
  if (!regions.length) {
    return {
      inside: properties,
      outside: [],
      unpositioned: properties.filter(i => i.lat == null || i.lng == null),
    }
  }
  const inside: Imovel[] = []
  const outside: Imovel[] = []
  const unpositioned: Imovel[] = []
  for (const im of properties) {
    const hit = regions.some(r => matchRegion(im, r))
    if (hit) {
      inside.push(im)
    } else if (im.lat == null || im.lng == null) {
      unpositioned.push(im)
    } else {
      outside.push(im)
    }
  }
  return { inside, outside, unpositioned }
}

export function regionLabel(region: Region): string {
  switch (region.kind) {
    case 'polygon': return `Área desenhada (${region.ring.length - 1} vértices)`
    case 'radius': return `Raio de ${region.km} km (posição aproximada)`
    case 'city': return `Cidade: ${region.cidade}`
    case 'neighborhood': return `Bairro: ${region.bairro} (${region.cidade})`
  }
}

/** Tamanho serializado; acima de 32 KiB a seleção não é salva/compartilhada. */
export function serializedSize(regions: Region[]): number {
  return new Blob([JSON.stringify(regions)]).size
}

export function checkSerializedSize(regions: Region[]): { ok: true } | RegionError {
  if (serializedSize(regions) > MAX_SERIALIZED_BYTES) {
    return { ok: false, code: 'REGIONS_TOO_LARGE', message: 'Seleção acima de 32 KiB: remova regiões ou simplifique o desenho.' }
  }
  return { ok: true }
}

/** Adiciona região respeitando limites (pura; o composable persiste o resultado). */
export function addRegionToList(list: Region[], region: Region): { ok: true; list: Region[] } | RegionError {
  if (list.length >= MAX_REGIONS) {
    return { ok: false, code: 'REGIONS_LIMIT', message: `Limite de ${MAX_REGIONS} regiões/polígonos por pesquisa.` }
  }
  const next = [...list, region]
  const size = checkSerializedSize(next)
  if (!size.ok) return size
  return { ok: true, list: next }
}

/** Validate untrusted local/session geometry before it reaches Leaflet or spatial predicates. */
export function validRegions(value: unknown): value is Region[] {
  if (!Array.isArray(value) || value.length > MAX_REGIONS) return false
  const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= 160
  const ids = new Set<string>()
  for (const r of value) {
    if (!r || typeof r !== 'object' || !text(r.id) || !text(r.name) || ids.has(r.id)) return false
    ids.add(r.id)
    if (r.kind === 'city') { if (!text(r.cidade)) return false }
    else if (r.kind === 'neighborhood') { if (!text(r.cidade) || !text(r.bairro)) return false }
    else if (r.kind === 'radius') {
      if (!r.center || typeof r.km !== 'number' || !validateRadius(r.center, r.km).ok) return false
    } else if (r.kind === 'polygon') {
      if (!Array.isArray(r.ring) || !r.ring.every((p: unknown) => Array.isArray(p) && p.length === 2) || !validatePolygonRing(r.ring).ok) return false
    } else return false
  }
  return checkSerializedSize(value).ok
}
