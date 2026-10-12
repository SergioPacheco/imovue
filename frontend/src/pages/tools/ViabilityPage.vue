<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 print-report">
    <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900">Viabilidade de revenda</h1>
    <p class="text-sm text-gray-500 mt-1">Compra à vista ou financiada, três cenários e relatório para impressão. Sem login.</p>
    <button v-if="retorno" @click="voltar" class="text-xs font-semibold text-brand-500 hover:text-brand-600 mt-2 no-print">← Voltar à pesquisa anterior</button>
    <div v-if="errors.length" class="bg-red-50 border border-red-200 rounded-xl p-4 mt-3 no-print" role="alert">
      <h2 class="text-sm font-semibold text-red-800">Verifique os campos</h2>
      <ul class="text-xs text-red-700 list-disc pl-4 mt-1">
        <li v-for="(e, i) in errors" :key="i">{{ e.message }}</li>
      </ul>
    </div>

    <div class="grid lg:grid-cols-[400px_1fr] gap-6 mt-6 items-start">
      <div class="space-y-4 min-w-0">
        <section class="no-print" aria-label="Cenário base">
          <ViabilityForm :model="model" :acq-errors="errors" :prefill="prefill" :preco-cents="precoCents"
            :has-acquisition-saved="hasAcquisitionSaved" @update="onModelUpdate" @import-acquisition="importAcquisition" />
        </section>

        <section class="bg-white rounded-xl border border-gray-200 p-4 no-print" aria-label="Cenários">
          <h2 class="text-sm font-bold text-gray-900 mb-1">Cenários (cópias explícitas do base)</h2>
          <p class="text-[11px] text-gray-500 mb-3">Vazio = igual ao base. Desconhecidos do base nunca viram zero na cópia.</p>
          <div v-for="sc in scenarioEdits" :key="sc.id" class="border border-gray-100 rounded-lg p-3 mb-2">
            <h3 class="text-xs font-bold text-gray-900 mb-2">{{ sc.rotulo }}</h3>
            <div class="grid grid-cols-2 gap-2">
              <label class="text-[11px] text-gray-500">Preço venda (R$)<input v-model="sc.precoVendaBRL" inputmode="decimal" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500">Mês<input v-model="sc.mes" inputmode="numeric" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500">Reforma (R$)<input v-model="sc.reformaBRL" inputmode="decimal" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500">Despesas fixas (R$)<input v-model="sc.despFixBRL" inputmode="decimal" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500">Imposto (R$)<input v-model="sc.impostoBRL" :disabled="sc.impostoDesconhecido" inputmode="decimal" class="input-field text-xs mt-0.5" /></label>
              <label class="text-[11px] text-gray-500 flex items-end gap-1 pb-1"><input v-model="sc.impostoDesconhecido" type="checkbox" class="accent-blue-600" /> Imposto desc.</label>
            </div>
          </div>
        </section>

        <section class="bg-white rounded-xl border border-gray-200 p-4 no-print" aria-label="Guardar e intercâmbio">
          <label class="flex items-start gap-2 text-xs text-gray-600">
            <input type="checkbox" v-model="saveLocal" class="mt-0.5 accent-blue-600" />
            Salvar estudo neste navegador (opcional; apague quando quiser)
          </label>
          <div class="flex gap-2 mt-3 flex-wrap">
            <button @click="print" class="btn-secondary text-xs">🖨️ Imprimir relatório</button>
            <button @click="exportJson" :disabled="!validInput" class="btn-secondary text-xs disabled:opacity-40">⬇ Exportar JSON</button>
            <label class="btn-secondary text-xs cursor-pointer">⬆ Importar JSON<input ref="fileInput" type="file" accept="application/json" class="hidden" @change="importJson" /></label>
            <button v-if="hasSaved" @click="eraseSaved" class="text-xs text-gray-500 underline">Excluir salvo</button>
          </div>
          <p v-if="exchangeMsg" class="text-xs mt-2" :class="exchangeOk ? 'text-emerald-700' : 'text-red-700'" role="status">{{ exchangeMsg }}</p>
        </section>
      </div>

      <div v-if="baseOutcome?.result" class="space-y-6 min-w-0">
        <section aria-label="Resultado do cenário base">
          <h2 class="text-sm font-bold text-gray-900 mb-2">Cenário base {{ baseOutcome.result.parcial ? '(parcial)' : '' }}</h2>
          <ViabilityResult :result="baseOutcome.result" />
        </section>
        <section aria-label="Comparativo de cenários">
          <h2 class="text-sm font-bold text-gray-900 mb-2">Comparativo dos três cenários</h2>
          <ScenarioComparison :outcomes="outcomes" />
        </section>
        <section class="bg-white rounded-xl border border-gray-200 overflow-hidden" aria-label="Fluxo de caixa">
          <h2 class="text-sm font-bold text-gray-900 px-3 pt-3">Fluxo de caixa mensal — base</h2>
          <div class="overflow-x-auto">
            <table class="w-full text-xs mt-1">
              <thead>
                <tr class="bg-gray-50 text-gray-500 text-left">
                  <th class="px-3 py-2 font-medium">Mês</th>
                  <th class="px-3 py-2 font-medium text-right">Saídas</th>
                  <th class="px-3 py-2 font-medium text-right">Entradas</th>
                  <th class="px-3 py-2 font-medium text-right">Saldo devedor</th>
                  <th class="px-3 py-2 font-medium text-right">Acumulado</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in cashPage" :key="row.month" class="border-t border-gray-100">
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
        <section class="bg-white rounded-xl border border-gray-200 p-4" aria-label="Identificação do estudo">
          <h2 class="text-sm font-bold text-gray-900 mb-2">Identificação</h2>
          <dl class="text-xs text-gray-600 space-y-1">
            <div v-if="snapshot.propertyId" class="flex justify-between"><dt>Imóvel</dt><dd class="font-medium">{{ snapshot.propertyId }}/{{ snapshot.uf }}</dd></div>
            <div v-if="snapshot.collectionId" class="flex justify-between"><dt>Coleta (snapshot)</dt><dd class="font-medium">{{ snapshot.collectionId }}</dd></div>
            <div class="flex justify-between"><dt>Motores</dt><dd class="font-medium">investment-v1 · financing-v1 · acquisition-v1</dd></div>
          </dl>
        </section>
      </div>
      <div v-else class="text-sm text-gray-400 py-10 text-center">
        Preencha o cenário base com entradas válidas. Entradas inválidas retiram o resultado anterior.
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSeoHead, getToolSeo } from '@/composables/useSeoHead'
import { useExplorationState, type ReturnContext } from '@/composables/useExplorationState'
import ViabilityForm from '@/components/calculators/ViabilityForm.vue'
import ViabilityResult from '@/components/calculators/ViabilityResult.vue'
import ScenarioComparison from '@/components/calculators/ScenarioComparison.vue'
import {
  brlToCentsString,
  buildResaleInput,
  centsToBRLString,
  defaultFormModel,
  modelFromResaleInput,
  type ViabilityFormModel,
} from '@/domain/investment/formState'
import { runScenarios } from '@/domain/investment/resaleCalculator'
import { defaultScenarios, type ScenarioOutcome } from '@/domain/investment/saleScenarios'
import type { ScenarioDef } from '@/domain/investment/types'
import { exportStudy, validateStudy } from '@/domain/investment/study'
import { adaptProperty, type PropertySnapshotRef } from '@/domain/property/propertyAdapter'
import { dataService } from '@/services/dataService'
import { trackEvent } from '@/services/analytics'
import { eraseCalculators, loadCalculators, saveViability } from '@/services/calculatorStorage'
import { formatCents } from '@/utils/format'
import { UF_NOMES } from '@/constants/uf'

