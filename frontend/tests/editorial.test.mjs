import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseFrontmatter, splitFrontmatter } from '../scripts/editorial/frontmatter.mjs'
import { renderMarkdown } from '../scripts/editorial/markdown.mjs'
import { buildCatalog, validateCatalog } from '../scripts/editorial/catalog.mjs'

const front = (body = 'Texto.') => `---
slug: teste-artigo
title: Título
description: Descrição
category: Análise
author: Equipe Imovue
datePublished: 2026-01-01
dateModified: 2026-10-12
${body}---
`;

test('frontmatter válido com listas e faq', () => {
  const { front: f, body } = splitFrontmatter(front(`tags: [a, b]
sourceUrls:
  - https://example.com/x
relatedTools: [/mapa]
related: [outro]
faq:
  - question: P?
    answer: R.
`) + '\nCorpo.\n', 't.md')
  const meta = parseFrontmatter(f, 't.md')
  assert.equal(meta.slug, 'teste-artigo')
  assert.deepEqual(meta.tags, ['a', 'b'])
  assert.deepEqual(meta.sourceUrls, ['https://example.com/x'])
  assert.deepEqual(meta.relatedTools, ['/mapa'])
  assert.deepEqual(meta.faq, [{ question: 'P?', answer: 'R.' }])
  assert.equal(body.trim(), 'Corpo.')
})

test('frontmatter rejeita contrato quebrado', () => {
  assert.throws(() => splitFrontmatter('sem frontmatter', 't.md'), /frontmatter/)
  assert.throws(() => parseFrontmatter('slug: x', 't.md'), /obrigatório/)
  assert.throws(() => parseFrontmatter('slug: x\ntitle: T\ndescription: D\ncategory: C\nauthor: A\ndatePublished: 2026-01-01\ndateModified: 2026-01-01\nchave-zoo: 1', 't.md'), /desconhecida/)
  assert.throws(() => parseFrontmatter('slug: x\ntitle: T\ndescription: D\ncategory: C\nauthor: A\ndatePublished: 2026-01-01\ndateModified: 2026-01-01\nfaq:\n  - question: P?', 't.md'), /answer/)
})

