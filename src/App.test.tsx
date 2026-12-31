import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('기본 시공 정보 화면', () => {
  it('확인된 입력 항목과 기본 선택값을 보여준다', () => {
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain('공급 면적')
    expect(html).toContain('placeholder="예: 32"')
    expect(html).toContain('발코니 확장형 (면적 증가)')
    expect(html).toContain('현재 거주 중 (짐 있음)')
    expect(html).toMatch(/<input(?=[^>]*name="work-scope")(?=[^>]*value="all")(?=[^>]*checked="")[^>]*>/)
    expect(html).toMatch(/<input(?=[^>]*name="building-type")(?=[^>]*value="apartment")(?=[^>]*checked="")[^>]*>/)
    expect(html).toMatch(/<input(?=[^>]*name="wallpaper-grade")(?=[^>]*value="silk")(?=[^>]*checked="")[^>]*>/)
    expect(html.match(/type="checkbox"[^>]*checked=""/g)).toBeNull()
  })

  it('최초에는 산출 결과를 표시하지 않고 제출 버튼을 제공한다', () => {
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain('견적 산출하기')
    expect(html).toContain('type="submit"')
    expect(html).not.toContain('견적 산출 근거')
  })

  it('문의와 안내 링크를 새 탭으로 연다', () => {
    const html = renderToStaticMarkup(<App />)
    expect(html).toMatch(/<a class="brand" href="https:\/\/dobae-calc\.voxyh\.com\/"/)
    expect(html).toMatch(/<a class="floating-contact" href="https:\/\/talk\.naver\.com\/profile\/wfd8qn6\/form\/1" target="_blank" rel="noopener noreferrer" aria-label="네이버 톡톡 상담하기 \(새 탭\)">/)
    expect(html).toContain('target="_blank"')
    expect(html).toMatch(/<a class="header-note" href="https:\/\/cost\.voxyh\.com\/2026\/12\/blog-post\.html" target="_blank" rel="noopener noreferrer" aria-label="앱 설치 안내 \(새 탭\)">앱 설치 안내<\/a>/)
    expect(html).toMatch(/<a class="overview-link" href="https:\/\/cases\.voxyh\.com\/2026\/12\/sns\.html" target="_blank" rel="noopener noreferrer">/)
  })

  it('키보드 사용자가 본문으로 바로 이동할 수 있다', () => {
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain('href="#main"')
    expect(html).toContain('본문 바로가기')
    expect(html).toContain('id="main"')
    expect(html).toContain('tabindex="-1"')
  })
})

