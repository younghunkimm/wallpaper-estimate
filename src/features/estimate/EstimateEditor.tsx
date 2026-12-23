import { ReceiptText } from 'lucide-react'
import { Card } from '../../components/Card'
import { prices } from '../../data/prices'
import type { AdjustableNumber, EstimateItem, EstimateResult } from '../../types/estimate'
import type { EditableField } from './editEstimate'

type EstimateEditorProps = {
  estimate: EstimateResult
  error: string
  onEdit: (itemId: string, field: EditableField, input: string) => void
}

function inputValue(value: AdjustableNumber) {
  return value.manual?.input ?? (value.automatic === null ? '' : String(value.automatic))
}

function CostItem({ item, onEdit }: { item: EstimateItem; onEdit: EstimateEditorProps['onEdit'] }) {
  const isReferencePrice = item.origin === 'automatic' && prices.some((price) => price.id === item.priceId && price.status === 'reference')
  const amount = item.subtotalKrw?.toLocaleString('ko-KR', { maximumFractionDigits: 20 }) ?? '—'

  return (
    <div className="cost-item" data-item-id={item.id}>
      <div className="cost-item__heading">
        <h4>{item.name}</h4>
        {isReferencePrice && item.unitPriceKrw.manual === null && <span className="cost-item__reference">참고 단가</span>}
      </div>
      {item.id === 'putty_labor' && <p className="cost-item__note">필요 시 수량을 직접 입력해 주세요.</p>}
      <div className="cost-item__calculation">
        <label className="cost-input"><span>수량{item.unit ? ` (${item.unit})` : ''}</span><input aria-label={`${item.name} 수량`} type="text" inputMode="decimal" value={inputValue(item.quantity)} onChange={(event) => onEdit(item.id, 'quantity', event.target.value)} /></label>
        <span className="cost-operator" aria-hidden="true">×</span>
        <label className="cost-input"><span>단가 (원)</span><input aria-label={`${item.name} 단가`} type="text" inputMode="decimal" value={inputValue(item.unitPriceKrw)} onChange={(event) => onEdit(item.id, 'unitPriceKrw', event.target.value)} /></label>
        <span className="cost-equals" aria-hidden="true">=</span>
        <div className="cost-subtotal"><span>항목 금액</span><strong aria-label={`${item.name} 금액`}>{amount}원</strong></div>
      </div>
      {(item.quantity.manual !== null || item.unitPriceKrw.manual !== null) && <p className="cost-item__edited">직접 수정됨</p>}
    </div>
  )
}

export function EstimateEditor({ estimate, error, onEdit }: EstimateEditorProps) {
  const wallpaper = estimate.items.filter((item) => item.origin === 'automatic' && item.category === 'wallpaper')
  const wallpaperLabor = estimate.items.filter((item) => item.id === 'wallpaper_labor')
  const puttyLabor = estimate.items.filter((item) => item.id === 'putty_labor')
  const materials = estimate.items.filter((item) => item.origin === 'automatic' && item.category === 'material')
  const meals = estimate.items.filter((item) => item.origin === 'automatic' && item.category === 'meal')
  const groups = [
    { name: '벽지', items: wallpaper },
    { name: '도배 인건비', items: wallpaperLabor },
    { name: '퍼티(핸디) 작업 별도 인건비', items: puttyLabor },
    { name: '부자재 상세 항목', items: materials },
    { name: '식대 및 경비', items: meals },
  ]

  return (
    <section className="cost-section" aria-labelledby="cost-title">
      <Card className="cost-card">
        <div className="basis-heading"><span className="heading-icon"><ReceiptText size={20} aria-hidden="true" /></span><div><p className="section-kicker">상세 비용</p><h2 id="cost-title">상세 견적 수정</h2></div></div>
        <p className="cost-intro">수량과 단가를 바꾸면 항목 금액이 바로 반영됩니다.</p>
        <p className="cost-notice">참고 단가와 자동 수량은 검토 중인 값입니다. 실제 시공에 맞게 확인해 주세요.</p>
        {error && <p className="cost-error" role="alert">{error}</p>}
        {groups.map((group, index) => (
          <div className="cost-group" key={group.name}>
            <h3><span>{String(index + 1).padStart(2, '0')}</span>{group.name}</h3>
            {group.items.map((item) => <CostItem key={item.id} item={item} onEdit={onEdit} />)}
          </div>
        ))}
      </Card>
    </section>
  )
}
