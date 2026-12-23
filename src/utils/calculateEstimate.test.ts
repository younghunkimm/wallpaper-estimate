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
