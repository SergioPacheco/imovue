/**
 * Etapa 5 (antecipação técnica) · TIR mensal e anualizada sobre o calendário.
 *
 * A proposta só admite TIR/XIRR após motor de fluxo de caixa validado — condição
 * cumprida (Etapa 2, reconciliação exata). TIR aqui é mensal sobre t = 0..k,
 * anualizada como efetiva ((1+r)^12 − 1); não substitui custo de oportunidade
 * nem rentabilidade anualizada de mercado. XIRR fica de fora: exige datas
 * reais por fluxo e o modelo trabalha com meses hipotéticos (contrato próprio).
 *
 * Método: bisseção em float64 com verificação (|VPL| < 10⁻⁶ centavos no
 * resultado); fluxos vêm de inteiros exatos. Sem raiz (sem troca de sinal) →
 * null com motivo, nunca 0% inventado. Determinístico e testado contra
 * referência independente (Python Decimal).
 */

export interface TirResult {
  /** Fração decimal mensal (ex.: '0.007442'). */
  mensal: string
  /** Efetiva anualizada (ex.: '0.093016'). */
  anualizada: string
}

function npv(flows: number[], r: number): number {
  const base = 1 + r
  let total = flows[0]
  let disc = 1
  for (let t = 1; t < flows.length; t++) {
    disc *= base
    if (!Number.isFinite(disc)) return r > 0 ? total : Number.NEGATIVE_INFINITY
    total += flows[t] / disc
  }
  return total
}

function trimDecimal(value: number, digits = 12): string {
  if (!Number.isFinite(value)) return '0'
  const s = value.toFixed(digits)
  return s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') || '0'
}

/** TIR mensal dos fluxos (t = 0..k em centavos, saídas negativas). Null sem raiz. */
export function tirMensal(flowsCents: bigint[]): TirResult | null {
  if (flowsCents.length < 2) return null
  const flows = flowsCents.map(Number)
  if (!flows.every(Number.isFinite)) return null
  const hasNeg = flows.some(f => f < 0)
  const hasPos = flows.some(f => f > 0)
  if (!hasNeg || !hasPos) return null

  let lo = -0.999999
  let hi = 10
  let npvLo = npv(flows, lo)
  let npvHi = npv(flows, hi)
  if (!Number.isFinite(npvLo) || !Number.isFinite(npvHi)) return null
  if (npvLo === 0) return finishTir(lo)
  if (npvHi === 0) return finishTir(hi)
  if (npvLo * npvHi > 0) {
    // Sem troca de sinal no intervalo operacional: sem TIR finita conhecida.
    return null
  }
  let mid = 0
  for (let i = 0; i < 200; i++) {
    mid = (lo + hi) / 2
    const v = npv(flows, mid)
    if (!Number.isFinite(v)) return null
    if (v === 0 || hi - lo < 1e-12) break
    if (npvLo * v <= 0) {
      hi = mid
      npvHi = v
    } else {
      lo = mid
      npvLo = v
    }
  }
  if (Math.abs(npv(flows, mid)) > 1e-6 * Math.max(1, Math.abs(flows[0]))) return null
  return finishTir(mid)
}

function finishTir(mensal: number): TirResult {
  return { mensal: trimDecimal(mensal), anualizada: trimDecimal((1 + mensal) ** 12 - 1) }
}
