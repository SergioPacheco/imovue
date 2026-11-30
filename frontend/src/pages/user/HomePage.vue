<template>
  <div>
    <!-- Hero -->
    <section class="scheme-light relative text-white overflow-hidden">
      <picture>
        <source srcset="/hero.webp" type="image/webp" />
        <img src="/hero.jpg" alt="" class="absolute inset-0 w-full h-full object-cover" />
      </picture>
      <div class="absolute inset-0 bg-[#071426]/80"></div>
      <div class="absolute inset-0 hero-gradient opacity-90"></div>
      <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-12 sm:pt-24 sm:pb-16 text-center">
        <p class="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-300 bg-white/10 border border-white/15 rounded-full px-4 py-1.5">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
          Dados públicos da CAIXA · atualizado semanalmente
        </p>
        <h1 class="mt-5 text-4xl sm:text-6xl font-extrabold tracking-tight text-balance">
          Imóveis da CAIXA com<br class="hidden sm:block" /> até {{ maiorDesconto }}% de desconto
        </h1>
        <p class="mt-4 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto">
          Explore pelo mapa, filtre por cidade, tipo e preço — e simule financiamento, custo total e revenda antes de decidir.
        </p>

        <!-- Smart Search -->
        <div class="mt-8 max-w-2xl mx-auto relative">
          <SmartSearchBar
            :uf-atual="store.ufSelecionada"
            placeholder="Ex: apartamento em SP até 200 mil com 2 quartos..."
            @search="onSmartSearch"
          />
        </div>

        <p v-if="mensagemBusca" class="mt-3 text-sm text-amber-200" role="status">{{ mensagemBusca }}</p>

        <div class="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <router-link to="/mapa"
            class="inline-flex items-center gap-2 bg-white text-brand-900 font-bold px-6 py-3 rounded-xl hover:bg-slate-100 transition-colors">
            <AppIcon name="map" class="w-5 h-5" />
            Explorar no mapa
          </router-link>
          <router-link to="/imoveis"
            class="inline-flex items-center gap-2 border border-white/30 text-white hover:bg-white/10 font-semibold px-6 py-3 rounded-xl transition-colors">
            <AppIcon name="search" class="w-5 h-5" />
            Buscar imóveis
          </router-link>
        </div>

        <div class="mt-4">
          <router-link to="/baixar-planilha"
            class="inline-flex items-center gap-1.5 text-sm text-slate-300 hover:text-white font-medium transition-colors">
            <AppIcon name="download" class="w-4 h-4" />
            Baixar planilha por estado — grátis
          </router-link>
        </div>

        <div class="mt-10 flex justify-center">
          <div class="stat-row">
            <div>
              <div class="text-2xl sm:text-3xl font-extrabold tabular-nums">{{ totalImoveis.toLocaleString('pt-BR') }}</div>
              <div class="text-[11px] uppercase tracking-wider text-slate-400 mt-1">imóveis monitorados</div>
            </div>
            <div>
              <div class="text-2xl sm:text-3xl font-extrabold tabular-nums">{{ ufs.length }}</div>
              <div class="text-[11px] uppercase tracking-wider text-slate-400 mt-1">estados cobertos</div>
            </div>
            <div>
              <div class="text-2xl sm:text-3xl font-extrabold tabular-nums">{{ maiorDesconto }}%</div>
              <div class="text-[11px] uppercase tracking-wider text-slate-400 mt-1">maior desconto</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Seletor de Estado -->
    <section v-reveal class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative pt-12">
      <div class="uf-section">
        <!-- Decoração de fundo -->

        <div class="relative z-10">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <p class="eyebrow">Comece por aqui</p>
              <h2 class="text-xl sm:text-2xl font-bold text-gray-900 mt-1">Escolha onde procurar</h2>
              <p class="text-sm text-gray-500 mt-1">Selecione um estado e descubra as oportunidades da CAIXA.</p>
            </div>
            <div class="relative w-full sm:w-64">
              <input v-model="busca" type="text" placeholder="Buscar estado..." aria-label="Buscar estado" class="input-field pl-9" />
              <svg class="absolute left-3 top-3 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
              </svg>
            </div>
          </div>

          <div v-if="loading" class="grid grid-cols-4 sm:grid-cols-7 gap-3">
            <div v-for="i in 27" :key="i" class="skeleton h-16 rounded-xl"></div>
          </div>

          <div v-else class="grid grid-cols-4 sm:grid-cols-7 gap-3 stagger-children">
            <a v-for="uf in ufsFiltradas" :key="uf" :href="`/estado/${uf.toLowerCase()}`"
              @click.prevent="selecionar(uf)"
              class="uf-btn group"
              :class="{ 'uf-btn-hot': (manifestMap[uf] || 0) >= 1000 }">
              <span class="font-bold text-sm group-hover:text-brand-600 transition-colors"
                :class="(manifestMap[uf] || 0) >= 1000 ? 'text-brand-600' : 'text-gray-700'">{{ uf }}</span>
              <span class="text-[10px] transition-colors"
                :class="(manifestMap[uf] || 0) >= 1000 ? 'text-brand-600 font-medium' : 'text-gray-400 group-hover:text-brand-500'">
                {{ manifestMap[uf]?.toLocaleString('pt-BR') || '' }}
              </span>
              <span v-if="(manifestMap[uf] || 0) >= 3000" class="uf-hot-dot"></span>
            </a>
          </div>

          <p v-if="!loading && ufsFiltradas.length === 0" class="text-center text-gray-400 py-8">
            Nenhum estado encontrado para "{{ busca }}"
          </p>

          <!-- Legenda -->
          <div v-if="!loading" class="flex items-center justify-center gap-4 mt-5 text-[10px] text-gray-400">
            <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-brand-500"></span> +3.000 imóveis</span>
            <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-brand-200"></span> +1.000 imóveis</span>
            <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-gray-300"></span> Demais</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Info -->
    <section v-reveal="200" class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <div class="grid sm:grid-cols-3 gap-4 text-center">
        <div class="info-card">
          <div class="icon-box bg-brand-50 text-brand-600">
            <AppIcon name="home" class="w-6 h-6" />
          </div>
          <h3 class="font-semibold text-gray-900">Dados públicos</h3>
          <p class="text-sm text-gray-500 mt-1">Informações extraídas das listas oficiais da CAIXA</p>
        </div>
        <div class="info-card">
          <div class="icon-box bg-emerald-50 text-emerald-600">
            <AppIcon name="tag" class="w-6 h-6" />
          </div>
          <h3 class="font-semibold text-gray-900">Descontos reais</h3>
          <p class="text-sm text-gray-500 mt-1">Imóveis com até {{ maiorDesconto }}% abaixo do valor de avaliação</p>
        </div>
        <div class="info-card">
          <div class="icon-box bg-slate-100 text-slate-600">
            <AppIcon name="filter" class="w-6 h-6" />
          </div>
          <h3 class="font-semibold text-gray-900">Filtros avançados</h3>
          <p class="text-sm text-gray-500 mt-1">Busque por cidade, tipo, preço, desconto e mais</p>
        </div>
      </div>
    </section>

    <!-- Guia do Comprador -->
    <section v-reveal="300" class="bg-gray-50 py-16">
      <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="text-center mb-10">
          <p class="eyebrow justify-center">Guia do comprador</p>
          <h2 class="text-2xl sm:text-3xl font-bold text-gray-900 mt-2">Como comprar imóvel da CAIXA</h2>
          <p class="mt-2 text-gray-500">Do leilão ao registro: entenda o processo do início ao fim.</p>
        </div>

        <!-- Modalidades -->
        <div class="grid sm:grid-cols-3 gap-4 mb-12">
          <div class="bg-surface rounded-2xl p-5 border border-gray-200">
            <p class="eyebrow mb-2">Preço fixo</p>
            <h3 class="font-bold text-gray-900 mb-1.5">Venda Direta Online</h3>
            <p class="text-sm text-gray-600">O primeiro que formalizar leva. Processo mais rápido.</p>
          </div>
          <div class="bg-surface rounded-2xl p-5 border border-gray-200">
            <p class="eyebrow mb-2">Leilão</p>
            <h3 class="font-bold text-gray-900 mb-1.5">Venda Online</h3>
            <p class="text-sm text-gray-600">Propostas em envelope fechado, vence a maior acima do mínimo.</p>
          </div>
          <div class="bg-surface rounded-2xl p-5 border border-gray-200">
            <p class="eyebrow mb-2">Concorrência</p>
            <h3 class="font-bold text-gray-900 mb-1.5">Licitação Aberta</h3>
            <p class="text-sm text-gray-600">Edital público, com caução prévia e disputa aberta.</p>
          </div>
        </div>

        <!-- Passo a passo -->
        <h3 class="text-xl font-bold text-gray-900 mb-6">Passo a passo</h3>
        <div class="grid sm:grid-cols-2 gap-4 mb-12">
          <div v-for="(step, i) in passos" :key="i" class="flex gap-3 items-start bg-surface rounded-lg p-4 border border-gray-200">
            <div class="w-8 h-8 rounded-full bg-brand-500 text-white flex items-center justify-center font-bold text-sm shrink-0">{{ i + 1 }}</div>
            <div>
              <h4 class="font-semibold text-gray-900 text-sm">{{ step.title }}</h4>
              <p class="text-xs text-gray-600 mt-0.5">{{ step.desc }}</p>
            </div>
          </div>
        </div>

        <!-- Pagamento -->
        <h3 class="text-xl font-bold text-gray-900 mb-6">Condições de pagamento</h3>
        <div class="grid sm:grid-cols-3 gap-5 mb-12">
          <div class="bg-surface rounded-xl p-5 border-l-4 border-l-brand-500 border border-gray-200">
            <h4 class="font-bold text-gray-900 mb-1">À Vista</h4>
            <p class="text-xs text-gray-600">Maiores descontos. Prazo após homologação varia no edital.</p>
          </div>
          <div class="bg-surface rounded-xl p-5 border-l-4 border-l-green-500 border border-gray-200">
            <h4 class="font-bold text-gray-900 mb-1">Financiamento CAIXA</h4>
            <p class="text-xs text-gray-600">Sujeito a análise de crédito. Taxas e prazos do SFH/SFI.</p>
          </div>
          <div class="bg-surface rounded-xl p-5 border-l-4 border-l-orange-500 border border-gray-200">
            <h4 class="font-bold text-gray-900 mb-1">FGTS</h4>
            <p class="text-xs text-gray-600">Imóvel residencial, até teto SFH, sem outro imóvel na cidade.</p>
          </div>
        </div>

        <!-- FAQ resumido -->
        <h3 class="text-xl font-bold text-gray-900 mb-6">Perguntas frequentes</h3>
        <div class="space-y-3 mb-8">
          <details v-for="f in faq" :key="f.q" class="bg-surface rounded-lg border border-gray-200 group">
            <summary class="p-4 cursor-pointer font-medium text-sm text-gray-900 hover:text-brand-500 list-none flex justify-between items-center">
              {{ f.q }}
              <span class="text-gray-400 group-open:rotate-180 transition-transform text-xs">▼</span>
            </summary>
            <p class="px-4 pb-4 text-xs text-gray-600 -mt-1">{{ f.a }}</p>
          </details>
        </div>

        <!-- Link para guia de riscos -->
        <div class="text-center">
          <router-link to="/guia" class="inline-flex items-center gap-2 text-sm font-semibold text-brand-600 hover:text-brand-700 border border-brand-200 px-5 py-2.5 rounded-xl hover:bg-brand-50 transition-colors">
            Ver guia completo de riscos em leilão
            <AppIcon name="arrow-right" class="w-4 h-4" />
          </router-link>
        </div>

        <!-- Afiliado -->
        <div class="mt-10">
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSeoHead, getHomeSeo } from '@/composables/useSeoHead'
import { dataService } from '@/services/dataService'
import { useCatalogoStore } from '@/stores/catalogo'
import SmartSearchBar from '@/components/SmartSearchBar.vue'
import AppIcon from '@/components/AppIcon.vue'
import { UF_NOMES } from '@/constants/uf'
import { searchToQuery, type SmartSearchResult } from '@/composables/useSmartSearch'
import { trackEvent } from '@/services/analytics'

