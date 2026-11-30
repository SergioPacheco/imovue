import { buildSchedule, type BuiltSchedule } from './amortizationSchedule'
import { divHalfUp, type RateFraction } from './rateConversion'

/**
 * Etapa 1 · PR 10. SAC: `Amortizacao = PV/n` (half-up), `Juros(t) =
 * SaldoAnterior × i` (half-up), `Prestacao(t) = Amortizacao + Juros(t)`,
 * `Saldo(t) = max(0, SaldoAnterior − Amortizacao)`. Última parcela liquida.
 */
export function regularAmortization(principal: bigint, months: number): bigint {
  return divHalfUp(principal, BigInt(months))
}

export function buildSacSchedule(principal: bigint, months: number, rate: RateFraction): BuiltSchedule {
  return buildSchedule({ principal, months, rate, regular: regularAmortization(principal, months), mode: 'sac' })
}
