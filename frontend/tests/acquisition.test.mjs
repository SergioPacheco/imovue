import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  computeAcquisition,
  defaultAcquisitionItems,
  validateAcquisitionInput,
} from '../src/domain/acquisition/acquisitionCosts.ts'

const inputOf = (precoCents, over = {}) => ({
  schemaVersion: 1,
  precoCents,
  itens: defaultAcquisitionItems(precoCents),
  ...over,
})

test('padrão: ITBI 3% e escritura 2% estimados; demais desconhecidos', () => {
  const result = computeAcquisition(inputOf('10000000'))
  assert.equal(result.engineVersion, 'acquisition-v1')
  // Paridade com a fórmula fixa anterior: 100000 + 3000 + 2000.
  assert.equal(result.subtotalCents, '10500000')
  assert.equal(result.confirmadosCents, '0')
  assert.equal(result.estimadosCents, '500000')
  assert.equal(result.completo, false)
  assert.equal(result.pendentes.length, 9)
  assert.ok(result.pendentes.includes('Reforma'))
})

test('desconhecido, zero informado e não aplicável permanecem distintos', () => {
  const itens = defaultAcquisitionItems('10000000')
  const reforma = itens.find(i => i.id === 'reforma')
  reforma.status = 'confirmed'
  reforma.amountCents = '0'
  const desloc = itens.find(i => i.id === 'deslocamento')
  desloc.status = 'not-applicable'
  const result = computeAcquisition({ schemaVersion: 1, precoCents: '10000000', itens })
  assert.equal(result.subtotalCents, '10500000')
  assert.ok(!result.pendentes.includes('Reforma'))
  assert.ok(!result.pendentes.includes('Deslocamento/vistoria'))
  const serialized = JSON.parse(JSON.stringify(result))
  assert.equal(serialized.linhas.find(l => l.id === 'reforma').amountCents, '0')
  assert.equal(serialized.linhas.find(l => l.id === 'deslocamento').amountCents, null)
})

test('taxa e base reproduzem o valor derivado', () => {
  const itens = defaultAcquisitionItems('25000000')
  const itbi = itens.find(i => i.id === 'itbi')
  assert.equal(itbi.amountCents, '750000')
  const tampered = JSON.parse(JSON.stringify({ schemaVersion: 1, precoCents: '25000000', itens }))
  tampered.itens.find(i => i.id === 'itbi').amountCents = '700000'
  const checked = validateAcquisitionInput(tampered)
  assert.equal(checked.ok, false)
  assert.ok(checked.errors.some(e => e.code === 'ITEM_RATE_MISMATCH'))
})

test('validação recusa estados e valores inconsistentes', () => {
  const itens = defaultAcquisitionItems('10000000')
  itens[2].status = 'misterio'
  assert.ok(!validateAcquisitionInput({ schemaVersion: 1, precoCents: '10000000', itens }).ok)
  const itens2 = defaultAcquisitionItems('10000000')
  itens2[2].amountCents = '100'
  assert.ok(validateAcquisitionInput({ schemaVersion: 1, precoCents: '10000000', itens: itens2 }).errors
    .some(e => e.code === 'ITEM_AMOUNT_NULL'))
  const itens3 = defaultAcquisitionItems('10000000')
  itens3.push({ ...itens3[0] })
  assert.ok(validateAcquisitionInput({ schemaVersion: 1, precoCents: '10000000', itens: itens3 }).errors
    .some(e => e.code === 'ITEM_DUPLICATE'))
})

test('completo quando nada aplicável está desconhecido', () => {
  const itens = defaultAcquisitionItems('10000000').map(i => i.status === 'unknown'
    ? { ...i, status: 'not-applicable', amountCents: null }
    : i)
  const result = computeAcquisition({ schemaVersion: 1, precoCents: '10000000', itens })
  assert.equal(result.completo, true)
  assert.deepEqual(result.pendentes, [])
  assert.match(result.linhas.find(l => l.id === 'itbi').detalhe, /3/)
})

test('mudança de financiamento não duplica preço nem mistura recorrentes', () => {
  // O núcleo soma preço uma única vez; categorias são únicas por item.
  const result = computeAcquisition(inputOf('20000000'))
  const ids = result.linhas.map(l => l.id)
  assert.equal(new Set(ids).size, ids.length)
  const somaLinhas = result.linhas.reduce((a, l) => a + BigInt(l.amountCents ?? '0'), 0n)
  assert.equal((BigInt('20000000') + somaLinhas).toString(), result.subtotalCents)
})
