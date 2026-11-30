export function formatCurrency(v: number | null): string {
  return v ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '-'
}

/** Formata centavos (string inteira, exata) em BRL sem ponto flutuante. */
export function formatCents(cents: string | null | undefined): string {
  if (cents == null || !/^-?\d+$/.test(cents)) return '-'
  const absolute = cents.replace(/^-/, '').replace(/^0+(?=\d)/, '')
  const sign = cents.startsWith('-') && absolute !== '0' ? '-' : ''
  const padded = absolute.padStart(3, '0')
  const reais = padded.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const cent = padded.slice(-2)
  return `${sign}R$ ${reais},${cent}`
}

/** Fração decimal ('0.075') → percentual para exibição ('7,5%'). */
export function fractionToPercentDisplay(fraction: string, digits = 4): string {
  const num = Number(fraction)
  if (!Number.isFinite(num)) return '-'
  return `${(num * 100).toLocaleString('pt-BR', { maximumFractionDigits: digits })}%`
}

/** Basis points ('5333') → percentual ('53,33%'); null = métrica indisponível. */
export function formatBp(bp: string | null): string {
  if (bp === null || !/^-?\d+$/.test(bp)) return '—'
  const neg = bp.startsWith('-')
  const abs = (neg ? bp.slice(1) : bp).replace(/^0+(?=\d)/, '')
  const padded = abs.padStart(3, '0')
  const int = padded.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${neg ? '−' : ''}${int},${padded.slice(-2)}%`
}
export function centsToBRLString(cents: string): string {
  if (!/^\d+$/.test(cents)) return ''
  const padded = cents.padStart(3, '0')
  const raw = `${padded.slice(0, -2)}.${padded.slice(-2)}`
  return raw.replace(/^0+(?=\d)/, '').replace(/\.00$/, '')
}

/** Fração decimal ('0.03') → percentual exato para formulário ('3'). */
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
