import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calculateResale, runScenarios } from '../src/domain/investment/resaleCalculator.ts'
import { computeMetrics, toBasisPoints } from '../src/domain/investment/roiCalculator.ts'
import { buildCashFlow, settleFinancing } from '../src/domain/investment/cashFlow.ts'
import { applyScenario, defaultScenarios, diffScenario } from '../src/domain/investment/saleScenarios.ts'
import { validateResaleInput } from '../src/domain/investment/validation.ts'
import { exportStudy, validateStudy } from '../src/domain/investment/study.ts'

const aq = (precoCents, knownCents, unknowns = []) => ({
  schemaVersion: 1,
  precoCents,
  itens: [
    { id: 'custos', categoria: 'outros', rotulo: 'Custos conhecidos', fonte: 'teste', status: 'confirmed', amountCents: knownCents },
    ...unknowns.map((rotulo, i) => ({ id: `u${i}`, categoria: 'outros', rotulo, fonte: 'teste', status: 'unknown', amountCents: null })),
  ],
})

const finPrice = (over = {}) => ({
  schemaVersion: 1,
  propertyPriceCents: '30000000',
  downPaymentCents: '0',
  rate: { kind: 'effective-monthly', value: '0.01' },
  termMonths: 12,
  system: 'PRICE',
  ...over,
})

const base = (over = {}) => {
  const compra = {
    precoCents: '30000000', entradaCents: '0', aquisicao: aq('30000000', '1000000'),
    reformaCents: '500000', reformaMes: 0, desocupacaoCents: '0', desocupacaoMes: 0,
    manutencaoMensalCents: '100000', encargosMensaisCents: '50000',
  }
  const venda = { precoCents: '36000000', mes: 12, despesasFixasCents: '1000000', despesasPercentual: '0.05', impostoCents: '150000' }
  return {
    schemaVersion: 1,
    compra: { ...compra, ...(over.compra || {}) },
    financiamento: { input: 'financiamento' in over ? over.financiamento : finPrice() },
    venda: { ...venda, ...(over.venda || {}) },
  }
}

/* Caso verificado à mão a partir da fixture PRICE (PV 300000, 1% a.m., 12x):
   juros totais 1985563, última parcela 2665459, saldo final 0. */
test('financiada reconcilia lucro, caixa e saldo em centavos', () => {
  const result = calculateResale(base())
  assert.equal(result.engineVersion, 'investment-v1')
  assert.equal(result.metrics.receitaLiquidaCents, '33050000')
  assert.equal(result.metrics.custoEconomicoCents, '35285563')
  assert.equal(result.metrics.lucroLiquidoCents, '-2235563')
  assert.equal(result.metrics.resultadoCaixaCents, '-2235563')
  assert.equal(result.metrics.reconciliado, true)
  assert.equal(result.metrics.saidasCapitalCents, '35285563')
  assert.equal(result.metrics.recebimentoFinalCents, '33050000')
  assert.equal(result.jurosPagosCents, '1985563')
  assert.equal(result.amortizacaoPagaCents, '30000000')
  assert.equal(result.parcelasPagas, 12)
  assert.equal(result.saldoNaVendaCents, '0')
  assert.equal(result.metrics.desembolsoInicialCents, '1500000')
  // Maior déficit acumulado (saídas mensais antes da venda), não o resultado final.
  assert.equal(result.metrics.necessidadeMaximaCents, '32470104')
  assert.equal(result.metrics.aporteFechamentoCents, '0')
  assert.equal(result.metrics.roiBp, '-634')
  assert.equal(result.metrics.margemBp, '-621')
  assert.equal(result.metrics.pontoEquilibrioCents, '38353225')
  assert.equal(result.parcial, false)
  assert.ok(result.warnings.some(w => /prejuízo/.test(w)))
})

test('exemplo didático da proposta reconcilia em 24 mil e ROI 53,33%', () => {
  // Compra 100k, entrada 20k, despesa 10k, manutenção 2k, juros 5k, amort 8k;
  // empréstimo 80k, saldo 72k; venda 150k, despesas 9k, imposto zero.
  const settled = {
    financed: true, principalCents: 8000000n, monthlyOutflow: [1300000n],
    monthlyBalance: [7200000n], jurosPagos: 500000n, amortizacaoPaga: 800000n,
    parcelasPagas: 1, saldoNaVenda: 7200000n, warnings: [],
  }
  const input = {
    schemaVersion: 1,
    compra: {
      precoCents: '10000000', entradaCents: '2000000', aquisicao: aq('10000000', '1000000'),
      reformaCents: '0', reformaMes: 0, desocupacaoCents: '0', desocupacaoMes: 0,
      manutencaoMensalCents: '200000', encargosMensaisCents: '0',
    },
    financiamento: { input: null },
    venda: { precoCents: '15000000', mes: 1, despesasFixasCents: '900000', despesasPercentual: '0', impostoCents: '0' },
  }
  const receita = 15000000n - 900000n
  const cash = buildCashFlow(input, settled, 1000000n, receita)
  const m = computeMetrics({ input, settled, cash, despesasAq: 1000000n })
  assert.equal(m.lucroLiquidoCents, '2400000')
  assert.equal(m.resultadoCaixaCents, '2400000')
  assert.equal(m.roiBp, '5333')
  assert.equal(m.saidasCapitalCents, '4500000')
  assert.equal(m.recebimentoFinalCents, '6900000')
})

