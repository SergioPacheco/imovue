import type { Imovel } from '@/types'
import { getOccupancy } from '@/services/propertySearch'

/**
 * Etapa 0 · PR 2 (`fix/catalog-data-interpretation`).
 *
 * Interpretação explícita dos estados de conhecimento do catálogo.
 * Regra central: valor ausente/divergente de `Sim` NÃO é negativa —
 * é desconhecido. `null` permanece desconhecido em todas as telas e métricas.
 */

export type KnowledgeStatus = 'yes' | 'no' | 'unknown'

export interface Knowledge<T = true> {
  status: KnowledgeStatus
  /** Presente apenas quando o dado é conhecido. */
  value?: T
  /** Explicação curta exibível, sempre definida. */
  label: string
}

/** Normaliza o campo `financiamento` do anúncio sem inferir negativa. */
export function getFinancingStatus(imovel: Pick<Imovel, 'financiamento'>): Knowledge {
  const raw = (imovel.financiamento ?? '').trim().toLowerCase()
  if (raw === 'sim' || raw === 's') {
    return { status: 'yes', value: true, label: 'Aceita financiamento habitacional' }
  }
  if (raw === 'não' || raw === 'nao' || raw === 'n') {
    return { status: 'no', value: true, label: 'Não aceita financiamento — pagamento à vista ou conforme edital' }
  }
  return { status: 'unknown', label: 'Financiamento não informado — verificar no edital oficial' }
}

export function isFinanciable(imovel: Pick<Imovel, 'financiamento'>): boolean {
  return getFinancingStatus(imovel).status === 'yes'
}

/**
 * FGTS não possui campo próprio no catálogo. Nenhuma tela pode inferir
 * elegibilidade de FGTS a partir do campo `financiamento`: o retorno é
 * sempre desconhecido, com encaminhamento ao edital.
 */
export function getFgtsStatus(): Knowledge {
  return {
    status: 'unknown',
    label: 'Uso de FGTS não confirmado nos dados — verificar condições no edital oficial',
  }
}

export type OccupancyKnowledge = Knowledge<boolean>

/** Reutiliza a interpretação explícita de ocupação do catálogo (`propertySearch`). */
export function getOccupancyStatus(imovel: Imovel): OccupancyKnowledge {
  const occupied = getOccupancy(imovel)
  if (occupied === false) {
    return { status: 'no', value: false, label: 'Imóvel desocupado — posse após registro (confirmar no edital)' }
  }
  if (occupied === true) {
    return { status: 'yes', value: true, label: 'Imóvel ocupado — desocupação por conta do comprador (pode exigir ação judicial)' }
  }
  return { status: 'unknown', label: 'Ocupação não informada — verificar no edital oficial' }
}

/**
 * Nível de precisão geográfica de um registro. Coordenadas legadas sem
 * evidência de origem continuam aproximadas: nunca retroagir precisão.
 */
export type GeoPrecision = 'address' | 'neighborhood' | 'city' | 'unknown'

export function getGeoPrecision(imovel: Pick<Imovel, 'lat' | 'lng'> & { geoNivel?: string }): GeoPrecision {
  if (imovel.lat == null || imovel.lng == null) return 'unknown'
  if (imovel.geoNivel === 'address') return 'address'
  if (imovel.geoNivel === 'neighborhood' || imovel.geoNivel === 'city') return imovel.geoNivel
  // Legado: geocodificação por bairro/cidade com fallback para centroide.
  return 'unknown'
}

export function geoPrecisionLabel(precision: GeoPrecision): string {
  switch (precision) {
    case 'address': return 'Localização do endereço'
    case 'neighborhood': return 'Localização aproximada do bairro'
    case 'city': return 'Localização aproximada da cidade'
    default: return 'Localização aproximada — sem precisão confirmada'
  }
}

/** Escapa texto importado do catálogo antes de interpolar em HTML (popups, títulos). */
export function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
