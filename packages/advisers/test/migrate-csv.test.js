import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { importCsvMigration, parseCsv } from '../lib/migrate-csv.js'
import { normalizeReminderOffsets } from '../lib/remind.js'
import { SqliteStore } from '../lib/sqlite.js'

// CSV migration import (library only): strict parsing, header mapping/BOM,
// dry-run zero-write, all-or-nothing validation, one audit row, conflict
// policies. Every store lives in a mktemp directory and the real ~/.advisers
// is never opened; ADVISERS_HOME points at the temp root for the whole test.

const NOW = '2026-12-15T00:00:00.000Z'
const TABLES = ['clients', 'projects', 'matters', 'commitments', 'receivables', 'payments', 'audit']

function withHome(fn) {
  const root = mkdtempSync(join(tmpdir(), 'advisers-migrate-csv-'))
  const previousHome = process.env.ADVISERS_HOME
  const previousStore = process.env.ADVISERS_STORE
  process.env.ADVISERS_HOME = root
  process.env.ADVISERS_STORE = 'sqlite'
  let store
  try {
    store = new SqliteStore(join(root, 'state.db'))
    return fn({ root, store })
  } finally {
    try { store?.close() } catch {}
    if (previousHome === undefined) delete process.env.ADVISERS_HOME
    else process.env.ADVISERS_HOME = previousHome
    if (previousStore === undefined) delete process.env.ADVISERS_STORE
    else process.env.ADVISERS_STORE = previousStore
    assert.ok(root.startsWith(tmpdir()))
    rmSync(root, { recursive: true, force: true })
  }
}

function snapshot(store, tables = TABLES) {
  const data = {}
  for (const table of tables) data[table] = store.db.prepare('SELECT * FROM ' + table).all()
  return JSON.stringify(data)
}

function writeDir(root, files) {
  const dir = join(root, 'csv')
  mkdirSync(dir, { recursive: true })
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text, 'utf8')
  return dir
}

function baseFiles() {
  return {
    'clients.csv': [
      'name,aliases,tags,secrecy,notes',
      '王工,王总;王工工作室,报价;老客户,1,"备注,含逗号"',
      '"ACME, Inc.",ACME,外企,2,',
      '',
    ].join('\r\n'),
    'projects.csv': [
      'client,name,started_at,due_at,notes',
      '王工,官网改版,2026-01-01,2026-06-30,项目备注',
      '"ACME, Inc.",审计项目,,,',
      '',
    ].join('\r\n'),
    'commitments.csv': [
      'client,project,matter,action,due_at,debtor,creditor,timezone,capability,reminder_offsets',
      '王工,官网改版,官网改版,首款提醒,2026-12-15,user,me,Asia/Shanghai,todo,"-3d,-1d"',
      '"ACME, Inc.",,"客户会议纪要",整理报价,2026-12-20,third:ACME,me,Asia/Shanghai,todo,',
      '王工,官网改版,官网改版,尾款提醒,,user,me,Asia/Shanghai,todo,',
      '',
    ].join('\r\n'),
    'receivables.csv': [
      'client,project,matter,label,amount,currency,due_at,kind,memo,reminder_offsets',
      '王工,官网改版,,尾款,8000.00,CNY,2026-12-31,milestone,"含逗号, 备注","-1d"',
      '"ACME, Inc.",,,咨询费,1500.5,USD,,other,,',
      '',
    ].join('\r\n'),
  }
}

function assertNoSensitiveAudit(reason, words) {
  for (const word of words) assert.ok(!reason.includes(word), 'audit reason must not include ' + word)
}

test('parseCsv: strict RFC 4180 quoting, BOM, CRLF, record line numbers and syntax errors', () => {
  const parsed = parseCsv('\uFEFFname,note\r\n"王工","a,b"\r\n"ACME","line1\r\nline2"\r\n"say ""hi""",\r\n')
  assert.deepEqual(parsed.errors, [])
  assert.equal(parsed.records.length, 4)
  assert.deepEqual(parsed.records[0], { line: 1, cells: ['name', 'note'] })
  assert.deepEqual(parsed.records[1], { line: 2, cells: ['王工', 'a,b'] })
  assert.deepEqual(parsed.records[2], { line: 3, cells: ['ACME', 'line1\r\nline2'] })
  assert.deepEqual(parsed.records[3], { line: 5, cells: ['say "hi"', ''] })
  assert.match(parseCsv('a,b\n"unterminated').errors[0].message, /unterminated/)
  assert.match(parseCsv('a,b\nx"y,z\n').errors[0].message, /quote character/)
  assert.match(parseCsv('a,b\n"x"y,z\n').errors[0].message, /unexpected character/)
})

