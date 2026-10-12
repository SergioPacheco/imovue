import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatObservedDate, summarizeTrail } from '../src/domain/property/priceHistory.ts'

const collections = [
  { c: 'c1', t: '2026-10-01T00:00:00Z' },
  { c: 'c2', t: '2026-10-08T00:00:00Z' },
  { c: 'c3', t: '2026-10-15T00:00:00Z' },
]

test('resumo ordena observações e detecta lacunas sem concluir venda', () => {
  const summary = summarizeTrail({
    uf: 'PE', firstSeen: 'c1', lastSeen: 'c3', seen: 2,
    observations: [
      { c: 'c3', price: 90000, discount: 55 },
      { c: 'c1', price: 100000, discount: 50 },
    ],
  }, collections)
  assert.deepEqual(summary.observations.map(o => o.collectionId), ['c1', 'c3'])
  assert.equal(summary.observations[0].observedAt, '2026-10-01T00:00:00Z')
  assert.equal(summary.gaps.length, 1)
  assert.deepEqual(summary.gaps[0].missing, ['c2'])
  assert.equal(summary.firstDate, '2026-10-01T00:00:00Z')
  assert.equal(summary.lastDate, '2026-10-15T00:00:00Z')
})

test('sem lacunas quando observado em todas', () => {
  const summary = summarizeTrail({
    uf: 'PE', firstSeen: 'c1', lastSeen: 'c2', seen: 2,
    observations: [{ c: 'c1', price: 1, discount: 0 }, { c: 'c2', price: 2, discount: 0 }],
  }, collections)
  assert.deepEqual(summary.gaps, [])
})

test('datas desconhecidas não quebram a exibição', () => {
  assert.equal(formatObservedDate(null), 'data desconhecida')
  assert.equal(formatObservedDate('invalida'), 'data desconhecida')
  assert.match(formatObservedDate('2026-10-01T00:00:00Z'), /2026/)
})
