import type { ResaleInputDto, ResaleResultDto, ScenarioDef, ScenarioOverrides } from './types'
import { validateResaleInput } from './validation'

/**
 * Etapa 2 · PR 13. Cenários otimista/base/pessimista por parâmetros.
 *
 * O cenário base é copiado explicitamente para os demais; nenhum passivo
 * desconhecido vira zero na cópia (desconhecidos do base propagam).
 * Cenários negativos são suportados sem mascarar prejuízos.
 */

export function defaultScenarios(): ScenarioDef[] {
  return [
    { id: 'pessimista', rotulo: 'Pessimista', overrides: {} },
    { id: 'base', rotulo: 'Base', overrides: {} },
    { id: 'otimista', rotulo: 'Otimista', overrides: {} },
  ]
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function percentToFraction(percent: string): string {
  const v = percent.trim()
  if (!/^\d+(?:\.\d{1,10})?$/.test(v)) throw new Error(`percentual inválido: ${percent}`)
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

/** Aplica overrides sobre cópia explícita do base. Retorna o DTO efetivo. */
export function applyScenario(base: ResaleInputDto, overrides: ScenarioOverrides): ResaleInputDto {
  if (typeof overrides !== 'object' || overrides === null || Array.isArray(overrides)) throw new Error('Overrides inválidos.')
  const allowed = ['precoVendaCents', 'mes', 'reformaCents', 'desocupacaoCents', 'manutencaoMensalCents', 'despesasFixasCents', 'despesasPercentual', 'impostoCents', 'sistemaFinanciamento', 'prazoFinanciamento', 'taxaFinanciamentoPercent']
  if (Object.keys(overrides).some(key => !allowed.includes(key))) throw new Error('Premissa de cenário não suportada.')
  if (!base.financiamento.input && ['sistemaFinanciamento', 'prazoFinanciamento', 'taxaFinanciamentoPercent'].some(key => key in overrides)) throw new Error('Premissa de financiamento exige compra financiada.')
  const next = clone(base)
  if (overrides.precoVendaCents !== undefined) next.venda.precoCents = overrides.precoVendaCents
  if (overrides.mes !== undefined) next.venda.mes = overrides.mes
  if (overrides.reformaCents !== undefined) next.compra.reformaCents = overrides.reformaCents
  if (overrides.desocupacaoCents !== undefined) next.compra.desocupacaoCents = overrides.desocupacaoCents
  if (overrides.manutencaoMensalCents !== undefined) next.compra.manutencaoMensalCents = overrides.manutencaoMensalCents
  if (overrides.despesasFixasCents !== undefined) next.venda.despesasFixasCents = overrides.despesasFixasCents
  if (overrides.despesasPercentual !== undefined) next.venda.despesasPercentual = overrides.despesasPercentual
  if (Object.prototype.hasOwnProperty.call(overrides, 'impostoCents')) next.venda.impostoCents = overrides.impostoCents ?? null
  const fin = next.financiamento.input
  if (overrides.sistemaFinanciamento !== undefined && fin) fin.system = overrides.sistemaFinanciamento
  if (overrides.prazoFinanciamento !== undefined && fin) fin.termMonths = overrides.prazoFinanciamento
  if (overrides.taxaFinanciamentoPercent !== undefined && fin) {
    const frac = percentToFraction(overrides.taxaFinanciamentoPercent)
    if (fin.rate.kind === 'nominal-annual') fin.rate = { kind: 'nominal-annual', value: frac, compoundsPerYear: 12 }
    else fin.rate = { kind: fin.rate.kind, value: frac }
  }
  // Reforma/desocupação fora do novo horizonte voltam para a compra (mês 0),
  // com aviso na UI — nunca ignoradas silenciosamente.
  if (next.compra.reformaMes > next.venda.mes) next.compra.reformaMes = 0
  if (next.compra.desocupacaoMes > next.venda.mes) next.compra.desocupacaoMes = 0
  const checked = validateResaleInput(next)
  if (!checked.ok) {
    throw new Error(`Cenário inválido: ${checked.errors.map(e => e.message).join(' ')}`)
  }
  return checked.input
}

export interface ScenarioDiff {
  campo: string
  base: string
  cenario: string
}

/** Diferenças explícitas de premissas entre base e cenário efetivo. */
export function diffScenario(base: ResaleInputDto, effective: ResaleInputDto): ScenarioDiff[] {
  const diffs: ScenarioDiff[] = []
  const cmp = (campo: string, a: string | number | null, b: string | number | null) => {
    if (String(a ?? '') !== String(b ?? '')) diffs.push({ campo, base: String(a ?? '—'), cenario: String(b ?? '—') })
  }
  cmp('Preço de venda', base.venda.precoCents, effective.venda.precoCents)
  cmp('Mês da venda', base.venda.mes, effective.venda.mes)
  cmp('Reforma', base.compra.reformaCents, effective.compra.reformaCents)
  cmp('Desocupação', base.compra.desocupacaoCents, effective.compra.desocupacaoCents)
  cmp('Manutenção mensal', base.compra.manutencaoMensalCents, effective.compra.manutencaoMensalCents)
  cmp('Despesas fixas de venda', base.venda.despesasFixasCents, effective.venda.despesasFixasCents)
  cmp('Percentual de venda', base.venda.despesasPercentual, effective.venda.despesasPercentual)
  cmp('Imposto informado', base.venda.impostoCents, effective.venda.impostoCents)
  const fb = base.financiamento.input
  const fe = effective.financiamento.input
  cmp('Sistema', fb?.system ?? 'à vista', fe?.system ?? 'à vista')
  cmp('Prazo', fb?.termMonths ?? '—', fe?.termMonths ?? '—')
  cmp('Taxa (fração)', fb && 'rate' in fb ? fb.rate.value : '—', fe && 'rate' in fe ? fe.rate.value : '—')
  return diffs
}

export interface ScenarioOutcome {
  def: ScenarioDef
  input: ResaleInputDto
  result: ResaleResultDto | null
  error: string
  diferencas: ScenarioDiff[]
}
