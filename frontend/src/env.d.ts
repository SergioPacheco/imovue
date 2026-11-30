/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

declare module '*.css' {}

declare module '*.png' {
  const src: string
  export default src
}

// Atenção: esta declaração ambiental sombreia `src/seo/seo.js` no typecheck.
// Toda função nova exportada em seo.js PRECISA ser declarada aqui (e em
// `src/seo/seo.js.d.ts`), ou o import falha com TS2305.
declare module '@/seo/seo.js' {
  export const DEFAULT_IMAGE: string
  export const SITE_NAME: string
  export const SITE_URL: string
  export const UF_NOMES: Record<string, string>
  export const articleJsonLd: (...args: any[]) => any
  export const breadcrumbJsonLd: (...args: any[]) => any
  export const faqJsonLd: (...args: any[]) => any
  export const getCidadeSeo: (...args: any[]) => any
  export const getEstadoSeo: (...args: any[]) => any
  export const getGuideSeo: (...args: any[]) => any
  export const getGuidesIndexSeo: (...args: any[]) => any
  export const getHomeSeo: (...args: any[]) => any
  export const getImovelSeo: (...args: any[]) => any
  export const getInstitutionalSeo: (...args: any[]) => any
  export const getListagemSeo: (...args: any[]) => any
  export const getNotFoundSeo: (...args: any[]) => any
  export const getToolSeo: (...args: any[]) => any
  export const organizationJsonLd: (...args: any[]) => any
  export const webPageJsonLd: (...args: any[]) => any
  export const websiteJsonLd: (...args: any[]) => any
}
