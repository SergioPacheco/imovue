<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 print-report">
    <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900">Custo total de aquisição</h1>
    <p class="text-sm text-gray-500 mt-1">Preço + despesas de compra, por estado de conhecimento. Sem login.</p>
    <button v-if="retorno" @click="voltar" class="text-xs font-semibold text-brand-500 hover:text-brand-600 mt-2">← Voltar à pesquisa anterior</button>
    <div v-if="storageWarning" class="bg-amber-50 text-amber-800 p-3 rounded-lg mt-3 no-print" role="status">{{ storageWarning }} <button @click="exportStored" class="underline">Exportar cópia salva</button> · <button @click="eraseSaved" class="underline">Excluir dados salvos</button></div>
    <div v-if="errors.length" class="bg-red-50 border border-red-200 rounded-xl p-4 mt-3 no-print" role="alert">
      <h2 class="text-sm font-semibold text-red-800">Verifique os itens</h2>
      <ul class="text-xs text-red-700 list-disc pl-4 mt-1">
        <li v-for="(e, i) in errors" :key="i">{{ e.message }}</li>
      </ul>
    </div>

    <div class="grid lg:grid-cols-[380px_1fr] gap-6 mt-6 items-start">
      <section class="space-y-4 no-print" aria-label="Entradas">
        <div class="bg-surface rounded-xl border border-gray-200 p-4">
          <label class="block text-xs font-medium text-gray-500 mb-1" for="aq-preco">Preço efetivo de compra (R$)</label>
          <input id="aq-preco" v-model="precoBRL" inputmode="decimal" placeholder="Ex.: 200000" class="input-field" />
          <p v-if="prefill" class="text-[11px] text-blue-700 mt-1">Pré-preenchido do anúncio {{ prefill.propertyId }}/{{ prefill.uf }} (editável).</p>
          <p v-if="priceError" class="text-xs text-red-600 mt-1" role="alert">{{ priceError }}</p>
        </div>
        <AcquisitionCosts :key="editorVersion" :items="items" :preco-cents="precoCents" :errors="errors" @change="onItemsChange" />
        <label class="flex items-start gap-2 text-xs text-gray-600">
          <input type="checkbox" v-model="saveLocal" class="mt-0.5 accent-blue-600" />
          Salvar simulação neste navegador (opcional; apague quando quiser)
        </label>
        <button v-if="hasSaved" @click="restoreSaved" class="text-xs text-brand-500 underline">Restaurar simulação salva</button>
        <button v-if="hasSaved" @click="eraseSaved" class="text-xs text-gray-500 underline">Excluir simulação salva</button>
      </section>

      <div v-if="result" class="space-y-4 min-w-0">
        <StudyIdentification :snapshot="snapshot" engines="acquisition-v1" />
        <p class="text-xs text-gray-500">Preço efetivo de compra: {{ formatCents(precoCents) }}.</p>
        <section class="bg-surface rounded-xl border border-gray-200 p-4" aria-label="Resultado">
          <h2 class="text-sm font-bold text-gray-900">{{ result.completo ? 'Total estimado no escopo declarado' : 'Subtotal informado — estimativa incompleta' }}</h2>
          <p class="text-3xl font-bold text-gray-900 mt-1">{{ formatCents(result.subtotalCents) }}</p>
          <dl class="grid grid-cols-2 gap-2 mt-3 text-xs">
            <div class="bg-gray-50 rounded-lg p-2"><dt class="text-gray-500">Confirmado</dt><dd class="font-bold">{{ formatCents(result.confirmadosCents) }}</dd></div>
            <div class="bg-gray-50 rounded-lg p-2"><dt class="text-gray-500">Estimado</dt><dd class="font-bold">{{ formatCents(result.estimadosCents) }}</dd></div>
          </dl>
          <div v-if="result.pendentes.length" class="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2" role="status">
            A apurar (subestimação possível): {{ result.pendentes.join(', ') }}.
          </div>
          <p v-else class="mt-3 text-xs text-emerald-700">Nenhum item aplicável desconhecido — ainda assim, o total não garante ausência de passivos.</p>
        </section>

        <section class="bg-surface rounded-xl border border-gray-200 p-4" aria-label="Composição">
          <h2 class="text-sm font-bold text-gray-900 mb-2">Composição</h2>
          <ul class="text-xs text-gray-600 divide-y divide-gray-100">
            <li v-for="l in result.linhas" :key="l.id" class="py-1.5 flex justify-between gap-2">
              <span>{{ l.rotulo }} <span class="text-gray-400">· {{ statusLabel(l.status) }}</span><br />
                <span class="text-gray-400">{{ l.detalhe }}</span></span>
              <span class="font-medium shrink-0">{{ l.amountCents ? formatCents(l.amountCents) : '—' }}</span>
            </li>
          </ul>
        </section>

        <div class="no-print">
          <PrintButton label="Imprimir premissas e resultados" />
        </div>
      </div>
      <div v-else class="text-sm text-gray-400 py-10 text-center">Informe um preço válido para ver o resultado.</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSeoHead, getToolSeo } from '@/composables/useSeoHead'
