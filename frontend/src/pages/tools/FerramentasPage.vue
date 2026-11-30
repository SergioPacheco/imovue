<template>
  <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <p class="eyebrow">Sem login</p>
    <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-1">Ferramentas</h1>
    <p class="text-sm text-gray-500 mt-1">Simulações educativas. Resultados não são proposta bancária nem recomendação de investimento.</p>
    <div class="grid sm:grid-cols-2 gap-4 mt-6">
      <router-link to="/ferramentas/financiamento" class="group bg-surface border border-gray-200 rounded-2xl p-5 hover:border-brand-300 hover:shadow-md transition-all">
        <span class="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center mb-3"><AppIcon name="bank" class="w-5 h-5" /></span>
        <h2 class="font-bold text-gray-900">Simulador de financiamento</h2>
        <p class="text-sm text-gray-500 mt-1">SAC e PRICE com taxa fixa — parcela base, comparativo e tabela de amortização.</p>
        <span class="text-sm font-semibold text-brand-600 mt-2 inline-flex items-center gap-1">Simular <AppIcon name="arrow-right" class="w-4 h-4 transition-transform group-hover:translate-x-0.5" /></span>
      </router-link>
      <router-link to="/ferramentas/custo-total" class="group bg-surface border border-gray-200 rounded-2xl p-5 hover:border-brand-300 hover:shadow-md transition-all">
        <span class="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center mb-3"><AppIcon name="calculator" class="w-5 h-5" /></span>
        <h2 class="font-bold text-gray-900">Custo total de aquisição</h2>
        <p class="text-sm text-gray-500 mt-1">Preço + despesas de compra por estado de conhecimento, sem zerar o desconhecido.</p>
        <span class="text-sm font-semibold text-brand-600 mt-2 inline-flex items-center gap-1">Calcular <AppIcon name="arrow-right" class="w-4 h-4 transition-transform group-hover:translate-x-0.5" /></span>
      </router-link>
      <router-link to="/ferramentas/viabilidade" class="group bg-surface border border-gray-200 rounded-2xl p-5 hover:border-brand-300 hover:shadow-md transition-all sm:col-span-2">
        <span class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3"><AppIcon name="chart" class="w-5 h-5" /></span>
        <h2 class="font-bold text-gray-900">Viabilidade de revenda</h2>
        <p class="text-sm text-gray-500 mt-1">À vista ou financiada: lucro e caixa reconciliados, ROI, TIR, necessidade de caixa e três cenários, com relatório para impressão e JSON versionado.</p>
        <span class="text-sm font-semibold text-brand-600 mt-2 inline-flex items-center gap-1">Analisar <AppIcon name="arrow-right" class="w-4 h-4 transition-transform group-hover:translate-x-0.5" /></span>
      </router-link>
      <router-link to="/ferramentas/viabilidade?modo=lance" class="group bg-surface border border-gray-200 rounded-2xl p-5 hover:border-brand-300 hover:shadow-md transition-all sm:col-span-2">
        <span class="w-10 h-10 rounded-xl bg-orange-50 text-orange-700 flex items-center justify-center mb-3"><AppIcon name="target" class="w-5 h-5" /></span>
        <h2 class="font-bold text-gray-900">Lance máximo</h2>
        <p class="text-sm text-gray-500 mt-1">Teto de compra com retorno mínimo, dado o preço de saída pretendido e os custos. Simulação, sem garantia.</p>
        <span class="text-sm font-semibold text-brand-600 mt-2 inline-flex items-center gap-1">Calcular <AppIcon name="arrow-right" class="w-4 h-4 transition-transform group-hover:translate-x-0.5" /></span>
      </router-link>
    </div>
    <p class="text-xs text-gray-400 mt-6">Moradia, aluguel, TIR anualizada e análise documental ficam para avaliação posterior, com contrato próprio.</p>

    <section class="mt-8" aria-label="Guias relacionados">
      <h2 class="text-lg font-bold text-gray-900 mb-3">Guias relacionados</h2>
      <div class="grid sm:grid-cols-3 gap-3 text-sm">
        <router-link to="/guias/como-funciona-financiamento" class="block p-4 rounded-2xl border border-gray-200 hover:border-brand-200 hover:shadow-sm transition-all">
          <div class="font-medium text-gray-900">Como funciona o financiamento</div>
          <div class="text-xs text-gray-500 mt-0.5">Simulador de financiamento</div>
        </router-link>
        <router-link to="/guias/custo-total-compra" class="block p-4 rounded-2xl border border-gray-200 hover:border-brand-200 hover:shadow-sm transition-all">
          <div class="font-medium text-gray-900">Custo total de compra</div>
          <div class="text-xs text-gray-500 mt-0.5">Custo total de aquisição</div>
        </router-link>
        <router-link to="/guias/vale-a-pena-comprar-imovel-caixa" class="block p-4 rounded-2xl border border-gray-200 hover:border-brand-200 hover:shadow-sm transition-all">
          <div class="font-medium text-gray-900">Vale a pena?</div>
          <div class="text-xs text-gray-500 mt-0.5">Viabilidade de revenda</div>
        </router-link>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { useSeoHead, getToolSeo } from '@/composables/useSeoHead'
import AppIcon from '@/components/AppIcon.vue'
useSeoHead(() => getToolSeo('/ferramentas'))
</script>
