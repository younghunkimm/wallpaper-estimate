import { test } from 'node:test'
import { deepStrictEqual, throws } from 'node:assert/strict'
import { planCleanup } from './cleanup-assets.mjs'

const day = 24 * 60 * 60 * 1000
const now = 100 * day
const old = 'index-Old12345.js'
const current = 'index-New12345.js'

test('현재 파일과 7일 미만 파일을 보관하고 만료된 이전 파일만 정리한다', () => {
  const result = planCleanup([old, current, 'manual.js', 'index-Other123.css'], [current], { [old]: now - 7 * day, 'index-Other123.css': now - 6 * day }, now)
  deepStrictEqual(result.remove, [old])
  deepStrictEqual({ ...result.state }, { [old]: now - 7 * day, 'index-Other123.css': now - 6 * day })
})

test('처음 발견된 이전 파일은 발견 시점부터 보관한다', () => {
  const result = planCleanup([old, current], [current], {}, now)
  deepStrictEqual(result.remove, [])
  deepStrictEqual({ ...result.state }, { [old]: now })
})

test('이전 자산이 다시 사용되면 만료 기록을 제거한다', () => {
  const result = planCleanup([old, current], [old, current], { [old]: now - 20 * day }, now)
  deepStrictEqual(result.remove, [])
  deepStrictEqual({ ...result.state }, {})
})

test('현재 파일 누락 또는 손상된 기록은 삭제 전에 중단한다', () => {
  throws(() => planCleanup([old], [current], {}, now))
  throws(() => planCleanup([old, current], [current], { [old]: now + 1 }, now))
  throws(() => planCleanup([old, current], [], {}, now))
})
