<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 print-report">
    <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900">Simulador de financiamento</h1>
    <p class="text-sm text-gray-500 mt-1">SAC e PRICE com taxa fixa — parcela base (principal + juros). Sem login.</p>
    <button v-if="retorno" @click="voltar" class="text-xs font-semibold text-brand-500 hover:text-brand-600 mt-2">← Voltar à pesquisa anterior</button>
    <p v-if="calcError" class="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mt-3" role="alert">{{ calcError }}</p>
    <div v-if="touchedByUser && formErrors.length" class="bg-red-50 border border-red-200 rounded-xl p-4 mt-3 no-print" role="alert">
      <h2 class="text-sm font-semibold text-red-800">Verifique os campos</h2>
      <ul class="text-xs text-red-700 list-disc pl-4 mt-1">
        <li v-for="(e, i) in formErrors" :key="i">{{ e.message }}</li>
      </ul>
    </div>

    <div class="grid lg:grid-cols-[380px_1fr] gap-6 mt-6 items-start">
      <section class="bg-surface rounded-xl border border-gray-200 p-4 no-print" aria-label="Entradas">
        <p class="text-[11px] text-gray-500 mb-3">Hipótese inicial: entrada de 20%, {{ INITIAL_HYPOTHESIS.taxaAnualPercent }}% a.a. efetiva, {{ INITIAL_HYPOTHESIS.prazoMeses }} meses. {{ hypothesisNotice }}</p>
        <FinancingForm :form="form" :errors="formErrors" :prefill="prefill" :touched="touchedByUser" @change="onFormChange" />
        <label class="flex items-start gap-2 mt-4 text-xs text-gray-600">
          <input type="checkbox" v-model="saveLocal" class="mt-0.5 accent-blue-600" />
          Salvar simulação neste navegador (opcional; apague quando quiser)
        </label>
        <div v-if="storageWarning" class="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-2" role="status">
          {{ storageWarning }} <button class="underline" @click="exportStored">Exportar cópia salva</button> · <button class="underline font-medium" @click="eraseSaved">Excluir dados salvos</button>
        </div>
        <button v-if="hasSaved" @click="restoreSaved(true)" class="text-xs text-brand-500 underline mt-2">Restaurar simulação salva</button>
        <button v-if="hasSaved" @click="eraseSaved" class="text-xs text-gray-500 underline mt-2">Excluir simulação salva</button>
      </section>

      <div v-if="comparison" class="space-y-6 min-w-0">
        <section class="bg-surface rounded-xl border border-gray-200 p-4" aria-label="Comparativo SAC e PRICE">
          <h2 class="text-sm font-bold text-gray-900 mb-3">Comparativo — mesmos dados, dois sistemas</h2>
          <div class="grid sm:grid-cols-2 gap-3">
            <button @click="form.system = 'SAC'" class="text-left rounded-lg border p-3 transition-colors"
              :class="form.system === 'SAC' ? 'border-brand-500 ring-1 ring-brand-200' : 'border-gray-200'">
              <p class="text-xs font-bold text-gray-900">SAC — {{ formatCents(comparison.sac.installments[0]?.basePaymentCents) }} → {{ formatCents(lastSacPayment) }}</p>
              <p class="text-xs text-gray-500 mt-1">Juros totais: {{ formatCents(comparison.sac.totalInterestCents) }}</p>
            </button>
            <button @click="form.system = 'PRICE'" class="text-left rounded-lg border p-3 transition-colors"
              :class="form.system === 'PRICE' ? 'border-brand-500 ring-1 ring-brand-200' : 'border-gray-200'">
              <p class="text-xs font-bold text-gray-900">PRICE — {{ formatCents(comparison.price.installments[0]?.basePaymentCents) }} (base regular)</p>
              <p class="text-xs text-gray-500 mt-1">Juros totais: {{ formatCents(comparison.price.totalInterestCents) }}</p>
            </button>
          </div>
          <p class="text-xs text-gray-500 mt-2">Diferença de juros (PRICE − SAC): {{ formatCentsSigned(jurosDiff) }}</p>
        </section>

        <StudyIdentification :snapshot="snapshot" engines="financing-v1" />
        <section aria-label="Resultado">
          <FinancingResult :result="activeResult" :price-cents="priceCentsStr" :down-cents="downCentsStr" />
        </section>

        <section aria-label="Cronograma">
          <h2 class="text-sm font-bold text-gray-900 mb-2">Tabela de amortização — {{ form.system }} ({{ activeResult.installments.length }} parcelas)</h2>
          <AmortizationTable :installments="activeResult.installments" />
        </section>

        <div class="no-print">
          <PrintButton label="Imprimir premissas e resultados" />
        </div>
      </div>
      <div v-else class="text-sm text-gray-400 py-10 text-center">
        Preencha entradas válidas para ver o resultado. Entradas inválidas retiram o resultado anterior.
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSeoHead, getToolSeo } from '@/composables/useSeoHead'
import { useExplorationState, type ReturnContext } from '@/composables/useExplorationState'
import FinancingForm from '@/components/calculators/FinancingForm.vue'
import StudyIdentification from '@/components/calculators/StudyIdentification.vue'
import type { ViabilityStudy } from '@/domain/investment/study'
import FinancingResult from '@/components/calculators/FinancingResult.vue'
import AmortizationTable from '@/components/calculators/AmortizationTable.vue'
import { calculateFinancing } from '@/domain/financing/financingCalculator'
import { NonAmortizingError } from '@/domain/financing/amortizationSchedule'
import { parseFinancingForm, type FinancingFormState } from '@/domain/financing/validation'
import { INITIAL_HYPOTHESIS, entradaCentsFor } from '@/domain/calculators/initialHypothesis'
import type { FinancingInputDto, FinancingResultDto } from '@/domain/financing/types'
import { adaptProperty, type PropertySnapshotRef } from '@/domain/property/propertyAdapter'
import { dataService } from '@/services/dataService'
import { trackEvent } from '@/services/analytics'
import { eraseCalculators, loadCalculators, saveFinancing, exportStoredCalculators } from '@/services/calculatorStorage'
import { formatCents, centsToBRLString, fractionToPercentString } from '@/utils/format'
import PrintButton from '@/components/PrintButton.vue'
import { UF_NOMES } from '@/constants/uf'

