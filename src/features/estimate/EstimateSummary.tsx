import { ClipboardList } from 'lucide-react'
import { Card } from '../../components/Card'
import type { AdjustableNumber, EstimateItem, EstimateResult } from '../../types/estimate'
import { formatEstimateNumber, formatEstimateWon } from './formatEstimate'
import { getStatementGroups } from './statement'

function formatQuantity(value: AdjustableNumber): string {
  if (value.manual !== null) return formatEstimateNumber(value.manual.input === '' ? 0 : Number(value.manual.input))
  return value.automatic === null ? '—' : formatEstimateNumber(value.automatic)
}

function fallbackName(item: EstimateItem) {
  if (item.category === 'wallpaper') return '추가 벽지'
  if (item.category === 'material') return '추가 부자재'
  return '기타 항목'
}

export function EstimateSummary({ estimate }: { estimate: EstimateResult }) {
  const groups = getStatementGroups(estimate.items)

  return (
    <>
      <section className="estimate-total" aria-labelledby="total-title">
        <p className="estimate-total__eyebrow">마지막으로 산출한 조건 기준</p>
        <h2 id="total-title">최종 예상 견적</h2>
        <p className="estimate-total__amount" aria-live="polite">{formatEstimateWon(estimate.totalKrw)}</p>
        <p className="estimate-total__notice">검토 중인 산출 기준과 참고 단가가 포함된 예상 금액입니다.</p>
      </section>
      <section className="statement-section" aria-labelledby="statement-title">
        <Card className="statement-card">
          <div className="basis-heading"><span className="heading-icon"><ClipboardList size={20} aria-hidden="true" /></span><div><p className="section-kicker">견적 내역</p><h2 id="statement-title">견적 상세 명세서</h2></div></div>
          <p className="statement-intro">각 항목 금액을 원 단위로 반올림한 뒤 합산합니다.</p>
          {groups.map((group) => (
            <div className="statement-group" key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.items.map((item) => (
                  <li className="statement-item" data-statement-id={item.id} key={item.id}>
                    <div className="statement-item__top"><span>{item.name || fallbackName(item)}</span><strong>{formatEstimateWon(item.subtotalKrw)}</strong></div>
                    <p>{formatQuantity(item.quantity)}{item.unit ? ` ${item.unit}` : ''} × {formatQuantity(item.unitPriceKrw)}원</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="statement-total"><span>총 합계</span><strong>{formatEstimateWon(estimate.totalKrw)}</strong></div>
        </Card>
      </section>
    </>
  )
}
