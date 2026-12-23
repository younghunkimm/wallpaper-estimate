import { describe, expect, it } from 'vitest'
import { initialEstimateInput } from '../../types/estimate'
import type { EstimateDraft } from '../../types/estimate'
import { calculateEstimate } from '../../utils/calculateEstimate'
import type { CalculationOutcome } from '../../utils/calculateEstimate'
import { addCustomItem, editEstimateItem, renameCustomItem } from './editEstimate'
import { DRAFT_STORAGE_KEY, emptyDraft, readStoredDraft, removeStoredDraft, writeStoredDraft } from './draftStorage'

function storageFixture() {
  const values = new Map<string, string>()
  return { values, storage: () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
  }) }
}

function estimateOf(outcome: CalculationOutcome) {
  if (!outcome.ok) throw new Error(outcome.error)
  return outcome.estimate
}

describe('견적 저장 형식', () => {
  it('산출하지 않은 입력을 저장하고 복원한다', () => {
    const { storage } = storageFixture()
    const draft: EstimateDraft = { input: { ...initialEstimateInput, supplyAreaPyeong: '32.4', occupied: true }, result: null }
    expect(writeStoredDraft(draft, storage)).toBe(true)
    expect(readStoredDraft(storage)).toEqual({ draft, issue: 'none' })
  })

  it('현재 입력과 마지막 결과, 수동값과 추가 행을 별도로 복원한다', () => {
    const { storage } = storageFixture()
    let result = estimateOf(calculateEstimate({ ...initialEstimateInput, supplyAreaPyeong: '32' }))
    result = estimateOf(editEstimateItem(result, 'silk', 'quantity', '17'))
    result = estimateOf(addCustomItem(result, 'other'))
    result = estimateOf(renameCustomItem(result, 'custom-1', '추가 경비'))
    result = estimateOf(editEstimateItem(result, 'custom-1', 'quantity', '2'))
    result = estimateOf(editEstimateItem(result, 'custom-1', 'unitPriceKrw', '5000'))
    const draft: EstimateDraft = { input: { ...initialEstimateInput, supplyAreaPyeong: '10' }, result }
    expect(writeStoredDraft(draft, storage)).toBe(true)
    expect(readStoredDraft(storage)).toEqual({ draft, issue: 'none' })
    expect(readStoredDraft(storage).draft.result?.basis.wallpaperRolls).toBe(16)
  })

  it('손상되거나 합계가 변조된 데이터는 복원하지 않고 원본을 유지한다', () => {
    const { values, storage } = storageFixture()
    const badValues = [
      '{',
      JSON.stringify({ version: 1, draft: { input: { ...initialEstimateInput, workScope: ['all'] }, result: null } }),
      JSON.stringify({ version: 1, draft: { input: initialEstimateInput, result: { ...estimateOf(calculateEstimate({ ...initialEstimateInput, supplyAreaPyeong: '32' })), totalKrw: 1 } } }),
    ]
    for (const raw of badValues) {
      values.set(DRAFT_STORAGE_KEY, raw)
      expect(readStoredDraft(storage)).toEqual({ draft: emptyDraft(), issue: 'invalid' })
      expect(values.get(DRAFT_STORAGE_KEY)).toBe(raw)
    }
  })

  it('지원하지 않는 버전을 덮어쓰지 않고 별도로 구분한다', () => {
    const { values, storage } = storageFixture()
    const raw = JSON.stringify({ version: 2, draft: emptyDraft() })
    values.set(DRAFT_STORAGE_KEY, raw)
    expect(readStoredDraft(storage)).toEqual({ draft: emptyDraft(), issue: 'version' })
    expect(values.get(DRAFT_STORAGE_KEY)).toBe(raw)
  })

  it('저장 공간 접근 실패를 반환하고 초기화는 앱의 키만 지운다', () => {
    const failingStorage = () => { throw new Error('denied') }
    expect(readStoredDraft(failingStorage).issue).toBe('unavailable')
    expect(writeStoredDraft(emptyDraft(), failingStorage)).toBe(false)
    expect(removeStoredDraft(failingStorage)).toBe(false)
    const { values, storage } = storageFixture()
    values.set('other-app', 'keep')
    writeStoredDraft(emptyDraft(), storage)
    expect(removeStoredDraft(storage)).toBe(true)
    expect(values.get(DRAFT_STORAGE_KEY)).toBeUndefined()
    expect(values.get('other-app')).toBe('keep')
  })
})
