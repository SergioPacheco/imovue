<template>
  <article v-if="article">
    <div class="bg-gradient-to-br from-blue-50 to-indigo-50 border-b border-gray-200">
      <div class="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <!-- Breadcrumb visível -->
        <nav class="text-xs text-gray-500 mb-3 flex items-center gap-1">
          <router-link to="/" class="hover:text-brand-600">Início</router-link>
          <span>›</span>
          <router-link to="/guias" class="hover:text-brand-600">Guias</router-link>
          <span>›</span>
          <span class="text-gray-400">{{ article.category }}</span>
        </nav>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900">{{ article.title }}</h1>
        <p class="text-gray-500 mt-2">{{ article.description }}</p>
        <div class="flex items-center gap-3 mt-3 text-xs text-gray-400 flex-wrap">
          <span>Por {{ article.author }}</span>
          <span>•</span>
          <span>Atualizado em {{ formatDate(article.dateModified) }}</span>
          <span v-if="article.reviewedAt">•</span>
          <span v-if="article.reviewedAt">Revisado em {{ formatDate(article.reviewedAt) }}</span>
        </div>
      </div>
    </div>

    <div v-if="isMarkdown" ref="mdRoot" class="max-w-3xl mx-auto px-4 sm:px-6 py-10 prose prose-gray prose-sm" v-html="markdownHtml"></div>
    <div v-else class="max-w-3xl mx-auto px-4 sm:px-6 py-10 prose prose-gray prose-sm">
      <component :is="contentComponent" />
    </div>

    <!-- FAQ -->
    <div v-if="article.faq?.length" class="max-w-3xl mx-auto px-4 sm:px-6 pb-8">
      <h2 class="text-lg font-bold text-gray-900 mb-4">Perguntas frequentes</h2>
      <dl class="space-y-4">
        <div v-for="(item, i) in article.faq" :key="i" class="border-b border-gray-100 pb-3">
          <dt class="font-medium text-sm text-gray-900">{{ item.question }}</dt>
          <dd class="text-sm text-gray-600 mt-1">{{ item.answer }}</dd>
        </div>
      </dl>
    </div>

    <!-- Related tools -->
    <div v-if="article.relatedTools?.length" class="max-w-3xl mx-auto px-4 sm:px-6 pb-8">
      <h2 class="text-sm font-bold text-gray-900 mb-3">Ferramentas relacionadas</h2>
      <div class="grid sm:grid-cols-2 gap-3">
        <router-link v-for="tool in article.relatedTools" :key="tool" :to="tool"
          class="block p-3 rounded-lg border border-brand-100 bg-brand-50/50 hover:border-brand-300 transition-all">
          <div class="text-sm font-medium text-brand-700">{{ toolLabel(tool) }}</div>
          <div class="text-xs text-gray-500 mt-0.5">Abrir ferramenta →</div>
        </router-link>
      </div>
    </div>

    <!-- Regional map CTA -->
    <div v-if="regionUf" class="max-w-3xl mx-auto px-4 sm:px-6 pb-8">
      <router-link :to="`/mapa?uf=${regionUf}`"
        class="flex items-center justify-between gap-4 bg-gradient-to-r from-brand-600 to-brand-800 text-white rounded-xl px-5 py-4 hover:shadow-md transition-shadow">
        <div>
          <div class="font-bold">🗺️ Explorar {{ regionUf }} no mapa</div>
          <div class="text-sm text-blue-100">Do estado à cidade e ao imóvel, com filtros e seleção</div>
        </div>
        <span class="shrink-0 bg-white text-brand-700 text-sm font-bold px-4 py-2 rounded-lg">Abrir</span>
      </router-link>
    </div>

    <!-- Related articles -->
    <div v-if="related.length" class="max-w-3xl mx-auto px-4 sm:px-6 pb-10">
      <h2 class="text-sm font-bold text-gray-900 mb-3">Continue aprendendo</h2>
      <div class="grid sm:grid-cols-2 gap-3">
        <router-link v-for="r in related" :key="r.slug" :to="`/guias/${r.slug}`"
          class="block p-3 rounded-lg border border-gray-100 hover:border-brand-200 transition-all">
          <div class="text-sm font-medium text-gray-900">{{ r.title }}</div>
          <div class="text-xs text-gray-500 mt-0.5">{{ r.category }}</div>
        </router-link>
      </div>
    </div>

    <!-- Afiliado -->
    <div class="max-w-3xl mx-auto px-4 sm:px-6 pb-8 not-prose">
      <AffiliateCourseCard variant="afterList" />
    </div>

    <!-- Editorial footer -->
    <div class="max-w-3xl mx-auto px-4 sm:px-6 pb-10 text-xs text-gray-400 border-t border-gray-100 pt-4">
      <p>Publicado por Imovue Editorial • Atualizado em {{ formatDate(article.dateModified) }}</p>
      <p v-if="article.sourceUrls?.length" class="mt-1">Fontes:
        <a v-for="url in article.sourceUrls" :key="url" :href="url" target="_blank" rel="noopener" class="text-brand-500 hover:underline mr-2">{{ fonteNome(url) }}</a>
      </p>
      <p v-else class="mt-1">Fontes: Caixa Econômica Federal, editais públicos e dados oficiais consultados.</p>
    </div>
  </article>

  <div v-else class="text-center py-20">
    <div class="text-5xl mb-4">📝</div>
    <h1 class="text-lg font-semibold text-gray-700">Artigo não encontrado</h1>
    <router-link to="/guias" class="btn-primary mt-4 inline-block">Ver todos os guias</router-link>
  </div>
