<template>
  <div class="space-y-4">
    <p v-if="prefill?.priceCents" class="text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2" role="status">
      Preço pré-preenchido do anúncio {{ prefill.propertyId }}/{{ prefill.uf }} (editável — sua edição é hipótese sua, não altera o catálogo).
    </p>
    <div>
      <label class="block text-xs font-medium text-gray-500 mb-1" for="fin-preco">Preço do imóvel (R$)</label>
      <input id="fin-preco" :value="form.priceBRL" @input="update('priceBRL', ($event.target as HTMLInputElement).value)"
        inputmode="decimal" placeholder="Ex.: 250000.50" class="input-field" />
      <p v-if="errorFor('priceBRL')" class="text-xs text-red-600 mt-1" role="alert">{{ errorFor('priceBRL') }}</p>
    </div>
    <div>
      <label class="block text-xs font-medium text-gray-500 mb-1" for="fin-entrada">Entrada (R$)</label>
      <input id="fin-entrada" :value="form.downBRL" @input="update('downBRL', ($event.target as HTMLInputElement).value)"
        inputmode="decimal" placeholder="Ex.: 50000" class="input-field" />
      <p v-if="errorFor('downBRL')" class="text-xs text-red-600 mt-1" role="alert">{{ errorFor('downBRL') }}</p>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <div>
        <label class="block text-xs font-medium text-gray-500 mb-1" for="fin-taxakind">Convenção da taxa</label>
        <select id="fin-taxakind" :value="form.rateKind" @change="update('rateKind', ($event.target as HTMLSelectElement).value)" class="input-field">
          <option value="effective-monthly">Efetiva mensal</option>
          <option value="effective-annual">Efetiva anual</option>
          <option value="nominal-annual">Nominal anual (cap. mensal)</option>
        </select>
      </div>
      <div>
        <label class="block text-xs font-medium text-gray-500 mb-1" for="fin-taxa">Taxa (% na UI)</label>
        <input id="fin-taxa" :value="form.ratePercent" @input="update('ratePercent', ($event.target as HTMLInputElement).value)"
          inputmode="decimal" placeholder="Ex.: 0.9" class="input-field" />
      </div>
    </div>
    <p v-if="errorFor('ratePercent')" class="text-xs text-red-600 -mt-2" role="alert">{{ errorFor('ratePercent') }}</p>
    <div class="grid grid-cols-2 gap-3">
      <div>
        <label class="block text-xs font-medium text-gray-500 mb-1" for="fin-prazo">Prazo (meses)</label>
        <input id="fin-prazo" :value="form.termMonths" @input="update('termMonths', ($event.target as HTMLInputElement).value)"
          inputmode="numeric" placeholder="Ex.: 360" class="input-field" />
        <p v-if="errorFor('termMonths')" class="text-xs text-red-600 mt-1" role="alert">{{ errorFor('termMonths') }}</p>
      </div>
      <div>
        <span class="block text-xs font-medium text-gray-500 mb-1" id="fin-sistema-label">Sistema</span>
        <div class="flex gap-1" role="group" aria-labelledby="fin-sistema-label">
          <button type="button" @click="update('system', 'SAC')" :aria-pressed="form.system === 'SAC'"
            class="view-btn flex-1" :class="{ 'view-btn-active': form.system === 'SAC' }">SAC</button>
          <button type="button" @click="update('system', 'PRICE')" :aria-pressed="form.system === 'PRICE'"
            class="view-btn flex-1" :class="{ 'view-btn-active': form.system === 'PRICE' }">PRICE</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PropertySnapshotRef } from '@/domain/property/propertyAdapter'
import type { FinancingFormState, ValidationError } from '@/domain/financing/validation'

const props = defineProps<{
  form: FinancingFormState
  errors: ValidationError[]
  prefill: PropertySnapshotRef | null
}>()
const emit = defineEmits<{ (e: 'change', patch: Partial<FinancingFormState>): void }>()

function update<K extends keyof FinancingFormState>(key: K, value: string) {
  emit('change', { [key]: value } as Partial<FinancingFormState>)
}

function errorFor(field: string): string {
  return props.errors.find(e => e.field === field)?.message ?? ''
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
