import { buildCashFlow, divHalfUp, settleFinancing } from './cashFlow'
import { applyScenario, diffScenario, type ScenarioOutcome } from './saleScenarios'
import { computeMetrics } from './roiCalculator'
import { knownAcquisitionCosts, validateResaleInput } from './validation'
import {
  INVESTMENT_ENGINE,
  INVESTMENT_ROUNDING,
  type ResaleInputDto,
  type ResaleResultDto,
  type ScenarioDef,
} from './types'

/**
 * Etapa 2 · PR 13. Orquestrador da revenda.
 *
 * Compõe aquisição (módulo B) e financiamento (módulo A) no fluxo de caixa,
 * sem recalcular SAC/PRICE nem duplicar preço, entrada ou despesas.
 * Compras à vista e financiadas reconciliam resultado econômico, caixa e
 * saldo devedor exatamente em centavos (invariante verificada).
 */

export function calculateResale(raw: ResaleInputDto): ResaleResultDto {
  const checked = validateResaleInput(raw)
  if (!checked.ok) {
    throw new Error(`Revenda inválida: ${checked.errors.map(e => e.message).join(' ')}`)
  }
  const input = checked.input
  const { total: despesasAq, desconhecidos: desconhecidosAq } = knownAcquisitionCosts(input)
  const settled = settleFinancing(input)

  const pct = /^(\d+)(?:\.(\d{1,12}))?$/.exec(input.venda.despesasPercentual.trim())!
  const despesasPct = divHalfUp(
    BigInt(input.venda.precoCents) * BigInt(pct[1] + (pct[2] ?? '')),
    10n ** BigInt((pct[2] ?? '').length),
  )
  const imposto = input.venda.impostoCents !== null ? BigInt(input.venda.impostoCents) : 0n
  const receitaLiquida = BigInt(input.venda.precoCents) - BigInt(input.venda.despesasFixasCents) - despesasPct - imposto

  const cash = buildCashFlow(input, settled, despesasAq, receitaLiquida)
  const metrics = computeMetrics({ input, settled, cash, despesasAq })

  const desconhecidos = [...desconhecidosAq]
  if (input.venda.impostoCents === null) desconhecidos.push('Imposto sobre ganho de capital')

  const assumptions = [
    'Calendário mensal: compra em t = 0; parcelas e despesas no fim de cada mês; em t = k, primeiro a parcela do mês, depois venda, despesas, imposto e quitação.',
    'Sem cálculo diário, amortização antecipada parcial, aluguel durante a obra ou refinanciamento.',
    input.financiamento.input
      ? `Compra financiada (${input.financiamento.input.system}, ${input.financiamento.input.termMonths} meses); saldo de quitação posterior à parcela do mês da venda.`
      : 'Compra à vista: saída integral em t = 0, sem juros nem quitação.',
    `Motor ${INVESTMENT_ENGINE}; arredondamento ${INVESTMENT_ROUNDING}; composição dos motores de financiamento e aquisição sem recálculo.`,
  ]
  if (input.venda.impostoCents === null) {
    assumptions.push('Imposto calculado como zero por ausência de hipótese; resultado parcial — informe o valor para análise definitiva.')
  }
  const warnings = [...settled.warnings]
  if (BigInt(metrics.aporteFechamentoCents) > 0n) {
    warnings.push('Venda insuficiente para quitar a dívida: aporte adicional de fechamento incluído na necessidade de caixa, sem mascarar o déficit.')
  }
  if (BigInt(metrics.resultadoCaixaCents) < 0n) {
    warnings.push('Cenário com prejuízo nas premissas fixadas; nenhuma meta é dada como atingida.')
  }

  return {
    engineVersion: INVESTMENT_ENGINE,
    roundingPolicy: INVESTMENT_ROUNDING,
    metrics,
    cashFlow: cash.rows,
    jurosPagosCents: settled.jurosPagos.toString(),
    amortizacaoPagaCents: settled.amortizacaoPaga.toString(),
    parcelasPagas: settled.parcelasPagas,
    saldoNaVendaCents: settled.saldoNaVenda.toString(),
    parcial: desconhecidos.length > 0,
    desconhecidos,
    assumptions,
    warnings,
  }
}

export function runScenarios(base: ResaleInputDto, defs: ScenarioDef[]): ScenarioOutcome[] {
  return defs.map(def => {
    try {
      const effective = applyScenario(base, def.overrides)
      return { def, input: effective, result: calculateResale(effective), error: '', diferencas: diffScenario(base, effective) }
    } catch (e) {
      return { def, input: base, result: null, error: e instanceof Error ? e.message : 'Cenário inválido.', diferencas: [] }
    }
  })
}