test('à vista reconcilia sem juros nem quitação', () => {
  const result = calculateResale(base({
    compra: { precoCents: '20000000', entradaCents: null, aquisicao: aq('20000000', '500000'), reformaCents: '0', reformaMes: 0, desocupacaoCents: '0', desocupacaoMes: 0, manutencaoMensalCents: '0', encargosMensaisCents: '0' },
    financiamento: null,
    venda: { precoCents: '25000000', mes: 6, despesasFixasCents: '0', despesasPercentual: '0', impostoCents: '0' },
  }))
  assert.equal(result.metrics.lucroLiquidoCents, '4500000')
  assert.equal(result.metrics.resultadoCaixaCents, '4500000')
  assert.equal(result.metrics.roiBp, '2195')
  assert.equal(result.parcelasPagas, 0)
  assert.equal(result.saldoNaVendaCents, '0')
  assert.equal(result.metrics.pontoEquilibrioCents, '20500000')
})

test('venda no 1º mês e após o fim do financiamento', () => {
  const mes1 = calculateResale(base({ venda: { precoCents: '36000000', mes: 1, despesasFixasCents: '0', despesasPercentual: '0', impostoCents: '0' } }))
  assert.equal(mes1.parcelasPagas, 1)
  assert.equal(mes1.jurosPagosCents, '300000')
  assert.equal(mes1.saldoNaVendaCents, '27634536')
  assert.equal(mes1.metrics.reconciliado, true)
  const apos = calculateResale(base({ venda: { precoCents: '36000000', mes: 24, despesasFixasCents: '0', despesasPercentual: '0', impostoCents: '0' } }))
  assert.equal(apos.parcelasPagas, 12)
  assert.equal(apos.saldoNaVendaCents, '0')
  assert.equal(apos.metrics.reconciliado, true)
  assert.equal(apos.cashFlow.length, 25)
})

test('venda insuficiente mostra aporte adicional sem mascarar o déficit', () => {
  const result = calculateResale(base({
    compra: { precoCents: '30000000', entradaCents: '0', aquisicao: aq('30000000', '0'), reformaCents: '0', reformaMes: 0, desocupacaoCents: '0', desocupacaoMes: 0, manutencaoMensalCents: '0', encargosMensaisCents: '0' },
    venda: { precoCents: '10000000', mes: 6, despesasFixasCents: '0', despesasPercentual: '0', impostoCents: '0' },
  }))
  // Parcelas 1..6 = 6 × 2665464; juros 1440414; saldo 15447630.
  assert.equal(result.jurosPagosCents, '1440414')
  assert.equal(result.saldoNaVendaCents, '15447630')
  assert.equal(result.metrics.recebimentoFinalCents, '-5447630')
  assert.equal(result.metrics.aporteFechamentoCents, '5447630')
  assert.equal(result.metrics.resultadoCaixaCents, '-21440414')
  assert.equal(result.metrics.lucroLiquidoCents, '-21440414')
  assert.ok(result.warnings.some(w => /aporte adicional/.test(w)))
  assert.ok(BigInt(result.metrics.necessidadeMaximaCents) >= 5447630n)
})

test('imposto desconhecido torna o resultado parcial, sem equilíbrio', () => {
  const result = calculateResale(base({ venda: { precoCents: '36000000', mes: 12, despesasFixasCents: '1000000', despesasPercentual: '0.05', impostoCents: null } }))
  assert.equal(result.parcial, true)
  assert.ok(result.desconhecidos.includes('Imposto sobre ganho de capital'))
  assert.equal(result.metrics.pontoEquilibrioCents, null)
  assert.match(result.metrics.pontoEquilibrioNota, /imposto/)
  assert.equal(result.metrics.reconciliado, true)
})

test('denominador zero gera métrica indisponível, não infinito', () => {
  assert.equal(toBasisPoints(100n, 0n), null)
  assert.equal(toBasisPoints(-100n, 0n), null)
  assert.equal(toBasisPoints(100n, 200n), '5000')
})