test('dry-run plans the full import with zero writes and no audit row', () => {
  withHome(({ root, store }) => {
    const dir = writeDir(root, baseFiles())
    const before = snapshot(store)
    const result = importCsvMigration(store, { dir, dryRun: true, now: NOW })
    assert.equal(result.ok, true)
    assert.equal(result.command, 'import csv')
    assert.equal(result.dryRun, true)
    assert.equal(result.applied, false)
    assert.equal(result.rolledBack, false)
    assert.deepEqual(result.errors, [])
    assert.equal(result.audit, null)
    assert.equal(result.counts.clients.inserted, 2)
    assert.equal(result.counts.projects.inserted, 2)
    assert.equal(result.counts.commitments.inserted, 3)
    assert.equal(result.counts.receivables.inserted, 2)
    assert.equal(result.counts.matters.inserted, 3)
    assert.equal(result.counts.sidecarCommitments.inserted, 2)
    assert.equal(result.counts.totals.rows, 9)
    assert.equal(result.counts.totals.inserted, 9)
    assert.equal(snapshot(store), before)
  })
})

test('import succeeds with header mapping/BOM, applies rows, and audits counts only', () => {
  withHome(({ root, store }) => {
    const files = baseFiles()
    files['clients.csv'] = '\uFEFF客户名称,别名,标签,密级,备注\r\n王工,王总;王工工作室,报价;老客户,1,"备注,含逗号"\r\n"ACME, Inc.",ACME,外企,2,\r\n'
    const dir = writeDir(root, files)
    const headers = { clients: { 客户名称: 'name', 别名: 'aliases', 标签: 'tags', 密级: 'secrecy', 备注: 'notes' } }
    const result = importCsvMigration(store, { dir, now: NOW, headers })
    assert.equal(result.ok, true)
    assert.equal(result.dryRun, false)
    assert.equal(result.applied, true)
    assert.equal(result.rolledBack, false)
    assert.deepEqual(result.errors, [])
    assert.equal(result.counts.clients.inserted, 2)
    assert.equal(result.counts.projects.inserted, 2)
    assert.equal(result.counts.commitments.inserted, 3)
    assert.equal(result.counts.receivables.inserted, 2)
    assert.equal(result.counts.matters.inserted, 3)
    assert.equal(result.counts.sidecarCommitments.inserted, 2)
    assert.equal(result.audit.action, 'import.csv')
    assert.equal(typeof result.audit.seq, 'number')
    // clients
    const wang = store.findClientByName('王工')
    assert.deepEqual(wang.aliases, ['王总', '王工工作室'])
    assert.deepEqual(wang.tags, ['报价', '老客户'])
    assert.equal(wang.secrecyDefault, 1)
    assert.equal(wang.notes, '备注,含逗号')
    const acme = store.findClientByName('ACME')
    assert.equal(acme.name, 'ACME, Inc.')
    assert.deepEqual(acme.aliases, ['ACME'])
    assert.equal(acme.secrecyDefault, 2)
    // projects
    const project = store.findProjectByName(wang.id, '官网改版')
    assert.equal(project.startedAt, '2026-01-01')
    assert.equal(project.dueAt, '2026-06-30')
    assert.equal(project.notes, '项目备注')
    const acmeProject = store.findProjectByName(acme.id, '审计项目')
    assert.equal(acmeProject.clientId, acme.id)
    // matters and commitments
    const allCommitments = store.db.prepare('SELECT * FROM commitments ORDER BY rowid').all()
    assert.equal(allCommitments.length, 5)
    const commitByAction = new Map(allCommitments.map((row) => [row.action, store.getCommitment(row.id)]))
    const first = commitByAction.get('首款提醒')
    assert.equal(first.dueAt, '2026-12-15')
    assert.equal(first.debtor, 'user')
    assert.equal(first.creditor, 'me')
    assert.equal(first.status, 'open')
    assert.equal(first.capability, 'todo')
    assert.deepEqual(first.reminderOffsets, normalizeReminderOffsets(['-3d', '-1d']))
    assert.equal(first.createdAt, NOW)
    assert.equal(first.evidence[0].command, 'import csv')
    assert.equal(first.evidence[0].source, 'operator')
    assert.match(first.evidence[0].quoteSha256, /^[a-f0-9]{64}$/)
    const matterOfFirst = store.getMatter(first.matterId)
    assert.equal(matterOfFirst.title, '官网改版')
    assert.equal(matterOfFirst.clientId, wang.id)
    assert.equal(matterOfFirst.projectId, project.id)
    assert.equal(matterOfFirst.domain, 'customer')
    const acmeCommit = commitByAction.get('整理报价')
    assert.equal(acmeCommit.debtor, 'third:ACME')
    const acmeMatter = store.getMatter(acmeCommit.matterId)
    assert.equal(acmeMatter.title, '客户会议纪要')
    assert.equal(acmeMatter.clientId, acme.id)
    assert.equal(acmeCommit.dueAt, '2026-12-20')
    const noDue = commitByAction.get('尾款提醒')
    assert.equal(noDue.dueAt, undefined)
    // receivables + their follow-up commitments
    const receivables = store.db.prepare('SELECT * FROM receivables ORDER BY rowid').all()
    assert.equal(receivables.length, 2)
    const firstReceivable = receivables[0]
    assert.equal(firstReceivable.client_id, wang.id)
    assert.equal(firstReceivable.project_id, project.id)
    assert.equal(firstReceivable.amount_minor, 800000)
    assert.equal(firstReceivable.currency, 'CNY')
    assert.equal(firstReceivable.kind, 'milestone')
    assert.equal(firstReceivable.memo, '含逗号, 备注')
    const sidecar = store.getCommitment(firstReceivable.commitment_id)
    assert.equal(sidecar.action, '尾款')
    assert.equal(sidecar.debtor, 'third:王工')
    assert.equal(sidecar.dueAt, '2026-12-31')
    assert.equal(sidecar.capability, 'todo')
    assert.deepEqual(sidecar.reminderOffsets, normalizeReminderOffsets(['-1d']))
    assert.equal(sidecar.evidence[0].command, 'import csv')
    const receivableMatter = store.getMatter(firstReceivable.matter_id)
    assert.equal(receivableMatter.title, '回款')
    assert.equal(receivableMatter.projectId, project.id)
    const secondReceivable = receivables[1]
    assert.equal(secondReceivable.client_id, acme.id)
    assert.equal(secondReceivable.amount_minor, 150050)
    assert.equal(secondReceivable.currency, 'USD')
    assert.equal(secondReceivable.kind, 'other')
    assert.equal(secondReceivable.matter_id, acmeMatter.id)
    assert.equal(secondReceivable.project_id, null)
    // exactly one audit row, counts only, no customer content
    const audits = store.listAudit(10)
    assert.equal(audits.length, 1)
    assert.equal(audits[0].action, 'import.csv')
    assert.equal(audits[0].allowed, true)
    assert.equal(audits[0].reason, 'import csv clients=2/0/0 projects=2/0/0 commitments=3/0/0 receivables=2/0/0 matters=3 sidecarCommitments=2 files=4')
    assertNoSensitiveAudit(audits[0].reason, ['王工', 'ACME', '8000', '1500', '备注', '官网改版', '首款提醒'])
    assert.equal(store.verifyAudit().ok, true)
    // idempotent re-import: everything is skipped, one more audit row, no data change
    const dataBefore = snapshot(store, TABLES.filter((table) => table !== 'audit'))
    const again = importCsvMigration(store, { dir, now: NOW, headers, conflict: 'skip' })
    assert.equal(again.ok, true)
    assert.equal(again.applied, true)
    assert.equal(again.counts.clients.skipped, 2)
    assert.equal(again.counts.projects.skipped, 2)
    assert.equal(again.counts.commitments.skipped, 3)
    assert.equal(again.counts.receivables.skipped, 2)
    assert.equal(again.counts.clients.inserted + again.counts.projects.inserted + again.counts.commitments.inserted + again.counts.receivables.inserted, 0)
    assert.equal(again.counts.matters.inserted, 0)
    assert.equal(again.counts.sidecarCommitments.inserted, 0)
    assert.equal(snapshot(store, TABLES.filter((table) => table !== 'audit')), dataBefore)
    assert.equal(store.listAudit(10).length, 2)
  })
})

