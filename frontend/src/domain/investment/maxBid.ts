import { calculateFinancing } from '@/domain/financing/financingCalculator'
import { divHalfUp } from '@/domain/financing/rateConversion'
import { validateFinancingInput } from '@/domain/financing/validation'
import { toBasisPoints } from '@/domain/investment/roiCalculator'
import type { Cents, RateInput } from '@/domain/financing/types'
import type { AmortizationSystem } from '@/domain/financing/types'

/**
 * Etapa 5 (antecipação técnica) · Calculadora de lance máximo (teto de compra).
 *
 * Teto = maior preço P com ROI(P) ≥ retorno mínimo, dados preço de saída
 * pretendido, custos conhecidos, custo do capital e retorno mínimo desejado.
 * G(P) = resultado(P) − rmin·saídas(P) é decrescente em P (rmin ≥ 0):
 * bisseção inteira exata em centavos, com o motor compartilhado por iteração.
 * Simulação — nunca recomendação garantida. Entradas todas conhecidas
 * (sem nulls); desconhecidos pertencem à Viabilidade, não ao teto.
 */

export interface MaxBidInput {
  schemaVersion: 1
  precoSaidaCents: Cents
  mes: number
  despAquisicaoCents: Cents
  itbiFrac: string
  escrituraFrac: string
  reformaCents: Cents
  desocupacaoCents: Cents
  manutencaoMensalCents: Cents
  encargosMensaisCents: Cents
  /** Fração da entrada sobre o preço (0 = sem entrada; 1 = à vista). */
  entradaFrac: string
  taxa: RateInput
  prazoMeses: number
  sistema: AmortizationSystem
  despVendaFixasCents: Cents
  despVendaPct: string
  impostoCents: Cents
  /** Retorno mínimo exigido, fração (0 = ponto de equilíbrio). */
  roiMinimoFrac: string
}

export interface MaxBidResult {
  engineVersion: 'investment-v1'
  tetoCents: Cents
  roiNoTetoBp: string
  resultadoNoTetoCents: Cents
  saidasNoTetoCents: Cents
  capped: boolean
  assumptions: string[]
  warnings: string[]
}

export interface MaxBidError {
  field: string
  code: string
  message: string
}

const CENTS_RE = /^\d+$/
const FRAC_RE = /^\d+(?:\.\d{1,12})?$/
const CAP_CENTS = 1000000000000n // R$ 10 bi, consistente com o teto do financiamento

function fracParts(value: string): { num: bigint; den: bigint } {
  const m = /^(\d+)(?:\.(\d{1,12}))?$/.exec(value.trim())
  if (!m) throw new Error(`fração inválida: ${value}`)
  return { num: BigInt(m[1] + (m[2] ?? '')), den: 10n ** BigInt((m[2] ?? '').length) }
}

function applyFrac(price: bigint, frac: string): bigint {
  const { num, den } = fracParts(frac)
  return divHalfUp(price * num, den)
}

export function validateMaxBidInput(raw: unknown): { ok: true; input: MaxBidInput } | { ok: false; errors: MaxBidError[] } {
  const errors: MaxBidError[] = []
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, errors: [{ field: 'input', code: 'INPUT_TYPE', message: 'Entrada inválida.' }] }
  }
  const r = raw as Record<string, unknown>
  if (r.schemaVersion !== 1) errors.push({ field: 'schemaVersion', code: 'SCHEMA_VERSION', message: 'Versão desconhecida (esperado: 1).' })
  const need = (key: string, label: string, positive: boolean) => {
    const v = r[key]
    if (typeof v !== 'string' || !CENTS_RE.test(v) || (positive && BigInt(v) <= 0n)) {
      errors.push({ field: key, code: 'CENTS_FORMAT', message: `${label}: centavos ${positive ? 'positivos' : 'não negativos'}.` })
    }
  }
  need('precoSaidaCents', 'Preço de saída', true)
  need('despAquisicaoCents', 'Despesas de aquisição', false)
  need('reformaCents', 'Reforma', false)
  need('desocupacaoCents', 'Desocupação', false)
  need('manutencaoMensalCents', 'Manutenção mensal', false)
  need('encargosMensaisCents', 'Encargos mensais', false)
  need('despVendaFixasCents', 'Despesas fixas de venda', false)
  need('impostoCents', 'Imposto', false)
  const frac = (key: string, label: string, max: number) => {
    const v = r[key]
    if (typeof v !== 'string' || !FRAC_RE.test(v.trim()) || Number(v) < 0 || Number(v) > max) {
      errors.push({ field: key, code: 'FRAC_RANGE', message: `${label}: fração decimal entre 0 e ${max}.` })
    }
  }
  frac('itbiFrac', 'ITBI', 1)
  frac('escrituraFrac', 'Escritura', 1)
  frac('entradaFrac', 'Entrada', 1)
  frac('despVendaPct', 'Percentual de venda', 1)
  if (typeof r.despVendaPct === 'string' && Number(r.despVendaPct) >= 1) {
    errors.push({ field: 'despVendaPct', code: 'FRAC_RANGE', message: 'Percentual de venda deve ser menor que 1.' })
  }
  frac('roiMinimoFrac', 'Retorno mínimo', 10)
  if (typeof r.mes !== 'number' || !Number.isInteger(r.mes) || r.mes < 1 || r.mes > 600) {
    errors.push({ field: 'mes', code: 'MONTH_RANGE', message: 'Mês deve ser inteiro de 1 a 600.' })
  }
  if (r.sistema !== 'SAC' && r.sistema !== 'PRICE') {
    errors.push({ field: 'sistema', code: 'SYSTEM_TYPE', message: 'Sistema deve ser SAC ou PRICE.' })
  }
  // Taxa/prazo validados pelo contrato do financiamento (sonda com preço fictício).
  if (typeof r.taxa === 'object' && r.taxa !== null && typeof r.prazoMeses === 'number') {
    const probe = validateFinancingInput({
      schemaVersion: 1, propertyPriceCents: '100000', downPaymentCents: '0',
      rate: r.taxa as RateInput, termMonths: r.prazoMeses, system: r.sistema,
    })
    if (!probe.ok) {
      errors.push(...probe.errors.map(e => ({ field: `taxa.${e.field}`, code: e.code, message: e.message })))
    }
  } else {
    errors.push({ field: 'taxa', code: 'RATE_TYPE', message: 'Taxa/prazo inválidos.' })
  }
  if (errors.length) return { ok: false, errors }
  return { ok: true, input: raw as MaxBidInput }
}

