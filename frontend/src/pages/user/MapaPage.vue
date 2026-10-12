<template>
  <div class="min-h-[calc(100vh-64px)] flex flex-col">
    <!-- Barra da exploração -->
    <div class="bg-white border-b border-gray-200 px-4 py-2 shrink-0">
      <div class="flex items-center gap-2 flex-wrap">
        <nav class="flex items-center gap-1.5 text-xs text-gray-400" aria-label="Nível geográfico">
          <button @click="voltarBrasil" class="hover:text-brand-500 font-medium">Brasil</button>
          <template v-if="exp.uf.value">
            <span>/</span>
            <button @click="voltarUf" class="hover:text-brand-500 font-medium">{{ exp.uf.value }}</button>
          </template>
          <template v-if="exp.filtros.cidade">
            <span>/</span>
            <span class="text-gray-600">{{ exp.filtros.cidade }}</span>
          </template>
        </nav>
        <h1 class="text-sm font-bold text-gray-900">Explorar no mapa</h1>
        <div class="flex items-center gap-1 ml-auto" role="group" aria-label="Alternar visualização">
          <button @click="mudarView('lista')" :aria-pressed="exp.view.value === 'lista'"
            class="view-btn md:hidden" :class="{ 'view-btn-active': exp.view.value === 'lista' }">Lista</button>
          <button @click="mudarView('mapa')" :aria-pressed="exp.view.value === 'mapa'"
            class="view-btn md:hidden" :class="{ 'view-btn-active': exp.view.value === 'mapa' }">Mapa</button>
        </div>
        <div class="flex items-center gap-1" role="group" aria-label="Modo de exploração">
          <button @click="mudarModo('oportunidades')" :aria-pressed="exp.modo.value === 'oportunidades'"
            class="view-btn" :class="{ 'view-btn-active': exp.modo.value === 'oportunidades' }">Oportunidades</button>
          <button @click="mudarModo('descontos')" :aria-pressed="exp.modo.value === 'descontos'"
            class="view-btn" :class="{ 'view-btn-active': exp.modo.value === 'descontos' }">Descontos</button>
        </div>
      </div>
      <p v-if="coletaLabel" class="text-[11px] text-gray-400 mt-1">{{ coletaLabel }}</p>
      <p v-if="exp.notice.value" class="text-[11px] text-amber-700 mt-1" role="status">{{ exp.notice.value }}</p>
    </div>

    <!-- Visão Brasil (sem UF): resumos, sem pins nacionais -->
    <div v-if="!exp.uf.value" class="flex-1 overflow-auto">
      <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h2 class="text-2xl font-extrabold text-gray-900">Explore o Brasil pelo mapa</h2>
        <p class="text-sm text-gray-500 mt-1">Escolha um estado para ver cidades e imóveis. Resumos gerais da coleta — selecione a região para filtrar.</p>
        <div v-if="loadingResumo" class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
          <div v-for="i in 8" :key="i" class="skeleton h-24 rounded-xl"></div>
        </div>
        <div v-else-if="resumo" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mt-6">
          <button v-for="r in resumo.porUf" :key="r.uf" @click="escolherUf(r.uf)"
            class="bg-white border border-gray-200 rounded-xl p-4 text-left hover:border-brand-300 hover:shadow-sm transition-all">
            <div class="font-bold text-gray-900">{{ r.uf }}</div>
            <div class="text-xs text-gray-500 mt-1">{{ r.total.toLocaleString('pt-BR') }} imóveis · {{ r.comLocalizacao.toLocaleString('pt-BR') }} no mapa</div>
            <div class="text-xs text-green-700 mt-0.5">até {{ r.maiorDesconto }}% de desconto</div>
          </button>
        </div>
        <p v-else class="text-sm text-red-700 mt-6" role="alert">Não foi possível carregar o resumo nacional. <button class="underline" @click="loadResumo()">Tentar novamente</button></p>
        <div class="mt-8 text-center">
          <router-link to="/imoveis" class="text-sm font-medium text-brand-500 hover:text-brand-600">Prefere buscar por texto? Ir para a listagem →</router-link>
        </div>
      </div>
    </div>

    <!-- Exploração da UF -->
    <div v-else class="flex-1 flex flex-col min-h-0">
      <!-- Filtros compartilhados -->
      <div class="bg-white border-b border-gray-200 px-4 py-2 shrink-0">
        <div class="flex items-center gap-2 flex-wrap">
          <select v-model="ufSel" class="text-xs border border-gray-200 rounded px-2 py-1 font-medium" aria-label="Estado">
            <option v-for="u in ufsDisponiveis" :key="u" :value="u">{{ u }}</option>
          </select>
          <select v-model="exp.filtros.cidade" @change="onCidadeChange" class="text-xs border border-gray-200 rounded px-2 py-1" aria-label="Cidade">
            <option value="">Todas as cidades</option>
            <option v-for="c in cidades" :key="c.nome" :value="c.nome">{{ c.nome }} ({{ c.count }})</option>
          </select>
          <select v-model="exp.filtros.tipoImovel" @change="onFiltrosChange" class="text-xs border border-gray-200 rounded px-2 py-1" aria-label="Tipo">
            <option value="">Todos os tipos</option>
            <option v-for="t in tipos" :key="t" :value="t">{{ t }}</option>
          </select>
          <input v-model.number="exp.filtros.precoMax" @change="onFiltrosChange" type="number" min="0" placeholder="Preço máx" class="text-xs border border-gray-200 rounded px-2 py-1 w-24" aria-label="Preço máximo" />
          <input v-model.number="exp.filtros.descontoMin" @change="onFiltrosChange" type="number" min="0" max="100" placeholder="Desc. mín %" class="text-xs border border-gray-200 rounded px-2 py-1 w-24" aria-label="Desconto mínimo" />
          <input v-model.number="exp.filtros.scoreMin" @change="onFiltrosChange" type="number" min="0" max="91" placeholder="Score mín" class="text-xs border border-gray-200 rounded px-2 py-1 w-24" aria-label="Score mínimo (0 a 91)" />
          <select v-model="exp.filtros.sort" @change="onFiltrosChange" class="text-xs border border-gray-200 rounded px-2 py-1" aria-label="Ordenação">
            <option value="">Ordem do catálogo</option>
            <option value="percentualDesconto,desc">Maior desconto</option>
            <option value="precoVenda,asc">Menor preço</option>
            <option value="precoVenda,desc">Maior preço</option>
          </select>
          <select v-model="exp.filtros.financiamento" @change="onFiltrosChange" class="text-xs border border-gray-200 rounded px-2 py-1" aria-label="Financiamento">
            <option value="">Financ.: todos</option><option value="Sim">Aceita</option><option value="Não">Não aceita</option>
          </select>
          <select v-model="exp.filtros.ocupado" @change="onFiltrosChange" class="text-xs border border-gray-200 rounded px-2 py-1" aria-label="Ocupação confirmada">
            <option :value="undefined">Ocupação: todas</option>
            <option :value="false">Desocupado</option><option :value="true">Ocupado</option>
          </select>
        </div>
        <div v-if="chips.length" class="flex flex-wrap gap-1.5 mt-2" aria-label="Filtros aplicados">
          <button v-for="chip in chips" :key="chip.key" @click="removerChip(chip.key)"
            class="inline-flex items-center gap-1 rounded-full bg-brand-50 text-brand-700 border border-brand-100 px-2 py-1 text-[11px]"
            :aria-label="`Remover filtro: ${chip.label}`">{{ chip.label }} <span aria-hidden="true">×</span></button>
        </div>
        <div class="flex items-center gap-2 flex-wrap mt-2 text-xs">
          <label class="inline-flex items-center gap-1 text-gray-600">
            <input type="checkbox" v-model="autoChk" class="accent-blue-600" /> Atualizar ao mover o mapa
          </label>
          <button @click="buscarNestaArea" class="link-btn">Buscar nesta área</button>
          <button @click="enquadrar" class="link-btn">Enquadrar resultados</button>
          <button v-if="exp.bounds.value" @click="limparArea" class="link-btn">Limpar área ({{ contagens.noRecorte }} no recorte)</button>
          <span class="text-gray-400 ml-auto">{{ contagens.filtrados }} filtrados · {{ contagens.posicionados }} no mapa · {{ contagens.semPosicao }} sem posição</span>
        </div>
        <p class="text-[11px] text-gray-400 mt-1">{{ legendMeta.legend }} {{ legendMeta.methodology }}</p>
      </div>

      <!-- Erro / vazio de carga -->
      <div v-if="loadError" class="p-6 text-center" role="alert">
        <p class="text-sm text-red-700">Não foi possível carregar os imóveis de {{ exp.uf.value }}.</p>
        <button class="btn-secondary mt-3" @click="loadUfData(exp.uf.value)">Tentar novamente</button>
      </div>
      <div v-else-if="loading" class="p-6 text-center text-sm text-gray-500">Carregando imóveis…</div>

      <!-- Lista + mapa -->
      <div v-else class="flex-1 flex min-h-0 md:grid md:grid-cols-[400px_1fr]">
        <!-- Lista (sempre acessível: teclado, leitor de tela, sem coordenadas) -->
        <section :class="exp.view.value === 'lista' ? 'flex-1 overflow-auto' : 'hidden'"
          class="md:flex md:flex-col md:min-h-0 md:border-r md:border-gray-200 bg-gray-50" aria-label="Resultados">
          <div class="p-3 space-y-2 overflow-auto">
            <div v-if="!lista.length && !semPosicaoVisiveis.length" class="text-center py-10 text-sm text-gray-500">
              Nenhum imóvel para estes filtros. Ajuste os critérios ou limpe a área.
            </div>
            <article v-for="im in lista" :key="im.numeroImovel"
              class="bg-white border rounded-xl p-3"
              :class="isSelected(im) ? 'border-brand-500 ring-1 ring-brand-200' : 'border-gray-200'">
              <button @click="onSelect(im, 'lista')" class="w-full text-left"
                :aria-current="isSelected(im) ? 'true' : undefined">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-semibold text-gray-900">{{ im.tipoImovel || 'Imóvel' }} em {{ im.cidade }}</span>
                  <span v-if="metric(im).hot" class="text-[11px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">{{ metric(im).secondary }}</span>
                  <span v-else class="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">{{ metric(im).secondary }}</span>
                </div>
                <p class="text-xs text-gray-400 mt-0.5">{{ im.bairro }} — {{ im.uf }}</p>
                <p class="text-sm font-bold text-gray-900 mt-1">R$ {{ (im.precoVenda ?? 0).toLocaleString('pt-BR') }}</p>
              </button>
              <button @click="exp.toggleCompare(im.numeroImovel, im.uf)" :aria-pressed="exp.isCompared(im.numeroImovel)"
                class="mt-1 text-[11px] font-semibold" :class="exp.isCompared(im.numeroImovel) ? 'text-brand-600' : 'text-gray-400 hover:text-brand-500'">
                {{ exp.isCompared(im.numeroImovel) ? '✓ Na comparação' : '+ Comparar' }}
              </button>
            </article>
            <button v-if="visiveis < filtradosOrdenados.length" @click="visiveis += 60"
              class="w-full text-center text-xs font-medium text-brand-500 hover:text-brand-600 py-2">
              Mostrar mais ({{ filtradosOrdenados.length - visiveis }} restantes)
            </button>
            <div v-if="semPosicaoVisiveis.length" class="pt-2">
              <h3 class="text-xs font-semibold text-gray-500 px-1 mb-1">Sem posição no mapa ({{ contagens.semPosicao }}) — presença na área não pode ser confirmada</h3>
              <div class="space-y-2">
                <article v-for="im in semPosicaoVisiveis" :key="im.numeroImovel"
                  class="bg-white border border-dashed rounded-xl p-3"
                  :class="isSelected(im) ? 'ring-1 ring-brand-200 border-brand-500' : 'border-gray-300'">
                  <button @click="onSelect(im, 'lista')" class="w-full text-left">
                    <span class="text-sm font-semibold text-gray-900">{{ im.tipoImovel || 'Imóvel' }} em {{ im.cidade }} — {{ im.bairro }}</span>
                    <p class="text-sm font-bold text-gray-900 mt-1">R$ {{ (im.precoVenda ?? 0).toLocaleString('pt-BR') }}</p>
                  </button>
                  <button @click="exp.toggleCompare(im.numeroImovel, im.uf)" :aria-pressed="exp.isCompared(im.numeroImovel)"
                    class="mt-1 text-[11px] font-semibold" :class="exp.isCompared(im.numeroImovel) ? 'text-brand-600' : 'text-gray-400 hover:text-brand-500'">
                    {{ exp.isCompared(im.numeroImovel) ? '✓ Na comparação' : '+ Comparar' }}
                  </button>
                </article>
              </div>
            </div>
            <router-link :to="{ path: '/imoveis', query: listaQuery }" class="block text-center text-xs text-brand-500 hover:text-brand-600 py-3">
              Abrir estes filtros na listagem →
            </router-link>
          </div>
        </section>

        <!-- Mapa -->
        <section :class="exp.view.value === 'mapa' ? 'flex-1 relative min-h-[60vh]' : 'hidden'"
          class="md:block md:relative md:min-h-0" aria-label="Mapa de imóveis">
          <div ref="mapEl" class="absolute inset-0 z-0" role="application" aria-label="Mapa interativo dos imóveis filtrados"></div>
          <p v-if="tileError" class="absolute top-2 left-2 right-2 sm:right-auto z-10 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg px-3 py-2" role="alert">
            Mapa indisponível no momento — a lista continua funcionando. <button class="underline font-medium" @click="recarregarTiles">Tentar novamente</button>
          </p>
          <p v-if="!contagens.posicionados" class="absolute top-2 left-2 z-10 bg-white/90 text-xs text-gray-500 rounded-lg px-3 py-2">
            Sem posições para exibir — use a lista. Zoom não converte aproximação em endereço exato.
          </p>

          <!-- Painel do imóvel selecionado -->
          <div v-if="selecionado" ref="panelRef" tabindex="-1"            class="absolute z-20 bg-white border border-gray-200 shadow-xl rounded-xl p-4
                   left-2 right-2 bottom-2 max-h-[55%] overflow-auto
                   sm:left-auto sm:right-3 sm:top-3 sm:bottom-auto sm:w-80 sm:max-h-[calc(100%-1.5rem)]" role="dialog" aria-label="Imóvel selecionado">
            <div class="flex items-start justify-between gap-2">
              <div>
                <p class="text-xs text-gray-400">{{ selecionado.cidade }} / {{ selecionado.bairro }} — {{ selecionado.uf }}</p>
                <h3 class="font-bold text-gray-900">{{ selecionado.tipoImovel || 'Imóvel' }}</h3>
              </div>
              <button @click="fecharPainel" class="text-gray-400 hover:text-gray-600 text-lg leading-none px-1" aria-label="Fechar painel (Esc)">×</button>
            </div>
            <p class="text-xl font-bold text-gray-900 mt-1">R$ {{ (selecionado.precoVenda ?? 0).toLocaleString('pt-BR') }}</p>
            <p v-if="descontoPainel" class="text-xs text-green-700 font-medium">{{ descontoPainel }}</p>
            <div class="flex items-center gap-2 mt-1">
              <span class="text-xs font-bold px-2 py-0.5 rounded" :class="scoreBand(selecionadoScore).classes">★ {{ selecionadoScore }}/91 · {{ scoreBand(selecionadoScore).label }}</span>
            </div>
            <dl class="text-xs text-gray-600 mt-2 space-y-1">
              <div v-if="areaPainel" class="flex justify-between"><dt>Área</dt><dd class="font-medium">{{ areaPainel }}</dd></div>
              <div class="flex justify-between"><dt>Financiamento</dt><dd class="font-medium text-right">{{ financingPainel }}</dd></div>
              <div class="flex justify-between"><dt>Ocupação</dt><dd class="font-medium text-right">{{ ocupacaoPainel }}</dd></div>
              <div class="flex justify-between"><dt>Localização</dt><dd class="font-medium text-right">{{ geoPainel }}</dd></div>
              <div v-if="coincidentes > 1" class="flex justify-between"><dt>Nesta referência</dt><dd class="font-medium">{{ coincidentes }} imóveis (ponto aproximado compartilhado)</dd></div>
            </dl>
            <div class="flex gap-2 mt-3">
              <button @click="fav.toggle(selecionado)" class="btn-secondary flex-1 text-sm"
                :class="fav.isFav(selecionado.numeroImovel) ? 'text-red-600 border-red-300 bg-red-50' : ''">
                {{ fav.isFav(selecionado.numeroImovel) ? '❤️ Favoritado' : '🤍 Favoritar' }}
              </button>
              <router-link :to="`/imovel/${selecionado.numeroImovel}?uf=${selecionado.uf}`" @click="irDetalhe" class="btn-primary flex-1 text-center text-sm">Detalhes →</router-link>
            </div>
            <div class="flex gap-2 mt-2">
              <router-link :to="`/ferramentas/custo-total?uf=${selecionado.uf}&imovel=${encodeURIComponent(selecionado.numeroImovel)}`" @click="irDetalhe" class="btn-secondary flex-1 text-center text-xs">🧮 Custo total</router-link>
              <router-link :to="`/ferramentas/financiamento?uf=${selecionado.uf}&imovel=${encodeURIComponent(selecionado.numeroImovel)}`" @click="irDetalhe" class="btn-secondary flex-1 text-center text-xs" :title="financiamentoTitle">🏦 {{ financiamentoCta }}</router-link>
            </div>
            <div class="mt-2">
              <router-link :to="`/ferramentas/viabilidade?uf=${selecionado.uf}&imovel=${encodeURIComponent(selecionado.numeroImovel)}`" @click="irDetalhe" class="btn-secondary w-full text-center text-xs">📊 Analisar viabilidade</router-link>
            </div>
            <button @click="exp.toggleCompare(selecionado.numeroImovel, selecionado.uf)" :aria-pressed="exp.isCompared(selecionado.numeroImovel)"
              class="mt-2 w-full text-center text-xs font-semibold rounded-lg border px-3 py-2"
              :class="exp.isCompared(selecionado.numeroImovel) ? 'border-brand-500 text-brand-600 bg-brand-50' : 'border-gray-200 text-gray-500'">
              {{ exp.isCompared(selecionado.numeroImovel) ? '✓ Na comparação' : '+ Comparar este imóvel' }}
            </button>
          </div>
        </section>
      </div>
    </div>

    <!-- Barra de comparação -->
    <div v-if="exp.compare.value.length" class="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 bg-gray-900 text-white rounded-full shadow-xl px-4 py-2 flex items-center gap-3 no-print">
      <span class="text-xs font-semibold">{{ exp.compare.value.length }}/3 na comparação</span>
      <button @click="irComparar" :disabled="exp.compare.value.length < 2" class="text-xs font-bold bg-white text-gray-900 rounded-full px-3 py-1 disabled:opacity-50">
        Comparar →
      </button>
      <button @click="exp.clearCompare()" class="text-xs text-gray-300 hover:text-white" aria-label="Limpar comparação">×</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSeoHead } from '@/composables/useSeoHead'
