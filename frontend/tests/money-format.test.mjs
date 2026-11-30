import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatCents } from '../src/utils/format.ts'
test('prejuízo e aporte de fechamento negativo permanecem visíveis em BRL', () => {
  assert.equal(formatCents('-5000000'), '-R$ 50.000,00')
  assert.equal(formatCents('-2200000'), '-R$ 22.000,00')
  assert.equal(formatCents('0'), 'R$ 0,00')
  assert.equal(formatCents(null), '-')
  assert.equal(formatCents('NaN'), '-')
})
