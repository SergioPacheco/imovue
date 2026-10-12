import { computeAcquisition, defaultAcquisitionItems } from '@/domain/acquisition/acquisitionCosts'
import { getFgtsStatus, getFinancingStatus, getGeoPrecision, geoPrecisionLabel, getOccupancyStatus } from '@/domain/property/knowledge'
import { calcScoreDetailed, SCORE_MAX, SCORE_VERSION } from '@/domain/score/score'
import type { HistoryTrail, Imovel } from '@/types'

/**
 * Etapa 4 · PR 18. Linha de comparação entre 2–3 imóveis.
 *
 * Mesma metodologia e versões em todos: Score versionado com referência da UF,
 * aquisição pelo núcleo único, preço/m² com base de área declarada (privativa
 * > terreno > total — sem misturar silenciosamente) e desconhecidos explícitos.
 */

export type AreaBase = 'privativa' | 'terreno' | 'total' | null

export function areaOf(imovel: Pick<Imovel, 'areaPrivativa' | 'areaTerreno' | 'areaTotal'>): { area: number | null; base: AreaBase } {
  if (imovel.areaPrivativa && imovel.areaPrivativa > 0) return { area: imovel.areaPrivativa, base: 'privativa' }
  if (imovel.areaTerreno && imovel.areaTerreno > 0) return { area: imovel.areaTerreno, base: 'terreno' }
  if (imovel.areaTotal && imovel.areaTotal > 0) return { area: imovel.areaTotal, base: 'total' }
  return { area: null, base: null }
}

export interface ComparisonEntry {
  numero: string
  uf: string
  cidade: string
  bairro: string
  tipo: string | null
  preco: number | null
  desconto: number | null
  avaliacao: number | null
  area: number | null
  areaBase: AreaBase
  precoM2: number | null
  score: number
  scoreMax: typeof SCORE_MAX
  scoreVersion: typeof SCORE_VERSION
  scoreRef: string
  subtotalAquisicao: string | null
  aquisicaoCompleta: boolean
  aquisicaoPendentes: number
  financiamento: string
  ocupacao: string
  fgts: string
  precisao: string
  observacoesColetas: number | null
  desconhecidos: string[]
}

export function buildComparisonEntry(imovel: Imovel, ufAvgPrice: number, trail: HistoryTrail | null): ComparisonEntry {
  const detailed = calcScoreDetailed(imovel, ufAvgPrice)
  const { area, base } = areaOf(imovel)
  const precoM2 = imovel.precoVenda && area ? Math.round(imovel.precoVenda / area) : null

  let subtotal: string | null = null
  let completa = false
  let pendentes = 0
  if (imovel.precoVenda && imovel.precoVenda > 0) {
    try {
      const cents = String(Math.round(imovel.precoVenda * 100))
      const result = computeAcquisition({ schemaVersion: 1, precoCents: cents, itens: defaultAcquisitionItems(cents) })
      subtotal = result.subtotalCents
      completa = result.completo
      pendentes = result.pendentes.length
    } catch {
      subtotal = null
    }
  }

  const desconhecidos: string[] = []
  const financing = getFinancingStatus(imovel)
  const occupancy = getOccupancyStatus(imovel)
  if (financing.status === 'unknown') desconhecidos.push('Financiamento')
  if (occupancy.status === 'unknown') desconhecidos.push('Ocupação')
  desconhecidos.push('FGTS')
  if (!completa) desconhecidos.push(`Custos de aquisição (${pendentes} a apurar)`)
  if (imovel.percentualDesconto == null) desconhecidos.push('Desconto')

  return {
    numero: imovel.numeroImovel,
    uf: imovel.uf,
    cidade: imovel.cidade,
    bairro: imovel.bairro,
    tipo: imovel.tipoImovel,
    preco: imovel.precoVenda,
    desconto: imovel.percentualDesconto,
    avaliacao: imovel.valorAvaliacao,
    area,
    areaBase: base,
    precoM2,
    score: detailed.score,
    scoreMax: detailed.max,
    scoreVersion: detailed.version,
    scoreRef: `média da UF ${imovel.uf} no dataset`,
    subtotalAquisicao: subtotal,
    aquisicaoCompleta: completa,
    aquisicaoPendentes: pendentes,
    financiamento: financing.label,
    ocupacao: occupancy.label,
    fgts: getFgtsStatus().label,
    precisao: geoPrecisionLabel(getGeoPrecision(imovel)),
    observacoesColetas: trail ? trail.seen : null,
    desconhecidos,
  }
}
