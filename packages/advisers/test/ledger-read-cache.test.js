import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, renameSync, rmSync, statSync, symlinkSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { after } from 'node:test'

import {
  LedgerReadError,
  checkSqliteVersion,
  createCachedLedgerReader,
} from '../lib/ledger-read.js'
import { SqliteStore } from '../lib/sqlite.js'
import { revokeAcceptance } from '../lib/tos/index.js'
import { seedAcceptedTos } from './tos-fixture.js'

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

function seedDb(home, action = 'initial commitment') {
  seedAcceptedTos(home)
  const dbPath = join(home, 'state.db')
  const store = new SqliteStore(dbPath)
  try {
    const now = new Date().toISOString()
    store.mutate(() => {
      store.insertMatter({
        id: 'm_pub', title: 'Public', status: 'active', domain: 'work', secrecy: 0,
        participants: [], deadlines: [], openQuestions: [], createdAt: now, updatedAt: now,
      })
      store.insertCommitment({
        id: 'cm_1', matterId: 'm_pub', debtor: 'user', creditor: 'boss',
        action, timezone: 'Asia/Shanghai', status: 'open', evidence: [], capability: 'none',
      })
    }, { actor: 'test', action: 'seed', allowed: true, reason: 'fixture' })
  } finally {
    store.close()
  }
  return dbPath
}

test('checkSqliteVersion flags 2026 WAL-reset vulnerable versions and allows patched/backported versions', () => {
  assert.equal(checkSqliteVersion('3.50.0').safe, false)
  assert.equal(checkSqliteVersion('3.51.2').safe, false)
  assert.equal(checkSqliteVersion('3.44.5').safe, false)
  assert.equal(checkSqliteVersion('3.44.6').safe, true)
  assert.equal(checkSqliteVersion('3.50.7').safe, true)
  assert.equal(checkSqliteVersion('3.51.3').safe, true)
  assert.equal(checkSqliteVersion('3.52.0').safe, true)
  assert.equal(checkSqliteVersion('').safe, false)
})

test('createCachedLedgerReader hits cache on steady state and invalidates via PRAGMA data_version on external write', async () => {
  const home = join(makeRoot('adv-cache-dv-'), 'home')
  const dbPath = seedDb(home, 'first action')
  const reader = createCachedLedgerReader({ home, idleTtlMs: 800 })
  try {
    const first = await reader.readOpenCommitmentIndex({ clearance: 0 })
    assert.equal(first.rows.length, 1)
    assert.equal(first.rows[0].action, 'first action')
    assert.equal(reader.getStats().misses, 1)
    assert.equal(reader.getStats().hits, 0)

    const second = await reader.readOpenCommitmentIndex({ clearance: 0 })
    assert.equal(second.rows.length, 1)
    assert.equal(reader.getStats().hits, 1)

    // External writer commits a second commitment (and WAL checkpoint)
    const writer = new SqliteStore(dbPath)
    try {
      writer.mutate(() => {
        writer.insertCommitment({
          id: 'cm_2', matterId: 'm_pub', debtor: 'user', creditor: 'boss',
          action: 'second action', timezone: 'Asia/Shanghai', status: 'open', evidence: [], capability: 'none',
        })
      }, { actor: 'test', action: 'add', allowed: true, reason: 'external write' })
    } finally {
      writer.close()
    }

    const third = await reader.readOpenCommitmentIndex({ clearance: 0 })
    assert.equal(third.rows.length, 2)
    assert.ok(reader.getStats().invalidations >= 1)
  } finally {
    reader.release()
  }
})

