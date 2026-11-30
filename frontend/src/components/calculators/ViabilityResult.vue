<template>
  <div class="space-y-4">
    <div class="grid grid-cols-2 gap-3">
      <div class="rounded-xl border p-4 text-center" :class="negativo ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-surface'">
        <div class="text-lg font-bold" :class="negativo ? 'text-red-700' : 'text-gray-900'">{{ formatCents(result.metrics.resultadoCaixaCents) }}</div>
        <div class="text-xs text-gray-500">Resultado de caixa (= lucro econômico)</div>
      </div>
      <div class="bg-surface rounded-xl border border-gray-200 p-4 text-center">
        <div class="text-lg font-bold text-gray-900">{{ formatBp(result.metrics.roiBp) }}</div>
        <div class="text-xs text-gray-500">ROI no período (denominador: {{ formatCents(result.metrics.saidasCapitalCents) }})</div>
      </div>
      <div class="bg-surface rounded-xl border border-gray-200 p-4 text-center">
        <div class="text-lg font-bold text-gray-900">{{ formatCents(result.metrics.necessidadeMaximaCents) }}</div>
        <div class="text-xs text-gray-500">Necessidade máxima de caixa</div>
      </div>
      <div class="bg-surface rounded-xl border border-gray-200 p-4 text-center">
        <div class="text-lg font-bold text-gray-900">{{ result.metrics.pontoEquilibrioCents ? formatCents(result.metrics.pontoEquilibrioCents) : '—' }}</div>
        <div class="text-xs text-gray-500">Ponto de equilíbrio (venda)</div>
      </div>
    </div>
    <p class="text-xs text-gray-500">
      TIR mensal: {{ tirDisplay(result.metrics.tirMensal) }} · anualizada: {{ tirDisplay(result.metrics.tirAnualizada) }}
      <span class="text-gray-400">(— quando sem raiz; não substitui custo de oportunidade)</span>
    </p>

    <div v-if="result.parcial" class="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800" role="status">
      <strong>Resultado parcial:</strong> {{ result.desconhecidos.join(', ') }}. Sem rótulo de aprovação ou meta atingida.
    </div>
    <div v-if="result.warnings.length" class="bg-yellow-50 border border-yellow-200 rounded-xl p-4" role="status">
      <ul class="text-xs text-yellow-800 space-y-1 list-disc pl-4">
        <li v-for="(w, i) in result.warnings" :key="i">{{ w }}</li>
      </ul>
    </div>

    <div class="bg-surface rounded-xl border border-gray-200 p-4">
      <h3 class="text-sm font-semibold text-gray-900 mb-2">Composição reconciliada</h3>
      <dl class="text-xs text-gray-600 space-y-1">
        <div class="flex justify-between"><dt>Receita líquida de venda</dt><dd class="font-medium">{{ formatCents(result.metrics.receitaLiquidaCents) }}</dd></div>
        <div class="flex justify-between"><dt>Custo econômico</dt><dd class="font-medium">{{ formatCents(result.metrics.custoEconomicoCents) }}</dd></div>
        <div class="flex justify-between"><dt>Desembolso inicial (t = 0)</dt><dd class="font-medium">{{ formatCents(result.metrics.desembolsoInicialCents) }}</dd></div>
        <div class="flex justify-between"><dt>Parcelas pagas ({{ result.parcelasPagas }}) · juros</dt><dd class="font-medium">{{ formatCents(result.jurosPagosCents) }}</dd></div>
        <div class="flex justify-between"><dt>Amortização paga · saldo na venda</dt><dd class="font-medium">{{ formatCents(result.amortizacaoPagaCents) }} · {{ formatCents(result.saldoNaVendaCents) }}</dd></div>
        <div v-if="aporte" class="flex justify-between text-red-700"><dt>Aporte adicional de fechamento</dt><dd class="font-bold">{{ formatCents(result.metrics.aporteFechamentoCents) }}</dd></div>
        <div class="flex justify-between"><dt>Margem sobre preço bruto</dt><dd class="font-medium">{{ formatBp(result.metrics.margemBp) }}</dd></div>
      </dl>
      <p class="text-[11px] text-gray-400 mt-2">{{ result.metrics.pontoEquilibrioNota }}</p>
    </div>

    <div class="bg-surface rounded-xl border border-gray-200 p-4">
      <h3 class="text-sm font-semibold text-gray-900 mb-2">Premissas e versões</h3>
      <ul class="text-xs text-gray-600 space-y-1 list-disc pl-4">
        <li v-for="(a, i) in result.assumptions" :key="i">{{ a }}</li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ResaleResultDto } from '@/domain/investment/types'
import { formatBp, formatCents, fractionToPercentDisplay } from '@/utils/format'

const props = defineProps<{ result: ResaleResultDto }>()
const negativo = computed(() => BigInt(props.result.metrics.resultadoCaixaCents) < 0n)
const aporte = computed(() => BigInt(props.result.metrics.aporteFechamentoCents) > 0n)

function tirDisplay(frac: string | null): string {
  return frac === null ? '—' : fractionToPercentDisplay(frac)
}
</script>
