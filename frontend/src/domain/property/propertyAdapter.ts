import type { DatasetMeta, Imovel } from '@/types'

/**
 * Etapa 1 · PR 9. Adaptador catálogo → simulação.
 *
 * Converte `Imovel` em referência do snapshot e preço em centavos, preservando
 * a diferença entre anúncio, avaliação e hipótese do usuário: o adaptador só
 * lê o anúncio; edições do usuário vivem no formulário, nunca sobrescrevem o
 * catálogo. Fonte e instante do snapshot acompanham a simulação.
 */

export interface PropertySnapshotRef {
  propertyId: string
  uf: string
  cidade: string
  /** Preço anunciado em centavos; null quando desconhecido (sem prefill inventado). */
  priceCents: string | null
  appraisalCents: string | null
  source: 'imovue-catalogo'
  collectionId: string | null
  observedAt: string | null
}

function toCents(value: number | null): string | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null
  return String(Math.round(value * 100))
}

export function adaptProperty(imovel: Imovel, meta: DatasetMeta | null): PropertySnapshotRef {
  return {
    propertyId: imovel.numeroImovel,
    uf: imovel.uf,
    cidade: imovel.cidade,
    priceCents: toCents(imovel.precoVenda),
    appraisalCents: toCents(imovel.valorAvaliacao),
    source: 'imovue-catalogo',
    collectionId: meta?.collectionId ?? null,
    observedAt: meta?.finishedAt ?? meta?.generatedAt ?? null,
  }
}
