/**
 * Tests for lib/disclosures.js (read-only local disclosure issuance view).
 *
 * Each test uses a mktemp ADVISERS_HOME directory and a throwaway SqliteStore;
 * the real ~/.advisers is never opened or touched. No network, no model call.
 * Rows are written via the real contextPackAuditRow()/appendAudit() path (and
 * one real createContextPack() run) so the parser is exercised against the
 * exact audit reason format `context-pack create` emits.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { SqliteStore, openReadStore } from '../lib/sqlite.js'
import {
  CONTEXT_PACK_ITEM_VERIFICATION_BASIS,
  contextPackAuditRow,
  createContextPack,
} from '../lib/context-pack.js'
import {
  DISCLOSURE_AUDIT_ACTION,
  DISCLOSURE_LIST_ALL_MAX,
  DISCLOSURE_LIST_LIMIT_DEFAULT,
  DISCLOSURE_LIST_LIMIT_MAX,
  DISCLOSURE_LIST_ORDER,
  listDisclosures,
  parseDisclosureReason,
} from '../lib/disclosures.js'

const NOW = '2026-11-01T00:00:00.000Z'
const FIXED = Date.parse('2026-11-22T00:00:00Z')

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'advisers-disclosures-'))
  const previousHome = process.env.ADVISERS_HOME
  process.env.ADVISERS_HOME = root
  const store = new SqliteStore(join(root, 'state.db'))
  return {
    root,
    store,
    dbPath: join(root, 'state.db'),
    close() {
      try { store.close() } catch {}
      rmSync(root, { recursive: true, force: true })
      if (previousHome === undefined) delete process.env.ADVISERS_HOME
      else process.env.ADVISERS_HOME = previousHome
    },
  }
}

function sha256(label) {
  return createHash('sha256').update(label).digest('hex')
}

/** Append one real context_pack.create audit row; returns its receipt + reason. */
function appendDisclosure(store, { subject, purpose = 'external-review', items = 1, label, recipient = { name: 'Recipient A', email: 'a@example.com' } }) {
  const manifestDigest = sha256('manifest:' + label)
  const row = contextPackAuditRow({ subject, purpose, itemCount: items, manifestDigest, recipient })
  store.appendAudit(row)
  return { row, manifestDigest, recipientHash: row.recipientHash, subject, purpose, items }
}

function parsedOf(row) {
  return parseDisclosureReason(row.reason)
}

function seedRealPack(store) {
  const wang = store.addClient({ name: '王工' })
  store.mutate(() => store.insertMatter({
    id: 'm_web', title: '官网改版', status: 'active', domain: 'general', secrecy: 0,
    participants: [], deadlines: [], openQuestions: [], createdAt: NOW, updatedAt: NOW, clientId: wang.id,
  }))
  store.mutate(() => store.db.prepare('INSERT INTO turns(id, conversation_id, seq, role, content, created_at) VALUES(?,?,?,?,?,?)')
    .run('turn9', 'conv1', 1, 'user', '周五前发报价单', NOW))
  store.mutate(() => store.insertCommitment({
    id: 'cm_quote', matterId: 'm_web', debtor: 'user', creditor: 'third:wang', action: '发报价单',
    timezone: 'Asia/Shanghai', status: 'open', capability: 'none', createdAt: NOW,
    evidence: [{ sessionId: 'conv1', turnId: 'turn9', quote: '周五前发报价单' }],
  }))
  return wang
}

test('parseDisclosureReason parses the audit reason and rejects malformed or leaking rows', () => {
  const manifestDigest = sha256('manifest:parse')
  const row = contextPackAuditRow({
    subject: { kind: 'client', id: 'cl_wang' },
    purpose: 'external-review',
    itemCount: 3,
    manifestDigest,
    recipient: { name: 'Claude Code', email: 'claude@example.com' },
  })
  const parsed = parseDisclosureReason(row.reason)
  assert.deepEqual(parsed, {
    subjectKind: 'client',
    subjectId: 'cl_wang',
    purpose: 'external-review',
    items: 3,
    manifestDigest,
    recipientHash: row.recipientHash,
  })
  assert.equal(JSON.stringify(parsed).includes('Claude Code'), false)
  assert.equal(JSON.stringify(parsed).includes('claude@example.com'), false)

  const badReasons = [
    null,
    undefined,
    0,
    {},
    '',
    row.reason.replace('items=3', 'items=x'),
    row.reason.replace('items=3', 'items=-1'),
    row.reason.replace('manifestDigest=', 'manifestDigest=0').replace(/0[0-9a-f]{63} /, 'short '),
    row.reason.replace('recipientHash=', 'recipientHash=X'),
    row.reason.toUpperCase(),
    row.reason.replace('subject=client', 'subject=project'),
    row.reason.replace('subject=client:cl_wang ', 'subject=client:cl_wang  '),
    row.reason.replace('purpose=external-review', 'purpose='),
    row.reason + ' recipient=Claude Code <claude@example.com>',
    row.reason + '\nrecipient=Claude Code <claude@example.com>',
    row.reason.slice(0, 120),
  ]
  for (const bad of badReasons) {
    assert.equal(parseDisclosureReason(bad), null, 'must reject: ' + JSON.stringify(bad))
  }
})

