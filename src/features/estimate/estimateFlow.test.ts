import { describe, expect, it } from 'vitest'
import { initialEstimateInput } from '../../types/estimate'
import type { BuildingType, EstimateDraft, WallpaperGrade, WorkScope } from '../../types/estimate'
import { calculateEstimate } from '../../utils/calculateEstimate'
import type { CalculationOutcome } from '../../utils/calculateEstimate'
import { DRAFT_STORAGE_KEY, readStoredDraft, writeStoredDraft } from './draftStorage'
import { addCustomItem, editEstimateItem, removeCustomItem, renameCustomItem } from './editEstimate'
import { getStatementGroups } from './statement'

function estimateOf(outcome: CalculationOutcome) {
  if (!outcome.ok) throw new Error(outcome.error)
  return outcome.estimate
}

function memoryStorage() {
  const values = new Map<string, string>()
  return { values, storage: () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
  }) }
}

describe('견적 흐름 통합 검증', () => {
  it('시공 조건 108개 조합에서 항목·명세·합계와 저장 복원이 일관된다', () => {
    const scopes: WorkScope[] = ['all', 'walls', 'ceiling']
    const buildings: BuildingType[] = ['apartment', 'villa_house', 'studio_officetel']
    const grades: WallpaperGrade[] = ['silk', 'wide_paper', 'narrow_paper']
    const { storage } = memoryStorage()
    let checked = 0
    for (const workScope of scopes) for (const buildingType of buildings) for (const wallpaperGrade of grades) {
      for (const balconyExtended of [false, true]) for (const occupied of [false, true]) {
        const input = { ...initialEstimateInput, supplyAreaPyeong: '32.4', workScope, buildingType, wallpaperGrade, balconyExtended, occupied }
        const estimate = estimateOf(calculateEstimate(input))
        const ids = estimate.items.map((item) => item.id)
        const visibleItems = getStatementGroups(estimate.items).flatMap((group) => group.items)
        expect(new Set(ids).size).toBe(ids.length)
        expect(estimate.items.filter((item) => item.category === 'wallpaper').map((item) => item.id)).toEqual([wallpaperGrade])
        expect(estimate.items.filter((item) => item.category === 'meal').map((item) => item.id)).toEqual([occupied ? 'meal_occupied' : 'meal_unoccupied'])
        expect(visibleItems.reduce((sum, item) => sum + (item.subtotalKrw ?? 0), 0)).toBe(estimate.totalKrw)
        const draft: EstimateDraft = { input, result: estimate }
        expect(writeStoredDraft(draft, storage)).toBe(true)
        expect(readStoredDraft(storage)).toEqual({ issue: 'none', draft })
        checked += 1
      }
    }
    expect(checked).toBe(108)
  })

  it('수동 수정·추가·재산출·복원·삭제 과정에서 근거와 합계를 유지한다', () => {
    const input = { ...initialEstimateInput, supplyAreaPyeong: '32' }
    const { storage, values } = memoryStorage()
    let estimate = estimateOf(calculateEstimate(input))
    expect(estimate.totalKrw).toBe(2389300)
    estimate = estimateOf(editEstimateItem(estimate, 'silk', 'quantity', '17'))
    estimate = estimateOf(editEstimateItem(estimate, 'wallpaper_labor', 'quantity', '6'))
    estimate = estimateOf(addCustomItem(estimate, 'material'))
    estimate = estimateOf(renameCustomItem(estimate, 'custom-1', '추가 자재'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-1', 'quantity', '2'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-1', 'unitPriceKrw', '5000'))
    expect(estimate.basis).toMatchObject({ wallpaperRolls: 16, workers: 5 })
    expect(estimate.totalKrw).toBe(2714300)

    estimate = estimateOf(calculateEstimate(input, estimate.items))
    expect(estimate.items.find((item) => item.id === 'silk')?.quantity.manual).toBeNull()
    expect(estimate.items.find((item) => item.id === 'custom-1')?.subtotalKrw).toBe(10000)
    expect(estimate.totalKrw).toBe(2399300)
    const draft: EstimateDraft = { input: { ...input, supplyAreaPyeong: '10' }, result: estimate }
    expect(writeStoredDraft(draft, storage)).toBe(true)
    const restored = readStoredDraft(storage)
    expect(restored.issue).toBe('none')
    expect(restored.draft).toEqual(draft)
    const afterDelete = estimateOf(removeCustomItem(restored.draft.result!, 'custom-1'))
    expect(afterDelete.totalKrw).toBe(2389300)
    expect(getStatementGroups(afterDelete.items).flatMap((group) => group.items).some((item) => item.id === 'custom-1')).toBe(false)
    expect(values.has(DRAFT_STORAGE_KEY)).toBe(true)
  })

  it('십진수를 정확히 곱해 각 항목을 반올림한 뒤 합산한다', () => {
    const input = { ...initialEstimateInput, supplyAreaPyeong: '32' }
    let estimate = estimateOf(calculateEstimate(input))
    estimate = estimateOf(editEstimateItem(estimate, 'silk', 'quantity', '1.005'))
    estimate = estimateOf(editEstimateItem(estimate, 'silk', 'unitPriceKrw', '100'))
    expect(estimate.items.find((item) => item.id === 'silk')?.subtotalKrw).toBe(101)
    estimate = estimateOf(addCustomItem(estimate, 'other'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-1', 'quantity', '0.49'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-1', 'unitPriceKrw', '1'))
    estimate = estimateOf(addCustomItem(estimate, 'other'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-2', 'quantity', '0.49'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-2', 'unitPriceKrw', '1'))
    expect(estimate.items.filter((item) => item.origin === 'custom').map((item) => item.subtotalKrw)).toEqual([0, 0])
    const previousTotal = estimate.totalKrw!
    estimate = estimateOf(editEstimateItem(estimate, 'custom-1', 'quantity', '0.5'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-2', 'quantity', '0.5'))
    expect(estimate.totalKrw).toBe(previousTotal + 2)
    estimate = estimateOf(editEstimateItem(estimate, 'custom-1', 'quantity', '0.0000001'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-1', 'unitPriceKrw', '5000000'))
    expect(estimate.items.find((item) => item.id === 'custom-1')?.subtotalKrw).toBe(1)
  })
})
