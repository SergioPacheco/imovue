<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    v-html="paths[name]"
  ></svg>
</template>

<script setup lang="ts">
/**
 * Ícones outline em SVG (traço), sem emoji. Estilo consistente com o restante
 * da interface; cor via `currentColor`, tamanho via classe (w-4 h-4 etc.).
 */
export type IconName =
  | 'map' | 'search' | 'download' | 'calculator' | 'bank' | 'chart' | 'target'
  | 'heart' | 'pin' | 'home' | 'building' | 'tag' | 'check' | 'check-circle'
  | 'alert' | 'info' | 'print' | 'trash' | 'x' | 'menu' | 'arrow-right'
  | 'star' | 'scale' | 'doc' | 'shield' | 'clock' | 'chat' | 'spark' | 'key' | 'filter'

defineProps<{ name: IconName }>()

const paths: Record<IconName, string> = {
  map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z"/><path d="M9 4v14M15 6v14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  download: '<path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 19h16"/>',
  calculator: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01"/>',
  bank: '<path d="M3 9.5 12 4l9 5.5M4 9.5V18M20 9.5V18M8 12.5v5M12 12.5v5M16 12.5v5M3 20.5h18"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  heart: '<path d="M12 20.5C7 16.5 3.5 13.3 3.5 9.6A4.6 4.6 0 0 1 8.1 5c1.6 0 3 .9 3.9 2.2A4.6 4.6 0 0 1 15.9 5a4.6 4.6 0 0 1 4.6 4.6c0 3.7-3.5 6.9-8.5 10.9Z"/>',
  pin: '<path d="M12 21.5S5 15.6 5 10a7 7 0 0 1 14 0c0 5.6-7 11.5-7 11.5Z"/><circle cx="12" cy="10" r="2.6"/>',
  home: '<path d="m3.5 11 8.5-7 8.5 7M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
  building: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3"/>',
  tag: '<path d="M3.5 12V4.5A1 1 0 0 1 4.5 3.5H12L20.5 12a1.4 1.4 0 0 1 0 2L14 20.5a1.4 1.4 0 0 1-2 0L3.5 12Z"/><circle cx="8.5" cy="8" r="1.3"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  'check-circle': '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.5 2.5 5-5.5"/>',
  alert: '<path d="M12 3.5 22 20H2L12 3.5Z"/><path d="M12 9.5V14M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.5h.01"/>',
  print: '<path d="M7 8V3.5h10V8M7 17H4.5A1.5 1.5 0 0 1 3 15.5v-6A1.5 1.5 0 0 1 4.5 8h15A1.5 1.5 0 0 1 21 9.5v6a1.5 1.5 0 0 1-1.5 1.5H17"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5A1 1 0 0 1 10.5 3.5h3a1 1 0 0 1 1 1V7M6.5 7l1 13a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1l1-13"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  'arrow-right': '<path d="M3.5 12h17m0 0-5.5-5.5M20.5 12 15 17.5"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.8L12 3.5Z"/>',
  scale: '<path d="M12 4v16M8 20h8M12 5 6 7m6-2 6 2M6 7l-2.5 6a3 3 0 0 0 5 0L6 7ZM18 7l-2.5 6a3 3 0 0 0 5 0L18 7Z"/>',
  doc: '<path d="M6 3.5h8L19 8.5V20.5H6V3.5Z"/><path d="M13.5 3.5V9H19"/>',
  shield: '<path d="M12 3 5 5.8v6.1c0 4.4 2.9 7.6 7 9.1 4.1-1.5 7-4.7 7-9.1V5.8L12 3Z"/><path d="m9.2 11.8 2 2 3.6-4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  chat: '<path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.5L3.5 20.5l1-4.6A8.5 8.5 0 1 1 20.5 12Z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>',
  spark: '<path d="M12 3v6M12 15v6M3 12h6M15 12h6M5.6 5.6l4.3 4.3M14.1 14.1l4.3 4.3M18.4 5.6l-4.3 4.3M9.9 14.1l-4.3 4.3"/>',
  key: '<circle cx="8" cy="14" r="4.5"/><path d="m11.5 10.5 8-8M16 6l2.5 2.5M13.5 8.5 16 11"/>',
  filter: '<path d="M4 5.5h16l-6.2 7.2v5.1L10.2 20v-7.3L4 5.5Z"/>',
}
</script>
