import { prices } from '../data/prices'
import type {
  AdjustableNumber,
  BuildingType,
  EstimateInput,
  EstimateItem,
  EstimateResult,
  PriceItem,
  WallpaperGrade,
  WorkScope,
} from '../types/estimate'

/** 사례에 맞춰 추정한 정책이며, 실제 운영 기준으로 승인된 공식이 아니다. */
const PROVISIONAL_POLICY = {
  workScopeShare: { all: 1, walls: 0.75, ceiling: 0.25 },
  buildingCapacity: { apartment: 1, villa_house: 0.9, studio_officetel: 0.85 },
  wallpaperAreaPerRoll: { silk: 5, wide_paper: 5, narrow_paper: 2 },
  laborAreaPerPerson: { silk: 16, wide_paper: 30, narrow_paper: 35 },
  occupiedCapacity: 0.7,
  villaWallpaperFactor: 1.05,
  minimumWorkers: 1,
} as const satisfies {
  workScopeShare: Record<WorkScope, number>
  buildingCapacity: Record<BuildingType, number>
  wallpaperAreaPerRoll: Record<WallpaperGrade, number>
  laborAreaPerPerson: Record<WallpaperGrade, number>
  occupiedCapacity: number
  villaWallpaperFactor: number
  minimumWorkers: number
}

export type CalculationOutcome =
  | {
      ok: true
      estimate: EstimateResult
      policyStatus: 'provisional'
      referencePriceIds: string[]
    }
  | { ok: false; error: string }

type ValueOutcome = { ok: true; value: number } | { ok: false; error: string }

function parseNumber(input: string, allowEmpty: boolean): ValueOutcome {
  const text = input.trim()
  if (allowEmpty && text === '') return { ok: true, value: 0 }
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) {
    return { ok: false, error: '숫자를 확인해 주세요.' }
  }
  const value = Number(text)
  if (!Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER) {
    return { ok: false, error: '입력할 수 있는 숫자 범위를 확인해 주세요.' }
  }
  return { ok: true, value }
}

function readAdjustable(field: AdjustableNumber): ValueOutcome {
  if (field.manual !== null) return parseNumber(field.manual.input, true)
  const value = field.automatic
  if (value === null || !Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER) {
    return { ok: false, error: '계산할 수 없는 수량 또는 단가입니다.' }
  }
  return { ok: true, value }
}

function priceById(id: string): PriceItem | undefined {
  return prices.find((price) => price.id === id)
}

function automaticItem(price: PriceItem, quantity: number): EstimateItem {
  return {
    id: price.id,
    category: price.category,
    name: price.name,
    unit: price.unit,
    origin: 'automatic',
    priceId: price.id,
    quantity: { automatic: quantity, manual: null },
    unitPriceKrw: { automatic: price.unitPriceKrw, manual: null },
    subtotalKrw: null,
  }
}

/** 입력된 십진수를 정확하게 곱하고 항목별로 0.5원부터 올림한다. */
function roundedProduct(quantity: AdjustableNumber, price: AdjustableNumber): number {
  function decimal(field: AdjustableNumber): { digits: bigint; scale: number } {
    const text = field.manual?.input.trim() || (field.manual ? '0' : String(field.automatic))
    const [coefficient, exponent = '0'] = text.toLowerCase().split('e')
    const [whole, fraction = ''] = coefficient.split('.')
    let digits = BigInt((whole + fraction) || '0')
    let scale = fraction.length - Number(exponent)
    if (scale < 0) { digits *= 10n ** BigInt(-scale); scale = 0 }
    return { digits, scale }
  }
  const left = decimal(quantity)
  const right = decimal(price)
  const digits = (left.digits * right.digits).toString()
  const scale = left.scale + right.scale
  const split = digits.length - scale
  let rounded = split > 0 ? BigInt(digits.slice(0, split)) : 0n
  if (scale > 0 && split >= 0 && digits[split] >= '5') rounded += 1n
  return rounded > BigInt(Number.MAX_SAFE_INTEGER) ? Infinity : Number(rounded)
}

function calculateItems(estimate: EstimateResult, legacy: boolean): CalculationOutcome {
  let total = 0
  const items: EstimateItem[] = []
  const referencePriceIds = new Set<string>()
  const itemIds = new Set<string>()
  const automaticPriceIds = new Set<string>()

  for (const item of estimate.items) {
    if (!item.id || itemIds.has(item.id)) {
      return { ok: false, error: '견적 항목이 중복되었습니다.' }
    }
    itemIds.add(item.id)
    if (item.origin === 'automatic' && item.priceId !== null) {
      if (automaticPriceIds.has(item.priceId)) {
        return { ok: false, error: '기본 견적 항목이 중복되었습니다.' }
      }
      automaticPriceIds.add(item.priceId)
    }
    const quantity = readAdjustable(item.quantity)
    const unitPrice = readAdjustable(item.unitPriceKrw)
    if (!quantity.ok) return quantity
    if (!unitPrice.ok) return unitPrice

    const subtotal = legacy ? quantity.value * unitPrice.value : roundedProduct(item.quantity, item.unitPriceKrw)
    if (!Number.isFinite(subtotal) || subtotal > Number.MAX_SAFE_INTEGER) {
      return { ok: false, error: '항목 금액이 계산 가능한 범위를 벗어났습니다.' }
    }
    total += subtotal
    if (!Number.isFinite(total) || total > Number.MAX_SAFE_INTEGER) {
      return { ok: false, error: '합계가 계산 가능한 범위를 벗어났습니다.' }
    }

    if (item.origin === 'automatic' && item.priceId !== null) {
      const price = priceById(item.priceId)
      if (price?.status === 'reference' && item.unitPriceKrw.manual === null) {
        referencePriceIds.add(price.id)
      }
    }
    items.push({ ...item, subtotalKrw: subtotal })
  }

  return {
    ok: true,
    estimate: { ...estimate, items, totalKrw: total },
    policyStatus: 'provisional',
    referencePriceIds: [...referencePriceIds],
  }
}

