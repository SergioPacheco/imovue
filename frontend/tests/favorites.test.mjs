import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseFavorites, compareSavedFavorite } from '../src/domain/property/favoriteSnapshot.ts'

const saved = { numeroImovel: '123', uf: 'SC', cidade: 'FLORIANOPOLIS', bairro: 'CENTRO', precoVenda: 100000, percentualDesconto: 50, financiamento: null, descricao: 'Casa', modalidadeVenda: 'Venda Online', urlOficial: 'https://example.test/123' }

test('favorito legado mantém a cópia e identifica mudança de preço atual', () => {
  const raw = JSON.stringify({ '123': saved })
  const parsed = parseFavorites(raw)
  assert.equal(parsed.status, 'ok')
  assert.deepEqual(parsed.records['123'], saved)
  assert.deepEqual(compareSavedFavorite(parsed.records['123'], { ...saved, precoVenda: 90000 }), { status: 'changed', fields: ['Preço'] })
  assert.equal(parsed.records['123'].precoVenda, 100000)
})

test('favorito diferencia zero conhecido de valor desconhecido e ausência na coleta', () => {
  assert.deepEqual(compareSavedFavorite(saved, { ...saved, percentualDesconto: 0 }), { status: 'changed', fields: ['Desconto'] })
  assert.deepEqual(compareSavedFavorite(saved, { ...saved, financiamento: 'Não' }), { status: 'changed', fields: ['Financiamento'] })
  assert.deepEqual(compareSavedFavorite(saved, null), { status: 'missing', fields: [] })
  assert.deepEqual(compareSavedFavorite(saved, { ...saved, lat: -27, lng: -48 }), { status: 'unchanged', fields: [] })
})

test('payload legado inválido é identificado para impedir sobrescrita silenciosa', () => {
  for (const raw of ['{invalid', 'null', '[]', '{"123":null}', JSON.stringify({ '123': { ...saved, numeroImovel: 'different' } })]) {
    assert.equal(parseFavorites(raw).status, 'incompatible')
  }
  assert.equal(parseFavorites(null).status, 'ok')
})