interface Economics {
  resultado: bigint
  saidas: bigint
  saldo: bigint
  juros: bigint
  parcelas: bigint
}

function economicsAt(input: MaxBidInput, price: bigint): Economics {
  const k = input.mes
  const down = applyFrac(price, input.entradaFrac)
  const principal = price - down
  const itbi = applyFrac(price, input.itbiFrac)
  const escr = applyFrac(price, input.escrituraFrac)
  const reforma = BigInt(input.reformaCents)
  const desoc = BigInt(input.desocupacaoCents)
  const manut = BigInt(input.manutencaoMensalCents) * BigInt(k)
  const encargos = BigInt(input.encargosMensaisCents) * BigInt(k)
  const despAq = BigInt(input.despAquisicaoCents) + itbi + escr

  let juros = 0n
  let parcelas = 0n
  let saldo = 0n
  if (principal > 0n) {
    const sched = calculateFinancing({
      schemaVersion: 1,
      propertyPriceCents: price.toString(),
      downPaymentCents: down.toString(),
      rate: input.taxa,
      termMonths: input.prazoMeses,
      system: input.sistema,
    })
    const rows = sched.installments
    const paid = Math.min(k, rows.length)
    for (let t = 0; t < paid; t++) {
      juros += BigInt(rows[t].interestCents)
      parcelas += BigInt(rows[t].basePaymentCents)
    }
    saldo = k <= rows.length ? BigInt(rows[k - 1].remainingBalanceCents) : 0n
  }

  const sale = BigInt(input.precoSaidaCents)
  const despPct = applyFrac(sale, input.despVendaPct)
  const receita = sale - BigInt(input.despVendaFixasCents) - despPct - BigInt(input.impostoCents)
  const saidas = down + despAq + reforma + desoc + manut + parcelas + encargos
  const resultado = receita - saldo - saidas
  return { resultado, saidas, saldo, juros, parcelas }
}

export function calculateMaxBid(raw: MaxBidInput): MaxBidResult {
  const checked = validateMaxBidInput(raw)
  if (!checked.ok) {
    throw new Error(`Lance máximo inválido: ${checked.errors.map(e => e.message).join(' ')}`)
  }
  const input = checked.input
  const { num: rNum, den: rDen } = fracParts(input.roiMinimoFrac)
  // G(P) = resultado − rmin·saídas, decrescente em P.
  const g = (price: bigint): bigint => {
    const e = economicsAt(input, price)
    return e.resultado * rDen - rNum * e.saidas
  }
  if (g(0n) < 0n) {
    throw new Error('Nem de graça o retorno mínimo é atingido nestas premissas.')
  }
  let hi = BigInt(input.precoSaidaCents) || 1n
  if (hi > CAP_CENTS) hi = CAP_CENTS
  let capped = false
  while (g(hi) >= 0n) {
    if (hi >= CAP_CENTS) {
      capped = true
      break
    }
    hi = hi * 2n > CAP_CENTS ? CAP_CENTS : hi * 2n
  }
  let lo = 0n
  if (!capped) {
    for (let i = 0; i < 60 && hi - lo > 1n; i++) {
      const mid = (lo + hi) / 2n + ((lo + hi) % 2n)
      if (g(mid) >= 0n) lo = mid
      else hi = mid
    }
  } else {
    lo = hi
  }
  const fin = economicsAt(input, lo)
  return {
    engineVersion: 'investment-v1',
    tetoCents: lo.toString(),
    roiNoTetoBp: toBasisPoints(fin.resultado, fin.saidas) ?? '0',
    resultadoNoTetoCents: fin.resultado.toString(),
    saidasNoTetoCents: fin.saidas.toString(),
    capped,
    assumptions: [
      'Teto = maior preço em centavos com ROI ≥ retorno mínimo, nas premissas fixadas.',
      'Entrada e percentuais de aquisição aplicados sobre o preço candidato; financiamento recomposto pelo motor a cada iteração.',
      'Simulação — nunca recomendação garantida de lance.',
    ],
    warnings: capped ? ['Teto atingiu o limite técnico de R$ 10 bilhões; acima disso o modelo não avalia.'] : [],
  }
}

/** Verificador público: ROI em basis points de um preço candidato (para testes e UI). */
export function checkBid(raw: MaxBidInput, priceCents: Cents): { roiBp: string | null; resultadoCents: Cents; saidasCents: Cents } {
  const checked = validateMaxBidInput(raw)
  if (!checked.ok) {
    throw new Error(`Lance máximo inválido: ${checked.errors.map(e => e.message).join(' ')}`)
  }
  const e = economicsAt(checked.input, BigInt(priceCents))
  return {
    roiBp: toBasisPoints(e.resultado, e.saidas),
    resultadoCents: e.resultado.toString(),
    saidasCents: e.saidas.toString(),
  }
}