useSeoHead(() => getToolSeo('/ferramentas/financiamento'))

const route = useRoute()
const router = useRouter()
const exp = useExplorationState()
const retorno = ref<ReturnContext | null>(null)

function voltar() {
  if (!retorno.value) return
  router.push({ path: retorno.value.path, query: { ...retorno.value.query } })
}
const form = reactive<FinancingFormState>({
  priceBRL: '', downBRL: '', rateKind: 'effective-annual', ratePercent: INITIAL_HYPOTHESIS.taxaAnualPercent, termMonths: INITIAL_HYPOTHESIS.prazoMeses, system: 'SAC',
})
const hypothesisNotice = INITIAL_HYPOTHESIS.notice
/** Telemetria conta só interação: hipótese aplicada no mount não é cálculo do usuário. */
const touchedByUser = ref(false)
const prefill = ref<PropertySnapshotRef | null>(null)
const collectionId = ref<string | null>(null)
const snapshot = ref<ViabilityStudy['snapshot']>({ propertyId: null, uf: null, collectionId: null, observedAt: null })
let ready = false
let started = false
const saveLocal = ref(false)
const hasSaved = ref(false)
const storageWarning = ref('')
let analyticsTimer: ReturnType<typeof setTimeout> | null = null
let lastAnalyticsHash = ''

const restoredRatePercent = ref<string | null>(null)
const parsed = computed(() => parseFinancingForm(form, { dtoPrecision: restoredRatePercent.value === form.ratePercent }))
const formErrors = computed(() => (parsed.value.ok ? [] : parsed.value.errors))
const validInput = computed<FinancingInputDto | null>(() => (parsed.value.ok ? parsed.value.input : null))

const calc = computed<{ ok: true; sac: FinancingResultDto; price: FinancingResultDto } | { ok: false; message: string } | null>(() => {
  if (!validInput.value) return null
  try {
    const base = validInput.value
    return {
      ok: true,
      sac: calculateFinancing({ ...base, system: 'SAC' }),
      price: calculateFinancing({ ...base, system: 'PRICE' }),
    }
  } catch (e) {
    return { ok: false, message: e instanceof NonAmortizingError ? e.message : 'Não foi possível calcular com estes dados.' }
  }
})

const comparison = computed(() => (calc.value?.ok ? { sac: calc.value.sac, price: calc.value.price } : null))
const calcError = computed(() => (calc.value && !calc.value.ok ? calc.value.message : ''))
const activeResult = computed(() => {
  const c = comparison.value
  if (!c) throw new Error('resultado indisponível')
  return form.system === 'SAC' ? c.sac : c.price
})
const priceCentsStr = computed(() => validInput.value?.propertyPriceCents ?? '')
const downCentsStr = computed(() => validInput.value?.downPaymentCents ?? '')
const lastSacPayment = computed(() => {
  const list = comparison.value?.sac.installments ?? []
  return list[list.length - 1]?.basePaymentCents
})

