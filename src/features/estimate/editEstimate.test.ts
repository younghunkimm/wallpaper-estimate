import { describe, expect, it } from 'vitest'
import { initialEstimateInput } from '../../types/estimate'
import { calculateEstimate } from '../../utils/calculateEstimate'
import { addCustomItem, editEstimateItem, removeCustomItem, renameCustomItem } from './editEstimate'
import type { CalculationOutcome } from '../../utils/calculateEstimate'

function initialEstimate() {
  const result = calculateEstimate({ ...initialEstimateInput, supplyAreaPyeong: '32' })
  if (!result.ok) throw new Error(result.error)
  return result.estimate
}

function estimateOf(outcome: CalculationOutcome) {
  if (!outcome.ok) throw new Error(outcome.error)
  return outcome.estimate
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

describe('추가 견적 항목', () => {
  it('세 종류의 행을 빈 수량·단가와 각각의 기본 이름으로 추가한다', () => {
    const initial = initialEstimate()
    const wallpaper = estimateOf(addCustomItem(initial, 'wallpaper'))
    const material = estimateOf(addCustomItem(wallpaper, 'material'))
    const other = estimateOf(addCustomItem(material, 'other'))
    const custom = other.items.filter((item) => item.origin === 'custom')
    expect(custom.map((item) => [item.id, item.name, item.unit])).toEqual([
      ['custom-1', '추가 벽지 (포인트)', '롤'],
      ['custom-2', '추가 부자재', null],
      ['custom-3', '기타 항목', null],
    ])
    expect(custom.every((item) => item.quantity.manual?.input === '' && item.unitPriceKrw.manual?.input === '' && item.subtotalKrw === 0)).toBe(true)
    expect(other.totalKrw).toBe(initial.totalKrw)
  })

  it('추가 행의 이름·수량·단가와 금액을 재산출 후에도 유지한다', () => {
    let estimate = initialEstimate()
    for (const category of ['wallpaper', 'material', 'other'] as const) {
      estimate = estimateOf(addCustomItem(estimate, category))
    }
    for (const [id, name, quantity, price] of [['custom-1', '포인트', '2', '12000'], ['custom-2', '자재', '3', '5000'], ['custom-3', '기타', '1.5', '20000']]) {
      estimate = estimateOf(renameCustomItem(estimate, id, name))
      estimate = estimateOf(editEstimateItem(estimate, id, 'quantity', quantity))
      estimate = estimateOf(editEstimateItem(estimate, id, 'unitPriceKrw', price))
    }
    const total = estimate.totalKrw!
    const resubmitted = estimateOf(calculateEstimate({ ...estimate.submittedInput, supplyAreaPyeong: '10' }, estimate.items))
    const originalCustom = estimate.items.filter((item) => item.origin === 'custom')
    expect(originalCustom.map((item) => item.subtotalKrw)).toEqual([24000, 15000, 30000])
    expect(resubmitted.items.filter((item) => item.origin === 'custom')).toEqual(originalCustom)
    expect(total).toBe(initialEstimate().totalKrw! + 69000)
  })

  it('추가 행을 삭제하면 그 금액만 빠지고 기본 항목은 삭제할 수 없다', () => {
    let estimate = estimateOf(addCustomItem(initialEstimate(), 'material'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-1', 'quantity', '2'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-1', 'unitPriceKrw', '5000'))
    const removed = estimateOf(removeCustomItem(estimate, 'custom-1'))
    expect(removed.totalKrw).toBe(estimate.totalKrw! - 10000)
    expect(removed.items.some((item) => item.id === 'custom-1')).toBe(false)
    expect(removeCustomItem(removed, 'silk').ok).toBe(false)
    expect(renameCustomItem(removed, 'silk', '변경').ok).toBe(false)
  })

  it('여러 행을 추가하고 삭제 후 다시 추가해도 ID가 충돌하지 않는다', () => {
    let estimate = estimateOf(addCustomItem(initialEstimate(), 'wallpaper'))
    estimate = estimateOf(addCustomItem(estimate, 'wallpaper'))
    estimate = estimateOf(removeCustomItem(estimate, 'custom-1'))
    estimate = estimateOf(addCustomItem(estimate, 'other'))
    const ids = estimate.items.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain('custom-1')
    expect(ids).toContain('custom-2')
  })
})
