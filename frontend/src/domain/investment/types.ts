import type { AcquisitionInputDto, Cents } from '@/domain/acquisition/acquisitionCosts'
import type { FinancingInputDto } from '@/domain/financing/types'

/**
 * Etapa 2 · PR 13. Contrato da viabilidade de revenda (à vista e financiada).
 *
 * Convenção de calendário (seção 7 da proposta):
 * - t = 0: compra — entrada (ou preço à vista) + despesas de aquisição +
 *   reforma/desocupação alocadas ao mês 0.
 * - t = 1..k: parcelas e despesas no fim de cada mês (k = 1..600).
 * - t = k: primeiro a parcela do mês (se existir), depois venda, despesas da
 *   venda, imposto e quitação do saldo remanescente (posterior à parcela k,
 *   ou zero se o financiamento terminou).
 * - Sem cálculo diário, amortização antecipada parcial, aluguel durante a obra
 *   ou refinanciamento. Desembolsos após a venda exigem outra versão do modelo.
 */
export type InvestmentCents = Cents

export interface ResalePurchase {
  /** Preço integral de compra (custo econômico usa o integral, sempre). */
  precoCents: Cents
  /** Entrada em centavos; null = compra à vista (saída = preço integral). */
  entradaCents: Cents | null
  /** Núcleo de aquisição (módulo B organiza; sem repetir valores). */
  aquisicao: AcquisitionInputDto
  reformaCents: Cents
  /** Mês alocado da reforma: 0 (na compra) .. k. */
  reformaMes: number
  desocupacaoCents: Cents
  /** Mês alocado da desocupação: 0 .. k. */
  desocupacaoMes: number
  /** Hipótese constante manual por mês (t = 1..k). */
  manutencaoMensalCents: Cents
  /** Seguros/tarifas como hipótese constante manual (t = 1..k), separados dos juros. */
  encargosMensaisCents: Cents
}

export interface ResaleFinancing {
  /** Composição via motor compartilhado (sem recalcular SAC/PRICE aqui). Null = à vista. */
  input: FinancingInputDto | null
}

export interface ResaleSale {
  precoCents: Cents
  /** Mês da venda k (1..600). */
  mes: number
  despesasFixasCents: Cents
  /** Percentual sobre o preço bruto de venda (ex.: corretagem), fração decimal. */
  despesasPercentual: string
  /** Imposto informado; null = desconhecido (resultado parcial). */
  impostoCents: Cents | null
}

export interface ResaleInputDto {
  schemaVersion: 1
  compra: ResalePurchase
  financiamento: ResaleFinancing
  venda: ResaleSale
}

export interface CashFlowRow {
  month: number
  saidasCents: Cents
  entradasCents: Cents
  saldoDevedorCents: Cents
  acumuladoCents: Cents
}

export interface ResaleMetricsDto {
  receitaLiquidaCents: Cents
  custoEconomicoCents: Cents
  lucroLiquidoCents: Cents
  saidasCapitalCents: Cents
  recebimentoFinalCents: Cents
  resultadoCaixaCents: Cents
  /** Reconciliação obrigatória: lucro === caixa, em centavos. */
  reconciliado: boolean
  desembolsoInicialCents: Cents
  necessidadeMaximaCents: Cents
  /** Aporte adicional de fechamento (venda insuficiente para quitar). */
  aporteFechamentoCents: Cents
  /** Basis points (53.33% = 5333); null quando denominador zero. */
  roiBp: string | null
  /** Margem sobre o preço bruto; null quando preço ≤ 0. */
  margemBp: string | null
  /** TIR mensal do calendário (fração); null sem raiz. Não substitui custo de oportunidade. */
  tirMensal: string | null
  /** TIR anualizada efetiva ((1+r)^12 − 1); null sem raiz. */
  tirAnualizada: string | null
  /** Preço que zera o resultado; null sem solução finita ou sem hipótese tributária. */
  pontoEquilibrioCents: Cents | null
  pontoEquilibrioNota: string
}

export interface ResaleResultDto {
  engineVersion: typeof INVESTMENT_ENGINE
  roundingPolicy: typeof INVESTMENT_ROUNDING
  metrics: ResaleMetricsDto
  cashFlow: CashFlowRow[]
  /** Meses 1..k com parcela paga; juros totais pagos até a venda. */
  jurosPagosCents: Cents
  amortizacaoPagaCents: Cents
  parcelasPagas: number
  saldoNaVendaCents: Cents
  /** Resultado parcial quando há desconhecidos (sem rótulo de aprovação). */
  parcial: boolean
  desconhecidos: string[]
  assumptions: string[]
  warnings: string[]
}

export interface ScenarioDef {
  id: string
  rotulo: string
  overrides: ScenarioOverrides
}

export interface ScenarioOverrides {
  precoVendaCents?: Cents
  mes?: number
  reformaCents?: Cents
  desocupacaoCents?: Cents
  manutencaoMensalCents?: Cents
  despesasFixasCents?: Cents
  despesasPercentual?: string
  /** null explícito = imposto desconhecido neste cenário. */
  impostoCents?: Cents | null
  sistemaFinanciamento?: 'SAC' | 'PRICE'
  prazoFinanciamento?: number
  taxaFinanciamentoPercent?: string
}

export const INVESTMENT_ENGINE = 'investment-v1' as const
export const INVESTMENT_ROUNDING = 'half-up-per-installment-v1' as const
