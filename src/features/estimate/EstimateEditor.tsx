import { Plus, ReceiptText, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { prices } from '../../data/prices'
import type { AdjustableNumber, EstimateItem, EstimateResult } from '../../types/estimate'
import type { CustomCategory, EditableField } from './editEstimate'
import { formatEstimateWon } from './formatEstimate'

type EstimateEditorProps = {
  estimate: EstimateResult
  error: string
  errorField: { itemId: string; field: EditableField } | null
  onEdit: (itemId: string, field: EditableField, input: string) => void
  onAdd: (category: CustomCategory) => string | null
  onRename: (itemId: string, name: string) => void
  onRemove: (itemId: string) => void
}

function inputValue(value: AdjustableNumber) {
  return value.manual?.input ?? (value.automatic === null ? '' : String(value.automatic))
}

function CostItem({ item, onEdit, onRename, onRemove, errorField, focusName }: { item: EstimateItem; onEdit: EstimateEditorProps['onEdit']; onRename: EstimateEditorProps['onRename']; onRemove: EstimateEditorProps['onRemove']; errorField: EstimateEditorProps['errorField']; focusName: (id: string, node: HTMLInputElement | null) => void }) {
  const isReferencePrice = item.origin === 'automatic' && prices.some((price) => price.id === item.priceId && price.status === 'reference')
  const amount = formatEstimateWon(item.subtotalKrw)
  const fallbackName = item.category === 'wallpaper' ? '추가 벽지' : item.category === 'material' ? '추가 부자재' : '기타 항목'
  const accessibleName = item.name || fallbackName

  return (
    <div className="cost-item" data-item-id={item.id}>
      <div className="cost-item__heading">
        {item.origin === 'custom' ? (
          <>
            <label className="custom-name"><span className="visually-hidden">{fallbackName} 이름</span><input ref={(node) => focusName(item.id, node)} aria-label={`${fallbackName} 이름`} value={item.name} onChange={(event) => onRename(item.id, event.target.value)} /></label>
            <Button variant="secondary" className="remove-item" aria-label={`${accessibleName} 삭제`} onClick={(event) => { event.currentTarget.closest('.cost-group')?.querySelector<HTMLButtonElement>('.add-item')?.focus(); onRemove(item.id) }}><Trash2 size={15} aria-hidden="true" /> 삭제</Button>
          </>
        ) : <h4>{item.name}</h4>}
        {isReferencePrice && item.unitPriceKrw.manual === null && <span className="cost-item__reference">참고 단가</span>}
      </div>
      {item.id === 'putty_labor' && <p className="cost-item__note">필요 시 수량을 직접 입력해 주세요.</p>}
      <div className="cost-item__calculation">
        <label className="cost-input"><span>수량{item.unit ? ` (${item.unit})` : ''}</span><input aria-label={`${accessibleName} 수량`} aria-invalid={errorField?.itemId === item.id && errorField.field === 'quantity' || undefined} aria-describedby={errorField?.itemId === item.id && errorField.field === 'quantity' ? 'cost-error-message' : undefined} type="text" inputMode="decimal" placeholder={item.origin === 'custom' ? (item.category === 'wallpaper' ? '롤 수' : '수량') : undefined} value={inputValue(item.quantity)} onChange={(event) => onEdit(item.id, 'quantity', event.target.value)} /></label>
        <span className="cost-operator" aria-hidden="true">×</span>
        <label className="cost-input"><span>단가 (원)</span><input aria-label={`${accessibleName} 단가`} aria-invalid={errorField?.itemId === item.id && errorField.field === 'unitPriceKrw' || undefined} aria-describedby={errorField?.itemId === item.id && errorField.field === 'unitPriceKrw' ? 'cost-error-message' : undefined} type="text" inputMode="decimal" placeholder={item.origin === 'custom' ? '단가' : undefined} value={inputValue(item.unitPriceKrw)} onChange={(event) => onEdit(item.id, 'unitPriceKrw', event.target.value)} /></label>
        <span className="cost-equals" aria-hidden="true">=</span>
        <div className="cost-subtotal"><span>항목 금액</span><strong aria-label={`${accessibleName} 금액`}>{amount}</strong></div>
      </div>
      {item.origin === 'automatic' && (item.quantity.manual !== null || item.unitPriceKrw.manual !== null) && <p className="cost-item__edited">직접 수정됨</p>}
    </div>
  )
}

export function EstimateEditor({ estimate, error, errorField, onEdit, onAdd, onRename, onRemove }: EstimateEditorProps) {
  const pendingFocus = useRef<string | null>(null)
  function focusName(id: string, node: HTMLInputElement | null) {
    if (node && pendingFocus.current === id) {
      pendingFocus.current = null
      node.focus()
    }
  }
  const wallpaper = estimate.items.filter((item) => item.category === 'wallpaper')
  const wallpaperLabor = estimate.items.filter((item) => item.id === 'wallpaper_labor')
  const puttyLabor = estimate.items.filter((item) => item.id === 'putty_labor')
  const materials = estimate.items.filter((item) => item.category === 'material')
  const meals = estimate.items.filter((item) => item.origin === 'automatic' && item.category === 'meal')
  const other = estimate.items.filter((item) => item.origin === 'custom' && item.category === 'other')
  const groups = [
    { name: '벽지', items: wallpaper, add: { category: 'wallpaper' as const, label: '도배지 추가 (포인트/천장 등)' } },
    { name: '도배 인건비', items: wallpaperLabor },
    { name: '퍼티(핸디) 작업 별도 인건비', items: puttyLabor },
    { name: '부자재 상세 항목', items: materials, add: { category: 'material' as const, label: '부자재 품목 직접 추가' } },
    { name: '식대 및 경비', items: meals },
    { name: '기타 견적 항목', items: other, add: { category: 'other' as const, label: '기타 견적 항목 추가' } },
  ]

  return (
    <section className="cost-section" aria-labelledby="cost-title">
      <Card className="cost-card">
        <div className="basis-heading"><span className="heading-icon"><ReceiptText size={20} aria-hidden="true" /></span><div><p className="section-kicker">상세 비용</p><h2 id="cost-title">상세 견적 수정</h2></div></div>
        <p className="cost-intro">수량과 단가를 바꾸면 항목 금액이 바로 반영됩니다.</p>
        <p className="cost-notice">참고 단가와 자동 수량은 검토 중인 값입니다. 실제 시공에 맞게 확인해 주세요.</p>
        {error && <p id="cost-error-message" className="cost-error" role="alert">{error}</p>}
        {groups.map((group, index) => (
          <div className="cost-group" key={group.name}>
            <h3>{index < 5 && <span>{String(index + 1).padStart(2, '0')}</span>}{group.name}</h3>
            {group.items.map((item) => <CostItem key={item.id} item={item} onEdit={onEdit} onRename={onRename} onRemove={onRemove} errorField={errorField} focusName={focusName} />)}
            {group.add && <Button variant="secondary" className="add-item" onClick={() => { pendingFocus.current = onAdd(group.add!.category) }}><Plus size={16} aria-hidden="true" /> {group.add.label}</Button>}
          </div>
        ))}
      </Card>
    </section>
  )
}
