<template>
  <div class="mt-2 bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs">
    <h3 class="font-bold text-gray-900 mb-2">Pesquisas salvas neste navegador</h3>
    <div class="flex items-center gap-2 mb-2">
      <input v-model="saveName" placeholder="Nome da pesquisa atual" maxlength="80" class="text-xs border border-gray-200 rounded px-2 py-1 flex-1" />
      <button @click="saveCurrent" class="link-btn font-bold">Salvar</button>
    </div>
    <p v-if="!savedList.length" class="text-gray-500">Nenhuma pesquisa salva. Salvar é explícito e local — não envia notificações.</p>
    <ul v-else class="space-y-1">
      <li v-for="s in savedList" :key="s.id" class="flex items-center gap-2 bg-surface border border-gray-200 rounded px-2 py-1 flex-wrap">
        <template v-if="editingNameId === s.id">
          <input v-model="editingNameValue" maxlength="80" class="text-xs border border-gray-200 rounded px-2 py-1 flex-1" />
          <button @click="confirmRename(s)" class="link-btn">OK</button>
        </template>
        <template v-else>
          <span class="flex-1"><strong>{{ s.nome }}</strong> <span class="text-gray-400">· {{ s.uf }} · {{ s.regions.length }} regiões · {{ new Date(s.savedAt).toLocaleDateString('pt-BR') }}</span></span>
          <button @click="emit('apply', s)" class="link-btn font-bold">Abrir</button>
          <button @click="startRename(s)" class="link-btn">Renomear</button>
          <button @click="exportSavedSearch(s)" class="link-btn">Exportar</button>
          <button @click="deleteSaved(s)" class="link-btn">Excluir</button>
        </template>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useExplorationState } from '@/composables/useExplorationState'
import { deleteSearch, exportSearch, listSavedSearches, renameSearch, saveSearch, type SavedSearch } from '@/services/savedSearches'

const emit = defineEmits<{ apply: [search: SavedSearch] }>()
const exp = useExplorationState()
const saveName = ref('')
const savedList = ref<SavedSearch[]>([])
const editingNameId = ref<string | null>(null)
const editingNameValue = ref('')

onMounted(refreshSaved)

function refreshSaved() {
  savedList.value = listSavedSearches()
}

function saveCurrent() {
  const res = saveSearch({
    nome: saveName.value, uf: exp.uf.value, filtros: { ...exp.filtros },
    modo: exp.modo.value, view: exp.view.value, regions: exp.regions.value,
  })
  if (!res.ok) {
    exp.notice.value = res.error
    return
  }
  saveName.value = ''
  refreshSaved()
  exp.notice.value = `Pesquisa "${res.search.nome}" salva neste navegador.`
}

function exportSavedSearch(s: SavedSearch) {
  const blob = new Blob([exportSearch(s)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `pesquisa-${s.nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')}.json`
  a.click()
  URL.revokeObjectURL(url)
}

function startRename(s: SavedSearch) {
  editingNameId.value = s.id
  editingNameValue.value = s.nome
}

function confirmRename(s: SavedSearch) {
  if (renameSearch(s.id, editingNameValue.value)) refreshSaved()
  editingNameId.value = null
}

function deleteSaved(s: SavedSearch) {
  deleteSearch(s.id)
  refreshSaved()
}
</script>
