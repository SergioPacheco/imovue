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
