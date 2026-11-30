<template>
  <div class="max-w-3xl mx-auto px-4 py-20 text-center">
    <div class="empty-icon"><AppIcon name="map" class="w-6 h-6" /></div>
    <h1 class="text-2xl font-bold text-gray-900 mb-2">Página não encontrada</h1>
    <p class="text-gray-500 mb-6">O endereço que você acessou não existe ou o imóvel foi removido do catálogo.</p>
    <div class="flex justify-center gap-3">
      <router-link to="/" class="btn-primary">Página inicial</router-link>
      <router-link to="/imoveis" class="btn-secondary">Ver imóveis</router-link>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useSeoHead, getNotFoundSeo } from '@/composables/useSeoHead'
import AppIcon from '@/components/AppIcon.vue'
useSeoHead(() => getNotFoundSeo(window.location.pathname))
</script>
