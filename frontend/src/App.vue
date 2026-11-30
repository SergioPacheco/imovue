<template>
  <div class="min-h-screen flex flex-col">
    <header class="site-header sticky top-0 z-50">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex items-center justify-between h-16">
          <router-link to="/" class="flex items-center" aria-label="Imovue — início">
            <BrandLogo />
          </router-link>

          <nav class="hidden sm:flex items-center gap-1" aria-label="Principal">
            <router-link v-for="link in links" :key="link.to" :to="link.to" class="nav-link">{{ link.label }}</router-link>
            <router-link to="/favoritos" class="nav-link relative !px-2.5" :aria-label="`Meus favoritos (${fav.count()})`">
              <svg class="w-5 h-5" :fill="fav.count() > 0 ? '#ef4444' : 'none'" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
              </svg>
              <span v-if="fav.count() > 0" class="absolute top-0.5 right-0 w-4 h-4 bg-red-600 text-white text-[10px] rounded-full flex items-center justify-center font-bold" aria-hidden="true">
                {{ fav.count() }}
              </span>
            </router-link>
          </nav>

          <button
            type="button"
            class="sm:hidden p-2 text-gray-700"
            :aria-expanded="menuOpen"
            aria-controls="menu-mobile"
            aria-label="Menu"
            @click="menuOpen = !menuOpen"
          >
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path v-if="!menuOpen" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/>
              <path v-else stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
      </div>

      <nav v-show="menuOpen" id="menu-mobile" class="sm:hidden border-t border-gray-200 bg-surface px-4 py-3 space-y-1" aria-label="Principal">
        <router-link v-for="link in [...links, { to: '/favoritos', label: `Favoritos (${fav.count()})` }]" :key="link.to" :to="link.to" class="nav-link block" @click="menuOpen = false">
          {{ link.label }}
        </router-link>
      </nav>
    </header>

    <!-- Content -->
    <main class="flex-1 relative z-0 min-h-[100dvh]">
      <router-view v-slot="{ Component, route }">
        <component :is="Component" :key="route.path" />
      </router-view>
    </main>

    <!-- Footer -->
    <footer class="footer-dark mt-auto relative z-50">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-8 text-sm mb-8">
          <div class="col-span-2">
            <BrandLogo tone="light" />
            <p class="text-white/70 text-xs leading-relaxed mt-3 max-w-xs">
              Pesquisa e análise de imóveis da CAIXA com dados públicos, metodologia aberta e simuladores educativos.
            </p>
          </div>
          <div>
            <h3 class="font-semibold text-white mb-3 text-xs uppercase tracking-wider">Imovue</h3>
            <ul class="space-y-2">
              <li><router-link to="/sobre" class="footer-link-dark">Sobre</router-link></li>
              <li><router-link to="/contato" class="footer-link-dark">Contato</router-link></li>
              <li><router-link to="/metodologia" class="footer-link-dark">Metodologia</router-link></li>
              <li><router-link to="/fontes-dos-dados" class="footer-link-dark">Fontes dos dados</router-link></li>
            </ul>
          </div>
          <div>
            <h3 class="font-semibold text-white mb-3 text-xs uppercase tracking-wider">Conteúdo</h3>
            <ul class="space-y-2">
              <li><router-link to="/guias" class="footer-link-dark">Guias</router-link></li>
              <li><router-link to="/imoveis" class="footer-link-dark">Imóveis</router-link></li>
              <li><router-link to="/dashboard" class="footer-link-dark">Radar</router-link></li>
              <li><router-link to="/politica-editorial" class="footer-link-dark">Política editorial</router-link></li>
            </ul>
          </div>
          <div>
            <h3 class="font-semibold text-white mb-3 text-xs uppercase tracking-wider">Legal</h3>
            <ul class="space-y-2">
              <li><router-link to="/termos" class="footer-link-dark">Termos de Uso</router-link></li>
              <li><router-link to="/politica-de-privacidade" class="footer-link-dark">Política de Privacidade</router-link></li>
              <li><router-link to="/aviso-legal" class="footer-link-dark">Aviso Legal</router-link></li>
            </ul>
          </div>
        </div>
        <div class="border-t border-white/10 pt-5 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p class="text-[11px] text-white/65">Imovue — sem vínculo oficial com a CAIXA. Dados públicos; confira sempre o edital oficial.</p>
          <p class="text-[11px] text-white/65">contato@imovue.com.br</p>
        </div>
      </div>
    </footer>

  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useFavoritos } from '@/composables/useFavoritos'
import BrandLogo from '@/components/BrandLogo.vue'

const fav = useFavoritos()
const menuOpen = ref(false)
const links = [
  { to: '/imoveis', label: 'Imóveis' },
  { to: '/mapa', label: 'Mapa' },
  { to: '/ferramentas', label: 'Ferramentas' },
  { to: '/dashboard', label: 'Radar' },
  { to: '/guias', label: 'Guias' },
]
</script>
