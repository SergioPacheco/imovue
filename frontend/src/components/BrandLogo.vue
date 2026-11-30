<template>
  <span class="brand-lockup" :class="tone === 'light' ? 'brand-light' : ''">
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" class="brand-mark">
      <defs>
        <linearGradient :id="gradId" x1="1.5" y1="1.5" x2="38.5" y2="38.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#1d4ed8" />
          <stop offset="1" stop-color="#0a2040" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="37" height="37" rx="11" :fill="`url(#${gradId})`" />
      <path d="M20 31s-8.6-7-8.6-12.4a4.9 4.9 0 0 1 8.6-3.2 4.9 4.9 0 0 1 8.6 3.2C28.6 24 20 31 20 31Z" stroke="#fff" stroke-width="2.6" stroke-linejoin="round" />
      <path d="M16.6 19.4v4.4h6.8v-4.4L20 16.6l-3.4 2.8Z" fill="#fff" />
      <circle cx="26.4" cy="12.6" r="3.4" fill="#34d399" stroke="#0a2040" stroke-width="1.4" />
    </svg>
    <span class="brand-word">Imovue<span class="brand-dot">.</span></span>
  </span>
</template>

<script setup lang="ts">
/** Marca Imovue: pino + casa com ponto de oportunidade. `light` para fundos escuros. */
withDefaults(defineProps<{ tone?: 'dark' | 'light' }>(), { tone: 'dark' })
const gradId = `imovue-mark-${Math.random().toString(36).slice(2, 8)}`
</script>

<style scoped>
.brand-lockup { display: inline-flex; align-items: center; gap: 0.55rem; }
.brand-mark { width: 2rem; height: 2rem; }
.brand-word {
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  font-weight: 800;
  font-size: 1.35rem;
  letter-spacing: -0.02em;
  color: var(--color-ink);
}
.brand-dot { color: #10b981; }
.brand-light .brand-word { color: #fff; }
</style>
