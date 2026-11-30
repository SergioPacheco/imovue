import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INITIAL_HYPOTHESIS, entradaCentsFor } from '../src/domain/calculators/initialHypothesis.ts'

test('hipótese inicial documenta limites técnicos, não condições comerciais', () => {
  assert.equal(INITIAL_HYPOTHESIS.entradaFrac, '0.20')
  assert.equal(INITIAL_HYPOTHESIS.prazoMeses, '360')
  assert.ok(INITIAL_HYPOTHESIS.notice.includes('editável'))
})

test('entrada de 20% é exata em centavos com half-up', () => {
  assert.equal(entradaCentsFor('22600000'), '4520000')
  assert.equal(entradaCentsFor('0'), '0')
  // 1 centavo × 20% = 0,2 → arredonda para 0; 3 centavos × 20% = 0,6 → 1.
  assert.equal(entradaCentsFor('1'), '0')
  assert.equal(entradaCentsFor('3'), '1')
  assert.equal(entradaCentsFor('999'), '200')
})

test('preço ou fração inválidos não inventam entrada', () => {
  assert.equal(entradaCentsFor(''), null)
  assert.equal(entradaCentsFor('12.5'), null)
  assert.equal(entradaCentsFor('-100'), null)
  assert.equal(entradaCentsFor('10000', 'abc'), null)
})
