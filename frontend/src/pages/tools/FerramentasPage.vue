<template>
  <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900">Ferramentas</h1>
    <p class="text-sm text-gray-500 mt-1">Simulações educativas, sem login. Resultados não são proposta bancária nem recomendação de investimento.</p>
    <div class="grid sm:grid-cols-2 gap-4 mt-6">
      <router-link to="/ferramentas/financiamento" class="bg-white border border-gray-200 rounded-xl p-5 hover:border-brand-300 hover:shadow-sm transition-all">
        <h2 class="font-bold text-gray-900">Simulador de financiamento</h2>
        <p class="text-sm text-gray-500 mt-1">SAC e PRICE com taxa fixa — parcela base, comparativo e tabela de amortização.</p>
        <span class="text-sm font-semibold text-brand-500 mt-2 inline-block">Simular →</span>
      </router-link>
      <router-link to="/ferramentas/custo-total" class="bg-white border border-gray-200 rounded-xl p-5 hover:border-brand-300 hover:shadow-sm transition-all">
        <h2 class="font-bold text-gray-900">Custo total de aquisição</h2>
        <p class="text-sm text-gray-500 mt-1">Preço + despesas de compra por estado de conhecimento, sem zerar o desconhecido.</p>
        <span class="text-sm font-semibold text-brand-500 mt-2 inline-block">Calcular →</span>
      </router-link>
      <router-link to="/ferramentas/viabilidade" class="bg-white border border-gray-200 rounded-xl p-5 hover:border-brand-300 hover:shadow-sm transition-all sm:col-span-2">
        <h2 class="font-bold text-gray-900">Viabilidade de revenda</h2>
        <p class="text-sm text-gray-500 mt-1">À vista ou financiada: lucro e caixa reconciliados, ROI, necessidade de caixa e três cenários, com relatório para impressão e JSON versionado.</p>
        <span class="text-sm font-semibold text-brand-500 mt-2 inline-block">Analisar →</span>
      </router-link>
    </div>
    <p class="text-xs text-gray-400 mt-6">Moradia, aluguel, TIR anualizada e análise documental ficam para avaliação posterior, com contrato próprio.</p>

    <section class="mt-8" aria-label="Guias relacionados">
      <h2 class="text-lg font-bold text-gray-900 mb-3">Guias relacionados</h2>
      <div class="grid sm:grid-cols-3 gap-3 text-sm">
        <router-link to="/guias/como-funciona-financiamento" class="block p-3 rounded-lg border border-gray-200 hover:border-brand-200 transition-all">
          <div class="font-medium text-gray-900">Como funciona o financiamento</div>
          <div class="text-xs text-gray-500 mt-0.5">→ Simulador de financiamento</div>
        </router-link>
        <router-link to="/guias/custo-total-compra" class="block p-3 rounded-lg border border-gray-200 hover:border-brand-200 transition-all">
          <div class="font-medium text-gray-900">Custo total de compra</div>
          <div class="text-xs text-gray-500 mt-0.5">→ Custo total de aquisição</div>
        </router-link>
        <router-link to="/guias/vale-a-pena-comprar-imovel-caixa" class="block p-3 rounded-lg border border-gray-200 hover:border-brand-200 transition-all">
          <div class="font-medium text-gray-900">Vale a pena?</div>
          <div class="text-xs text-gray-500 mt-0.5">→ Viabilidade de revenda</div>
        </router-link>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { useSeoHead, getToolSeo } from '@/composables/useSeoHead'
useSeoHead(() => getToolSeo('/ferramentas'))
</script>