/** 현재 수동 수량과 단가로 항목별 원 단위 반올림 후 합산한다. */
export function recalculateEstimate(estimate: EstimateResult): CalculationOutcome {
  return calculateItems(estimate, false)
}

/** 버전 1 저장 견적의 무결성 검증에만 기존 계산 방식을 사용한다. */
export function recalculateLegacyEstimate(estimate: EstimateResult): CalculationOutcome {
  return calculateItems(estimate, true)
}

/** 입력 상태로 기본 견적을 다시 산출하며 기존 사용자 추가 행은 보존한다. */
export function calculateEstimate(
  input: EstimateInput,
  previousItems: readonly EstimateItem[] = [],
): CalculationOutcome {
  const area = parseNumber(input.supplyAreaPyeong, false)
  if (!area.ok || area.value === 0) {
    return { ok: false, error: '공급 면적은 0보다 큰 숫자여야 합니다.' }
  }
  if (
    !Object.hasOwn(PROVISIONAL_POLICY.workScopeShare, input.workScope) ||
    !Object.hasOwn(PROVISIONAL_POLICY.buildingCapacity, input.buildingType) ||
    !Object.hasOwn(PROVISIONAL_POLICY.wallpaperAreaPerRoll, input.wallpaperGrade) ||
    typeof input.balconyExtended !== 'boolean' ||
    typeof input.occupied !== 'boolean'
  ) {
    return { ok: false, error: '시공 정보를 확인해 주세요.' }
  }

  const workArea = area.value * (input.balconyExtended ? 3 : 2.5) *
    PROVISIONAL_POLICY.workScopeShare[input.workScope]
  const wallpaperFactor = input.buildingType === 'villa_house'
    ? PROVISIONAL_POLICY.villaWallpaperFactor
    : 1
  const rolls = Math.ceil(workArea * wallpaperFactor /
    PROVISIONAL_POLICY.wallpaperAreaPerRoll[input.wallpaperGrade])
  const halfPersonCapacity = PROVISIONAL_POLICY.laborAreaPerPerson[input.wallpaperGrade] / 2 *
    PROVISIONAL_POLICY.buildingCapacity[input.buildingType] *
    (input.occupied ? PROVISIONAL_POLICY.occupiedCapacity : 1)
  const workers = Math.max(PROVISIONAL_POLICY.minimumWorkers, Math.ceil(workArea / halfPersonCapacity) / 2)

  if (workArea <= 0 || ![workArea, rolls, halfPersonCapacity, workers].every(Number.isFinite) ||
    [workArea, rolls, workers].some((value) => value > Number.MAX_SAFE_INTEGER)) {
    return { ok: false, error: '산출 면적 또는 수량이 계산 가능한 범위를 벗어났습니다.' }
  }

  const isSilk = input.wallpaperGrade === 'silk'
  // 부자재 수량도 참고 사례에 맞춘 임시값이다.
  const quantities: ReadonlyArray<readonly [string, number]> = [
    [input.wallpaperGrade, rolls],
    ['wallpaper_labor', workers],
    ['putty_labor', 0],
    ['flour_paste', Math.ceil(workArea / (isSilk ? 25 : 37.5))],
    ['wallpaper_adhesive', Math.ceil(workArea / 25)],
    ['silicone', Math.ceil(workArea / 20)],
    ['nonwoven', isSilk ? Math.ceil(workArea / 37.5) : 0],
    ['nefari', Math.ceil(workArea / 37.5)],
    ['triple_paper', 0],
    ['unyong_paper', isSilk ? Math.ceil(workArea / 25) : 0],
    ['putty_material', isSilk ? 1 : 0],
    ['chemicals', 0],
    [input.occupied ? 'meal_occupied' : 'meal_unoccupied', workers],
  ]

  const items: EstimateItem[] = []
  for (const [id, quantity] of quantities) {
    const price = priceById(id)
    if (!price || price.unitPriceKrw === null) {
      return { ok: false, error: '필요한 단가가 설정되지 않았습니다.' }
    }
    items.push(automaticItem(price, quantity))
  }
  for (const item of previousItems) {
    if (item.origin === 'custom') items.push(item)
  }

  return recalculateEstimate({
    submittedInput: { ...input },
    basis: { workScope: input.workScope, workAreaPyeong: workArea, wallpaperRolls: rolls, workers },
    items,
    totalKrw: null,
  })
}
