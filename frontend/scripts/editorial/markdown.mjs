/**
 * Etapa 3 · PR 15. Renderizador Markdown estrito para artigos.
 *
 * Subconjunto suportado: títulos (#–###), parágrafos, listas ul/ol, negrito,
 * itálico, código inline, links, tabelas (|), citação (>), `---`, código
 * cercado, `:::tip Título … :::` e diretiva de bloco regional
 * (`:::region uf="SC" block="panorama|cities":::` em linha própria).
 * Todo texto é escapado — sem HTML arbitrário no corpo.
 */

export const REGION_BLOCKS = ['panorama', 'cities']

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function inline(text) {
  const parts = []
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g
  let last = 0
  let m
  const push = (s) => { if (s) parts.push(escapeHtml(s)) }
  while ((m = re.exec(text)) !== null) {
    push(text.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith('`')) parts.push(`<code>${escapeHtml(tok.slice(1, -1))}</code>`)
    else if (tok.startsWith('**')) parts.push(`<strong>${escapeHtml(tok.slice(2, -2))}</strong>`)
    else if (tok.startsWith('*')) parts.push(`<em>${escapeHtml(tok.slice(1, -1))}</em>`)
    else {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok)
      const href = link[2].trim()
      if (!/^(https?:\/\/|\/|#|mailto:)/.test(href)) {
        throw new Error(`link com destino inválido: ${tok}`)
      }
      parts.push(`<a href="${escapeHtml(href)}">${escapeHtml(link[1])}</a>`)
    }
    last = m.index + tok.length
  }
  push(text.slice(last))
  return parts.join('')
}

function isTableRow(line) {
  return /^\s*\|.*\|\s*$/.test(line)
}

function renderTable(header, dataLines) {
  const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())
  const head = cells(header)
  const rows = dataLines.map(cells)
  return `<table><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead>`
    + `<tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
}

function renderRegion(directive, file, lineNo) {
  const m = /^:::\s*region\s+uf="([A-Z]{2})"\s+block="(panorama|cities)"\s*:::\s*$/.exec(directive.trim())
  if (!m) throw new Error(`${file}:${lineNo}: diretiva regional inválida: ${JSON.stringify(directive)} (use :::region uf="UF" block="panorama|cities":::)`)
  return { html: `<div class="md-region" data-uf="${m[1]}" data-block="${m[2]}"></div>`, directives: [{ uf: m[1], block: m[2] }] }
}

export function renderMarkdown(body, file = '<memória>') {
  const lines = body.split(/\r?\n/)
  const out = []
  const directives = []
  let i = 0
  let paragraph = []
  let list = null // { tag: 'ul'|'ol', items: [] }

  const flushParagraph = () => {
    if (paragraph.length) {
      out.push(`<p>${inline(paragraph.join(' '))}</p>`)
      paragraph = []
    }
  }
  const flushList = () => {
    if (list) {
      out.push(`<${list.tag}>${list.items.map(item => `<li>${inline(item)}</li>`).join('')}</${list.tag}>`)
      list = null
    }
  }

  while (i < lines.length) {
    const line = lines[i]
    const lineNo = i + 1
    if (!line.trim()) {
      flushParagraph()
      flushList()
      i++
      continue
    }
    const fence = /^```(\w*)\s*$/.exec(line)
    if (fence) {
      flushParagraph()
      flushList()
      const code = []
      i++
      while (i < lines.length && !/^```\s*$/.test(lines[i])) { code.push(lines[i]); i++ }
      if (i >= lines.length) throw new Error(`${file}:${lineNo}: bloco de código sem fechamento`)
      i++
      out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`)
      continue
    }
    const tip = /^:::\s*tip\s*(.*)$/.exec(line)
    if (tip) {
      flushParagraph()
      flushList()
      const inner = []
      i++
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) { inner.push(lines[i]); i++ }
      if (i >= lines.length) throw new Error(`${file}:${lineNo}: bloco :::tip sem fechamento`)
      i++
      const rendered = renderMarkdown(inner.join('\n'), file)
      directives.push(...rendered.directives)
      out.push(`<div class="md-tip"><p class="md-tip-title">${escapeHtml(tip[1].trim() || 'Dica')}</p>${rendered.html}</div>`)
      continue
    }
    if (/^:::\s*region\s/.test(line)) {
      flushParagraph()
      flushList()
      const r = renderRegion(line, file, lineNo)
      out.push(r.html)
      directives.push(...r.directives)
      i++
      continue
    }
    if (/^:::/.test(line)) throw new Error(`${file}:${lineNo}: bloco ::: desconhecido`)
    const heading = /^(#{1,3})\s+(.+)$/.exec(line)
    if (heading) {
      flushParagraph()
      flushList()
      out.push(`<h${heading[1].length}>${inline(heading[2].trim())}</h${heading[1].length}>`)
      i++
      continue
    }
    if (/^---\s*$/.test(line)) {
      flushParagraph()
      flushList()
      out.push('<hr>')
      i++
      continue
    }
    if (/^>\s?/.test(line)) {
      flushParagraph()
      flushList()
      out.push(`<blockquote><p>${inline(line.replace(/^>\s?/, ''))}</p></blockquote>`)
      i++
      continue
    }
    if (isTableRow(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      flushParagraph()
      flushList()
      const header = line
      const data = []
      i += 2
      while (i < lines.length && isTableRow(lines[i])) { data.push(lines[i]); i++ }
      out.push(renderTable(header, data))
      continue
    }
    const ul = /^(?:-|\*)\s+(.+)$/.exec(line)
    const ol = /^\d+[.)]\s+(.+)$/.exec(line)
    if (ul || ol) {
      flushParagraph()
      const tag = ul ? 'ul' : 'ol'
      if (!list || list.tag !== tag) {
        flushList()
        list = { tag, items: [] }
      }
      list.items.push((ul || ol)[1])
      i++
      continue
    }
    paragraph.push(line.trim())
    i++
  }
  flushParagraph()
  flushList()
  return { html: out.join('\n'), directives }
}
