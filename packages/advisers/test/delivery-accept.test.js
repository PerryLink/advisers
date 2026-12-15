/**
 * Tests for lib/delivery-accept.js (schema v23 reserved acceptance columns).
 *
 * Every store lives under a fresh mktemp directory (and ADVISERS_HOME is pointed
 * at that temp root for the duration of the test), so the real ~/.advisers is
 * never opened or modified. No network, no CLI, no schema change.
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { SqliteStore } from '../lib/sqlite.js'
import {
  DELIVERY_ACCEPT_ACTION,
  DELIVERY_ACCEPT_COMMAND,
  DELIVERY_ACCEPT_DISCLAIMER,
  DELIVERY_ACCEPT_LIMITS,
  DELIVERY_ACCEPT_METHODS,
  acceptDelivery,
  deliveryAccept,
  getDeliveryAcceptance,
  listDeliveryAcceptances,
} from '../lib/delivery-accept.js'
import deliveryAcceptDefault from '../lib/delivery-accept.js'

const NOW = '2026-11-22T02:00:00.000Z'
const LATER = '2026-11-22T03:30:00.000Z'
const FILES = [{ path: 'deliveries/x/quote.docx', name: 'quote.docx', size: 12, sha256: 'a'.repeat(64) }]

function openStore() {
  const root = mkdtempSync(join(tmpdir(), 'advisers-delivery-accept-'))
  const previousHome = process.env.ADVISERS_HOME
  process.env.ADVISERS_HOME = root
  const store = new SqliteStore(join(root, 'state.db'))
  return {
    root,
    store,
    dbPath: join(root, 'state.db'),
    cleanup() {
      try { store.close() } catch {}
      if (!root.startsWith(tmpdir())) throw new Error('refusing to remove non-temp path: ' + root)
      try { rmSync(root, { recursive: true, force: true }) } catch {}
      if (previousHome === undefined) delete process.env.ADVISERS_HOME
      else process.env.ADVISERS_HOME = previousHome
    },
  }
}

function seedDelivery(store, { matterId = 'matter_1', title = 'Quarterly quote', tool = 'template:quote', files = FILES } = {}) {
  let id
  store.mutate(() => {
    id = store.addDelivery({ matterId, conversationId: 'conv_1', files, tool, title })
  })
  return id
}

function auditRows(store) {
  return store.db.prepare('SELECT seq, actor, action, allowed, reason FROM audit ORDER BY seq').all()
}

function rawAcceptance(store, deliveryId) {
  return store.db.prepare('SELECT accepted_at, accepted_by, accept_method, accept_evidence_ref FROM deliveries WHERE id = ?').get(deliveryId)
}

function assertCode(fn, code) {
  assert.throws(fn, (error) => {
    assert.equal(error.code, code, 'expected ' + code + ', got ' + error.code + ': ' + error.message)
    return true
  })
}

test('acceptDelivery: writes the four v23 columns, returns the updated row and one ids-only audit row', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const id = seedDelivery(store)
    const acceptedBy = '王工 <wang@example.com>'
    const evidenceRef = '<CAF123@mail.example>'
    const result = acceptDelivery(store, { deliveryId: id, acceptedBy, method: 'email', evidenceRef, now: NOW })
    assert.equal(result.ok, true)
    assert.equal(result.command, 'deliveries accept')
    assert.deepEqual(result.acceptance, {
      deliveryId: id,
      acceptedAt: NOW,
      acceptedBy,
      method: 'email',
      evidenceRef,
    })
    assert.equal(result.delivery.id, id)
    assert.equal(result.delivery.title, 'Quarterly quote')
    assert.deepEqual(result.delivery.files, FILES)
    assert.equal(result.delivery.acceptedAt, NOW)
    assert.equal(result.delivery.acceptedBy, acceptedBy)
    assert.equal(result.delivery.acceptMethod, 'email')
    assert.equal(result.delivery.acceptEvidenceRef, evidenceRef)
    assert.deepEqual({ ...rawAcceptance(store, id) }, {
      accepted_at: NOW,
      accepted_by: acceptedBy,
      accept_method: 'email',
      accept_evidence_ref: evidenceRef,
    })
    const rows = auditRows(store)
    assert.equal(rows.length, 1, 'one acceptance writes exactly one audit row')
    assert.equal(rows[0].actor, 'local')
    assert.equal(rows[0].action, DELIVERY_ACCEPT_ACTION)
    assert.equal(rows[0].action, 'delivery.accept')
    assert.equal(Boolean(rows[0].allowed), true)
    assert.equal(rows[0].reason, id + ' method=email')
    const auditText = JSON.stringify(rows[0])
    for (const secret of [acceptedBy, evidenceRef, 'wang@example.com', 'Quarterly quote', 'quote.docx']) {
      assert.equal(auditText.includes(secret), false, 'audit row must not contain ' + secret)
    }
    assert.equal(store.verifyAudit().ok, true, 'audit hash chain stays valid')
  } finally {
    fixture.cleanup()
  }
})

test('acceptDelivery: now defaults to the current UTC ISO instant', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const id = seedDelivery(store)
    const before = Date.now()
    const result = acceptDelivery(store, { deliveryId: id, acceptedBy: 'Client', method: 'manual', evidenceRef: 'phone call 2026-11-22' })
    const after = Date.now()
    const acceptedMs = Date.parse(result.acceptance.acceptedAt)
    assert.equal(Number.isFinite(acceptedMs), true)
    assert.equal(acceptedMs >= before && acceptedMs <= after, true)
    assert.equal(result.delivery.acceptedAt, result.acceptance.acceptedAt)
  } finally {
    fixture.cleanup()
  }
})

test('acceptDelivery: unknown delivery fails with E_DELIVERY_NOT_FOUND and writes nothing', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    seedDelivery(store)
    assertCode(() => acceptDelivery(store, { deliveryId: 'del_missing', acceptedBy: 'Client', method: 'email', evidenceRef: '<x@example>', now: NOW }), 'E_DELIVERY_NOT_FOUND')
    assertCode(() => getDeliveryAcceptance(store, 'del_missing'), 'E_DELIVERY_NOT_FOUND')
    assert.equal(auditRows(store).length, 0)
    assert.equal(store.countDeliveries(), 1)
  } finally {
    fixture.cleanup()
  }
})

test('acceptDelivery: illegal method and invalid evidenceRef/acceptedBy/now fail closed', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const id = seedDelivery(store)
    const base = { deliveryId: id, acceptedBy: 'Client', method: 'email', evidenceRef: '<msg@example>', now: NOW }
    const cases = [
      { method: 'fax' },
      { method: 'EMAIL' },
      { method: '' },
      { method: 42 },
      { method: null },
      { evidenceRef: 123 },
      { evidenceRef: '' },
      { evidenceRef: 'x'.repeat(DELIVERY_ACCEPT_LIMITS.evidenceRef + 1) },
      { evidenceRef: '<msg>\nsecond line' },
      { evidenceRef: '/tmp/scan.pdf' },
      { evidenceRef: 'C:\\scan.pdf' },
      { acceptedBy: 42 },
      { acceptedBy: '' },
      { acceptedBy: 'a\nb' },
      { acceptedBy: 'a'.repeat(DELIVERY_ACCEPT_LIMITS.acceptedBy + 1) },
      { now: 'not-a-date' },
    ]
    for (const override of cases) {
      assertCode(() => acceptDelivery(store, { ...base, ...override }), 'E_DELIVERY_INVALID')
    }
    assertCode(() => acceptDelivery(store, null), 'E_DELIVERY_INVALID')
    assert.deepEqual({ ...rawAcceptance(store, id) }, {
      accepted_at: null,
      accepted_by: null,
      accept_method: null,
      accept_evidence_ref: null,
    })
    assert.equal(auditRows(store).length, 0)
  } finally {
    fixture.cleanup()
  }
})

test('acceptDelivery: an existing acceptance is never overwritten (same or different values)', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const id = seedDelivery(store)
    const first = { deliveryId: id, acceptedBy: 'Client A', method: 'email', evidenceRef: '<first@example>', now: NOW }
    acceptDelivery(store, first)
    assertCode(() => acceptDelivery(store, first), 'E_DELIVERY_ALREADY_ACCEPTED')
    assertCode(() => acceptDelivery(store, { deliveryId: id, acceptedBy: 'Client B', method: 'scan', evidenceRef: 'b'.repeat(64), now: LATER }), 'E_DELIVERY_ALREADY_ACCEPTED')
    assert.deepEqual({ ...rawAcceptance(store, id) }, {
      accepted_at: NOW,
      accepted_by: 'Client A',
      accept_method: 'email',
      accept_evidence_ref: '<first@example>',
    })
    assert.equal(auditRows(store).length, 1, 'rejected overwrites add no audit row')
    const partialId = seedDelivery(store)
    store.mutate(() => {
      store.db.prepare('UPDATE deliveries SET accepted_at = ? WHERE id = ?').run(NOW, partialId)
    })
    assertCode(() => acceptDelivery(store, { deliveryId: partialId, acceptedBy: 'Client', method: 'quote', evidenceRef: 'quoted text', now: LATER }), 'E_DELIVERY_ALREADY_ACCEPTED')
    assert.deepEqual({ ...rawAcceptance(store, partialId) }, {
      accepted_at: NOW,
      accepted_by: null,
      accept_method: null,
      accept_evidence_ref: null,
    })
  } finally {
    fixture.cleanup()
  }
})

test('acceptDelivery: an audit failure rolls the acceptance update back', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const id = seedDelivery(store)
    const original = store._appendAuditRow
    let failed = null
    store._appendAuditRow = () => { throw new Error('audit sink failed') }
    try {
      acceptDelivery(store, { deliveryId: id, acceptedBy: 'Client', method: 'email', evidenceRef: '<msg@example>', now: NOW })
    } catch (error) {
      failed = error
    } finally {
      store._appendAuditRow = original
    }
    assert.ok(failed)
    assert.match(failed.message, /audit sink failed/)
    assert.deepEqual({ ...rawAcceptance(store, id) }, {
      accepted_at: null,
      accepted_by: null,
      accept_method: null,
      accept_evidence_ref: null,
    })
    assert.equal(auditRows(store).length, 0)
  } finally {
    fixture.cleanup()
  }
})

test('getDeliveryAcceptance / listDeliveryAcceptances: read by id and scope, handle unaccepted deliveries', () => {
  const fixture = openStore()
  try {
    const { store } = fixture
    const d1 = seedDelivery(store, { matterId: 'matter_a', title: 'First' })
    const d2 = seedDelivery(store, { matterId: 'matter_a', title: 'Second' })
    const d3 = seedDelivery(store, { matterId: 'matter_b', title: 'Unaccepted' })
    acceptDelivery(store, { deliveryId: d1, acceptedBy: 'Client A', method: 'email', evidenceRef: '<a@example>', now: NOW })
    acceptDelivery(store, { deliveryId: d2, acceptedBy: 'Client B', method: 'scan', evidenceRef: 'b'.repeat(64), now: LATER })
    const auditsBeforeRead = auditRows(store).length
    const readOne = getDeliveryAcceptance(store, d1)
    assert.equal(readOne.ok, true)
    assert.equal(readOne.accepted, true)
    assert.deepEqual(readOne.acceptance, {
      deliveryId: d1,
      acceptedAt: NOW,
      acceptedBy: 'Client A',
      method: 'email',
      evidenceRef: '<a@example>',
    })
    assert.equal(readOne.delivery.id, d1)
    assert.equal(readOne.delivery.acceptMethod, 'email')
    const readUnaccepted = getDeliveryAcceptance(store, d3)
    assert.equal(readUnaccepted.ok, true)
    assert.equal(readUnaccepted.accepted, false)
    assert.equal(readUnaccepted.acceptance, null)
    assert.equal(readUnaccepted.delivery.id, d3)
    assert.equal(Object.hasOwn(readUnaccepted.delivery, 'acceptedAt'), false)
    const list = listDeliveryAcceptances(store)
    assert.equal(list.ok, true)
    assert.equal(list.count, 2)
    assert.equal(list.total, 2)
    assert.equal(list.acceptedOnly, true)
    assert.deepEqual(list.acceptances.map((entry) => entry.deliveryId), [d2, d1])
    assert.deepEqual(list.acceptances[0], {
      deliveryId: d2,
      acceptedAt: LATER,
      acceptedBy: 'Client B',
      method: 'scan',
      evidenceRef: 'b'.repeat(64),
      accepted: true,
      delivery: list.acceptances[0].delivery,
    })
    const withUnaccepted = listDeliveryAcceptances(store, { acceptedOnly: false })
    assert.equal(withUnaccepted.count, 3)
    assert.equal(withUnaccepted.total, 3)
    const unacceptedEntry = withUnaccepted.acceptances.find((entry) => entry.deliveryId === d3)
    assert.equal(unacceptedEntry.accepted, false)
    assert.equal(unacceptedEntry.acceptedAt, null)
    assert.equal(unacceptedEntry.acceptedBy, null)
    assert.equal(unacceptedEntry.method, null)
    assert.equal(unacceptedEntry.evidenceRef, null)
    const byMatter = listDeliveryAcceptances(store, { matterId: 'matter_b', acceptedOnly: false })
    assert.deepEqual(byMatter.acceptances.map((entry) => entry.deliveryId), [d3])
    assert.equal(listDeliveryAcceptances(store, { matterId: 'matter_b' }).total, 0)
    const byId = listDeliveryAcceptances(store, { deliveryId: d1 })
    assert.deepEqual(byId.acceptances.map((entry) => entry.deliveryId), [d1])
    const paged = listDeliveryAcceptances(store, { limit: 1, offset: 1 })
    assert.equal(paged.count, 1)
    assert.equal(paged.total, 2)
    assert.equal(paged.acceptances[0].deliveryId, d1)
    assert.equal(auditRows(store).length, auditsBeforeRead, 'reads never write audit rows')
  } finally {
    fixture.cleanup()
  }
})

test('read-only store: read APIs work and acceptance writes fail with E_READ_ONLY', () => {
  const fixture = openStore()
  let readOnly = null
  try {
    const { store } = fixture
    const id = seedDelivery(store)
    acceptDelivery(store, { deliveryId: id, acceptedBy: 'Client', method: 'email', evidenceRef: '<msg@example>', now: NOW })
    readOnly = new SqliteStore(fixture.dbPath, { readOnly: true })
    assert.equal(getDeliveryAcceptance(readOnly, id).accepted, true)
    assert.equal(listDeliveryAcceptances(readOnly).total, 1)
    assertCode(() => acceptDelivery(readOnly, { deliveryId: id, acceptedBy: 'Client', method: 'email', evidenceRef: '<msg@example>', now: LATER }), 'E_READ_ONLY')
    assert.equal(auditRows(store).length, 1)
  } finally {
    try { readOnly?.close() } catch {}
    fixture.cleanup()
  }
})

test('module surface: constants, enum and alias', () => {
  assert.equal(DELIVERY_ACCEPT_ACTION, 'delivery.accept')
  assert.equal(DELIVERY_ACCEPT_COMMAND, 'deliveries accept')
  assert.deepEqual([...DELIVERY_ACCEPT_METHODS], ['email', 'scan', 'quote', 'manual'])
  assert.equal(Object.isFrozen(DELIVERY_ACCEPT_METHODS), true)
  assert.match(DELIVERY_ACCEPT_DISCLAIMER, /not an electronic signature/i)
  assert.equal(deliveryAccept, acceptDelivery)
  assert.equal(deliveryAcceptDefault.acceptDelivery, acceptDelivery)
  assert.equal(deliveryAcceptDefault.getDeliveryAcceptance, getDeliveryAcceptance)
  assert.equal(deliveryAcceptDefault.listDeliveryAcceptances, listDeliveryAcceptances)
})