useSeoHead(() => getToolSeo('/ferramentas/viabilidade'))

const route = useRoute()
const router = useRouter()
const exp = useExplorationState()
const retorno = ref<ReturnContext | null>(null)

const model = reactive<ViabilityFormModel>(defaultFormModel())
const prefill = ref<PropertySnapshotRef | null>(null)
const snapshot = ref({ propertyId: null as string | null, uf: null as string | null, collectionId: null as string | null, observedAt: null as string | null })
const saveLocal = ref(false)
const hasSaved = ref(false)
const hasAcquisitionSaved = ref(false)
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
}
const scenarioEdits = ref<ScenarioEdit[]>(defaultScenarios().map(d => ({
  id: d.id, rotulo: d.rotulo, precoVendaBRL: '', mes: '', reformaBRL: '',
  despFixBRL: '', impostoBRL: '', impostoDesconhecido: false,
})))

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
    const take = (raw: string) => raw.trim() === '' ? undefined : brlToCentsString(raw)
    const p = take(sc.precoVendaBRL)
    if (p) overrides.precoVendaCents = p
    if (sc.mes.trim() !== '' && /^\d+$/.test(sc.mes.trim())) overrides.mes = Number(sc.mes)
    const r = take(sc.reformaBRL)
    if (r) overrides.reformaCents = r
    const d = take(sc.despFixBRL)
    if (d) overrides.despesasFixasCents = d
    if (sc.impostoDesconhecido) overrides.impostoCents = null
    else {
      const t = take(sc.impostoBRL)
      if (t) overrides.impostoCents = t
    }
    return { id: sc.id, rotulo: sc.rotulo, overrides }
  })
}

const outcomes = computed<ScenarioOutcome[]>(() => {
  if (!validInput.value) return []
  return runScenarios(validInput.value, editsToDefs())
})
const baseOutcome = computed(() => outcomes.value.find(o => o.def.id === 'base') ?? null)
const cashRows = computed(() => baseOutcome.value?.result?.cashFlow ?? [])
const cashPages = computed(() => Math.max(1, Math.ceil(cashRows.value.length / 60)))
const cashPage = computed(() => cashRows.value.slice((cashNum.value - 1) * 60, cashNum.value * 60))