useSeoHead(getHomeSeo)

const router = useRouter()
const store = useCatalogoStore()
const ufs = ref<string[]>([])
const loading = ref(true)
const busca = ref('')
const mensagemBusca = ref('')
const manifestMap = ref<Record<string, number>>({})
const totalImoveis = ref(0)
const maiorDesconto = ref(0)

const ufsFiltradas = computed(() => {
  if (!busca.value) return ufs.value
  const q = busca.value.toUpperCase()
  return ufs.value.filter(uf => uf.includes(q) || (UF_NOMES[uf] || '').toUpperCase().includes(q))
})

async function selecionar(uf: string) {
  store.ufSelecionada = uf
  router.push(`/estado/${uf.toLowerCase()}`)
}

function onSmartSearch(result: SmartSearchResult, query: string) {
  trackEvent('imovue_search', {
    search_description: result.descricao,
    search_uf: result.uf,
    search_city: result.filtros.cidade,
    search_property_type: result.filtros.tipoImovel,
    search_price_max: result.filtros.precoMax,
    search_discount_min: result.filtros.descontoMin,
    search_bedrooms_min: result.filtros.quartosMin,
  })
  const uf = result.uf || store.ufSelecionada || ''
  if (uf) {
    store.ufSelecionada = uf
    router.push({ path: '/imoveis', query: searchToQuery(result.filtros, uf) })
  } else {
    mensagemBusca.value = 'Selecione um estado ou inclua a UF na descrição, por exemplo “apartamento em SP até 200 mil”.'
    // Sem estado detectado — rola até o seletor de estados
    const section = document.querySelector('.uf-section')
    if (section) section.scrollIntoView({ behavior: 'smooth' })
  }
}

