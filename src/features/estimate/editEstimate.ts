import type { EstimateResult } from '../../types/estimate'
import { recalculateEstimate } from '../../utils/calculateEstimate'

export type EditableField = 'quantity' | 'unitPriceKrw'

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
