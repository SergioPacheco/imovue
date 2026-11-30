<template>
  <section class="bg-surface border border-gray-200 rounded-xl p-4 text-xs space-y-2" aria-label="Premissas do estudo">
    <h2 class="font-bold text-gray-900">Premissas do estudo</h2>
    <dl class="grid grid-cols-2 gap-2">
      <div v-for="[label, value] in entries" :key="label"><dt class="text-gray-500">{{ label }}</dt><dd>{{ value }}</dd></div>
    </dl>
    <p v-if="input.financiamento.input">Financiamento: {{ input.financiamento.input.system }} · {{ input.financiamento.input.termMonths }} meses · taxa (fração) {{ input.financiamento.input.rate.value }} · convenção {{ rateLabel }}. Parcela base sem seguros, tarifas e correção.</p>
    <ul class="list-disc pl-4">
      <li v-for="item in input.compra.aquisicao.itens" :key="item.id">{{ item.rotulo }}: {{ statusLabel(item.status) }} · {{ item.amountCents === null ? 'Sem valor informado' : formatCents(item.amountCents) }} · mês {{ item.period ?? 0 }} · fonte: {{ item.fonte }}<span v-if="item.rate"> · taxa {{ item.rate.value }} sobre o preço</span><span v-if="item.observacoes"> · {{ item.observacoes }}</span></li>
    </ul>
    <p>Calendário mensal: despesas e parcela antes da venda; quitação após a parcela do mês. Imposto é hipótese informada, sem cálculo tributário automático.</p>
  </section>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import type { ResaleInputDto } from '@/domain/investment/types'
import { formatCents } from '@/utils/format'
const props = defineProps<{ input: ResaleInputDto }>()
const statusLabel = (s: string) => ({ confirmed: 'confirmado', estimated: 'estimado', unknown: 'desconhecido', 'not-applicable': 'não aplicável' }[s] ?? s)
const rateLabel = computed(() => ({ 'effective-monthly': 'efetiva mensal', 'effective-annual': 'efetiva anual', 'nominal-annual': 'nominal anual, capitalização mensal' }[props.input.financiamento.input?.rate.kind ?? 'effective-monthly']))
const entries = computed(() => {
  const { compra: c, venda: v } = props.input
  return [['Preço de compra',formatCents(c.precoCents)],['Entrada / compra à vista',formatCents(c.entradaCents ?? c.precoCents)],['Reforma',`${formatCents(c.reformaCents)} no mês ${c.reformaMes}`],['Desocupação',`${formatCents(c.desocupacaoCents)} no mês ${c.desocupacaoMes}`],['Manutenção mensal',formatCents(c.manutencaoMensalCents)],['Encargos mensais',formatCents(c.encargosMensaisCents)],['Preço de venda',formatCents(v.precoCents)],['Mês da venda',String(v.mes)],['Despesas fixas de venda',formatCents(v.despesasFixasCents)],['Despesas percentuais de venda',`${Number(v.despesasPercentual)*100}%`],['Imposto informado',v.impostoCents === null ? 'Desconhecido' : formatCents(v.impostoCents)]]
})
</script>
