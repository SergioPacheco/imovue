<template>
  <div class="bg-surface rounded-xl border border-gray-200 overflow-hidden">
    <div class="overflow-x-auto">
      <table class="w-full text-xs">
        <thead>
          <tr class="bg-gray-50 text-gray-500 text-left">
            <th class="px-3 py-2 font-medium">Métrica</th>
            <th v-for="o in outcomes" :key="o.def.id" class="px-3 py-2 font-medium text-right">{{ o.def.rotulo }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.label" class="border-t border-gray-100">
            <td class="px-3 py-1.5 text-gray-500">{{ row.label }}</td>
            <td v-for="o in outcomes" :key="o.def.id" class="px-3 py-1.5 text-right font-medium"
              :class="row.negative?.(o) ? 'text-red-700' : 'text-gray-900'">
              {{ o.result ? row.value(o) : '—' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-for="o in outcomes.filter(o => o.diferencas.length)" :key="o.def.id" class="px-3 py-2 border-t border-gray-100 text-[11px] text-gray-500">
      <strong>{{ o.def.rotulo }} ≠ base:</strong>
      {{ o.diferencas.map(d => `${d.campo}: ${curto(d.base)} → ${curto(d.cenario)}`).join(' · ') }}
    </div>
    <p v-for="o in outcomes.filter(o => o.error)" :key="o.def.id" class="px-3 py-2 text-xs text-red-700" role="alert">
      {{ o.def.rotulo }}: {{ o.error }}
    </p>
  </div>
</template>

<script setup lang="ts">
import type { ScenarioOutcome } from '@/domain/investment/saleScenarios'
import { formatBp, formatCents, fractionToPercentDisplay } from '@/utils/format'

defineProps<{ outcomes: ScenarioOutcome[] }>()

function curto(v: string): string {
  if (/^\d+$/.test(v) && v.length > 4) return formatCents(v)
  return v.length > 24 ? `${v.slice(0, 24)}…` : v
}

interface MetricRow {
  label: string
  value: (o: ScenarioOutcome) => string
  negative?: (o: ScenarioOutcome) => boolean
}

const rows: MetricRow[] = [
  { label: 'Resultado de caixa', value: (o: ScenarioOutcome) => formatCents(o.result!.metrics.resultadoCaixaCents), negative: (o: ScenarioOutcome) => BigInt(o.result!.metrics.resultadoCaixaCents) < 0n },
  { label: 'ROI no período', value: (o: ScenarioOutcome) => formatBp(o.result!.metrics.roiBp) },
  { label: 'TIR mensal / anualizada', value: (o: ScenarioOutcome) => o.result!.metrics.tirMensal ? `${fractionToPercentDisplay(o.result!.metrics.tirMensal)} / ${fractionToPercentDisplay(o.result!.metrics.tirAnualizada ?? '0')}` : '—' },
  { label: 'Receita líquida', value: (o: ScenarioOutcome) => formatCents(o.result!.metrics.receitaLiquidaCents) },
  { label: 'Custo econômico', value: (o: ScenarioOutcome) => formatCents(o.result!.metrics.custoEconomicoCents) },
  { label: 'Desembolso inicial', value: (o: ScenarioOutcome) => formatCents(o.result!.metrics.desembolsoInicialCents) },
  { label: 'Necessidade máx. de caixa', value: (o: ScenarioOutcome) => formatCents(o.result!.metrics.necessidadeMaximaCents) },
  { label: 'Aporte de fechamento', value: (o: ScenarioOutcome) => formatCents(o.result!.metrics.aporteFechamentoCents), negative: (o: ScenarioOutcome) => BigInt(o.result!.metrics.aporteFechamentoCents) > 0n },
  { label: 'Ponto de equilíbrio', value: (o: ScenarioOutcome) => o.result!.metrics.pontoEquilibrioCents ? formatCents(o.result!.metrics.pontoEquilibrioCents) : '—' },
]
</script>
