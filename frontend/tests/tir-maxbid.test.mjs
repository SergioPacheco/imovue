import assert from 'node:assert/strict'
import { test } from 'node:test'
import { tirMensal } from '../src/domain/investment/irr.ts'
import { calculateResale } from '../src/domain/investment/resaleCalculator.ts'
import { calculateMaxBid, checkBid, validateMaxBidInput } from '../src/domain/investment/maxBid.ts'

/* Referências independentes (Python Decimal, 50 dígitos, bisseção própria). */

test('TIR reproduz referência independente', () => {
  const r1 = tirMensal([-1000n, 400n, 400n, 400n])
  assert.equal(r1.mensal, '0.097010257403')
  // Anualizada em float64: 9 casas decimais coincidem (Python: 2.037583748930…).
  assert.equal(r1.anualizada.slice(0, 11), '2.037583748')
  const r2 = tirMensal([-4500000n, 6900000n])
  assert.equal(r2.mensal, '0.533333333333')
})

test('TIR de período único coincide com o ROI; sem raiz retorna null', () => {
  assert.equal(tirMensal([-4500000n, 6900000n]).mensal, '0.533333333333')
  assert.equal(tirMensal([-100n, -10n, -10n]), null)
  assert.equal(tirMensal([100n, 10n, 10n]), null)
  assert.equal(tirMensal([-100n]), null)
  assert.equal(tirMensal([]), null)
})

test('métricas carregam TIR mensal e anualizada (caso à vista)', () => {
  const result = calculateResale({
    schemaVersion: 1,
    compra: {
      precoCents: '20000000', entradaCents: null,
      aquisicao: { schemaVersion: 1, precoCents: '20000000', itens: [
        { id: 'c', categoria: 'o', rotulo: 'C', fonte: 't', status: 'confirmed', amountCents: '500000' }] },
      reformaCents: '0', reformaMes: 0, desocupacaoCents: '0', desocupacaoMes: 0,
      manutencaoMensalCents: '0', encargosMensaisCents: '0',
    },
    financiamento: { input: null },
    venda: { precoCents: '25000000', mes: 6, despesasFixasCents: '0', despesasPercentual: '0', impostoCents: '0' },
  })
  // Python: (25/20.5)^(1/6) − 1 = 0.0336282201539…; anualizada 0.487209994051… (9 casas).
  assert.equal(result.metrics.tirMensal, '0.033628220154')
  assert.equal((result.metrics.tirAnualizada ?? '').slice(0, 11), '0.487209994')
})

const maxBidBase = () => ({
  schemaVersion: 1,
  precoSaidaCents: '15000000',
  mes: 1,
  despAquisicaoCents: '1000000',
  itbiFrac: '0.03',
  escrituraFrac: '0.02',
  reformaCents: '0',
  desocupacaoCents: '0',
  manutencaoMensalCents: '0',
  encargosMensaisCents: '0',
  entradaFrac: '1',
  taxa: { kind: 'effective-monthly', value: '0.01' },
  prazoMeses: 12,
  sistema: 'PRICE',
  despVendaFixasCents: '900000',
  despVendaPct: '0',
  impostoCents: '0',
  roiMinimoFrac: '0',
})

test('lance máximo à vista com ROI 0 confere conta à mão', () => {
  // 14100000 − 1000000 − 1.05P ≥ 0 → P ≤ 12476190 (itbi 374286 + escr 249524 no teto).
  const result = calculateMaxBid(maxBidBase())
  assert.equal(result.engineVersion, 'investment-v1')
  assert.equal(result.tetoCents, '12476190')
  assert.equal(result.resultadoNoTetoCents, '0')
  assert.equal(result.capped, false)
})

test('teto é o máximo com ROI ≥ mínimo; teto+1 viola (conta exata)', () => {
  const input = { ...maxBidBase(), roiMinimoFrac: '0.1', entradaFrac: '0.8' }
  const result = calculateMaxBid(input)
  const teto = BigInt(result.tetoCents)
  assert.ok(teto > 0n)
  assert.ok(Number(result.roiNoTetoBp) >= 1000)
  // G(P) = resultado·10 − saídas ≥ 0 no teto e < 0 um centavo acima.
  const at = checkBid(input, result.tetoCents)
  assert.ok(BigInt(at.resultadoCents) * 10n - BigInt(at.saidasCents) >= 0n)
  const over = checkBid(input, (teto + 1n).toString())
  assert.ok(BigInt(over.resultadoCents) * 10n - BigInt(over.saidasCents) < 0n)
})

test('nem de graça atinge o retorno → erro explícito', () => {
  assert.throws(
    () => calculateMaxBid({ ...maxBidBase(), precoSaidaCents: '100000', roiMinimoFrac: '0' }),
    /Nem de graça/,
  )
})

test('validação do lance máximo recusa desconhecidos e limites', () => {
  const bad = validateMaxBidInput({ ...maxBidBase(), despVendaPct: '1' })
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.some(e => e.code === 'FRAC_RANGE'))
  assert.equal(validateMaxBidInput({ ...maxBidBase(), mes: 0 }).ok, false)
  assert.equal(validateMaxBidInput({ ...maxBidBase(), itbiFrac: '1e-2' }).ok, false)
  assert.equal(validateMaxBidInput({ ...maxBidBase(), sistema: 'X' }).ok, false)
})

test('teto limitado ao cap técnico com aviso', () => {
  const result = calculateMaxBid({
    ...maxBidBase(),
    precoSaidaCents: '2000000000000',
    despAquisicaoCents: '0',
    itbiFrac: '0',
    escrituraFrac: '0',
    despVendaFixasCents: '0',
    entradaFrac: '1',
  })
  assert.equal(result.capped, true)
  assert.equal(result.tetoCents, '1000000000000')
  assert.ok(result.warnings.some(w => /limite técnico/.test(w)))
})
