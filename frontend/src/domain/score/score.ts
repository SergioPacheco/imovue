import type { Imovel } from '@/types'
import { isFinanciable } from '@/domain/property/knowledge'

/**
 * Etapa 0 · PR 3 (`refactor/score-contract`).
 *
 * Núcleo puro e explicável do Score Imovue. Sem Vue, DOM, armazenamento ou HTTP:
 * recebe entradas validadas e devolve nota, fatores e referência.
 *
 * - Pontos preservados da implementação anterior (soma máxima = 91).
 * - Máximo teórico publicado: 91 (a escala normalizada 0–100 só entra com
 *   mudança explícita de versão e avaliação dos efeitos em rankings/faixas).
 * - Referência padrão: média de preços válidos da UF do imóvel **no mesmo
 *   dataset**. Filtros de tela (cidade, tipo, viewport) nunca mudam a nota.
 * - O Score é triagem, não recomendação de compra nem indicador de risco jurídico.
 */

export const SCORE_VERSION = 'score-v1-ufavg-max91'
export const SCORE_MAX = 91
export const SCORE_METHODOLOGY_URL = '/metodologia'

export interface ScoreFactor {
  id: 'desconto' | 'financiamento' | 'modalidade' | 'preco' | 'quartos' | 'vagas'
  label: string
  points: number
  maxPoints: number
}

export interface ScoreReference {
  kind: 'uf-average'
  uf: string
  /** Média de preços válidos da UF no mesmo dataset. */
  avgPrice: number
}

export interface ScoreResult {
  score: number
  max: typeof SCORE_MAX
  version: typeof SCORE_VERSION
  factors: ScoreFactor[]
  reference: ScoreReference
}

function validDiscount(imovel: Pick<Imovel, 'percentualDesconto'>): number {
  const desc = imovel.percentualDesconto ?? 0
  return desc > 0 && desc <= 100 ? Math.min(desc, 60) * 0.6 : 0
}

/** Média de preços válidos (> 0, finitos) de um conjunto do mesmo dataset. */
export function averagePrice(imoveis: Pick<Imovel, 'precoVenda'>[]): number {
  const precos = imoveis
    .map(i => i.precoVenda)
    .filter((p): p is number => p != null && Number.isFinite(p) && p > 0)
  if (!precos.length) return 0
  return precos.reduce((a, b) => a + b, 0) / precos.length
}

export function calcScoreDetailed(
  imovel: Imovel,
  ufAvgPrice: number,
): ScoreResult {
  const factors: ScoreFactor[] = [
    { id: 'desconto', label: 'Desconto sobre avaliação (×0,6, teto 60%)', points: validDiscount(imovel), maxPoints: 36 },
    { id: 'financiamento', label: 'Aceita financiamento (Sim)', points: isFinanciable(imovel) ? 20 : 0, maxPoints: 20 },
    {
      id: 'modalidade',
      label: 'Modalidade Venda Direta/Online',
      points: imovel.modalidadeVenda?.includes('Direta') || imovel.modalidadeVenda?.includes('Online') ? 10 : 0,
      maxPoints: 10,
    },
    {
      id: 'preco',
      label: 'Preço abaixo da média da UF no dataset',
      points: imovel.precoVenda && ufAvgPrice > 0 && imovel.precoVenda < ufAvgPrice ? 15 : 0,
      maxPoints: 15,
    },
    { id: 'quartos', label: '2+ quartos', points: imovel.quartos && imovel.quartos >= 2 ? 5 : 0, maxPoints: 5 },
    { id: 'vagas', label: '1+ vaga', points: imovel.vagas && imovel.vagas >= 1 ? 5 : 0, maxPoints: 5 },
  ]
  const total = factors.reduce((a, f) => a + f.points, 0)
  return {
    score: Math.min(Math.round(total), SCORE_MAX),
    max: SCORE_MAX,
    version: SCORE_VERSION,
    factors,
    reference: { kind: 'uf-average', uf: imovel.uf, avgPrice: ufAvgPrice },
  }
}

/** Compatibilidade: mesma assinatura do `dataService.calcScore` anterior. */
export function calcScore(imovel: Imovel, ufAvgPrice: number): number {
  return calcScoreDetailed(imovel, ufAvgPrice).score
}