onMounted(async () => {
  const m = await dataService.getManifest()
  ufs.value = m.map(e => e.uf)
  manifestMap.value = Object.fromEntries(m.map(e => [e.uf, e.total]))
  totalImoveis.value = m.reduce((sum, e) => sum + e.total, 0)
  maiorDesconto.value = Math.round(Math.max(...m.map((e: any) => e.maiorDesconto || 0)))
  loading.value = false
})

const passos = [
  { title: 'Pesquise o imóvel', desc: 'Filtre por estado, cidade, tipo, preço e desconto.' },
  { title: 'Visite (se possível)', desc: 'Verifique conservação e vizinhança.' },
  { title: 'Leia o edital', desc: 'Cada imóvel tem condições específicas.' },
  { title: 'Faça sua proposta', desc: 'Venda Direta: formalize. Venda Online: envie no prazo.' },
  { title: 'Aguarde homologação', desc: 'A CAIXA analisa e notifica o vencedor.' },
  { title: 'Documentação e pagamento', desc: 'Apresente documentos e efetue o pagamento.' },
  { title: 'Assine e registre', desc: 'Contrato + registro no Cartório de Imóveis.' },
]

const faq = [
  { q: 'Posso visitar o imóvel antes?', a: 'Desocupados geralmente permitem visita agendada. Ocupados podem não permitir acesso interno.' },
  { q: 'Posso usar FGTS?', a: 'Sim, se o imóvel aceitar, for residencial, até o teto SFH e você não tiver outro na mesma cidade.' },
  { q: 'E se estiver ocupado?', a: 'A desocupação geralmente é responsabilidade do comprador. Pode exigir ação judicial.' },
  { q: 'Quem paga IPTU atrasado?', a: 'Varia conforme edital. Em muitos casos, débitos anteriores são do comprador.' },
  { q: 'Posso financiar pela CAIXA?', a: 'Sim, para imóveis que aceitam. Passa por análise de crédito normal.' },
  { q: 'O desconto é real?', a: 'Sim. É calculado sobre o valor de avaliação da CAIXA. O preço de venda é o que você paga.' },
]
</script>
