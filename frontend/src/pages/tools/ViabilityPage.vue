<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 print-report">
    <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900">Viabilidade de revenda</h1>
    <p class="text-sm text-gray-500 mt-1">Compra à vista ou financiada, três cenários e relatório para impressão. Sem login.</p>
    <button v-if="retorno" @click="voltar" class="text-xs font-semibold text-brand-500 hover:text-brand-600 mt-2 no-print">← Voltar à pesquisa anterior</button>
    <div class="flex gap-1 mt-4 no-print" role="group" aria-label="Modo da calculadora">
      <button type="button" class="view-btn" :class="{ 'view-btn-active': modo === 'estudo' }" :aria-pressed="modo === 'estudo'" @click="setModo('estudo')">Estudo de revenda</button>
      <button type="button" class="view-btn" :class="{ 'view-btn-active': modo === 'lance' }" :aria-pressed="modo === 'lance'" @click="setModo('lance')">Lance máximo</button>
    </div>
    <MaxBidPanel v-if="modo === 'lance'" class="mt-4" />
    <div v-show="modo === 'estudo'">
    <div v-if="started && scenarioError" class="bg-red-50 text-red-700 p-3 rounded-lg mt-3 no-print" role="alert">Verifique o cenário: {{ scenarioError }}</div>
    <div v-if="storageWarning" class="bg-amber-50 text-amber-800 p-3 rounded-lg mt-3 no-print" role="status">{{ storageWarning }} <button @click="exportStored" class="underline">Exportar cópia salva</button> · <button @click="eraseSaved" class="underline">Excluir dados salvos</button></div>
    <div v-if="started && errors.length" class="bg-red-50 border border-red-200 rounded-xl p-4 mt-3 no-print" role="alert">
      <h2 class="text-sm font-semibold text-red-800">Verifique os campos</h2>
      <ul class="text-xs text-red-700 list-disc pl-4 mt-1">
        <li v-for="(e, i) in errors" :key="i">{{ e.message }}</li>
      </ul>
    </div>

    <div class="grid lg:grid-cols-[400px_1fr] gap-6 mt-6 items-start">
      <div class="space-y-4 min-w-0">
        <section class="no-print" aria-label="Cenário base">
          <p v-if="hypothesisApplied" class="text-[11px] text-gray-500 mb-3">Hipótese inicial aplicada (editável): entrada de 20%, {{ INITIAL_HYPOTHESIS.taxaAnualPercent }}% a.a. efetiva, {{ INITIAL_HYPOTHESIS.prazoMeses }} meses, venda em {{ INITIAL_HYPOTHESIS.vendaMes }} meses com {{ INITIAL_HYPOTHESIS.despesaVendaPct }}% de despesas, demais custos zerados. {{ hypothesisNotice }} Custos de aquisição e imposto seguem desconhecidos — o resultado sai parcial.</p>
          <ViabilityForm :key="editorVersion" :model="model" :acq-errors="errors" :prefill="prefill" :preco-cents="precoCents"
            :has-acquisition-saved="hasAcquisitionSaved" @update="onModelUpdate" @import-acquisition="importAcquisition" />
        </section>

        <section class="bg-surface rounded-xl border border-gray-200 p-4 no-print" aria-label="Cenários">
          <h2 class="text-sm font-bold text-gray-900 mb-1">Cenários (cópias explícitas do base)</h2>
          <p class="text-[11px] text-gray-500 mb-3">Vazio = igual ao base. Desconhecidos do base nunca viram zero na cópia.</p>
          <div v-for="sc in scenarioEdits" :key="sc.id" class="border border-gray-100 rounded-lg p-3 mb-2">
            <h3 class="text-xs font-bold text-gray-900 mb-2">{{ sc.rotulo }}</h3>
            <div class="grid grid-cols-2 gap-2">
              <label class="text-[11px] text-gray-500">Preço venda (R$)<input v-model="sc.precoVendaBRL" inputmode="decimal" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500">Mês<input v-model="sc.mes" inputmode="numeric" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500">Reforma (R$)<input v-model="sc.reformaBRL" inputmode="decimal" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500">Despesas fixas (R$)<input v-model="sc.despFixBRL" inputmode="decimal" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500">Desocupação (R$)<input v-model="sc.desocBRL" inputmode="decimal" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500">Manutenção mensal (R$)<input v-model="sc.manutBRL" inputmode="decimal" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500">Despesas de venda (%)<input v-model="sc.despPct" inputmode="decimal" class="input-field text-xs mt-0.5" /></label>
              <template v-if="model.modoCompra === 'financiada'">
                <label class="text-[11px] text-gray-500">Sistema<select v-model="sc.finSystem" class="input-field text-xs"><option value="">Igual ao base</option><option>SAC</option><option>PRICE</option></select></label>
                <label class="text-[11px] text-gray-500">Prazo (meses)<input v-model="sc.finTerm" inputmode="numeric" class="input-field text-xs" /></label>
                <label class="text-[11px] text-gray-500">Taxa (%) na convenção do base<input v-model="sc.finRatePercent" inputmode="decimal" class="input-field text-xs" /></label>
              </template>
              <label class="text-[11px] text-gray-500">Imposto (R$)<input v-model="sc.impostoBRL" :disabled="sc.impostoDesconhecido" inputmode="decimal" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500 flex items-end gap-1 pb-1"><input v-model="sc.impostoDesconhecido" type="checkbox" class="accent-blue-600" /> Imposto desc.</label>
            </div>
          </div>
        </section>

        <section class="bg-surface rounded-xl border border-gray-200 p-4 no-print" aria-label="Guardar e intercâmbio">
          <label class="flex items-start gap-2 text-xs text-gray-600">
            <input type="checkbox" v-model="saveLocal" class="mt-0.5 accent-blue-600" />
            Salvar estudo neste navegador (opcional; apague quando quiser)
          </label>
          <div class="flex gap-2 mt-3 flex-wrap">
            <PrintButton label="Imprimir relatório" />
            <button @click="exportJson" :disabled="!validInput || !!scenarioError" class="btn-secondary text-xs disabled:opacity-40">⬇ Exportar JSON</button>
            <label class="btn-secondary text-xs cursor-pointer">⬆ Importar JSON<input ref="fileInput" type="file" accept="application/json" class="hidden" @change="importJson" /></label>
            <button v-if="hasSaved" @click="eraseSaved" class="text-xs text-gray-500 underline">Excluir salvo</button>
            <button v-if="hasSaved" @click="restoreSaved" class="text-xs text-brand-500 underline">Restaurar estudo salvo</button>
          </div>
          <p v-if="exchangeMsg" class="text-xs mt-2" :class="exchangeOk ? 'text-emerald-700' : 'text-red-700'" role="status">{{ exchangeMsg }}</p>
        </section>
      </div>

      <div v-if="baseOutcome?.result" class="space-y-6 min-w-0">
        <ResalePremises v-if="validInput" :input="validInput" />
        <section aria-label="Resultado do cenário base">
          <h2 class="text-sm font-bold text-gray-900 mb-2">Cenário base {{ baseOutcome.result.parcial ? '(parcial)' : '' }}</h2>
          <ViabilityResult :result="baseOutcome.result" />
        </section>
        <section aria-label="Comparativo de cenários">
          <h2 class="text-sm font-bold text-gray-900 mb-2">Comparativo dos três cenários</h2>
          <ScenarioComparison :outcomes="outcomes" />
        </section>
        <section class="bg-surface rounded-xl border border-gray-200 overflow-hidden" aria-label="Fluxo de caixa">
          <h2 class="text-sm font-bold text-gray-900 px-3 pt-3">Fluxo de caixa mensal — base</h2>
          <div class="overflow-x-auto">
            <table class="w-full text-xs mt-1">
              <thead>
                <tr class="bg-gray-50 text-gray-500 text-left">
                  <th class="px-3 py-2 font-medium">Mês</th>
                  <th class="px-3 py-2 font-medium text-right">Saídas</th>
                  <th class="px-3 py-2 font-medium text-right">Recebimento após quitação</th>
                  <th class="px-3 py-2 font-medium text-right">Saldo devedor</th>
                  <th class="px-3 py-2 font-medium text-right">Acumulado</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, idx) in cashRows" :key="row.month" class="border-t border-gray-100" :class="{ 'print-row-only': idx < (cashNum - 1) * 60 || idx >= cashNum * 60 }">
                  <td class="px-3 py-1.5">{{ row.month }}</td>
                  <td class="px-3 py-1.5 text-right">{{ formatCents(row.saidasCents) }}</td>
                  <td class="px-3 py-1.5 text-right">{{ formatCents(row.entradasCents) }}</td>
                  <td class="px-3 py-1.5 text-right text-gray-500">{{ formatCents(row.saldoDevedorCents) }}</td>
                  <td class="px-3 py-1.5 text-right font-medium" :class="neg(row.acumuladoCents) ? 'text-red-700' : ''">{{ formatCents(row.acumuladoCents) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="cashPages > 1" class="flex items-center justify-between px-3 py-2 border-t border-gray-100 text-xs no-print">
            <button @click="cashNum--" :disabled="cashNum <= 1" class="link-btn disabled:opacity-40">← Anterior</button>
            <span class="text-gray-500">Página {{ cashNum }} de {{ cashPages }}</span>
            <button @click="cashNum++" :disabled="cashNum >= cashPages" class="link-btn disabled:opacity-40">Próxima →</button>
          </div>
        </section>
        <StudyIdentification :snapshot="snapshot" engines="investment-v1 · financing-v1 · acquisition-v1" />
      </div>
      <div v-else class="text-sm text-gray-400 py-10 text-center">
        Preencha o cenário base com entradas válidas. Entradas inválidas retiram o resultado anterior.
      </div>
    </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSeoHead, getToolSeo } from '@/composables/useSeoHead'
import MaxBidPanel from '@/components/calculators/MaxBidPanel.vue'
import { useExplorationState, type ReturnContext } from '@/composables/useExplorationState'
import ViabilityForm from '@/components/calculators/ViabilityForm.vue'
import ViabilityResult from '@/components/calculators/ViabilityResult.vue'
import ScenarioComparison from '@/components/calculators/ScenarioComparison.vue'
import ResalePremises from '@/components/calculators/ResalePremises.vue'
import StudyIdentification from '@/components/calculators/StudyIdentification.vue'
import {
  brlToCentsString,
  buildResaleInput,
  centsToBRLString,
  defaultFormModel,
  fractionToPercentString,
  percentToFraction,
  modelFromResaleInput,
  type ViabilityFormModel,
} from '@/domain/investment/formState'
import { runScenarios } from '@/domain/investment/resaleCalculator'
import { defaultScenarios, type ScenarioOutcome } from '@/domain/investment/saleScenarios'
import type { ScenarioDef } from '@/domain/investment/types'
import { exportStudy, validateStudy, type ViabilityStudy } from '@/domain/investment/study'
import { INITIAL_HYPOTHESIS, entradaCentsFor } from '@/domain/calculators/initialHypothesis'
import { adaptProperty, type PropertySnapshotRef } from '@/domain/property/propertyAdapter'
import { dataService } from '@/services/dataService'
import { trackEvent } from '@/services/analytics'
import { eraseCalculators, loadCalculators, saveViability, exportStoredCalculators } from '@/services/calculatorStorage'
import { formatCents } from '@/utils/format'
import PrintButton from '@/components/PrintButton.vue'
import { UF_NOMES } from '@/constants/uf'

useSeoHead(() => getToolSeo('/ferramentas/viabilidade'))

const route = useRoute()
const router = useRouter()
const modo = computed(() => (route.query.modo === 'lance' ? 'lance' : 'estudo'))
function setModo(next: 'estudo' | 'lance') {
  const query = { ...route.query }
  if (next === 'lance') query.modo = 'lance'
  else delete query.modo
  router.replace({ query })
}
const exp = useExplorationState()
const retorno = ref<ReturnContext | null>(null)

const model = reactive<ViabilityFormModel>(defaultFormModel())
const editorVersion = ref(0)
const prefill = ref<PropertySnapshotRef | null>(null)
const snapshot = ref<ViabilityStudy['snapshot']>({ propertyId: null, uf: null, collectionId: null, observedAt: null })
const storageWarning = ref('')
let ready = false
const started = ref(false)
function startForm() { if (!started.value) { started.value = true; trackEvent('imovue_calculator_started', { tool_name: 'viability', engine_version: 'investment-v1' }) } }
const saveLocal = ref(false)
const hasSaved = ref(false)
const hasAcquisitionSaved = ref(false)
/** Hipótese inicial aplicada neste mount (editável); restore de estudo salvo não aplica. */
const hypothesisApplied = ref(false)
const hypothesisNotice = INITIAL_HYPOTHESIS.notice
const exchangeMsg = ref('')
const exchangeOk = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const cashNum = ref(1)
let analyticsTimer: ReturnType<typeof setTimeout> | null = null
let lastAnalyticsHash = ''

interface ScenarioEdit {
  id: string
  rotulo: string
  precoVendaBRL: string
  mes: string
  reformaBRL: string
  despFixBRL: string
  impostoBRL: string
  impostoDesconhecido: boolean
  desocBRL: string
  manutBRL: string
  despPct: string
  finSystem: string
  finTerm: string
  finRatePercent: string
}
function editsFromDefs(defs: ScenarioDef[]): ScenarioEdit[] {
  const money = (value?: string) => value === undefined ? '' : centsToBRLString(value)
  return defs.map(d => ({ id: d.id, rotulo: d.rotulo,
    precoVendaBRL: money(d.overrides.precoVendaCents), mes: d.overrides.mes === undefined ? '' : String(d.overrides.mes),
    reformaBRL: money(d.overrides.reformaCents), despFixBRL: money(d.overrides.despesasFixasCents),
    impostoBRL: typeof d.overrides.impostoCents === 'string' ? money(d.overrides.impostoCents) : '',
    impostoDesconhecido: d.overrides.impostoCents === null,
    desocBRL: money(d.overrides.desocupacaoCents), manutBRL: money(d.overrides.manutencaoMensalCents),
    despPct: d.overrides.despesasPercentual === undefined ? '' : fractionToPercentString(d.overrides.despesasPercentual),
    finSystem: d.overrides.sistemaFinanciamento ?? '', finTerm: d.overrides.prazoFinanciamento === undefined ? '' : String(d.overrides.prazoFinanciamento),
    finRatePercent: d.overrides.taxaFinanciamentoPercent ?? '',
  }))
}
const scenarioEdits = ref<ScenarioEdit[]>(editsFromDefs(defaultScenarios()))

const precoCents = computed(() => brlToCentsString(model.precoBRL) ?? '0')
const built = computed(() => buildResaleInput(model))
const errors = computed(() => (built.value.ok ? [] : built.value.errors))
const validInput = computed(() => (built.value.ok ? built.value.input : null))

function neg(cents: string): boolean {
  return /^-/.test(cents) ? true : BigInt(cents) < 0n
}

/** Re-deriva itens percentuais sobre o preço atual (base nova, valores informados intactos). */
function rederiveRated() {
  const cents = brlToCentsString(model.precoBRL) ?? '0'
  model.acqItems = model.acqItems.map(item => {
    if (!item.rate || item.status !== 'estimated') return item
    const match = /^(\d+)(?:\.(\d{1,12}))?$/.exec(item.rate.value)
    if (!match) return item
    const num = BigInt(match[1] + (match[2] ?? ''))
    const den = 10n ** BigInt((match[2] ?? '').length)
    const preco = BigInt(cents)
    const q = (preco * num) / den
    return { ...item, amountCents: (((preco * num) % den) * 2n >= den ? q + 1n : q).toString() }
  })
}

function editsToDefs(): ScenarioDef[] {
  return scenarioEdits.value.map(sc => {
    const overrides: ScenarioDef['overrides'] = {}
    const fields = [['precoVendaBRL','precoVendaCents'],['reformaBRL','reformaCents'],['despFixBRL','despesasFixasCents'],['desocBRL','desocupacaoCents'],['manutBRL','manutencaoMensalCents']] as const
    for (const [field, key] of fields) {
      if (!sc[field].trim()) continue
      const value = brlToCentsString(sc[field])
      if (value === null) throw new Error(`${sc.rotulo}: valor inválido em ${field === 'precoVendaBRL' ? 'preço de venda' : 'despesas'}.`)
      overrides[key] = value
    }
    for (const [field, key] of [['mes','mes'],['finTerm','prazoFinanciamento']] as const) {
      if (!sc[field].trim()) continue
      if (!/^\d+$/.test(sc[field].trim())) throw new Error(`${sc.rotulo}: mês/prazo inválido.`)
      overrides[key] = Number(sc[field])
    }
    if (sc.impostoDesconhecido) overrides.impostoCents = null
    else if (sc.impostoBRL.trim()) {
      const value = brlToCentsString(sc.impostoBRL)
      if (value === null) throw new Error(`${sc.rotulo}: imposto inválido.`)
      overrides.impostoCents = value
    }
    if (sc.despPct.trim()) {
      const value = percentToFraction(sc.despPct)
      if (value === null) throw new Error(`${sc.rotulo}: percentual inválido.`)
      overrides.despesasPercentual = value
    }
    if (sc.finSystem) overrides.sistemaFinanciamento = sc.finSystem as 'SAC' | 'PRICE'
    if (sc.finRatePercent.trim()) {
      if (percentToFraction(sc.finRatePercent) === null) throw new Error(`${sc.rotulo}: taxa inválida.`)
      overrides.taxaFinanciamentoPercent = sc.finRatePercent
    }
    return { id: sc.id, rotulo: sc.rotulo, overrides }
  })
}
const scenarioState = computed(() => {
  try {
    const defs = editsToDefs()
    const outcomes = validInput.value ? runScenarios(validInput.value, defs) : []
    return { defs, outcomes, error: outcomes.find(o => o.error)?.error ?? '' }
  } catch (e) { return { defs: [] as ScenarioDef[], outcomes: [] as ScenarioOutcome[], error: e instanceof Error ? e.message : 'Cenário inválido.' } }
})
const scenarioError = computed(() => scenarioState.value.error)
const outcomes = computed<ScenarioOutcome[]>(() => scenarioError.value ? [] : scenarioState.value.outcomes)

const baseOutcome = computed(() => outcomes.value.find(o => o.def.id === 'base') ?? null)
const cashRows = computed(() => baseOutcome.value?.result?.cashFlow ?? [])
const cashPages = computed(() => Math.max(1, Math.ceil(cashRows.value.length / 60)))
const cashPage = computed(() => cashRows.value.slice((cashNum.value - 1) * 60, cashNum.value * 60))

function onModelUpdate(patch: Partial<ViabilityFormModel>) {
  startForm()
  Object.assign(model, patch)
  if (patch.precoBRL !== undefined) rederiveRated()
}

/** Hipótese inicial editável: resultado imediato com preço de referência;
 * desconhecidos genuínos (aquisição, imposto) preservados → parcial. */
function applyHypothesis(priceCents: string | null, appraisalCents: string | null) {
  const down = priceCents ? entradaCentsFor(priceCents) : null
  model.entradaBRL = down === null ? '' : centsToBRLString(down)
  model.finRatePercent = INITIAL_HYPOTHESIS.taxaAnualPercent
  model.finTerm = INITIAL_HYPOTHESIS.prazoMeses
  model.reformaBRL = '0'
  model.desocBRL = '0'
  model.manutBRL = '0'
  model.encargosBRL = '0'
  model.despFixBRL = '0'
  model.despPct = INITIAL_HYPOTHESIS.despesaVendaPct
  model.vendaMes = INITIAL_HYPOTHESIS.vendaMes
  const venda = appraisalCents ?? priceCents
  if (venda) model.vendaBRL = centsToBRLString(venda)
}

function importAcquisition() {
  const loaded = loadCalculators()
  const saved = loaded.status === 'ok' ? loaded.data.acquisition : undefined
  if (!saved) return
  // Adota os itens salvos e re-deriva taxas sobre o preço atual da viabilidade.
  model.acqItems = structuredClone(saved.input.itens)
  editorVersion.value++
  rederiveRated()
  exchangeMsg.value = 'Itens do Custo total importados (desconhecidos propagam para o resultado parcial).'
  exchangeOk.value = true
}

function voltar() {
  if (!retorno.value) return
  router.push({ path: retorno.value.path, query: { ...retorno.value.query } })
}

function eraseSaved() {
  eraseCalculators()
  hasSaved.value = false
  saveLocal.value = false
  storageWarning.value = ''
}

function exportJson() {
  if (!validInput.value || scenarioError.value) return
  const blob = new Blob([exportStudy({ base: validInput.value, scenarios: editsToDefs(), snapshot: snapshot.value })], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'estudo-viabilidade-imovue.json'
  a.click()
  URL.revokeObjectURL(url)
  exchangeMsg.value = 'Estudo exportado (opt-in). Guarde o arquivo: premissas completas não vão para a URL.'
  exchangeOk.value = true
}

async function importJson() {
  const file = fileInput.value?.files?.[0]
  if (fileInput.value) fileInput.value.value = ''
  if (!file) return
  if (file.size > 512 * 1024) { exchangeMsg.value = 'Arquivo acima do limite de 512 KiB.'; exchangeOk.value = false; return }
  const text = await file.text()
  const checked = validateStudy(text)
  if (!checked.ok) {
    exchangeMsg.value = checked.error
    exchangeOk.value = false
    return
  }
  const next = modelFromResaleInput(checked.study.base)
  Object.assign(model, next)
  editorVersion.value++
  scenarioEdits.value = editsFromDefs(checked.study.scenarios)
  snapshot.value = { ...checked.study.snapshot }
  exchangeMsg.value = 'Estudo importado e validado (versões, limites e formato).'
  exchangeOk.value = true
}

function exportStored() {
  const url = URL.createObjectURL(new Blob([exportStoredCalculators()], { type: 'application/json' }))
  const link = document.createElement('a'); link.href = url; link.download = 'imovue-calculadoras-salvas.json'; link.click(); URL.revokeObjectURL(url)
}
function restoreSaved() {
  const loaded = loadCalculators()
  if (loaded.status === 'incompatible') { storageWarning.value = 'Formato salvo incompatível; a cópia original foi preservada.'; return }
  const saved = loaded.status === 'ok' ? loaded.data.viability : undefined
  if (!saved) return
  Object.assign(model, modelFromResaleInput(saved.input))
  editorVersion.value++
  scenarioEdits.value = editsFromDefs(saved.scenarios)
  snapshot.value = saved.snapshot ?? { propertyId: null, uf: null, collectionId: saved.collectionId, observedAt: null }
  prefill.value = null
  hasSaved.value = true
  saveLocal.value = true
}
watch(scenarioEdits, () => startForm(), { deep: true })
watch([validInput, scenarioEdits, saveLocal, snapshot], () => {
  if (!ready || !saveLocal.value || !validInput.value || scenarioError.value) return
  try { saveViability(validInput.value, editsToDefs(), snapshot.value.collectionId, snapshot.value); hasSaved.value = true }
  catch (e) { storageWarning.value = e instanceof Error ? e.message : 'Armazenamento indisponível.' }
}, { deep: true })
watch([validInput, outcomes], () => {
  cashNum.value = 1
  if (analyticsTimer) clearTimeout(analyticsTimer)
  const input = validInput.value
  if (!ready || !started.value || !input || !baseOutcome.value?.result || scenarioError.value) return
  const hash = JSON.stringify([input, scenarioState.value.defs])
  analyticsTimer = setTimeout(() => {
    if (hash === lastAnalyticsHash) return
    lastAnalyticsHash = hash
    trackEvent('imovue_viability_calculated', { engine_version: 'investment-v1', system: input.financiamento.input?.system ?? 'vista', result: 'ok',
      ...(snapshot.value.propertyId ? { property_id: snapshot.value.propertyId, property_uf: snapshot.value.uf } : {}) })
  }, 2000)
})

onMounted(async () => {
  retorno.value = exp.readReturn()
  const loaded = loadCalculators()
  const uf = typeof route.query.uf === 'string' ? route.query.uf.toUpperCase() : ''
  const numero = typeof route.query.imovel === 'string' ? route.query.imovel : ''
  if (loaded.status === 'incompatible') storageWarning.value = 'Formato salvo incompatível; exporte a cópia antes de excluir.'
  if (loaded.status === 'ok') {
    hasAcquisitionSaved.value = !!loaded.data.acquisition
    hasSaved.value = !!loaded.data.viability
    if (hasSaved.value && !numero) { restoreSaved(); ready = true; return }
    if (hasSaved.value && numero) exchangeMsg.value = 'Nova simulação do imóvel. O estudo anterior permanece salvo; use Restaurar estudo salvo para abri-lo.'
  }
  applyHypothesis(null, null)
  if (uf && Object.prototype.hasOwnProperty.call(UF_NOMES, uf) && /^[A-Za-z0-9-]{1,32}$/.test(numero)) {
    try {
      const [imovel, meta] = await Promise.all([dataService.detalhe(uf, numero), dataService.getMeta()])
      if (imovel) {
        const ref = adaptProperty(imovel, meta)
        prefill.value = ref
        snapshot.value = { propertyId: ref.propertyId, uf: ref.uf, collectionId: ref.collectionId, observedAt: ref.observedAt, source: 'Catálogo Imovue — listas públicas da CAIXA', priceCents: ref.priceCents }
        if (ref.priceCents) {
          model.precoBRL = centsToBRLString(ref.priceCents)
          rederiveRated()
        }
        applyHypothesis(ref.priceCents, ref.appraisalCents)
      }
    } catch {
      // Catálogo indisponível: ferramenta genérica continua funcionando.
    }
  }
  hypothesisApplied.value = true
  ready = true
})
</script>