test('disclosures ls lists context_pack.create rows newest first, ignoring other actions and allowed=false rows', () => {
  const env = setup()
  try {
    const { store } = env
    store.appendAudit({ actor: 'local', action: 'client.add', allowed: true, reason: 'cl_x' })
    const one = appendDisclosure(store, { subject: { kind: 'client', id: 'cl_a' }, purpose: 'client-delivery', items: 1, label: 'one' })
    store.appendAudit({ actor: 'local', action: 'context_pack.verify', allowed: true, reason: 'pack dir' })
    const two = appendDisclosure(store, { subject: { kind: 'matter', id: 'm_1' }, purpose: 'handoff', items: 2, label: 'two' })
    const three = appendDisclosure(store, { subject: { kind: 'client', id: 'cl_a' }, purpose: 'external-review', items: 3, label: 'three' })
    const refused = contextPackAuditRow({
      subject: { kind: 'client', id: 'cl_a' }, purpose: 'handoff', itemCount: 1,
      manifestDigest: sha256('manifest:refused'), recipient: { name: 'Refused', email: 'refused@example.com' },
    })
    store.appendAudit({ ...refused, allowed: false })
    store.appendAudit({ actor: 'local', action: 'context_pack.create', allowed: true, reason: null })

    const result = listDisclosures(store)
    assert.equal(result.ok, true)
    assert.equal(result.command, 'disclosures ls')
    assert.equal(result.total, 3)
    assert.equal(result.truncated, false)
    assert.equal(result.limit, DISCLOSURE_LIST_LIMIT_DEFAULT)
    assert.equal(result.order, DISCLOSURE_LIST_ORDER)
    assert.equal(result.order, 'newest-first')
    assert.equal(result.skipped, 1, 'the null-reason context_pack.create row is skipped')
    assert.equal(result.warnings.length, 1)
    assert.match(result.warnings[0], /skipped 1 context_pack\.create audit row\(s\) with an unparseable reason/)
    assert.deepEqual(result.items.map((item) => item.manifestDigest), [three.manifestDigest, two.manifestDigest, one.manifestDigest])

    assert.deepEqual(Object.keys(result.items[0]).sort(), [
      'actor', 'at', 'items', 'manifestDigest', 'purpose', 'recipientHash', 'subjectId', 'subjectKind',
    ])
    assert.equal(result.items[0].actor, 'local')
    assert.equal(result.items[0].subjectKind, 'client')
    assert.equal(result.items[0].subjectId, 'cl_a')
    assert.equal(result.items[0].purpose, 'external-review')
    assert.equal(result.items[0].items, 3)
    assert.equal(result.items[0].recipientHash, three.recipientHash)
    assert.equal(result.items[1].subjectKind, 'matter')
    assert.equal(result.items[1].subjectId, 'm_1')
    assert.match(result.items[0].at, /^\d{4}-\d{2}-\d{2}T/)
  } finally { env.close() }
})

