export type WorkScope = 'all' | 'walls' | 'ceiling'
export type BuildingType = 'apartment' | 'villa_house' | 'studio_officetel'
export type WallpaperGrade = 'silk' | 'wide_paper' | 'narrow_paper'

/** 입력 중인 빈 값과 소수점도 보존한다. 유효성 검증은 계산 단계에서 수행한다. */
export interface EstimateInput {
  supplyAreaPyeong: string
  workScope: WorkScope
  balconyExtended: boolean
  buildingType: BuildingType
  wallpaperGrade: WallpaperGrade
  occupied: boolean
}

/** 참고 앱에서 확인한 최초 입력 상태다. */
export const initialEstimateInput: Readonly<EstimateInput> = {
  supplyAreaPyeong: '',
  workScope: 'all',
  balconyExtended: false,
  buildingType: 'apartment',
  wallpaperGrade: 'silk',
  occupied: false,
}

/** 수동 입력이 없는 상태와 수동으로 입력란을 비운 상태를 구분한다. */
export interface AdjustableNumber {
  automatic: number | null
  manual: { input: string } | null
}

export type PriceCategory = 'wallpaper' | 'labor' | 'material' | 'meal'

interface PriceItemBase {
  id: string
  name: string
  category: PriceCategory
  unit: string | null
}

/** reference 단가는 참고 앱 사례이며 웹사이트 운영 단가로 확정되지 않았다. */
export type PriceItem = PriceItemBase & (
  | { status: 'confirmed' | 'reference'; unitPriceKrw: number }
  | { status: 'unconfirmed'; unitPriceKrw: null }
)

export type EstimateItemCategory = 'wallpaper' | 'labor' | 'material' | 'meal' | 'other'

export interface EstimateLineItem {
  id: string
  category: EstimateItemCategory
  name: string
  unit: string | null
  quantity: AdjustableNumber
  unitPriceKrw: AdjustableNumber
  subtotalKrw: number | null
}

/** 기본 항목과 재산출 시 보존할 사용자 추가 항목을 구분한다. */
export type EstimateItem = EstimateLineItem & (
  | { origin: 'automatic'; priceId: string | null }
  | { origin: 'custom' }
)

/** 수동 수정 이후에도 최초 산출 근거는 별도로 유지한다. */
export interface EstimateBasis {
  workScope: WorkScope
  workAreaPyeong: number | null
  wallpaperRolls: number | null
  workers: number | null
}

export interface EstimateResult {
  submittedInput: EstimateInput
  basis: EstimateBasis
  items: EstimateItem[]
  totalKrw: number | null
}

/** 현재 입력과 마지막으로 산출한 결과를 분리해 저장·복원한다. */
export interface EstimateDraft {
  input: EstimateInput
  result: EstimateResult | null
}
