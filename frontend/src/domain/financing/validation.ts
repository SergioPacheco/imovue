import {
  FINANCING_LIMITS,
  type AmortizationSystem,
  type Cents,
  type FinancingInputDto,
  type RateInput,
} from './types'

/**
 * Etapa 1 · PR 9. Validação do DTO e do formulário.
 *
 * Recusa `NaN`, infinito, negativos e entradas fora dos limites com mensagem
 * específica por campo. A UI recebe percentuais e converte para fração decimal;
 * o contrato nunca mistura as duas unidades. Limites são técnicos, não
 * condições comerciais ou jurídicas.
 */

export interface ValidationError {
  field: string
  code: string
  message: string
}

export type ValidationResult =
  | { ok: true; input: FinancingInputDto }
  | { ok: false; errors: ValidationError[] }

const CENTS_RE = /^\d+$/
// Entrada do usuário limita a 12 casas (percentToFraction); o DTO aceita até 36
// para acomodar conversões exatas (efetiva anual → mensal).
const FRACTION_RE = /^\d+(?:\.\d{1,36})?$/
const SCIENTIFIC_RE = /[eE]/

function isRateInput(value: unknown): value is RateInput {
  if (typeof value !== 'object' || value === null) return false
  const r = value as Record<string, unknown>
  if (r.kind === 'effective-monthly' || r.kind === 'effective-annual') {
    return typeof r.value === 'string'
  }
  return r.kind === 'nominal-annual' && typeof r.value === 'string' && r.compoundsPerYear === 12
}

function checkRate(kind: RateInput['kind'], value: string, errors: ValidationError[]) {
  if (typeof value !== 'string' || !value.trim() || SCIENTIFIC_RE.test(value) || !FRACTION_RE.test(value.trim())) {
    errors.push({ field: 'rate', code: 'RATE_FORMAT', message: 'Taxa deve ser fração decimal com até 36 casas, sem notação científica.' })
    return
  }
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0) {
    errors.push({ field: 'rate', code: 'RATE_NEGATIVE', message: 'Taxa não pode ser negativa.' })
    return
  }
  const max = kind === 'effective-monthly' ? Number(FINANCING_LIMITS.maxMonthlyRate) : Number(FINANCING_LIMITS.maxAnnualRate)
  if (num > max) {
    errors.push({
      field: 'rate', code: 'RATE_ABOVE_LIMIT',
      message: kind === 'effective-monthly'
        ? `Taxa mensal acima do limite técnico de ${Number(FINANCING_LIMITS.maxMonthlyRate) * 100}%.`
        : `Taxa anual acima do limite técnico de ${Number(FINANCING_LIMITS.maxAnnualRate) * 100}%.`,
    })
  }
}

export function validateFinancingInput(raw: unknown): ValidationResult {
  const errors: ValidationError[] = []
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, errors: [{ field: 'input', code: 'INPUT_TYPE', message: 'Entrada inválida.' }] }
  }
  const r = raw as Record<string, unknown>

  if (r.schemaVersion !== 1) {
    errors.push({ field: 'schemaVersion', code: 'SCHEMA_VERSION', message: 'Versão de formato desconhecida (esperado: 1).' })
  }
  if (typeof r.propertyPriceCents !== 'string' || !CENTS_RE.test(r.propertyPriceCents)) {
    errors.push({ field: 'propertyPriceCents', code: 'PRICE_FORMAT', message: 'Preço deve ser inteiro não negativo em centavos.' })
  } else {
    const price = BigInt(r.propertyPriceCents)
    if (price <= 0n) errors.push({ field: 'propertyPriceCents', code: 'PRICE_NON_POSITIVE', message: 'Preço do imóvel deve ser maior que zero.' })
    if (price > BigInt(FINANCING_LIMITS.maxPriceCents)) {
      errors.push({ field: 'propertyPriceCents', code: 'PRICE_ABOVE_LIMIT', message: 'Preço acima do limite técnico de R$ 10 bilhões.' })
    }
  }
  if (typeof r.downPaymentCents !== 'string' || !CENTS_RE.test(r.downPaymentCents)) {
    errors.push({ field: 'downPaymentCents', code: 'DOWN_FORMAT', message: 'Entrada deve ser inteiro não negativo em centavos.' })
  } else if (typeof r.propertyPriceCents === 'string' && CENTS_RE.test(r.propertyPriceCents)
    && BigInt(r.downPaymentCents) > BigInt(r.propertyPriceCents)) {
    errors.push({ field: 'downPaymentCents', code: 'DOWN_ABOVE_PRICE', message: 'Entrada não pode ser maior que o preço do imóvel.' })
  }
  if (!isRateInput(r.rate)) {
    errors.push({ field: 'rate', code: 'RATE_TYPE', message: 'Convenção de taxa desconhecida.' })
  } else {
    checkRate(r.rate.kind, r.rate.value, errors)
  }
  if (typeof r.termMonths !== 'number' || !Number.isInteger(r.termMonths)) {
    errors.push({ field: 'termMonths', code: 'TERM_TYPE', message: 'Prazo deve ser número inteiro de meses.' })
  } else if (r.termMonths < FINANCING_LIMITS.minTermMonths || r.termMonths > FINANCING_LIMITS.maxTermMonths) {
    errors.push({ field: 'termMonths', code: 'TERM_RANGE', message: `Prazo deve estar entre ${FINANCING_LIMITS.minTermMonths} e ${FINANCING_LIMITS.maxTermMonths} meses (limite técnico).` })
  }
  if (r.system !== 'SAC' && r.system !== 'PRICE') {
    errors.push({ field: 'system', code: 'SYSTEM_TYPE', message: 'Sistema deve ser SAC ou PRICE.' })
  }
  if (errors.length) return { ok: false, errors }
  return { ok: true, input: raw as FinancingInputDto }
}

