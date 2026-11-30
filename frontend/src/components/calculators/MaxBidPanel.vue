<template>
  <div>
    <p class="text-sm text-gray-500">Teto de compra com ROI mínimo, dado o preço de saída pretendido. Simulação — nunca recomendação garantida.</p>
    <div v-if="errors.length" class="bg-red-50 border border-red-200 rounded-xl p-4 mt-3 no-print" role="alert">
      <h2 class="text-sm font-semibold text-red-800">Verifique os campos</h2>
      <ul class="text-xs text-red-700 list-disc pl-4 mt-1">
        <li v-for="(e, i) in errors" :key="i">{{ e.message }}</li>
      </ul>
    </div>

    <div class="grid lg:grid-cols-[400px_1fr] gap-6 mt-6 items-start">
      <section class="bg-surface rounded-xl border border-gray-200 p-4 space-y-3 no-print" aria-label="Entradas">
        <p v-if="prefill" class="text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2" role="status">
          Saída inicial pela avaliação do anúncio {{ prefill.propertyId }}/{{ prefill.uf }} (editável).
        </p>
        <p class="text-[11px] text-gray-500">Hipótese inicial: venda em {{ INITIAL_HYPOTHESIS.vendaMes }} meses, {{ INITIAL_HYPOTHESIS.taxaAnualPercent }}% a.a. efetiva, {{ INITIAL_HYPOTHESIS.prazoMeses }} meses, entrada de 20%, ITBI 3% e escritura 2%. {{ hypothesisNotice }}</p>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-venda">Preço de saída (R$)</label>
            <input id="lb-venda" v-model="f.vendaBRL" inputmode="decimal" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-mes">Meses até a venda</label>
            <input id="lb-mes" v-model="f.mes" inputmode="numeric" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-aq">Custos fixos conhecidos (R$)</label>
            <input id="lb-aq" v-model="f.aqBRL" inputmode="decimal" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-itbi">ITBI (% sobre compra)</label>
            <input id="lb-itbi" v-model="f.itbiPct" inputmode="decimal" placeholder="3" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-escr">Escritura (% sobre compra)</label>
            <input id="lb-escr" v-model="f.escrPct" inputmode="decimal" placeholder="2" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-down">Entrada (% do preço)</label>
            <input id="lb-down" v-model="f.downPct" inputmode="decimal" placeholder="20" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-reforma">Reforma (R$)</label>
            <input id="lb-reforma" v-model="f.reformaBRL" inputmode="decimal" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-manut">Manutenção mensal (R$)</label>
            <input id="lb-manut" v-model="f.manutBRL" inputmode="decimal" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-taxakind">Taxa do capital</label>
            <select id="lb-taxakind" v-model="f.rateKind" class="input-field">
              <option value="effective-monthly">Efetiva mensal</option>
              <option value="effective-annual">Efetiva anual</option>
              <option value="nominal-annual">Nominal anual (cap. mensal)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-taxa">Taxa (% na UI)</label>
            <input id="lb-taxa" v-model="f.ratePct" inputmode="decimal" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-prazo">Prazo financ. (meses)</label>
            <input id="lb-prazo" v-model="f.prazo" inputmode="numeric" class="input-field" />
          </div>
          <div>
            <span class="block text-xs font-medium text-gray-500 mb-1">Sistema</span>
            <div class="flex gap-1" role="group" aria-label="Sistema">
              <button type="button" @click="f.sistema = 'SAC'" :aria-pressed="f.sistema === 'SAC'" class="view-btn flex-1" :class="{ 'view-btn-active': f.sistema === 'SAC' }">SAC</button>
              <button type="button" @click="f.sistema = 'PRICE'" :aria-pressed="f.sistema === 'PRICE'" class="view-btn flex-1" :class="{ 'view-btn-active': f.sistema === 'PRICE' }">PRICE</button>
            </div>
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-despfix">Despesas fixas venda (R$)</label>
            <input id="lb-despfix" v-model="f.despFixBRL" inputmode="decimal" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-desppct">Despesas % venda (ex.: 6)</label>
            <input id="lb-desppct" v-model="f.despPct" inputmode="decimal" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-imposto">Imposto (R$)</label>
            <input id="lb-imposto" v-model="f.impostoBRL" inputmode="decimal" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-roi">Retorno mínimo (% no período)</label>
            <input id="lb-roi" v-model="f.roiPct" inputmode="decimal" placeholder="0" class="input-field" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-desoc">Desocupação (R$)</label>
            <input id="lb-desoc" v-model="f.desocBRL" inputmode="decimal" class="input-field" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-500 mb-1" for="lb-enc">Seguros/tarifas mensais (R$)</label>
            <input id="lb-enc" v-model="f.encBRL" inputmode="decimal" class="input-field" />
          </div>
        </div>
        <button @click="() => calcular()" :disabled="calculating" class="btn-primary w-full text-sm disabled:opacity-50">
          {{ calculating ? 'Calculando…' : 'Calcular teto' }}
        </button>
        <p v-if="calcError" class="text-xs text-red-700" role="alert">{{ calcError }}</p>
      </section>

      <div v-if="result" class="space-y-4 min-w-0">
        <section class="bg-surface rounded-xl border border-gray-200 p-4 text-center" aria-label="Teto">
          <p class="text-xs text-gray-500">Teto de compra (ROI ≥ {{ roiLabel() }} no período)</p>
          <p class="text-3xl font-bold text-gray-900">{{ formatCents(result.tetoCents) }}</p>
          <p v-if="result.capped" class="text-xs text-amber-700 mt-1">No limite técnico — acima disso o modelo não avalia.</p>
        </section>
        <section class="bg-surface rounded-xl border border-gray-200 p-4" aria-label="Composição no teto">
          <dl class="text-xs text-gray-600 space-y-1">
            <div class="flex justify-between"><dt>ROI no teto</dt><dd class="font-medium">{{ formatBp(result.roiNoTetoBp) }}</dd></div>
            <div class="flex justify-between"><dt>Resultado no teto</dt><dd class="font-medium">{{ formatCentsSigned(result.resultadoNoTetoCents) }}</dd></div>
            <div class="flex justify-between"><dt>Saídas no teto</dt><dd class="font-medium">{{ formatCents(result.saidasNoTetoCents) }}</dd></div>
          </dl>
          <ul class="text-xs text-gray-600 space-y-1 list-disc pl-4 mt-3">
            <li v-for="(a, i) in result.assumptions" :key="i">{{ a }}</li>
          </ul>
          <ul v-if="result.warnings.length" class="text-xs text-yellow-800 space-y-1 list-disc pl-4 mt-2">
            <li v-for="(w, i) in result.warnings" :key="i">{{ w }}</li>
          </ul>
        </section>
        <div class="no-print">
          <PrintButton label="Imprimir premissas e resultado" />
        </div>
      </div>
      <div v-else-if="!calculating" class="text-sm text-gray-400 py-10 text-center">
        Preencha e calcule o teto. Entradas inválidas retiram o resultado anterior.
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { calculateMaxBid, validateMaxBidInput, type MaxBidError, type MaxBidResult } from '@/domain/investment/maxBid'
import type { RateInput } from '@/domain/financing/types'
import { INITIAL_HYPOTHESIS } from '@/domain/calculators/initialHypothesis'
import { adaptProperty, type PropertySnapshotRef } from '@/domain/property/propertyAdapter'
import { dataService } from '@/services/dataService'
import { trackEvent } from '@/services/analytics'
import { formatBp, formatCents, centsToBRLString } from '@/utils/format'
import PrintButton from '@/components/PrintButton.vue'
import { UF_NOMES } from '@/constants/uf'

