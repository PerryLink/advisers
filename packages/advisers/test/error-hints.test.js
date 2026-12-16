import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { tosEnv } from './tos-fixture.js'
import { ERROR_CODE_LIST } from '../lib/error-codes.js'
import defaultHints, { ERROR_HINTS_ZH, errorHintZh } from '../lib/error-hints.js'

// Chinese fallback hints (lib/error-hints.js): coverage against the error-code
// registry, safe lookup, presentation-only content and the CLI precedence
// contract (explicit error.hint always wins; fallback is used only when the
// error carries none). CLI probes use a mktemp ADVISERS_HOME; ~/.advisers is
// never opened.

const bin = fileURLToPath(new URL('../bin/advisers.js', import.meta.url))
const HINT_CODES = Object.keys(ERROR_HINTS_ZH)
const EXISTING_TEXTS = {
  E_USAGE: '检查命令用法：advisers help <命令>，或加 --help；脚本可加 --json 读取错误码。',
  E_TOS_REQUIRED: '先阅读使用条款：advisers tos show；非交互环境加 --accept-tos 或 ADVISERS_ACCEPT_TOS=1。',
  E_CSV_CONFLICT: '选择 --conflict skip|error|update，并检查是否有多条同自然键的旧数据。',
  E_HANDOFF_NOT_FOUND: '用 advisers handoff ls --all --json 查找存在的 hd_ id（或检查保密级别）。',
}

function runCli(home, args) {
  return spawnSync(process.execPath, [bin, ...args], {
    env: tosEnv(home, {
      ...process.env,
      ADVISERS_HOME: home,
      ADVISERS_STORE: 'sqlite',
      ADVISERS_CORE_LOCAL: '1',
      ADVISERS_OFFICE_LOCAL: '1',
    }),
    encoding: 'utf8',
    timeout: 120000,
  })
}

test('coverage: every registered CLI error code has exactly one terse fallback hint', () => {
  assert.ok(ERROR_CODE_LIST.length > 100)
  const registered = new Set(ERROR_CODE_LIST)
  assert.deepEqual([...HINT_CODES].sort(), [...registered].sort(), "hint keys must equal ERROR_CODE_LIST (no missing/extra hints)")
  for (const code of ERROR_CODE_LIST) {
    const hint = errorHintZh(code)
    assert.equal(typeof hint, 'string', code + ' must have a hint')
    assert.ok(hint.trim() === hint && hint.length > 0, code + ' hint must be non-empty and trimmed')
    assert.equal(/[\r\n\t]/.test(hint), false, code + ' hint must be single-line')
    assert.equal(hint.endsWith('。'), true, code + ' hint must end with Chinese full stop')
    const chars = Array.from(hint).length
    assert.ok(chars >= 6 && chars <= 140, code + ' hint length ' + chars + ' outside 6..140')
  }
})

test('existing high-frequency hint texts are preserved', () => {
  for (const [code, text] of Object.entries(EXISTING_TEXTS)) {
    assert.equal(ERROR_HINTS_ZH[code], text, code + ' text changed')
  }
})

test('lookup: safe hasOwn lookup, frozen data and no prototype leakage', () => {
  assert.equal(defaultHints, ERROR_HINTS_ZH, 'default export must be the named map')
  assert.equal(Object.isFrozen(ERROR_HINTS_ZH), true)
  assert.throws(() => { ERROR_HINTS_ZH.E_USAGE = 'x' }, TypeError)
  assert.equal(ERROR_HINTS_ZH.E_USAGE, EXISTING_TEXTS.E_USAGE)
  assert.equal(errorHintZh('E_KB_READ'), ERROR_HINTS_ZH.E_KB_READ)
  assert.equal(errorHintZh('E_CSV_CONFLICT'), ERROR_HINTS_ZH.E_CSV_CONFLICT)
  for (const bad of [undefined, null, 0, 1, true, {}, [], '', 'E_NOT_REGISTERED', 'e_usage', 'E_USAGE ']) {
    assert.equal(errorHintZh(bad), undefined, 'unknown input must return undefined: ' + String(bad))
  }
  for (const inherited of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf']) {
    assert.equal(errorHintZh(inherited), undefined, 'object-prototype key must not resolve: ' + inherited)
  }
})

test('content: hints are presentation-only, with no secrets, placeholders, URLs or customer data', () => {
  const forbidden = [
    /\b(?:TODO|FIXME|TBD|PLACEHOLDER|XXX)\b/i,
    /\{\{|\}\}|\$\{|%[sd]\b/,
    /https?:\/\/|www\./i,
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
    /ghp_|github_pat_|npm_[A-Za-z0-9]|sk-[A-Za-z0-9]|AKIA|Bearer\s|-----BEGIN|(?:password|passwd|secret|token)=\S/i,
    /发布令牌|_key\.mjs/,
    /\badvisories\b/i,
    /王工|ACME|8000\.00|1500\.5/,
  ]
  for (const [code, hint] of Object.entries(ERROR_HINTS_ZH)) {
    for (const pattern of forbidden) {
      assert.equal(pattern.test(hint), false, code + ' hint matched forbidden pattern ' + pattern + ': ' + hint)
    }
    assert.equal(/[\u0000-\u001f\u007f]/.test(hint), false, code + ' hint must not contain control characters')
  }
})

test('CLI precedence: an explicit hint wins; a newly covered code gets the Chinese fallback', () => {
  const root = mkdtempSync(join(tmpdir(), 'advisers-error-hints-'))
  const home = join(root, 'home')
  try {
    const explicit = runCli(home, ['handoff', 'show', 'hd_missing', '--json'])
    assert.equal(explicit.status, 1, explicit.stderr || explicit.stdout)
    const explicitPayload = JSON.parse(explicit.stderr)
    assert.equal(explicitPayload.error.code, 'E_HANDOFF_NOT_FOUND')
    assert.equal(explicitPayload.error.hint, 'advisers handoff ls', 'explicit library hint must not be overridden by the Chinese fallback')
    assert.notEqual(explicitPayload.error.hint, ERROR_HINTS_ZH.E_HANDOFF_NOT_FOUND)

    // E_KB_READ has no explicit hint in the bin/lib call path, so the new fallback is used.
    const fallback = runCli(home, ['kb', 'add', '--from', join(root, 'no-such-list.txt'), '--json'])
    assert.equal(fallback.status, 1, fallback.stderr || fallback.stdout)
    const fallbackPayload = JSON.parse(fallback.stderr)
    assert.equal(fallbackPayload.error.code, 'E_KB_READ')
    assert.equal(fallbackPayload.error.hint, ERROR_HINTS_ZH.E_KB_READ, 'fallback hint must be attached when the error carries none')
    assert.deepEqual(Object.keys(fallbackPayload.error).sort(), ['code', 'hint', 'message'])
  } finally {
    if (root.startsWith(tmpdir())) rmSync(root, { recursive: true, force: true })
  }
})
