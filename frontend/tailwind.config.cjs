/** @type {import('tailwindcss').Config} */
const colors = require('tailwindcss/colors')

// Paletas cujos tons são trocados por variáveis CSS (canais RGB) para inverter no modo escuro.
// Fundos fortes (500+) e textos claros (50–400) coloridos ficam fixos para manter contraste com texto branco.
const NEUTRAL = ['gray', 'slate']
const TINTED = ['brand', 'success', 'blue', 'red', 'amber', 'green', 'yellow', 'emerald', 'orange', 'indigo']
const SHADES = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950']

const brand = { 50: '#eff6ff', 100: '#dbeafe', 200: '#bfdbfe', 300: '#93c5fd', 400: '#4f86c6', 500: '#1e56a0', 600: '#1a4d8f', 700: '#15407a', 800: '#0f3060', 900: '#0a2040', 950: '#061428' }
const success = { ...colors.green, 50: '#f0fdf4', 500: '#16a34a', 600: '#15803d' }
const palettes = { ...Object.fromEntries([...NEUTRAL, ...TINTED.filter(f => f !== 'brand' && f !== 'success')].map(f => [f, colors[f]])), brand, success }

const themed = (family, shades) => Object.fromEntries(
  SHADES.map(s => [s, shades.includes(s) ? `rgb(var(--c-${family}-${s}) / <alpha-value>)` : palettes[family][s]]),
)
const build = tintedShades => Object.fromEntries([
  ...NEUTRAL.map(f => [f, themed(f, SHADES)]),
  ...TINTED.map(f => [f, themed(f, tintedShades)]),
])

module.exports = {
  content: ['./index.html', './src/**/*.{vue,js,ts}'],
  theme: {
    extend: {
      colors: { brand, success },
      backgroundColor: { ...build(['50', '100', '200']), surface: 'rgb(var(--c-surface) / <alpha-value>)' },
      textColor: (() => {
        const t = build(['600', '700', '800', '900', '950'])
        t.brand['500'] = 'rgb(var(--c-brand-600) / <alpha-value>)'
        return t
      })(),
      borderColor: build(['50', '100', '200', '300']),
      divideColor: build(['50', '100', '200', '300']),
      gradientColorStops: build(['50', '100', '200']),
      fontFamily: { sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
    },
  },
  plugins: [require('@tailwindcss/typography')],
  palettes,
  SHADES,
}
