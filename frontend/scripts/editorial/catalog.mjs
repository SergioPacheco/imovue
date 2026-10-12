/**
 * Etapa 3 · PR 15. Catálogo editorial validado — fonte única para frontend,
 * prerender e sitemap.
 *
 * Metadados legados vivem em `src/data/articles.ts`; artigos migrados vivem em
 * `src/content/articles/*.md` (frontmatter + Markdown). Este módulo centraliza
 * a extração, valida tudo e gera `src/generated/editorial-catalog.json`, o
 * único artefato consumido pelas três pontas. Conteúdo revisado exige fontes
 * e vínculos válidos; legado sem fontes gera aviso, não erro.
 */

import { existsSync, readdirSync, readFileSync } from 'fs'
import { join, resolve } from 'path'
import { runInNewContext } from 'vm'
import { parseFrontmatter, splitFrontmatter } from './frontmatter.mjs'
import { renderMarkdown } from './markdown.mjs'

export const PUBLISHED_TOOL_TARGETS = [
  '/ferramentas',
  '/ferramentas/financiamento',
  '/ferramentas/custo-total',
  '/ferramentas/viabilidade',
  '/mapa',
  '/imoveis',
  '/dashboard',
  '/guias',
]

const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO']
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

function validDate(value) {
  const m = DATE_RE.exec(value ?? '')
  if (!m) return false
  const [y, mo, d] = [+m[1], +m[2], +m[3]]
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false
  const dt = new Date(Date.UTC(y, mo - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
}

export function loadTsMetadata(frontendDir) {
  const source = readFileSync(resolve(frontendDir, 'src/data/articles.ts'), 'utf8')
  const match = source.match(/export const articles:\s*Article\[\]\s*=\s*(\[[\s\S]*?\])\s*\n\n\/\/ Ordem/)
  if (!match) throw new Error('Não foi possível ler os metadados de src/data/articles.ts.')
  return runInNewContext(`(${match[1]})`)
}

export function loadMarkdownArticles(contentDir) {
  if (!existsSync(contentDir)) return []
  return readdirSync(contentDir)
    .filter(f => f.endsWith('.md'))
    .sort()
    .map(file => {
      const full = join(contentDir, file)
      const source = readFileSync(full, 'utf8')
      const { front, body } = splitFrontmatter(source, file)
      const meta = parseFrontmatter(front, file)
      const rendered = renderMarkdown(body, file)
      if (!body.trim()) throw new Error(`${file}: corpo vazio`)
      return { file, meta, html: rendered.html, directives: rendered.directives }
    })
}

export function validateCatalog(tsArticles, mdArticles, sourceDir) {
  const errors = []
  const warnings = []
  const seen = new Map()
  const all = [
    ...tsArticles.map(a => ({ ...a, origin: 'ts' })),
    ...mdArticles.map(a => ({ ...a.meta, origin: `md:${a.file}` })),
  ]
  for (const a of all) {
    const where = a.origin.startsWith('md:') ? a.origin.slice(3) : `articles.ts:${a.slug}`
    const kind = a.origin.startsWith('md:') ? 'md' : 'ts'
    if (!SLUG_RE.test(a.slug ?? '')) errors.push(`${where}: slug inválido`)
    // Mesmo slug em .ts e .md é a migração (overlay, Markdown vence); duplicado
    // dentro da mesma origem é erro.
    const prev = seen.get(a.slug)
    if (prev && prev.kind === kind) errors.push(`${where}: slug duplicado (também em ${prev.where})`)
    else if (!prev) seen.set(a.slug, { kind, where })
    if (!a.title || !a.description || !a.category || !a.author) {
      errors.push(`${where}: título/descrição/categoria/autor obrigatórios`)
    }
    if (!validDate(a.datePublished) || !validDate(a.dateModified)) {
      errors.push(`${where}: datas inválidas (AAAA-MM-DD reais)`)
    } else if (a.dateModified < a.datePublished) {
      errors.push(`${where}: dateModified anterior a datePublished`)
    }
    if (a.reviewedAt !== undefined && !validDate(a.reviewedAt)) errors.push(`${where}: reviewedAt inválida`)
    for (const faq of a.faq ?? []) {
      if (!faq.question?.trim() || !faq.answer?.trim()) errors.push(`${where}: FAQ com pergunta/resposta vazia`)
    }
  }
  const slugs = new Set(all.map(a => a.slug))
  const mdSlugs = new Set(mdArticles.map(a => a.meta.slug))
  for (const a of all) {
    const where = a.origin.startsWith('md:') ? a.origin.slice(3) : `articles.ts:${a.slug}`
    for (const rel of a.related ?? []) {
      if (!slugs.has(rel)) errors.push(`${where}: relacionado inexistente: ${rel}`)
      if (rel === a.slug) errors.push(`${where}: relacionado a si mesmo`)
    }
    for (const tool of a.relatedTools ?? []) {
      if (!PUBLISHED_TOOL_TARGETS.includes(tool)) errors.push(`${where}: ferramenta relacionada indisponível: ${tool}`)
    }
    for (const url of a.sourceUrls ?? []) {
      if (!/^https:\/\//.test(url)) errors.push(`${where}: sourceUrl deve ser https: ${url}`)
    }
    if (a.origin === 'ts') {
      // Migrados têm o .vue removido: o Markdown é o conteúdo.
      if (!mdSlugs.has(a.slug) && !existsSync(join(sourceDir, `pages/guia/conteudo/${a.slug}.vue`))) {
        errors.push(`${where}: sem conteúdo (.vue ausente e sem Markdown)`)
      }
      // Migrados herdam as fontes do Markdown (fusão no build).
      if (!mdSlugs.has(a.slug) && !(a.sourceUrls ?? []).length) warnings.push(`${where}: sem fontes específicas (legado)`)
    } else {
      if (!(a.sourceUrls ?? []).length) errors.push(`${where}: artigo revisado exige fontes (sourceUrls)`)
    }
  }
  // Diretivas regionais apontam para UFs reais.
  for (const a of mdArticles) {
    for (const d of a.directives) {
      if (!UFS.includes(d.uf)) errors.push(`${a.file}: UF inválida na diretiva regional: ${d.uf}`)
    }
  }
  return { errors, warnings }
}

export function buildCatalog(frontendDir) {
  const sourceDir = resolve(frontendDir, 'src')
  const tsArticles = loadTsMetadata(frontendDir)
  const mdArticles = loadMarkdownArticles(resolve(sourceDir, 'content/articles'))
  const mdBySlug = new Map(mdArticles.map(a => [a.meta.slug, a]))
  const { errors, warnings } = validateCatalog(tsArticles, mdArticles, sourceDir)
  if (errors.length) {
    throw new Error(`Catálogo editorial inválido:\n  • ${errors.join('\n  • ')}`)
  }
  const tsSlugs = new Set(tsArticles.map(a => a.slug))
  const articles = tsArticles.map(a => {
    const md = mdBySlug.get(a.slug)
    if (md) {
      return {
        ...a, ...md.meta,
        tags: md.meta.tags ?? a.tags ?? [],
        sourceUrls: md.meta.sourceUrls ?? a.sourceUrls ?? [],
        relatedTools: md.meta.relatedTools ?? a.relatedTools ?? [],
        related: md.meta.related ?? a.related ?? [],
        faq: md.meta.faq ?? a.faq ?? [],
        content: { kind: 'markdown', html: md.html, directives: md.directives },
      }
    }
    return {
      slug: a.slug, title: a.title, description: a.description, category: a.category,
      tags: a.tags ?? [], author: a.author,
      datePublished: a.datePublished, dateModified: a.dateModified,
      reviewedAt: a.reviewedAt, reviewer: a.reviewer,
      sourceUrls: a.sourceUrls ?? [], relatedTools: a.relatedTools ?? [],
      related: a.related ?? [], faq: a.faq ?? [],
      content: { kind: 'vue' },
    }
  })
  // Artigos novos nascem direto em Markdown (sem entrada legada).
  for (const md of mdArticles) {
    if (tsSlugs.has(md.meta.slug)) continue
    articles.push({
      ...md.meta,
      tags: md.meta.tags ?? [],
      sourceUrls: md.meta.sourceUrls ?? [],
      relatedTools: md.meta.relatedTools ?? [],
      related: md.meta.related ?? [],
      faq: md.meta.faq ?? [],
      content: { kind: 'markdown', html: md.html, directives: md.directives },
    })
  }
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    total: articles.length,
    markdown: mdArticles.length,
    warnings,
    articles,
  }
}
