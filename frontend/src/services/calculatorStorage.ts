import { FINANCING_ENGINE, type FinancingInputDto } from '@/domain/financing/types'
import { ACQUISITION_ENGINE, type AcquisitionInputDto } from '@/domain/acquisition/acquisitionCosts'
import type { ResaleInputDto, ScenarioDef } from '@/domain/investment/types'
import { validateResaleInput } from '@/domain/investment/validation'
import { validateScenarioSet, validStudySnapshot, type ViabilityStudy } from '@/domain/investment/study'
import { validateFinancingInput } from '@/domain/financing/validation'
import { validateAcquisitionInput } from '@/domain/acquisition/acquisitionCosts'
import { INVESTMENT_ENGINE } from '@/domain/investment/types'

/**
 * Etapa 1 · PR 9/12. Persistência local opt-in das simulações.
 *
 * Simulações anônimas rodam no browser; persistência local é opt-in e
 * versionada. Separa versão do formato (`schemaVersion`), motor
 * (`engineVersion`) e dataset (`collectionId`, guardado junto ao input quando
 * houver). Não persiste CPF, renda ou documentos — o formato nem prevê campos.
 * Formato incompatível gera aviso e opção de exportar/excluir, sem descarte
 * silencioso. Exportação/importação JSON completa entra na Etapa 2 (revenda).
 */

const STORAGE_KEY = 'imovue_calculadoras'
export const CALCULATOR_SCHEMA = 1 as const

export interface StoredCalculatorState {
  schemaVersion: typeof CALCULATOR_SCHEMA
  financing?: { input: FinancingInputDto; engineVersion: string; collectionId: string | null; snapshot?: ViabilityStudy['snapshot']; savedAt: string }
  acquisition?: { input: AcquisitionInputDto; engineVersion: string; collectionId: string | null; snapshot?: ViabilityStudy['snapshot']; savedAt: string }
  viability?: { input: ResaleInputDto; scenarios: ScenarioDef[]; engineVersion: string; collectionId: string | null; snapshot?: ViabilityStudy['snapshot']; savedAt: string }
}

export type LoadStatus =
  | { status: 'empty'; data: null }
  | { status: 'ok'; data: StoredCalculatorState }
  | { status: 'incompatible'; data: null }

function readRaw(): unknown {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function validateState(raw: unknown): raw is StoredCalculatorState {
  if (typeof raw !== 'object' || raw === null || (raw as StoredCalculatorState).schemaVersion !== CALCULATOR_SCHEMA) return false
  const state = raw as StoredCalculatorState
  for (const [key, engine] of [['financing', FINANCING_ENGINE], ['acquisition', ACQUISITION_ENGINE], ['viability', INVESTMENT_ENGINE]] as const) {
    const entry = state[key]
    if (!entry) continue
    if (entry.engineVersion !== engine || typeof entry.savedAt !== 'string' || !Number.isFinite(Date.parse(entry.savedAt)) || (entry.collectionId !== null && typeof entry.collectionId !== 'string')) return false
    if (entry.snapshot !== undefined && !validStudySnapshot(entry.snapshot)) return false
  }
  if (state.financing && !validateFinancingInput(state.financing.input).ok) return false
  if (state.acquisition && !validateAcquisitionInput(state.acquisition.input).ok) return false
  if (state.viability && (!validateResaleInput(state.viability.input).ok || validateScenarioSet(state.viability.input, state.viability.scenarios))) return false
  return true
}

export function loadCalculators(): LoadStatus {
  try {
    const text = localStorage.getItem(STORAGE_KEY)
    if (text === null) return { status: 'empty', data: null }
    const raw: unknown = JSON.parse(text)
    return validateState(raw) ? { status: 'ok', data: raw } : { status: 'incompatible', data: null }
  } catch { return { status: 'incompatible', data: null } }
}

function write(state: StoredCalculatorState) {
  if (!validateState(state)) throw new Error('Simulação inválida ou incompatível.')
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function current(): StoredCalculatorState {
  const loaded = loadCalculators()
  if (loaded.status === 'incompatible') throw new Error('Dados salvos em formato incompatível: exporte ou exclua antes de salvar.')
  return loaded.status === 'ok' && loaded.data ? loaded.data : { schemaVersion: CALCULATOR_SCHEMA }
}

export function saveFinancing(input: FinancingInputDto, collectionId: string | null, snapshot?: ViabilityStudy['snapshot']) {
  const state = current()
  state.financing = { input, engineVersion: FINANCING_ENGINE, collectionId, ...(snapshot ? { snapshot } : {}), savedAt: new Date().toISOString() }
  write(state)
}

export function saveAcquisition(input: AcquisitionInputDto, collectionId: string | null, snapshot?: ViabilityStudy['snapshot']) {
  const state = current()
  state.acquisition = { input, engineVersion: ACQUISITION_ENGINE, collectionId, ...(snapshot ? { snapshot } : {}), savedAt: new Date().toISOString() }
  write(state)
}

export function saveViability(input: ResaleInputDto, scenarios: ScenarioDef[], collectionId: string | null, snapshot?: ViabilityStudy['snapshot']) {
  const state = current()
  state.viability = { input, scenarios, engineVersion: INVESTMENT_ENGINE, collectionId, ...(snapshot ? { snapshot } : {}), savedAt: new Date().toISOString() }
  write(state)
}

export function eraseCalculators() {
  try { localStorage.removeItem(STORAGE_KEY) } catch { /* navegação privada */ }
}

/** Preserve incompatible data so the user can voluntarily recover the original file. */
export function exportStoredCalculators(): string {
  try { return localStorage.getItem(STORAGE_KEY) || '{}' } catch { return '{}' }
}

/** Valida JSON de intercâmbio (exportado voluntariamente) antes de importar. */
export function validateImportPayload(text: string): { ok: true; data: StoredCalculatorState } | { ok: false; error: string } {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Arquivo JSON inválido.' }
  }
  if (typeof parsed !== 'object' || parsed === null) return { ok: false, error: 'Formato desconhecido.' }
  const payload = parsed as StoredCalculatorState
  if (payload.schemaVersion !== CALCULATOR_SCHEMA) {
    return { ok: false, error: `Versão de formato incompatível (esperado: ${CALCULATOR_SCHEMA}).` }
  }
  if (!validateState(payload)) return { ok: false, error: 'Simulação inválida ou motor incompatível.' }
  if (JSON.stringify(payload).length > 256 * 1024) return { ok: false, error: 'Arquivo acima do limite de 256 KiB.' }
  return { ok: true, data: payload }
}
