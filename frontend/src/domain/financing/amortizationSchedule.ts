import { divHalfUp, type RateFraction } from './rateConversion'

/**
 * Etapa 1 · PR 10. Núcleo temporal compartilhado por SAC e PRICE.
 *
 * Convenção: períodos mensais uniformes, primeira parcela ao final do primeiro
 * mês, sem calendário bancário. Sem carência, amortização extraordinária,
 * despesas financiadas, correção monetária, seguros ou tarifas — o motor
 * calcula somente principal e juros (parcela base). Funções puras.
 */

export interface BuiltInstallment {
  interest: bigint
  principal: bigint
  payment: bigint
  balance: bigint
}

export interface BuiltSchedule {
  installments: BuiltInstallment[]
  totalInterest: bigint
  totalPrincipal: bigint
  /** Última parcela liquidou residual de centavos antes do fim do prazo. */
  settledEarly: boolean
  /** SAC com amortização regular arredondada para zero (saldos muito pequenos). */
  zeroRegular: boolean
}

export class NonAmortizingError extends Error {
  readonly code = 'PRICE_NAO_AMORTIZA'
  constructor() {
    super('A combinação de valor, taxa e prazo não amortiza: a parcela base não cobre os juros do primeiro mês.')
  }
}

export function buildSchedule(options: {
  principal: bigint
  months: number
  rate: RateFraction
  /** SAC: amortização regular. PRICE: parcela base regular. */
  regular: bigint
  mode: 'sac' | 'price'
}): BuiltSchedule {
  const { principal, months, rate, regular, mode } = options
  const installments: BuiltInstallment[] = []
  let totalInterest = 0n
  let totalPrincipal = 0n
  let balance = principal
  let settledEarly = false
  const zeroRegular = mode === 'sac' && regular === 0n && principal > 0n

  for (let t = 1; t <= months; t++) {
    if (balance === 0n) {
      installments.push({ interest: 0n, principal: 0n, payment: 0n, balance: 0n })
      settledEarly = true
      continue
    }
    const interest = divHalfUp(balance * rate.num, rate.den)
    let amort: bigint
    if (t === months) {
      amort = balance // última parcela liquida o residual
    } else if (mode === 'sac') {
      amort = regular < balance ? regular : balance
    } else {
      const raw = regular - interest
      if (raw <= 0n) throw new NonAmortizingError()
      amort = raw < balance ? raw : balance
    }
    balance -= amort
    totalInterest += interest
    totalPrincipal += amort
    installments.push({ interest, principal: amort, payment: amort + interest, balance })
    if (balance === 0n && t < months) settledEarly = true
  }
  return { installments, totalInterest, totalPrincipal, settledEarly, zeroRegular }
}
