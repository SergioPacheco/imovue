import type { SettledCashFlow, SettledFinancing } from './cashFlow'
import { tirMensal } from './irr'
import type { CashFlowRow, ResaleInputDto, ResaleMetricsDto } from './types'

/**
 * Etapa 2 · PR 13. Métricas de revenda (seção 7 da proposta).
 *
 * Despesas de venda e quitação reduzem o recebimento final; não entram de novo
 * no denominador do ROI (métrica sobre desembolsos anteriores à saída, não
 * sobre capital máximo nem retorno anualizado). Reconciliação obrigatória:
 * lucro econômico === resultado de caixa, em centavos.
 */

export class InvestmentInvariantError extends Error {
  readonly code = 'RECONCILIACAO_DIVERGENTE'
  constructor() {
    super('Invariante violada: lucro econômico diverge do resultado de caixa.')
  }
}

/** Basis points com half-up na magnitude (53.33% = 5333). */
export function toBasisPoints(value: bigint, base: bigint): string | null {
  if (base <= 0n) return null
  const scaled = value * 10000n
  const q = scaled / base
  const r = scaled % base
  const abs = r < 0n ? -r : r
  if (abs * 2n >= base) return (q + (scaled < 0n ? -1n : 1n)).toString()
  return q.toString()
}

export interface MetricInputs {
  input: ResaleInputDto
  settled: SettledFinancing
  cash: SettledCashFlow
  despesasAq: bigint
}

export function computeMetrics(args: MetricInputs): ResaleMetricsDto {
  const { input, settled, cash, despesasAq } = args
  const c = input.compra
  const v = input.venda
  const k = v.mes

  const precoCompra = BigInt(c.precoCents)
  const precoVenda = BigInt(v.precoCents)
  const reforma = BigInt(c.reformaCents)
  const desoc = BigInt(c.desocupacaoCents)
  const manut = BigInt(c.manutencaoMensalCents) * BigInt(k)
  const encargos = BigInt(c.encargosMensaisCents) * BigInt(k)
  const despFixas = BigInt(v.despesasFixasCents)
  const imposto = v.impostoCents !== null ? BigInt(v.impostoCents) : 0n

  const receitaLiquida = cash.receitaLiquida
  const custoEconomico = precoCompra + despesasAq + reforma + desoc + manut + settled.jurosPagos + encargos
  const lucroLiquido = receitaLiquida - custoEconomico

  const entradaOuPreco = c.entradaCents !== null ? BigInt(c.entradaCents) : precoCompra
  const saidasCapital = entradaOuPreco + despesasAq + reforma + desoc + manut
    + settled.monthlyOutflow.reduce((a, b) => a + b, 0n) + encargos
  const recebimentoFinal = receitaLiquida - settled.saldoNaVenda
  const resultadoCaixa = recebimentoFinal - saidasCapital

  if (lucroLiquido !== resultadoCaixa || BigInt(cash.rows[cash.rows.length - 1].acumuladoCents) !== resultadoCaixa
    || cash.rows.reduce((sum, row) => sum + BigInt(row.entradasCents) - BigInt(row.saidasCents), 0n) !== resultadoCaixa) throw new InvestmentInvariantError()

  const desembolsoInicial = BigInt(cash.rows[0].saidasCents)
  let minimo = 0n
  let anterior = 0n
  for (const row of cash.rows) {
    const antesDaReceita = anterior - BigInt(row.saidasCents)
    if (antesDaReceita < minimo) minimo = antesDaReceita
    const acc = BigInt((row as CashFlowRow).acumuladoCents)
    if (acc < minimo) minimo = acc
    anterior = acc
  }
  const aporteFechamento = recebimentoFinal < 0n ? -recebimentoFinal : 0n
  const tir = tirMensal(cash.rows.map(r => BigInt(r.entradasCents) - BigInt(r.saidasCents)))

  // Ponto de equilíbrio: P(1−p) = Saídas + Dfix + I + S (teto; hipótese tributária declarada).
  let pontoEquilibrio: bigint | null = null
  let pontoNota = ''
  if (v.impostoCents === null) {
    pontoNota = 'Ponto de equilíbrio indisponível sem hipótese de imposto informada.'
  } else {
    const pct = /^(\d+)(?:\.(\d{1,12}))?$/.exec(v.despesasPercentual.trim())!
    const pNum = BigInt(pct[1] + (pct[2] ?? ''))
    const pDen = 10n ** BigInt((pct[2] ?? '').length)
    if (pNum >= pDen) {
      pontoNota = 'Sem solução finita: despesas percentuais consomem todo o preço de venda.'
    } else {
      const num = (saidasCapital + despFixas + imposto + settled.saldoNaVenda) * pDen
      const den = pDen - pNum
      // Teto: garante resultado ≥ 0 no preço de equilíbrio.
      pontoEquilibrio = num / den + (num % den === 0n ? 0n : 1n)
      pontoNota = 'Equilíbrio calculado com o imposto informado como hipótese fixa; depende dessa hipótese tributária.'
    }
  }

  return {
    receitaLiquidaCents: receitaLiquida.toString(),
    custoEconomicoCents: custoEconomico.toString(),
    lucroLiquidoCents: lucroLiquido.toString(),
    saidasCapitalCents: saidasCapital.toString(),
    recebimentoFinalCents: recebimentoFinal.toString(),
    resultadoCaixaCents: resultadoCaixa.toString(),
    reconciliado: true,
    desembolsoInicialCents: desembolsoInicial.toString(),
    necessidadeMaximaCents: (-minimo).toString(),
    aporteFechamentoCents: aporteFechamento.toString(),
    roiBp: toBasisPoints(resultadoCaixa, saidasCapital),
    margemBp: precoVenda > 0n ? toBasisPoints(resultadoCaixa, precoVenda) : null,
    tirMensal: tir?.mensal ?? null,
    tirAnualizada: tir?.anualizada ?? null,
    pontoEquilibrioCents: pontoEquilibrio !== null ? pontoEquilibrio.toString() : null,
    pontoEquilibrioNota: pontoNota,
  }
}