test('disclosures ls filters by subject before parsing/counting and limits/truncates deterministically', () => {
  const env = setup()
  try {
    const { store } = env
    const a1 = appendDisclosure(store, { subject: { kind: 'client', id: 'cl_a' }, label: 'a1' })
    const b1 = appendDisclosure(store, { subject: { kind: 'client', id: 'cl_b' }, label: 'b1' })
    const a2 = appendDisclosure(store, { subject: { kind: 'client', id: 'cl_a' }, label: 'a2' })
    const ab1 = appendDisclosure(store, { subject: { kind: 'client', id: 'cl_ab' }, label: 'ab1' })
    appendDisclosure(store, { subject: { kind: 'client', id: 'cl_a' }, label: 'a3' })
    const m1 = appendDisclosure(store, { subject: { kind: 'matter', id: 'm_1' }, label: 'm1' })
    // Malformed rows: only the one under the filtered subject is scanned/skipped.
    store.appendAudit({
      actor: 'local', action: DISCLOSURE_AUDIT_ACTION, allowed: true,
      reason: 'subject=client:cl_a purpose=external-review items=bad manifestDigest=00 recipientHash=00',
    })
    store.appendAudit({
      actor: 'local', action: DISCLOSURE_AUDIT_ACTION, allowed: true,
      reason: 'subject=client:cl_b purpose=external-review items=bad manifestDigest=00 recipientHash=00',
    })

    const all = listDisclosures(store)
    assert.equal(all.total, 6)
    assert.equal(all.skipped, 2)
    assert.equal(all.items.length, 6)
    assert.equal(all.truncated, false)

    const page = listDisclosures(store, { limit: 2 })
    assert.equal(page.limit, 2)
    assert.equal(page.total, 6)
    assert.equal(page.items.length, 2)
    assert.equal(page.truncated, true)
    assert.deepEqual(page.items.map((item) => item.manifestDigest), [m1.manifestDigest, sha256('manifest:a3')])

    const clamped = listDisclosures(store, { limit: 99999 })
    assert.equal(clamped.limit, DISCLOSURE_LIST_LIMIT_MAX)
    assert.equal(clamped.truncated, false)
    for (const invalid of [0, -1, 'nonsense', null]) {
      const fallback = listDisclosures(store, { limit: invalid })
      assert.equal(fallback.limit, DISCLOSURE_LIST_LIMIT_DEFAULT)
    }

    const filtered = listDisclosures(store, { subject: 'client:cl_a' })
    assert.equal(filtered.total, 3)
    assert.equal(filtered.skipped, 1, 'a malformed row for another subject is not scanned')
    assert.equal(filtered.items.length, 3)
    assert.ok(filtered.items.every((item) => item.subjectKind === 'client' && item.subjectId === 'cl_a'))
    assert.deepEqual(filtered.items.map((item) => item.manifestDigest), [
      sha256('manifest:a3'), a2.manifestDigest, a1.manifestDigest,
    ])

    const notPrefix = listDisclosures(store, { subject: 'client:cl_a' })
    assert.equal(notPrefix.items.some((item) => item.subjectId === 'cl_ab'), false)
    const ab = listDisclosures(store, { subject: 'client:cl_ab' })
    assert.equal(ab.total, 1)
    assert.equal(ab.items[0].manifestDigest, ab1.manifestDigest)
    const b = listDisclosures(store, { subject: 'client:cl_b' })
    assert.equal(b.total, 1)
    assert.equal(b.skipped, 1)
    assert.equal(b.items[0].manifestDigest, b1.manifestDigest)

    const objectFilter = listDisclosures(store, { subject: { kind: 'matter', id: 'm_1' } })
    assert.equal(objectFilter.total, 1)
    assert.equal(objectFilter.items[0].manifestDigest, m1.manifestDigest)
    const trimmed = listDisclosures(store, { subject: '  CLIENT:cl_a  ' })
    assert.equal(trimmed.total, 3)

    const allPage = listDisclosures(store, { limit: 2, all: true })
    assert.equal(allPage.limit, DISCLOSURE_LIST_ALL_MAX)
    assert.equal(allPage.items.length, 6)
    assert.equal(allPage.total, 6)
    assert.equal(allPage.truncated, false)

    assert.throws(() => listDisclosures(store, { subject: 'project:p_1' }), (error) => error.code === 'E_USAGE')
    assert.throws(() => listDisclosures(store, { subject: 'client:' }), (error) => error.code === 'E_USAGE')
    assert.throws(() => listDisclosures(null), TypeError)
    assert.throws(() => listDisclosures({}), TypeError)
  } finally { env.close() }
})

