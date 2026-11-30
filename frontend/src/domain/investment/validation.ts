import { computeAcquisition, validateAcquisitionInput } from '@/domain/acquisition/acquisitionCosts'
import { validateFinancingInput } from '@/domain/financing/validation'
import type { ResaleInputDto } from './types'

/**
 * Etapa 2 · PR 13. Validação da revenda.
 *
 * Regras de composição: preço único entre compra, aquisição e financiamento;
 * reforma/desocupação alocadas aqui com mês (ids sobrepostos conhecidos na
 * aquisição são erro, não soma dupla); despesas após a venda exigem outra
 * versão do modelo e são recusadas por construção (tudo é ≤ k).
 */

export interface InvestmentValidationError {
  field: string
  code: string
  message: string
}

const CENTS_RE = /^\d+$/
const PERCENT_RE = /^\d+(?:\.\d{1,12})?$/
const OVERLAP_IDS = ['reforma', 'desocupacao']

function cents(value: unknown): bigint | null {
  if (typeof value !== 'string' || !CENTS_RE.test(value)) return null
  try {
    return BigInt(value)
  } catch {
    return null
  }
}

export function validateResaleInput(raw: unknown): { ok: true; input: ResaleInputDto } | { ok: false; errors: InvestmentValidationError[] } {
  const errors: InvestmentValidationError[] = []
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, errors: [{ field: 'input', code: 'INPUT_TYPE', message: 'Entrada inválida.' }] }
  }
  const r = raw as Record<string, unknown>
  if (r.schemaVersion !== 1) {
    errors.push({ field: 'schemaVersion', code: 'SCHEMA_VERSION', message: 'Versão de formato desconhecida (esperado: 1).' })
  }
  const compra = r.compra as Record<string, unknown> | undefined
  const venda = r.venda as Record<string, unknown> | undefined
  const financiamento = r.financiamento as Record<string, unknown> | undefined
  if (!compra || typeof compra !== 'object') {
    return { ok: false, errors: [{ field: 'compra', code: 'PURCHASE_TYPE', message: 'Dados de compra ausentes.' }] }
  }
  if (!venda || typeof venda !== 'object') {
    return { ok: false, errors: [{ field: 'venda', code: 'SALE_TYPE', message: 'Dados de revenda ausentes.' }] }
  }
  if (!financiamento || typeof financiamento !== 'object') {
    return { ok: false, errors: [{ field: 'financiamento', code: 'FINANCING_TYPE', message: 'Bloco de financiamento ausente (use input null para compra à vista).' }] }
  }

  const preco = cents(compra.precoCents)
  if (preco === null || preco <= 0n) {
    errors.push({ field: 'compra.precoCents', code: 'PRICE_FORMAT', message: 'Preço de compra deve ser inteiro positivo em centavos.' })
  }
  let entrada: bigint | null = null
  if (compra.entradaCents !== null) {
    entrada = cents(compra.entradaCents)
    if (entrada === null) {
      errors.push({ field: 'compra.entradaCents', code: 'DOWN_FORMAT', message: 'Entrada deve ser centavos ou null (à vista).' })
    } else if (preco !== null && entrada > preco) {
      errors.push({ field: 'compra.entradaCents', code: 'DOWN_ABOVE_PRICE', message: 'Entrada não pode ser maior que o preço.' })
    }
  }
  const aq = validateAcquisitionInput(compra.aquisicao)
  if (!aq.ok) {
    errors.push(...aq.errors.map(e => ({ field: `compra.aquisicao.${e.field}`, code: e.code, message: e.message })))
  } else {
    if (preco !== null && BigInt(aq.input.precoCents) !== preco) {
      errors.push({ field: 'compra.aquisicao.precoCents', code: 'ACQUISITION_PRICE_MISMATCH', message: 'Preço da aquisição deve ser igual ao preço de compra (fonte única).' })
    }
    for (const item of aq.input.itens) {
      if ((item.period ?? 0) > Number(venda.mes)) errors.push({ field: `compra.aquisicao.itens.${item.id}.period`, code: 'COST_MONTH_RANGE', message: 'Custo de aquisição não pode ser pago após a venda.' })
      if (OVERLAP_IDS.includes(item.id) && (item.status === 'confirmed' || item.status === 'estimated')) {
        errors.push({
          field: `compra.aquisicao.itens.${item.id}`, code: 'ACQUISITION_OVERLAP',
          message: `Reforma/desocupação com valor na aquisição seriam contadas duas vezes: informe-as na viabilidade com mês alocado (aqui) ou marque-as como desconhecidas/não aplicáveis lá.`,
        })
      }
    }
  }
  for (const [key, label] of [['reformaCents', 'reforma'], ['desocupacaoCents', 'desocupação'], ['manutencaoMensalCents', 'manutenção mensal'], ['encargosMensaisCents', 'encargos mensais']] as const) {
    if (cents(compra[key]) === null) {
      errors.push({ field: `compra.${key}`, code: 'COST_FORMAT', message: `${label}: valor inválido (centavos não negativos).` })
    }
  }

  const finInput = (financiamento as Record<string, unknown>).input
  if (finInput !== null) {
    const fin = validateFinancingInput(finInput)
    if (!fin.ok) {
      errors.push(...fin.errors.map(e => ({ field: `financiamento.input.${e.field}`, code: e.code, message: e.message })))
    } else {
      if (entrada === null) {
        errors.push({ field: 'financiamento.input', code: 'FINANCING_WITHOUT_DOWN', message: 'Financiamento exige entrada informada (use 0 para sem entrada); null significa à vista.' })
      }
      if (preco !== null && BigInt(fin.input.propertyPriceCents) !== preco) {
        errors.push({ field: 'financiamento.input.propertyPriceCents', code: 'FINANCING_PRICE_MISMATCH', message: 'Preço do financiamento deve ser igual ao preço de compra.' })
      }
      if (entrada !== null && BigInt(fin.input.downPaymentCents) !== entrada) {
        errors.push({ field: 'financiamento.input.downPaymentCents', code: 'FINANCING_DOWN_MISMATCH', message: 'Entrada do financiamento deve ser igual à entrada da compra.' })
      }
    }
  } else if (entrada !== null) {
    // Financiamento null + entrada informada: trata como à vista ignorando a entrada? Não — inconsistente.
    errors.push({ field: 'financiamento.input', code: 'CASH_WITH_DOWN', message: 'Compra à vista usa o preço integral; informe entrada null (ou preencha o financiamento).' })
  }

  const precoVenda = cents(venda.precoCents)
  if (precoVenda === null || precoVenda <= 0n) {
    errors.push({ field: 'venda.precoCents', code: 'SALE_PRICE_FORMAT', message: 'Preço de venda deve ser inteiro positivo em centavos.' })
  }
  const mes = venda.mes
  if (typeof mes !== 'number' || !Number.isInteger(mes) || mes < 1 || mes > 600) {
    errors.push({ field: 'venda.mes', code: 'SALE_MONTH_RANGE', message: 'Mês da venda deve ser inteiro de 1 a 600.' })
  }
  if (cents(venda.despesasFixasCents) === null) {
    errors.push({ field: 'venda.despesasFixasCents', code: 'SALE_COST_FORMAT', message: 'Despesas fixas de venda inválidas.' })
  }
  if (typeof venda.despesasPercentual !== 'string' || !PERCENT_RE.test(venda.despesasPercentual.trim())) {
    errors.push({ field: 'venda.despesasPercentual', code: 'SALE_PERCENT_FORMAT', message: 'Percentual de venda deve ser fração decimal (ex.: 0.06).' })
  } else {
    const p = Number(venda.despesasPercentual)
    if (!(p >= 0 && p < 1)) {
      errors.push({ field: 'venda.despesasPercentual', code: 'SALE_PERCENT_RANGE', message: 'Percentual de venda deve estar entre 0 (inclusive) e 1 (exclusive).' })
    }
  }
  if (venda.impostoCents !== null && cents(venda.impostoCents) === null) {
    errors.push({ field: 'venda.impostoCents', code: 'TAX_FORMAT', message: 'Imposto deve ser centavos ou null (desconhecido).' })
  }
  if (typeof mes === 'number' && Number.isInteger(mes)) {
    for (const [key, label] of [['reformaMes', 'mês da reforma'], ['desocupacaoMes', 'mês da desocupação']] as const) {
      const m = (compra as Record<string, unknown>)[key]
      if (typeof m !== 'number' || !Number.isInteger(m) || m < 0 || m > mes) {
        errors.push({ field: `compra.${key}`, code: 'COST_MONTH_RANGE', message: `${label} deve ser inteiro de 0 (na compra) até o mês da venda.` })
      }
    }
  }

  if (errors.length) return { ok: false, errors }
  return { ok: true, input: raw as ResaleInputDto }
}

/** Soma dos custos de aquisição conhecidos, excluindo preço/reforma/desocupação. */
export function knownAcquisitionCosts(input: ResaleInputDto): { total: bigint; desconhecidos: string[] } {
  const result = computeAcquisition(JSON.parse(JSON.stringify(input.compra.aquisicao)))
  // Sobrepostos conhecidos são barrados na validação; os desconhecidos aqui
  // são alocados na viabilidade (reforma/desocupação), não pendências dela.
  const overlapUnknown = new Set(
    input.compra.aquisicao.itens
      .filter(i => OVERLAP_IDS.includes(i.id) && i.status === 'unknown')
      .map(i => i.rotulo),
  )
  let total = 0n
  for (const linha of result.linhas) {
    if (!OVERLAP_IDS.includes(linha.id) && linha.amountCents != null) total += BigInt(linha.amountCents)
  }
  return { total, desconhecidos: result.pendentes.filter(p => !overlapUnknown.has(p)) }
}
