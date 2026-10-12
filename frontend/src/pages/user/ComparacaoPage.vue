<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 print-report">
    <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900">Comparar imóveis</h1>
    <p class="text-sm text-gray-500 mt-1">2 a 3 imóveis, mesma metodologia e versões. Desconhecidos explícitos.</p>
    <button v-if="retorno" @click="voltar" class="text-xs font-semibold text-brand-500 hover:text-brand-600 mt-2 no-print">← Voltar (contexto preservado)</button>

    <div v-if="loading" class="text-center py-10 text-sm text-gray-500">Carregando imóveis…</div>
    <div v-else-if="missing.length" class="bg-amber-50 border border-amber-200 rounded-xl p-4 mt-4 text-sm text-amber-800" role="alert">
      Não encontrados: {{ missing.join(', ') }}. A comparação usa os {{ entries.length }} localizados.
      <router-link to="/mapa" class="underline font-medium">Voltar ao mapa</router-link>
    </div>

    <div v-if="!loading && entries.length < 2" class="text-center py-10">
      <p class="text-sm text-gray-500">Selecione 2 ou 3 imóveis na lista ou no mapa para comparar.</p>
      <router-link to="/mapa" class="btn-primary mt-4 inline-block">Explorar no mapa</router-link>
    </div>

    <div v-if="entries.length >= 2" class="mt-6 space-y-6">
      <p v-if="basesDiferem" class="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2" role="status">
        Bases de área diferentes entre os imóveis (privativa/terreno/total) — o preço/m² não é diretamente comparável. Veja a base em cada coluna.
      </p>
      <section class="bg-white rounded-xl border border-gray-200 overflow-hidden" aria-label="Comparativo">
        <div class="overflow-x-auto">
          <table class="w-full text-xs min-w-[560px]">
            <thead>
              <tr class="bg-gray-50 text-gray-500 text-left">
                <th class="px-3 py-2 font-medium">Critério</th>
                <th v-for="e in entries" :key="e.numero" class="px-3 py-2 font-medium text-right">{{ e.tipo || 'Imóvel' }} · {{ e.cidade }}</th>
              </tr>
            </thead>
            <tbody>
              <tr class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-500">Preço</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right font-bold text-gray-900">{{ fmt(e.preco) }}</td>
              </tr>
              <tr class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-500">Desconto / avaliação</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right">{{ desconto(e) }}</td>
              </tr>
              <tr class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-500">Score ({{ SCORE_MAX }}, {{ SCORE_VERSION }})</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right font-bold">★ {{ e.score }}/{{ e.scoreMax }}</td>
              </tr>
              <tr class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-500">Referência do Score</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right text-gray-500">{{ e.scoreRef }}</td>
              </tr>
              <tr class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-500">Preço/m² (base)</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right">{{ e.precoM2 ? `R$ ${e.precoM2.toLocaleString('pt-BR')} (${baseLabel(e.areaBase)})` : '—' }}</td>
              </tr>
              <tr class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-500">Subtotal de aquisição</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right font-medium">{{ e.subtotalAquisicao ? formatCents(e.subtotalAquisicao) : '—' }}</td>
              </tr>
              <tr class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-500">Financiamento</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right text-gray-600">{{ curto(e.financiamento) }}</td>
              </tr>
              <tr class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-500">Ocupação</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right text-gray-600">{{ curto(e.ocupacao) }}</td>
              </tr>
              <tr class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-500">Localização</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right text-gray-600">{{ e.precisao }}</td>
              </tr>
              <tr class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-500">Observado em coletas</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right">{{ e.observacoesColetas ?? '—' }}</td>
              </tr>
              <tr class="border-t border-gray-100">
                <td class="px-3 py-2 text-gray-500">Desconhecidos</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right text-amber-700">{{ e.desconhecidos.join('; ') }}</td>
              </tr>
              <tr class="border-t border-gray-100 no-print">
                <td class="px-3 py-2 text-gray-500">Abrir</td>
                <td v-for="e in entries" :key="e.numero" class="px-3 py-2 text-right">
                  <router-link :to="`/imovel/${e.numero}?uf=${e.uf}`" class="link-btn block">Detalhes →</router-link>
                  <router-link :to="`/ferramentas/viabilidade?uf=${e.uf}&imovel=${e.numero}`" class="link-btn block mt-1">Viabilidade →</router-link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <p class="text-[11px] text-gray-400">Capital requerido aproximado pelo subtotal de aquisição (sem financiamento considerado — ver Viabilidade). Comparação não é recomendação de compra.</p>
      <div class="no-print">
        <button @click="print" class="btn-secondary text-sm">🖨️ Imprimir comparativo</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSeoHead } from '@/composables/useSeoHead'