import { useCatalogoStore } from '@/stores/catalogo'
import { useExplorationState } from '@/composables/useExplorationState'
import { useFavoritos } from '@/composables/useFavoritos'
import { dataService } from '@/services/dataService'
import { trackEvent } from '@/services/analytics'
import { filterProperties, sortProperties, filterByScoreMin } from '@/services/propertySearch'
import { searchToQuery, describeSearch, parseExplorationQuery, buildCompareQuery } from '@/composables/useSmartSearch'
import { calcScore, averagePrice } from '@/domain/score/score'
import { MODE_META, pinMetric, scoreBand } from '@/domain/exploration/modes'
import { splitByBounds, type Bounds } from '@/domain/exploration/viewport'
import { getFinancingStatus, getFgtsStatus, getOccupancyStatus, getGeoPrecision, geoPrecisionLabel } from '@/domain/property/knowledge'
import type { Imovel, ResumoBrasil, MapMode } from '@/types'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'

useSeoHead({ title: 'Explorar no mapa', description: 'Explore imóveis da Caixa pelo mapa: Brasil, estado, cidade e imóvel.', robots: 'noindex,follow' })

const route = useRoute()
const router = useRouter()
const store = useCatalogoStore()
const exp = useExplorationState()
const fav = useFavoritos()

