import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowDown, ArrowRight, Check, House, Layers3, Ruler, Sparkles } from 'lucide-react'
import { Button } from './components/Button'
import { Card } from './components/Card'
import { Checkbox } from './components/Checkbox'
import { RadioGroup } from './components/RadioGroup'
import { TextField } from './components/TextField'
import { EstimateEditor } from './features/estimate/EstimateEditor'
import { EstimateSummary } from './features/estimate/EstimateSummary'
import { addCustomItem, editEstimateItem, removeCustomItem, renameCustomItem } from './features/estimate/editEstimate'
import type { CustomCategory, EditableField } from './features/estimate/editEstimate'
import { useEstimateDraft } from './hooks/useEstimateDraft'
import type { BuildingType, EstimateInput, WallpaperGrade, WorkScope } from './types/estimate'
import { calculateEstimate } from './utils/calculateEstimate'
import type { CalculationOutcome } from './utils/calculateEstimate'
import './App.css'

const scopeOptions = [
  { value: 'all', label: '전체 시공 (벽면 + 천장)' },
  { value: 'walls', label: '벽면만 시공' },
  { value: 'ceiling', label: '천장만 시공' },
]
const buildingOptions = [
  { value: 'apartment', label: '아파트 (표준)' },
  { value: 'villa_house', label: '빌라/주택 (인건비 10% 할증)' },
  { value: 'studio_officetel', label: '원룸/오피스텔 (최소 1품)' },
]
const wallpaperOptions = [
  { value: 'silk', label: '실크 벽지 (고급)' },
  { value: 'wide_paper', label: '광폭 합지 (가성비)' },
  { value: 'narrow_paper', label: '소폭 합지 (저렴)' },
]
const scopeNames: Record<WorkScope, string> = { all: '전체', walls: '벽면', ceiling: '천장' }
const buildingNames: Record<BuildingType, string> = { apartment: '아파트', villa_house: '빌라/주택', studio_officetel: '원룸/오피스텔' }