import { useExplorationState, type ReturnContext } from '@/composables/useExplorationState'
import { parseCompareQuery } from '@/composables/useSmartSearch'
import { averagePrice, SCORE_MAX, SCORE_VERSION } from '@/domain/score/score'
import { buildComparisonEntry, type ComparisonEntry } from '@/domain/property/compare'
import { dataService } from '@/services/dataService'
import { formatCents } from '@/utils/format'

useSeoHead({ title: 'Comparar imóveis', description: 'Compare 2 ou 3 imóveis da Caixa lado a lado.', robots: 'noindex,follow' })

const route = useRoute()
const router = useRouter()
const exp = useExplorationState()
const retorno = ref<ReturnContext | null>(null)
const loading = ref(true)
const entries = ref<ComparisonEntry[]>([])
const missing = ref<string[]>([])

const basesDiferem = computed(() => {
  const bases = new Set(entries.value.map(e => e.areaBase ?? 'none'))
  return bases.size > 1
})

function fmt(v: number | null): string {
  return v == null ? '—' : `R$ ${v.toLocaleString('pt-BR')}`
}

function desconto(e: ComparisonEntry): string {
  if (e.desconto == null || e.desconto <= 0 || e.desconto > 100) return 'não informado'
  return `−${Math.round(e.desconto)}%`
}

function baseLabel(base: ComparisonEntry['areaBase']): string {
  return base === 'privativa' ? 'área privativa' : base === 'terreno' ? 'terreno' : base === 'total' ? 'área total' : '—'
}

function curto(text: string): string {
  return text.length > 90 ? `${text.slice(0, 90)}…` : text
}

function print() {
  window.print()
}

function voltar() {
  if (!retorno.value) {
    router.push('/mapa')
    return
  }
  router.push({ path: retorno.value.path, query: { ...retorno.value.query } })
}

onMounted(async () => {
  retorno.value = exp.readReturn()
  let items = parseCompareQuery(route.query as Record<string, unknown>)
  if (!items.length && exp.compare.value.length) {
    items = exp.compare.value.map(c => ({ ...c }))
  }
  const hist = await dataService.getHistorico().catch(() => null)
  const avgCache = new Map<string, number>()
  async function ufAvg(uf: string): Promise<number> {
    if (!avgCache.has(uf)) {
      try {
        const found = await dataService.listar(uf, { size: 99999 })
        avgCache.set(uf, averagePrice(found.content))
      } catch {
        avgCache.set(uf, 0)
      }
    }
    return avgCache.get(uf) ?? 0
  }
  for (const item of items.slice(0, 3)) {
    try {
      const imovel = await dataService.detalhe(item.uf, item.numero)
      if (!imovel) {
        missing.value.push(`${item.numero}/${item.uf}`)
        continue
      }
      const avg = await ufAvg(imovel.uf)
      entries.value.push(buildComparisonEntry(imovel, avg, hist?.properties[imovel.numeroImovel] ?? null))
    } catch {
      missing.value.push(`${item.numero}/${item.uf}`)
    }
  }
  loading.value = false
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