export interface FinancingFormState {
  priceBRL: string
  downBRL: string
  rateKind: RateInput['kind']
  /** Percentual na UI (ex.: '7.5' = 7,5%). Convertido para fração no contrato. */
  ratePercent: string
  termMonths: string
  system: AmortizationSystem
}

const BRL_RE = /^\d+(?:\.\d{1,2})?$/

function brlToCents(raw: string): bigint | null {
  const v = raw.trim().replace(/\s+/g, '')
  if (!BRL_RE.test(v)) return null
  const [int, frac = ''] = v.split('.')
  return BigInt(int) * 100n + BigInt(frac.padEnd(2, '0'))
}

function percentToFraction(raw: string, dtoPrecision = false): string | null {
  const v = raw.trim()
  const pattern = dtoPrecision ? /^\d+(?:\.\d{1,34})?$/ : /^\d+(?:\.\d{1,10})?$/
  if (SCIENTIFIC_RE.test(v) || !pattern.test(v)) return null
  const num = Number(v)
  if (!Number.isFinite(num) || num < 0) return null
  // Desloca a vírgula em 2 casas de forma exata por string.
  const [int, frac = ''] = v.split('.')
  const digits = (int + frac).replace(/^0+(?=\d)/, '') || '0'
  const scale = frac.length + 2
  if (scale <= digits.length) {
    const head = digits.slice(0, digits.length - scale) || '0'
    const tail = digits.slice(digits.length - scale).replace(/0+$/, '')
    return tail ? `${head}.${tail}` : head
  }
  return `0.${'0'.repeat(scale - digits.length)}${digits}`.replace(/0+$/, '').replace(/\.$/, '') || '0'
}

/** Converte o formulário (percentuais) para o DTO (frações). Erros por campo. */
export function parseFinancingForm(form: FinancingFormState, options?: { dtoPrecision: boolean }): ValidationResult {
  const errors: ValidationError[] = []
  const price = brlToCents(form.priceBRL)
  if (price === null) errors.push({ field: 'priceBRL', code: 'PRICE_FORMAT', message: 'Preço inválido. Use reais com até 2 decimais (ex.: 250000.50).' })
  const down = brlToCents(form.downBRL || '0')
  if (down === null) errors.push({ field: 'downBRL', code: 'DOWN_FORMAT', message: 'Entrada inválida. Use reais com até 2 decimais.' })
  const fraction = percentToFraction(form.ratePercent, options?.dtoPrecision)
  if (fraction === null) errors.push({ field: 'ratePercent', code: 'RATE_FORMAT', message: 'Taxa inválida. Use percentual com até 10 decimais, sem notação científica.' })
  const term = form.termMonths.trim()
  const termMonths = /^\d+$/.test(term) ? Number(term) : NaN
  if (!Number.isInteger(termMonths)) errors.push({ field: 'termMonths', code: 'TERM_TYPE', message: 'Prazo inválido. Use número inteiro de meses.' })
  if (form.system !== 'SAC' && form.system !== 'PRICE') {
    errors.push({ field: 'system', code: 'SYSTEM_TYPE', message: 'Sistema deve ser SAC ou PRICE.' })
  }
  if (errors.length) return { ok: false, errors }
  const rate: RateInput = form.rateKind === 'nominal-annual'
    ? { kind: 'nominal-annual', value: fraction as string, compoundsPerYear: 12 }
    : { kind: form.rateKind, value: fraction as string }
  return validateFinancingInput({
    schemaVersion: 1,
    propertyPriceCents: (price as bigint).toString(),
    downPaymentCents: (down as bigint).toString(),
    rate,
    termMonths,
    system: form.system,
  })
}
