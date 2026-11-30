/** Resolve wildcard robots rules for the site's generic crawler group. */
export function isCrawlAllowed(text, path) {
  let generic = false
  const matches = []
  for (const line of text.split(/\r?\n/)) {
    const clean = line.split('#')[0].trim()
    const separator = clean.indexOf(':')
    if (separator < 0) continue
    const key = clean.slice(0, separator).trim().toLowerCase()
    const value = clean.slice(separator + 1).trim()
    if (key === 'user-agent') { generic = value === '*'; continue }
    if (!generic || !['allow','disallow'].includes(key) || !value) continue
    const expression = value.split('*').map(part => part.replace(/[.+?^{}()|[\]\\]/g, '\\$&')).join('.*')
    if (new RegExp(`^${expression}`).test(path)) matches.push({ length: value.replaceAll('*','').length, allowed: key === 'allow' })
  }
  matches.sort((a,b) => b.length - a.length || Number(b.allowed) - Number(a.allowed))
  return matches[0]?.allowed ?? true
}
