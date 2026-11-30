import type { Imovel } from '@/types'

export type FavoriteDifference = {
  status: 'changed' | 'unchanged' | 'missing' | 'unavailable'
  fields: string[]
}

/** Read the original key without migrating or rewriting saved snapshots. */
export function parseFavorites(raw: string | null):
  | { status: 'ok'; records: Record<string, Imovel> }
  | { status: 'incompatible'; records: Record<string, Imovel> } {
  if (raw === null) return { status: 'ok', records: {} }
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Formato inválido')
    for (const [id, entry] of Object.entries(value)) {
      if (!/^[A-Za-z0-9-]{1,64}$/.test(id) || !entry || typeof entry !== 'object'
        || Array.isArray(entry) || entry.numeroImovel !== id || typeof entry.uf !== 'string') {
        throw new Error('Referência inválida')
      }
    }
    return { status: 'ok', records: value as Record<string, Imovel> }
  } catch { return { status: 'incompatible', records: {} } }
}

/** A fresh collection is evidence of change/absence, never evidence of a sale. */
export function compareSavedFavorite(saved: Imovel, current: Imovel | null): FavoriteDifference {
  if (!current) return { status: 'missing', fields: [] }
  const checked: [keyof Imovel, string][] = [
    ['precoVenda', 'Preço'], ['percentualDesconto', 'Desconto'],
    ['financiamento', 'Financiamento'], ['descricao', 'Descrição/ocupação'],
    ['modalidadeVenda', 'Modalidade'], ['urlOficial', 'Fonte oficial'],
  ]
  const fields = checked.filter(([key]) => saved[key] !== current[key]).map(([, label]) => label)
  return { status: fields.length ? 'changed' : 'unchanged', fields }
}
