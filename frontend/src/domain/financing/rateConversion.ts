import type { RateInput } from './types'

/**
 * Etapa 1 · PR 9. Conversão de taxas em aritmética inteira exata (BigInt).
 *
 * Estratégia numérica registrada (evidência em `docs/FINANCEIRO.md`):
 * - Frações decimais de entrada (até 12 casas) viram racionais exatos.
 * - Taxa nominal anual com capitalização mensal: divisão exata por 12.
 * - Taxa efetiva anual → mensal: `i_m = (1+i_a)^(1/12) − 1` via raiz 12ª
 *   inteira de Newton com 36 dígitos fracionários (arredondamento half-up).
 *   Erro < 10⁻³⁶; a taxa convertida nunca é arredondada ao % exibido na UI.
 * - Juros de cada parcela: `half-up(saldo × num / den)` em inteiros — exato.
 * - Custo de bundle: zero dependências (BigInt nativo).
 */

export interface RateFraction {
  num: bigint
  den: bigint
}

export interface ScaledDecimal {
  num: bigint
  scale: number
}

/** '0.075' → { num: 75n, scale: 3 }. Exige formato validado (até 36 casas). */
export function parseDecimalToScaled(value: string): ScaledDecimal {
  const match = /^(\d+)(?:\.(\d{1,36}))?$/.exec(value.trim())
  if (!match) throw new Error(`fração decimal inválida: ${value}`)
  const [, int, frac = ''] = match
  return { num: BigInt(int + frac), scale: frac.length }
}

function bitLength(n: bigint): number {
  let bits = 0
  let x = n < 0n ? -n : n
  while (x > 0n) { x >>= 1n; bits++ }
  return bits
}

/** Raiz k-ésima inteira (piso) por Newton. Entrada não negativa, k ≥ 2. */
export function integerNthRoot(n: bigint, k: number): bigint {
  if (n < 0n) throw new Error('raiz de número negativo')
  if (n === 0n) return 0n
  if (k < 2) throw new Error('ordem da raiz deve ser ≥ 2')
  const bigK = BigInt(k)
  let x = 1n << BigInt(Math.ceil(bitLength(n) / k))
  for (let i = 0; i < 10000; i++) {
    const t = ((bigK - 1n) * x + n / x ** (bigK - 1n)) / bigK
    if (t >= x) return x
    x = t
  }
  throw new Error('raiz inteira não convergiu')
}

const ROOT_DIGITS = 36
const ROOT_SCALE = 10n ** BigInt(ROOT_DIGITS)

/** (1 + i_a)^(1/12) − 1 como fração exata com 36 dígitos (half-up). */
export function effectiveAnnualToMonthly(annual: ScaledDecimal): RateFraction {
  // X = 1 + i_a exato em escala 10^12 (entrada tem ≤ 12 casas).
  const xScaled12 = 10n ** 12n + annual.num * 10n ** BigInt(12 - annual.scale)
  // Z = X^(1/12) · 10^36 = piso/raiz((X·10^12 · 10^408))…: N = xScaled12 · 10^420.
  const N = xScaled12 * 10n ** 420n
  let r = integerNthRoot(N, 12)
  const lower = N - r ** 12n
  const upper = (r + 1n) ** 12n - N
  if (upper <= lower) r += 1n // half-up
  return { num: r - ROOT_SCALE, den: ROOT_SCALE }
}

export function rateToFraction(rate: RateInput): RateFraction {
  switch (rate.kind) {
    case 'effective-monthly': {
      const d = parseDecimalToScaled(rate.value)
      return { num: d.num, den: 10n ** BigInt(d.scale) }
    }
    case 'nominal-annual': {
      const d = parseDecimalToScaled(rate.value)
      return { num: d.num, den: 10n ** BigInt(d.scale) * BigInt(rate.compoundsPerYear) }
    }
    case 'effective-annual': {
      return effectiveAnnualToMonthly(parseDecimalToScaled(rate.value))
    }
  }
}

/** Divisão com arredondamento half-up. Não negativos; den > 0. */
export function divHalfUp(num: bigint, den: bigint): bigint {
  if (den <= 0n) throw new Error('divisor deve ser positivo')
  if (num < 0n) throw new Error('dividendo deve ser não negativo')
  const q = num / den
  return num % den * 2n >= den ? q + 1n : q
}

/** Renderização informativa da fração (36 dígitos; '…' se não terminar). */
export function fractionToDecimalString(num: bigint, den: bigint): string {
  if (den <= 0n || num < 0n) throw new Error('fração inválida')
  const int = num / den
  let rem = num % den
  if (rem === 0n) return int.toString()
  let digits = ''
  for (let i = 0; i < ROOT_DIGITS && rem !== 0n; i++) {
    rem *= 10n
    digits += (rem / den).toString()
    rem %= den
  }
  const trimmed = digits.replace(/0+$/, '')
  return `${int}.${trimmed}${rem === 0n ? '' : '…'}`
}