test('markdown renderiza o subconjunto e escapa HTML', () => {
  const { html, directives } = renderMarkdown([
    '# Título', '', 'Parágrafo com **negrito**, *itálico*, `código` e [link](/x).',
    '', '- item 1', '- item 2', '', '1. primeiro', '2. segundo', '',
    '| A | B |', '|---|---|', '| 1 | 2 |', '',
    '> citação', '', ':::tip Nota', 'conteúdo', ':::', '',
    ':::region uf="SC" block="panorama":::', '', '<script>alert(1)</script>',
  ].join('\n'), 't.md')
  assert.match(html, /<h1>Título<\/h1>/)
  assert.match(html, /<strong>negrito<\/strong>.*<em>itálico<\/em>.*<code>código<\/code>.*<a href="\/x">link<\/a>/)
  assert.match(html, /<ul>.*<li>item 1<\/li>/)
  assert.match(html, /<ol>.*<li>primeiro<\/li>/)
  assert.match(html, /<table>.*<th>A<\/th>.*<td>1<\/td>/)
  assert.match(html, /<blockquote>/)
  assert.match(html, /md-tip/)
  assert.match(html, /md-region" data-uf="SC" data-block="panorama"/)
  assert.match(html, /&lt;script&gt;/)
  assert.deepEqual(directives, [{ uf: 'SC', block: 'panorama' }])
})

test('markdown rejeita links, blocos e cercas inválidas', () => {
  assert.throws(() => renderMarkdown('[x](javascript:alert(1))', 't.md'), /destino inválido/)
  assert.throws(() => renderMarkdown(':::magia\nx\n:::', 't.md'), /desconhecido/)
  assert.throws(() => renderMarkdown('```\ncódigo', 't.md'), /sem fechamento/)
  assert.throws(() => renderMarkdown(':::region uf="XX" block="zz":::', 't.md'), /diretiva regional inválida/)
})

test('validador barra duplicados, vínculos e fontes', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const src = mkdtempSync(join(tmpdir(), 'ed-src-'))
  mkdirSync(join(src, 'pages/guia/conteudo'), { recursive: true })
  writeFileSync(join(src, 'pages/guia/conteudo/a.vue'), '<template><div></div></template>')
  const ts = [{ slug: 'a', title: 'T', description: 'D', category: 'C', author: 'A', datePublished: '2026-01-01', dateModified: '2026-01-02', related: ['b'], relatedTools: ['/mapa'], sourceUrls: ['https://x.com'] }]
  const md = [{ file: 'b.md', meta: { slug: 'b', title: 'T', description: 'D', category: 'C', author: 'A', datePublished: '2026-01-01', dateModified: '2026-01-02', sourceUrls: ['https://x.com'] }, html: '<p>x</p>', directives: [] }]
  const ok = validateCatalog(ts, md, src)
  assert.deepEqual(ok.errors, [])
  const dup = validateCatalog(ts, [...md, { ...md[0], file: 'b2.md' }], src)
  assert.ok(dup.errors.some(e => /duplicado/.test(e)))
  const badTool = validateCatalog([{ ...ts[0], relatedTools: ['/narnia'] }], md, src)
  assert.ok(badTool.errors.some(e => e.includes('/narnia')))
  assert.ok(badTool.errors.every(e => !/sem conteúdo/.test(e)))
  const noSources = validateCatalog(ts, [{ ...md[0], meta: { ...md[0].meta, sourceUrls: [] } }], src)
  assert.ok(noSources.errors.some(e => /fontes/.test(e)))
  const badUf = validateCatalog(ts, [{ ...md[0], directives: [{ uf: 'XX', block: 'panorama' }] }], src)
  assert.ok(badUf.errors.some(e => /UF inválida/.test(e)))
})

test('overlay ts+md do mesmo slug é migração, não duplicado', () => {
  const ts = [{ slug: 'a', title: 'T', description: 'D', category: 'C', author: 'A', datePublished: '2026-01-01', dateModified: '2026-01-02' }]
  const md = [{ file: 'a.md', meta: { slug: 'a', title: 'T2', description: 'D', category: 'C', author: 'A', datePublished: '2026-01-01', dateModified: '2026-01-02', sourceUrls: ['https://x.com'] }, html: '<p>x</p>', directives: [] }]
  assert.deepEqual(validateCatalog(ts, md, '/inexistente').errors, [])
})

test('catálogo real: 30 artigos, piloto em Markdown, vínculos íntegros', async () => {
  const { fileURLToPath } = await import('node:url')
  const { dirname, resolve } = await import('node:path')
  const frontendDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const catalog = buildCatalog(frontendDir)
  assert.equal(catalog.total, 30)
  assert.equal(catalog.markdown, 2)
  for (const slug of ['como-funciona-financiamento', 'imoveis-caixa-florianopolis']) {
    const entry = catalog.articles.find(a => a.slug === slug)
    assert.equal(entry.content.kind, 'markdown')
    assert.ok(entry.content.html.length > 500)
    assert.ok(entry.sourceUrls.length >= 1)
  }
  const floripa = catalog.articles.find(a => a.slug === 'imoveis-caixa-florianopolis')
  assert.deepEqual(floripa.content.directives, [{ uf: 'SC', block: 'panorama' }, { uf: 'SC', block: 'cities' }])
  const slugs = new Set(catalog.articles.map(a => a.slug))
  for (const a of catalog.articles) {
    for (const rel of a.related) assert.ok(slugs.has(rel), `${a.slug}: relacionado ${rel}`)
    assert.ok(validDate(a.datePublished) && validDate(a.dateModified) && a.dateModified >= a.datePublished)
  }
})

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && !Number.isNaN(Date.parse(value))
}
