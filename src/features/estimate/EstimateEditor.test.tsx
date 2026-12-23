import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { initialEstimateInput } from '../../types/estimate'
import { calculateEstimate } from '../../utils/calculateEstimate'
import { EstimateEditor } from './EstimateEditor'

describe('상세 견적 입력 접근성', () => {
  it('수정 오류를 해당 입력과 오류 안내에 연결한다', () => {
    const outcome = calculateEstimate({ ...initialEstimateInput, supplyAreaPyeong: '32' })
    if (!outcome.ok) throw new Error(outcome.error)
    const html = renderToStaticMarkup(<EstimateEditor estimate={outcome.estimate} error="숫자를 확인해 주세요." errorField={{ itemId: 'silk', field: 'quantity' }} onEdit={vi.fn()} onAdd={() => null} onRename={vi.fn()} onRemove={vi.fn()} />)
    expect(html).toContain('id="cost-error-message"')
    expect(html).toMatch(/<input(?=[^>]*aria-label="실크 벽지 \(고급\) 수량")(?=[^>]*aria-invalid="true")(?=[^>]*aria-describedby="cost-error-message")[^>]*>/)
    expect(html).not.toMatch(/<input(?=[^>]*aria-label="실크 벽지 \(고급\) 단가")(?=[^>]*aria-invalid="true")[^>]*>/)
  })
})
