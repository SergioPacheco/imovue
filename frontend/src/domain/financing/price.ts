import { buildSchedule, type BuiltSchedule } from './amortizationSchedule'
import { divHalfUp, type RateFraction } from './rateConversion'

/**
 * Etapa 1 · PR 10. PRICE: `PMT = PV × i / (1 − (1+i)^(−n))`; se i = 0,
 * `PMT = PV/n`. A parcela regular é o half-up do valor racional exato
 * (potência via inteiros, sem ponto flutuante); a amortização deriva da
 * diferença para os juros arredondados, limitada ao saldo. Última ajusta.
 */
export function regularPayment(principal: bigint, months: number, rate: RateFraction): bigint {
  if (rate.num === 0n) return divHalfUp(principal, BigInt(months))
  const bigN = BigInt(months)
  const A = rate.num + rate.den // (1 + i) = A / den
  const powA = A ** bigN
  const powDen = rate.den ** bigN
  // PMT = PV × (num/den) / (1 − powDen/powA)
  return divHalfUp(principal * rate.num * powA, rate.den * (powA - powDen))
}

export function buildPriceSchedule(principal: bigint, months: number, rate: RateFraction): BuiltSchedule {
  return buildSchedule({ principal, months, rate, regular: regularPayment(principal, months, rate), mode: 'price' })
}
