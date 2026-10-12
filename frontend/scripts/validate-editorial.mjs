/**
 * Etapa 3 · PR 15. Valida as fontes editoriais e o frescor do catálogo gerado.
 * Uso no CI (`npm run editorial:check`): falha em erro estrutural ou em
 * catálogo gerado desatualizado (rode `npm run editorial:build` e commite).
 */
import { execSync } from 'child_process'
import { readFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'
import { buildCatalog } from './editorial/catalog.mjs'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = resolve(SCRIPT_DIR, '..')

const catalog = buildCatalog(FRONTEND_DIR) // lança em erro estrutural
const committed = JSON.parse(readFileSync(resolve(FRONTEND_DIR, 'src/generated/editorial-catalog.json'), 'utf8'))

const strip = (c) => ({ ...c, generatedAt: null, warnings: [] })
if (JSON.stringify(strip(catalog)) !== JSON.stringify(strip(committed))) {
  console.error('❌ editorial-catalog.json desatualizado: rode `npm run editorial:build` e commite o resultado.')
  process.exit(1)
}
const gitStatus = execSync('git status --porcelain -- frontend/src/content frontend/src/data/articles.ts', { cwd: resolve(FRONTEND_DIR, '..') }).toString().trim()
if (gitStatus) {
  console.error(`❌ fontes editoriais com mudanças não commitadas:\n${gitStatus}`)
  process.exit(1)
}
console.log(`✅ editorial: fontes válidas, catálogo gerado em dia (${catalog.total} artigos)`)
