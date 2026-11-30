/**
 * Etapa 1 · PR 11. Núcleo compartilhado do custo total de aquisição.
 *
 * Substitui a estimativa fixa do detalhe (3% ITBI + 2% escritura) por
 * hipóteses editáveis com estados de conhecimento. Detalhe e ferramenta usam
 * este único motor. Tributos/custos são hipóteses com base explícita; nenhum
 * valor universal é apresentado como regra local. Juros e manutenção pertencem
 * ao horizonte de investimento (Etapa 2), não ao total de aquisição.
 */
export type CostStatus = 'confirmed' | 'estimated' | 'unknown' | 'not-applicable'

export type Cents = string // inteiro não negativo; null em desconhecidos/não aplicáveis

export interface CostRate {
  /** Fração decimal (ex.: '0.03' = 3%). */
  value: string
  /** Base escolhida e registrada; nunca inferida de regra municipal inexistente. */
  base: 'preco'
}

export interface AcquisitionItem {
  id: string
  categoria: string
  rotulo: string
  fonte: string
  referenciaData?: string | null
  /** Mês de pagamento, 0..600. Ausente em estudos legados significa compra (0). */
  period?: number
  status: CostStatus
  /** Exigido em confirmado/estimado; null em desconhecido/não aplicável. */
  amountCents: Cents | null
  /** Entrada percentual: registra taxa e base além do valor derivado. */
  rate?: CostRate | null
  observacoes?: string
  confianca?: 'baixa' | 'media' | 'alta'
}

export interface AcquisitionInputDto {
  schemaVersion: 1
  precoCents: Cents
  itens: AcquisitionItem[]
}

export interface AcquisitionLine {
  id: string
  rotulo: string
  status: CostStatus
  amountCents: Cents | null
  origem: 'informado' | 'taxa' | 'desconhecido' | 'nao-aplicavel'
  detalhe: string
}

export interface AcquisitionResultDto {
  engineVersion: typeof ACQUISITION_ENGINE
  /** Preço + custos conhecidos (confirmados e estimados). */
  subtotalCents: Cents
  confirmadosCents: Cents
  estimadosCents: Cents
  /** Nenhum item aplicável desconhecido. */
  completo: boolean
  /** Rótulos desconhecidos (subestimação possível). */
  pendentes: string[]
  linhas: AcquisitionLine[]
}

export const ACQUISITION_ENGINE = 'acquisition-v1' as const

const CENTS_RE = /^\d+$/
const RATE_RE = /^\d+(?:\.\d{1,12})?$/

function rateAmount(preco: bigint, rate: CostRate): bigint {
  const match = /^(\d+)(?:\.(\d{1,12}))?$/.exec(rate.value.trim())
  if (!match) throw new Error(`taxa inválida em item de custo: ${rate.value}`)
  const [, int, frac = ''] = match
  const num = BigInt(int + frac)
  const den = 10n ** BigInt(frac.length)
  const q = (preco * num) / den
  return (preco * num) % den * 2n >= den ? q + 1n : q
}

