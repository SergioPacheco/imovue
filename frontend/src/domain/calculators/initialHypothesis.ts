/**
 * Hipótese inicial editável das calculadoras (Etapas 1/2/5).
 *
 * As ferramentas abrem com resultado imediato quando há preço de referência
 * (anúncio via `?uf=&imovel=`): só o preço (e a avaliação, quando houver) vem
 * do catálogo; todo o resto é hipótese inicial claramente marcada como tal na
 * UI — nunca oferta de banco, CET, tributo confirmado ou valor do anúncio.
 * Desconhecidos genuínos (custos de aquisição, imposto) continuam desconhecidos
 * e o resultado sai parcial, sem rótulo de aprovação.
 *
 * Regras:
 * - centavos como string inteira, frações como decimal em string (sem float);
 * - entrada derivada do preço com arredondamento half-up;
 * - telemetria conta só interação do usuário: aplicar a hipótese no mount não
 *   dispara `imovue_calculator_started`/`*_calculated` (ver páginas).
 */

export const INITIAL_HYPOTHESIS = {
  /** Entrada como fração do preço (20%). */
  entradaFrac: '0.20',
  /** Taxa fixa anual efetiva (10% a.a.) — hipótese, sem taxa bancária automática. */
  taxaAnualPercent: '10',
  /** Prazo em meses (limite técnico, não prazo oferecido por banco). */
  prazoMeses: '360',
  /** Mês da venda na revenda/lance (k = 1..600). */
  vendaMes: '12',
  /** Despesas percentuais de venda (ex.: corretagem) — hipótese. */
  despesaVendaPct: '6',
  /** Aviso exibido junto aos formulários. */
  notice: 'Hipótese inicial editável — ajuste todos os campos. Não é oferta de banco, CET, tributo confirmado nem valor do anúncio.',
} as const

function fracParts(value: string): { num: bigint; den: bigint } {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(value.trim())
  if (!match) throw new Error(`fração inválida: ${value}`)
  return { num: BigInt(match[1] + (match[2] ?? '')), den: 10n ** BigInt((match[2] ?? '').length) }
}

/** Entrada em centavos a partir do preço; null quando o preço é inválido. */
export function entradaCentsFor(priceCents: string, frac: string = INITIAL_HYPOTHESIS.entradaFrac): string | null {
  if (!/^\d+$/.test(priceCents)) return null
  try {
    const { num, den } = fracParts(frac)
    const product = BigInt(priceCents) * num
    const q = product / den
    return product % den * 2n >= den ? (q + 1n).toString() : q.toString()
  } catch {
    return null
  }
}
