import { buildPriceSchedule } from './price'
import { buildSacSchedule } from './sac'
import { fractionToDecimalString, rateToFraction } from './rateConversion'
import { validateFinancingInput } from './validation'
import {
  FINANCING_ENGINE,
  FINANCING_ROUNDING,
  type FinancingInputDto,
  type FinancingResultDto,
} from './types'

/**
 * Etapa 1 · PR 10. Calculadora de financiamento (parcela base).
 *
 * Entrada validada → resultado + avisos; sem efeitos colaterais. Seguros,
 * tarifas, correção monetária, elegibilidade bancária e CET estão fora do
 * escopo e aparecem como exclusões junto ao resultado, nunca como zero.
 */

const RATE_LABEL: Record<FinancingInputDto['rate']['kind'], string> = {
  'effective-monthly': 'efetiva mensal',
  'effective-annual': 'efetiva anual',
  'nominal-annual': 'nominal anual com capitalização mensal',
}

export function calculateFinancing(raw: FinancingInputDto): FinancingResultDto {
  const checked = validateFinancingInput(raw)
  if (!checked.ok) {
    throw new Error(`Entrada de financiamento inválida: ${checked.errors.map(e => e.message).join(' ')}`)
  }
  const input = checked.input
  const price = BigInt(input.propertyPriceCents)
  const down = BigInt(input.downPaymentCents)
  const principal = price - down
  const rate = rateToFraction(input.rate)
  const monthlyRate = fractionToDecimalString(rate.num, rate.den)

  const baseAssumptions = [
    `Taxa ${RATE_LABEL[input.rate.kind]} fixa, sem correção monetária ou mudança de indexador.`,
    'Períodos mensais uniformes; primeira parcela ao final do primeiro mês, sem carência.',
    'Parcela base = amortização + juros. Exclui seguros (MIP/DFI), tarifas, correção (TR), elegibilidade bancária e CET.',
    `Motor ${FINANCING_ENGINE}; arredondamento ${FINANCING_ROUNDING}.`,
  ]

  if (principal === 0n) {
    return {
      engineVersion: FINANCING_ENGINE,
      roundingPolicy: FINANCING_ROUNDING,
      principalCents: '0',
      effectiveMonthlyRate: monthlyRate,
      installments: [],
      totalInterestCents: '0',
      totalBasePaymentsCents: '0',
      assumptions: ['Entrada de 100%: principal e totais zerados, cronograma vazio; nenhum encargo externo presumido.', ...baseAssumptions],
      warnings: [],
    }
  }

  const schedule = input.system === 'SAC'
    ? buildSacSchedule(principal, input.termMonths, rate)
    : buildPriceSchedule(principal, input.termMonths, rate)

  const warnings: string[] = []
  if (schedule.settledEarly) {
    warnings.push('Liquidação antecipada por arredondamento de centavos: parcelas posteriores zeradas; a última parcela com valor liquida o residual.')
  }
  if (schedule.zeroRegular) {
    warnings.push('Amortização regular arredondada para zero no SAC (saldo muito pequeno); liquidação na última parcela.')
  }

  return {
    engineVersion: FINANCING_ENGINE,
    roundingPolicy: FINANCING_ROUNDING,
    principalCents: principal.toString(),
    effectiveMonthlyRate: monthlyRate,
    installments: schedule.installments.map((inst, i) => ({
      number: i + 1,
      interestCents: inst.interest.toString(),
      principalCents: inst.principal.toString(),
      basePaymentCents: inst.payment.toString(),
      remainingBalanceCents: inst.balance.toString(),
    })),
    totalInterestCents: schedule.totalInterest.toString(),
    totalBasePaymentsCents: (schedule.totalInterest + schedule.totalPrincipal).toString(),
    assumptions: baseAssumptions,
    warnings,
  }
}