const route = useRoute()

const f = reactive({
  vendaBRL: '', mes: INITIAL_HYPOTHESIS.vendaMes, aqBRL: '', itbiPct: '3', escrPct: '2', downPct: '20',
  reformaBRL: '', desocBRL: '', manutBRL: '', encBRL: '',
  rateKind: 'effective-annual' as RateInput['kind'], ratePct: INITIAL_HYPOTHESIS.taxaAnualPercent, prazo: INITIAL_HYPOTHESIS.prazoMeses, sistema: 'PRICE' as 'SAC' | 'PRICE',
  despFixBRL: '', despPct: '', impostoBRL: '', roiPct: '0',
})
const prefill = ref<PropertySnapshotRef | null>(null)
const hypothesisNotice = INITIAL_HYPOTHESIS.notice
const errors = ref<MaxBidError[]>([])
const result = ref<MaxBidResult | null>(null)
const calcError = ref('')
const calculating = ref(false)
let lastHash = ''

const BRL_RE = /^\d+(?:\.\d{1,2})?$/
const INT_RE = /^\d+$/

function brl(raw: string, emptyZero = true): string | null {
  const v = raw.trim()
  if (v === '' && emptyZero) return '0'
  if (!BRL_RE.test(v)) return null
  const [int, frac = ''] = v.split('.')
  return (BigInt(int) * 100n + BigInt(frac.padEnd(2, '0'))).toString()
}

function pct(raw: string): string | null {
  const v = raw.trim()
  if (v === '') return '0'
  if (!/^\d+(?:\.\d{1,10})?$/.test(v)) return null
  const [int, frac = ''] = v.split('.')
  const digits = (int + frac).replace(/^0+(?=\d)/, '') || '0'
  const scale = frac.length + 2
  if (scale <= digits.length) {
    const head = digits.slice(0, digits.length - scale) || '0'
    const tail = digits.slice(digits.length - scale).replace(/0+$/, '')
    return tail ? `${head}.${tail}` : head
  }
  return `0.${'0'.repeat(scale - digits.length)}${digits}`
}

function roiLabel(): string {
  return `${Number(f.roiPct || '0').toLocaleString('pt-BR')}%`
}

function formatCentsSigned(cents: string): string {
  const v = BigInt(cents)
  return v < 0n ? `−${formatCents((-v).toString())}` : formatCents(cents)
}