test('validation failures reject the whole batch: missing columns, wrong column count, duplicate client', () => {
  withHome(({ root, store }) => {
    const dir = writeDir(root, {
      'clients.csv': ['name,aliases', 'ＡＣＭＥ,acme', 'ACME,acme', ''].join('\n'),
      'projects.csv': ['client,name', '王工,官网改版,extra', ''].join('\n'),
      'receivables.csv': ['client,label', '王工,尾款', ''].join('\n'),
    })
    const before = snapshot(store)
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.equal(result.audit, null)
    assert.ok(result.errors.some((entry) => entry.code === 'E_CSV_DUPLICATE' && entry.file === 'clients.csv' && entry.row === 3))
    assert.ok(result.errors.some((entry) => entry.code === 'E_CSV_ROW' && entry.file === 'projects.csv' && entry.row === 2))
    assert.ok(result.errors.some((entry) => entry.code === 'E_CSV_COLUMNS' && entry.file === 'receivables.csv' && /missing required column "amount"/.test(entry.message)))
    assert.equal(result.counts.clients.rows, 2)
    assert.equal(result.counts.clients.inserted, 1)
    assert.equal(result.counts.clients.failed, 1)
    assert.equal(result.counts.projects.failed, 1)
    assert.equal(snapshot(store), before)
  })
})

