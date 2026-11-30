<template>
  <div class="space-y-3">
    <div v-for="(item, idx) in items" :key="item.id" class="bg-surface rounded-xl border border-gray-200 p-3">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <p class="text-sm font-semibold text-gray-900">{{ item.rotulo }}</p>
          <p class="text-[11px] text-gray-400">{{ item.categoria }} · fonte: {{ item.fonte }}</p>
        </div>
        <select :value="item.status" @change="setStatus(item.id, ($event.target as HTMLSelectElement).value)"
          class="text-xs border border-gray-200 rounded px-2 py-1" :aria-label="`Estado de ${item.rotulo}`">
          <option value="confirmed">Confirmado</option>
          <option value="estimated">Estimado</option>
          <option value="unknown">Desconhecido</option>
          <option value="not-applicable">Não aplicável</option>
        </select>
      </div>

      <div v-if="item.status === 'confirmed' || item.status === 'estimated'" class="grid grid-cols-2 gap-2 mt-2">
        <div>
          <label class="block text-[11px] text-gray-500 mb-0.5">Modo de entrada</label>
          <div class="flex gap-1">
            <button type="button" @click="setMode(item.id, 'valor')" :aria-pressed="!item.rate"
              class="view-btn" :class="{ 'view-btn-active': !item.rate }">Valor</button>
            <button type="button" @click="setMode(item.id, 'taxa')" :aria-pressed="!!item.rate"
              class="view-btn" :class="{ 'view-btn-active': !!item.rate }">Taxa %</button>
          </div>
        </div>
        <div v-if="!item.rate">
          <label class="block text-[11px] text-gray-500 mb-0.5">Valor (R$)</label>
          <input :value="amountDrafts[item.id] ?? centsToBRL(item.amountCents)" @input="setAmount(item.id, ($event.target as HTMLInputElement).value)"
            inputmode="decimal" placeholder="0.00" class="input-field text-xs" />
        </div>
        <div v-else>
          <label class="block text-[11px] text-gray-500 mb-0.5">Taxa sobre o preço (%)</label>
          <input :value="rateDrafts[item.id] ?? rateToPercent(item.rate?.value)" @input="setRate(item.id, ($event.target as HTMLInputElement).value)"
            inputmode="decimal" placeholder="Ex.: 3" class="input-field text-xs" />
          <p class="text-[11px] text-gray-500 mt-0.5">Derivado: {{ formatCents(derived(item)) }} (base: preço)</p>
        </div>
      </div>
      <label v-if="item.status === 'confirmed' || item.status === 'estimated'" class="block text-[11px] text-gray-500 mt-2">Mês do desembolso (0 = compra)
        <input :value="item.period ?? 0" @input="setPeriod(item.id, ($event.target as HTMLInputElement).value)" type="number" min="0" max="600" :aria-label="`Mês de desembolso de ${item.rotulo}`" class="input-field text-xs mt-1" />
      </label>
      <p v-else class="text-[11px] mt-2" :class="item.status === 'unknown' ? 'text-amber-700' : 'text-gray-400'">
        {{ item.status === 'unknown' ? 'Desconhecido — o subtotal pode estar subestimado.' : 'Não aplicável a este caso.' }}
      </p>

      <p v-if="item.observacoes" class="text-[11px] text-gray-400 mt-1">{{ item.observacoes }}</p>
      <p v-if="errorFor(idx)" class="text-xs text-red-600 mt-1" role="alert">{{ errorFor(idx) }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive } from 'vue'
import type { AcquisitionItem } from '@/domain/acquisition/acquisitionCosts'
import { formatCents } from '@/utils/format'

const props = defineProps<{
  items: AcquisitionItem[]
  precoCents: string
  errors: { field: string; message: string }[]
}>()
const emit = defineEmits<{
  (e: 'change', items: AcquisitionItem[]): void
}>()
const amountDrafts = reactive<Record<string, string>>({})
const rateDrafts = reactive<Record<string, string>>({})

function clone(): AcquisitionItem[] {
  return JSON.parse(JSON.stringify(props.items)) as AcquisitionItem[]
}

