/**
 * Etapa 3 · PR 15. Gera `src/generated/editorial-catalog.json` — fonte única
 * validada para frontend, prerender e sitemap. Executado no `prebuild`.
 */
import { mkdirSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'
import { buildCatalog } from './editorial/catalog.mjs'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = resolve(SCRIPT_DIR, '..')

const catalog = buildCatalog(FRONTEND_DIR)
const outDir = resolve(FRONTEND_DIR, 'src/generated')
mkdirSync(outDir, { recursive: true })
writeFileSync(resolve(outDir, 'editorial-catalog.json'), JSON.stringify(catalog))
for (const w of catalog.warnings) console.log(`  ⚠️ ${w}`)
console.log(`✅ editorial: ${catalog.total} artigos (${catalog.markdown} em Markdown) validados`)
