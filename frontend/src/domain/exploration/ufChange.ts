import type { FiltrosImovel } from '@/types'

/**
 * Etapa 0c · PR 6. Transição de UF na exploração.
 *
 * Ao trocar de UF, descarta apenas filtros dependentes incompatíveis
 * (cidade/bairro pertencem à UF anterior), com explicação; critérios
 * independentes (tipo, preço, desconto, Score, modalidade…) são preservados.
 */

const DEPENDENT_KEYS = ['cidade', 'bairro'] as const satisfies (keyof FiltrosImovel)[]

export interface UfChangeResult {
  filtros: FiltrosImovel
  dropped: (keyof FiltrosImovel)[]
}

export function applyUfChange(prev: FiltrosImovel, _uf: string): UfChangeResult {
  const dropped = DEPENDENT_KEYS.filter(k => prev[k] != null && prev[k] !== '')
  const next: FiltrosImovel = { ...prev }
  for (const k of dropped) delete next[k]
  return { filtros: next, dropped }
}
