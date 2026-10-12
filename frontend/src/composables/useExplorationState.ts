import { reactive, ref } from 'vue'
import type { ExplorationView, FiltrosImovel, MapMode } from '@/types'
import {
  buildExplorationQuery,
  parseExplorationQuery,
  type ExplorationMode,
} from '@/composables/useSmartSearch'
import { applyUfChange } from '@/domain/exploration/ufChange'
import { addRegionToList, type Region } from '@/domain/spatial/regions'
import type { Bounds } from '@/domain/exploration/viewport'

/**
 * Etapa 0c · PR 6. Estado de exploração compartilhado por lista/mapa.
 *
 * Uma pesquisa, duas visualizações: UF, filtros, modo, seleção e câmera/recorte
 * vivem aqui. Paginação pertence à lista e não limita os marcadores. Filtro
 * espacial aplicado e câmera não são o mesmo estado: desenho/raio futuros usam
 * o mesmo contrato. Reutiliza `filterProperties`, `searchFromQuery` e
 * `searchToQuery` (contrato único de URL).
 */

const VIEW_KEY = 'imovue_exploracao_view'
const MODO_KEY = 'imovue_exploracao_modo'
const AUTO_KEY = 'imovue_exploracao_auto'
const RETURN_KEY = 'imovue_retorno_pesquisa'

function stored(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}

export interface Selection {
  numero: string
  uf: string
}

export interface ReturnContext {
  path: string
  query: Record<string, string>
}

/** Etapa 4 · PR 18. Conjunto de comparação (2–3 imóveis, referências preservadas). */
export const COMPARE_MAX = 3

const uf = ref('')
const filtros = reactive<FiltrosImovel>({})
const modo = ref<ExplorationMode>((stored(MODO_KEY) === 'descontos' ? 'descontos' : 'oportunidades'))
const view = ref<ExplorationView>((stored(VIEW_KEY) === 'lista' ? 'lista' : 'mapa'))
const selection = ref<Selection | null>(null)
/** Imóveis marcados para comparação (máx. 3); volta ao mapa preserva o contexto. */
const compare = ref<Selection[]>([])
/** Recorte geográfico aplicado (viewport); distinto da câmera visível. */
const bounds = ref<Bounds | null>(null)
/** Regiões de seleção espacial (união; Etapa 0d). Nunca vão para a URL. */
const regions = ref<Region[]>([])
const autoUpdate = ref(stored(AUTO_KEY) !== 'off')
/** Aviso operacional (ex.: filtros descartados na troca de UF). */
const notice = ref('')
const returnTo = ref<ReturnContext | null>(null)

function persist(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* navegação privada */ }
}

export function useExplorationState() {
  function initFromQuery(query: Record<string, unknown>) {
    const parsed = parseExplorationQuery(query)
    uf.value = parsed.uf ?? ''
    for (const key of Object.keys(filtros) as (keyof FiltrosImovel)[]) delete filtros[key]
    Object.assign(filtros, parsed.filtros)
    modo.value = parsed.modo
    view.value = parsed.view
    selection.value = parsed.selecao && parsed.uf ? { numero: parsed.selecao, uf: parsed.uf } : null
    bounds.value = null
    regions.value = []
    notice.value = ''
  }

  /** Query pública: filtros validados + modo/view/seleção. Câmera nunca entra. */
  function toQuery(): Record<string, string> {
    if (!uf.value) return {}
    return buildExplorationQuery({
      uf: uf.value, filtros: { ...filtros }, modo: modo.value, view: view.value,
      selecao: selection.value?.uf === uf.value ? selection.value.numero : null,
    })
  }

  function setUf(next: string) {
    if (next === uf.value) return
    const { filtros: kept, dropped } = applyUfChange({ ...filtros }, next)
    for (const key of Object.keys(filtros) as (keyof FiltrosImovel)[]) delete filtros[key]
    Object.assign(filtros, kept)
    uf.value = next
    selection.value = null
    bounds.value = null
    const parts: string[] = []
    if (dropped.length) {
      parts.push(`Troca de UF: filtros dependentes descartados (${dropped.join(', ')}). Critérios independentes preservados.`)
    }
    if (regions.value.length) {
      regions.value = []
      parts.push('Regiões de seleção descartadas na troca de UF.')
    }
    notice.value = parts.join(' ')
  }

  function addRegion(region: Region): boolean {
    const result = addRegionToList(regions.value, region)
    if (!result.ok) {
      notice.value = result.message
      return false
    }
    regions.value = result.list
    return true
  }

  function removeRegion(id: string) {
    regions.value = regions.value.filter(r => r.id !== id)
  }

  function clearRegions() {
    regions.value = []
  }

  function replaceRegions(next: Region[]) {
    regions.value = next.slice(0, 5)
  }

  function select(numero: string, ufSel: string) {
    selection.value = { numero, uf: ufSel }
  }

  function clearSelection() {
    selection.value = null
  }

  function toggleCompare(numero: string, ufSel: string): 'added' | 'removed' | 'full' {
    const idx = compare.value.findIndex(c => c.numero === numero)
    if (idx >= 0) {
      compare.value = compare.value.filter(c => c.numero !== numero)
      return 'removed'
    }
    if (compare.value.length >= COMPARE_MAX) {
      notice.value = `Comparação limitada a ${COMPARE_MAX} imóveis. Remova um para adicionar outro.`
      return 'full'
    }
    compare.value = [...compare.value, { numero, uf: ufSel }]
    return 'added'
  }

  function clearCompare() {
    compare.value = []
  }

  function isCompared(numero: string): boolean {
    return compare.value.some(c => c.numero === numero)
  }

  function setModo(next: MapMode) {
    modo.value = next as ExplorationMode
    persist(MODO_KEY, next)
  }

  function setView(next: ExplorationView) {
    view.value = next
    persist(VIEW_KEY, next)
  }

  function setAutoUpdate(next: boolean) {
    autoUpdate.value = next
    persist(AUTO_KEY, next ? 'on' : 'off')
  }

  /** Captura o contexto atual para o retorno do detalhe/ferramenta (sessão da aba). */
  function captureReturn(path: string, query: Record<string, string>) {
    const ctx = { path, query }
    returnTo.value = ctx
    try { sessionStorage.setItem(RETURN_KEY, JSON.stringify(ctx)) } catch { /* navegação privada */ }
  }

  function readReturn(): ReturnContext | null {
    if (returnTo.value) return returnTo.value
    try {
      const raw = sessionStorage.getItem(RETURN_KEY)
      if (raw) returnTo.value = JSON.parse(raw) as ReturnContext
    } catch { /* ignorado */ }
    return returnTo.value
  }

  function clearReturn() {
    returnTo.value = null
    try { sessionStorage.removeItem(RETURN_KEY) } catch { /* ignorado */ }
  }

  return {
    uf, filtros, modo, view, selection, bounds, autoUpdate, notice, returnTo, compare, regions,
    initFromQuery, toQuery, setUf, select, clearSelection,
    toggleCompare, clearCompare, isCompared,
    addRegion, removeRegion, clearRegions, replaceRegions,
    setModo, setView, setAutoUpdate, captureReturn, readReturn, clearReturn,
  }
}