const ufsDisponiveis = ref<string[]>([])
const resumo = ref<ResumoBrasil | null>(null)
const loadingResumo = ref(false)
const coletaRef = ref('')
const all = ref<Imovel[]>([])
const ufAvg = ref(0)
const scores = ref(new Map<string, number>())
const cidades = ref<{ nome: string; count: number }[]>([])
const tipos = ref<string[]>([])
const loading = ref(false)
const loadError = ref(false)
const tileError = ref(false)
const visiveis = ref(60)
const mapEl = ref<HTMLElement>()
const panelRef = ref<HTMLElement>()

let map: L.Map | null = null
let mapContainer: HTMLElement | null = null
let cluster: any = null
let tileLayer: L.TileLayer | null = null
let suppressMove = false
let debounceTimer: ReturnType<typeof setTimeout> | null = null
let requestVersion = 0
let syncing = false

const ufSel = computed({
  get: () => exp.uf.value,
  set: (v: string) => { if (v) escolherUf(v) },
})
const autoChk = computed({
  get: () => exp.autoUpdate.value,
  set: (v: boolean) => { exp.setAutoUpdate(v) },
})

const coletaLabel = computed(() => coletaRef.value
  ? `Dados: ${coletaRef.value} · origem: listas públicas da CAIXA · posições aproximadas (bairro/cidade)`
  : '')

