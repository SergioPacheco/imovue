import type { Imovel, MapMode } from '@/types'

/**
 * Etapa 0c · PR 7. Modos de exploração do mapa.
 *
 * O modo modifica métrica visual, legenda e resumo; os filtros permanecem
 * compartilhados e visíveis. Preço por m² e concentração entram na Etapa 0d
 * (P2), com metodologia/amostra próprias — não são modos deste lançamento.
 */

export const MAP_MODES: MapMode[] = ['oportunidades', 'descontos']

export interface ModeMeta {
  title: string
  question: string
  legend: string
  methodology: string
}

export const MODE_META: Record<MapMode, ModeMeta> = {
  oportunidades: {
    title: 'Oportunidades',
    question: 'Quais anúncios merecem análise primeiro?',
    legend: 'Selo pela nota do Score (0–91, versão publicada); preço sempre visível.',
    methodology: 'Score versionado e explicável, com preço e dados ausentes; comparação dentro da metodologia publicada (/metodologia).',
  },
  descontos: {
    title: 'Descontos',
    question: 'Onde há descontos anunciados maiores?',
    legend: 'Selo pelo percentual sobre a avaliação da Caixa; desconto inválido aparece como dado ausente, nunca como zero.',
    methodology: 'Percentual sobre avaliação da Caixa, com base válida e data da coleta; sem inventar zero para dado ausente.',
  },
}

export interface PinMetric {
  /** Métrica secundária exibida junto ao preço (uma por vez, sem sobreposição). */
  secondary: string
  /** Destaque visual (cor quente) — sem afirmar compra recomendada. */
  hot: boolean
}

function validDiscount(imovel: Pick<Imovel, 'percentualDesconto'>): number | null {
  const d = imovel.percentualDesconto
  return d != null && d > 0 && d <= 100 ? d : null
}

export function pinMetric(imovel: Pick<Imovel, 'percentualDesconto'>, score: number, mode: MapMode): PinMetric {
  if (mode === 'descontos') {
    const d = validDiscount(imovel)
    return d == null
      ? { secondary: 'desconto não informado', hot: false }
      : { secondary: `−${Math.round(d)}%`, hot: d > 40 }
  }
  return { secondary: `★ ${score}/91`, hot: score >= 80 }
}

export interface ScoreBand {
  label: string
  classes: string
}

/** Faixas legíveis do Score; seleção indicada também por texto, sem depender de cor. */
export function scoreBand(score: number): ScoreBand {
  if (score >= 80) return { label: 'Excelente', classes: 'bg-green-100 text-green-800' }
  if (score >= 60) return { label: 'Forte', classes: 'bg-blue-100 text-blue-800' }
  if (score >= 40) return { label: 'Moderado', classes: 'bg-yellow-100 text-yellow-800' }
  return { label: 'Atenção', classes: 'bg-gray-100 text-gray-700' }
}
