import { readdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const retentionMs = 7 * 24 * 60 * 60 * 1000
const assetPattern = /^[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.(?:js|css)$/
const stateName = '.asset-retention.json'

// 처음 발견한 이전 파일도 발견 시점부터 7일간 보관한다.
export function planCleanup(remoteFiles, currentFiles, previous, now) {
  if (!Number.isSafeInteger(now) || now < 0 || !Array.isArray(remoteFiles) || !Array.isArray(currentFiles) || !previous || typeof previous !== 'object' || Array.isArray(previous)) throw new Error('정리 입력값이 올바르지 않습니다.')
  if (!currentFiles.length || currentFiles.some((name) => !assetPattern.test(name))) throw new Error('현재 빌드 자산을 확인할 수 없습니다.')
  for (const [name, timestamp] of Object.entries(previous)) {
    if (!assetPattern.test(name) || !Number.isSafeInteger(timestamp) || timestamp < 0 || timestamp > now) throw new Error('자산 보관 기록이 올바르지 않습니다.')
  }
  const current = new Set(currentFiles)
  if (currentFiles.some((name) => !remoteFiles.includes(name))) throw new Error('서버에 현재 빌드 자산이 없습니다. 정리를 중단합니다.')
  const state = Object.create(null)
  const remove = []
  for (const name of remoteFiles) {
    if (!assetPattern.test(name) || current.has(name)) continue
    const retiredAt = previous[name] ?? now
    state[name] = retiredAt
    if (now - retiredAt >= retentionMs) remove.push(name)
  }
  return { state, remove }
}

function quote(value) {
  if (typeof value !== 'string' || !value || /[\r\n\0]/.test(value)) throw new Error('SFTP 설정이 올바르지 않습니다.')
  return `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('$', '\\$').replaceAll('`', '\\`')}"`
}

function runLftp(commands) {
  const { SFTP_HOST, SFTP_PORT, SFTP_USERNAME, SFTP_REMOTE_PATH } = process.env
  const script = [
    'set cmd:fail-exit yes', 'set net:timeout 30', 'set net:max-retries 2',
    'set sftp:auto-confirm no', 'set sftp:connect-program "ssh -a -x -o StrictHostKeyChecking=yes -o PubkeyAuthentication=no"',
    `open --env-password -u ${quote(SFTP_USERNAME)} ${quote(`sftp://${SFTP_HOST}:${SFTP_PORT}`)}`,
    `cd ${quote(SFTP_REMOTE_PATH)}`, 'cd assets', ...commands, 'bye',
  ].join('\n')
  const result = spawnSync('lftp', [], { input: script, encoding: 'utf8', env: process.env })
  if (result.error || result.status !== 0) throw new Error(`SFTP 정리 작업 실패: ${result.stderr || result.error?.message || result.status}`)
  return result.stdout
}

function main() {
  const current = readdirSync('dist/assets').filter((name) => assetPattern.test(name))
  const listing = runLftp(['cls -1a']).split(/\r?\n/).map((name) => name.trim()).filter(Boolean)
  let previous = {}
  if (listing.includes(stateName)) {
    const parsed = JSON.parse(runLftp([`cat ${stateName}`]))
    if (parsed.version !== 1 || !parsed.retired) throw new Error('지원하지 않는 자산 보관 기록입니다.')
    previous = parsed.retired
  }
  const { state, remove } = planCleanup(listing, current, previous, Date.now())
  const dir = mkdtempSync(join(tmpdir(), 'wallpaper-assets-'))
  try {
    const file = join(dir, 'retention.json')
    writeFileSync(file, JSON.stringify({ version: 1, retired: state }))
    // 정리 기록 저장에 실패하면 어떤 자산도 삭제하지 않는다.
    runLftp([`put ${quote(file)} -o ${stateName}`])
    if (remove.length) runLftp(remove.map((name) => `rm ${quote(name)}`))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  console.log(`이전 자산 ${remove.length}개 정리, 나머지는 최소 7일 보관합니다.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
