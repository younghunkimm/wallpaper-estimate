import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { initialEstimateInput } from '../../types/estimate'
import { calculateEstimate } from '../../utils/calculateEstimate'
import type { CalculationOutcome } from '../../utils/calculateEstimate'
import { addCustomItem, editEstimateItem, removeCustomItem, renameCustomItem } from './editEstimate'
import { EstimateSummary } from './EstimateSummary'
import { formatEstimateNumber, formatEstimateWon } from './formatEstimate'
import { getStatementGroups } from './statement'

function estimateOf(outcome: CalculationOutcome) {
  if (!outcome.ok) throw new Error(outcome.error)
  return outcome.estimate
}

function initialEstimate() {
  return estimateOf(calculateEstimate({ ...initialEstimateInput, supplyAreaPyeong: '32' }))
}

describe('예상 견적과 명세서', () => {
  it('32평 사례의 소계와 280,000원 인건비가 반영된 합계를 표시한다', () => {
    const estimate = initialEstimate()
    const html = renderToStaticMarkup(<EstimateSummary estimate={estimate} />)
    expect(estimate.totalKrw).toBe(2389300)
    expect(html.match(/2,389,300원/g)).toHaveLength(2)
    expect(html).toContain('총 합계')
    expect(html).toContain('식대 및 경비 (짐 없음)')
    expect(html).toContain('<h3>식대 및 경비</h3>')
    expect(html).toContain('560,000원')
    expect(html).toContain('1,400,000원')
    expect(html).toContain('16 롤 × 35,000원')
  })

  it('0원 기본 벽지·인건비·식대는 보이고 0원 부자재와 추가 항목은 숨긴다', () => {
    let estimate = initialEstimate()
    for (const id of ['silk', 'wallpaper_labor', 'putty_labor', 'meal_unoccupied']) {
      estimate = estimateOf(editEstimateItem(estimate, id, 'quantity', ''))
    }
    estimate = estimateOf(addCustomItem(estimate, 'wallpaper'))
    const ids = getStatementGroups(estimate.items).flatMap((group) => group.items.map((item) => item.id))
    expect(ids).toEqual(expect.arrayContaining(['silk', 'wallpaper_labor', 'putty_labor', 'meal_unoccupied']))
    expect(ids).not.toEqual(expect.arrayContaining(['triple_paper', 'chemicals', 'custom-1']))
    const html = renderToStaticMarkup(<EstimateSummary estimate={estimate} />)
    expect(html).toContain('0 롤 × 35,000원')
    expect(html).toContain('data-statement-id="putty_labor"')
  })

  it('수정 및 추가·삭제한 항목이 합계와 명세에 즉시 반영된다', () => {
    let estimate = initialEstimate()
    estimate = estimateOf(editEstimateItem(estimate, 'silk', 'quantity', '17'))
    estimate = estimateOf(editEstimateItem(estimate, 'chemicals', 'quantity', '2'))
    estimate = estimateOf(addCustomItem(estimate, 'other'))
    estimate = estimateOf(renameCustomItem(estimate, 'custom-1', '추가 비용'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-1', 'quantity', '2'))
    estimate = estimateOf(editEstimateItem(estimate, 'custom-1', 'unitPriceKrw', '5000'))
    let html = renderToStaticMarkup(<EstimateSummary estimate={estimate} />)
    expect(html).toContain('2,450,300원')
    expect(html).toContain('595,000원')
    expect(html).toContain('data-statement-id="chemicals"')
    expect(html).toContain('추가 비용')
    estimate = estimateOf(removeCustomItem(estimate, 'custom-1'))
    html = renderToStaticMarkup(<EstimateSummary estimate={estimate} />)
    expect(html).toContain('2,440,300원')
    expect(html).not.toContain('추가 비용')
  })

  it('원화 자릿수와 아주 작은 소수값을 별도 반올림 없이 표시한다', () => {
    expect(formatEstimateWon(1234567)).toBe('1,234,567원')
    expect(formatEstimateWon(null)).toBe('—')
    expect(formatEstimateNumber(1e-22)).toBe('0.0000000000000000000001')
    expect(formatEstimateNumber(0.1 * 0.2)).toBe('0.020000000000000004')
  })
})
