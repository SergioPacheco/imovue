import type { Imovel, MapMode } from '@/types'

/**
 * Etapa 0c · PR 7. Modos de exploração do mapa.
 *
 * O modo modifica métrica visual, legenda e resumo; os filtros permanecem
 * compartilhados e visíveis. Preço por m² e concentração entram na Etapa 0d
 * (P2), com metodologia/amostra próprias — não são modos deste lançamento.
 */

export const MAP_MODES: MapMode[] = ['oportunidades', 'descontos', 'preco-m2', 'concentracao']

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
  'preco-m2': {
    title: 'Preço por m²',
    question: 'Como preços unitários do catálogo diferem entre regiões comparáveis?',
    legend: 'Selo pelo R$/m² na base convencional do tipo (apartamento: privativa; terreno: terreno); sem base, sem selo.',
    methodology: 'Medianas por cidade+tipo com mínimo de 5 anúncios válidos (regra operacional); amostra, cobertura, período e fonte exibidos. Não substitui avaliação de mercado.',
  },
  concentracao: {
    title: 'Concentração',
    question: 'Onde há mais oferta observada da Caixa?',
    legend: 'Círculos por cidade com a contagem observada; posição aproximada, sem densidade de endereços.',
    methodology: 'Contagens por região da oferta observada, com cobertura de localização. Não inferir demanda ou liquidez.',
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

export function pinMetric(imovel: Pick<Imovel, 'percentualDesconto'>, score: number, mode: MapMode, unitM2?: number | null): PinMetric {
  if (mode === 'descontos') {
    const d = validDiscount(imovel)
    return d == null
      ? { secondary: 'desconto não informado', hot: false }
      : { secondary: `−${Math.round(d)}%`, hot: d > 40 }
  }
  if (mode === 'preco-m2') {
    return unitM2 == null
      ? { secondary: 'sem base p/ m²', hot: false }
      : { secondary: `R$ ${Math.round(unitM2).toLocaleString('pt-BR')}/m²`, hot: false }
  }
  if (mode === 'concentracao') {
    return { secondary: '', hot: false }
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