test('cenários copiam o base, preservam desconhecidos e explicitam diferenças', () => {
  const withUnknown = base({ compra: { precoCents: '30000000', entradaCents: '0', aquisicao: aq('30000000', '1000000', ['Reforma futura']), reformaCents: '0', reformaMes: 0, desocupacaoCents: '0', desocupacaoMes: 0, manutencaoMensalCents: '100000', encargosMensaisCents: '50000' } })
  const defs = defaultScenarios()
  defs.find(d => d.id === 'otimista').overrides = { precoVendaCents: '40000000' }
  defs.find(d => d.id === 'pessimista').overrides = { precoVendaCents: '30000000', mes: 18 }
  const outcomes = runScenarios(withUnknown, defs)
  assert.equal(outcomes.length, 3)
  for (const o of outcomes) {
    assert.equal(o.error, '')
    assert.ok(o.result.parcial, 'desconhecido do base não virou zero na cópia')
    assert.ok(o.result.desconhecidos.includes('Reforma futura'))
  }
  const otimo = outcomes.find(o => o.def.id === 'otimista')
  assert.ok(otimo.diferencas.some(d => d.campo === 'Preço de venda'))
  assert.equal(otimo.result.metrics.reconciliado, true)
  const ruim = outcomes.find(o => o.def.id === 'pessimista')
  assert.ok(BigInt(ruim.result.metrics.resultadoCaixaCents) < BigInt(otimo.result.metrics.resultadoCaixaCents))
})

test('cenário inválido vira erro localizado, sem quebrar os demais', () => {
  const outcomes = runScenarios(base(), [{ id: 'x', rotulo: 'X', overrides: { mes: 0 } }])
  assert.equal(outcomes[0].result, null)
  assert.match(outcomes[0].error, /Mês da venda/)
})

test('validação barra dupla contagem e inconsistências', () => {
  const overlap = base()
  overlap.compra.aquisicao.itens.push({ id: 'reforma', categoria: 'x', rotulo: 'Reforma', fonte: 't', status: 'confirmed', amountCents: '1000' })
  assert.ok(validateResaleInput(overlap).errors.some(e => e.code === 'ACQUISITION_OVERLAP'))
  const mismatch = base()
  mismatch.financiamento.input.propertyPriceCents = '1'
  assert.ok(validateResaleInput(mismatch).errors.some(e => e.code === 'FINANCING_PRICE_MISMATCH'))
  const cashDown = base({ financiamento: null })
  assert.ok(validateResaleInput(cashDown).errors.some(e => e.code === 'CASH_WITH_DOWN'))
  const noDown = base()
  noDown.compra.entradaCents = null
  assert.ok(validateResaleInput(noDown).errors.some(e => e.code === 'FINANCING_WITHOUT_DOWN'))
  const pct = base({ venda: { precoCents: '36000000', mes: 12, despesasFixasCents: '0', despesasPercentual: '1', impostoCents: '0' } })
  assert.ok(validateResaleInput(pct).errors.some(e => e.code === 'SALE_PERCENT_RANGE'))
  const past = base({ compra: { precoCents: '30000000', entradaCents: '0', aquisicao: aq('30000000', '0'), reformaCents: '100', reformaMes: 13, desocupacaoCents: '0', desocupacaoMes: 0, manutencaoMensalCents: '0', encargosMensaisCents: '0' } })
  assert.ok(validateResaleInput(past).errors.some(e => e.code === 'COST_MONTH_RANGE'))
})

test('diff de cenário lista parâmetros divergentes', () => {
  const b = base()
  const eff = applyScenario(b, { precoVendaCents: '1', impostoCents: null })
  const diffs = diffScenario(b, eff)
  assert.ok(diffs.some(d => d.campo === 'Preço de venda' && d.cenario === '1'))
  assert.ok(diffs.some(d => d.campo === 'Imposto informado'))
  assert.deepEqual(diffScenario(b, applyScenario(b, {})), [])
})

test('estudo exporta e importa com versões; rejeita formato e limites', () => {
  const b = base()
  const defs = defaultScenarios()
  const text = exportStudy({
    base: b, scenarios: defs,
    snapshot: { propertyId: '1', uf: 'PE', collectionId: 'c1', observedAt: '2026-10-12T00:00:00Z' },
  })
  const back = validateStudy(text)
  assert.equal(back.ok, true)
  assert.equal(back.study.base.venda.precoCents, '36000000')
  assert.equal(back.study.scenarios.length, 3)
  assert.equal(back.study.engines.investment, 'investment-v1')
  assert.equal(validateStudy('{"format":"x"}').ok, false)
  assert.equal(validateStudy('{invalido').ok, false)
  const wrong = JSON.parse(text)
  wrong.schemaVersion = 99
  assert.match(validateStudy(JSON.stringify(wrong)).error, /incompatível/)
  const tampered = JSON.parse(text)
  tampered.base.venda.precoCents = '0'
  assert.equal(validateStudy(JSON.stringify(tampered)).ok, false)
})
