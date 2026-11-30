import { ref, toRaw } from 'vue'
import type { Imovel } from '@/types'
import { parseFavorites } from '@/domain/property/favoriteSnapshot'
import { dataService } from '@/services/dataService'

const STORAGE_KEY = 'imovue_favoritos'
const META_KEY = 'imovue_favoritos_meta'
export interface FavoriteMeta { savedAt: string; collectionId: string | null; observedAt: string | null }
const storageWarning = ref('')
let incompatible = false

function load(): Record<string, Imovel> {
  try {
    const parsed = parseFavorites(localStorage.getItem(STORAGE_KEY))
    incompatible = parsed.status === 'incompatible'
    if (incompatible) storageWarning.value = 'Os favoritos salvos têm um formato incompatível. Exporte a cópia antes de excluir; ela foi preservada.'
    return parsed.records
  } catch { return {} }
}

const favMap = ref<Record<string, Imovel>>(load())
const savedMeta = ref<Record<string, FavoriteMeta>>({})
try {
  const parsed = JSON.parse(localStorage.getItem(META_KEY) || '{}')
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) savedMeta.value = parsed
} catch { /* Legacy favorites do not require a sidecar. */ }

function save() {
  if (incompatible) return false
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(favMap.value))
    localStorage.setItem(META_KEY, JSON.stringify(savedMeta.value))
    return true
  } catch {
    storageWarning.value = 'Não foi possível gravar os favoritos neste navegador.'
    return false
  }
}

export function useFavoritos() {
  function toggle(imovel: Imovel | string, data?: Imovel) {
    if (incompatible) return
    const numero = typeof imovel === 'string' ? imovel : imovel.numeroImovel
    if (favMap.value[numero]) {
      delete favMap.value[numero]
      delete savedMeta.value[numero]
    } else {
      const obj = typeof imovel === 'string' ? data : imovel
      if (obj) {
        favMap.value[numero] = structuredClone(toRaw(obj)) as Imovel
        const savedAt = new Date().toISOString()
        savedMeta.value[numero] = { savedAt, collectionId: null, observedAt: null }
        void dataService.getMeta().then(meta => {
          if (!meta || savedMeta.value[numero]?.savedAt !== savedAt) return
          savedMeta.value[numero] = { savedAt, collectionId: meta.collectionId ?? null, observedAt: meta.finishedAt ?? meta.generatedAt }
          save()
        })
      }
    }
    favMap.value = { ...favMap.value }
    save()
  }

  function isFav(numero: string) {
    return !!favMap.value[numero]
  }

  function count() {
    return Object.keys(favMap.value).length
  }

  function lista(): Imovel[] {
    return Object.values(favMap.value)
  }

  function limparTodos() {
    incompatible = false
    storageWarning.value = ''
    favMap.value = {}
    savedMeta.value = {}
    save()
  }

  function exportSaved() {
    try { return localStorage.getItem(STORAGE_KEY) || '{}' } catch { return JSON.stringify(favMap.value) }
  }

  return { favoritos: favMap, savedMeta, storageWarning, toggle, isFav, count, lista, limparTodos, exportSaved }
}
