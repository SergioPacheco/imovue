<template>
  <section class="bg-surface border border-gray-200 rounded-xl p-4 text-xs space-y-1" aria-label="Identificação do estudo">
    <h2 class="font-bold text-gray-900">Identificação e fonte</h2>
    <p>Simulação: {{ date.toLocaleString('pt-BR') }}</p>
    <p v-if="snapshot.propertyId">Imóvel: {{ snapshot.propertyId }}/{{ snapshot.uf }}</p>
    <p>Fonte: {{ snapshot.source || (snapshot.propertyId ? 'Catálogo Imovue — listas públicas da CAIXA' : 'Premissas informadas pelo usuário') }}</p>
    <p>Observação: {{ snapshot.observedAt ? new Date(snapshot.observedAt).toLocaleString('pt-BR') : 'Não disponível' }} · coleta: {{ snapshot.collectionId || 'legada/não disponível' }}</p>
    <p>Formato: 1 · motores: {{ engines }}</p>
    <p>Estimativa no escopo declarado; hipóteses e exclusões acompanham o resultado.</p>
  </section>
</template>
<script setup lang="ts">
import type { ViabilityStudy } from '@/domain/investment/study'
defineProps<{ snapshot: ViabilityStudy['snapshot']; engines: string }>()
const date = new Date()
</script>
