import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'
import { Card } from './Card'
import { Checkbox } from './Checkbox'
import { RadioGroup } from './RadioGroup'
import { TextField } from './TextField'

describe('공통 UI 컴포넌트', () => {
  it('입력 라벨과 단위, 힌트와 오류를 입력 요소에 연결한다', () => {
    const html = renderToStaticMarkup(<TextField id="area" label="공급 면적" unit="평" hint="면적 입력" error="입력값 확인" aria-describedby="existing" />)
    expect(html).toContain('for="area"')
    expect(html).toContain('공급 면적')
    expect(html).toContain('(평)')
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('aria-describedby="existing area-hint area-error"')
    expect(html).toContain('id="area-hint"')
    expect(html).toContain('id="area-error"')
  })

  it('힌트와 오류가 없는 입력은 설명 ID를 만들지 않는다', () => {
    const html = renderToStaticMarkup(<TextField id="area" label="공급 면적" />)
    expect(html).not.toContain('aria-describedby')
    expect(html).not.toContain('aria-invalid')
  })

  it('라디오 그룹의 제목과 선택 상태를 네이티브 요소에 반영한다', () => {
    const html = renderToStaticMarkup(<RadioGroup label="시공 범위" name="scope" value="all" onChange={vi.fn()} options={[{ value: 'all', label: '전체 시공' }, { value: 'wall', label: '벽면만 시공' }]} error="선택해 주세요" />)
    expect(html).toContain('<fieldset')
    expect(html).toContain('<legend')
    expect(html).toContain('시공 범위')
    expect(html.match(/name="scope"/g)).toHaveLength(2)
    expect(html.match(/checked=""/g)).toHaveLength(1)
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('선택해 주세요')
  })

  it('체크박스 라벨, 설명 및 기본 버튼 유형을 제공한다', () => {
    const html = renderToStaticMarkup(<Card><Checkbox id="balcony" label="발코니 확장" hint="면적 증가" /><Button>확인</Button><Button type="submit" variant="secondary">전송</Button></Card>)
    expect(html).toContain('for="balcony"')
    expect(html).toContain('type="checkbox"')
    expect(html).toContain('aria-describedby="balcony-hint"')
    expect(html).toContain('type="button"')
    expect(html).toContain('type="submit"')
    expect(html).toContain('ui-button--secondary')
    expect(html).toContain('ui-card')
  })
})
