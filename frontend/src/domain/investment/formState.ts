import {
  newToolAcquisitionItems,
  type AcquisitionItem,
} from '@/domain/acquisition/acquisitionCosts'
import { parseFinancingForm } from '@/domain/financing/validation'
import type { RateInput } from '@/domain/financing/types'
import { validateResaleInput, type InvestmentValidationError } from '@/domain/investment/validation'
import type { ResaleInputDto } from '@/domain/investment/types'

/**
 * Etapa 2 · PR 14. Modelo do formulário de viabilidade (strings da UI) e
 * construção do DTO validado. A UI recebe reais/percentuais/meses; o contrato
 * usa centavos/frações/inteiros. Conversões exatas por string, sem float.
 */

export interface ViabilityFormModel {
  precoBRL: string
  modoCompra: 'vista' | 'financiada'
  entradaBRL: string
  acqItems: AcquisitionItem[]
  reformaBRL: string
  reformaMes: string
  desocBRL: string
  desocMes: string
  manutBRL: string
  encargosBRL: string
  finRateKind: RateInput['kind']
  finRatePercent: string
  /** Exact rate displayed from a validated imported DTO; manual entry still has its own limit. */
  restoredRatePercent?: string
  finTerm: string
  finSystem: 'SAC' | 'PRICE'
  vendaBRL: string
  vendaMes: string
  despFixBRL: string
  despPct: string
  impostoBRL: string
  impostoDesconhecido: boolean
}

export function defaultFormModel(precoCents = '0'): ViabilityFormModel {
  return {
    precoBRL: '', modoCompra: 'financiada', entradaBRL: '',
    acqItems: newToolAcquisitionItems(precoCents),
    reformaBRL: '', reformaMes: '0', desocBRL: '', desocMes: '0',
    manutBRL: '', encargosBRL: '',
    finRateKind: 'effective-annual', finRatePercent: '', finTerm: '', finSystem: 'PRICE',
    vendaBRL: '', vendaMes: '', despFixBRL: '', despPct: '',
    impostoBRL: '', impostoDesconhecido: true,
  }
}

const BRL_RE = /^\d+(?:\.\d{1,2})?$/
const INT_RE = /^\d+$/

export function brlToCentsString(raw: string): string | null {
  const v = raw.trim()
  if (!BRL_RE.test(v)) return null
  const [int, frac = ''] = v.split('.')
  return (BigInt(int) * 100n + BigInt(frac.padEnd(2, '0'))).toString()
}

export function centsToBRLString(cents: string): string {
  const padded = cents.padStart(3, '0')
  return `${padded.slice(0, -2)}.${padded.slice(-2)}`.replace(/^0+(?=\d)/, '').replace(/\.00$/, '')
}

export function percentToFraction(raw: string): string | null {
  const v = raw.trim()
  if (!/^\d+(?:\.\d{1,10})?$/.test(v)) return null
  const [int, frac = ''] = v.split('.')
  const digits = (int + frac).replace(/^0+(?=\d)/, '') || '0'
  const scale = frac.length + 2
  if (scale <= digits.length) {
    const head = digits.slice(0, digits.length - scale) || '0'
    const tail = digits.slice(digits.length - scale).replace(/0+$/, '')
    return tail ? `${head}.${tail}` : head
  }
  return `0.${'0'.repeat(scale - digits.length)}${digits}`
}

