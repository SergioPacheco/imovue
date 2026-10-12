<template>
  <div class="md-region-block">
    <div v-if="loading" class="text-center py-4 text-gray-400">Carregando dados...</div>
    <template v-else-if="stats">
      <template v-if="block === 'panorama'">
        <h2>Panorama: {{ nomeEstado }}</h2>
        <p>{{ nomeEstado }} tem <strong>{{ stats.total }} imóveis</strong> da Caixa no catálogo atual. Preço médio de R$ {{ Math.round(stats.precoMedio / 1000) }} mil e desconto médio de {{ stats.descontoMedio }}%.</p>
        <table>
          <thead><tr><th>Indicador</th><th>Valor</th></tr></thead>
          <tbody>
            <tr><td>Total de imóveis</td><td>{{ stats.total }}</td></tr>
            <tr><td>Preço médio</td><td>R$ {{ Math.round(stats.precoMedio / 1000) }} mil</td></tr>
            <tr><td>Desconto médio</td><td>{{ stats.descontoMedio }}%</td></tr>
            <tr><td>Financiáveis</td><td>~{{ stats.financiaveis }}</td></tr>
          </tbody>
        </table>
        <p class="text-xs text-gray-400">Dados do catálogo Imovue (listas públicas da CAIXA); posições aproximadas. <router-link :to="`/mapa?uf=${uf}`" class="text-brand-500 hover:underline">Explorar {{ uf }} no mapa →</router-link></p>
      </template>
      <template v-else>
        <h2>Onde estão os imóveis</h2>
        <ol>
          <li v-for="c in stats.topCidades" :key="c.cidade"><strong>{{ c.cidade }}</strong> — {{ c.count }} imóveis</li>
        </ol>
      </template>
    </template>
    <p v-else class="text-sm text-gray-400">Dados regionais indisponíveis no momento.</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useUfStats } from '@/composables/useUfStats'
import { UF_NOMES } from '@/constants/uf'

const props = defineProps<{ uf: string; block: 'panorama' | 'cities' }>()
const { stats, loading } = useUfStats(props.uf)
const nomeEstado = computed(() => UF_NOMES[props.uf] || props.uf)
</script>
