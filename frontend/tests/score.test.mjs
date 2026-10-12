import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  calcScore,
  calcScoreDetailed,
  averagePrice,
  SCORE_MAX,
  SCORE_VERSION,
} from '../src/domain/score/score.ts'
import { dataService } from '../src/services/dataService.ts'
import {
  parseSmartSearch,
  searchToQuery,
  searchFromQuery,
} from '../src/composables/useSmartSearch.ts'

const base = {
  numeroImovel: '1',
  uf: 'PE',
  cidade: 'RECIFE',
  bairro: 'CENTRO',
  endereco: 'RUA TESTE, 1',
  precoVenda: 100000,
  valorAvaliacao: 200000,
  percentualDesconto: 50,
  financiamento: 'Sim',
  descricao: 'Casa desocupada, 2 qto(s), 1 vaga(s).',
  modalidadeVenda: 'Venda Direta Online',
  urlOficial: 'https://venda-imoveis.caixa.gov.br/',
  tipoImovel: 'Casa',
  areaTotal: null,
  areaPrivativa: null,
  areaTerreno: null,
  quartos: 2,
  vagas: 1,
  lat: null,
  lng: null,
}

test('contrato publicado: máximo 91 e versão', () => {
  assert.equal(SCORE_MAX, 91)
  assert.equal(SCORE_VERSION, 'score-v1-ufavg-max91')
})

test('fixture máxima atinge exatamente 91', () => {
  // 36 (desconto 60) + 20 + 10 + 15 (abaixo da média) + 5 + 5
  const im = { ...base, percentualDesconto: 60, precoVenda: 100000 }
  const result = calcScoreDetailed(im, 200000)
  assert.equal(result.score, 91)
  assert.equal(result.max, 91)
  assert.equal(result.version, SCORE_VERSION)
  assert.equal(result.factors.reduce((a, f) => a + f.maxPoints, 0), 91)
  assert.deepEqual(result.reference, { kind: 'uf-average', uf: 'PE', avgPrice: 200000 })
})

test('desconto inválido não pontua e nunca zera por arredondamento oculto', () => {
  for (const percentualDesconto of [150, -10, 0, null]) {
    const result = calcScoreDetailed({ ...base, percentualDesconto }, 200000)
    assert.equal(result.factors.find(f => f.id === 'desconto')?.points, 0)
  }
})

test('financiamento desconhecido não recebe negativa nem pontos', () => {
  for (const financiamento of [null, '', 'Talvez']) {
    const result = calcScoreDetailed({ ...base, financiamento }, 200000)
    assert.equal(result.factors.find(f => f.id === 'financiamento')?.points, 0)
  }
  assert.equal(calcScoreDetailed({ ...base, financiamento: 'Sim' }, 200000).factors.find(f => f.id === 'financiamento')?.points, 20)
  assert.equal(calcScoreDetailed({ ...base, financiamento: 'Não' }, 200000).factors.find(f => f.id === 'financiamento')?.points, 0)
})

test('fator preço usa a média informada como referência', () => {
  assert.equal(calcScore({ ...base, precoVenda: 100 }, 200000) - calcScore({ ...base, precoVenda: 300000 }, 200000), 15)
})

test('dataService.calcScore preserva os pontos anteriores com teto 91', () => {
  assert.equal(dataService.calcScore(base, 200000), 85) // 30 + 20 + 10 + 15 + 5 + 5
  assert.equal(dataService.calcScore({ ...base, financiamento: 'Não', modalidadeVenda: 'Leilão', quartos: 1, vagas: 0, percentualDesconto: 10, precoVenda: 500000 }, 200000), 6)
})

test('averagePrice ignora preços ausentes ou inválidos', () => {
  assert.equal(averagePrice([{ precoVenda: 100 }, { precoVenda: null }, { precoVenda: 0 }, { precoVenda: NaN }]), 100)
  assert.equal(averagePrice([]), 0)
})

test('scoreMin sobrevive à URL e rejeita valores fora da escala', () => {
  const query = searchToQuery({ scoreMin: 80 }, 'PE')
  assert.deepEqual(searchFromQuery(query), { uf: 'PE', filtros: { scoreMin: 80 } })
  assert.deepEqual(searchFromQuery({ uf: 'PE', scoreMin: '92' }), { uf: 'PE', filtros: {} })
  assert.deepEqual(searchFromQuery({ uf: 'PE', scoreMin: '80.5' }), { uf: 'PE', filtros: {} })
  assert.deepEqual(parseSmartSearch('casas com score mínimo 80', []).filtros.scoreMin, 80)
  assert.deepEqual(parseSmartSearch('remova o score mínimo', []).removerFiltros, ['scoreMin'])
})

test('listar aplica scoreMin com a média da UF, não do recorte', async () => {
  const properties = [
    { ...base, numeroImovel: '1', precoVenda: 50000, percentualDesconto: 60 },
    { ...base, numeroImovel: '2', precoVenda: 190000, percentualDesconto: 5, financiamento: 'Não', modalidadeVenda: 'Leilão', quartos: 1, vagas: 0 },
    { ...base, numeroImovel: '3', precoVenda: 120000, percentualDesconto: 30 },
  ]
  const original = globalThis.fetch
  globalThis.fetch = async () => ({ ok: true, json: async () => properties })
  try {
    const avg = averagePrice(properties)
    const expected = properties.filter(im => calcScore(im, avg) >= 80).map(im => im.numeroImovel)
    assert.ok(expected.length > 0 && expected.length < properties.length)
    const result = await dataService.listar('PE', { scoreMin: 80, size: 99999 })
    assert.deepEqual(result.content.map(i => i.numeroImovel).sort(), expected.sort())
  } finally {
    globalThis.fetch = original
  }
})