test('corrupt rows are skipped with a bounded warning that never echoes the raw reason or recipient', () => {
  const env = setup()
  try {
    const { store } = env
    const valid = appendDisclosure(store, {
      subject: { kind: 'client', id: 'cl_secret' },
      label: 'valid',
      recipient: { name: 'Secret Recipient', email: 'secret.recipient@example.com' },
    })
    const leakyReason = 'subject=client:cl_secret purpose=external-review items=1 manifestDigest='
      + 'a'.repeat(64) + ' recipientHash=' + 'b'.repeat(64)
      + ' recipient=Leaky Person <leak.person@example.com>'
    store.appendAudit({ actor: 'local', action: DISCLOSURE_AUDIT_ACTION, allowed: true, reason: leakyReason })
    store.appendAudit({ actor: 'local', action: DISCLOSURE_AUDIT_ACTION, allowed: true, reason: 'subject=client:cl_secret purpose=handoff items=1' })
    for (let i = 0; i < 25; i += 1) {
      store.appendAudit({ actor: 'local', action: DISCLOSURE_AUDIT_ACTION, allowed: true, reason: 'malformed row ' + i })
    }

    const result = listDisclosures(store)
    assert.equal(result.ok, true)
    assert.equal(result.total, 1)
    assert.equal(result.skipped, 27)
    assert.equal(result.warnings.length, 1)
    assert.match(result.warnings[0], /skipped 27 context_pack\.create audit row\(s\)/)
    assert.match(result.warnings[0], /seq \d+/)
    assert.match(result.warnings[0], /\.\.\.\)$/, 'the seq list is bounded with an ellipsis')
    const blob = JSON.stringify(result)
    for (const secret of ['Leaky Person', 'leak.person@example.com', 'Secret Recipient', 'secret.recipient@example.com', 'malformed row']) {
      assert.equal(blob.includes(secret), false, 'result must not contain ' + secret)
    }
    assert.equal(result.warnings[0].includes('recipient='), false)
    assert.equal(Object.hasOwn(result.items[0], 'reason'), false)
    assert.equal(result.items[0].recipientHash, valid.recipientHash)
  } finally { env.close() }
})

test('real context-pack create rows are listed through the read-only store without recipient names', () => {
  const env = setup()
  try {
    const wang = seedRealPack(env.store)
    const out = join(env.root, 'pack')
    const created = createContextPack({
      store: env.store,
      subject: 'client:' + wang.id,
      ids: 'cm_quote',
      recipient: { name: 'Claude Code', email: 'claude@example.com' },
      purpose: 'external-review',
      out,
      now: FIXED,
    })
    assert.equal(created.ok, true, JSON.stringify(created.errors ?? null))
    assert.equal(created.audit.action, 'context_pack.create')

    const countBefore = env.store.db.prepare('SELECT COUNT(*) AS n FROM audit').get().n
    const readOnly = openReadStore(env.dbPath)
    let result
    try {
      result = listDisclosures(readOnly, { subject: 'client:' + wang.id })
    } finally {
      try { readOnly.close() } catch {}
    }
    assert.equal(result.ok, true)
    assert.equal(result.total, 1)
    assert.equal(result.truncated, false)
    assert.equal(result.skipped, 0)
    assert.deepEqual(result.warnings, [])
    const item = result.items[0]
    assert.equal(item.subjectKind, 'client')
    assert.equal(item.subjectId, wang.id)
    assert.equal(item.purpose, 'external-review')
    assert.equal(item.items, 1)
    assert.equal(item.manifestDigest, created.manifestDigest)
    assert.equal(item.recipientHash, created.audit.recipientHash)
    assert.equal(item.actor, 'local')
    assert.match(item.at, /^\d{4}-\d{2}-\d{2}T/)
    assert.equal(env.store.db.prepare('SELECT COUNT(*) AS n FROM audit').get().n, countBefore)
    const blob = JSON.stringify(result)
    for (const secret of ['王工', 'Claude Code', 'claude@example.com']) {
      assert.equal(blob.includes(secret), false, 'the view must not expose ' + secret)
    }
  } finally { env.close() }
})

test('empty audit yields an empty disclosures page', () => {
  const env = setup()
  try {
    assert.deepEqual(listDisclosures(env.store), {
      ok: true,
      command: 'disclosures ls',
      items: [],
      total: 0,
      truncated: false,
      limit: DISCLOSURE_LIST_LIMIT_DEFAULT,
      order: DISCLOSURE_LIST_ORDER,
      skipped: 0,
      warnings: [],
    })
  } finally { env.close() }
})
