import { describe, expect, it } from 'vitest'
import { initialEstimateInput } from '../../types/estimate'
import { calculateEstimate } from '../../utils/calculateEstimate'
import { editEstimateItem } from './editEstimate'

function initialEstimate() {
  const result = calculateEstimate({ ...initialEstimateInput, supplyAreaPyeong: '32' })
  if (!result.ok) throw new Error(result.error)
  return result.estimate
}

describe('상세 견적 수정', () => {
  it('수량을 수정하면 자동 산출 근거는 유지하고 해당 소계만 갱신한다', () => {
    const original = initialEstimate()
    const outcome = editEstimateItem(original, 'silk', 'quantity', '17')
    expect(outcome.ok).toBe(true)
    if (!outcome.ok) return
    const item = outcome.estimate.items.find((entry) => entry.id === 'silk')!
    expect(item.quantity).toEqual({ automatic: 16, manual: { input: '17' } })
    expect(item.subtotalKrw).toBe(595000)
    expect(outcome.estimate.basis.wallpaperRolls).toBe(16)
    expect(outcome.estimate.totalKrw).toBe(original.totalKrw! + 35000)
  })

  it('빈 단가와 빈 수량은 입력 상태를 보존하면서 각각 0원으로 계산한다', () => {
    const original = initialEstimate()
    for (const field of ['quantity', 'unitPriceKrw'] as const) {
      const outcome = editEstimateItem(original, 'silk', field, '')
      expect(outcome.ok).toBe(true)
      if (!outcome.ok) continue
      const item = outcome.estimate.items.find((entry) => entry.id === 'silk')!
      expect(item[field].manual?.input).toBe('')
      expect(item.subtotalKrw).toBe(0)
      expect(outcome.estimate.totalKrw).toBe(original.totalKrw! - 560000)
    }
  })

  it('인건비 수량을 수정해도 산출 근거와 식대 수량은 변하지 않는다', () => {
    const original = initialEstimate()
    const outcome = editEstimateItem(original, 'wallpaper_labor', 'quantity', '6')
    expect(outcome.ok).toBe(true)
    if (!outcome.ok) return
    expect(outcome.estimate.basis.workers).toBe(5)
    expect(outcome.estimate.items.find((entry) => entry.id === 'wallpaper_labor')?.subtotalKrw).toBe(1680000)
    expect(outcome.estimate.items.find((entry) => entry.id === 'meal_unoccupied')?.quantity.automatic).toBe(5)
  })

  it('소수 입력을 허용하고 유효하지 않거나 계산 범위를 넘는 입력은 거부한다', () => {
    const original = initialEstimate()
    const decimal = editEstimateItem(original, 'wallpaper_labor', 'quantity', '5.5')
    expect(decimal.ok && decimal.estimate.items.find((entry) => entry.id === 'wallpaper_labor')?.subtotalKrw).toBe(1540000)
    const startingDecimal = editEstimateItem(original, 'silk', 'quantity', '.')
    expect(startingDecimal.ok && startingDecimal.estimate.items.find((entry) => entry.id === 'silk')?.quantity.manual?.input).toBe('0.')
    for (const value of ['-1', '1..2', 'abc', '999999999999999999999']) {
      expect(editEstimateItem(original, 'silk', 'quantity', value).ok).toBe(false)
    }
    expect(editEstimateItem(original, 'unknown', 'quantity', '1').ok).toBe(false)
    expect(original.items.find((entry) => entry.id === 'silk')?.quantity.manual).toBeNull()
  })

  it('재산출하면 기본 항목의 수동 수량과 단가가 자동값으로 돌아간다', () => {
    const original = initialEstimate()
    const changedQuantity = editEstimateItem(original, 'silk', 'quantity', '17')
    if (!changedQuantity.ok) throw new Error(changedQuantity.error)
    const changedPrice = editEstimateItem(changedQuantity.estimate, 'silk', 'unitPriceKrw', '40000')
    if (!changedPrice.ok) throw new Error(changedPrice.error)
    const reset = calculateEstimate(original.submittedInput, changedPrice.estimate.items)
    expect(reset.ok).toBe(true)
    if (!reset.ok) return
    const item = reset.estimate.items.find((entry) => entry.id === 'silk')!
    expect(item.quantity).toEqual({ automatic: 16, manual: null })
    expect(item.unitPriceKrw).toEqual({ automatic: 35000, manual: null })
    expect(item.subtotalKrw).toBe(560000)
  })
})