/** Catálogo inicial: ITBI e escritura como hipóteses estimadas; demais, desconhecidos. */
export function defaultAcquisitionItems(precoCents: Cents): AcquisitionItem[] {
  const preco = CENTS_RE.test(precoCents) ? BigInt(precoCents) : 0n
  const etc = (id: string, categoria: string, rotulo: string, fonte: string, extra: Partial<AcquisitionItem> = {}): AcquisitionItem => ({
    id, categoria, rotulo, fonte, status: 'unknown', amountCents: null, rate: null, ...extra,
  })
  const estimated = (id: string, categoria: string, rotulo: string, rateValue: string, observacoes: string): AcquisitionItem => {
    const rate: CostRate = { value: rateValue, base: 'preco' }
    return {
      id, categoria, rotulo, fonte: 'hipótese editável', status: 'estimated',
      amountCents: rateAmount(preco, rate).toString(), rate, observacoes,
    }
  }
  return [
    estimated('itbi', 'tributo', 'ITBI', '0.03', 'Hipótese de 3% sobre o preço. Varia por município: informe a alíquota e a base reais.'),
    estimated('escritura-registro', 'cartorio', 'Escritura e registro', '0.02', 'Hipótese de ~2% sobre o preço. Varia por cartório e faixa de valor.'),
    etc('comissao', 'intermediacao', 'Comissão', 'a apurar', { observacoes: 'Aplicabilidade depende da modalidade de venda.' }),
    etc('emolumentos', 'cartorio', 'Emolumentos de cartório', 'a apurar'),
    etc('honorarios', 'honorario', 'Honorários (advocacia/despachante)', 'a apurar'),
    etc('debitos', 'debito', 'Débitos de condomínio/IPTU', 'a apurar', { observacoes: 'Responsabilidade por débitos: verificar caso a caso no edital.' }),
    etc('documentacao', 'documento', 'Despesas com documentação', 'a apurar'),
    etc('desocupacao', 'risco', 'Desocupação', 'a apurar', { observacoes: 'Imóvel ocupado pode exigir ação judicial; estimar honorários e prazo.' }),
    etc('reforma', 'reforma', 'Reforma', 'a apurar'),
    etc('deslocamento', 'logistica', 'Deslocamento/vistoria', 'a apurar'),
    etc('contingencia', 'reserva', 'Contingência', 'a apurar'),
  ]
}

/** Nova ferramenta exige hipótese informada, sem taxas locais presumidas. */
export function newToolAcquisitionItems(precoCents: Cents): AcquisitionItem[] {
  return defaultAcquisitionItems(precoCents).map(item => ({ ...item, status: 'unknown', amountCents: null, rate: null, period: 0, fonte: 'a apurar', observacoes: item.id === 'itbi' ? 'Informe a alíquota e base aplicáveis ao município.' : item.id === 'escritura-registro' ? 'Informe os custos aplicáveis ao cartório e faixa de valor.' : item.observacoes }))
}

export interface AcquisitionValidationError {
  field: string
  code: string
  message: string
}

export function validateAcquisitionInput(raw: unknown): { ok: true; input: AcquisitionInputDto } | { ok: false; errors: AcquisitionValidationError[] } {
  const errors: AcquisitionValidationError[] = []
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, errors: [{ field: 'input', code: 'INPUT_TYPE', message: 'Entrada inválida.' }] }
  }
  const r = raw as Record<string, unknown>
  if (r.schemaVersion !== 1) errors.push({ field: 'schemaVersion', code: 'SCHEMA_VERSION', message: 'Versão de formato desconhecida (esperado: 1).' })
  if (typeof r.precoCents !== 'string' || !CENTS_RE.test(r.precoCents)) {
    errors.push({ field: 'precoCents', code: 'PRICE_FORMAT', message: 'Preço deve ser inteiro não negativo em centavos.' })
  }
  if (!Array.isArray(r.itens)) {
    errors.push({ field: 'itens', code: 'ITEMS_TYPE', message: 'Itens de custo ausentes.' })
  } else {
    const preco = typeof r.precoCents === 'string' && CENTS_RE.test(r.precoCents) ? BigInt(r.precoCents) : null
    const ids = new Set<string>()
    r.itens.forEach((item: unknown, i: number) => {
      const path = `itens[${i}]`
      if (typeof item !== 'object' || item === null) {
        errors.push({ field: path, code: 'ITEM_TYPE', message: 'Item inválido.' })
        return
      }
      const it = item as Record<string, unknown>
      if (it.period !== undefined && (typeof it.period !== 'number' || !Number.isInteger(it.period) || it.period < 0 || it.period > 600)) errors.push({ field: `${path}.period`, code: 'ITEM_PERIOD', message: 'Mês de pagamento deve ser inteiro de 0 a 600.' })
      if (typeof it.id !== 'string' || !it.id) errors.push({ field: `${path}.id`, code: 'ITEM_ID', message: 'Item sem identificador.' })
      else if (ids.has(it.id)) errors.push({ field: `${path}.id`, code: 'ITEM_DUPLICATE', message: `Item duplicado: ${it.id}.` })
      else ids.add(it.id)
      if (!['confirmed', 'estimated', 'unknown', 'not-applicable'].includes(it.status as string)) {
        errors.push({ field: `${path}.status`, code: 'ITEM_STATUS', message: 'Estado deve ser confirmado, estimado, desconhecido ou não aplicável.' })
      }
      if ((it.status === 'confirmed' || it.status === 'estimated')
        && (typeof it.amountCents !== 'string' || !CENTS_RE.test(it.amountCents))) {
        errors.push({ field: `${path}.amountCents`, code: 'ITEM_AMOUNT', message: 'Valor confirmado/estimado deve ser inteiro não negativo em centavos.' })
      }
      if ((it.status === 'unknown' || it.status === 'not-applicable') && it.amountCents != null) {
        errors.push({ field: `${path}.amountCents`, code: 'ITEM_AMOUNT_NULL', message: 'Desconhecido/não aplicável não carrega valor (zero só quando explicitamente informado).' })
      }
      if (it.rate != null) {
        const rate = it.rate as Record<string, unknown>
        if (typeof rate.value !== 'string' || !RATE_RE.test(rate.value.trim()) || rate.base !== 'preco') {
          errors.push({ field: `${path}.rate`, code: 'ITEM_RATE', message: 'Taxa deve ser fração decimal com base explícita (preço).' })
        } else if (it.status === 'estimated' && preco != null && typeof it.amountCents === 'string' && CENTS_RE.test(it.amountCents)) {
          // Taxa e base informadas reproduzem o valor derivado.
          const esperado = rateAmount(preco, { value: (rate.value as string).trim(), base: 'preco' })
          if (BigInt(it.amountCents) !== esperado) {
            errors.push({ field: `${path}.amountCents`, code: 'ITEM_RATE_MISMATCH', message: 'Valor derivado não confere com taxa e base informadas.' })
          }
        }
      }
    })
  }
  if (errors.length) return { ok: false, errors }
  return { ok: true, input: raw as AcquisitionInputDto }
}