/* ---------- filtros / partição ---------- */

const baseFiltrados = computed(() => {
  const { scoreMin: _s, ...rest } = exp.filtros
  const filtered = filterProperties(all.value, rest)
  if (typeof exp.filtros.scoreMin === 'number') {
    return filterByScoreMin(filtered, im => scores.value.get(im.numeroImovel) ?? calcScore(im, ufAvg.value), exp.filtros.scoreMin)
  }
  return filtered
})

const filtradosOrdenados = computed(() => sortProperties(baseFiltrados.value, exp.filtros.sort))
const particao = computed(() => splitByBounds(filtradosOrdenados.value, exp.bounds.value))
const posicionados = computed(() => particao.value.inside.filter(im => im.lat != null && im.lng != null))
const lista = computed(() => filtradosOrdenados.value.filter(im => im.lat != null && im.lng != null).slice(0, visiveis.value))
const semPosicaoVisiveis = computed(() => particao.value.unpositioned.slice(0, 20))

const contagens = computed(() => ({
  filtrados: filtradosOrdenados.value.length,
  posicionados: posicionados.value.length,
  semPosicao: particao.value.unpositioned.length,
  noRecorte: exp.bounds.value ? particao.value.inside.length : filtradosOrdenados.value.length,
}))

const legendMeta = computed(() => MODE_META[exp.modo.value as MapMode] ?? MODE_META.oportunidades)
const listaQuery = computed(() => exp.uf.value ? searchToQuery({ ...exp.filtros }, exp.uf.value) : {})

