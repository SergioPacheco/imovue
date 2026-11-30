import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as analytics from '../src/services/analytics.ts'

test('clique para ferramenta usa apenas referência pública e nome da ferramenta', () => {
  globalThis.window = { dataLayer: [] }
  try {
    analytics.trackPropertyToolClick?.('/ferramentas/viabilidade?uf=SC&imovel=123&preco=100000#segredo', '123', 'SC')
    assert.deepEqual(window.dataLayer, [{ event: 'imovue_property_tool_clicked', tool_name: 'viabilidade', property_id: '123', property_uf: 'SC' }])
    analytics.trackPropertyToolClick?.('https://evil.test/ferramentas/viabilidade', '123', 'SC')
    analytics.trackPropertyToolClick?.('/comparar', '123', 'SC')
    assert.equal(window.dataLayer.length, 1)
  } finally { delete globalThis.window }
})
