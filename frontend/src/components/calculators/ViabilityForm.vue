<template>
  <div class="space-y-5">
    <!-- Preço e compra -->
    <section class="bg-white rounded-xl border border-gray-200 p-4" aria-label="Preço e compra">
      <h2 class="text-sm font-bold text-gray-900 mb-3">Preço e compra</h2>
      <p v-if="prefill" class="text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 mb-3" role="status">
        Anúncio {{ prefill.propertyId }}/{{ prefill.uf }} pré-preenchido (editável).
      </p>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-preco">Preço de compra (R$)</label>
          <input id="via-preco" :value="model.precoBRL" @input="patch({ precoBRL: val($event) })" inputmode="decimal" class="input-field" />
        </div>
        <div>
          <span class="block text-xs font-medium text-gray-500 mb-1">Modalidade</span>
          <div class="flex gap-1" role="group" aria-label="Modalidade de compra">
            <button type="button" @click="patch({ modoCompra: 'financiada' })" :aria-pressed="model.modoCompra === 'financiada'" class="view-btn flex-1" :class="{ 'view-btn-active': model.modoCompra === 'financiada' }">Financiada</button>
            <button type="button" @click="patch({ modoCompra: 'vista' })" :aria-pressed="model.modoCompra === 'vista'" class="view-btn flex-1" :class="{ 'view-btn-active': model.modoCompra === 'vista' }">À vista</button>
          </div>
        </div>
      </div>
      <div v-if="model.modoCompra === 'financiada'" class="mt-3">
        <label class="block text-xs font-medium text-gray-500 mb-1" for="via-entrada">Entrada (R$)</label>
        <input id="via-entrada" :value="model.entradaBRL" @input="patch({ entradaBRL: val($event) })" inputmode="decimal" placeholder="0 = sem entrada" class="input-field" />
      </div>
    </section>

    <!-- Despesas de aquisição -->
    <section class="bg-gray-50 rounded-xl border border-gray-200 p-4" aria-label="Despesas de aquisição">
      <h2 class="text-sm font-bold text-gray-900 mb-1">Despesas de aquisição</h2>
      <p class="text-[11px] text-gray-500 mb-3">Núcleo compartilhado com a ferramenta de custo total. Reforma/desocupação com valor vão para a viabilidade (mês alocado), não aqui.</p>
      <AcquisitionCosts :items="model.acqItems" :preco-cents="precoCents" :errors="acqErrors" @change="patch({ acqItems: $event })" />
      <button v-if="hasAcquisitionSaved" @click="$emit('import-acquisition')" class="text-xs font-semibold text-brand-500 hover:text-brand-600 mt-2">↩ Usar Custo total salvo neste navegador</button>
    </section>

    <!-- Reforma, desocupação, mensais -->
    <section class="bg-white rounded-xl border border-gray-200 p-4" aria-label="Reforma e custos mensais">
      <h2 class="text-sm font-bold text-gray-900 mb-3">Reforma, desocupação e mensais</h2>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-reforma">Reforma (R$)</label>
          <input id="via-reforma" :value="model.reformaBRL" @input="patch({ reformaBRL: val($event) })" inputmode="decimal" class="input-field" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-reformames">Mês da reforma (0 = na compra)</label>
          <input id="via-reformames" :value="model.reformaMes" @input="patch({ reformaMes: val($event) })" inputmode="numeric" class="input-field" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-desoc">Desocupação (R$)</label>
          <input id="via-desoc" :value="model.desocBRL" @input="patch({ desocBRL: val($event) })" inputmode="decimal" class="input-field" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-desocmes">Mês da desocupação</label>
          <input id="via-desocmes" :value="model.desocMes" @input="patch({ desocMes: val($event) })" inputmode="numeric" class="input-field" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-manut">Manutenção mensal (R$)</label>
          <input id="via-manut" :value="model.manutBRL" @input="patch({ manutBRL: val($event) })" inputmode="decimal" class="input-field" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-encargos">Seguros/tarifas mensais (R$, hipótese manual)</label>
          <input id="via-encargos" :value="model.encargosBRL" @input="patch({ encargosBRL: val($event) })" inputmode="decimal" class="input-field" />
        </div>
      </div>
    </section>

    <!-- Financiamento -->
    <section v-if="model.modoCompra === 'financiada'" class="bg-white rounded-xl border border-gray-200 p-4" aria-label="Financiamento">
      <h2 class="text-sm font-bold text-gray-900 mb-3">Financiamento <span class="font-normal text-gray-400">(taxa fixa, parcela base)</span></h2>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-taxakind">Convenção</label>
          <select id="via-taxakind" :value="model.finRateKind" @change="patch({ finRateKind: (val($event) as typeof model.finRateKind) })" class="input-field">
            <option value="effective-monthly">Efetiva mensal</option>
            <option value="effective-annual">Efetiva anual</option>
            <option value="nominal-annual">Nominal anual (cap. mensal)</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-taxa">Taxa (% na UI)</label>
          <input id="via-taxa" :value="model.finRatePercent" @input="patch({ finRatePercent: val($event) })" inputmode="decimal" class="input-field" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-prazo">Prazo (meses)</label>
          <input id="via-prazo" :value="model.finTerm" @input="patch({ finTerm: val($event) })" inputmode="numeric" class="input-field" />
        </div>
        <div>
          <span class="block text-xs font-medium text-gray-500 mb-1">Sistema</span>
          <div class="flex gap-1" role="group" aria-label="Sistema de amortização">
            <button type="button" @click="patch({ finSystem: 'SAC' })" :aria-pressed="model.finSystem === 'SAC'" class="view-btn flex-1" :class="{ 'view-btn-active': model.finSystem === 'SAC' }">SAC</button>
            <button type="button" @click="patch({ finSystem: 'PRICE' })" :aria-pressed="model.finSystem === 'PRICE'" class="view-btn flex-1" :class="{ 'view-btn-active': model.finSystem === 'PRICE' }">PRICE</button>
          </div>
        </div>
      </div>
    </section>

    <!-- Revenda -->
    <section class="bg-white rounded-xl border border-gray-200 p-4" aria-label="Revenda">
      <h2 class="text-sm font-bold text-gray-900 mb-3">Revenda</h2>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-venda">Preço de venda (R$)</label>
          <input id="via-venda" :value="model.vendaBRL" @input="patch({ vendaBRL: val($event) })" inputmode="decimal" class="input-field" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-mes">Mês da venda (1–600)</label>
          <input id="via-mes" :value="model.vendaMes" @input="patch({ vendaMes: val($event) })" inputmode="numeric" class="input-field" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-despfix">Despesas fixas de venda (R$)</label>
          <input id="via-despfix" :value="model.despFixBRL" @input="patch({ despFixBRL: val($event) })" inputmode="decimal" class="input-field" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-desppct">Despesas % sobre venda (ex.: 6)</label>
          <input id="via-desppct" :value="model.despPct" @input="patch({ despPct: val($event) })" inputmode="decimal" class="input-field" />
        </div>
      </div>
      <div class="mt-3">
        <label class="flex items-center gap-2 text-xs text-gray-600">
          <input type="checkbox" :checked="model.impostoDesconhecido" @change="patch({ impostoDesconhecido: ($event.target as HTMLInputElement).checked })" class="accent-blue-600" />
          Imposto sobre ganho desconhecido (resultado parcial)
        </label>
        <div v-if="!model.impostoDesconhecido" class="mt-2">
          <label class="block text-xs font-medium text-gray-500 mb-1" for="via-imposto">Imposto informado (R$ — hipótese sua, não cálculo tributário)</label>
          <input id="via-imposto" :value="model.impostoBRL" @input="patch({ impostoBRL: val($event) })" inputmode="decimal" class="input-field" />
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import AcquisitionCosts from '@/components/calculators/AcquisitionCosts.vue'
import type { PropertySnapshotRef } from '@/domain/property/propertyAdapter'
import type { ViabilityFormModel } from '@/domain/investment/formState'

defineProps<{
  model: ViabilityFormModel
  acqErrors: { field: string; message: string }[]
  prefill: PropertySnapshotRef | null
  precoCents: string
  hasAcquisitionSaved: boolean
}>()
const emit = defineEmits<{
  (e: 'update', patch: Partial<ViabilityFormModel>): void
  (e: 'import-acquisition'): void
}>()

function val(event: Event): string {
  return (event.target as HTMLInputElement).value
}
function patch(p: Partial<ViabilityFormModel>) {
  emit('update', p)
}
</script>

<style>
.view-btn {
  font-size: 12px;
  font-weight: 600;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
  color: #4b5563;
  background: white;
}
.view-btn-active {
  background: #1d4ed8;
  border-color: #1d4ed8;
  color: white;
}
</style>
