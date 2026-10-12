/**
 * Etapa 0 · PR 2 (`fix/catalog-data-interpretation`).
 *
 * Hipóteses atuais da estimativa de aquisição exibida no detalhe do imóvel.
 *
 * Os percentuais abaixo NÃO são taxas oficiais: são hipóteses editáveis
 * documentadas aqui para que a Etapa 1 (`feat/acquisition-costs`) as substitua
 * pelo núcleo compartilhado com estados Confirmado/Estimado/Desconhecido/
 * Não aplicável. ITBI varia por município; escritura/registro variam por
 * cartório e faixa de valor. Nenhum município recebe alíquota presumida.
 */

export const CURRENT_ACQUISITION_HYPOTHESES = {
  /** Hipótese editável para ITBI. Exige valor/hipótese informada na Etapa 1. */
  itbiRate: 0.03,
  itbiLabel: 'ITBI — hipótese de 3% (varia por município; informe o valor real)',
  /** Hipótese editável para escritura + registro. Exige valor/hipótese informada na Etapa 1. */
  escrituraRate: 0.02,
  escrituraLabel: 'Escritura e registro — hipótese de ~2% (varia por cartório; informe o valor real)',
  version: 'current-estimate-v0',
} as const

export interface CurrentAcquisitionEstimate {
  preco: number
  itbi: number
  escritura: number
  total: number
  /** Hipóteses aplicadas; exibidas junto ao resultado, nunca como fato. */
  assumptions: string[]
}

/** Extração pura do antigo `computed custoAquisicao` de `DetalhePage.vue`. */
export function estimateCurrentAcquisition(precoVenda: number | null): CurrentAcquisitionEstimate | null {
  if (precoVenda == null || !Number.isFinite(precoVenda) || precoVenda <= 0) return null
  const itbi = precoVenda * CURRENT_ACQUISITION_HYPOTHESES.itbiRate
  const escritura = precoVenda * CURRENT_ACQUISITION_HYPOTHESES.escrituraRate
  return {
    preco: precoVenda,
    itbi,
    escritura,
    total: precoVenda + itbi + escritura,
    assumptions: [
      CURRENT_ACQUISITION_HYPOTHESES.itbiLabel,
      CURRENT_ACQUISITION_HYPOTHESES.escrituraLabel,
    ],
  }
}
