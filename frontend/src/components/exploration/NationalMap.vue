<template>
  <section class="relative mt-5" aria-label="Resumo do Brasil no mapa">
    <div ref="container" class="national-map h-[360px] sm:h-[440px] rounded-2xl border border-gray-200" aria-label="Estados e oferta observada"></div>
    <p class="text-xs text-gray-500 mt-2">Resumo geral: {{ summary.total.toLocaleString('pt-BR') }} imóveis em {{ summary.ufs }} UFs; {{ summary.semLocalizacao.toLocaleString('pt-BR') }} sem localização. Referências estaduais aproximadas, sem pins de imóveis. Fonte: listas da CAIXA · coleta {{ summary.datasetRef || 'legada' }}.</p>
    <p v-if="tileError" class="text-xs text-amber-800 mt-1" role="status">Fundo do mapa indisponível. Os acessos por estado abaixo continuam disponíveis.</p>
  </section>
</template>
<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import L from 'leaflet'
import type { ResumoBrasil } from '@/types'
import { MAP_TILE_URL, MAP_TILE_ATTRIBUTION } from '@/config/map'
const props = defineProps<{ summary: ResumoBrasil }>()
const emit = defineEmits<{ select: [uf: string] }>()
const container = ref<HTMLElement>()
const tileError = ref(false)
let map: L.Map | null = null
// Geographic references for aggregate navigation, never property coordinates.
const centers: Record<string, [number, number]> = {
  AC: [-9,-70], AL: [-9.5,-36.6], AM: [-4,-64], AP: [1,-52], BA: [-12,-41], CE: [-5,-39],
  DF: [-15.8,-47.9], ES: [-19.5,-40.8], GO: [-16,-49.5], MA: [-5,-45], MG: [-18.5,-44.5],
  MS: [-20.5,-54.5], MT: [-13,-56], PA: [-4,-53], PB: [-7,-36.5], PE: [-8.5,-37], PI: [-7,-43],
  PR: [-24.5,-51.5], RJ: [-22.4,-43], RN: [-5.8,-36.5], RO: [-11,-63], RR: [2,-61],
  RS: [-30,-53.5], SC: [-27,-50.5], SE: [-10.6,-37.3], SP: [-22.5,-48.5], TO: [-10,-48],
}
onMounted(() => {
  if (!container.value) return
  map = L.map(container.value, { scrollWheelZoom: false }).setView([-14,-53], 4)
  map.on('focus', () => map?.scrollWheelZoom.enable())
  map.on('blur', () => map?.scrollWheelZoom.disable())
  L.tileLayer(MAP_TILE_URL, { attribution: MAP_TILE_ATTRIBUTION }).on('tileerror', () => { tileError.value = true }).addTo(map)
  const max = Math.max(...props.summary.porUf.map(i => i.total), 1)
  for (const item of props.summary.porUf) {
    const center = centers[item.uf]
    if (!center) continue
    const size = 30 + Math.round(22 * Math.sqrt(item.total / max))
    const icon = L.divIcon({
      className: '',
      html: `<button class="uf-chip" style="width:${size}px;height:${size}px" aria-label="Explorar ${item.uf}">${item.uf}</button>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    })
    const marker = L.marker(center, { icon, keyboard: false })
    const label = document.createElement('span')
    label.textContent = `${item.uf}: ${item.total.toLocaleString('pt-BR')} imóveis; ${item.comLocalizacao.toLocaleString('pt-BR')} no mapa`
    marker.bindTooltip(label, { direction: 'top', offset: [0, -size / 2] }).on('click', () => emit('select', item.uf)).addTo(map!)
  }
})
onUnmounted(() => { map?.remove(); map = null })
</script>

<style scoped>
.national-map :deep(.uf-chip) {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.94);
  border: 2px solid #1d4ed8;
  color: #1e40af;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.02em;
  box-shadow: 0 2px 8px rgba(10, 32, 64, 0.25);
  cursor: pointer;
  padding: 0;
}
.national-map :deep(.uf-chip:hover) {
  background: #1d4ed8;
  color: #fff;
}
</style>
