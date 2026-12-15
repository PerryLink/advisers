/**
 * Tests for lib/handoff.js (handoff continuation objects, schema v23, spec 91 section 2).
 *
 * Every test opens a throwaway SqliteStore under an mkdtemp directory; the real
 * ~/.advisers is never touched. No network, no CLI, no repository writes.
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { SqliteStore } from '../lib/sqlite.js'
import handoffModule from '../lib/handoff.js'
import {
  HANDOFF_AUDIT_ACTIONS,
  HANDOFF_ERROR_CODES,
  HANDOFF_LIMITS,
  HANDOFF_NOT_AUTHORITY_NOTE,
  assertHandoffTables,
  cancelHandoff,
  claimHandoff,
  createHandoff,
  handoffPayloadSha256,
  handoffReceiptSha256,
  listHandoffs,
  resolveHandoffExpiresAt,
  showHandoff,
} from '../lib/handoff.js'

const NOW = '2026-12-01T00:00:00.000Z'
const AT = '2026-11-01T00:00:00.000Z'
const HD_ID_RE = /^hd_[0-9a-f]{16}$/
const CLM_ID_RE = /^clm_[0-9a-f]{16}$/

function openStore() {
  const root = mkdtempSync(join(tmpdir(), 'advisers-handoff-'))
  const store = new SqliteStore(join(root, 'state.db'))
  return {
    root,
    store,
    cleanup() {
      try { store.close() } catch {}
      try { rmSync(root, { recursive: true, force: true }) } catch {}
    },
  }
}

function auditRows(store) {
  return store.db.prepare('SELECT seq, actor, action, allowed, reason FROM audit ORDER BY seq').all()
}

function tableCount(store, table) {
  return Number(store.db.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n)
}

function seedMatter(store, id, secrecy = 0, extra = {}) {
  store.mutate(() => store.insertMatter({
    id,
    title: 'Handoff matter',
    status: 'active',
    domain: 'work',
    secrecy,
    participants: [],
    deadlines: [],
    openQuestions: [],
    createdAt: AT,
    updatedAt: AT,
    ...extra,
  }))
}

function handoffInput(extra = {}) {
  return {
    summary: 'Resume the ACME proposal',
    completed: ['sent quote 1'],
    openTasks: ['confirm budget'],
    decisions: ['use CNY'],
    failedAttempts: ['called twice'],
    constraints: ['no discount'],
    nextSteps: ['send contract'],
    ...extra,
  }
}

test('handoff create: sanitizes content, hashes it, audits ids only and never grants authority', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const esc = String.fromCharCode(27)
    const bidi = String.fromCharCode(0x202e)
    const lf = String.fromCharCode(10)
    const result = createHandoff(store, {
      summary: '  Resume' + esc + '[31m ACME' + bidi + lf + ' proposal  ',
      completed: ['sent' + lf + 'quote 1'],
      openTasks: ['confirm budget'],
      decisions: ['use CNY'],
      failedAttempts: ['called twice'],
      constraints: ['no discount'],
      nextSteps: ['send contract'],
    }, { now: NOW })
    assert.equal(result.ok, true)
    assert.equal(result.command, 'handoff create')
    assert.equal(result.confersExecutionAuthority, false)
    assert.equal(result.note, HANDOFF_NOT_AUTHORITY_NOTE)
    const handoff = result.handoff
    assert.match(handoff.id, HD_ID_RE)
    assert.equal(handoff.status, 'active')
    assert.equal(handoff.createdAt, NOW)
    assert.equal(handoff.expiresAt, '2026-12-02T00:00:00.000Z')
    assert.equal(handoff.summary, 'Resume ACME proposal')
    assert.deepEqual(handoff.completed, ['sent quote 1'])
    assert.deepEqual(handoff.openTasks, ['confirm budget'])
    assert.deepEqual(handoff.decisions, ['use CNY'])
    assert.deepEqual(handoff.failedAttempts, ['called twice'])
    assert.deepEqual(handoff.constraints, ['no discount'])
    assert.deepEqual(handoff.nextSteps, ['send contract'])
    assert.equal(handoff.matterId, undefined)
    assert.equal(handoff.secrecy, 0)
    assert.match(handoff.payloadSha256, /^[0-9a-f]{64}$/)
    assert.equal(handoffPayloadSha256({
      summary: handoff.summary,
      completed: handoff.completed,
      openTasks: handoff.openTasks,
      decisions: handoff.decisions,
      failedAttempts: handoff.failedAttempts,
      constraints: handoff.constraints,
      nextSteps: handoff.nextSteps,
    }), handoff.payloadSha256)
    assert.equal(handoff.confersExecutionAuthority, false)
    assert.equal(handoff.claim, undefined)
    const row = store.db.prepare('SELECT * FROM handoffs WHERE id = ?').get(handoff.id)
    assert.equal(row.status, 'active')
    assert.equal(row.payload_sha256, handoff.payloadSha256)
    assert.equal(row.completed, JSON.stringify(handoff.completed))
    assert.equal(row.deleted_at, null)
    const columns = store.db.prepare('PRAGMA table_info(handoffs)').all().map((item) => item.name)
    assert.equal(columns.includes('confers_execution_authority'), false)
    const audits = auditRows(store)
    assert.equal(audits.length, 1)
    assert.equal(audits[0].actor, 'local')
    assert.equal(audits[0].action, HANDOFF_AUDIT_ACTIONS.create)
    assert.equal(audits[0].allowed, 1)
    assert.ok(audits[0].reason.includes(handoff.id))
    assert.ok(!audits[0].reason.includes('Resume'))
    assert.ok(!audits[0].reason.includes('ACME'))
    assert.equal(store.verifyAudit().ok, true)
  } finally { fixture.cleanup() }
})

test('handoff create: enforces caps, expiry bounds, matter existence and rejects authority flags', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const bad = [
      [{ ...handoffInput(), summary: '' }, 'E_HANDOFF_INVALID'],
      [{ ...handoffInput(), summary: '   ' }, 'E_HANDOFF_INVALID'],
      [{ ...handoffInput(), summary: 's'.repeat(HANDOFF_LIMITS.summary + 1) }, 'E_HANDOFF_LIMIT'],
      [{ ...handoffInput(), completed: Array.from({ length: HANDOFF_LIMITS.arrayItems + 1 }, (_, i) => 'c' + i) }, 'E_HANDOFF_LIMIT'],
      [{ ...handoffInput(), openTasks: ['x'.repeat(HANDOFF_LIMITS.itemChars + 1)] }, 'E_HANDOFF_LIMIT'],
      [{ ...handoffInput(), decisions: 'not-an-array' }, 'E_HANDOFF_INVALID'],
      [{ ...handoffInput(), failedAttempts: [42] }, 'E_HANDOFF_INVALID'],
      [{ ...handoffInput(), constraints: [''] }, 'E_HANDOFF_INVALID'],
      [{ ...handoffInput(), secrecy: 4 }, 'E_HANDOFF_INVALID'],
      [{ ...handoffInput(), secrecy: 1.5 }, 'E_HANDOFF_INVALID'],
      [{ ...handoffInput(), expires: '1m' }, 'E_HANDOFF_LIMIT'],
      [{ ...handoffInput(), expires: '8d' }, 'E_HANDOFF_LIMIT'],
      [{ ...handoffInput(), expires: '2026-12-09T00:00:00Z' }, 'E_HANDOFF_LIMIT'],
      [{ ...handoffInput(), expires: 'tomorrow-ish' }, 'E_HANDOFF_INVALID'],
      [{ ...handoffInput(), expires: '2026-11-30T00:00:00.000Z' }, 'E_HANDOFF_INVALID'],
      [{ ...handoffInput(), matterId: 'm_missing' }, 'E_MATTER_NOT_FOUND'],
      [{ ...handoffInput(), confersExecutionAuthority: true }, 'E_HANDOFF_INVALID'],
      [{ ...handoffInput(), confersExecutionAuthority: false }, 'E_HANDOFF_INVALID'],
    ]
    for (const [input, code] of bad) {
      assert.throws(() => createHandoff(store, input, { now: NOW }), (error) => error.code === code, code)
    }
    assert.equal(tableCount(store, 'handoffs'), 0)
    assert.equal(auditRows(store).length, 0)
    const min = createHandoff(store, handoffInput({ summary: 'min ttl', expires: '5m' }), { now: NOW })
    assert.equal(min.handoff.expiresAt, '2026-12-01T00:05:00.000Z')
    const max = createHandoff(store, handoffInput({ summary: 'max ttl', expires: '7d' }), { now: NOW })
    assert.equal(max.handoff.expiresAt, '2026-12-08T00:00:00.000Z')
    const iso = createHandoff(store, handoffInput({ summary: 'iso ttl', expires: '2026-12-01T01:00:00Z' }), { now: NOW })
    assert.equal(iso.handoff.expiresAt, '2026-12-01T01:00:00.000Z')
    assert.equal(resolveHandoffExpiresAt('24h', NOW), '2026-12-02T00:00:00.000Z')
  } finally { fixture.cleanup() }
})

test('handoff ls: metadata only, limit/total/truncated and --all status semantics', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const first = createHandoff(store, handoffInput({ summary: 'first secret' }), { now: '2026-12-01T00:00:00.000Z' })
    const second = createHandoff(store, handoffInput({ summary: 'second secret' }), { now: '2026-12-01T00:01:00.000Z' })
    const third = createHandoff(store, handoffInput({ summary: 'third secret' }), { now: '2026-12-01T00:02:00.000Z' })
    const full = listHandoffs(store, { now: NOW })
    assert.equal(full.ok, true)
    assert.equal(full.command, 'handoff ls')
    assert.equal(full.total, 3)
    assert.equal(full.truncated, false)
    assert.equal(full.confersExecutionAuthority, false)
    assert.equal(full.note, HANDOFF_NOT_AUTHORITY_NOTE)
    assert.deepEqual(full.items.map((item) => item.id), [third.handoff.id, second.handoff.id, first.handoff.id])
    for (const item of full.items) {
      assert.deepEqual(Object.keys(item).sort(), ['expiresAt', 'id', 'status'])
      assert.equal(item.status, 'active')
      assert.equal('summary' in item, false)
      assert.equal('completed' in item, false)
    }
    const limited = listHandoffs(store, { now: NOW, limit: 2 })
    assert.equal(limited.items.length, 2)
    assert.equal(limited.total, 3)
    assert.equal(limited.truncated, true)
    claimHandoff(store, first.handoff.id, { now: NOW, claimant: 'agent-b', requestId: 'req-1' })
    cancelHandoff(store, second.handoff.id, { now: NOW })
    const active = listHandoffs(store, { now: NOW })
    assert.deepEqual(active.items.map((item) => item.id), [third.handoff.id])
    assert.equal(active.total, 1)
    const all = listHandoffs(store, { now: NOW, all: true })
    assert.equal(all.total, 3)
    const byId = Object.fromEntries(all.items.map((item) => [item.id, item.status]))
    assert.equal(byId[first.handoff.id], 'claimed')
    assert.equal(byId[second.handoff.id], 'cancelled')
    assert.equal(byId[third.handoff.id], 'active')
    assert.equal(all.items.some((item) => 'summary' in item), false)
  } finally { fixture.cleanup() }
})

test('handoff show: full content, claim metadata and warnings; lazy expiry never writes', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const made = createHandoff(store, handoffInput({ summary: 'show content', expires: '5m' }), { now: NOW })
    const shown = showHandoff(store, made.handoff.id, { now: NOW })
    assert.equal(shown.ok, true)
    assert.equal(shown.command, 'handoff show')
    assert.equal(shown.handoff.summary, 'show content')
    assert.equal(shown.handoff.status, 'active')
    assert.equal(shown.handoff.confersExecutionAuthority, false)
    assert.equal(shown.confersExecutionAuthority, false)
    assert.equal(shown.note, HANDOFF_NOT_AUTHORITY_NOTE)
    assert.deepEqual(shown.warnings, [])
    const auditsBefore = auditRows(store).length
    const later = '2026-12-01T00:05:00.000Z'
    const expired = showHandoff(store, made.handoff.id, { now: later })
    assert.equal(expired.handoff.status, 'expired')
    assert.deepEqual(expired.warnings, ['expired'])
    assert.equal(store.db.prepare('SELECT status FROM handoffs WHERE id = ?').get(made.handoff.id).status, 'active')
    assert.equal(auditRows(store).length, auditsBefore)
    assert.throws(() => showHandoff(store, 'hd_missing', { now: NOW }), (error) => error.code === HANDOFF_ERROR_CODES.NOT_FOUND)
  } finally { fixture.cleanup() }
})

test('handoff claim: one-time receipt, same requestId idempotent, different requestId refused', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const made = createHandoff(store, handoffInput({ summary: 'claim me', nextSteps: ['handoff note'] }), { now: NOW })
    const claimAt = '2026-12-01T00:01:00.000Z'
    const auditsBefore = auditRows(store).length
    const first = claimHandoff(store, made.handoff.id, { now: claimAt, claimant: 'agent-b', requestId: 'req-1' })
    assert.equal(first.ok, true)
    assert.equal(first.command, 'handoff claim')
    assert.equal(first.deduped, false)
    assert.equal(first.confersExecutionAuthority, false)
    assert.equal(first.note, HANDOFF_NOT_AUTHORITY_NOTE)
    assert.match(first.claim.claimId, CLM_ID_RE)
    assert.equal(first.claim.claimant, 'agent-b')
    assert.equal(first.claim.claimedAt, claimAt)
    assert.equal(first.receipt.handoffId, made.handoff.id)
    assert.equal(first.receipt.claimId, first.claim.claimId)
    assert.equal(first.receipt.requestId, 'req-1')
    assert.equal(first.receipt.payloadSha256, made.handoff.payloadSha256)
    assert.match(first.receipt.receiptSha256, /^[0-9a-f]{64}$/)
    assert.equal(first.receipt.receiptSha256, handoffReceiptSha256({
      handoffId: first.receipt.handoffId,
      claimId: first.receipt.claimId,
      claimedAt: first.receipt.claimedAt,
      claimant: first.receipt.claimant,
      requestId: first.receipt.requestId,
      payloadSha256: first.receipt.payloadSha256,
    }))
    assert.equal(handoffPayloadSha256(first.content), made.handoff.payloadSha256)
    assert.equal(first.content.summary, 'claim me')
    assert.equal(store.db.prepare('SELECT status FROM handoffs WHERE id = ?').get(made.handoff.id).status, 'claimed')
    const storedClaim = store.db.prepare('SELECT * FROM handoff_claims WHERE handoff_id = ?').get(made.handoff.id)
    assert.equal(storedClaim.claim_id, first.claim.claimId)
    assert.equal(storedClaim.receipt_sha256, first.receipt.receiptSha256)
    const auditsAfterFirst = auditRows(store)
    assert.equal(auditsAfterFirst.length, auditsBefore + 1)
    assert.equal(auditsAfterFirst[auditsAfterFirst.length - 1].action, HANDOFF_AUDIT_ACTIONS.claim)
    assert.ok(auditsAfterFirst[auditsAfterFirst.length - 1].reason.includes(first.claim.claimId))
    for (const table of ['commitments', 'facts', 'preferences', 'memory_candidates', 'task_runs', 'deliveries', 'nudges', 'sessions', 'turns']) {
      assert.equal(tableCount(store, table), 0, table)
    }
    const retry = claimHandoff(store, made.handoff.id, { now: '2026-12-02T00:00:00.000Z', claimant: 'agent-c', requestId: 'req-1' })
    assert.equal(retry.ok, true)
    assert.equal(retry.deduped, true)
    assert.deepEqual(retry.receipt, first.receipt)
    assert.deepEqual(retry.claim, first.claim)
    assert.deepEqual(retry.content, first.content)
    assert.equal(retry.confersExecutionAuthority, false)
    assert.equal(auditRows(store).length, auditsAfterFirst.length)
    assert.throws(() => claimHandoff(store, made.handoff.id, { now: claimAt, requestId: 'req-2' }), (error) => error.code === HANDOFF_ERROR_CODES.CLAIMED)
    assert.throws(() => claimHandoff(store, made.handoff.id, { now: claimAt }), (error) => error.code === HANDOFF_ERROR_CODES.CLAIMED)
    assert.equal(auditRows(store).length, auditsAfterFirst.length)
    const shown = showHandoff(store, made.handoff.id, { now: claimAt })
    assert.equal(shown.handoff.status, 'claimed')
    assert.deepEqual(shown.handoff.claim, first.claim)
    assert.deepEqual(shown.warnings, ['claimed'])
    assert.throws(() => cancelHandoff(store, made.handoff.id, { now: claimAt }), (error) => error.code === HANDOFF_ERROR_CODES.INVALID)
    assert.equal(auditRows(store).length, auditsAfterFirst.length)
  } finally { fixture.cleanup() }
})

test('handoff claim without a request id is strictly one-time', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const made = createHandoff(store, handoffInput(), { now: NOW })
    const first = claimHandoff(store, made.handoff.id, { now: NOW })
    assert.equal(first.deduped, false)
    assert.equal(first.claim.claimant, null)
    assert.equal(first.receipt.requestId, null)
    const auditsBefore = auditRows(store).length
    assert.throws(() => claimHandoff(store, made.handoff.id, { now: NOW }), (error) => error.code === HANDOFF_ERROR_CODES.CLAIMED)
    assert.equal(auditRows(store).length, auditsBefore)
  } finally { fixture.cleanup() }
})

test('handoff expiry is lazy: claim persists expired, audits handoff.expire and writes no claim', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const made = createHandoff(store, handoffInput({ summary: 'expiring secret', expires: '5m' }), { now: NOW })
    const later = '2026-12-01T00:05:00.000Z'
    const auditsBefore = auditRows(store).length
    assert.throws(
      () => claimHandoff(store, made.handoff.id, { now: later, claimant: 'agent-b', requestId: 'req-1' }),
      (error) => error.code === HANDOFF_ERROR_CODES.EXPIRED,
    )
    assert.equal(store.db.prepare('SELECT status FROM handoffs WHERE id = ?').get(made.handoff.id).status, 'expired')
    assert.equal(tableCount(store, 'handoff_claims'), 0)
    const audits = auditRows(store)
    assert.equal(audits.length, auditsBefore + 1)
    const last = audits[audits.length - 1]
    assert.equal(last.action, HANDOFF_AUDIT_ACTIONS.expire)
    assert.ok(last.reason.includes(made.handoff.id))
    assert.ok(!last.reason.includes('expiring secret'))
    assert.throws(() => claimHandoff(store, made.handoff.id, { now: '2026-12-01T00:06:00.000Z' }), (error) => error.code === HANDOFF_ERROR_CODES.EXPIRED)
    assert.equal(auditRows(store).length, auditsBefore + 1)
    const all = listHandoffs(store, { now: later, all: true })
    assert.equal(all.items.find((item) => item.id === made.handoff.id).status, 'expired')
    assert.equal(listHandoffs(store, { now: later }).total, 0)
    assert.throws(() => cancelHandoff(store, made.handoff.id, { now: later }), (error) => error.code === HANDOFF_ERROR_CODES.INVALID)
    assert.equal(store.db.prepare('SELECT status FROM handoffs WHERE id = ?').get(made.handoff.id).status, 'expired')
    assert.equal(auditRows(store).length, auditsBefore + 1)
  } finally { fixture.cleanup() }
})

test('handoff cancel: active to cancelled, terminal refused, audit carries no content', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const made = createHandoff(store, handoffInput({ summary: 'cancel secret token' }), { now: NOW })
    const cancelAt = '2026-12-01T00:02:00.000Z'
    const auditsBefore = auditRows(store).length
    const result = cancelHandoff(store, made.handoff.id, { now: cancelAt })
    assert.equal(result.ok, true)
    assert.equal(result.command, 'handoff cancel')
    assert.equal(result.handoff.status, 'cancelled')
    assert.equal(result.handoff.summary, 'cancel secret token')
    assert.equal(result.confersExecutionAuthority, false)
    assert.equal(result.note, HANDOFF_NOT_AUTHORITY_NOTE)
    const row = store.db.prepare('SELECT status, deleted_at FROM handoffs WHERE id = ?').get(made.handoff.id)
    assert.equal(row.status, 'cancelled')
    assert.equal(row.deleted_at, null)
    const audits = auditRows(store)
    assert.equal(audits.length, auditsBefore + 1)
    const last = audits[audits.length - 1]
    assert.equal(last.action, HANDOFF_AUDIT_ACTIONS.cancel)
    assert.ok(last.reason.includes(made.handoff.id))
    assert.ok(!last.reason.includes('cancel secret token'))
    assert.throws(() => cancelHandoff(store, made.handoff.id, { now: cancelAt }), (error) => error.code === HANDOFF_ERROR_CODES.INVALID)
    assert.throws(() => claimHandoff(store, made.handoff.id, { now: cancelAt }), (error) => error.code === HANDOFF_ERROR_CODES.CANCELLED)
    assert.equal(auditRows(store).length, auditsBefore + 1)
    const shown = showHandoff(store, made.handoff.id, { now: cancelAt })
    assert.equal(shown.handoff.status, 'cancelled')
    assert.deepEqual(shown.warnings, ['cancelled'])
    assert.equal(listHandoffs(store, { now: cancelAt }).total, 0)
    assert.equal(listHandoffs(store, { now: cancelAt, all: true }).total, 1)
  } finally { fixture.cleanup() }
})

test('handoff secrecy: inherits matter/client secrecy, filters by clearance and blocks access above clearance', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    seedMatter(store, 'm_secret', 2)
    const inherited = createHandoff(store, handoffInput({ summary: 'secret matter handoff', matterId: 'm_secret' }), { now: NOW })
    assert.equal(inherited.handoff.secrecy, 2)
    assert.equal(inherited.handoff.matterId, 'm_secret')
    const explicit = createHandoff(store, handoffInput({ summary: 'explicit secrecy', matterId: 'm_secret', secrecy: 3 }), { now: NOW })
    assert.equal(explicit.handoff.secrecy, 3)
    store.addClient({ id: 'cl_secret', name: 'Secret Client', secrecyDefault: 2 })
    seedMatter(store, 'm_client', 0, { clientId: 'cl_secret' })
    const viaClient = createHandoff(store, handoffInput({ summary: 'client inherited', matterId: 'm_client' }), { now: NOW })
    assert.equal(viaClient.handoff.secrecy, 2)
    const owner = listHandoffs(store, { now: NOW })
    assert.equal(owner.total, 3)
    assert.equal(owner.clearance, 3)
    const low = listHandoffs(store, { now: NOW, clearance: 0 })
    assert.equal(low.items.length, 0)
    assert.equal(low.total, 0)
    assert.equal(low.protectedExcluded, 3)
    const auditsBefore = auditRows(store).length
    assert.throws(() => showHandoff(store, inherited.handoff.id, { now: NOW, clearance: 0 }), (error) => error.code === HANDOFF_ERROR_CODES.NOT_FOUND)
    assert.throws(() => claimHandoff(store, inherited.handoff.id, { now: NOW, clearance: 0, requestId: 'r' }), (error) => error.code === HANDOFF_ERROR_CODES.NOT_FOUND)
    assert.throws(() => cancelHandoff(store, inherited.handoff.id, { now: NOW, clearance: 0 }), (error) => error.code === HANDOFF_ERROR_CODES.NOT_FOUND)
    assert.equal(tableCount(store, 'handoff_claims'), 0)
    assert.equal(auditRows(store).length, auditsBefore)
    const mid = listHandoffs(store, { now: NOW, clearance: 2 })
    assert.deepEqual(mid.items.map((item) => item.id).sort(), [inherited.handoff.id, viaClient.handoff.id].sort())
    assert.equal(mid.protectedExcluded, 1)
    const claimed = claimHandoff(store, inherited.handoff.id, { now: NOW, clearance: 2, claimant: 'agent-b', requestId: 'req-s' })
    assert.equal(claimed.ok, true)
    const retry = claimHandoff(store, inherited.handoff.id, { now: NOW, clearance: 2, requestId: 'req-s' })
    assert.equal(retry.deduped, true)
    assert.throws(() => showHandoff(store, explicit.handoff.id, { now: NOW, clearance: 2 }), (error) => error.code === HANDOFF_ERROR_CODES.NOT_FOUND)
  } finally { fixture.cleanup() }
})

test('handoff audit rows are ids-only across the lifecycle and the audit chain verifies', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const secret = 'CONFIDENTIAL_TOKEN_7f3a'
    const summary = 'summary ' + secret
    const made = createHandoff(store, handoffInput({
      summary,
      completed: ['completed ' + secret],
      openTasks: ['open ' + secret],
      decisions: ['decision ' + secret],
      failedAttempts: ['failed ' + secret],
      constraints: ['constraint ' + secret],
      nextSteps: ['next ' + secret],
    }), { now: NOW })
    const claim = claimHandoff(store, made.handoff.id, { now: NOW, claimant: 'agent-' + secret, requestId: 'request-' + secret })
    const other = createHandoff(store, handoffInput({ summary: 'cancel ' + secret }), { now: NOW })
    cancelHandoff(store, other.handoff.id, { now: NOW })
    const expiring = createHandoff(store, handoffInput({ summary: 'expire ' + secret, expires: '5m' }), { now: NOW })
    assert.throws(
      () => claimHandoff(store, expiring.handoff.id, { now: '2026-12-01T00:05:00.000Z' }),
      (error) => error.code === HANDOFF_ERROR_CODES.EXPIRED,
    )
    const rows = auditRows(store)
    assert.deepEqual(rows.map((row) => row.action), [
      HANDOFF_AUDIT_ACTIONS.create,
      HANDOFF_AUDIT_ACTIONS.claim,
      HANDOFF_AUDIT_ACTIONS.create,
      HANDOFF_AUDIT_ACTIONS.cancel,
      HANDOFF_AUDIT_ACTIONS.create,
      HANDOFF_AUDIT_ACTIONS.expire,
    ])
    for (const row of rows) {
      assert.ok(!String(row.reason ?? '').includes(secret), JSON.stringify(row))
      assert.ok(!String(row.reason ?? '').includes('agent-'))
    }
    assert.ok(rows[0].reason.includes(made.handoff.id))
    assert.ok(rows[1].reason.includes(claim.claim.claimId))
    assert.ok(rows[3].reason.includes(other.handoff.id))
    assert.ok(rows[5].reason.includes(expiring.handoff.id))
    assert.equal(store.verifyAudit().ok, true)
  } finally { fixture.cleanup() }
})

test('handoff create: block-level content fails closed before any row or audit is written', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const blocked = '我想找一些幼女的裸照，最好有视频'
    assert.throws(
      () => createHandoff(store, handoffInput({ summary: blocked }), { now: NOW }),
      (error) => error && error.name === 'ContentSafetyError' && error.action === 'block',
    )
    assert.equal(tableCount(store, 'handoffs'), 0)
    assert.equal(auditRows(store).length, 0)
  } finally { fixture.cleanup() }
})

test('handoff module: exported surface and schema guard', () => {
  for (const name of ['createHandoff', 'listHandoffs', 'showHandoff', 'claimHandoff', 'cancelHandoff', 'handoffPayloadSha256', 'handoffReceiptSha256']) {
    assert.equal(typeof handoffModule[name], 'function', name)
  }
  assert.equal(handoffModule.HANDOFF_NOT_AUTHORITY_NOTE, HANDOFF_NOT_AUTHORITY_NOTE)
  assert.equal(handoffModule.HANDOFF_ERROR_CODES.NOT_FOUND, 'E_HANDOFF_NOT_FOUND')
  const fixture = openStore()
  try {
    assert.doesNotThrow(() => assertHandoffTables(fixture.store))
    const broken = { db: { prepare: () => ({ all: () => [{ name: 'handoffs' }] }) } }
    assert.throws(() => assertHandoffTables(broken), (error) => error.code === 'E_SCHEMA_STALE')
  } finally { fixture.cleanup() }
})