onMounted(async () => {
  const uf = typeof route.query.uf === 'string' ? route.query.uf.toUpperCase() : ''
  const numero = typeof route.query.imovel === 'string' ? route.query.imovel : ''
  if (uf && Object.prototype.hasOwnProperty.call(UF_NOMES, uf) && /^[A-Za-z0-9-]{1,32}$/.test(numero)) {
    try {
      const imovel = await dataService.detalhe(uf, numero)
      if (imovel) {
        const ref = adaptProperty(imovel, await dataService.getMeta())
        prefill.value = ref
        const saida = ref.appraisalCents ?? ref.priceCents
        if (saida) f.vendaBRL = centsToBRLString(saida)
        await calcular(true)
      }
    } catch {
      // Catálogo indisponível: ferramenta genérica continua funcionando.
    }
  }
})

async function calcular(auto = false) {
  errors.value = []
  calcError.value = ''
  const intr = (raw: string) => (INT_RE.test(raw.trim()) ? Number(raw) : null)
  const venda = brl(f.vendaBRL, false)
  const mes = intr(f.mes)
  const parts: [string | null, string, string][] = [
    [venda, 'precoSaidaCents', 'Preço de saída inválido.'],
    [brl(f.aqBRL), 'despAquisicaoCents', 'Custos fixos inválidos.'],
    [brl(f.reformaBRL), 'reformaCents', 'Reforma inválida.'],
    [brl(f.desocBRL), 'desocupacaoCents', 'Desocupação inválida.'],
    [brl(f.manutBRL), 'manutencaoMensalCents', 'Manutenção inválida.'],
    [brl(f.encBRL), 'encargosMensaisCents', 'Encargos inválidos.'],
    [brl(f.despFixBRL), 'despVendaFixasCents', 'Despesas fixas inválidas.'],
    [brl(f.impostoBRL), 'impostoCents', 'Imposto inválido.'],
  ]
  for (const [v, field, message] of parts) {
    if (v === null) errors.value.push({ field, code: 'CENTS_FORMAT', message })
  }
  const fracs: [string | null, string, string][] = [
    [pct(f.itbiPct), 'itbiFrac', 'ITBI inválido.'],
    [pct(f.escrPct), 'escrituraFrac', 'Escritura inválida.'],
    [pct(f.downPct), 'entradaFrac', 'Entrada inválida.'],
    [pct(f.despPct), 'despVendaPct', 'Percentual de venda inválido.'],
    [pct(f.roiPct), 'roiMinimoFrac', 'Retorno mínimo inválido.'],
    [pct(f.ratePct), 'taxa', 'Taxa inválida.'],
  ]
  for (const [v, field, message] of fracs) {
    if (v === null) errors.value.push({ field, code: 'FRAC_FORMAT', message })
  }
  if (mes === null) errors.value.push({ field: 'mes', code: 'MONTH_RANGE', message: 'Mês inválido.' })
  if (!INT_RE.test(f.prazo.trim())) errors.value.push({ field: 'prazoMeses', code: 'TERM_TYPE', message: 'Prazo inválido.' })
  if (errors.value.length) {
    result.value = null
    return
  }
  const rate: RateInput = f.rateKind === 'nominal-annual'
    ? { kind: 'nominal-annual', value: pct(f.ratePct) as string, compoundsPerYear: 12 }
    : { kind: f.rateKind, value: pct(f.ratePct) as string }
  const dto = {
    schemaVersion: 1 as const,
    precoSaidaCents: venda as string,
    mes: mes as number,
    despAquisicaoCents: brl(f.aqBRL) as string,
    itbiFrac: pct(f.itbiPct) as string,
    escrituraFrac: pct(f.escrPct) as string,
    reformaCents: brl(f.reformaBRL) as string,
    desocupacaoCents: brl(f.desocBRL) as string,
    manutencaoMensalCents: brl(f.manutBRL) as string,
    encargosMensaisCents: brl(f.encBRL) as string,
    entradaFrac: pct(f.downPct) as string,
    taxa: rate,
    prazoMeses: Number(f.prazo),
    sistema: f.sistema,
    despVendaFixasCents: brl(f.despFixBRL) as string,
    despVendaPct: pct(f.despPct) as string,
    impostoCents: brl(f.impostoBRL) as string,
    roiMinimoFrac: pct(f.roiPct) as string,
  }
  const checked = validateMaxBidInput(dto)
  if (!checked.ok) {
    errors.value = checked.errors
    result.value = null
    return
  }
  calculating.value = true
  await new Promise(resolve => setTimeout(resolve, 30))
  try {
    result.value = calculateMaxBid(checked.input)
    if (auto) return // hipótese aplicada no mount não é cálculo do usuário
    const hash = JSON.stringify(dto)
    if (hash !== lastHash) {
      lastHash = hash
      trackEvent('imovue_maxbid_calculated', {
        engine_version: 'investment-v1',
        system: f.sistema,
        result: 'ok',
      })
    }
  } catch (e) {
    calcError.value = e instanceof Error ? e.message : 'Não foi possível calcular o teto.'
    result.value = null
    trackEvent('imovue_maxbid_calculated', {
      engine_version: 'investment-v1',
      system: f.sistema,
      result: 'error',
      error_code: 'MAXBID_FAILED',
    })
  } finally {
    calculating.value = false
  }
}
</script>
