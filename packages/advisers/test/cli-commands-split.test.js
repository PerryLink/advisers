import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { after } from 'node:test'

import { EXIT_CODES, resolveExitCode } from '../lib/commands/exit-codes.js'
import { createMcpNarrowProjection } from '../lib/commands/mcp.js'
import { runOcrCommand } from '../lib/commands/ocr.js'
import { SqliteStore } from '../lib/sqlite.js'

const tempRoots = []
function makeRoot(prefix) {
  const root = mkdtempSync(join(tmpdir(), prefix))
  tempRoots.push(root)
  return root
}

after(() => {
  for (const root of tempRoots) {
    try { rmSync(root, { recursive: true, force: true }) } catch {}
  }
})

test('exit-codes map stays strictly closed over {0, 1, 3}', () => {
  assert.equal(resolveExitCode(null), EXIT_CODES.OK)
  assert.equal(resolveExitCode(0), EXIT_CODES.OK)
  assert.equal(resolveExitCode(1), EXIT_CODES.ERROR)
  assert.equal(resolveExitCode(3), EXIT_CODES.BLOCKED)
  // Any non-contract numeric code collapses to 1
  assert.equal(resolveExitCode(2), EXIT_CODES.ERROR)
  assert.equal(resolveExitCode(42), EXIT_CODES.ERROR)
  // Only registry codes with exit === 3 (E_TOS_REQUIRED) map to 3; all other codes map to 1
  assert.equal(resolveExitCode({ code: 'E_TOS_REQUIRED' }), EXIT_CODES.BLOCKED)
  assert.equal(resolveExitCode({ code: 'E_POLICY_DENIED' }), EXIT_CODES.ERROR)
  assert.equal(resolveExitCode({ code: 'E_USAGE' }), EXIT_CODES.ERROR)
  assert.equal(resolveExitCode({ code: 'E_UNKNOWN_CUSTOM' }), EXIT_CODES.ERROR)
})

test('MCP dual-stamp narrow projection caches steady reads and invalidates on external and local writes', () => {
  const home = makeRoot('adv-mcp-proj-')
  const dbPath = join(home, 'state.db')
  const store = new SqliteStore(dbPath)
  try {
    const now = new Date().toISOString()
    store.mutate(() => {
      store.insertMatter({
        id: 'm_1', title: 'M1', status: 'active', domain: 'work', secrecy: 0,
        participants: [], deadlines: [], openQuestions: [], createdAt: now, updatedAt: now,
      })
      store.insertCommitment({
        id: 'cm_1', matterId: 'm_1', debtor: 'user', creditor: 'boss',
        action: 'first', timezone: 'Asia/Shanghai', status: 'open', evidence: [], capability: 'none',
      })
    }, { actor: 'test', action: 'seed', allowed: true, reason: 'mcp-cache' })

    const narrow = createMcpNarrowProjection(store)
    const v1 = narrow.loadCommitmentView({ clearance: 0 })
    const v2 = narrow.loadCommitmentView({ clearance: 0 })
    assert.strictEqual(v1, v2, 'second read on unchanged DB must return cached projection')
    assert.equal(narrow.getCacheStats().hits, 1)
    assert.equal(narrow.getCacheStats().misses, 1)

    // Same-connection write -> total_changes() bumps and invalidates cache
    store.mutate(() => {
      store.insertCommitment({
        id: 'cm_2', matterId: 'm_1', debtor: 'user', creditor: 'boss',
        action: 'local write', timezone: 'Asia/Shanghai', status: 'open', evidence: [], capability: 'none',
      })
    }, { actor: 'test', action: 'add', allowed: true, reason: 'local-write' })
    const v3 = narrow.loadCommitmentView({ clearance: 0 })
    assert.notStrictEqual(v3, v2)
    assert.equal(narrow.getCacheStats().invalidations, 1)

    // External-connection write -> PRAGMA data_version bumps and invalidates cache
    const external = new SqliteStore(dbPath)
    try {
      external.mutate(() => {
        external.insertCommitment({
          id: 'cm_3', matterId: 'm_1', debtor: 'user', creditor: 'boss',
          action: 'external write', timezone: 'Asia/Shanghai', status: 'open', evidence: [], capability: 'none',
        })
      }, { actor: 'test', action: 'add', allowed: true, reason: 'external-write' })
    } finally {
      external.close()
    }
    const v4 = narrow.loadCommitmentView({ clearance: 0 })
    assert.notStrictEqual(v4, v3)
    assert.equal(narrow.getCacheStats().invalidations, 2)
  } finally {
    store.close()
  }
})

test('extracted runOcrCommand preserves usage exit code 1 and writes audited output', async () => {
  const errs = []
  const usageCode = await runOcrCommand([], {
    loadOcr: async () => ({ runLocalOcr: async () => '' }),
    dbStore: () => null,
    errorLog: (m) => errs.push(m),
  })
  assert.equal(usageCode, EXIT_CODES.ERROR)
  assert.match(errs[0], /usage: advisers ocr/)

  const dir = makeRoot('adv-ocr-cmd-')
  const outPath = join(dir, 'out.txt')
  const audits = []
  const logs = []
  const okCode = await runOcrCommand(['invoice.png', '--out', outPath], {
    loadOcr: async () => ({ runLocalOcr: async () => 'hello ocr' }),
    dbStore: () => ({ appendAudit: (e) => audits.push(e) }),
    log: (m) => logs.push(m),
  })
  assert.equal(okCode, EXIT_CODES.OK)
  assert.equal(readFileSync(outPath, 'utf8'), 'hello ocr\n')
  assert.equal(audits.length, 1)
  assert.equal(audits[0].action, 'ocr.local')
  assert.match(logs[0], /wrote /)
})