const chipKeys = ['cidade', 'bairro', 'tipoImovel', 'modalidade', 'financiamento', 'precoMin', 'precoMax', 'descontoMin', 'quartosMin', 'quartosMax', 'vagasMin', 'ocupado', 'scoreMin', 'sort'] as const
const chips = computed(() => chipKeys
  .filter(key => (exp.filtros[key] as unknown) != null && exp.filtros[key] !== '')
  .map(key => ({ key, label: describeSearch({ [key]: exp.filtros[key] }, null) })))

function metric(im: Imovel) {
  return pinMetric(im, scores.value.get(im.numeroImovel) ?? calcScore(im, ufAvg.value), exp.modo.value as MapMode)
}

/* ---------- seleção / painel ---------- */

const selecionado = computed(() => {
  const s = exp.selection.value
  if (!s) return null
  return all.value.find(i => i.numeroImovel === s.numero) ?? null
})
const selecionadoScore = computed(() => selecionado.value
  ? (scores.value.get(selecionado.value.numeroImovel) ?? calcScore(selecionado.value, ufAvg.value)) : 0)
const descontoPainel = computed(() => {
  const im = selecionado.value
  if (!im?.percentualDesconto || im.percentualDesconto <= 0 || im.percentualDesconto > 100) return ''
  return `−${im.percentualDesconto.toFixed(0)}% sobre avaliação${im.valorAvaliacao ? ` (R$ ${im.valorAvaliacao.toLocaleString('pt-BR')})` : ''}`
})
const areaPainel = computed(() => {
  const im = selecionado.value
  const area = im?.areaPrivativa || im?.areaTerreno || im?.areaTotal
  return area && area > 0 ? `${area}m²` : ''
})
const financingPainel = computed(() => selecionado.value ? getFinancingStatus(selecionado.value).label : '')
const ocupacaoPainel = computed(() => {
  if (!selecionado.value) return ''
  const o = getOccupancyStatus(selecionado.value).label
  return `${o} · FGTS: ${getFgtsStatus().label}`
})
const geoPainel = computed(() => selecionado.value ? geoPrecisionLabel(getGeoPrecision(selecionado.value)) : '')
const coincidentes = computed(() => {
  const im = selecionado.value
  if (!im?.lat || !im?.lng) return 0
  const key = `${im.lat.toFixed(5)},${im.lng.toFixed(5)}`
  return posicionados.value.filter(p => `${p.lat!.toFixed(5)},${p.lng!.toFixed(5)}` === key).length
})