import { useExplorationState, type ReturnContext } from '@/composables/useExplorationState'
import AcquisitionCosts from '@/components/calculators/AcquisitionCosts.vue'
import StudyIdentification from '@/components/calculators/StudyIdentification.vue'
import type { ViabilityStudy } from '@/domain/investment/study'
import { trackEvent } from '@/services/analytics'
import {
  computeAcquisition,
  newToolAcquisitionItems,
  validateAcquisitionInput,
  type AcquisitionInputDto,
  type AcquisitionItem,
  type CostStatus,
} from '@/domain/acquisition/acquisitionCosts'
import { adaptProperty, type PropertySnapshotRef } from '@/domain/property/propertyAdapter'
import { dataService } from '@/services/dataService'
import { eraseCalculators, loadCalculators, saveAcquisition, exportStoredCalculators } from '@/services/calculatorStorage'
import { formatCents } from '@/utils/format'
import PrintButton from '@/components/PrintButton.vue'
import { UF_NOMES } from '@/constants/uf'

useSeoHead(() => getToolSeo('/ferramentas/custo-total'))

const route = useRoute()
const router = useRouter()
const exp = useExplorationState()
const retorno = ref<ReturnContext | null>(null)

function voltar() {
  if (!retorno.value) return
  router.push({ path: retorno.value.path, query: { ...retorno.value.query } })
}
const precoBRL = ref('')
const editorVersion = ref(0)
const items = ref<AcquisitionItem[]>([])
const prefill = ref<PropertySnapshotRef | null>(null)
const collectionId = ref<string | null>(null)
const snapshot = ref<ViabilityStudy['snapshot']>({ propertyId: null, uf: null, collectionId: null, observedAt: null })
const storageWarning = ref('')
let ready = false
let started = false
/** Telemetria conta só mudança real após o mount: hipótese/restauração inicial não é cálculo do usuário. */
let pristineHash = ''
let analyticsTimer: ReturnType<typeof setTimeout> | null = null
const saveLocal = ref(false)
const hasSaved = ref(false)

const BRL_RE = /^\d+(?:\.\d{1,2})?$/
const priceError = computed(() => (precoBRL.value.trim() && !BRL_RE.test(precoBRL.value.trim()) ? 'Preço inválido. Use reais com até 2 decimais.' : ''))
const precoCents = computed(() => {
  const v = precoBRL.value.trim()
  if (!BRL_RE.test(v)) return '0'
  const [int, frac = ''] = v.split('.')
  return (BigInt(int) * 100n + BigInt(frac.padEnd(2, '0'))).toString()
})

const dto = computed<AcquisitionInputDto>(() => ({ schemaVersion: 1, precoCents: precoCents.value, itens: items.value }))
const errors = computed(() => {
  const checked = validateAcquisitionInput(JSON.parse(JSON.stringify(dto.value)))
  return checked.ok ? [] : checked.errors
})
const result = computed(() => {
  if (priceError.value || !precoBRL.value.trim()) return null
  try {
    return computeAcquisition(JSON.parse(JSON.stringify(dto.value)))
  } catch {
    return null
  }
})

function statusLabel(status: CostStatus): string {
  return { confirmed: 'confirmado', estimated: 'estimado', unknown: 'desconhecido', 'not-applicable': 'não aplicável' }[status]
}

function eraseSaved() {
  eraseCalculators()
  hasSaved.value = false
  saveLocal.value = false
  storageWarning.value = ''
}

