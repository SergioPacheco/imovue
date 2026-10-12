import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  bboxOfRing,
  haversineKm,
  pointInRing,
  ringSelfIntersects,
} from '../src/domain/spatial/geo.ts'
import {
  addRegionToList,
  applyRegions,
  checkSerializedSize,
  matchRegion,
  regionLabel,
  validatePolygonRing,
  validateRadius,
} from '../src/domain/spatial/regions.ts'
import {
  cityPriceMedians,
  concentrationByCity,
  conventionalBase,
  unitPrice,
} from '../src/domain/spatial/aggregates.ts'
import { buildExplorationQuery, parseExplorationQuery } from '../src/composables/useSmartSearch.ts'

const imovel = (over = {}) => ({
  numeroImovel: '1', uf: 'SC', cidade: 'FLORIANOPOLIS', bairro: 'CENTRO',
  endereco: 'RUA X', precoVenda: 200000, valorAvaliacao: 300000,
  percentualDesconto: 33, financiamento: 'Sim', descricao: 'Casa',
  modalidadeVenda: 'Venda Online', urlOficial: 'https://x', tipoImovel: 'Casa',
  areaTotal: null, areaPrivativa: null, areaTerreno: null,
  quartos: 2, vagas: 1, lat: -27.59, lng: -48.55, ...over,
})

const square = [[0, 0], [1, 0], [1, 1], [0, 1]]
const bowtie = [[0, 0], [1, 1], [1, 0], [0, 1]]

test('haversine: São Paulo–Rio ≈ 360 km', () => {
  const d = haversineKm({ lat: -23.55, lng: -46.63 }, { lat: -22.91, lng: -43.17 })
  assert.ok(d > 340 && d < 380, `d=${d}`)
  assert.equal(haversineKm({ lat: 0, lng: 0 }, { lat: 0, lng: 0 }), 0)
})

test('ponto no polígono: dentro, fora e borda contam', () => {
  assert.equal(pointInRing({ lat: 0.5, lng: 0.5 }, square), true)
  assert.equal(pointInRing({ lat: 2, lng: 2 }, square), false)
  assert.equal(pointInRing({ lat: 0, lng: 0.5 }, square), true)
  assert.equal(pointInRing({ lat: 0.5, lng: 0 }, square), true)
})

test('auto-interseção detectada; quadrado simples passa', () => {
  assert.equal(ringSelfIntersects(bowtie), true)
  assert.equal(ringSelfIntersects(square), false)
  assert.deepEqual(bboxOfRing(square), { south: 0, north: 1, west: 0, east: 1 })
})

test('validação de polígono: vértices, limites, coordenadas e anel', () => {
  assert.equal(validatePolygonRing([[0, 0], [1, 1]]).ok, false)
  assert.equal(validatePolygonRing(Array.from({ length: 201 }, (_, i) => [i, i])).ok, false)
  assert.equal(validatePolygonRing([[0, 0], [1, 0], [999, 999]]).ok, false)
  const bad = validatePolygonRing(bowtie)
  assert.equal(bad.ok, false)
  assert.equal(bad.code, 'POLYGON_SELF_INTERSECT')
  const good = validatePolygonRing(square)
  assert.equal(good.ok, true)
  assert.deepEqual(good.ring[0], good.ring[good.ring.length - 1])
})

test('validação de raio: positivo e até 500 km', () => {
  assert.equal(validateRadius({ lat: 0, lng: 0 }, 10).ok, true)
  assert.equal(validateRadius({ lat: 0, lng: 0 }, 0).ok, false)
  assert.equal(validateRadius({ lat: 0, lng: 0 }, -3).ok, false)
  assert.equal(validateRadius({ lat: 0, lng: 0 }, 501).ok, false)
})

test('casamento por tipo de região', () => {
  const im = imovel()
  assert.equal(matchRegion(im, { id: 'a', kind: 'city', name: 'x', cidade: 'FLORIANOPOLIS' }), true)
  assert.equal(matchRegion(im, { id: 'a', kind: 'city', name: 'x', cidade: 'SAO PAULO' }), false)
  assert.equal(matchRegion(im, { id: 'a', kind: 'neighborhood', name: 'x', cidade: 'FLORIANOPOLIS', bairro: 'CENTRO' }), true)
  assert.equal(matchRegion(im, { id: 'a', kind: 'neighborhood', name: 'x', cidade: 'FLORIANOPOLIS', bairro: 'OUTRO' }), false)
  assert.equal(matchRegion(im, { id: 'a', kind: 'radius', name: 'x', center: { lat: -27.59, lng: -48.55 }, km: 1 }), true)
  assert.equal(matchRegion(im, { id: 'a', kind: 'radius', name: 'x', center: { lat: 0, lng: 0 }, km: 1 }), false)
  const poly = { id: 'a', kind: 'polygon', name: 'x', ring: [[-49, -28], [-48, -28], [-48, -27], [-49, -27], [-49, -28]] }
  assert.equal(matchRegion(im, poly), true)
  assert.equal(matchRegion(imovel({ lat: 0, lng: 0 }), poly), false)
  // Sem coordenadas: região por atributo vale; espacial, não.
  assert.equal(matchRegion(imovel({ lat: null, lng: null }), { id: 'a', kind: 'city', name: 'x', cidade: 'FLORIANOPOLIS' }), true)
  assert.equal(matchRegion(imovel({ lat: null, lng: null }), poly), false)
})