function App() {
  const { draft, setDraft, storageWarning, resetDraft } = useEstimateDraft()
  const { input, result } = draft
  const [error, setError] = useState('')
  const [costError, setCostError] = useState('')
  const [costErrorField, setCostErrorField] = useState<{ itemId: string; field: EditableField } | null>(null)

  function updateInput<K extends keyof EstimateInput>(key: K, value: EstimateInput[K]) {
    setDraft((current) => ({ ...current, input: { ...current.input, [key]: value } }))
    setError('')
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const area = input.supplyAreaPyeong.trim()
    // 참고 화면에서는 빈 값, 0, 음수에 대해 기존 결과를 유지한다.
    if (area === '' || (Number.isFinite(Number(area)) && Number(area) <= 0)) return
    const outcome = calculateEstimate(input, result?.items)
    if (!outcome.ok) {
      setError(outcome.error)
      return
    }
    setError('')
    setCostError('')
    setCostErrorField(null)
    setDraft((current) => ({ ...current, result: outcome.estimate }))
  }

  function applyCostOutcome(outcome: CalculationOutcome, field: { itemId: string; field: EditableField } | null = null) {
    if (!outcome.ok) {
      setCostError(outcome.error)
      setCostErrorField(field)
      return
    }
    setCostError('')
    setCostErrorField(null)
    setDraft((current) => ({ ...current, result: outcome.estimate }))
  }

  function handleCostEdit(itemId: string, field: EditableField, value: string) {
    if (result) applyCostOutcome(editEstimateItem(result, itemId, field, value), { itemId, field })
  }

  function handleAddItem(category: CustomCategory) {
    if (!result) return null
    const outcome = addCustomItem(result, category)
    applyCostOutcome(outcome)
    return outcome.ok ? outcome.estimate.items.at(-1)?.id ?? null : null
  }

  function handleRenameItem(itemId: string, name: string) {
    if (result) applyCostOutcome(renameCustomItem(result, itemId, name))
  }

  function handleRemoveItem(itemId: string) {
    if (result) applyCostOutcome(removeCustomItem(result, itemId))
  }

  function handleReset() {
    if (!window.confirm('입력 내용과 견적을 모두 초기화할까요?')) return
    resetDraft()
    setError('')
    setCostError('')
    setCostErrorField(null)
  }

  return (
    <>
      <a className="skip-link" href="#main">본문 바로가기</a>
      <header className="site-header">
        <div className="site-header__inner">
          <a className="brand" href="#main" aria-label="도배 견적, 본문으로 이동">
            <span className="brand__icon"><House size={19} strokeWidth={2.2} aria-hidden="true" /></span>
            <span>도배<span className="brand__accent">견적</span></span>
          </a>
          <span className="header-note">우리 집 도배, 차근차근 준비하기</span>
        </div>
      </header>

      <main id="main" className="page-shell" tabIndex={-1}>
        <div className="page-intro">
          <p className="eyebrow"><span /> 간편 견적 계산기</p>
          <h1>우리 집 도배 견적,<br /><span>얼마나 들까요?</span></h1>
          <p className="page-intro__description">시공 정보를 입력하고 필요한 도배 견적을 확인해 보세요.</p>
        </div>

        <div className="content-layout">
          <section aria-labelledby="form-title" className="form-section">
            <Card className="estimate-card">
              <div className="card-heading">
                <div className="heading-icon"><Ruler size={21} aria-hidden="true" /></div>
                <div><p className="section-kicker">시작하기</p><h2 id="form-title">시공 정보 입력</h2></div>
              </div>
              <p className="card-description">공간과 시공 조건을 선택해 주세요.</p>
              <p className="storage-info">{storageWarning ? '자동 저장 상태는 아래 안내를 확인해 주세요.' : '작성 내용은 이 브라우저에 자동 저장됩니다.'}</p>
              {storageWarning && <p className="storage-warning" role="alert">{storageWarning}</p>}

              <form className="estimate-form" onSubmit={handleSubmit} noValidate>
                <div className="form-group area-group">
                  <TextField id="supply-area" label="공급 면적" unit="평" type="text" inputMode="decimal" placeholder="예: 32" value={input.supplyAreaPyeong} aria-invalid={error ? true : undefined} aria-describedby={error ? 'estimate-form-error' : undefined} onChange={(event) => updateInput('supplyAreaPyeong', event.target.value)} />
                  <span className="area-suffix" aria-hidden="true">평</span>
                </div>
                <div className="form-divider" />
                <div className="form-group">
                  <RadioGroup label="시공 범위" name="work-scope" value={input.workScope} onChange={(value) => updateInput('workScope', value as WorkScope)} options={scopeOptions} />
                  <div className="check-box"><Checkbox label="발코니 확장형 (면적 증가)" checked={input.balconyExtended} onChange={(event) => updateInput('balconyExtended', event.target.checked)} /></div>
                </div>
                <div className="form-divider" />
                <div className="form-group"><RadioGroup label="건물 형태" name="building-type" value={input.buildingType} onChange={(value) => updateInput('buildingType', value as BuildingType)} options={buildingOptions} /></div>
                <div className="form-divider" />
                <div className="form-group">
                  <RadioGroup label="벽지 등급 (메인)" name="wallpaper-grade" value={input.wallpaperGrade} onChange={(value) => updateInput('wallpaperGrade', value as WallpaperGrade)} options={wallpaperOptions} />
                  <div className="check-box"><Checkbox label="현재 거주 중 (짐 있음)" checked={input.occupied} onChange={(event) => updateInput('occupied', event.target.checked)} /></div>
                </div>
                {error && <p id="estimate-form-error" className="form-error" role="alert">{error}</p>}
                <Button type="submit" className="submit-button">견적 산출하기 <ArrowRight size={18} aria-hidden="true" /></Button>
                <Button variant="secondary" className="reset-button" onClick={handleReset}>견적 초기화</Button>
              </form>
            </Card>
            {result && (
              <section className="result-section" aria-labelledby="basis-title">
                <div className="result-lead" role="status"><ArrowDown size={16} aria-hidden="true" /> 입력하신 조건의 산출 결과입니다</div>
                <Card className="basis-card">
                  <div className="basis-heading"><span className="heading-icon"><Layers3 size={20} aria-hidden="true" /></span><div><p className="section-kicker">산출 결과</p><h2 id="basis-title">견적 산출 근거</h2></div></div>
                  <p className="basis-notice">아래 수량은 검토 중인 임시 산출 기준을 적용한 참고값입니다.</p>
                  <dl className="basis-grid">
                    <div><dt>시공 범위</dt><dd>{scopeNames[result.basis.workScope]}</dd></div>
                    <div><dt>산출 면적 {result.submittedInput.balconyExtended && <small>(확장 포함)</small>}</dt><dd>{result.basis.workAreaPyeong?.toFixed(1)} <span>평</span></dd></div>
                    <div><dt>도배지 소요 <small>(메인)</small></dt><dd>{result.basis.wallpaperRolls} <span>롤</span></dd></div>
                    <div><dt>투입 인원 <small>({buildingNames[result.submittedInput.buildingType]}{result.submittedInput.occupied ? ', 짐 있음' : ''})</small></dt><dd>{result.basis.workers} <span>품</span></dd></div>
                  </dl>
                </Card>
                <EstimateEditor estimate={result} error={costError} errorField={costErrorField} onEdit={handleCostEdit} onAdd={handleAddItem} onRename={handleRenameItem} onRemove={handleRemoveItem} />
                <EstimateSummary estimate={result} />
              </section>
            )}
          </section>

          <aside className="guide-panel" aria-label="견적 안내">
            <div className="guide-panel__icon"><Sparkles size={23} aria-hidden="true" /></div>
            <p className="guide-panel__eyebrow">견적 준비</p>
            <h2>더 편하게 시작하는<br />우리 집 도배</h2>
            <p className="guide-panel__text">공급 면적과 시공 조건을 선택하면 필요한 시공량을 살펴볼 수 있어요.</p>
            <div className="guide-rule" />
            <ul className="guide-list">
              <li><Check size={16} aria-hidden="true" /> 시공할 공간의 공급 면적 확인</li>
              <li><Check size={16} aria-hidden="true" /> 원하는 시공 범위와 벽지 선택</li>
              <li><Check size={16} aria-hidden="true" /> 거주 및 발코니 확장 여부 확인</li>
            </ul>
            <p className="guide-footnote">산출 기준은 검토 중이며 실제 시공 조건에 따라 달라질 수 있습니다.</p>
          </aside>
        </div>

      </main>
      <footer className="site-footer"><span>도배견적</span><span>우리 집을 위한 차분한 시작</span></footer>
    </>
  )
}

export default App