function isSelected(im: Imovel) {
  return exp.selection.value?.numero === im.numeroImovel
}

function onSelect(im: Imovel, origin: 'mapa' | 'lista') {
  void origin
  exp.select(im.numeroImovel, im.uf)
  if (im.lat != null && im.lng != null && map) {
    suppressMove = true
    map.panTo([im.lat, im.lng], { animate: true })
    setTimeout(() => { suppressMove = false }, 500)
  }
  trackEvent('imovue_map_property_selected', {
    property_id: im.numeroImovel, property_uf: im.uf,
    property_city: im.cidade, property_type: im.tipoImovel, mode: exp.modo.value,
  })
  syncUrl()
  nextTick(() => panelRef.value?.focus())
}

function fecharPainel() {
  exp.clearSelection()
  syncUrl()
  mapEl.value?.focus()
}

function irDetalhe() {
  exp.captureReturn(route.path, exp.toQuery())
}

function irComparar() {
  exp.captureReturn(route.path, exp.toQuery())
  router.push({ path: '/comparar', query: buildCompareQuery(exp.compare.value) })
}

const financiamentoCta = computed(() => {
  if (!selecionado.value) return 'Simular financiamento'
  return getFinancingStatus(selecionado.value).status === 'yes' ? 'Simular financiamento' : 'Financiamento (genérico)'
})
const financiamentoTitle = computed(() => {
  if (!selecionado.value) return ''
  return getFinancingStatus(selecionado.value).status === 'yes'
    ? 'Anúncio financiável: preço pré-preenchido'
    : 'Elegibilidade não confirmada nos dados: ferramenta genérica, sem presumir aprovação'
})

function removerChip(key: (typeof chipKeys)[number]) {
  if (key === 'sort') exp.filtros.sort = ''
  else (exp.filtros[key] as unknown) = undefined
  visiveis.value = 60
  onFiltrosChange()
}

/* ---------- navegação geográfica ---------- */

function escolherUf(next: string) {
  exp.setUf(next)
  store.ufSelecionada = next
  visiveis.value = 60
  syncUrl()
  void loadUfData(next, true)
}

function voltarBrasil() {
  exp.setUf('')
  store.ufSelecionada = ''
  syncUrl()
  void loadResumo()
}

function voltarUf() {
  exp.filtros.cidade = undefined
  visiveis.value = 60
  onFiltrosChange()
  if (map) enquadrar()
}

function onFiltrosChange() {
  visiveis.value = 60
  syncUrl()
}

function onCidadeChange() {
  visiveis.value = 60
  syncUrl()
  if (!map || !exp.filtros.cidade) return
  const items = posicionados.value.filter(i => i.cidade === exp.filtros.cidade)
  if (items.length) {
    suppressMove = true
    map.fitBounds(L.latLngBounds(items.map(i => [i.lat!, i.lng!] as [number, number])), { padding: [30, 30] })
    setTimeout(() => { suppressMove = false }, 500)
  }
}

function mudarModo(next: MapMode) {
  exp.setModo(next)
  trackEvent('imovue_exploration_view_changed', { view: exp.view.value, mode: next })
  syncUrl()
}

