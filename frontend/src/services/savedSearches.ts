import { checkSerializedSize, MAX_REGIONS, type Region } from '@/domain/spatial/regions'
import type { ExplorationView, FiltrosImovel, MapMode } from '@/types'

/**
 * Etapa 0d · PR 19. Pesquisas salvas locais (sem login, sem envio).
 *
 * Consentimento explícito (botão Salvar), versão e data. Restaurar recalcula
 * sobre o catálogo atual e avisa que imóveis podem ter mudado. Pesquisa salva
 * local não é inscrição em alertas (envio exige contrato operacional próprio).
 * Geometria nunca vai para analytics nem gera páginas indexáveis.
 */

const STORAGE_KEY = 'imovue_pesquisas'
export const SAVED_SEARCH_SCHEMA = 1 as const

export interface SavedSearch {
  schemaVersion: typeof SAVED_SEARCH_SCHEMA
  id: string
  nome: string
  savedAt: string
  uf: string
  filtros: FiltrosImovel
  modo: MapMode
  view: ExplorationView
  regions: Region[]
}

function readAll(): SavedSearch[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(validShape) : []
  } catch {
    return []
  }
}

function validShape(s: unknown): s is SavedSearch {
  if (typeof s !== 'object' || s === null) return false
  const v = s as Record<string, unknown>
  return v.schemaVersion === SAVED_SEARCH_SCHEMA
    && typeof v.id === 'string' && typeof v.nome === 'string'
    && typeof v.uf === 'string' && typeof v.filtros === 'object'
    && Array.isArray(v.regions) && v.regions.length <= MAX_REGIONS
}

function writeAll(items: SavedSearch[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
}

export function listSavedSearches(): SavedSearch[] {
  return readAll().sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1))
}

export function saveSearch(input: {
  nome: string
  uf: string
  filtros: FiltrosImovel
  modo: MapMode
  view: ExplorationView
  regions: Region[]
}): { ok: true; search: SavedSearch } | { ok: false; error: string } {
  const nome = input.nome.trim().slice(0, 80)
  if (!nome) return { ok: false, error: 'Dê um nome à pesquisa.' }
  if (!input.uf) return { ok: false, error: 'Escolha uma UF antes de salvar.' }
  if (input.regions.length > MAX_REGIONS) {
    return { ok: false, error: `Limite de ${MAX_REGIONS} regiões por pesquisa.` }
  }
  const size = checkSerializedSize(input.regions)
  if (!size.ok) return { ok: false, error: size.message }
  const search: SavedSearch = {
    schemaVersion: SAVED_SEARCH_SCHEMA,
    id: `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    nome,
    savedAt: new Date().toISOString(),
    uf: input.uf,
    filtros: { ...input.filtros },
    modo: input.modo,
    view: input.view,
    regions: JSON.parse(JSON.stringify(input.regions)) as Region[],
  }
  const all = readAll().filter(s => s.id !== search.id)
  all.push(search)
  try {
    writeAll(all)
  } catch {
    return { ok: false, error: 'Armazenamento indisponível.' }
  }
  return { ok: true, search }
}

export function renameSearch(id: string, nome: string): boolean {
  const trimmed = nome.trim().slice(0, 80)
  if (!trimmed) return false
  const all = readAll()
  const target = all.find(s => s.id === id)
  if (!target) return false
  target.nome = trimmed
  writeAll(all)
  return true
}

export function deleteSearch(id: string) {
  writeAll(readAll().filter(s => s.id !== id))
}

export function exportSearch(search: SavedSearch): string {
  return JSON.stringify(search)
}
