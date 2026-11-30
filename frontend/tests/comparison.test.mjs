import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildCompareQuery,
  parseCompareQuery,
} from '../src/composables/useSmartSearch.ts'
import { areaOf, buildComparisonEntry } from '../src/domain/property/compare.ts'

const imovel = (over = {}) => ({
  numeroImovel: '1', uf: 'SC', cidade: 'FLORIANOPOLIS', bairro: 'CENTRO',
  endereco: 'RUA X', precoVenda: 200000, valorAvaliacao: 300000,
  percentualDesconto: 33.3, financiamento: 'Sim', descricao: 'Casa desocupada.',
  modalidadeVenda: 'Venda Direta Online', urlOficial: 'https://x', tipoImovel: 'Casa',
  areaTotal: null, areaPrivativa: 100, areaTerreno: null,
  quartos: 2, vagas: 1, lat: -27.59, lng: -48.55, ...over,
})

test('URL de comparação: ida e volta com no máximo 3 referências válidas', () => {
  const query = buildCompareQuery([
    { numero: '1', uf: 'SC' }, { numero: '2', uf: 'PR' }, { numero: '1', uf: 'SC' }, { numero: 'x'.repeat(40), uf: 'SP' },
  ])
  assert.equal(query.cmp, 'SC:1,PR:2')
  assert.deepEqual(parseCompareQuery(query), [{ uf: 'SC', numero: '1' }, { uf: 'PR', numero: '2' }])
  assert.deepEqual(parseCompareQuery({}), [])
  assert.deepEqual(parseCompareQuery({ cmp: 'SC:1,XX,SP:,SC:1,PR:22' }), [{ uf: 'SC', numero: '1' }, { uf: 'PR', numero: '22' }])
  assert.deepEqual(buildCompareQuery([]), {})
})

test('área usa a mesma regra de base e a declara', () => {
  assert.deepEqual(areaOf(imovel()), { area: 100, base: 'privativa' })
  assert.deepEqual(areaOf(imovel({ areaPrivativa: null, areaTerreno: 200 })), { area: 200, base: 'terreno' })
  assert.deepEqual(areaOf(imovel({ areaPrivativa: null, areaTerreno: null, areaTotal: 300 })), { area: 300, base: 'total' })
  assert.deepEqual(areaOf(imovel({ areaPrivativa: 0, areaTerreno: null, areaTotal: null })), { area: null, base: null })
})

test('linha de comparação usa mesma metodologia e expõe desconhecidos', () => {
  const entry = buildComparisonEntry(imovel(), 250000, { uf: 'SC', firstSeen: 'c1', lastSeen: 'c2', seen: 2, observations: [] })
  assert.equal(entry.numero, '1')
  assert.equal(entry.scoreMax, 91)
  assert.equal(entry.scoreVersion, 'score-v1-ufavg-max91')
  assert.match(entry.scoreRef, /SC/)
  assert.equal(entry.precoM2, 2000)
  assert.equal(entry.areaBase, 'privativa')
  assert.ok(BigInt(entry.subtotalAquisicao) > 20000000n)
  assert.equal(entry.aquisicaoCompleta, false)
  assert.ok(entry.desconhecidos.includes('FGTS'))
  assert.ok(!entry.desconhecidos.includes('Financiamento'))
  assert.ok(entry.desconhecidos.some(d => /aquisição/.test(d)))
  assert.equal(entry.observacoesColetas, 2)
})

test('sem preço não há subtotal inventado; sem coordenadas, precisão desconhecida', () => {
  const entry = buildComparisonEntry(imovel({ precoVenda: null, percentualDesconto: null, lat: null, lng: null }), 250000, null)
  assert.equal(entry.subtotalAquisicao, null)
  assert.equal(entry.precoM2, null)
  assert.match(entry.precisao, /aproximada/i)
  assert.equal(entry.observacoesColetas, null)
  assert.ok(entry.desconhecidos.includes('Desconto'))
})