function onModelUpdate(patch: Partial<ViabilityFormModel>) {
  Object.assign(model, patch)
  if (patch.precoBRL !== undefined) rederiveRated()
}

function importAcquisition() {
  const loaded = loadCalculators()
  const saved = loaded.status === 'ok' ? loaded.data.acquisition : undefined
  if (!saved) return
  // Adota os itens salvos e re-deriva taxas sobre o preço atual da viabilidade.
  model.acqItems = JSON.parse(JSON.stringify(saved.input.itens))
  rederiveRated()
  exchangeMsg.value = 'Itens do Custo total importados (desconhecidos propagam para o resultado parcial).'
  exchangeOk.value = true
}

function voltar() {
  if (!retorno.value) return
  router.push({ path: retorno.value.path, query: { ...retorno.value.query } })
}

function print() {
  window.print()
}

function eraseSaved() {
  eraseCalculators()
  hasSaved.value = false
  saveLocal.value = false
}

function exportJson() {
  if (!validInput.value) return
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
  const text = await file.text()
  const checked = validateStudy(text)
  if (!checked.ok) {
    exchangeMsg.value = checked.error
    exchangeOk.value = false
    return
  }
  const next = modelFromResaleInput(checked.study.base)
  Object.assign(model, next)
  scenarioEdits.value = checked.study.scenarios.map(def => ({
    id: def.id,
    rotulo: def.rotulo,
    precoVendaBRL: def.overrides.precoVendaCents ? centsToBRLString(def.overrides.precoVendaCents) : '',
    mes: def.overrides.mes !== undefined ? String(def.overrides.mes) : '',
    reformaBRL: def.overrides.reformaCents ? centsToBRLString(def.overrides.reformaCents) : '',
    despFixBRL: def.overrides.despesasFixasCents ? centsToBRLString(def.overrides.despesasFixasCents) : '',
    impostoBRL: typeof def.overrides.impostoCents === 'string' ? centsToBRLString(def.overrides.impostoCents) : '',
    impostoDesconhecido: Object.prototype.hasOwnProperty.call(def.overrides, 'impostoCents') && def.overrides.impostoCents === null,
  }))
  snapshot.value = { ...checked.study.snapshot }
  exchangeMsg.value = 'Estudo importado e validado (versões, limites e formato).'
  exchangeOk.value = true
}

watch(validInput, (input) => {
  cashNum.value = 1
  if (saveLocal.value && input) {
    saveViability(input, editsToDefs(), snapshot.value.collectionId)
    hasSaved.value = true
  }
  if (analyticsTimer) clearTimeout(analyticsTimer)
  const hash = input ? JSON.stringify(input) : 'invalid'
  analyticsTimer = setTimeout(() => {
    if (hash === lastAnalyticsHash || !input) return
    lastAnalyticsHash = hash
    trackEvent('imovue_viability_calculated', {
      engine_version: 'investment-v1',
      system: input.financiamento.input ? input.financiamento.input.system : 'vista',
      result: 'ok',
      ...(snapshot.value.propertyId ? { property_id: snapshot.value.propertyId, property_uf: snapshot.value.uf } : {}),
    })
  }, 2000)
})

onMounted(async () => {
  retorno.value = exp.readReturn()
  const loaded = loadCalculators()
  if (loaded.status === 'ok') {
    hasAcquisitionSaved.value = !!loaded.data.acquisition
    if (loaded.data.viability) {
      Object.assign(model, modelFromResaleInput(loaded.data.viability.input))
      snapshot.value = {
        propertyId: null, uf: null,
        collectionId: loaded.data.viability.collectionId, observedAt: null,
      }
      hasSaved.value = true
      saveLocal.value = true
      return
    }
  }
  const uf = typeof route.query.uf === 'string' ? route.query.uf.toUpperCase() : ''
  const numero = typeof route.query.imovel === 'string' ? route.query.imovel : ''
  if (uf && Object.prototype.hasOwnProperty.call(UF_NOMES, uf) && /^[A-Za-z0-9-]{1,32}$/.test(numero)) {
    try {
      const [imovel, meta] = await Promise.all([dataService.detalhe(uf, numero), dataService.getMeta()])
      if (imovel) {
        const ref = adaptProperty(imovel, meta)
        prefill.value = ref
        snapshot.value = { propertyId: ref.propertyId, uf: ref.uf, collectionId: ref.collectionId, observedAt: ref.observedAt }
        if (ref.priceCents) {
          model.precoBRL = centsToBRLString(ref.priceCents)
          rederiveRated()
        }
      }
    } catch {
      // Catálogo indisponível: ferramenta genérica continua funcionando.
    }
  }
})
</script>

<style>
.link-btn {
  font-size: 12px;
  font-weight: 600;
  color: #2563eb;
}
.link-btn:hover { text-decoration: underline; }
</style>