function setStatus(id: string, status: string) {
  const next = clone()
  const item = next.find(i => i.id === id)
  if (!item) return
  item.status = status as AcquisitionItem['status']
  delete amountDrafts[id]
  delete rateDrafts[id]
  if (status === 'unknown' || status === 'not-applicable') {
    item.amountCents = null
    if (status === 'not-applicable') item.rate = null
  } else item.fonte = 'informado pelo usuário'
  emit('change', next)
}

function setMode(id: string, mode: 'valor' | 'taxa') {
  const next = clone()
  const item = next.find(i => i.id === id)
  if (!item) return
  if (mode === 'taxa') {
    item.rate = { value: '', base: 'preco' }
    item.status = 'estimated'
    item.amountCents = ''
  } else {
    item.rate = null
    item.amountCents = null
  }
  delete amountDrafts[id]
  delete rateDrafts[id]
  emit('change', next)
}

function derive(all: AcquisitionItem[], item: AcquisitionItem): string {
  if (!item.rate) return item.amountCents ?? '0'
  try {
    const preco = BigInt(props.precoCents)
    const match = /^(\d+)(?:\.(\d{1,12}))?$/.exec(item.rate.value.trim())
    if (!match) return '0'
    const num = BigInt(match[1] + (match[2] ?? ''))
    const den = 10n ** BigInt((match[2] ?? '').length)
    const q = (preco * num) / den
    return (((preco * num) % den) * 2n >= den ? q + 1n : q).toString()
  } catch {
    return '0'
  }
}

function derived(item: AcquisitionItem): string {
  return derive(props.items, item)
}

function centsToBRL(amount: string | null): string {
  if (amount == null || !/^\d+$/.test(amount)) return ''
  const padded = amount.padStart(3, '0')
  return `${padded.slice(0, -2)}.${padded.slice(-2)}`.replace(/^0+(?=\d)/, '')
}

function brlToCents(raw: string): string | null {
  const v = raw.trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(v)) return null
  const [int, frac = ''] = v.split('.')
  return (BigInt(int) * 100n + BigInt(frac.padEnd(2, '0'))).toString()
}

function rateToPercent(rate?: string): string {
  // Somente exibição no campo; o valor exato permanece em item.rate.
  if (!rate || !/^\d+(?:\.\d+)?$/.test(rate)) return ''
  return (Number(rate) * 100).toLocaleString('en-US', { maximumFractionDigits: 10, useGrouping: false })
}

function percentToRate(raw: string): string | null {
  const v = raw.trim()
  if (!/^\d+(?:\.\d{1,10})?$/.test(v)) return null
  const [int, frac = ''] = v.split('.')
  const digits = ((int + frac).replace(/^0+(?=\d)/, '') || '0')
  const scale = frac.length + 2
  if (scale <= digits.length) {
    const head = digits.slice(0, digits.length - scale) || '0'
    const tail = digits.slice(digits.length - scale).replace(/0+$/, '')
    return tail ? `${head}.${tail}` : head
  }
  return `0.${'0'.repeat(scale - digits.length)}${digits}`
}

function setAmount(id: string, raw: string) {
  amountDrafts[id] = raw
  const cents = brlToCents(raw)
  const next = clone()
  const item = next.find(i => i.id === id)
  if (!item) return
  item.amountCents = cents ?? ''
  emit('change', next)
}

function setRate(id: string, raw: string) {
  rateDrafts[id] = raw
  const rate = percentToRate(raw)
  const next = clone()
  const item = next.find(i => i.id === id)
  if (!item || !item.rate) return
  item.rate = { value: rate ?? '', base: 'preco' }
  item.amountCents = rate === null ? '' : derive(next, item)
  emit('change', next)
}

function setPeriod(id: string, raw: string) {
  const next = clone()
  const item = next.find(i => i.id === id)
  if (!item) return
  item.period = /^\d+$/.test(raw) ? Number(raw) : NaN
  emit('change', next)
}

function errorFor(index: number): string {
  const hit = props.errors.find(e => e.field === `itens[${index}]` || e.field.startsWith(`itens[${index}].`))
  return hit?.message ?? ''
}
</script>
