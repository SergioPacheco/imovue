import type { FiltrosImovel, Imovel } from '@/types'
import { applyRegions, type Region } from '@/domain/spatial/regions'
import { splitByBounds, type Bounds, type BoundsSplit } from './viewport'

/** Explicit regions define the area. Camera movements must not intersect their union. */
export function explorationFilters(filters: FiltrosImovel, regions: Region[]): FiltrosImovel {
  if (!regions.length) return { ...filters }
  const { cidade: _city, bairro: _neighborhood, ...independent } = filters
  return independent
}

/** One positioned universe for cards, markers and aggregates; unknown locations stay separate. */
export function spatialResults(properties: Imovel[], regions: Region[], bounds: Bounds | null): BoundsSplit {
  if (!regions.length) return splitByBounds(properties, bounds)
  const result = applyRegions(properties, regions)
  return {
    inside: result.inside.filter(im => im.lat != null && im.lng != null),
    outside: result.outside,
    unpositioned: properties.filter(im => im.lat == null || im.lng == null),
  }
}
