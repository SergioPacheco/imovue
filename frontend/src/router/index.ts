import { createRouter, createWebHistory } from 'vue-router'
import { trackEvent, sanitizePagePath, sanitizePageLocation } from '@/services/analytics'

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior() { return { top: 0 } },
  routes: [
    // Main pages
    { path: '/', component: () => import('@/pages/user/HomePage.vue') },
    { path: '/imoveis', component: () => import('@/pages/user/ListagemPage.vue') },
    { path: '/imovel/:numero', component: () => import('@/pages/user/DetalhePage.vue'), props: true },
    { path: '/mapa', component: () => import('@/pages/user/MapaPage.vue'), meta: { noindex: true, noAds: true } },
    { path: '/comparar', component: () => import('@/pages/user/ComparacaoPage.vue'), meta: { noindex: true, noAds: true } },
    { path: '/dashboard', component: () => import('@/pages/user/DashboardPage.vue'), meta: { noindex: true } },
    { path: '/favoritos', component: () => import('@/pages/user/FavoritosPage.vue'), meta: { noindex: true, noAds: true } },

    { path: '/baixar-planilha', component: () => import('@/pages/user/BaixarPlanilhaPage.vue'), meta: { noindex: true, noAds: true } },

    // Ferramentas (Etapa 1): URLs públicas levam só caminho + referência do imóvel/UF.
    { path: '/ferramentas', component: () => import('@/pages/tools/FerramentasPage.vue') },
    { path: '/ferramentas/financiamento', component: () => import('@/pages/tools/FinancingPage.vue') },
    { path: '/ferramentas/custo-total', component: () => import('@/pages/tools/TotalCostPage.vue') },
    { path: '/ferramentas/viabilidade', component: () => import('@/pages/tools/ViabilityPage.vue') },
    { path: '/ferramentas/lance-maximo', redirect: to => ({ path: '/ferramentas/viabilidade', query: { ...to.query, modo: 'lance' } }) },

    // SEO: Estado e Cidade
    { path: '/estado/:uf', component: () => import('@/pages/user/EstadoPage.vue'), props: true },
    { path: '/estado/:uf/:cidade', component: () => import('@/pages/user/CidadePage.vue'), props: true },

    // Redirect antiga rota de detalhe
    { path: '/imoveis/:numero', redirect: to => `/imovel/${to.params.numero}` },

    // Guias (editorial)
    { path: '/guias', component: () => import('@/pages/guia/GuiasIndexPage.vue') },
    { path: '/guias/:slug', component: () => import('@/pages/guia/GuiaPage.vue'), props: true },
    { path: '/guia', redirect: '/guias' },
    { path: '/aprenda-leilao-imoveis', redirect: '/guias' },
    { path: '/aprenda/imovel-ocupado', redirect: '/guias/riscos-imovel-ocupado' },
    { path: '/aprenda/debitos-condominio', redirect: '/guias/debitos-condominio-iptu' },
    { path: '/aprenda/debitos-iptu', redirect: '/guias/debitos-condominio-iptu' },
    { path: '/aprenda/prazo-pagamento', redirect: '/guias/como-comprar-imoveis-caixa' },
    { path: '/aprenda/sem-visita-interna', redirect: '/guias/como-analisar-edital' },
    { path: '/aprenda/edital-regras', redirect: '/guias/como-analisar-edital' },
    { path: '/aprenda/custos-cartorio-itbi', redirect: '/guias/como-calcular-itbi-escritura-registro' },
    { path: '/aprenda/financiamento', redirect: '/guias/como-funciona-financiamento' },

    // Institutional
    { path: '/sobre', component: () => import('@/pages/institucional/SobrePage.vue') },
    { path: '/contato', component: () => import('@/pages/institucional/ContatoPage.vue') },
    { path: '/metodologia', component: () => import('@/pages/institucional/MetodologiaPage.vue') },
    { path: '/fontes-dos-dados', component: () => import('@/pages/institucional/FontesPage.vue') },
    { path: '/politica-editorial', component: () => import('@/pages/institucional/PoliticaEditorialPage.vue') },

    // Legal
    { path: '/termos', component: () => import('@/pages/legal/TermosPage.vue') },
    { path: '/politica-de-privacidade', component: () => import('@/pages/legal/PrivacidadePage.vue') },
    { path: '/privacidade', component: () => import('@/pages/legal/PrivacidadePage.vue') },
    { path: '/aviso-legal', component: () => import('@/pages/legal/AvisoLegalPage.vue') },

    // 404
    { path: '/:pathMatch(.*)*', component: () => import('@/pages/NotFoundPage.vue'), meta: { noindex: true, noAds: true } },
  ]
})

// Após um deploy, abas antigas pedem chunks que não existem mais: recarrega no destino.
router.onError((error, to) => {
  if (/dynamically imported module|Importing a module script failed|Failed to fetch/i.test(String(error?.message))) {
    if (sessionStorage.getItem('imovue_chunk_reload') !== to.fullPath) {
      sessionStorage.setItem('imovue_chunk_reload', to.fullPath)
      window.location.assign(to.fullPath)
    }
  }
})

let firstNavigation = true
router.afterEach((to, from) => {
  // O Google tag já envia o page_view inicial. Estes eventos complementam
  // apenas as mudanças internas da SPA, evitando pageviews duplicados.
  if (firstNavigation) {
    firstNavigation = false
    return
  }
  window.setTimeout(() => {
    // Apenas caminho e origem+caminho: query/fragmento de cenário nunca entra na telemetria.
    trackEvent('imovue_virtual_page_view', {
      page_path: sanitizePagePath(to.fullPath),
      page_location: sanitizePageLocation(`${window.location.origin}${to.fullPath}`),
      page_title: document.title,
      page_referrer: sanitizePageLocation(`${window.location.origin}${from.fullPath}`),
    })
  }, 0)
})

export default router
