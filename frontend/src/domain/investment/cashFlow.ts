import { calculateFinancing } from '@/domain/financing/financingCalculator'
import type { CashFlowRow, ResaleInputDto } from './types'

/**
 * Etapa 2 · PR 13. Calendário do cenário (t = 0..k).
 *
 * Em t = k paga-se primeiro a parcela do mês (se existir); depois registram-se
 * venda, despesas, imposto e quitação (a quitação abate o recebimento, sem
 * entrar de novo no denominador do ROI). Financiamento compõe o motor
 * compartilhado — sem recalcular SAC/PRICE aqui.
 */

export interface SettledFinancing {
  financed: boolean
  principalCents: bigint
  /** Parcela base paga em cada mês 1..k (zero após o fim do contrato). */
  monthlyOutflow: bigint[]
  /** Saldo devedor após cada mês 1..k. */
  monthlyBalance: bigint[]
  jurosPagos: bigint
  amortizacaoPaga: bigint
  parcelasPagas: number
  saldoNaVenda: bigint
  warnings: string[]
}

export function settleFinancing(input: ResaleInputDto): SettledFinancing {
  const k = input.venda.mes
  if (!input.financiamento.input) {
    return {
      financed: false, principalCents: 0n, monthlyOutflow: Array(k).fill(0n),
      monthlyBalance: Array(k).fill(0n),
      jurosPagos: 0n, amortizacaoPaga: 0n, parcelasPagas: 0, saldoNaVenda: 0n, warnings: [],
    }
  }
  const result = calculateFinancing(input.financiamento.input)
  const rows = result.installments
  const term = rows.length
  const paid = Math.min(k, term)
  let jurosPagos = 0n
  let amortizacaoPaga = 0n
  const monthlyOutflow: bigint[] = []
  const monthlyBalance: bigint[] = []
  for (let t = 1; t <= k; t++) {
    if (t <= term) {
      jurosPagos += BigInt(rows[t - 1].interestCents)
      amortizacaoPaga += BigInt(rows[t - 1].principalCents)
      monthlyOutflow.push(BigInt(rows[t - 1].basePaymentCents))
      monthlyBalance.push(BigInt(rows[t - 1].remainingBalanceCents))
    } else {
      monthlyOutflow.push(0n)
      monthlyBalance.push(0n)
    }
  }
  return {
    financed: true,
    principalCents: BigInt(result.principalCents),
    monthlyOutflow,
    monthlyBalance,
    jurosPagos,
    amortizacaoPaga,
    parcelasPagas: paid,
    saldoNaVenda: k <= term ? BigInt(rows[k - 1].remainingBalanceCents) : 0n,
    warnings: result.warnings,
  }
}

export interface SettledCashFlow {
  rows: CashFlowRow[]
  saidasAcumuladas: bigint
  receitaLiquida: bigint
  despesasPercentuais: bigint
}

function parsePercent(value: string): { num: bigint; den: bigint } {
  const match = /^(\d+)(?:\.(\d{1,12}))?$/.exec(value.trim())
  if (!match) throw new Error(`percentual inválido: ${value}`)
  return { num: BigInt(match[1] + (match[2] ?? '')), den: 10n ** BigInt((match[2] ?? '').length) }
}

export function divHalfUp(num: bigint, den: bigint): bigint {
  const q = num / den
  const r = num % den
  const abs = r < 0n ? -r : r
  const d = den < 0n ? -den : den
  if (abs * 2n >= d) return q + (num < 0n !== den < 0n ? -1n : 1n)
  return q
}

export function buildCashFlow(
  input: ResaleInputDto,
  settled: SettledFinancing,
  despesasAq: bigint,
  receitaLiquida: bigint,
): SettledCashFlow {
  const k = input.venda.mes
  const c = input.compra
  const reforma = BigInt(c.reformaCents)
  const desoc = BigInt(c.desocupacaoCents)
  const manut = BigInt(c.manutencaoMensalCents)
  const encargos = BigInt(c.encargosMensaisCents)
  const entradaOuPreco = c.entradaCents !== null ? BigInt(c.entradaCents) : BigInt(c.precoCents)

  const aqAt = (month: number) => c.aquisicao.itens.reduce((sum, item) =>
    sum + ((item.period ?? 0) === month && !['reforma', 'desocupacao'].includes(item.id)
      && ['confirmed', 'estimated'].includes(item.status) ? BigInt(item.amountCents!) : 0n), 0n)
  const saidas0 = entradaOuPreco + aqAt(0)
    + (c.reformaMes === 0 ? reforma : 0n)
    + (c.desocupacaoMes === 0 ? desoc : 0n)

  const rows: CashFlowRow[] = []
  let acumulado = -saidas0
  let saidasAcumuladas = saidas0
  rows.push({
    month: 0, saidasCents: saidas0.toString(), entradasCents: '0',
    saldoDevedorCents: settled.principalCents.toString(), acumuladoCents: acumulado.toString(),
  })
  for (let t = 1; t <= k; t++) {
    const out = settled.monthlyOutflow[t - 1] + manut + encargos + aqAt(t)
      + (c.reformaMes === t ? reforma : 0n)
      + (c.desocupacaoMes === t ? desoc : 0n)
    const entradas = t === k ? receitaLiquida - settled.saldoNaVenda : 0n
    acumulado += entradas - out
    saidasAcumuladas += out
    rows.push({
      month: t, saidasCents: out.toString(), entradasCents: entradas.toString(),
      saldoDevedorCents: (t === k ? 0n : settled.monthlyBalance[t - 1]).toString(),
      acumuladoCents: acumulado.toString(),
    })
  }
  const pct = parsePercent(input.venda.despesasPercentual)
  const despesasPercentuais = divHalfUp(BigInt(input.venda.precoCents) * pct.num, pct.den)
  return { rows, saidasAcumuladas, receitaLiquida, despesasPercentuais }
}
