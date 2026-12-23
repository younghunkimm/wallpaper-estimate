import type { PriceItem } from '../types/estimate'

/** 확정 단가와 참고 앱의 예시 단가를 구분한다. 계산 정책은 포함하지 않는다. */
export const prices = [
  { id: 'silk', name: '실크 벽지 (고급)', category: 'wallpaper', unit: '롤', unitPriceKrw: 35000, status: 'reference' },
  { id: 'wide_paper', name: '광폭 합지', category: 'wallpaper', unit: '롤', unitPriceKrw: 29000, status: 'reference' },
  { id: 'narrow_paper', name: '소폭 합지', category: 'wallpaper', unit: '롤', unitPriceKrw: 5000, status: 'reference' },
  { id: 'wallpaper_labor', name: '도배 인건비', category: 'labor', unit: '품', unitPriceKrw: 280000, status: 'confirmed' },
  { id: 'putty_labor', name: '퍼티(핸디) 작업 별도 인건비', category: 'labor', unit: '품', unitPriceKrw: 280000, status: 'confirmed' },
  { id: 'flour_paste', name: '친환경 밀가루 풀 (14kg 대용량)', category: 'material', unit: null, unitPriceKrw: 16000, status: 'reference' },
  { id: 'wallpaper_adhesive', name: '쌍곰 지물본드', category: 'material', unit: null, unitPriceKrw: 2500, status: 'reference' },
  { id: 'silicone', name: '실리콘', category: 'material', unit: null, unitPriceKrw: 2500, status: 'reference' },
  { id: 'nonwoven', name: '부직포 (110cm 1롤)', category: 'material', unit: '롤', unitPriceKrw: 28900, status: 'reference' },
  { id: 'nefari', name: '네발이', category: 'material', unit: null, unitPriceKrw: 4700, status: 'reference' },
  { id: 'triple_paper', name: '삼중지', category: 'material', unit: null, unitPriceKrw: 15000, status: 'reference' },
  { id: 'unyong_paper', name: '운용지 (32cm 1롤)', category: 'material', unit: '롤', unitPriceKrw: 28900, status: 'reference' },
  { id: 'putty_material', name: '테라코 퍼티 (25kg)', category: 'material', unit: null, unitPriceKrw: 28900, status: 'reference' },
  { id: 'chemicals', name: '약품 (바인더/아크졸)', category: 'material', unit: null, unitPriceKrw: 8000, status: 'reference' },
  { id: 'meal_unoccupied', name: '식대 및 경비 (짐 없음)', category: 'meal', unit: null, unitPriceKrw: 20000, status: 'reference' },
  { id: 'meal_occupied', name: '식대 및 경비 (짐 있음)', category: 'meal', unit: null, unitPriceKrw: 25000, status: 'reference' },
] as const satisfies readonly PriceItem[]
