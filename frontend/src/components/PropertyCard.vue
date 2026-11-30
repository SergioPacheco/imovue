<template>
  <div class="property-card group relative">
    <router-link :to="{ path: `/imovel/${imovel.numeroImovel}`, query: { uf: imovel.uf } }" @click="event => emit('open', imovel, event)" class="block">
      <PropertyImage :tipo="imovel.tipoImovel" :numero="imovel.numeroImovel">
        <div class="absolute top-3 left-3 flex gap-1.5">
          <span v-if="imovel.tipoImovel" class="badge badge-type">{{ imovel.tipoImovel }}</span>
          <span v-if="descontoValido && imovel.percentualDesconto! > 40" class="badge-oportunidade">
            <svg class="w-3 h-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 22c4.4 0 7.5-3 7.5-7.2 0-3.1-1.9-5.4-3.6-7C14.4 6.3 13 4.7 13 2c-3.2 2-5 4.6-5.7 7.2-.6-.4-1.1-1-1.5-1.7C5 9 4.5 10.8 4.5 12.5 4.5 17.2 7.6 22 12 22Z"/></svg>
            Oportunidade
          </span>
        </div>
        <div v-if="descontoValido" class="absolute top-3 right-3">
          <span class="badge-desconto">-{{ imovel.percentualDesconto!.toFixed(0) }}%</span>
        </div>
      </PropertyImage>

      <div class="p-4">
        <p class="text-xs font-medium text-gray-500 mb-0.5">{{ imovel.cidade }}</p>
        <h3 class="font-semibold text-gray-900 group-hover:text-brand-500 transition-colors truncate">{{ imovel.bairro }}</h3>
        <p class="text-xs text-gray-400 truncate mt-0.5">
          <a :href="mapsLink" target="_blank" rel="noopener" @click.stop class="hover:text-brand-500 hover:underline inline-flex items-center gap-0.5">
            <svg class="w-3.5 h-3.5 text-red-500 shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z"/></svg>
            {{ imovel.endereco }}
          </a>
        </p>

        <div class="mt-3 flex items-baseline gap-2">
          <span class="text-xl font-bold text-gray-900">R$ {{ formatCurrency(imovel.precoVenda) }}</span>
        </div>
        <p v-if="imovel.valorAvaliacao" class="text-xs text-gray-400 line-through">
          Avaliação: R$ {{ formatCurrency(imovel.valorAvaliacao) }}
        </p>

        <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-xs text-gray-500">
          <span v-if="imovel.areaPrivativa" class="inline-flex items-center gap-1">
            <svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15"/></svg>
            {{ imovel.areaPrivativa }}m²
          </span>
          <span v-if="imovel.areaTerreno" class="inline-flex items-center gap-1">
            <svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75"/></svg>
            {{ imovel.areaTerreno }}m²
          </span>
          <span v-if="imovel.quartos" class="inline-flex items-center gap-1">
            <svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12l8.954-8.955a1.126 1.126 0 011.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75"/></svg>
            {{ imovel.quartos }} qto{{ imovel.quartos > 1 ? 's' : '' }}
          </span>
          <span v-if="imovel.vagas" class="inline-flex items-center gap-1">
            <svg class="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25m-2.25 0h-2.735a2.056 2.056 0 00-1.58.86A17.902 17.902 0 004.477 17.626"/></svg>
            {{ imovel.vagas }} vaga{{ imovel.vagas > 1 ? 's' : '' }}
          </span>
        </div>

        <!-- Termômetro de preço -->
        <div v-if="analise" class="mt-2">
          <span v-if="analise.classificacao === 'sub'"
            class="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Abaixo da média local
          </span>
          <span v-else-if="analise.classificacao === 'sobre'"
            class="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
            <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Acima da média local
          </span>
        </div>
      </div>
    </router-link>

    <!-- Rodapé -->
    <div class="px-4 pb-4 pt-0">
      <div class="pt-3 border-t border-gray-100 flex items-center justify-between">
        <button @click="toggleFav"
          class="fav-btn flex items-center gap-1 text-xs font-medium transition-colors"
          :class="fav.isFav(imovel.numeroImovel) ? 'text-red-500' : 'text-gray-400 hover:text-red-500'">
          <svg class="w-4 h-4" :class="{ 'animate-heart-bounce': justFaved }" :fill="fav.isFav(imovel.numeroImovel) ? 'currentColor' : 'none'" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
          </svg>
          {{ fav.isFav(imovel.numeroImovel) ? 'Favoritado' : 'Favoritar' }}
        </button>
        <span class="text-xs text-gray-400">{{ imovel.modalidadeVenda }}</span>
      </div>
      <button v-if="enableCompare" @click="emit('compare', imovel)" :aria-pressed="compared" :aria-label="`${compared ? 'Remover da comparação' : 'Comparar imóvel'} ${imovel.numeroImovel}`" class="mt-2 text-xs font-semibold text-brand-500">{{ compared ? '✓ Na comparação' : '+ Comparar imóvel' }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import type { Imovel } from '@/types'
import { formatCurrency } from '@/utils/format'
import { useFavoritos } from '@/composables/useFavoritos'
import PropertyImage from '@/components/PropertyImage.vue'

const props = defineProps<{
  imovel: Imovel
  analise?: { classificacao: 'sub' | 'normal' | 'sobre'; ratio: number } | null
  enableCompare?: boolean
  compared?: boolean
}>()
const emit = defineEmits<{ open: [imovel: Imovel, event: MouseEvent]; compare: [imovel: Imovel] }>()

const fav = useFavoritos()
const justFaved = ref(false)

const descontoValido = computed(() =>
  !!props.imovel.percentualDesconto && props.imovel.percentualDesconto > 0 && props.imovel.percentualDesconto <= 100
)

const mapsLink = computed(() =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${props.imovel.endereco}, ${props.imovel.bairro}, ${props.imovel.cidade} - ${props.imovel.uf}`)}`
)

function toggleFav() {
  const wasFav = fav.isFav(props.imovel.numeroImovel)
  fav.toggle(props.imovel)
  if (!wasFav) {
    justFaved.value = true
    setTimeout(() => { justFaved.value = false }, 500)
  }
}
</script>

<style scoped>
.property-card {
  background: var(--color-surface);
  border-radius: 16px;
  border: 1px solid var(--color-border);
  overflow: hidden;
  transition: box-shadow 0.2s ease, border-color 0.2s ease;
}

.property-card:hover {
  border-color: var(--color-border-strong);
  box-shadow: var(--shadow-raised);
}

/* Badge desconto */
.badge-desconto {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 9999px;
  font-size: 12px;
  font-weight: 700;
  color: rgb(var(--c-green-800));
  background: rgb(var(--c-green-100));
}

/* Badge oportunidade */
.badge-oportunidade {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  background: #c2410c;
}
</style>
