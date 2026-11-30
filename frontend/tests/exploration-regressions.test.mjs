import assert from 'node:assert/strict'
import { test } from 'node:test'
import { useExplorationState } from '../src/composables/useExplorationState.ts'
import { listSavedSearches, saveSearch } from '../src/services/savedSearches.ts'
import { validatePolygonRing, validateRadius } from '../src/domain/spatial/regions.ts'
const storage = () => { const values = new Map(); return { getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k,String(v)), removeItem: k => values.delete(k), clear: () => values.clear() } }
globalThis.localStorage = storage()
globalThis.sessionStorage = storage()
const area = { south: -28, north: -27, west: -49, east: -48 }
const city = { id: 'city', kind: 'city', name: 'A', cidade: 'A' }
test('return restores captured session after Vue reset; direct links reset spatial context', () => {
  const exp = useExplorationState()
  exp.initFromQuery({ uf: 'SC', tipoImovel: 'Casa', view: 'lista' })
  exp.addRegion(city); exp.bounds.value = area
  if (exp.camera) exp.camera.value = { lat: -27.5, lng: -48.5, zoom: 18 }
  exp.select('123', 'SC'); exp.captureReturn('/mapa', exp.toQuery())
  exp.returnTo.value = null
  exp.initFromQuery({ uf: 'PR' })
  exp.initFromQuery(exp.readReturn().query)
  assert.deepEqual(exp.bounds.value, area)
  assert.deepEqual(exp.regions.value, [city])
  assert.deepEqual(exp.camera.value, { lat: -27.5, lng: -48.5, zoom: 18 })
  assert.deepEqual(exp.selection.value, { numero: '123', uf: 'SC' })
  assert.equal(exp.view.value, 'lista'); assert.equal(exp.filtros.tipoImovel, 'Casa')
  exp.initFromQuery({ uf: 'SC', cidade: 'B' })
  assert.equal(exp.bounds.value, null); assert.deepEqual(exp.regions.value, []); assert.equal(exp.camera.value, null)
})

test('return restores comparison selections after a page reload', () => {
  const exp = useExplorationState()
  exp.initFromQuery({ uf: 'SC' })
  exp.clearCompare(); exp.toggleCompare('123', 'SC'); exp.toggleCompare('456', 'PR')
  exp.captureReturn('/imoveis', exp.toQuery())
  const query = exp.readReturn().query
  exp.clearCompare(); exp.returnTo.value = null
  exp.initFromQuery(query)
  assert.deepEqual(exp.compare.value, [{ numero: '123', uf: 'SC' }, { numero: '456', uf: 'PR' }])
})
test('city regions clear stale city and viewport while preserving nonspatial filters', () => {
  const exp = useExplorationState(); exp.initFromQuery({ uf: 'SC', cidade: 'A', precoMax: '300000' })
  exp.bounds.value = area; exp.addRegion(city); exp.filtros.cidade = 'B'; exp.addRegion({ ...city, id: 'b', cidade: 'B' })
  assert.equal(exp.filtros.cidade, undefined); assert.equal(exp.bounds.value, null)
  assert.equal(exp.filtros.precoMax, 300000); assert.equal(exp.regions.value.length, 2)
})
test('saved searches reject malformed schema, geometry and filters before restoration', () => {
  const good = { schemaVersion: 1, id: 'a', nome: 'A', savedAt: '2026-10-12T12:00:00Z', uf: 'SC', filtros: { precoMax: 100000 }, modo: 'preco-m2', view: 'lista', regions: [city] }
  const bad = [ { ...good, uf: 'ZZ' }, { ...good, filtros: null }, { ...good, filtros: { precoMax: -1 } }, { ...good, filtros: { ocupado: 'false' } }, { ...good, modo: 'x' }, { ...good, view: 'x' }, { ...good, savedAt: 'junk' }, { ...good, regions: [{ id: 'r', kind: 'radius', name: 'R', center: { lat: 999, lng: 0 }, km: 3 }] }, { ...good, regions: [{ id: 'r', kind: 'polygon', name: 'R', ring: [[0,0],[1,1],[2,2]] }] } ]
  localStorage.setItem('imovue_pesquisas', JSON.stringify([good, ...bad]))
  assert.deepEqual(listSavedSearches(), [good]); assert.equal(saveSearch({ ...good, filtros: { scoreMin: 100 } }).ok, false)
})
test('invalid geographic centers and degenerate polygons are rejected', () => {
  assert.equal(validateRadius({ lat: 91, lng: 0 }, 3).ok, false)
  assert.equal(validatePolygonRing([[0,0],[1,1],[2,2]]).ok, false)
})
test('shared spatial result applies region union independent of stale city and viewport', async () => {
  const domain = await import('../src/domain/exploration/results.ts').catch(() => ({}))
  assert.equal(typeof domain.spatialResults, 'function')
  const items = [
    { numeroImovel: '1', cidade: 'A', lat: 0, lng: 0 },
    { numeroImovel: '2', cidade: 'B', lat: 1, lng: 1 },
    { numeroImovel: '3', cidade: 'C', lat: 5, lng: 5 },
    { numeroImovel: '4', cidade: 'A', lat: null, lng: null },
  ]
  const regions = [city, { ...city, id: 'b', cidade: 'B' }]
  assert.deepEqual(domain.explorationFilters({ cidade: 'B', bairro: 'Centro', precoMax: 500 }, regions), { precoMax: 500 })
  const result = domain.spatialResults(items, regions, area)
  assert.deepEqual(result.inside.map(x => x.numeroImovel), ['1','2'])
  assert.deepEqual(result.unpositioned.map(x => x.numeroImovel), ['4'])
  const empty = domain.spatialResults(items, [], area)
  assert.equal(empty.inside.length, 0)
  assert.deepEqual(empty.unpositioned.map(x => x.numeroImovel), ['4'])
})