function mudarView(next: 'mapa' | 'lista') {
  exp.setView(next)
  trackEvent('imovue_exploration_view_changed', { view: next, mode: exp.modo.value })
  syncUrl()
  if (next === 'mapa') nextTick(() => map?.invalidateSize())
}

/* ---------- viewport ---------- */

function currentBounds(): Bounds | null {
  if (!map) return null
  const b = map.getBounds()
  return { south: b.getSouth(), north: b.getNorth(), west: b.getWest(), east: b.getEast() }
}

function onMoveEnd() {
  if (suppressMove || !map || !exp.uf.value) return
  if (!exp.autoUpdate.value) return
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    exp.bounds.value = currentBounds()
    trackEvent('imovue_map_area_applied', { mode: exp.modo.value, action: 'auto' })
  }, 300)
}

function buscarNestaArea() {
  exp.bounds.value = currentBounds()
  trackEvent('imovue_map_area_applied', { mode: exp.modo.value, action: 'manual' })
}

function limparArea() {
  exp.bounds.value = null
}

function enquadrar() {
  if (!map) return
  const items = posicionados.value.length ? posicionados.value : all.value.filter(i => i.lat != null && i.lng != null)
  if (!items.length) return
  suppressMove = true
  map.fitBounds(L.latLngBounds(items.map(i => [i.lat!, i.lng!] as [number, number])), { padding: [30, 30] })
  setTimeout(() => { suppressMove = false }, 500)
}

/* ---------- dados ---------- */

function syncUrl() {
  if (syncing) return
  syncing = true
  router.replace({ path: '/mapa', query: exp.toQuery() }).finally(() => { syncing = false })
}

async function loadResumo() {
  loadingResumo.value = true
  try {
    resumo.value = await dataService.getResumoBrasil()
    const meta = await dataService.getMeta()
    coletaRef.value = meta
      ? `${new Date(meta.finishedAt || meta.generatedAt).toLocaleDateString('pt-BR')}${meta.collectionId ? ` · ${meta.collectionId}` : ''}`
      : (resumo.value ? new Date(resumo.value.generatedAt).toLocaleDateString('pt-BR') : '')
  } finally {
    loadingResumo.value = false
  }
}

async function loadUfData(ufParam: string, refit = false) {
  if (!ufParam) return
  const version = ++requestVersion
  loading.value = true
  loadError.value = false
  try {
    const [found, meta] = await Promise.all([
      dataService.listar(ufParam, { size: 99999 }, { strict: true }),
      dataService.getMeta(),
    ])
    if (version !== requestVersion) return // descarta resposta atrasada
    all.value = found.content
    ufAvg.value = averagePrice(all.value)
    const mapScores = new Map<string, number>()
    for (const im of all.value) mapScores.set(im.numeroImovel, calcScore(im, ufAvg.value))
    scores.value = mapScores
    const count = new Map<string, number>()
    for (const im of all.value) count.set(im.cidade, (count.get(im.cidade) || 0) + 1)
    cidades.value = [...count.entries()].map(([nome, c]) => ({ nome, count: c })).sort((a, b) => a.nome.localeCompare(b.nome))
    tipos.value = [...new Set(all.value.map(i => i.tipoImovel).filter(Boolean) as string[])].sort()
    coletaRef.value = meta
      ? `${new Date(meta.finishedAt || meta.generatedAt).toLocaleDateString('pt-BR')}${meta.collectionId ? ` · ${meta.collectionId}` : ''}`
      : ''
    // Seleção por entrada direta (?selecao=).
    const sel = exp.selection.value
    if (sel && sel.uf === ufParam) {
      const foundSel = all.value.find(i => i.numeroImovel === sel.numero)
      if (!foundSel) exp.notice.value = `Imóvel ${sel.numero} não encontrado em ${ufParam}.`
      else if (foundSel.lat != null && foundSel.lng != null && map) {
        suppressMove = true
        map.setView([foundSel.lat, foundSel.lng], Math.max(map.getZoom(), 13))
        setTimeout(() => { suppressMove = false }, 500)
      }
    }
    nextTick(() => {
      ensureMap()
      renderMarkers()
      if (refit) enquadrar()
    })
  } catch {
    if (version !== requestVersion) return
    loadError.value = true
  } finally {
    if (version === requestVersion) loading.value = false
  }
}

/* ---------- mapa ---------- */

