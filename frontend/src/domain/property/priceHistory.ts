import type { HistoryCollection, HistoryTrail } from '@/types'

/**
 * Etapa 4 · PR 17. Resumo da trilha de preços de um imóvel.
 *
 * Puro e testável: mostra somente observações de coletas aceitas, com período
 * realmente observado, origem e lacunas. Ausência em coleta válida é "não
 * observado nesta coleta" — nunca "vendido". Não inventa histórico anterior.
 */

export interface DatedObservation {
  collectionId: string
  observedAt: string | null
  price: number | null
  discount: number | null
}

export interface HistoryGap {
  /** Coletas sem observação entre dois pontos observados. */
  missing: string[]
  after: string
  before: string
}

export interface TrailSummary {
  observations: DatedObservation[]
  gaps: HistoryGap[]
  firstSeen: string
  lastSeen: string
  firstDate: string | null
  lastDate: string | null
  seen: number
  totalCollections: number
}

export function summarizeTrail(trail: HistoryTrail, collections: HistoryCollection[]): TrailSummary {
  const dates = new Map(collections.map(c => [c.c, c.t] as const))
  const order = new Map(collections.map((c, i) => [c.c, i] as const))
  const observations = [...trail.observations]
    .sort((a, b) => (order.get(a.c) ?? 0) - (order.get(b.c) ?? 0))
    .map(o => ({ collectionId: o.c, observedAt: dates.get(o.c) ?? null, price: o.price, discount: o.discount }))

  const gaps: HistoryGap[] = []
  const seenSet = new Set(observations.map(o => o.collectionId))
  const firstIdx = Math.min(...observations.map(o => order.get(o.collectionId) ?? 0))
  const lastIdx = Math.max(...observations.map(o => order.get(o.collectionId) ?? 0))
  const missing: string[] = []
  for (let i = firstIdx; i <= lastIdx; i++) {
    const c = collections[i]?.c
    if (c && !seenSet.has(c)) missing.push(c)
  }
  if (missing.length) {
    gaps.push({
      missing,
      after: observations[0].collectionId,
      before: observations[observations.length - 1].collectionId,
    })
  }
  return {
    observations,
    gaps,
    firstSeen: trail.firstSeen,
    lastSeen: trail.lastSeen,
    firstDate: dates.get(trail.firstSeen) ?? null,
    lastDate: dates.get(trail.lastSeen) ?? null,
    seen: trail.seen,
    totalCollections: collections.length,
  }
}

export function formatObservedDate(iso: string | null): string {
  if (!iso) return 'data desconhecida'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? 'data desconhecida' : d.toLocaleDateString('pt-BR')
}
