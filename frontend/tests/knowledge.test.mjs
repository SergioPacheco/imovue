import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getFinancingStatus,
  getFgtsStatus,
  getOccupancyStatus,
  getGeoPrecision,
  geoPrecisionLabel,
  escapeHtml,
} from '../src/domain/property/knowledge.ts'
import { estimateCurrentAcquisition } from '../src/domain/acquisition/currentEstimate.ts'
import { dataService } from '../src/services/dataService.ts'

test('financiamento: apenas Sim/Não explícitos são conhecidos', () => {
  assert.equal(getFinancingStatus({ financiamento: 'Sim' }).status, 'yes')
  assert.equal(getFinancingStatus({ financiamento: 'Não' }).status, 'no')
  for (const financiamento of [null, '', '  ', 'Talvez', 'S/N']) {
    assert.equal(getFinancingStatus({ financiamento }).status, 'unknown')
  }
})

test('FGTS nunca é inferido do campo financiamento', () => {
  assert.equal(getFgtsStatus().status, 'unknown')
  assert.match(getFgtsStatus().label, /edital/i)
})

test('ocupação: desconhecido permanece desconhecido', () => {
  assert.equal(getOccupancyStatus({ descricao: 'Casa ocupada.' }).status, 'yes')
  assert.equal(getOccupancyStatus({ descricao: 'Apartamento desocupado.' }).status, 'no')
  assert.equal(getOccupancyStatus({ descricao: 'Casa, 2 quartos.' }).status, 'unknown')
})

test('precisão geográfica legada é aproximada sem precisão confirmada', () => {
  assert.equal(getGeoPrecision({ lat: null, lng: null }), 'unknown')
  assert.equal(getGeoPrecision({ lat: -8.05, lng: -34.9 }), 'unknown')
  assert.equal(getGeoPrecision({ lat: -8.05, lng: -34.9, geoNivel: 'city' }), 'city')
  assert.match(geoPrecisionLabel('unknown'), /aproximada/i)
})

test('escapeHtml neutraliza conteúdo importado do catálogo', () => {
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;')
  assert.equal(escapeHtml(null), '')
})

test('estimativa atual expõe hipóteses em vez de taxas oficiais', () => {
  const result = estimateCurrentAcquisition(100000)
  assert.deepEqual(
    { itbi: result?.itbi, escritura: result?.escritura, total: result?.total },
    { itbi: 3000, escritura: 2000, total: 105000 },
  )
  assert.ok(result?.assumptions.length)
  assert.equal(estimateCurrentAcquisition(null), null)
  assert.equal(estimateCurrentAcquisition(-5), null)
})

test('radar: desconhecidos não contam como negativa', async () => {
  const base = {
    uf: 'PE', cidade: 'RECIFE', bairro: 'CENTRO', endereco: 'RUA TESTE, 1',
    precoVenda: 150000, valorAvaliacao: 200000,
    modalidadeVenda: 'Venda Online', urlOficial: 'https://venda-imoveis.caixa.gov.br/',
    tipoImovel: 'Casa', areaTotal: null, areaPrivativa: null, areaTerreno: null,
    quartos: 2, vagas: 1, lat: null, lng: null,
  }
  const properties = [
    { ...base, numeroImovel: '1', financiamento: 'Sim', descricao: 'Casa desocupada.', percentualDesconto: 50 },
    { ...base, numeroImovel: '2', financiamento: null, descricao: 'Casa, 2 quartos.', percentualDesconto: 40 },
    { ...base, numeroImovel: '3', financiamento: 'Não', descricao: 'Casa ocupada.', percentualDesconto: 35 },
  ]
  const original = globalThis.fetch
  globalThis.fetch = async url => {
    if (String(url).endsWith('manifest.json')) return { ok: true, json: async () => [{ uf: 'PE' }] }
    if (String(url).endsWith('PE.json')) return { ok: true, json: async () => properties }
    throw new Error(`fetch inesperado: ${url}`)
  }
  try {
    const data = await dataService.dashboardGlobal('PE')
    assert.equal(data.alertas.naoFinanciaveis, 1)
    assert.equal(data.alertas.financiamentoDesconhecido, 1)
    assert.equal(data.alertas.altosDescontosOcupados, 1)
    assert.equal(data.alertas.ocupacaoDesconhecida, 1)
  } finally {
    globalThis.fetch = original
  }
})

test('radar: filtros não mudam a nota do mesmo imóvel', async () => {
  const base = {
    uf: 'PE', bairro: 'CENTRO', endereco: 'RUA TESTE, 1',
    precoVenda: 150000, valorAvaliacao: 200000, percentualDesconto: 40,
    financiamento: 'Sim', modalidadeVenda: 'Venda Online', urlOficial: 'https://venda-imoveis.caixa.gov.br/',
    tipoImovel: 'Casa', areaTotal: null, areaPrivativa: null, areaTerreno: null,
    quartos: 2, vagas: 1, lat: null, lng: null,
  }
  const properties = [
    { ...base, numeroImovel: '1', cidade: 'RECIFE' },
    { ...base, numeroImovel: '2', cidade: 'OLINDA', precoVenda: 50000 },
  ]
  const original = globalThis.fetch
  globalThis.fetch = async url => {
    if (String(url).endsWith('manifest.json')) return { ok: true, json: async () => [{ uf: 'PE' }] }
    if (String(url).endsWith('PE.json')) return { ok: true, json: async () => properties }
    throw new Error(`fetch inesperado: ${url}`)
  }
  try {
    const geral = await dataService.dashboardGlobal('PE')
    const recorte = await dataService.dashboardGlobal('PE', 'RECIFE')
    const notaGeral = geral.topOportunidades.find(i => i.numeroImovel === '1')?.score
    const notaRecorte = recorte.topOportunidades.find(i => i.numeroImovel === '1')?.score
    assert.equal(notaGeral, notaRecorte)
  } finally {
    globalThis.fetch = original
  }
})
