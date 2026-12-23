import { useEffect, useRef, useState } from 'react'
import type { EstimateDraft } from '../types/estimate'
import { emptyDraft, readStoredDraft, removeStoredDraft, writeStoredDraft } from '../features/estimate/draftStorage'
import type { DraftLoad } from '../features/estimate/draftStorage'

const issueMessages: Record<DraftLoad['issue'], string> = {
  none: '',
  unavailable: '브라우저 저장 공간에 접근할 수 없어 자동 저장을 사용할 수 없습니다. 견적 입력은 계속할 수 있습니다.',
  invalid: '저장된 견적을 읽을 수 없습니다. 기존 데이터를 보호하기 위해 자동 저장이 중지되었습니다. 견적 초기화 후 다시 시작할 수 있습니다.',
  version: '이 버전에서 열 수 없는 견적이 저장되어 있습니다. 기존 데이터를 보호하기 위해 자동 저장이 중지되었습니다. 견적 초기화 후 다시 시작할 수 있습니다.',
}

export function useEstimateDraft() {
  const [loaded] = useState<DraftLoad>(() => typeof window === 'undefined'
    ? { draft: emptyDraft(), issue: 'none' }
    : readStoredDraft())
  const [draft, setDraft] = useState<EstimateDraft>(loaded.draft)
  const [blocked, setBlocked] = useState(loaded.issue !== 'none')
  const [storageWarning, setStorageWarning] = useState(issueMessages[loaded.issue])
  const lastSaved = useRef(loaded.needsMigration ? '' : JSON.stringify(loaded.draft))

  useEffect(() => {
    if (blocked) return
    const snapshot = JSON.stringify(draft)
    if (snapshot === lastSaved.current) return
    const saved = writeStoredDraft(draft)
    if (saved) lastSaved.current = snapshot
    let active = true
    queueMicrotask(() => {
      if (active) setStorageWarning(saved ? '' : '자동 저장에 실패했습니다. 견적은 계속 수정할 수 있지만 다시 열 때 복원되지 않을 수 있습니다.')
    })
    return () => { active = false }
  }, [draft, blocked])

  function resetDraft() {
    const cleared = removeStoredDraft()
    const initial = emptyDraft()
    lastSaved.current = JSON.stringify(initial)
    setDraft(initial)
    setBlocked(!cleared)
    setStorageWarning(cleared ? '' : '저장된 견적을 지우지 못했습니다. 다시 열면 이전 견적이 나타날 수 있습니다. 저장 공간을 확인해 주세요.')
  }

  return { draft, setDraft, storageWarning, resetDraft }
}