</template>

<script setup lang="ts">
import { computed, createApp, nextTick, onMounted, onUnmounted, ref, watch, type App } from 'vue'
import catalogData from '@/generated/editorial-catalog.json'
import RegionStats from '@/components/editorial/RegionStats.vue'
import { useSeoHead, getGuideSeo, getNotFoundSeo } from '@/composables/useSeoHead'
import AffiliateCourseCard from '@/components/AffiliateCourseCard.vue'
import { defineAsyncComponent } from 'vue'
import type { EditorialArticle, EditorialCatalog } from '@/types'

const catalog = catalogData as EditorialCatalog
const bySlug = new Map(catalog.articles.map(a => [a.slug, a]))

const props = defineProps<{ slug: string }>()

const article = computed<EditorialArticle | undefined>(() => bySlug.get(props.slug))
const isMarkdown = computed(() => article.value?.content.kind === 'markdown')
const markdownHtml = computed(() => isMarkdown.value ? (article.value!.content as { html: string }).html : '')
const related = computed<EditorialArticle[]>(() => {
  if (!article.value) return []
  if (article.value.related?.length) {
    return article.value.related.map(s => bySlug.get(s)).filter((a): a is EditorialArticle => !!a)
  }
  return catalog.articles.filter(a => a.slug !== article.value!.slug && a.category === article.value!.category).slice(0, 4)
})

const TOOL_LABELS: Record<string, string> = {
  '/ferramentas': 'Ferramentas',
  '/ferramentas/financiamento': 'Simulador de financiamento',
  '/ferramentas/custo-total': 'Custo total de aquisição',
  '/ferramentas/viabilidade': 'Viabilidade de revenda',
  '/mapa': 'Explorar no mapa',
  '/imoveis': 'Buscar imóveis',
  '/dashboard': 'Radar de oportunidades',
  '/guias': 'Guias',
}

function toolLabel(tool: string): string {
  return TOOL_LABELS[tool] ?? tool
}

/** UF da primeira diretiva regional (artigos com blocos de dados da região). */
const regionUf = computed(() => {
  const content = article.value?.content
  if (content?.kind === 'markdown' && content.directives.length) {
    return content.directives[0].uf
  }
  return null
})

const contentComponent = computed(() => {
  if (!article.value || isMarkdown.value) return null
  return defineAsyncComponent(() => import(`./conteudo/${props.slug}.vue`))
})

// Ilhas regionais: Markdown gera placeholders; um app Vue por bloco dinâmico.
const mdRoot = ref<HTMLElement | null>(null)
let islands: App[] = []
function unmountIslands() {
  for (const app of islands) {
    try { app.unmount() } catch { /* já desmontado */ }
  }
  islands = []
}
function mountIslands() {
  unmountIslands()
  if (!mdRoot.value || !isMarkdown.value) return
  mdRoot.value.querySelectorAll('.md-region').forEach(el => {
    const uf = el.getAttribute('data-uf') ?? ''
    const block = el.getAttribute('data-block') === 'cities' ? 'cities' : 'panorama'
    if (!/^[A-Z]{2}$/.test(uf)) return
    const app = createApp(RegionStats, { uf, block })
    app.mount(el)
    islands.push(app)
  })
}

watch(() => props.slug, () => nextTick(mountIslands))
watch(markdownHtml, () => nextTick(mountIslands))
onUnmounted(unmountIslands)

function formatDate(d: string) {
  return new Date(d + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
}

function fonteNome(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

useSeoHead(() => article.value ? getGuideSeo(article.value) : getNotFoundSeo(`/guias/${props.slug}`))
onMounted(() => nextTick(mountIslands))
</script>
