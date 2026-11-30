<template>
  <button @click="print" class="btn-secondary text-sm inline-flex items-center gap-2">
    <AppIcon name="print" class="w-4 h-4" />
    {{ label }}
  </button>
</template>

<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'

withDefaults(defineProps<{ label?: string }>(), { label: 'Imprimir' })

function print() {
  window.print()
}
</script>