const jurosDiff = computed(() => {
  if (!comparison.value) return '0'
  return (BigInt(comparison.value.price.totalInterestCents) - BigInt(comparison.value.sac.totalInterestCents)).toString()
})

function formatCentsSigned(cents: string): string {
  const v = BigInt(cents)
  return v < 0n ? `−${formatCents((-v).toString())}` : formatCents(cents)
}

function onFormChange(patch: Partial<FinancingFormState>) {
  touchedByUser.value = true
  Object.assign(form, patch)
}

function eraseSaved() {
  eraseCalculators()
  hasSaved.value = false
  storageWarning.value = ''
  saveLocal.value = false
}

function restoreSaved(manual = false) {
  const loaded = loadCalculators()
  const saved = loaded.status === 'ok' ? loaded.data.financing : undefined
  if (!saved) return
  if (manual) touchedByUser.value = true
  const { input } = saved
  form.priceBRL = centsToBRLString(input.propertyPriceCents)
  form.downBRL = centsToBRLString(input.downPaymentCents)
  form.rateKind = input.rate.kind
  form.ratePercent = fractionToPercentString(input.rate.value)
  restoredRatePercent.value = form.ratePercent
  form.termMonths = String(input.termMonths)
  form.system = input.system
  snapshot.value = saved.snapshot ?? { propertyId: null, uf: null, collectionId: saved.collectionId, observedAt: null }
  collectionId.value = saved.collectionId
  prefill.value = null
  hasSaved.value = true
  saveLocal.value = true
}
function exportStored() {
  const url = URL.createObjectURL(new Blob([exportStoredCalculators()], { type: 'application/json' }))
  const link = document.createElement('a'); link.href = url; link.download = 'imovue-calculadoras-salvas.json'; link.click(); URL.revokeObjectURL(url)
}
watch([validInput, saveLocal, snapshot], () => {
  if (!ready || !saveLocal.value || !validInput.value || !comparison.value) return
  try { saveFinancing(validInput.value, collectionId.value, snapshot.value); hasSaved.value = true }
  catch (e) { storageWarning.value = e instanceof Error ? e.message : 'Armazenamento indisponível.' }
}, { deep: true })
watch(validInput, input => {
  if (!ready || !touchedByUser.value) return
  if (!started) { started = true; trackEvent('imovue_calculator_started', { tool_name: 'financing', engine_version: 'financing-v1' }) }
  if (analyticsTimer) clearTimeout(analyticsTimer)
  if (!input || !comparison.value) return
  const hash = JSON.stringify(input)
  analyticsTimer = setTimeout(() => {
    if (hash === lastAnalyticsHash) return
    lastAnalyticsHash = hash
    trackEvent('imovue_financing_calculated', { engine_version: 'financing-v1', system: input.system, result: 'ok',
      ...(snapshot.value.propertyId ? { property_id: snapshot.value.propertyId, property_uf: snapshot.value.uf } : {}) })
  }, 2000)
})

onMounted(async () => {
  retorno.value = exp.readReturn()
  const loaded = loadCalculators()
  const uf = typeof route.query.uf === 'string' ? route.query.uf.toUpperCase() : ''
  const numero = typeof route.query.imovel === 'string' ? route.query.imovel : ''
  if (loaded.status === 'incompatible') storageWarning.value = 'Formato salvo incompatível; exporte a cópia antes de excluir.'
  if (loaded.status === 'ok' && loaded.data.financing) {
    hasSaved.value = true
    if (!numero) { restoreSaved(); ready = true; return }
    storageWarning.value = 'Nova simulação do imóvel. A simulação anterior permanece salva; use Restaurar simulação salva para abri-la.'
  }
  if (uf && Object.prototype.hasOwnProperty.call(UF_NOMES, uf) && /^[A-Za-z0-9-]{1,32}$/.test(numero)) {
    try {
      const [imovel, meta] = await Promise.all([dataService.detalhe(uf, numero), dataService.getMeta()])
      if (imovel) {
        const ref = adaptProperty(imovel, meta)
        prefill.value = ref
        collectionId.value = ref.collectionId
        snapshot.value = { propertyId: ref.propertyId, uf: ref.uf, collectionId: ref.collectionId, observedAt: ref.observedAt, priceCents: ref.priceCents, source: 'Catálogo Imovue — listas públicas da CAIXA' }
        if (ref.priceCents) {
          form.priceBRL = centsToBRLString(ref.priceCents)
          const down = entradaCentsFor(ref.priceCents)
          if (down !== null) form.downBRL = centsToBRLString(down)
        }
      }
    } catch {
      // Catálogo indisponível: ferramenta genérica continua funcionando.
    }
  }
  ready = true
})
</script>