export function fractionToPercentString(fraction: string): string {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(fraction.trim())
  if (!m) return ''
  const [, int, frac = ''] = m
  const digits = int + frac
  const point = int.length + 2
  const out = point >= digits.length ? digits + '0'.repeat(point - digits.length) : `${digits.slice(0, point)}.${digits.slice(point)}`
  const clean = out.replace(/^0+(?=\d)/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
  return clean === '' ? '0' : clean
}

function intOr(raw: string): number | null {
  const v = raw.trim()
  return INT_RE.test(v) ? Number(v) : null
}

export type BuildResult =
  | { ok: true; input: ResaleInputDto }
  | { ok: false; errors: InvestmentValidationError[] }

const err = (field: string, code: string, message: string): InvestmentValidationError => ({ field, code, message })

export function buildResaleInput(model: ViabilityFormModel): BuildResult {
  const errors: InvestmentValidationError[] = []
  const preco = brlToCentsString(model.precoBRL)
  if (preco === null) errors.push(err('compra.precoCents', 'PRICE_FORMAT', 'Preço de compra inválido (reais com até 2 decimais).'))
  let entrada: string | null = null
  if (model.modoCompra === 'financiada') {
    const down = brlToCentsString(model.entradaBRL.trim() === '' ? '0' : model.entradaBRL)
    if (down === null) errors.push(err('compra.entradaCents', 'DOWN_FORMAT', 'Entrada inválida.'))
    else entrada = down
  }
  const num = (raw: string, field: string, label: string): string | null => {
    const v = brlToCentsString(raw)
    if (v === null) errors.push(err(field, 'COST_FORMAT', `${label}: valor inválido.`))
    return v
  }
  const reforma = num(model.reformaBRL, 'compra.reformaCents', 'Reforma')
  const desoc = num(model.desocBRL, 'compra.desocupacaoCents', 'Desocupação')
  const manut = num(model.manutBRL, 'compra.manutencaoMensalCents', 'Manutenção mensal')
  const encargos = num(model.encargosBRL, 'compra.encargosMensaisCents', 'Encargos mensais')
  const reformaMes = intOr(model.reformaMes)
  if (reformaMes === null) errors.push(err('compra.reformaMes', 'COST_MONTH_RANGE', 'Mês da reforma inválido.'))
  const desocMes = intOr(model.desocMes)
  if (desocMes === null) errors.push(err('compra.desocMes', 'COST_MONTH_RANGE', 'Mês da desocupação inválido.'))
  const venda = brlToCentsString(model.vendaBRL)
  if (venda === null) errors.push(err('venda.precoCents', 'SALE_PRICE_FORMAT', 'Preço de venda inválido.'))
  const mes = intOr(model.vendaMes)
  if (mes === null) errors.push(err('venda.mes', 'SALE_MONTH_RANGE', 'Mês da venda inválido.'))
  const despFix = num(model.despFixBRL, 'venda.despesasFixasCents', 'Despesas fixas de venda')
  const despPct = percentToFraction(model.despPct)
  if (despPct === null) errors.push(err('venda.despesasPercentual', 'SALE_PERCENT_FORMAT', 'Percentual de venda inválido (ex.: 6 para 6%).'))
  let imposto: string | null = null
  if (!model.impostoDesconhecido) {
    const t = brlToCentsString(model.impostoBRL)
    if (t === null) errors.push(err('venda.impostoCents', 'TAX_FORMAT', 'Imposto inválido.'))
    else imposto = t
  }
  if (errors.length || preco === null || venda === null || mes === null || despFix === null || despPct === null
    || reforma === null || desoc === null || manut === null || encargos === null
    || reformaMes === null || desocMes === null || (model.modoCompra === 'financiada' && entrada === null)) {
    return { ok: false, errors }
  }
  const finParsed = model.modoCompra === 'financiada'
    ? parseFinancingForm({
      priceBRL: model.precoBRL, downBRL: model.entradaBRL.trim() === '' ? '0' : model.entradaBRL,
      rateKind: model.finRateKind, ratePercent: model.finRatePercent, termMonths: model.finTerm, system: model.finSystem,
    }, { dtoPrecision: model.restoredRatePercent === model.finRatePercent })
    : null
  if (finParsed && !finParsed.ok) {
    return { ok: false, errors: finParsed.errors.map(e => ({ field: `financiamento.${e.field}`, code: e.code, message: e.message })) }
  }
  return validateResaleInput({
    schemaVersion: 1,
    compra: {
      precoCents: preco, entradaCents: entrada,
      aquisicao: { schemaVersion: 1, precoCents: preco, itens: model.acqItems },
      reformaCents: reforma, reformaMes, desocupacaoCents: desoc, desocupacaoMes: desocMes,
      manutencaoMensalCents: manut, encargosMensaisCents: encargos,
    },
    financiamento: { input: finParsed && finParsed.ok ? finParsed.input : null },
    venda: { precoCents: venda, mes, despesasFixasCents: despFix, despesasPercentual: despPct, impostoCents: imposto },
  })
}

/** Preenche o formulário a partir de um DTO (importação de estudo/arquivo). */
export function modelFromResaleInput(input: ResaleInputDto): ViabilityFormModel {
  const model = defaultFormModel(input.compra.precoCents)
  model.precoBRL = centsToBRLString(input.compra.precoCents)
  model.modoCompra = input.financiamento.input ? 'financiada' : 'vista'
  model.entradaBRL = input.compra.entradaCents !== null ? centsToBRLString(input.compra.entradaCents) : ''
  model.acqItems = JSON.parse(JSON.stringify(input.compra.aquisicao.itens)) as AcquisitionItem[]
  model.reformaBRL = centsToBRLString(input.compra.reformaCents)
  model.reformaMes = String(input.compra.reformaMes)
  model.desocBRL = centsToBRLString(input.compra.desocupacaoCents)
  model.desocMes = String(input.compra.desocupacaoMes)
  model.manutBRL = centsToBRLString(input.compra.manutencaoMensalCents)
  model.encargosBRL = centsToBRLString(input.compra.encargosMensaisCents)
  const fin = input.financiamento.input
  if (fin) {
    model.finRateKind = fin.rate.kind
    model.finRatePercent = fractionToPercentString(fin.rate.value)
    model.restoredRatePercent = model.finRatePercent
    model.finTerm = String(fin.termMonths)
    model.finSystem = fin.system
  }
  model.vendaBRL = centsToBRLString(input.venda.precoCents)
  model.vendaMes = String(input.venda.mes)
  model.despFixBRL = centsToBRLString(input.venda.despesasFixasCents)
  model.despPct = fractionToPercentString(input.venda.despesasPercentual)
  model.impostoDesconhecido = input.venda.impostoCents === null
  model.impostoBRL = input.venda.impostoCents !== null ? centsToBRLString(input.venda.impostoCents) : ''
  return model
}