test('união sem duplicatas; sem-coordenadas em grupo separado', () => {
  const items = [
    imovel({ numeroImovel: '1' }),
    imovel({ numeroImovel: '2', lat: 0, lng: 0 }),
    imovel({ numeroImovel: '3', lat: null, lng: null }),
  ]
  const poly = { id: 'a', kind: 'polygon', name: 'x', ring: [[-49, -28], [-48, -28], [-48, -27], [-49, -27], [-49, -28]] }
  const split = applyRegions(items, [poly])
  assert.deepEqual(split.inside.map(i => i.numeroImovel), ['1'])
  assert.deepEqual(split.outside.map(i => i.numeroImovel), ['2'])
  assert.deepEqual(split.unpositioned.map(i => i.numeroImovel), ['3'])
  const none = applyRegions(items, [])
  assert.equal(none.inside.length, 3)
})

test('limites: 5 regiões e 32 KiB, sem truncamento', () => {
  let list = []
  for (let i = 0; i < 5; i++) {
    const r = addRegionToList(list, { id: `r${i}`, kind: 'city', name: `C${i}`, cidade: `C${i}` })
    assert.equal(r.ok, true)
    list = r.list
  }
  const full = addRegionToList(list, { id: 'r5', kind: 'city', name: 'C5', cidade: 'C5' })
  assert.equal(full.ok, false)
  assert.match(full.message, /5 regiões/)
  const huge = checkSerializedSize([{ id: 'x', kind: 'neighborhood', name: 'y'.repeat(40000), cidade: 'C', bairro: 'B' }])
  assert.equal(huge.ok, false)
  assert.match(regionLabel({ id: 'a', kind: 'radius', name: 'x', center: { lat: 0, lng: 0 }, km: 5 }), /5 km/)
})

test('preço/m² só na base convencional do tipo', () => {
  assert.equal(conventionalBase('Apartamento'), 'privativa')
  assert.equal(conventionalBase('Terreno'), 'terreno')
  assert.equal(conventionalBase('Casa'), null)
  assert.deepEqual(unitPrice(imovel({ tipoImovel: 'Apartamento', areaPrivativa: 50, precoVenda: 200000 })), { value: 4000, base: 'privativa' })
  assert.equal(unitPrice(imovel({ tipoImovel: 'Casa', areaPrivativa: 50 })), null)
  assert.equal(unitPrice(imovel({ tipoImovel: 'Apartamento', areaPrivativa: null })), null)
})

test('medianas exigem 5 válidos; insuficientes listados sem valor sintético', () => {
  const items = []
  for (let i = 0; i < 6; i++) items.push(imovel({ numeroImovel: `a${i}`, tipoImovel: 'Apartamento', areaPrivativa: 100, precoVenda: 100000 + i * 10000 }))
  for (let i = 0; i < 3; i++) items.push(imovel({ numeroImovel: `t${i}`, cidade: 'JOINVILLE', tipoImovel: 'Terreno', areaTerreno: 200, precoVenda: 100000 }))
  const { valid, insufficient } = cityPriceMedians(items)
  assert.equal(valid.length, 1)
  assert.equal(valid[0].cidade, 'FLORIANOPOLIS')
  assert.equal(valid[0].amostra, 6)
  assert.ok(valid[0].mediana > 0 && valid[0].cobertura === 1)
  assert.equal(insufficient.length, 1)
  assert.equal(insufficient[0].amostra, 3)
})

test('concentração conta oferta por cidade, sem inferir demanda', () => {
  const rows = concentrationByCity([
    imovel({ cidade: 'A' }), imovel({ cidade: 'A', lat: null, lng: null }), imovel({ cidade: 'B' }),
  ])
  assert.deepEqual(rows, [
    { cidade: 'A', total: 2, comPosicao: 1, semPosicao: 1 },
    { cidade: 'B', total: 1, comPosicao: 1, semPosicao: 0 },
  ])
})

test('modos P2 na URL; geometria nunca vai para a query', () => {
  for (const modo of ['preco-m2', 'concentracao']) {
    const q = buildExplorationQuery({ uf: 'SC', filtros: {}, modo, view: 'mapa', selecao: null })
    assert.equal(parseExplorationQuery(q).modo, modo)
  }
  const q = buildExplorationQuery({ uf: 'SC', filtros: {}, modo: 'oportunidades', view: 'mapa', selecao: null })
  assert.deepEqual(Object.keys(q), ['uf'])
})
