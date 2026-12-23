import { describe, expect, it } from 'vitest'
import { initialEstimateInput } from '../types/estimate'
import type { EstimateInput, EstimateItem } from '../types/estimate'
import { calculateEstimate, recalculateEstimate } from './calculateEstimate'

const input = (overrides: Partial<EstimateInput> = {}): EstimateInput => ({
  ...initialEstimateInput,
  supplyAreaPyeong: '32',
  ...overrides,
})

describe('임시 견적 계산 정책', () => {
  it('32평 사례에 변경된 인건비와 참고 단가를 적용한다', () => {
    const result = calculateEstimate(input())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.policyStatus).toBe('provisional')
    expect(result.referencePriceIds).toContain('silk')
    expect(result.estimate.basis).toMatchObject({ workAreaPyeong: 80, wallpaperRolls: 16, workers: 5 })
    expect(result.estimate.totalKrw).toBe(2389300)
  })

  it('표시 면적을 반올림하지 않고 부분 시공의 롤 수를 구한다', () => {
    const result = calculateEstimate(input({ supplyAreaPyeong: '8.01', workScope: 'walls' }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.estimate.basis.wallpaperRolls).toBe(4)
  })

  it.each([
    ['4.48', 'apartment', true, 1.5],
    ['11.2', 'apartment', true, 2.5],
    ['32.12', 'villa_house', true, 8],
    ['32.37', 'studio_officetel', true, 9],
    ['80.6', 'villa_house', false, 14],
    ['80.64', 'villa_house', false, 14],
    ['80.68', 'villa_house', false, 14.5],
  ] as const)('제공된 경계 사례 %s평의 인원을 산출한다', (supplyAreaPyeong, buildingType, occupied, expected) => {
    const result = calculateEstimate(input({ supplyAreaPyeong, buildingType, occupied }))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.estimate.basis.workers).toBe(expected)
  })

  it('빈 면적과 비정상 면적을 거부한다', () => {
    for (const value of ['', '0', '-1', 'NaN', 'Infinity', '1e3', '9'.repeat(310)]) {
      expect(calculateEstimate(input({ supplyAreaPyeong: value })).ok).toBe(false)
    }
  })

  it('수동 빈값은 0원이며 재산출하면 추가 행만 유지한다', () => {
    const first = calculateEstimate(input())
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const custom: EstimateItem = {
      id: 'custom-1', origin: 'custom', category: 'material', name: '추가 부자재', unit: null,
      quantity: { automatic: null, manual: { input: '2' } },
      unitPriceKrw: { automatic: null, manual: { input: '1000' } },
      subtotalKrw: null,
    }
    const items = first.estimate.items.map((item) => item.id === 'silk'
      ? { ...item, quantity: { ...item.quantity, manual: { input: '' } } }
      : item)
    const edited = recalculateEstimate({ ...first.estimate, items: [...items, custom] })
    expect(edited.ok).toBe(true)
    if (!edited.ok) return
    expect(edited.estimate.items.find((item) => item.id === 'silk')?.subtotalKrw).toBe(0)
    expect(edited.estimate.basis.wallpaperRolls).toBe(16)
    const again = calculateEstimate(input(), edited.estimate.items)
    expect(again.ok).toBe(true)
    if (!again.ok) return
    expect(again.estimate.items.find((item) => item.id === 'silk')?.quantity.manual).toBeNull()
    expect(again.estimate.items.find((item) => item.id === 'custom-1')?.subtotalKrw).toBe(2000)
    expect(again.estimate.totalKrw).toBe(2391300)
  })

  it('잘못된 수동 숫자와 중복된 기본 항목을 거부한다', () => {
    const initial = calculateEstimate(input())
    expect(initial.ok).toBe(true)
    if (!initial.ok) return
    const first = initial.estimate.items[0]
    for (const invalid of ['-1', 'NaN', 'Infinity', '9'.repeat(310)]) {
      const items = [{ ...first, quantity: { ...first.quantity, manual: { input: invalid } } }]
      expect(recalculateEstimate({ ...initial.estimate, items }).ok).toBe(false)
    }
    const duplicate = { ...first, id: 'duplicate' }
    expect(recalculateEstimate({ ...initial.estimate, items: [first, duplicate] }).ok).toBe(false)
  })
})