watch([dto, saveLocal, snapshot], () => {
  if (!ready || !saveLocal.value || !result.value) return
  try { saveAcquisition(JSON.parse(JSON.stringify(dto.value)), collectionId.value, snapshot.value); hasSaved.value = true }
  catch (e) { storageWarning.value = e instanceof Error ? e.message : 'Armazenamento indisponível.' }
}, { deep: true })
watch(dto, () => {
  if (!ready || JSON.stringify(dto.value) === pristineHash) return
  if (!started) { started = true; trackEvent('imovue_calculator_started', { tool_name: 'acquisition', engine_version: 'acquisition-v1' }) }
  if (analyticsTimer) clearTimeout(analyticsTimer)
  if (result.value) analyticsTimer = setTimeout(() => trackEvent('imovue_acquisition_calculated', { engine_version: 'acquisition-v1', result: 'ok' }), 2000)
}, { deep: true })

function onItemsChange(next: AcquisitionItem[]) {
  items.value = next
}
function restoreSaved() {
  const loaded = loadCalculators()
  const saved = loaded.status === 'ok' ? loaded.data.acquisition : undefined
  if (!saved) return
  applyPrice(saved.input.precoCents)
  items.value = structuredClone(saved.input.itens)
  collectionId.value = saved.collectionId
  snapshot.value = saved.snapshot ?? { propertyId: null, uf: null, collectionId: saved.collectionId, observedAt: null }
  prefill.value = null
  saveLocal.value = true
  hasSaved.value = true
}
function exportStored() {
  const url = URL.createObjectURL(new Blob([exportStoredCalculators()], { type: 'application/json' }))
  const link = document.createElement('a'); link.href = url; link.download = 'imovue-calculadoras-salvas.json'; link.click(); URL.revokeObjectURL(url)
}

function applyPrice(priceCents: string) {
  editorVersion.value++
  const padded = priceCents.padStart(3, '0')
  precoBRL.value = `${padded.slice(0, -2)}.${padded.slice(-2)}`.replace(/^0+(?=\d)/, '').replace(/\.00$/, '')
  items.value = newToolAcquisitionItems(priceCents)
}

watch(precoCents, (cents) => {
  // Preço novo: reconstrói hipóteses percentuais sobre a nova base.
  if (!BRL_RE.test(precoBRL.value.trim())) return
  // Re-deriva valores das taxas preservadas.
  items.value = items.value.map(i => {
    if (!i.rate || i.status !== 'estimated') return i
    const match = /^(\d+)(?:\.(\d{1,12}))?$/.exec(i.rate.value)
    if (!match) return i
    const num = BigInt(match[1] + (match[2] ?? ''))
    const den = 10n ** BigInt((match[2] ?? '').length)
    const preco = BigInt(cents)
    const q = (preco * num) / den
    return { ...i, amountCents: (((preco * num) % den) * 2n >= den ? q + 1n : q).toString() }
  })
})

onMounted(async () => {
  retorno.value = exp.readReturn()
  const loaded = loadCalculators()
  const uf = typeof route.query.uf === 'string' ? route.query.uf.toUpperCase() : ''
  const numero = typeof route.query.imovel === 'string' ? route.query.imovel : ''
  if (loaded.status === 'incompatible') storageWarning.value = 'Formato salvo incompatível; exporte a cópia antes de excluir.'
  if (loaded.status === 'ok' && loaded.data.acquisition) {
    hasSaved.value = true
    if (!numero) { restoreSaved(); ready = true; return }
    storageWarning.value = 'Nova simulação do imóvel. A simulação anterior permanece salva; use Restaurar simulação salva para abri-la.'
  }
  applyPrice('0')
  if (uf && Object.prototype.hasOwnProperty.call(UF_NOMES, uf) && /^[A-Za-z0-9-]{1,32}$/.test(numero)) {
    try {
      const [imovel, meta] = await Promise.all([dataService.detalhe(uf, numero), dataService.getMeta()])
      if (imovel) {
        const ref = adaptProperty(imovel, meta)
        prefill.value = ref
        collectionId.value = ref.collectionId
        snapshot.value = { propertyId: ref.propertyId, uf: ref.uf, collectionId: ref.collectionId, observedAt: ref.observedAt, priceCents: ref.priceCents, source: 'Catálogo Imovue — listas públicas da CAIXA' }
        if (ref.priceCents) applyPrice(ref.priceCents)
      }
    } catch {
      // Catálogo indisponível: ferramenta genérica continua funcionando.
    }
  }
  ready = true
  pristineHash = JSON.stringify(dto.value)
})
</script>