function formatPrice(v: number | null): string {
  if (!v) return '-'
  if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`
  return `${(v / 1000).toFixed(0)}k`
}

function renderMarkers() {
  if (!map) return
  if (cluster) { map.removeLayer(cluster); cluster = null }
  const items = posicionados.value
  if (!items.length) return
  cluster = (L as any).markerClusterGroup({ maxClusterRadius: 40 })
  for (const im of items) {
    const score = scores.value.get(im.numeroImovel) ?? calcScore(im, ufAvg.value)
    const m = pinMetric(im, score, exp.modo.value as MapMode)
    const selected = isSelected(im)
    const faved = fav.isFav(im.numeroImovel)
    const icon = L.divIcon({
      className: '',
      html: `<div class="price-tag ${m.hot ? 'hot' : ''} ${selected ? 'selected' : ''}">R$ ${formatPrice(im.precoVenda)}${faved ? ' ♥' : ''}</div><div class="metric-tag">${m.secondary}</div>`,
      iconSize: [78, 42],
      iconAnchor: [39, 42],
    })
    const marker = L.marker([im.lat!, im.lng!], { icon, zIndexOffset: selected ? 1000 : 0 })
    marker.on('click', () => onSelect(im, 'mapa'))
    cluster.addLayer(marker)
  }
  map.addLayer(cluster)
}

function teardownMap() {
  if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null }
  if (map) {
    map.off('moveend', onMoveEnd)
    map.off('zoomend', onMoveEnd)
    map.remove()
    map = null
    cluster = null
    tileLayer = null
    mapContainer = null
  }
}

/** Garante o mapa no contêiner atual (a seção é remontada ao trocar Brasil↔UF). */
function ensureMap() {
  if (!mapEl.value) return
  if (map && mapContainer !== mapEl.value) teardownMap()
  if (map) return
  map = L.map(mapEl.value).setView([-15.78, -47.93], 4)
  mapContainer = mapEl.value
  tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap',
  })
  tileLayer.on('tileerror', () => { tileError.value = true })
  tileLayer.addTo(map)
  map.on('moveend', onMoveEnd)
  map.on('zoomend', onMoveEnd)
}

function recarregarTiles() {
  if (!map || !tileLayer) return
  tileError.value = false
  map.removeLayer(tileLayer)
  tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap',
  })
  tileLayer.on('tileerror', () => { tileError.value = true })
  tileLayer.addTo(map)
}

watch(() => fav.count(), () => { if (map) renderMarkers() })
watch([() => exp.modo.value, posicionados], () => { if (map) renderMarkers() })
watch(() => exp.selection.value, () => { if (map) renderMarkers() })

watch(() => route.query, (q) => {
  if (syncing) return
  // Mudança externa (voltar/avançar, link): UF diferente refaz a exploração;
  // mesma UF apenas aplica filtros/modo/view/seleção — recorte e câmera mantidos.
  const parsed = parseExplorationQuery(q as Record<string, unknown>)
  if ((parsed.uf ?? '') !== exp.uf.value) {
    syncing = true
    try {
      exp.initFromQuery(q as Record<string, unknown>)
      if (exp.uf.value) void loadUfData(exp.uf.value, true)
      else void loadResumo()
    } finally {
      syncing = false
    }
    return
  }
  const cidadeAntes = exp.filtros.cidade
  for (const key of Object.keys(exp.filtros) as (keyof typeof exp.filtros)[]) delete exp.filtros[key]
  Object.assign(exp.filtros, parsed.filtros)
  exp.setModo(parsed.modo)
  exp.setView(parsed.view)
  exp.selection.value = parsed.selecao && parsed.uf ? { numero: parsed.selecao, uf: parsed.uf } : null
  if (parsed.filtros.cidade !== cidadeAntes && map) onCidadeChange()
  else nextTick(() => renderMarkers())
})

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && exp.selection.value) fecharPainel()
}

onMounted(async () => {
  ufsDisponiveis.value = (await dataService.ufsDisponiveis()).sort()
  exp.initFromQuery(route.query as Record<string, unknown>)
  document.addEventListener('keydown', onKeydown)
  if (!exp.uf.value) {
    await loadResumo()
  } else {
    store.ufSelecionada = exp.uf.value
    await loadUfData(exp.uf.value, true)
  }
})

onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  teardownMap()
})
</script>

<style>
.view-btn {
  font-size: 11px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 9999px;
  border: 1px solid #e5e7eb;
  color: #4b5563;
  background: white;
}
.view-btn-active {
  background: #1d4ed8;
  border-color: #1d4ed8;
  color: white;
}
.link-btn {
  font-size: 11px;
  font-weight: 600;
  color: #2563eb;
}
.link-btn:hover { text-decoration: underline; }
.price-tag {
  background: white;
  border: 2px solid #2563eb;
  border-radius: 6px;
  padding: 2px 6px;
  font-size: 11px;
  font-weight: 700;
  color: #1e40af;
  white-space: nowrap;
  box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  text-align: center;
}
.price-tag.hot {
  background: #dc2626;
  border-color: #991b1b;
  color: white;
}
.price-tag.selected {
  outline: 3px solid #f59e0b;
}
.metric-tag {
  margin-top: 1px;
  font-size: 10px;
  font-weight: 600;
  color: #374151;
  background: rgba(255,255,255,0.92);
  border-radius: 4px;
  padding: 0 4px;
  text-align: center;
  white-space: nowrap;
}
</style>
