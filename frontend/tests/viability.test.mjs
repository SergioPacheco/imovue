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
  // Todos os desembolsos, incluindo a 12ª parcela, ocorrem antes da venda.
  assert.equal(result.metrics.necessidadeMaximaCents, '35285563')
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

import { buildResaleInput, defaultFormModel, modelFromResaleInput } from '../src/domain/investment/formState.ts'
import { loadCalculators, saveViability, validateImportPayload } from '../src/services/calculatorStorage.ts'

const lossInput = () => base({
  compra: { precoCents: '10000000', entradaCents: '2000000', aquisicao: aq('10000000','0'), reformaCents: '0', desocupacaoCents: '0', manutencaoMensalCents: '0', encargosMensaisCents: '0' },
  financiamento: finPrice({ propertyPriceCents: '10000000', downPaymentCents: '2000000', rate: {kind:'effective-monthly', value:'0'}, termMonths:10, system:'SAC' }),
  venda: { precoCents:'5000000', mes:1, despesasFixasCents:'0', despesasPercentual:'0', impostoCents:'0' },
})
test('debt settlement reconciles actual calendar and preserves negative sale deficit', () => {
  const result=calculateResale(lossInput())
  assert.equal(result.cashFlow.at(-1).acumuladoCents,'-5000000')
  assert.equal(result.cashFlow.at(-1).entradasCents,'-2200000')
  assert.equal(result.metrics.necessidadeMaximaCents,'5000000')
  assert.equal(result.metrics.tirMensal,null)
})
test('maximum capital includes the installment paid before sale proceeds', () => {
  const input=lossInput(); input.venda.precoCents='15000000'
  assert.equal(calculateResale(input).metrics.necessidadeMaximaCents,'2800000')
})
test('calendar reconciliation detects corrupted monthly totals', () => {
  const input=base(); const settled=settleFinancing(input)
  const cash=buildCashFlow(input,settled,1000000n,33050000n)
  cash.rows.at(-1).acumuladoCents='0'
  assert.throws(()=>computeMetrics({input,settled,cash,despesasAq:1000000n}), /Invariante/)
})
test('blank resale costs require explicit values instead of silently becoming zero', () => {
  const model=modelFromResaleInput(base()); model.reformaBRL=''; model.desocBRL=''; model.despPct=''
  const built=buildResaleInput(model)
  assert.equal(built.ok,false)
  assert.ok(built.errors.some(e=>e.field==='compra.reformaCents'))
  assert.ok(built.errors.some(e=>e.field==='venda.despesasPercentual'))
})

test('accepted DTO rate precision survives reconstruction into the resale form', () => {
  const input = base()
  input.financiamento.input.rate = { kind: 'effective-monthly', value: '0.012345678901234567' }
  const rebuilt = buildResaleInput(modelFromResaleInput(input))
  assert.equal(rebuilt.ok, true)
  assert.equal(rebuilt.input.financiamento.input.rate.value, '0.012345678901234567')
})
test('new tool acquisition starts without assumed local tax rates', () => {
  assert.ok(defaultFormModel('10000000').acqItems.every(i=>i.status==='unknown' && i.amountCents===null))
})
const studyText=()=>exportStudy({base:base(),scenarios:defaultScenarios(),snapshot:{propertyId:'1',uf:'SC',collectionId:'c1',observedAt:'2026-10-12T00:00:00Z'}})
test('study rejects invalid scenarios, engines, snapshot and unsupported overrides', () => {
  for (const tamper of [s=>s.scenarios[0].overrides.mes=0,s=>delete s.engines,s=>s.engines.financing='future-v9',s=>delete s.snapshot,s=>s.snapshot.uf=42,s=>s.scenarios.pop(),s=>s.scenarios[0].overrides.ignoredCost='100']) {
    const s=JSON.parse(studyText());tamper(s)
    assert.equal(validateStudy(JSON.stringify(s)).ok,false)
  }
})
test('storage preserves complete study metadata and refuses incompatible engines without overwriting', () => {
  const map=new Map(); globalThis.localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
  const snapshot={propertyId:'1',uf:'SC',collectionId:'c1',observedAt:'2026-10-12T00:00:00Z'}
  saveViability(base(),defaultScenarios(),snapshot.collectionId,snapshot)
  assert.deepEqual(loadCalculators().data.viability.snapshot,snapshot)
  const old=map.get('imovue_calculadoras');const corrupt=JSON.parse(old);corrupt.viability.engineVersion='future-v9'
  map.set('imovue_calculadoras',JSON.stringify(corrupt))
  assert.equal(loadCalculators().status,'incompatible')
  assert.throws(()=>saveViability(base(),defaultScenarios(),'c1'),/incompatível/)
  assert.equal(map.get('imovue_calculadoras'),JSON.stringify(corrupt))
  assert.equal(validateImportPayload(JSON.stringify(corrupt)).ok,false)
})
test('known acquisition cost period is paid in its stated month; past sale rejected', () => {
  const input=lossInput();input.compra.aquisicao.itens[0].amountCents='100000';input.compra.aquisicao.itens[0].period=1
  const result=calculateResale(input)
  assert.equal(result.cashFlow[0].saidasCents,'2000000')
  assert.equal(result.cashFlow[1].saidasCents,'900000')
  input.compra.aquisicao.itens[0].period=2
  assert.equal(validateResaleInput(input).ok,false)
})
