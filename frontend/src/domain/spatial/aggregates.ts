import type { Imovel } from '@/types'

/**
 * Etapa 0d · PR 20. Agregados regionais (preço/m² e concentração).
 *
 * Preço/m² exige a mesma base de área dentro da comparação: apartamento por
 * área privativa, terreno por área de terreno; outras tipologias somente com
 * convenção própria (aqui: sem valor no modo). Mínimo operacional de 5
 * anúncios válidos por grupo para exibir mediana (regra operacional, não
 * significância estatística). Concentração usa contagens por região — posição
 * aproximada nunca vira densidade de endereços; não inferir demanda/liquidez.
 */

export type AreaBase = 'privativa' | 'terreno'

export function conventionalBase(tipo: string | null): AreaBase | null {
  if (!tipo) return null
  const t = tipo.toLowerCase()
  if (t.includes('apartamento') || t.includes('apto')) return 'privativa'
  if (t.includes('terreno') || t.includes('lote')) return 'terreno'
  return null
}

/** Valor/m² pela base convencional do tipo; null sem base aplicável. */
export function unitPrice(imovel: Pick<Imovel, 'precoVenda' | 'tipoImovel' | 'areaPrivativa' | 'areaTerreno'>): { value: number; base: AreaBase } | null {
  const base = conventionalBase(imovel.tipoImovel)
  if (!base || !imovel.precoVenda || imovel.precoVenda <= 0) return null
  const area = base === 'privativa' ? imovel.areaPrivativa : imovel.areaTerreno
  if (!area || area <= 0) return null
  return { value: imovel.precoVenda / area, base }
}

export const MIN_SAMPLE = 5

export interface CityPriceStats {
  cidade: string
  base: AreaBase
  mediana: number
  amostra: number
  cobertura: number
  total: number
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Medianas por cidade+tipo com amostra mínima; grupos insuficientes são listados à parte. */
export function cityPriceMedians(properties: Imovel[]): { valid: CityPriceStats[]; insufficient: { cidade: string; tipo: string; amostra: number }[] } {
  const groups = new Map<string, { cidade: string; tipo: string; base: AreaBase; values: number[]; total: number }>()
  for (const im of properties) {
    if (!im.cidade || !im.tipoImovel) continue
    const key = `${im.cidade}||${im.tipoImovel}`
    let g = groups.get(key)
    if (!g) {
      const base = conventionalBase(im.tipoImovel)
      if (!base) continue
      g = { cidade: im.cidade, tipo: im.tipoImovel, base, values: [], total: 0 }
      groups.set(key, g)
    }
    g.total++
    const u = unitPrice(im)
    if (u && u.base === g.base) g.values.push(u.value)
  }
  const valid: CityPriceStats[] = []
  const insufficient: { cidade: string; tipo: string; amostra: number }[] = []
  for (const g of groups.values()) {
    if (g.values.length >= MIN_SAMPLE) {
      valid.push({
        cidade: g.cidade, base: g.base, mediana: Math.round(median(g.values)),
        amostra: g.values.length, cobertura: g.values.length / g.total, total: g.total,
      })
    } else {
      insufficient.push({ cidade: g.cidade, tipo: g.tipo, amostra: g.values.length })
    }
  }
  valid.sort((a, b) => b.amostra - a.amostra)
  return { valid, insufficient }
}

export interface ConcentrationRow {
  cidade: string
  total: number
  comPosicao: number
  semPosicao: number
}

/** Oferta observada por cidade (contagens, não densidade de endereços). */
export function concentrationByCity(properties: Imovel[]): ConcentrationRow[] {
  const map = new Map<string, ConcentrationRow>()
  for (const im of properties) {
    if (!im.cidade) continue
    let row = map.get(im.cidade)
    if (!row) {
      row = { cidade: im.cidade, total: 0, comPosicao: 0, semPosicao: 0 }
      map.set(im.cidade, row)
    }
    row.total++
    if (im.lat != null && im.lng != null) row.comPosicao++
    else row.semPosicao++
  }
  return [...map.values()].sort((a, b) => b.total - a.total)
}
