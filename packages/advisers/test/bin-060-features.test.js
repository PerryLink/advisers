import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { tosEnv } from './tos-fixture.js'
import { SqliteStore } from '../lib/sqlite.js'

const bin = fileURLToPath(new URL('../bin/advisers.js', import.meta.url))
const HASH_A = 'a'.repeat(64)
const HASH_B = 'b'.repeat(64)

function setup(prefix) {
  const root = mkdtempSync(join(tmpdir(), 'advisers-060-cli-' + prefix + '-'))
  const home = join(root, 'home')
  mkdirSync(home, { recursive: true })
  return { root, home }
}
function env(home) {
  return tosEnv(home, {
    ...process.env,
    ADVISERS_HOME: home,
    ADVISERS_CORE_LOCAL: '1',
    ADVISERS_OFFICE_LOCAL: '1',
    ADVISERS_STORE: 'sqlite',
  })
}
function run(home, args) {
  return spawnSync(process.execPath, [bin, ...args], { env: env(home), encoding: 'utf8', timeout: 120000 })
}
function runJson(home, args) {
  const result = run(home, args)
  assert.equal(result.status, 0, result.stderr || result.stdout)
  return JSON.parse(result.stdout)
}

test('deliveries accept records the four columns and rejects a second acceptance', () => {
  const { root, home } = setup('accept')
  try {
    const matter = runJson(home, ['matter', 'add', '交付测试', '--json']).matter
    let deliveryId
    {
      const store = new SqliteStore(join(home, 'state.db'))
      try {
        deliveryId = store.addDelivery({
          matterId: matter.id,
          conversationId: 'local',
          files: [],
          tool: 'test',
          title: '测试交付',
        })
      } finally { store.close?.() }
    }
    const accepted = runJson(home, ['deliveries', 'accept', deliveryId, '--by', '王工', '--method', 'email', '--evidence-ref', '<acceptance@example.com>', '--json'])
    assert.equal(accepted.command, 'deliveries accept')
    assert.equal(accepted.acceptance.method, 'email')
    assert.equal(accepted.acceptance.acceptedBy, '王工')
    assert.equal(accepted.acceptance.evidenceRef, '<acceptance@example.com>')
    assert.match(accepted.acceptance.acceptedAt, /^\d{4}-\d{2}-\d{2}T/)

    const store = new SqliteStore(join(home, 'state.db'), { readOnly: true })
    try {
      const row = store.db.prepare('SELECT accepted_at, accepted_by, accept_method, accept_evidence_ref FROM deliveries WHERE id = ?').get(deliveryId)
      assert.equal(row.accept_method, 'email')
      assert.equal(row.accepted_by, '王工')
      const audit = store.listAudit(200).find((entry) => entry.action === 'delivery.accept')
      assert.ok(audit)
      assert.ok(!String(audit.reason).includes('王工'))
      assert.ok(!String(audit.reason).includes('<acceptance@example.com>'))
    } finally { store.close?.() }

    const again = run(home, ['deliveries', 'accept', deliveryId, '--by', '王工', '--method', 'email', '--evidence-ref', '<acceptance@example.com>', '--json'])
    assert.equal(again.status, 1)
    assert.match(again.stderr, /E_DELIVERY_ALREADY_ACCEPTED/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('disclosures ls reads context_pack.create audit rows newest-first with subject filter', () => {
  const { root, home } = setup('disclosures')
  try {
    const store = new SqliteStore(join(home, 'state.db'))
    try {
      store.appendAudit({ actor: 'local', action: 'context_pack.create', allowed: true, reason: 'subject=client:cl_a purpose=client-delivery items=2 manifestDigest=' + HASH_A + ' recipientHash=' + HASH_B })
      store.appendAudit({ actor: 'local', action: 'context_pack.create', allowed: true, reason: 'subject=matter:mt_b purpose=handoff items=1 manifestDigest=' + HASH_B + ' recipientHash=' + HASH_A })
      store.appendAudit({ actor: 'local', action: 'context_pack.create', allowed: true, reason: 'not-a-valid-reason' })
    } finally { store.close?.() }

    const all = runJson(home, ['disclosures', 'ls', '--json'])
    assert.equal(all.command, 'disclosures ls')
    assert.equal(all.items.length, 2)
    assert.equal(all.items[0].subjectKind, 'matter')
    assert.equal(all.skipped, 1)
    const filtered = runJson(home, ['disclosures', 'ls', '--subject', 'client:cl_a', '--json'])
    assert.equal(filtered.items.length, 1)
    assert.equal(filtered.items[0].subjectId, 'cl_a')
    const human = run(home, ['disclosures', 'ls'])
    assert.equal(human.status, 0)
    assert.match(human.stdout, /client:cl_a/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('handoff create/ls/show/claim/cancel work through the CLI', () => {
  const { root, home } = setup('handoff')
  try {
    const created = runJson(home, ['handoff', 'create', '--summary', '测试交接', '--completed', '已完成 A', '--open', '待办 B', '--next', '下一步 C', '--expires', '1h', '--json'])
    const id = created.handoff.id
    assert.match(id, /^hd_/)
    assert.equal(created.confersExecutionAuthority, false)
    assert.deepEqual(created.handoff.openTasks, ['待办 B'])

    const listed = runJson(home, ['handoff', 'ls', '--json'])
    assert.equal(listed.items.length, 1)
    assert.equal(listed.items[0].id, id)
    assert.equal(listed.items[0].summary, undefined)

    const shown = runJson(home, ['handoff', 'show', id, '--json'])
    assert.equal(shown.handoff.summary, '测试交接')
    assert.equal(shown.confersExecutionAuthority, false)

    const first = runJson(home, ['handoff', 'claim', id, '--claimant', 'Agent B', '--request-id', 'req-1', '--json'])
    assert.equal(first.deduped, false)
    assert.equal(first.confersExecutionAuthority, false)
    const second = runJson(home, ['handoff', 'claim', id, '--claimant', 'Agent B', '--request-id', 'req-1', '--json'])
    assert.equal(second.deduped, true)
    assert.equal(second.claim.claimId, first.claim.claimId)

    const other = run(home, ['handoff', 'claim', id, '--claimant', 'Agent C', '--request-id', 'req-2', '--json'])
    assert.equal(other.status, 1)
    assert.match(other.stderr, /E_HANDOFF_CLAIMED/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('csv import validates in dry-run without writes and applies in one audited transaction', () => {
  const { root, home } = setup('csv')
  try {
    const csvDir = join(root, 'csv')
    mkdirSync(csvDir)
    writeFileSync(join(csvDir, 'clients.csv'), 'name,aliases,secrecy,notes\n王工,wg,0,测试客户\n')
    writeFileSync(join(csvDir, 'commitments.csv'), 'client,action,due_at,debtor,creditor\n王工,提交报价单,2026-12-20T10:00:00+08:00,user,me\n')
    writeFileSync(join(csvDir, 'receivables.csv'), 'client,label,amount,currency,due_at\n王工,首付款,1200.00,CNY,2026-12-25\n')

    const dry = runJson(home, ['csv', 'import', csvDir, '--dry-run', '--json'])
    assert.equal(dry.ok, true)
    assert.equal(dry.applied, false)
    assert.equal(dry.counts.totals.inserted, 3)
    const afterDry = new SqliteStore(join(home, 'state.db'), { readOnly: true })
    try {
      assert.equal(Number(afterDry.db.prepare('SELECT COUNT(*) AS n FROM clients').get().n), 0)
      assert.equal(afterDry.listAudit(100).filter((row) => row.action === 'import.csv').length, 0)
    } finally { afterDry.close?.() }

    const imported = runJson(home, ['csv', 'import', csvDir, '--json'])
    assert.equal(imported.ok, true)
    assert.equal(imported.applied, true)
    assert.equal(imported.counts.clients.inserted, 1)
    assert.equal(imported.counts.commitments.inserted, 1)
    assert.equal(imported.counts.receivables.inserted, 1)
    assert.equal(imported.audit.action, 'import.csv')
    assert.equal(imported.audit.seq > 0, true)

    const again = runJson(home, ['csv', 'import', csvDir, '--json'])
    assert.equal(again.ok, true)
    assert.equal(again.counts.totals.skipped, 3)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('high-frequency errors get a Chinese fallback hint without overriding explicit hints', () => {
  const { root, home } = setup('hints')
  try {
    const missing = run(home, ['handoff', 'show', 'hd_missing', '--json'])
    assert.equal(missing.status, 1)
    const payload = JSON.parse(missing.stderr)
    assert.equal(payload.error.code, 'E_HANDOFF_NOT_FOUND')
    assert.match(payload.error.hint, /handoff/) // explicit English hint from the library is preserved
    const badUsage = run(home, ['disclosures', 'ls', '--limit', '0', '--json'])
    assert.equal(badUsage.status, 1)
    const usagePayload = JSON.parse(badUsage.stderr)
    assert.equal(usagePayload.error.code, 'E_USAGE')
    assert.match(usagePayload.error.hint, /advisers help/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
