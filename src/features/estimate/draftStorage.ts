import { prices } from '../../data/prices'
import { initialEstimateInput } from '../../types/estimate'
import type { AdjustableNumber, EstimateDraft, EstimateInput, EstimateItem, EstimateResult } from '../../types/estimate'
import { recalculateEstimate, recalculateLegacyEstimate } from '../../utils/calculateEstimate'

export const DRAFT_STORAGE_KEY = 'wallpaper-estimate:draft'
const STORAGE_VERSION = 2
type StorageProvider = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const browserStorage: StorageProvider = () => window.localStorage

export function emptyDraft(): EstimateDraft {
  return { input: { ...initialEstimateInput }, result: null }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isInput(value: unknown): value is EstimateInput {
  return isRecord(value) && typeof value.supplyAreaPyeong === 'string' &&
    typeof value.workScope === 'string' && ['all', 'walls', 'ceiling'].includes(value.workScope) &&
    typeof value.buildingType === 'string' && ['apartment', 'villa_house', 'studio_officetel'].includes(value.buildingType) &&
    typeof value.wallpaperGrade === 'string' && ['silk', 'wide_paper', 'narrow_paper'].includes(value.wallpaperGrade) &&
    typeof value.balconyExtended === 'boolean' && typeof value.occupied === 'boolean'
}

function isSafeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER
}

function isAdjustable(value: unknown): value is AdjustableNumber {
  if (!isRecord(value) || !(value.automatic === null || isSafeNumber(value.automatic))) return false
  return value.manual === null || (isRecord(value.manual) && typeof value.manual.input === 'string')
}

function isItem(value: unknown): value is EstimateItem {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id || typeof value.name !== 'string' ||
    !(value.unit === null || typeof value.unit === 'string') || !isAdjustable(value.quantity) ||
    !isAdjustable(value.unitPriceKrw) || !isSafeNumber(value.subtotalKrw)) return false
  if (value.origin === 'custom') return typeof value.category === 'string' && ['wallpaper', 'material', 'other'].includes(value.category)
  if (value.origin !== 'automatic' || typeof value.priceId !== 'string' || value.id !== value.priceId) return false
  return prices.some((price) => price.id === value.priceId && price.category === value.category)
}

function isResult(value: unknown, version: number): value is EstimateResult {
  if (!isRecord(value) || !isInput(value.submittedInput) || !isRecord(value.basis) ||
    value.basis.workScope !== value.submittedInput.workScope || !isSafeNumber(value.basis.workAreaPyeong) ||
    value.basis.workAreaPyeong === 0 || !isSafeNumber(value.basis.wallpaperRolls) || value.basis.wallpaperRolls === 0 ||
    !isSafeNumber(value.basis.workers) || value.basis.workers === 0 ||
    !Array.isArray(value.items) || !value.items.every(isItem) || !isSafeNumber(value.totalKrw)) return false

  const submittedArea = value.submittedInput.supplyAreaPyeong.trim()
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(submittedArea) || !isSafeNumber(Number(submittedArea)) || Number(submittedArea) === 0) return false
  const expected = [value.submittedInput.wallpaperGrade, 'wallpaper_labor', 'putty_labor', 'flour_paste', 'wallpaper_adhesive', 'silicone', 'nonwoven', 'nefari', 'triple_paper', 'unyong_paper', 'putty_material', 'chemicals', value.submittedInput.occupied ? 'meal_occupied' : 'meal_unoccupied']
  const automaticIds = value.items.filter((item: EstimateItem) => item.origin === 'automatic').map((item: EstimateItem) => item.id)
  if (automaticIds.length !== expected.length || expected.some((id) => !automaticIds.includes(id))) return false
  const result = value as unknown as EstimateResult
  const recalculated = version === 1 ? recalculateLegacyEstimate(result) : recalculateEstimate(result)
  return recalculated.ok && recalculated.estimate.totalKrw === result.totalKrw &&
    recalculated.estimate.items.every((item, index) => item.subtotalKrw === result.items[index].subtotalKrw)
}

export type DraftLoad = { draft: EstimateDraft; issue: 'none' | 'unavailable' | 'invalid' | 'version'; needsMigration?: boolean }

export function readStoredDraft(storage: StorageProvider = browserStorage): DraftLoad {
  let raw: string | null
  try { raw = storage().getItem(DRAFT_STORAGE_KEY) } catch { return { draft: emptyDraft(), issue: 'unavailable' } }
  if (raw === null) return { draft: emptyDraft(), issue: 'none' }
  try {
    const saved: unknown = JSON.parse(raw)
    if (!isRecord(saved)) return { draft: emptyDraft(), issue: 'invalid' }
    if (saved.version !== 1 && saved.version !== STORAGE_VERSION) return { draft: emptyDraft(), issue: 'version' }
    if (!isRecord(saved.draft) || !isInput(saved.draft.input) || !(saved.draft.result === null || isResult(saved.draft.result, saved.version))) {
      return { draft: emptyDraft(), issue: 'invalid' }
    }
    const draft = saved.draft as unknown as EstimateDraft
    if (saved.version === 1) {
      if (draft.result !== null) {
        const migrated = recalculateEstimate(draft.result)
        if (!migrated.ok) return { draft: emptyDraft(), issue: 'invalid' }
        draft.result = migrated.estimate
      }
      return { draft, issue: 'none', needsMigration: true }
    }
    return { draft, issue: 'none' }
  } catch {
    return { draft: emptyDraft(), issue: 'invalid' }
  }
}

export function writeStoredDraft(draft: EstimateDraft, storage: StorageProvider = browserStorage): boolean {
  try { storage().setItem(DRAFT_STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, draft })); return true } catch { return false }
}

export function removeStoredDraft(storage: StorageProvider = browserStorage): boolean {
  try { storage().removeItem(DRAFT_STORAGE_KEY); return true } catch { return false }
}
