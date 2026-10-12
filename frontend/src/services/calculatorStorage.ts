import { FINANCING_ENGINE, type FinancingInputDto } from '@/domain/financing/types'
import { ACQUISITION_ENGINE, type AcquisitionInputDto } from '@/domain/acquisition/acquisitionCosts'
import type { ResaleInputDto, ScenarioDef } from '@/domain/investment/types'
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
  financing?: { input: FinancingInputDto; engineVersion: string; collectionId: string | null; savedAt: string }
  acquisition?: { input: AcquisitionInputDto; engineVersion: string; collectionId: string | null; savedAt: string }
  viability?: { input: ResaleInputDto; scenarios: ScenarioDef[]; engineVersion: string; collectionId: string | null; savedAt: string }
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

function isValidFinancing(input: unknown): input is FinancingInputDto {
  return typeof input === 'object' && input !== null
    && (input as FinancingInputDto).schemaVersion === 1
}

function isValidAcquisition(input: unknown): input is AcquisitionInputDto {
  return typeof input === 'object' && input !== null
    && (input as AcquisitionInputDto).schemaVersion === 1
}

export function loadCalculators(): LoadStatus {
  const raw = readRaw()
  if (!raw) return { status: 'empty', data: null }
  if (typeof raw !== 'object' || raw === null || (raw as StoredCalculatorState).schemaVersion !== CALCULATOR_SCHEMA) {
    return { status: 'incompatible', data: null }
  }
  const state = raw as StoredCalculatorState
  if (state.financing && !isValidFinancing(state.financing.input)) return { status: 'incompatible', data: null }
  if (state.acquisition && !isValidAcquisition(state.acquisition.input)) return { status: 'incompatible', data: null }
  if (state.viability && (typeof state.viability.input !== 'object' || state.viability.input === null
    || (state.viability.input as ResaleInputDto).schemaVersion !== 1 || !Array.isArray(state.viability.scenarios))) {
    return { status: 'incompatible', data: null }
  }
  return { status: 'ok', data: state }
}

function write(state: StoredCalculatorState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function current(): StoredCalculatorState {
  const loaded = loadCalculators()
  return loaded.status === 'ok' && loaded.data ? loaded.data : { schemaVersion: CALCULATOR_SCHEMA }
}

export function saveFinancing(input: FinancingInputDto, collectionId: string | null) {
  const state = current()
  state.financing = { input, engineVersion: FINANCING_ENGINE, collectionId, savedAt: new Date().toISOString() }
  write(state)
}

export function saveAcquisition(input: AcquisitionInputDto, collectionId: string | null) {
  const state = current()
  state.acquisition = { input, engineVersion: ACQUISITION_ENGINE, collectionId, savedAt: new Date().toISOString() }
  write(state)
}

export function saveViability(input: ResaleInputDto, scenarios: ScenarioDef[], collectionId: string | null) {
  const state = current()
  state.viability = { input, scenarios, engineVersion: INVESTMENT_ENGINE, collectionId, savedAt: new Date().toISOString() }
  write(state)
}

export function eraseCalculators() {
  try { localStorage.removeItem(STORAGE_KEY) } catch { /* navegação privada */ }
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
  if (payload.financing && !isValidFinancing(payload.financing.input)) return { ok: false, error: 'Simulação de financiamento inválida.' }
  if (payload.acquisition && !isValidAcquisition(payload.acquisition.input)) return { ok: false, error: 'Simulação de aquisição inválida.' }
  if (JSON.stringify(payload).length > 256 * 1024) return { ok: false, error: 'Arquivo acima do limite de 256 KiB.' }
  return { ok: true, data: payload }
}