test('receivables amount and due-date validation reports each bad row and writes nothing', () => {
  withHome(({ root, store }) => {
    const dir = writeDir(root, {
      'clients.csv': ['name', '王工', ''].join('\n'),
      'receivables.csv': [
        'client,label,amount,due_at',
        '王工,尾款,8000.00,2026-12-31',
        '王工,零金额,0.00,2026-12-31',
        '王工,千分位,"8,000.00",2026-12-31',
        '王工,小数过多,1.001,2026-12-31',
        '王工,坏日期,10.00,2026-02-30',
        '王工,坏月份,10.00,2026-13-01',
        '王工,好日期,10.00,2026-12-31',
        '',
      ].join('\n'),
    })
    const before = snapshot(store)
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.audit, null)
    assert.equal(result.counts.receivables.rows, 7)
    assert.equal(result.counts.receivables.inserted, 2)
    assert.equal(result.counts.receivables.failed, 5)
    const receivableErrors = result.errors.filter((entry) => entry.file === 'receivables.csv')
    assert.equal(receivableErrors.length, 5)
    const byRow = new Map(receivableErrors.map((entry) => [entry.row, entry]))
    for (const row of [3, 4, 5]) {
      assert.equal(byRow.get(row).code, 'E_CSV_FIELD')
      assert.equal(byRow.get(row).column, 'amount')
    }
    for (const row of [6, 7]) {
      assert.equal(byRow.get(row).code, 'E_CSV_FIELD')
      assert.equal(byRow.get(row).column, 'due_at')
    }
    assert.equal(snapshot(store), before)
  })
})

test('conflict policy: skip, error and update map to the existing rows', () => {
  withHome(({ root, store }) => {
    const dir = writeDir(root, {
      'clients.csv': ['name,aliases,tags,secrecy,notes', '王工,王总,老客户,0,原备注', ''].join('\n'),
      'projects.csv': ['client,name,started_at,due_at,notes', '王工,官网改版,2026-01-01,2026-06-30,旧项目备注', ''].join('\n'),
    })
    const first = importCsvMigration(store, { dir, now: NOW })
    assert.equal(first.ok, true)
    const wangBefore = store.findClientByName('王工')
    const projectBefore = store.findProjectByName(wangBefore.id, '官网改版')
    // update: changed values are written; empty cells leave existing values alone
    writeFileSync(join(dir, 'clients.csv'), ['name,aliases,tags,secrecy,notes', '王工,王总,老客户;重点,1,新备注', ''].join('\n'), 'utf8')
    writeFileSync(join(dir, 'projects.csv'), ['client,name,started_at,due_at,notes', '王工,官网改版,2026-01-02,,新项目备注', ''].join('\n'), 'utf8')
    const updated = importCsvMigration(store, { dir, now: NOW, conflict: 'update' })
    assert.equal(updated.ok, true)
    assert.equal(updated.counts.clients.updated, 1)
    assert.equal(updated.counts.projects.updated, 1)
    const wangAfter = store.findClientByName('王工')
    assert.deepEqual(wangAfter.aliases, ['王总'])
    assert.deepEqual(wangAfter.tags, ['老客户', '重点'])
    assert.equal(wangAfter.secrecyDefault, 1)
    assert.equal(wangAfter.notes, '新备注')
    const projectAfter = store.findProjectByName(wangAfter.id, '官网改版')
    assert.equal(projectAfter.startedAt, '2026-01-02')
    assert.equal(projectAfter.dueAt, '2026-06-30')
    assert.equal(projectAfter.notes, '新项目备注')
    assert.equal(projectAfter.id, projectBefore.id)
    // same input again with update: no changes -> skipped
    const stable = importCsvMigration(store, { dir, now: NOW, conflict: 'update' })
    assert.equal(stable.ok, true)
    assert.equal(stable.counts.clients.updated, 0)
    assert.equal(stable.counts.clients.skipped, 1)
    assert.equal(stable.counts.projects.updated, 0)
    assert.equal(stable.counts.projects.skipped, 1)
    // conflict 'error' fails closed and writes no audit row
    writeFileSync(join(dir, 'clients.csv'), ['name,aliases,tags,secrecy,notes', '王工,王总,老客户;重点,1,冲突备注', ''].join('\n'), 'utf8')
    const beforeConflict = snapshot(store)
    const auditCount = store.listAudit(20).length
    const conflict = importCsvMigration(store, { dir, now: NOW, conflict: 'error' })
    assert.equal(conflict.ok, false)
    assert.equal(conflict.audit, null)
    assert.ok(conflict.errors.some((entry) => entry.code === 'E_CSV_CONFLICT' && entry.file === 'clients.csv' && entry.row === 2))
    assert.equal(conflict.errors.some((entry) => entry.file === 'projects.csv' && entry.code === 'E_CSV_CONFLICT'), true)
    assert.equal(snapshot(store), beforeConflict)
    assert.equal(store.listAudit(20).length, auditCount)
  })
})

