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
  return JSON.stringify(study)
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
  const base = validateResaleInput(s.base)
  if (!base.ok) return { ok: false, error: `Base inválida: ${base.errors.map(e => e.message).join(' ')}` }
  if (!Array.isArray(s.scenarios)) return { ok: false, error: 'Cenários ausentes.' }
  for (const def of s.scenarios as ScenarioDef[]) {
    if (typeof def?.id !== 'string' || typeof def?.overrides !== 'object' || def?.overrides === null) {
      return { ok: false, error: 'Cenário inválido no arquivo.' }
    }
  }
  // Reexecução valida cenários contra a base (overrides fora de limite são barrados aqui).
  try {
    runScenarios(base.input, s.scenarios as ScenarioDef[])
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Cenários inválidos.' }
  }
  return { ok: true, study: { ...(s as unknown as ViabilityStudy), base: base.input } }
}