test('createCachedLedgerReader auto-closes on idle TTL so Windows rename/unlink never hits EBUSY', async () => {
  const home = join(makeRoot('adv-cache-ttl-'), 'home')
  const dbPath = seedDb(home)
  const reader = createCachedLedgerReader({ home, idleTtlMs: 60 })
  try {
    const res = await reader.readOpenCommitmentIndex({ clearance: 0 })
    assert.equal(res.rows.length, 1)
    assert.equal(reader.getStats().isOpen, true)

    await new Promise((r) => setTimeout(r, 140))
    assert.equal(reader.getStats().isOpen, false)

    // Rename & restore state.db while idle-closed (must not throw EBUSY on Windows)
    const moved = join(home, 'state.db.moved')
    renameSync(dbPath, moved)
    renameSync(moved, dbPath)

    const afterMove = await reader.readOpenCommitmentIndex({ clearance: 0 })
    assert.equal(afterMove.rows.length, 1)
  } finally {
    reader.release()
  }
})

test('same-millisecond tos.json revocation invalidates cache immediately via SHA-256 content check', async () => {
  const home = join(makeRoot('adv-cache-tos-'), 'home')
  seedDb(home)
  const tosFile = join(home, 'tos.json')
  const beforeStat = statSync(tosFile)
  const reader = createCachedLedgerReader({ home, idleTtlMs: 800 })
  try {
    const ok = await reader.readOpenCommitmentIndex({ clearance: 0 })
    assert.equal(ok.rows.length, 1)

    // Revoke TOS and backdate mtime/atime to the exact previous timestamp
    revokeAcceptance(home)
    utimesSync(tosFile, beforeStat.atime, beforeStat.mtime)

    await assert.rejects(
      reader.readOpenCommitmentIndex({ clearance: 0 }),
      (err) => err instanceof LedgerReadError && err.code === 'E_TOS_REQUIRED',
    )
    assert.equal(reader.getStats().isOpen, false)
  } finally {
    reader.release()
  }
})

test('inode replacement (vault unseal / file swap) is detected via 64-bit lstatSync.ino', async () => {
  const home = join(makeRoot('adv-cache-ino-'), 'home')
  const dbPath = seedDb(home, 'v1')
  const reader = createCachedLedgerReader({ home, idleTtlMs: 800 })
  try {
    const r1 = await reader.readOpenCommitmentIndex({ clearance: 0 })
    assert.equal(r1.rows.length, 1)

    // Release first so Windows allows replacing state.db cleanly, then swap with a new file
    reader.release()
    const copyPath = join(home, 'state.db.new')
    copyFileSync(dbPath, copyPath)
    const writer = new SqliteStore(copyPath)
    try {
      writer.mutate(() => {
        writer.insertCommitment({
          id: 'cm_swapped', matterId: 'm_pub', debtor: 'user', creditor: 'boss',
          action: 'swapped row', timezone: 'Asia/Shanghai', status: 'open', evidence: [], capability: 'none',
        })
      }, { actor: 'test', action: 'swap', allowed: true, reason: 'inode test' })
    } finally {
      writer.close()
    }
    rmSync(dbPath)
    renameSync(copyPath, dbPath)

    const r2 = await reader.readOpenCommitmentIndex({ clearance: 0 })
    assert.equal(r2.rows.length, 2)
  } finally {
    reader.release()
  }
})

test('symlink state.db is rejected fail-closed with E_LEDGER_UNAVAILABLE', async (t) => {
  const root = makeRoot('adv-cache-sym-')
  const realHome = join(root, 'real')
  const linkHome = join(root, 'link')
  const realDb = seedDb(realHome)
  seedAcceptedTos(linkHome)
  const symDb = join(linkHome, 'state.db')
  try {
    symlinkSync(realDb, symDb)
  } catch (err) {
    // Windows without Developer Mode / SeCreateSymbolicLinkPrivilege returns EPERM
    if (err?.code === 'EPERM' || err?.code === 'EACCES') {
      t.skip('symlink creation requires Windows Developer Mode or elevated privilege')
      return
    }
    throw err
  }
  const reader = createCachedLedgerReader({ home: linkHome, idleTtlMs: 200 })
  try {
    await assert.rejects(
      reader.readOpenCommitmentIndex({ clearance: 0 }),
      (err) => err instanceof LedgerReadError && err.code === 'E_LEDGER_UNAVAILABLE',
    )
  } finally {
    reader.release()
  }
})
