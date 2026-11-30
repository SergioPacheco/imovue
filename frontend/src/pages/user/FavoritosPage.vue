<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
    <h1 class="text-2xl font-bold text-gray-900 mb-2">Meus favoritos</h1>
    <div v-if="fav.storageWarning.value" class="bg-amber-50 text-amber-800 rounded-lg p-3 mb-3 text-sm" role="alert">
      {{ fav.storageWarning.value }}
      <button class="underline ml-2" @click="exportar">Exportar cópia</button>
      <button class="underline ml-2" @click="limpar">Excluir dados salvos</button>
    </div>
    <div class="flex items-center justify-between mb-6">
      <p class="text-gray-500">{{ fav.count() }} imóvel(is) salvo(s) neste navegador.</p>
      <button v-if="fav.count() > 0" @click="limpar" class="text-sm text-red-500 hover:text-red-700 font-medium inline-flex items-center gap-1">
        <AppIcon name="trash" class="w-4 h-4" /> Limpar todos
      </button>
    </div>

    <!-- Vazio -->
    <div v-if="fav.count() === 0" class="text-center py-20">
      <div class="empty-icon"><AppIcon name="heart" class="w-6 h-6" /></div>
      <h3 class="text-lg font-semibold text-gray-700">Nenhum imóvel favoritado</h3>
      <p class="text-gray-400 mt-1 max-w-md mx-auto">
        Toque em Favoritar nos cards de imóveis para salvar aqui. Os favoritos ficam salvos no seu navegador.
      </p>
      <router-link to="/" class="btn-primary mt-6 inline-block">Explorar imóveis</router-link>
    </div>

    <!-- Cards -->
    <div v-else class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
      <div v-for="im in fav.lista()" :key="im.numeroImovel" class="card overflow-hidden group relative">
        <!-- Remover -->
        <button @click="fav.toggle(im)"
          class="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-red-500 text-white shadow-lg flex items-center justify-center hover:bg-red-600 transition-colors"
          title="Remover dos favoritos">
          <svg class="w-5 h-5" fill="currentColor" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
          </svg>
        </button>

        <router-link :to="{ path: `/imovel/${im.numeroImovel}`, query: { uf: im.uf } }" class="block">
          <PropertyImage :tipo="im.tipoImovel" :numero="im.numeroImovel">
            <div class="absolute top-3 left-3 flex gap-1.5">
              <span v-if="im.tipoImovel" class="badge badge-type">{{ im.tipoImovel }}</span>
              <span v-if="im.percentualDesconto" class="badge badge-discount">-{{ im.percentualDesconto }}%</span>
            </div>
          </PropertyImage>

          <div class="p-4">
            <h3 class="font-semibold text-gray-900 group-hover:text-brand-500 transition-colors truncate">
              {{ im.cidade }}/{{ im.uf }} — {{ im.bairro }}
            </h3>
            <p class="text-xs text-gray-400 truncate mt-0.5">{{ im.endereco }}</p>
            <p class="text-xs text-amber-800 mt-2" role="status">{{ statusLabel(im.numeroImovel) }}</p>
            <p v-if="fav.savedMeta.value[im.numeroImovel]?.savedAt" class="text-[11px] text-gray-400 mt-1">
              Salvo em {{ new Date(fav.savedMeta.value[im.numeroImovel].savedAt).toLocaleDateString('pt-BR') }}
            </p>
            <div class="mt-3 flex items-baseline gap-2">
              <span class="text-xl font-bold text-gray-900">R$ {{ fmt(im.precoVenda) }}</span>
            </div>
            <div class="flex flex-wrap gap-x-3 gap-y-1 mt-3 text-xs text-gray-500">
              <span v-if="im.areaPrivativa">{{ im.areaPrivativa }}m²</span>
              <span v-if="im.quartos">{{ im.quartos }} qto</span>
              <span v-if="im.vagas">{{ im.vagas }} vaga</span>
            </div>
          </div>
        </router-link>
      </div>
    </div>

    <!-- Info -->
    <div v-if="fav.count() > 0" class="mt-8 bg-blue-50 rounded-xl p-4 text-sm text-blue-700">
      Os favoritos são salvos localmente no seu navegador. Se limpar os dados do navegador, eles serão perdidos.
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useFavoritos } from '@/composables/useFavoritos'
import { useSeoHead } from '@/composables/useSeoHead'
import PropertyImage from '@/components/PropertyImage.vue'
import AppIcon from '@/components/AppIcon.vue'
import { dataService } from '@/services/dataService'
import { compareSavedFavorite, type FavoriteDifference } from '@/domain/property/favoriteSnapshot'

useSeoHead({ title: 'Favoritos', description: 'Seus imóveis favoritos salvos localmente.', robots: 'noindex,follow' })
const fav = useFavoritos()
const fmt = (v: number | null) => v ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '-'
const differences = ref<Record<string, FavoriteDifference>>({})

function statusLabel(id: string): string {
  const result = differences.value[id]
  if (!result) return 'Conferindo o catálogo atual; valores exibidos são a cópia salva.'
  if (result.status === 'changed') return `O catálogo mudou: ${result.fields.join(', ')}. A cópia salva foi preservada; abra o detalhe para consultar os dados atuais.`
  if (result.status === 'missing') return 'Não encontrado na coleta atual. Isso não confirma venda; a cópia salva foi preservada.'
  if (result.status === 'unavailable') return 'Catálogo indisponível para conferência. A cópia salva foi preservada.'
  return 'Dados conferidos no catálogo atual. Esta tela mantém sua cópia salva.'
}

onMounted(async () => {
  const snapshots = fav.lista()
  await Promise.all([...new Set(snapshots.map(im => im.uf))].map(async uf => {
    const entries = snapshots.filter(im => im.uf === uf)
    try {
      const loaded = await dataService.listar(uf, { size: 99999 }, { strict: true })
      const current = new Map(loaded.content.map(im => [im.numeroImovel, im]))
      for (const saved of entries) differences.value[saved.numeroImovel] = compareSavedFavorite(saved, current.get(saved.numeroImovel) ?? null)
    } catch {
      for (const saved of entries) differences.value[saved.numeroImovel] = { status: 'unavailable', fields: [] }
    }
  }))
})

function exportar() {
  const url = URL.createObjectURL(new Blob([fav.exportSaved()], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'imovue-favoritos.json'
  link.click()
  URL.revokeObjectURL(url)
}

function limpar() {
  if (confirm('Remover todos os favoritos?')) fav.limparTodos()
}
</script>