export function computeAcquisition(raw: AcquisitionInputDto): AcquisitionResultDto {
  const checked = validateAcquisitionInput(raw)
  if (!checked.ok) {
    throw new Error(`Aquisição inválida: ${checked.errors.map(e => e.message).join(' ')}`)
  }
  const { precoCents, itens } = checked.input
  const preco = BigInt(precoCents)
  let confirmados = 0n
  let estimados = 0n
  const pendentes: string[] = []
  const linhas: AcquisitionLine[] = itens.map(item => {
    if (item.status === 'unknown') {
      pendentes.push(item.rotulo)
      return { id: item.id, rotulo: item.rotulo, status: item.status, amountCents: null, origem: 'desconhecido' as const, detalhe: 'Valor desconhecido — subtotal pode estar subestimado.' }
    }
    if (item.status === 'not-applicable') {
      return { id: item.id, rotulo: item.rotulo, status: item.status, amountCents: null, origem: 'nao-aplicavel' as const, detalhe: 'Não aplicável a este caso.' }
    }
    let amount = BigInt(item.amountCents as string)
    let origem: AcquisitionLine['origem'] = 'informado'
    let detalhe = item.status === 'confirmed' ? 'Valor confirmado.' : 'Valor estimado.'
    if (item.rate && item.status === 'estimated') {
      // Taxa e base registradas reproduzem o valor derivado.
      amount = rateAmount(preco, item.rate)
      origem = 'taxa'
      detalhe = `Hipótese de ${(Number(item.rate.value) * 100).toLocaleString('pt-BR')} % sobre o preço.`
    }
    if (item.status === 'confirmed') confirmados += amount
    else estimados += amount
    return { id: item.id, rotulo: item.rotulo, status: item.status, amountCents: amount.toString(), origem, detalhe }
  })
  return {
    engineVersion: ACQUISITION_ENGINE,
    subtotalCents: (preco + confirmados + estimados).toString(),
    confirmadosCents: confirmados.toString(),
    estimadosCents: estimados.toString(),
    completo: pendentes.length === 0,
    pendentes,
    linhas,
  }
}
