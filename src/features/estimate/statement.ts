import type { EstimateItem } from '../../types/estimate'

type StatementGroup = { title: string; items: EstimateItem[] }

export function getStatementGroups(items: EstimateItem[]): StatementGroup[] {
  const visible = items.filter((item) =>
    (item.origin === 'automatic' && item.category !== 'material') ||
    (item.subtotalKrw !== null && item.subtotalKrw !== 0),
  )
  return [
    { title: '벽지', items: visible.filter((item) => item.category === 'wallpaper') },
    { title: '인건비', items: visible.filter((item) => item.category === 'labor') },
    { title: '부자재', items: visible.filter((item) => item.category === 'material') },
    { title: '식대 및 경비', items: visible.filter((item) => item.category === 'meal') },
    { title: '기타 견적 항목', items: visible.filter((item) => item.category === 'other') },
  ].filter((group) => group.items.length > 0)
}
