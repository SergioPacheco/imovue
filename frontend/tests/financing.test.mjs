import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calculateFinancing } from '../src/domain/financing/financingCalculator.ts'
import { buildPriceSchedule } from '../src/domain/financing/price.ts'
import { buildSacSchedule } from '../src/domain/financing/sac.ts'
import { NonAmortizingError } from '../src/domain/financing/amortizationSchedule.ts'
import {
  effectiveAnnualToMonthly,
  fractionToDecimalString,
  integerNthRoot,
  parseDecimalToScaled,
  rateToFraction,
} from '../src/domain/financing/rateConversion.ts'
import {
  parseFinancingForm,
  validateFinancingInput,
} from '../src/domain/financing/validation.ts'
import { FINANCING_ENGINE, FINANCING_ROUNDING } from '../src/domain/financing/types.ts'

const dto = (over = {}) => ({
  schemaVersion: 1,
  propertyPriceCents: '30000000',
  downPaymentCents: '0',
  rate: { kind: 'effective-monthly', value: '0.01' },
  termMonths: 12,
  system: 'SAC',
  ...over,
})

/* Fixtures calculadas por referência independente (Python, Decimal com 50
   dígitos, mesma convenção e política de centavos) — ver /tmp/gen_fixtures.py.
   Tolerância de aceite: 1 centavo por componente/parcela. */

test('SAC reproduz fixture independente', () => {
  const result = calculateFinancing(dto({ system: 'SAC' }))
  assert.equal(result.engineVersion, FINANCING_ENGINE)
  assert.equal(result.roundingPolicy, FINANCING_ROUNDING)
  assert.equal(result.principalCents, '30000000')
  assert.equal(result.totalInterestCents, '1950000')
  assert.equal(result.totalBasePaymentsCents, '31950000')
  assert.equal(result.installments.length, 12)
  assert.deepEqual(
    result.installments.map(i => [i.interestCents, i.principalCents, i.basePaymentCents, i.remainingBalanceCents][0]),
    ['300000', '275000', '250000', '225000', '200000', '175000', '150000', '125000', '100000', '75000', '50000', '25000'],
  )
  assert.deepEqual(result.installments[0], {
    number: 1, interestCents: '300000', principalCents: '2500000',
    basePaymentCents: '2800000', remainingBalanceCents: '27500000',
  })
  assert.deepEqual(result.installments[11], {
    number: 12, interestCents: '25000', principalCents: '2500000',
    basePaymentCents: '2525000', remainingBalanceCents: '0',
  })
  assert.ok(result.assumptions.length >= 3)
})

test('PRICE reproduz fixture independente, com última parcela ajustada', () => {
  const result = calculateFinancing(dto({ system: 'PRICE' }))
  assert.equal(result.totalInterestCents, '1985563')
  assert.equal(result.totalBasePaymentsCents, '31985563')
  assert.deepEqual(result.installments[0], {
    number: 1, interestCents: '300000', principalCents: '2365464',
    basePaymentCents: '2665464', remainingBalanceCents: '27634536',
  })
  assert.deepEqual(result.installments[11], {
    number: 12, interestCents: '26391', principalCents: '2639068',
    basePaymentCents: '2665459', remainingBalanceCents: '0',
  })
})

test('reconciliação interna é exata em centavos', () => {
  for (const system of ['SAC', 'PRICE']) {
    const result = calculateFinancing(dto({ system }))
    const amort = result.installments.reduce((a, i) => a + BigInt(i.principalCents), 0n)
    const juros = result.installments.reduce((a, i) => a + BigInt(i.interestCents), 0n)
    const total = result.installments.reduce((a, i) => a + BigInt(i.basePaymentCents), 0n)
    assert.equal(amort.toString(), result.principalCents)
    assert.equal(juros.toString(), result.totalInterestCents)
    assert.equal(total.toString(), result.totalBasePaymentsCents)
    assert.equal(result.installments.at(-1)?.remainingBalanceCents, '0')
  }
})

test('taxa zero, entrada de 100% e limites têm resultado documentado', () => {
  const zero = calculateFinancing(dto({ system: 'PRICE', rate: { kind: 'effective-monthly', value: '0' }, propertyPriceCents: '12000000', termMonths: 10 }))
  assert.equal(zero.installments.length, 10)
  assert.ok(zero.installments.every(i => i.basePaymentCents === '1200000' && i.interestCents === '0'))
  const vista = calculateFinancing(dto({ downPaymentCents: '30000000' }))
  assert.deepEqual(vista.installments, [])
  assert.equal(vista.principalCents, '0')
  assert.equal(vista.totalInterestCents, '0')
})

test('PRICE não amortizante retorna erro específico', () => {
  assert.throws(
    () => buildPriceSchedule(100n, 600, { num: 10n, den: 100n }),
    err => err instanceof NonAmortizingError && err.code === 'PRICE_NAO_AMORTIZA',
  )
})