test('update policy also updates commitment and receivable non-key fields', () => {
  withHome(({ root, store }) => {
    const dir = writeDir(root, {
      'clients.csv': ['name', '王工', ''].join('\n'),
      'commitments.csv': ['client,project,matter,action,due_at,timezone,capability,reminder_offsets', '王工,,,提醒事项,2026-12-20,Asia/Shanghai,todo,-1d', ''].join('\n'),
      'receivables.csv': ['client,label,amount,due_at,kind,memo,reminder_offsets', '王工,尾款,100.00,2026-12-31,other,旧备注,-1d', ''].join('\n'),
    })
    const first = importCsvMigration(store, { dir, now: NOW })
    assert.equal(first.ok, true)
    const commitmentBefore = store.db.prepare('SELECT * FROM commitments WHERE action = ?').get('提醒事项')
    const receivableBefore = store.db.prepare('SELECT * FROM receivables').get()
    writeFileSync(join(dir, 'commitments.csv'), ['client,project,matter,action,due_at,timezone,capability,reminder_offsets', '王工,,,提醒事项,2026-12-20,UTC,none,-2d', ''].join('\n'), 'utf8')
    writeFileSync(join(dir, 'receivables.csv'), ['client,label,amount,due_at,kind,memo,reminder_offsets', '王工,尾款,100.00,2026-12-31,milestone,新备注,-2d', ''].join('\n'), 'utf8')
    const updated = importCsvMigration(store, { dir, now: NOW, conflict: 'update' })
    assert.equal(updated.ok, true)
    assert.equal(updated.counts.clients.skipped, 1)
    assert.equal(updated.counts.commitments.updated, 1)
    assert.equal(updated.counts.receivables.updated, 1)
    const commitmentAfter = store.getCommitment(commitmentBefore.id)
    assert.equal(commitmentAfter.timezone, 'UTC')
    assert.equal(commitmentAfter.capability, 'none')
    assert.deepEqual(commitmentAfter.reminderOffsets, normalizeReminderOffsets(['-2d']))
    assert.equal(commitmentAfter.action, '提醒事项')
    assert.equal(commitmentAfter.matterId, commitmentBefore.matter_id)
    const receivableAfter = store.db.prepare('SELECT * FROM receivables').get()
    assert.equal(receivableAfter.id, receivableBefore.id)
    assert.equal(receivableAfter.kind, 'milestone')
    assert.equal(receivableAfter.memo, '新备注')
    assert.equal(receivableAfter.amount_minor, 10000)
    assert.equal(receivableAfter.updated_at, NOW)
    const sidecar = store.getCommitment(receivableAfter.commitment_id)
    assert.deepEqual(sidecar.reminderOffsets, normalizeReminderOffsets(['-2d']))
    assert.equal(sidecar.status, 'open')
    assert.equal(store.verifyAudit().ok, true)
    assert.equal(store.listAudit(10).length, 2)
  })
})

test('a store failure inside the write transaction rolls back every row and writes no audit', () => {
  withHome(({ root, store }) => {
    const dir = writeDir(root, {
      'clients.csv': ['name', '甲', '乙', ''].join('\n'),
      'projects.csv': ['client,name', '甲,项目一', '乙,项目二', ''].join('\n'),
    })
    const before = snapshot(store)
    let calls = 0
    const originalAddProject = store.addProject.bind(store)
    store.addProject = (input) => {
      calls += 1
      if (calls === 2) throw new Error('injected write failure')
      return originalAddProject(input)
    }
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.equal(result.rolledBack, true)
    assert.equal(result.audit, null)
    assert.equal(result.errors[0].code, 'E_CSV_WRITE')
    assert.equal(result.errors[0].file, 'projects.csv')
    assert.equal(calls, 2)
    assert.equal(snapshot(store), before)
    assert.equal(store.verifyAudit().ok, true)
  })
})
