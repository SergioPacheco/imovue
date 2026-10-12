export interface Imovel {
  numeroImovel: string
  uf: string
  cidade: string
  bairro: string
  endereco: string
  precoVenda: number | null
  valorAvaliacao: number | null
  percentualDesconto: number | null
  financiamento: string | null
  descricao: string
  modalidadeVenda: string
  urlOficial: string
  tipoImovel: string | null
  areaTotal: number | null
  areaPrivativa: number | null
  areaTerreno: number | null
  quartos: number | null
  vagas: number | null
  lat: number | null
  lng: number | null
  /** Precisão geográfica (`address` exige fonte que a sustente; legado = aproximado). */
  geoNivel?: 'address' | 'neighborhood' | 'city' | 'unknown'
  geoOrigem?: string | null
  geoAtualizadoEm?: string | null
}

export interface PageResponse<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export interface FiltrosImovel {
  cidade?: string
  bairro?: string
  tipoImovel?: string
  precoMin?: number
  precoMax?: number
  descontoMin?: number
  modalidade?: string
  financiamento?: string
  quartosMin?: number
  quartosMax?: number
  ocupado?: boolean
  vagasMin?: number
  /** Nota mínima no Score publicado (escala 0–91, versão `score-v1-ufavg-max91`). */
  scoreMin?: number
  page?: number
  size?: number
  sort?: string
}

export interface ColetaExecucao {
  id: number
  status: string
  totalImportadas: number
  totalGeral: number
}

/** Etapa 0c · Explorer: modos de exploração (métrica visual, legenda e resumo). */
export type MapMode = 'oportunidades' | 'descontos' | 'preco-m2' | 'concentracao'
export type ExplorationView = 'mapa' | 'lista'

export interface ResumoUf {
  uf: string
  total: number
  comLocalizacao: number
  semLocalizacao: number
  precoMedio: number
  descontoMedio: number
  maiorDesconto: number
  financiaveis: number
  altosDescontos: number
}

export interface ResumoBrasil {
  schemaVersion: number
  datasetRef: string | null
  generatedAt: string
  total: number
  ufs: number
  comLocalizacao: number
  semLocalizacao: number
  porUf: ResumoUf[]
}

export interface DatasetMeta {
  collectionId?: string | null
  schemaVersion?: number
  generatedAt: string
  finishedAt?: string
  total: number
  ufs: number
}

/** Etapa 4 · trilha pública de preços observados (somente coletas aceitas). */
export interface HistoryObservation {
  /** CollectionId da observação. */
  c: string
  price: number | null
  discount: number | null
}

export interface HistoryTrail {
  uf: string
  firstSeen: string
  lastSeen: string
  seen: number
  observations: HistoryObservation[]
}

export interface HistoryCollection {
  c: string
  t: string | null
}

export interface HistoryPublic {
  schemaVersion: number
  generatedAt: string
  datasetRef: string | null
  collections: HistoryCollection[]
  properties: Record<string, HistoryTrail>
}

/** Etapa 3 · catálogo editorial validado (`src/generated/editorial-catalog.json`). */
export interface EditorialFaq {
  question: string
  answer: string
}

export interface EditorialArticle {
  slug: string
  title: string
  description: string
  category: string
  tags: string[]
  author: string
  datePublished: string
  dateModified: string
  reviewedAt?: string
  reviewer?: string
  sourceUrls: string[]
  relatedTools: string[]
  related: string[]
  faq: EditorialFaq[]
  content: { kind: 'vue' } | { kind: 'markdown'; html: string; directives: { uf: string; block: string }[] }
}

export interface EditorialCatalog {
  schemaVersion: number
  generatedAt: string
  total: number
  markdown: number
  warnings: string[]
  articles: EditorialArticle[]
}
