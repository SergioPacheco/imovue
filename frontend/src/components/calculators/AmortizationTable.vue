<template>
  <div class="bg-surface rounded-xl border border-gray-200 overflow-hidden">
    <div class="overflow-x-auto">
      <table class="w-full text-xs">
        <thead>
          <tr class="bg-gray-50 text-gray-500 text-left">
            <th class="px-3 py-2 font-medium">Parcela</th>
            <th class="px-3 py-2 font-medium text-right">Juros</th>
            <th class="px-3 py-2 font-medium text-right">Amortização</th>
            <th class="px-3 py-2 font-medium text-right">Prestação base</th>
            <th class="px-3 py-2 font-medium text-right">Saldo</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(inst, idx) in installments" :key="inst.number" class="border-t border-gray-100" :class="{ 'print-row-only': idx < (pageNum - 1) * PAGE_SIZE || idx >= pageNum * PAGE_SIZE }">
            <td class="px-3 py-1.5">{{ inst.number }}</td>
            <td class="px-3 py-1.5 text-right">{{ formatCents(inst.interestCents) }}</td>
            <td class="px-3 py-1.5 text-right">{{ formatCents(inst.principalCents) }}</td>
            <td class="px-3 py-1.5 text-right font-medium">{{ formatCents(inst.basePaymentCents) }}</td>
            <td class="px-3 py-1.5 text-right text-gray-500">{{ formatCents(inst.remainingBalanceCents) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="pages > 1" class="flex items-center justify-between px-3 py-2 border-t border-gray-100 text-xs no-print">
      <button @click="pageNum--" :disabled="pageNum <= 1" class="link-btn disabled:opacity-40">← Anterior</button>
      <span class="text-gray-500">Página {{ pageNum }} de {{ pages }}</span>
      <button @click="pageNum++" :disabled="pageNum >= pages" class="link-btn disabled:opacity-40">Próxima →</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { InstallmentDto } from '@/domain/financing/types'
import { formatCents } from '@/utils/format'

const props = defineProps<{ installments: InstallmentDto[] }>()
const PAGE_SIZE = 60
const pageNum = ref(1)
const pages = computed(() => Math.max(1, Math.ceil(props.installments.length / PAGE_SIZE)))
const page = computed(() => props.installments.slice((pageNum.value - 1) * PAGE_SIZE, pageNum.value * PAGE_SIZE))
watch(() => props.installments, () => { pageNum.value = 1 })
</script>

<style>
.link-btn {
  font-size: 12px;
  font-weight: 600;
  color: #2563eb;
}
.link-btn:hover { text-decoration: underline; }
</style>
