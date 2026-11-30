<template>
  <div class="space-y-4">
    <div class="grid grid-cols-2 gap-3">
      <div class="bg-surface rounded-xl border border-gray-200 p-4 text-center">
        <div class="text-lg font-bold text-gray-900">{{ formatCents(first?.basePaymentCents) }}</div>
        <div class="text-xs text-gray-500">1ª parcela (base)</div>
      </div>
      <div class="bg-surface rounded-xl border border-gray-200 p-4 text-center">
        <div class="text-lg font-bold text-gray-900">{{ formatCents(last?.basePaymentCents) }}</div>
        <div class="text-xs text-gray-500">Última parcela (base)</div>
      </div>
      <div class="bg-surface rounded-xl border border-gray-200 p-4 text-center">
        <div class="text-lg font-bold text-orange-600">{{ formatCents(result.totalInterestCents) }}</div>
        <div class="text-xs text-gray-500">Juros totais</div>
      </div>
      <div class="bg-surface rounded-xl border border-gray-200 p-4 text-center">
        <div class="text-lg font-bold text-gray-900">{{ formatCents(result.totalBasePaymentsCents) }}</div>
        <div class="text-xs text-gray-500">Total das parcelas base</div>
      </div>
    </div>

    <div class="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800 leading-relaxed">
      <strong>Parcela base, não prestação contratual.</strong>
      Exclui seguros, tarifas, correção monetária, elegibilidade bancária e CET. Não é proposta da Caixa.
    </div>

    <div v-if="result.warnings.length" class="bg-yellow-50 border border-yellow-200 rounded-xl p-4" role="status">
      <h3 class="text-sm font-semibold text-yellow-800 mb-1">Avisos do cálculo</h3>
      <ul class="text-xs text-yellow-800 space-y-1 list-disc pl-4">
        <li v-for="(w, i) in result.warnings" :key="i">{{ w }}</li>
      </ul>
    </div>

    <div class="bg-surface rounded-xl border border-gray-200 p-4">
      <h3 class="text-sm font-semibold text-gray-900 mb-2">Premissas e versões</h3>
      <ul class="text-xs text-gray-600 space-y-1 list-disc pl-4">
        <li>Financiado: {{ formatCents(result.principalCents) }} (preço {{ formatCents(priceCents) }} − entrada {{ formatCents(downCents) }})</li>
        <li>Taxa mensal efetiva: {{ monthlyDisplay }} (convenção informada; valor interno em precisão total)</li>
        <li v-for="(a, i) in result.assumptions" :key="i">{{ a }}</li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { FinancingResultDto } from '@/domain/financing/types'
import { formatCents, fractionToPercentDisplay } from '@/utils/format'

const props = defineProps<{
  result: FinancingResultDto
  priceCents: string
  downCents: string
}>()

const first = computed(() => props.result.installments[0] ?? null)
const last = computed(() => props.result.installments[props.result.installments.length - 1] ?? null)
const monthlyDisplay = computed(() => fractionToPercentDisplay(props.result.effectiveMonthlyRate))
</script>