describe('참고 앱에서 확인한 산출 사례', () => {
  it.each([
    ['10', false, false, 25, 5, 2],
    ['32', false, false, 80, 16, 5],
    ['100', false, false, 250, 50, 16],
    ['10', true, false, 30, 6, 2],
    ['32', true, false, 96, 20, 6],
    ['100', true, false, 300, 60, 19],
    ['32', false, true, 80, 16, 7.5],
    ['32', true, true, 96, 20, 9],
    ['1', false, false, 2.5, 1, 1],
  ] as const)('%s평 실크 전체 시공 사례를 계산한다', (supplyAreaPyeong, balconyExtended, occupied, area, rolls, workers) => {
    const result = calculateEstimate(input({ supplyAreaPyeong, balconyExtended, occupied }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.estimate.basis).toMatchObject({ workAreaPyeong: area, wallpaperRolls: rolls, workers })
    expect(result.estimate.items.find((item) => item.id === 'wallpaper_labor')?.unitPriceKrw.automatic).toBe(280000)
    const meal = result.estimate.items.find((item) => item.category === 'meal')
    expect(meal?.quantity.automatic).toBe(workers)
    expect(meal?.unitPriceKrw.automatic).toBe(occupied ? 25000 : 20000)
  })

  it.each([
    ['10', 'wide_paper', false, 5, 1],
    ['10', 'narrow_paper', false, 13, 1],
    ['32', 'wide_paper', false, 16, 3],
    ['32', 'narrow_paper', false, 40, 2.5],
    ['20', 'wide_paper', false, 10, 2],
    ['20', 'narrow_paper', false, 25, 1.5],
    ['64', 'wide_paper', false, 32, 5.5],
    ['64', 'narrow_paper', false, 80, 5],
    ['10', 'wide_paper', true, 5, 1.5],
    ['10', 'narrow_paper', true, 13, 1.5],
    ['32', 'wide_paper', true, 16, 4],
    ['32', 'narrow_paper', true, 40, 3.5],
  ] as const)('%s평 %s 짐 여부 %s 사례를 계산한다', (supplyAreaPyeong, wallpaperGrade, occupied, rolls, workers) => {
    const result = calculateEstimate(input({ supplyAreaPyeong, wallpaperGrade, occupied }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.estimate.basis).toMatchObject({ wallpaperRolls: rolls, workers })
  })

  it.each([
    ['32', 'villa_house', 'silk', false, 17, 6],
    ['32', 'villa_house', 'silk', true, 17, 8],
    ['100', 'villa_house', 'silk', false, 53, 17.5],
    ['100', 'villa_house', 'silk', true, 53, 25],
    ['32', 'studio_officetel', 'silk', false, 16, 6],
    ['32', 'studio_officetel', 'silk', true, 16, 8.5],
    ['64', 'studio_officetel', 'silk', false, 32, 12],
    ['64', 'studio_officetel', 'silk', true, 32, 17],
    ['32', 'villa_house', 'wide_paper', true, 17, 4.5],
    ['32', 'studio_officetel', 'wide_paper', false, 16, 3.5],
    ['64', 'villa_house', 'narrow_paper', true, 84, 7.5],
    ['64', 'studio_officetel', 'narrow_paper', true, 80, 8],
  ] as const)('%s평 %s %s의 벽지 및 인원을 확인한다', (supplyAreaPyeong, buildingType, wallpaperGrade, occupied, rolls, workers) => {
    const result = calculateEstimate(input({ supplyAreaPyeong, buildingType, wallpaperGrade, occupied }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.estimate.basis).toMatchObject({ wallpaperRolls: rolls, workers })
  })

  it.each([
    ['8', 'walls', false, 15, 3],
    ['8.01', 'walls', false, 15.01875, 4],
    ['8', 'ceiling', false, 5, 1],
    ['8.01', 'ceiling', false, 5.00625, 2],
    ['32', 'walls', false, 60, 12],
    ['32', 'ceiling', false, 20, 4],
    ['10', 'walls', true, 22.5, 5],
    ['32', 'walls', true, 72, 15],
    ['10', 'ceiling', true, 7.5, 2],
    ['32', 'ceiling', true, 24, 5],
  ] as const)('%s평 %s 확장 %s 사례에서 표시 전 면적을 사용한다', (supplyAreaPyeong, workScope, balconyExtended, area, rolls) => {
    const result = calculateEstimate(input({ supplyAreaPyeong, workScope, balconyExtended }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.estimate.basis.workAreaPyeong).toBeCloseTo(area, 8)
    expect(result.estimate.basis.wallpaperRolls).toBe(rolls)
  })

  it.each([
    ['10', [1, 1, 2, 1, 1, 0, 1, 1, 0]],
    ['32', [4, 4, 4, 3, 3, 0, 4, 1, 0]],
    ['32.4', [4, 4, 5, 3, 3, 0, 4, 1, 0]],
    ['100', [10, 10, 13, 7, 7, 0, 10, 1, 0]],
  ] as const)('실크 %s평의 부자재 수량을 사례와 비교한다', (supplyAreaPyeong, quantities) => {
    const result = calculateEstimate(input({ supplyAreaPyeong }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.estimate.items.filter((item) => item.category === 'material').map((item) => item.quantity.automatic)).toEqual(quantities)
  })

  it.each(['wide_paper', 'narrow_paper'] as const)('%s 32평에서 부자재 0원 항목도 계산 항목에 보존한다', (wallpaperGrade) => {
    const result = calculateEstimate(input({ wallpaperGrade }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.estimate.items.filter((item) => item.category === 'material').map((item) => item.quantity.automatic))
      .toEqual([3, 4, 4, 0, 3, 0, 0, 0, 0])
  })
})

describe('경계, 수동 수정 및 안전성', () => {
  it.each([
    ['10', 'flour_paste', 1], ['10.04', 'flour_paste', 2],
    ['20', 'wallpaper_adhesive', 2], ['20.04', 'wallpaper_adhesive', 3],
    ['8', 'silicone', 1], ['8.04', 'silicone', 2],
    ['15', 'nonwoven', 1], ['15.04', 'nonwoven', 2],
    ['30', 'nefari', 2], ['30.04', 'nefari', 3],
    ['20', 'unyong_paper', 2], ['20.04', 'unyong_paper', 3],
  ] as const)('%s평 부자재 %s 수량의 경계를 확인한다', (supplyAreaPyeong, id, expected) => {
    const result = calculateEstimate(input({ supplyAreaPyeong }))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.estimate.items.find((item) => item.id === id)?.quantity.automatic).toBe(expected)
  })

  it.each(['wide_paper', 'narrow_paper'] as const)('%s 밀가루 풀의 경계를 확인한다', (wallpaperGrade) => {
    const cases = [['15', 1], ['15.04', 2], ['30', 2], ['30.04', 3]] as const
    for (const [supplyAreaPyeong, expected] of cases) {
      const result = calculateEstimate(input({ wallpaperGrade, supplyAreaPyeong }))
      expect(result.ok).toBe(true)
      if (result.ok) expect(result.estimate.items.find((item) => item.id === 'flour_paste')?.quantity.automatic).toBe(expected)
    }
  })

  it('수동 수량·단가는 소계와 합계에 반영하고 산출 근거와 식대 수량은 바꾸지 않는다', () => {
    const initial = calculateEstimate(input())
    expect(initial.ok).toBe(true)
    if (!initial.ok) return
    const original = structuredClone(initial.estimate)
    const items = initial.estimate.items.map((item) => {
      if (item.id === 'silk') {
        return { ...item, quantity: { ...item.quantity, manual: { input: '17' } }, unitPriceKrw: { ...item.unitPriceKrw, manual: { input: '40000' } } }
      }
      if (item.id === 'wallpaper_labor') return { ...item, quantity: { ...item.quantity, manual: { input: '6' } } }
      return item
    })
    const result = recalculateEstimate({ ...initial.estimate, items })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.estimate.items.find((item) => item.id === 'silk')?.subtotalKrw).toBe(680000)
    expect(result.estimate.items.find((item) => item.id === 'wallpaper_labor')?.subtotalKrw).toBe(1680000)
    expect(result.estimate.items.find((item) => item.id === 'meal_unoccupied')?.quantity.automatic).toBe(5)
    expect(result.estimate.basis).toEqual(original.basis)
    expect(result.estimate.totalKrw).toBe(2789300)
    expect(result.estimate.items.reduce((sum, item) => sum + (item.subtotalKrw ?? 0), 0)).toBe(result.estimate.totalKrw)
    expect(result.referencePriceIds).not.toContain('silk')
    expect(initial.estimate).toEqual(original)
  })

  it('빈 단가와 수량을 0으로 계산하되 입력값은 그대로 보존한다', () => {
    const initial = calculateEstimate(input())
    expect(initial.ok).toBe(true)
    if (!initial.ok) return
    for (const key of ['quantity', 'unitPriceKrw'] as const) {
      const items = initial.estimate.items.map((item) => item.id === 'silk'
        ? { ...item, [key]: { ...item[key], manual: { input: '' } } }
        : item)
      const result = recalculateEstimate({ ...initial.estimate, items })
      expect(result.ok).toBe(true)
      if (!result.ok) continue
      const silk = result.estimate.items.find((item) => item.id === 'silk')
      expect(silk?.[key].manual?.input).toBe('')
      expect(silk?.subtotalKrw).toBe(0)
      expect(result.estimate.totalKrw).toBe(1829300)
    }
  })

  it('재산출 시 기존 자동 수정값을 초기화하고 세 종류의 추가 항목과 입력값은 유지한다', () => {
    const initial = calculateEstimate(input())
    expect(initial.ok).toBe(true)
    if (!initial.ok) return
    const customItems: EstimateItem[] = (['wallpaper', 'material', 'other'] as const).map((category, index) => ({
      id: `custom-${index}`, origin: 'custom', category, name: `사용자 항목 ${index}`, unit: null,
      quantity: { automatic: null, manual: { input: '2' } },
      unitPriceKrw: { automatic: null, manual: { input: '1000' } },
      subtotalKrw: 2000,
    }))
    const items = initial.estimate.items.map((item) => item.id === 'silk'
      ? { ...item, quantity: { ...item.quantity, manual: { input: '17' } }, unitPriceKrw: { ...item.unitPriceKrw, manual: { input: '40000' } } }
      : item)
    const result = calculateEstimate(input({ supplyAreaPyeong: '10' }), [...items, ...customItems])
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.estimate.basis.wallpaperRolls).toBe(5)
    const silk = result.estimate.items.find((item) => item.id === 'silk')
    expect(silk?.quantity.manual).toBeNull()
    expect(silk?.unitPriceKrw.manual).toBeNull()
    expect(silk?.unitPriceKrw.automatic).toBe(35000)
    expect(result.estimate.items.filter((item) => item.origin === 'custom')).toEqual(customItems)
    expect(initial.estimate.basis.wallpaperRolls).toBe(16)
  })

  it('삭제된 추가 행은 계산 결과와 합계에 남지 않는다', () => {
    const initial = calculateEstimate(input())
    expect(initial.ok).toBe(true)
    if (!initial.ok) return
    const custom: EstimateItem = {
      id: 'extra', origin: 'custom', category: 'other', name: '기타', unit: null,
      quantity: { automatic: null, manual: { input: '1' } },
      unitPriceKrw: { automatic: null, manual: { input: '1234' } }, subtotalKrw: null,
    }
    const withExtra = recalculateEstimate({ ...initial.estimate, items: [...initial.estimate.items, custom] })
    expect(withExtra.ok).toBe(true)
    if (!withExtra.ok) return
    expect(withExtra.estimate.totalKrw).toBe(2390534)
    const removed = recalculateEstimate({ ...withExtra.estimate, items: withExtra.estimate.items.filter((item) => item.id !== 'extra') })
    expect(removed.ok).toBe(true)
    if (!removed.ok) return
    expect(removed.estimate.totalKrw).toBe(2389300)
    expect(removed.estimate.items.some((item) => item.id === 'extra')).toBe(false)
  })

  it('잘못된 선택지와 범위 초과 계산, 중복 ID를 거부한다', () => {
    expect(calculateEstimate(input({ workScope: 'other' as EstimateInput['workScope'] })).ok).toBe(false)
    expect(calculateEstimate(input({ supplyAreaPyeong: '9007199254740991' })).ok).toBe(false)
    const initial = calculateEstimate(input())
    expect(initial.ok).toBe(true)
    if (!initial.ok) return
    const first = initial.estimate.items[0]
    const invalidItems = [{ ...first, quantity: { automatic: Number.NaN, manual: null } }]
    expect(recalculateEstimate({ ...initial.estimate, items: invalidItems }).ok).toBe(false)
    const overflowingItems = [{ ...first, quantity: { automatic: 9007199254740991, manual: null } }]
    expect(recalculateEstimate({ ...initial.estimate, items: overflowingItems }).ok).toBe(false)
    expect(recalculateEstimate({ ...initial.estimate, items: [first, first] }).ok).toBe(false)
  })

  it('단가의 비정상값과 합계의 안전 범위 초과를 거부한다', () => {
    const initial = calculateEstimate(input())
    expect(initial.ok).toBe(true)
    if (!initial.ok) return
    const first = initial.estimate.items[0]
    for (const value of ['-1', 'NaN', 'Infinity', '1e6']) {
      const items = [{ ...first, unitPriceKrw: { automatic: null, manual: { input: value } } }]
      expect(recalculateEstimate({ ...initial.estimate, items }).ok).toBe(false)
    }
    const expensive: EstimateItem[] = ['a', 'b'].map((id) => ({
      id, origin: 'custom', category: 'other', name: '기타', unit: null,
      quantity: { automatic: 1, manual: null },
      unitPriceKrw: { automatic: Number.MAX_SAFE_INTEGER, manual: null },
      subtotalKrw: null,
    }))
    expect(recalculateEstimate({ ...initial.estimate, items: expensive }).ok).toBe(false)
  })
})
