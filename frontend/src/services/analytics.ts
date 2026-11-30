export type AnalyticsParams = Record<string, string | number | boolean | null | undefined>

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>
  }
}

const KEY_ALLOWLIST = /^(event|page_path|page_location|page_title|page_referrer|property_[a-z_]+|network|destination|tool_[a-z_]+|engine_version|schema_version|result|error_code|system|mode|view|action|filter_[a-z_]+|search_(uf|city|property_type|price_max|discount_min|bedrooms_min|description)|page|direction)$/
// Nota: `search_term` (texto livre digitado) é propositalmente excluído:
// textos livres de entrada nunca entram na telemetria. Usar `search_description`
// (filtros interpretados) no lugar.

/** Remove query/fragmento: premissas financeiras em URL nunca chegam à telemetria. */
export function sanitizePagePath(fullPath: string): string {
  return String(fullPath || '').split(/[?#]/)[0] || '/'
}

/** Origem + caminho, sem query/fragmento nem texto livre. */
export function sanitizePageLocation(url: string): string {
  try {
    const parsed = new URL(url)
    return `${parsed.origin}${parsed.pathname}`
  } catch {
    return sanitizePagePath(url)
  }
}

function sanitizeParams(params: AnalyticsParams): AnalyticsParams {
  const clean: AnalyticsParams = {}
  for (const [key, value] of Object.entries(params)) {
    if (!KEY_ALLOWLIST.test(key)) continue
    if (typeof value === 'string' && (key === 'page_path' || key === 'page_referrer')) {
      clean[key] = sanitizePagePath(value)
    } else if (typeof value === 'string' && key === 'page_location') {
      clean[key] = sanitizePageLocation(value)
    } else if (typeof value === 'string' && value.length > 300) {
      continue // texto livre não entra na telemetria
    } else {
      clean[key] = value
    }
  }
  return clean
}

/** Publica um evento no dataLayer para o Google Tag Manager. */
export function trackEvent(event: string, params: AnalyticsParams = {}) {
  if (typeof window === 'undefined') return
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({ ...sanitizeParams(params), event })
}

/** Only published tools and public property references enter this event. */
export function trackPropertyToolClick(path: string, propertyId: string, uf: string) {
  const match = /^\/ferramentas\/(financiamento|custo-total|viabilidade)$/.exec(sanitizePagePath(path))
  if (!match || !/^[A-Za-z0-9-]{1,64}$/.test(propertyId) || !/^[A-Z]{2}$/.test(uf)) return
  trackEvent('imovue_property_tool_clicked', { tool_name: match[1], property_id: propertyId, property_uf: uf })
}
