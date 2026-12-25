/**
 * Extracted `advisers ocr <image> [--out text]` command module (Phase 2).
 */
import { writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { EXIT_CODES } from './exit-codes.js'

export async function runOcrCommand(args, {
  loadOcr,
  dbStore,
  log = console.log,
  errorLog = console.error,
}) {
  const file = args.find((a) => !a.startsWith('--'))
  if (!file) {
    errorLog('usage: advisers ocr <image> [--out text]')
    return EXIT_CODES.ERROR
  }
  try {
    const { runLocalOcr } = await loadOcr()
    const text = await runLocalOcr(file)
    const outIdx = args.indexOf('--out')
    if (outIdx >= 0 && args[outIdx + 1]) {
      writeFileSync(args[outIdx + 1], text + '\n', { mode: 0o600 })
      dbStore()?.appendAudit({ actor: 'local', action: 'ocr.local', allowed: true, reason: basename(args[outIdx + 1]) })
      log(`wrote ${args[outIdx + 1]} (${text.length} chars)`)
    } else {
      dbStore()?.appendAudit({ actor: 'local', action: 'ocr.local', allowed: true, reason: basename(file) })
      log(text)
    }
    return EXIT_CODES.OK
  } catch (error) {
    errorLog(`ocr failed: ${error.message}`)
    return EXIT_CODES.ERROR
  }
}