test('entradas inválidas são recusadas com mensagem específica', () => {
  const cases = [
    [dto({ propertyPriceCents: '0' }), 'PRICE_NON_POSITIVE'],
    [dto({ propertyPriceCents: '-5' }), 'PRICE_FORMAT'],
    [dto({ downPaymentCents: '30000001' }), 'DOWN_ABOVE_PRICE'],
    [dto({ termMonths: 0 }), 'TERM_RANGE'],
    [dto({ termMonths: 601 }), 'TERM_RANGE'],
    [dto({ termMonths: 12.5 }), 'TERM_TYPE'],
    [dto({ rate: { kind: 'effective-monthly', value: '0.11' } }), 'RATE_ABOVE_LIMIT'],
    [dto({ rate: { kind: 'effective-annual', value: '1.01' } }), 'RATE_ABOVE_LIMIT'],
    [dto({ rate: { kind: 'effective-monthly', value: '1e-2' } }), 'RATE_FORMAT'],
    [dto({ rate: { kind: 'effective-monthly', value: '-0.01' } }), 'RATE_FORMAT'],
    [dto({ rate: { kind: 'tabela', value: '0.01' } }), 'RATE_TYPE'],
    [dto({ system: 'SACRE' }), 'SYSTEM_TYPE'],
    [dto({ schemaVersion: 2 }), 'SCHEMA_VERSION'],
  ]
  for (const [input, code] of cases) {
    const result = validateFinancingInput(input)
    assert.equal(result.ok, false)
    assert.ok(result.errors.some(e => e.code === code), `esperava ${code} em ${JSON.stringify(input)}`)
  }
})

test('formulário converte percentuais para fração sem misturar unidades', () => {
  const result = parseFinancingForm({
    priceBRL: '300000', downBRL: '60000', rateKind: 'effective-monthly',
    ratePercent: '1', termMonths: '12', system: 'PRICE',
  })
  assert.equal(result.ok, true)
  assert.deepEqual(result.input.rate, { kind: 'effective-monthly', value: '0.01' })
  assert.equal(result.input.propertyPriceCents, '30000000')
  assert.equal(result.input.downPaymentCents, '6000000')
  assert.deepEqual(parseFinancingForm({
    priceBRL: '250000.50', downBRL: '', rateKind: 'nominal-annual',
    ratePercent: '12', termMonths: '360', system: 'SAC',
  }).input.rate, { kind: 'nominal-annual', value: '0.12', compoundsPerYear: 12 })
  assert.equal(parseFinancingForm({
    priceBRL: 'abc', downBRL: '', rateKind: 'effective-monthly',
    ratePercent: '1e2', termMonths: 'x', system: 'SAC',
  }).ok, false)
})

test('nominal 12% a.a. equivale a 1% a.m.; anual efetiva gera mesmo cronograma que a mensal equivalente', () => {
  const mensal = calculateFinancing(dto({ system: 'PRICE', rate: { kind: 'effective-monthly', value: '0.01' } }))
  const nominal = calculateFinancing(dto({ system: 'PRICE', rate: { kind: 'nominal-annual', value: '0.12', compoundsPerYear: 12 } }))
  assert.deepEqual(nominal.installments, mensal.installments)
  assert.equal(nominal.effectiveMonthlyRate, '0.01')
  const anual = calculateFinancing(dto({
    system: 'PRICE',
    propertyPriceCents: '50000000', downPaymentCents: '10000000',
    rate: { kind: 'effective-annual', value: '0.12' }, termMonths: 360,
  }))
  const equiv = calculateFinancing(dto({
    system: 'PRICE',
    propertyPriceCents: '50000000', downPaymentCents: '10000000',
    rate: { kind: 'effective-monthly', value: anual.effectiveMonthlyRate.replace('…', '') }, termMonths: 360,
  }))
  assert.deepEqual(anual.installments, equiv.installments)
})

test('conversão anual→mensal reproduz referência independente (12% a.a.)', () => {
  const { num, den } = rateToFraction({ kind: 'effective-annual', value: '0.12' })
  assert.equal(den, 10n ** 36n)
  // Python Decimal(50): 0.009488792934582974126355069193493956
  assert.equal(fractionToDecimalString(num, den), '0.009488792934582974126355069193493956')
  assert.equal(fractionToDecimalString(...(() => { const d = parseDecimalToScaled('0.12'); return [d.num, 10n ** BigInt(d.scale)] })()), '0.12')
  assert.equal(integerNthRoot(10n ** 36n, 12), 10n ** 3n)
})

test('annual rate at DTO precision preserves the same schedule without negative exponent', () => {
  const regular = calculateFinancing(dto({ rate: { kind: 'effective-annual', value: '0.12' } }))
  const precise = calculateFinancing(dto({ rate: { kind: 'effective-annual', value: '0.120000000000000000000000000000000000' } }))
  assert.deepEqual(precise.installments, regular.installments)
})

test('SAC e PRICE de 360 meses liquidam exatamente (reconciliação longa)', () => {
  for (const system of ['SAC', 'PRICE']) {
    const result = calculateFinancing(dto({
      system, propertyPriceCents: '45000000', downPaymentCents: '9000000',
      rate: { kind: 'effective-annual', value: '0.115' }, termMonths: 360,
    }))
    assert.equal(result.installments.length, 360)
    assert.equal(result.installments.at(-1)?.remainingBalanceCents, '0')
    const amort = result.installments.reduce((a, i) => a + BigInt(i.principalCents), 0n)
    assert.equal(amort.toString(), '36000000')
  }
})
