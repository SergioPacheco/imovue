import { runScenarios } from './resaleCalculator'
import { validateResaleInput } from './validation'
import {
  INVESTMENT_ENGINE,
  type ResaleInputDto,
  type ScenarioDef,
} from './types'

/**
 * Etapa 2 · PR 14. Relatório imprimível e intercâmbio JSON versionado.
 *
 * Exportação opt-in (botão explícito): preserva fontes, versões, premissas,
 * calendário e limitações. Importação valida limites e formato; incompatível
 * gera erro específico, sem descarte silencioso. PDF dedicado fica para
 * avaliação posterior; impressão do navegador atende esta entrega.
 */

export const STUDY_FORMAT = 'imovue-viability-study' as const
export const STUDY_SCHEMA = 1 as const
const MAX_BYTES = 512 * 1024

export interface ViabilityStudy {
  format: typeof STUDY_FORMAT
  schemaVersion: typeof STUDY_SCHEMA
  exportedAt: string
  engines: { investment: string; financing: string; acquisition: string }
  snapshot: {
    propertyId: string | null
    uf: string | null
    collectionId: string | null
    observedAt: string | null
    source?: string | null
    priceCents?: string | null
  }
  base: ResaleInputDto
  scenarios: ScenarioDef[]
}

export function exportStudy(args: {
  base: ResaleInputDto
  scenarios: ScenarioDef[]
  snapshot: ViabilityStudy['snapshot']
}): string {
  const checked = validateResaleInput(args.base)
  if (!checked.ok) throw new Error('Estudo inválido: base reprovada na validação.')
  const study: ViabilityStudy = {
    format: STUDY_FORMAT,
    schemaVersion: STUDY_SCHEMA,
    exportedAt: new Date().toISOString(),
    engines: { investment: INVESTMENT_ENGINE, financing: 'financing-v1', acquisition: 'acquisition-v1' },
    snapshot: args.snapshot,
    base: checked.input,
    scenarios: args.scenarios,
  }
  const text = JSON.stringify(study)
  const valid = validateStudy(text)
  if (!valid.ok) throw new Error(valid.error)
  return text
}

export function validateStudy(text: string): { ok: true; study: ViabilityStudy } | { ok: false; error: string } {
  if (text.length > MAX_BYTES) return { ok: false, error: 'Arquivo acima do limite de 512 KiB.' }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Arquivo JSON inválido.' }
  }
  if (typeof parsed !== 'object' || parsed === null) return { ok: false, error: 'Formato desconhecido.' }
  const s = parsed as Record<string, unknown>
  if (s.format !== STUDY_FORMAT) return { ok: false, error: 'Arquivo não é um estudo de viabilidade Imovue.' }
  if (s.schemaVersion !== STUDY_SCHEMA) {
    return { ok: false, error: `Versão de formato incompatível (esperado: ${STUDY_SCHEMA}).` }
  }
  const engines = s.engines as ViabilityStudy['engines'] | undefined
  if (!engines || engines.investment !== INVESTMENT_ENGINE || engines.financing !== 'financing-v1' || engines.acquisition !== 'acquisition-v1') return { ok: false, error: 'Motores ausentes ou incompatíveis.' }
  if (typeof s.exportedAt !== 'string' || !Number.isFinite(Date.parse(s.exportedAt))) return { ok: false, error: 'Data da simulação inválida.' }
  if (!validStudySnapshot(s.snapshot)) return { ok: false, error: 'Snapshot ausente ou inválido.' }
  const base = validateResaleInput(s.base)
  if (!base.ok) return { ok: false, error: `Base inválida: ${base.errors.map(e => e.message).join(' ')}` }
  const scenarios = validateScenarioSet(base.input, s.scenarios)
  if (scenarios) return { ok: false, error: scenarios }
  return { ok: true, study: { ...(s as unknown as ViabilityStudy), base: base.input } }
}

export function validStudySnapshot(raw: unknown): raw is ViabilityStudy['snapshot'] {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false
  const s = raw as Record<string, unknown>
  if (['propertyId', 'uf', 'collectionId', 'observedAt'].some(key => s[key] !== null && typeof s[key] !== 'string')) return false
  if (s.uf !== null && !/^[A-Z]{2}$/.test(String(s.uf))) return false
  if (s.observedAt !== null && !Number.isFinite(Date.parse(String(s.observedAt)))) return false
  if (s.source !== undefined && s.source !== null && typeof s.source !== 'string') return false
  if (s.priceCents !== undefined && s.priceCents !== null && (typeof s.priceCents !== 'string' || !/^\d+$/.test(s.priceCents))) return false
  return true
}

export function validateScenarioSet(base: ResaleInputDto, raw: unknown): string | null {
  if (!Array.isArray(raw) || raw.length !== 3) return 'Os três cenários são obrigatórios.'
  if (new Set(raw.map(def => def?.id)).size !== 3 || !['pessimista', 'base', 'otimista'].every(id => raw.some(def => def?.id === id))) return 'Identificadores de cenários inválidos.'
  if (raw.some(def => typeof def?.rotulo !== 'string' || !def.rotulo.trim() || typeof def?.overrides !== 'object' || def.overrides === null || Array.isArray(def.overrides))) return 'Cenário inválido no arquivo.'
  const outcomes = runScenarios(base, raw as ScenarioDef[])
  const failed = outcomes.find(outcome => !outcome.result || outcome.error)
  return failed ? failed.error || 'Cenário inválido.' : null
}
