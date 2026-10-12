/**
 * Etapa 1 · PR 9. Contrato de intercâmbio e persistência do financiamento.
 *
 * Valores em centavos são strings inteiras no DTO JSON (`bigint` nunca
 * atravessa armazenamento, URL ou exportação). O motor valida e converte para
 * sua representação interna; a estratégia está em `rateConversion.ts` e a
 * evidência em `docs/FINANCEIRO.md`.
 */
export type Cents = string // inteiro não negativo, validado; ex.: '30000000'

export type AmortizationSystem = 'SAC' | 'PRICE'

export type RateInput =
  | { kind: 'effective-monthly'; value: string }
  | { kind: 'effective-annual'; value: string }
  | { kind: 'nominal-annual'; value: string; compoundsPerYear: 12 }

export interface FinancingInputDto {
  schemaVersion: 1
  propertyPriceCents: Cents
  downPaymentCents: Cents
  /** Fração decimal; '0.12' representa 12% (valor ilustrativo). UI envia percentual e converte. */
  rate: RateInput
  termMonths: number
  system: AmortizationSystem
}

export interface InstallmentDto {
  number: number
  interestCents: Cents
  principalCents: Cents
  /** Amortização + juros; sem encargos externos. */
  basePaymentCents: Cents
  remainingBalanceCents: Cents
}

export interface FinancingResultDto {
  engineVersion: typeof FINANCING_ENGINE
  roundingPolicy: typeof FINANCING_ROUNDING
  principalCents: Cents
  /** Taxa mensal efetiva em fração decimal, precisão total (nunca o % exibido). */
  effectiveMonthlyRate: string
  installments: InstallmentDto[]
  totalInterestCents: Cents
  totalBasePaymentsCents: Cents
  assumptions: string[]
  warnings: string[]
}

export const FINANCING_ENGINE = 'financing-v1' as const
export const FINANCING_ROUNDING = 'half-up-per-installment-v1' as const

/** Limites técnicos do simulador (não condições comerciais ou jurídicas). */
export const FINANCING_LIMITS = {
  maxPriceCents: '1000000000000', // R$ 10 bilhões
  maxTermMonths: 600,
  minTermMonths: 1,
  maxMonthlyRate: '0.10', // 10% a.m.
  maxAnnualRate: '1', // 100% a.a.
  maxRateFractionDigits: 12,
} as const
