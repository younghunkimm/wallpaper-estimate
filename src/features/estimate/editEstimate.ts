import type { EstimateItem, EstimateResult } from '../../types/estimate'
import { recalculateEstimate } from '../../utils/calculateEstimate'

export type EditableField = 'quantity' | 'unitPriceKrw'
export type CustomCategory = 'wallpaper' | 'material' | 'other'

const customDefaults: Record<CustomCategory, { name: string; unit: string | null }> = {
  wallpaper: { name: '추가 벽지 (포인트)', unit: '롤' },
  material: { name: '추가 부자재', unit: null },
  other: { name: '기타 항목', unit: null },
}

/** 기존 항목과 충돌하지 않는 ID를 부여하고 빈 입력을 0원으로 계산한다. */
export function addCustomItem(estimate: EstimateResult, category: CustomCategory) {
  const usedIds = new Set(estimate.items.map((item) => item.id))
  let sequence = 1
  while (usedIds.has(`custom-${sequence}`)) sequence += 1
  const item: EstimateItem = {
    id: `custom-${sequence}`,
    origin: 'custom',
    category,
    ...customDefaults[category],
    quantity: { automatic: null, manual: { input: '' } },
    unitPriceKrw: { automatic: null, manual: { input: '' } },
    subtotalKrw: null,
  }
  return recalculateEstimate({ ...estimate, items: [...estimate.items, item] })
}

/** 직접 추가한 행만 이름을 변경하거나 삭제할 수 있다. */
export function renameCustomItem(estimate: EstimateResult, itemId: string, name: string) {
  if (!estimate.items.some((item) => item.id === itemId && item.origin === 'custom')) {
    return { ok: false as const, error: '추가 항목을 찾을 수 없습니다.' }
  }
  return recalculateEstimate({
    ...estimate,
    items: estimate.items.map((item) => item.id === itemId ? { ...item, name } : item),
  })
}

export function removeCustomItem(estimate: EstimateResult, itemId: string) {
  if (!estimate.items.some((item) => item.id === itemId && item.origin === 'custom')) {
    return { ok: false as const, error: '추가 항목을 찾을 수 없습니다.' }
  }
  return recalculateEstimate({ ...estimate, items: estimate.items.filter((item) => item.id !== itemId) })
}

/** 사용자 입력은 자동값과 분리하고, 유효한 수정만 견적에 반영한다. */
export function editEstimateItem(estimate: EstimateResult, itemId: string, field: EditableField, rawInput: string) {
  if (!/^\d*(?:\.\d*)?$/.test(rawInput)) {
    return { ok: false as const, error: '숫자와 소수점만 입력해 주세요.' }
  }
  const input = rawInput === '.' ? '0.' : rawInput
  if (!estimate.items.some((item) => item.id === itemId)) {
    return { ok: false as const, error: '견적 항목을 찾을 수 없습니다.' }
  }
  const items = estimate.items.map((item) => item.id === itemId
    ? { ...item, [field]: { ...item[field], manual: { input } } }
    : item)
  return recalculateEstimate({ ...estimate, items })
}
