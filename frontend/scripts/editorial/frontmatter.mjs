/**
 * Etapa 3 · PR 15. Parser do frontmatter dos artigos Markdown.
 *
 * Subconjunto estrito e determinístico (não é YAML completo):
 * - `chave: valor` escalar (aspas simples/duplas opcionais);
 * - listas em bloco com `- item` ou inline `[a, b]`;
 * - `faq:` como lista de `{ question, answer }` com indentação de 2 espaços.
 * Chaves desconhecidas geram erro (contrato explícito); tudo é validado em
 * `catalog.mjs`. Sem HTML arbitrário no corpo (o renderer escapa tudo).
 */

export const FRONTMATTER_KEYS = [
  'slug', 'title', 'description', 'category', 'tags', 'author',
  'datePublished', 'dateModified', 'reviewedAt', 'reviewer',
  'sourceUrls', 'relatedTools', 'related', 'faq',
]

const REQUIRED = ['slug', 'title', 'description', 'category', 'author', 'datePublished', 'dateModified']

function unquote(value) {
  const v = value.trim()
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1)
  }
  return v
}

function parseInlineList(value) {
  const v = value.trim()
  if (!v.startsWith('[') || !v.endsWith(']')) return null
  const inner = v.slice(1, -1).trim()
  if (!inner) return []
  return inner.split(',').map(s => unquote(s.trim())).filter(s => s !== '')
}

export function splitFrontmatter(source, file) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source)
  if (!match) throw new Error(`${file}: frontmatter ausente ou sem fechamento (---)`)
  return { front: match[1], body: match[2] }
}

export function parseFrontmatter(front, file) {
  const data = {}
  const lines = front.split(/\r?\n/)
  let i = 0
  const fail = (msg) => { throw new Error(`${file}: frontmatter: ${msg}`) }
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim() || line.trim().startsWith('#')) { i++; continue }
    const kv = /^([A-Za-z][A-Za-z-]*):\s*(.*)$/.exec(line)
    if (!kv) fail(`linha inválida: ${JSON.stringify(line)}`)
    const [, key, rest] = kv
    if (!FRONTMATTER_KEYS.includes(key)) fail(`chave desconhecida: ${key}`)
    if (key in data) fail(`chave duplicada: ${key}`)
    if (key === 'faq') {
      const faq = []
      i++
      while (i < lines.length) {
        const q = /^  - question:\s*(.+)$/.exec(lines[i])
        if (!q) break
        const a = /^    answer:\s*(.+)$/.exec(lines[i + 1] ?? '')
        if (!a) fail('faq: toda question exige answer indentada')
        faq.push({ question: unquote(q[1]), answer: unquote(a[1]) })
        i += 2
      }
      data.faq = faq
      continue
    }
    if (rest.trim().startsWith('[')) {
      const list = parseInlineList(rest)
      if (list === null) fail(`lista inline inválida em ${key}`)
      data[key] = list
      i++
      continue
    }
    if (rest.trim() === '') {
      // Lista em bloco.
      const list = []
      i++
      while (i < lines.length && /^  - /.test(lines[i])) {
        list.push(unquote(lines[i].replace(/^  - /, '')))
        i++
      }
      data[key] = list
      continue
    }
    data[key] = unquote(rest)
    i++
  }
  for (const key of REQUIRED) {
    if (data[key] === undefined || data[key] === '') fail(`campo obrigatório ausente: ${key}`)
  }
  for (const key of ['tags', 'sourceUrls', 'relatedTools', 'related']) {
    if (data[key] !== undefined && !Array.isArray(data[key])) fail(`${key} deve ser lista`)
  }
  if (data.faq !== undefined && !Array.isArray(data.faq)) fail('faq deve ser lista')
  return data
}
