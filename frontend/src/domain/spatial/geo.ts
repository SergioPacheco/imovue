/**
 * Etapa 0d · PR 19. Geometria pura (sem Leaflet/Vue): haversine, ponto em
 * polígono e interseção de segmentos. Cálculo geográfico explícito; precisão
 * dos imóveis (aproximada) continua declarada na ficha, nunca no filtro.
 */

export interface LatLng {
  lat: number
  lng: number
}

const EARTH_KM = 6371.0088

export function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const s = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(s)))
}

/** Raio em anel fechado [lng, lat]; borda conta como interior. */
export function pointInRing(point: LatLng, ring: [number, number][]): boolean {
  const vs = ring.map(([lng, lat]) => ({ x: lng, y: lat }))
  const p = { x: point.lng, y: point.lat }
  // Borda: ponto sobre qualquer aresta.
  for (let i = 0; i < vs.length; i++) {
    const a = vs[i]
    const b = vs[(i + 1) % vs.length]
    if (onSegment(p, a, b)) return true
  }
  let inside = false
  for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
    const xi = vs[i].x
    const yi = vs[i].y
    const xj = vs[j].x
    const yj = vs[j].y
    if (yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

function onSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
  if (Math.abs(cross) > 1e-9) return false
  const dot = (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y)
  return dot <= 1e-9
}

function orientation(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }): number {
  const v = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y)
  if (Math.abs(v) < 1e-9) return 0
  return v > 0 ? 1 : 2
}

/** Interseção própria entre segmentos (compartilhar vértice adjacente não conta). */
export function segmentsIntersect(
  p1: { x: number; y: number }, p2: { x: number; y: number },
  p3: { x: number; y: number }, p4: { x: number; y: number },
): boolean {
  const o1 = orientation(p1, p2, p3)
  const o2 = orientation(p1, p2, p4)
  const o3 = orientation(p3, p4, p1)
  const o4 = orientation(p3, p4, p2)
  if (o1 !== o2 && o3 !== o4) return true
  // Colinear com sobreposição além do ponto de toque.
  if (o1 === 0 && onSegment(p3, p1, p2) && !samePoint(p3, p1) && !samePoint(p3, p2)) return true
  if (o2 === 0 && onSegment(p4, p1, p2) && !samePoint(p4, p1) && !samePoint(p4, p2)) return true
  if (o3 === 0 && onSegment(p1, p3, p4) && !samePoint(p1, p3) && !samePoint(p1, p4)) return true
  if (o4 === 0 && onSegment(p2, p3, p4) && !samePoint(p2, p3) && !samePoint(p2, p4)) return true
  return false
}

function samePoint(a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  return a.x === b.x && a.y === b.y
}

/** Anel tem auto-interseção (arestas não adjacentes que se cruzam). */
export function ringSelfIntersects(ring: [number, number][]): boolean {
  const pts = ring
    .map(([lng, lat]) => ({ x: lng, y: lat }))
    .filter((p, i, arr) => i === 0 || p.x !== arr[i - 1].x || p.y !== arr[i - 1].y)
  if (pts.length > 1) {
    const first = pts[0]
    const last = pts[pts.length - 1]
    if (first.x === last.x && first.y === last.y) pts.pop()
  }
  const n = pts.length
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if ((i + 1) % n === j || (j + 1) % n === i) continue // adjacentes
      if (segmentsIntersect(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return true
    }
  }
  return false
}

export function bboxOfRing(ring: [number, number][]): { south: number; north: number; west: number; east: number } {
  let south = 90
  let north = -90
  let west = 180
  let east = -180
  for (const [lng, lat] of ring) {
    if (lat < south) south = lat
    if (lat > north) north = lat
    if (lng < west) west = lng
    if (lng > east) east = lng
  }
  return { south, north, west, east }
}
