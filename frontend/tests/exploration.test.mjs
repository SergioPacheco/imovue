import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildExplorationQuery,
  parseExplorationQuery,
} from '../src/composables/useSmartSearch.ts'
import { applyUfChange } from '../src/domain/exploration/ufChange.ts'
import { pointInBounds, splitByBounds } from '../src/domain/exploration/viewport.ts'
import { pinMetric, scoreBand, MODE_META } from '../src/domain/exploration/modes.ts'

const imovel = (over = {}) => ({
  numeroImovel: '1', uf: 'SC', cidade: 'FLORIANOPOLIS', bairro: 'CENTRO',
  endereco: 'RUA X', precoVenda: 200000, valorAvaliacao: 300000,
  percentualDesconto: 33, financiamento: 'Sim', descricao: 'Casa',
  modalidadeVenda: 'Venda Online', urlOficial: 'https://x', tipoImovel: 'Casa',
  areaTotal: null, areaPrivativa: null, areaTerreno: null,
  quartos: 2, vagas: 1, lat: -27.59, lng: -48.55, ...over,
})

test('URL da exploração: ida e volta preservam filtros, modo e seleção', () => {
  const query = buildExplorationQuery({
    uf: 'SC', filtros: { cidade: 'Florianopolis', scoreMin: 80, descontoMin: 40 },
    modo: 'descontos', view: 'lista', selecao: '12345',
  })
  const parsed = parseExplorationQuery(query)
  assert.equal(parsed.uf, 'SC')
  assert.deepEqual(parsed.filtros, { cidade: 'Florianopolis', scoreMin: 80, descontoMin: 40 })
  assert.equal(parsed.modo, 'descontos')
  assert.equal(parsed.view, 'lista')
  assert.equal(parsed.selecao, '12345')
})

test('URL da exploração: padrões e rejeição de valores inválidos', () => {
  assert.deepEqual(parseExplorationQuery({}), { uf: null, filtros: {}, modo: 'oportunidades', view: 'mapa', selecao: null })
  const parsed = parseExplorationQuery({ uf: 'SC', modo: 'teletransporte', view: '3d', selecao: '<script>' })
  assert.equal(parsed.modo, 'oportunidades')
  assert.equal(parsed.view, 'mapa')
  assert.equal(parsed.selecao, null)
})

test('URL da exploração: câmera nunca entra na query', () => {
  const query = buildExplorationQuery({ uf: 'SC', filtros: {}, modo: 'oportunidades', view: 'mapa', selecao: null })
  assert.ok(!('bounds' in query) && !('camera' in query) && !('viewport' in query))
  assert.deepEqual(query, { uf: 'SC' })
})

test('troca de UF descarta só cidade/bairro e relata', () => {
  const { filtros, dropped } = applyUfChange(
    { cidade: 'Florianopolis', bairro: 'Centro', tipoImovel: 'Casa', scoreMin: 80 }, 'PR')
  assert.deepEqual(dropped, ['cidade', 'bairro'])
  assert.deepEqual(filtros, { tipoImovel: 'Casa', scoreMin: 80 })
})

test('viewport: bordas inclusivas e imóveis sem posição separados', () => {
  const bounds = { south: -28, north: -27, west: -49, east: -48 }
  assert.equal(pointInBounds(-27.59, -48.55, bounds), true)
  assert.equal(pointInBounds(-28, -49, bounds), true)
  assert.equal(pointInBounds(null, -48.55, bounds), false)
  const split = splitByBounds(
    [imovel(), imovel({ numeroImovel: '2', lat: -20, lng: -40 }), imovel({ numeroImovel: '3', lat: null, lng: null })],
    bounds)
  assert.deepEqual(split.inside.map(i => i.numeroImovel), ['1'])
  assert.deepEqual(split.outside.map(i => i.numeroImovel), ['2'])
  assert.deepEqual(split.unpositioned.map(i => i.numeroImovel), ['3'])
  const semRecorte = splitByBounds([imovel()], null)
  assert.equal(semRecorte.inside.length, 1)
})

test('modos: métrica secundária por modo, sem prometer compra', () => {
  assert.deepEqual(pinMetric(imovel(), 85, 'oportunidades'), { secondary: '★ 85/91', hot: true })
  assert.deepEqual(pinMetric(imovel({ percentualDesconto: 50 }), 10, 'descontos'), { secondary: '−50%', hot: true })
  assert.equal(pinMetric(imovel({ percentualDesconto: 150 }), 10, 'descontos').secondary, 'desconto não informado')
  assert.equal(pinMetric(imovel({ percentualDesconto: null }), 10, 'descontos').hot, false)
  assert.equal(scoreBand(85).label, 'Excelente')
  assert.equal(scoreBand(10).label, 'Atenção')
  for (const modo of ['oportunidades', 'descontos']) {
    assert.ok(MODE_META[modo].legend && MODE_META[modo].methodology)
  }
})
