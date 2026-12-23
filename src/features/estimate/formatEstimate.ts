/** 엔진 숫자를 별도 반올림 정책 없이 표시하고 정수 부분에 천 단위 구분자를 넣는다. */
export function formatEstimateNumber(value: number): string {
  const negative = value < 0
  const [coefficient, exponentText] = Math.abs(value).toString().split('e')
  const [integer, fraction = ''] = coefficient.split('.')
  const digits = integer + fraction
  const decimalPosition = integer.length + Number(exponentText ?? 0)
  let whole: string
  let decimal: string

  if (decimalPosition <= 0) {
    whole = '0'
    decimal = '0'.repeat(-decimalPosition) + digits
  } else if (decimalPosition >= digits.length) {
    whole = digits + '0'.repeat(decimalPosition - digits.length)
    decimal = ''
  } else {
    whole = digits.slice(0, decimalPosition)
    decimal = digits.slice(decimalPosition)
  }

  return `${negative ? '-' : ''}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${decimal ? `.${decimal}` : ''}`
}

export function formatEstimateWon(value: number | null): string {
  return value === null ? '—' : `${formatEstimateNumber(value)}원`
}
