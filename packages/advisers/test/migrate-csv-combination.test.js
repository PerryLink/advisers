import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { importCsvMigration } from '../lib/migrate-csv.js'
import { normalizeReminderOffsets } from '../lib/remind.js'
import { SqliteStore } from '../lib/sqlite.js'

// CSV migration import (library): multi-file combinations, conflict policies
// across all four files, dry-run zero writes, BOM/CRLF/quoted fields, duplicate
// natural keys, mixed valid/invalid batch rollback and existing-data
// interactions. Every store lives in a mktemp directory with ADVISERS_HOME
// pointed at the temp root; ~/.advisers is never opened.

const NOW = '2026-12-15T00:00:00.000Z'
const TABLES = ['clients', 'projects', 'matters', 'commitments', 'receivables', 'payments', 'audit']
const BOM = '\uFEFF'
const CRLF = '\r\n'

function withHome(fn) {
  const root = mkdtempSync(join(tmpdir(), 'advisers-migrate-csv-combo-'))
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

function csvDir(root, name, files) {
  const dir = join(root, name)
  mkdirSync(dir, { recursive: true })
  for (const [file, content] of Object.entries(files)) writeFileSync(join(dir, file), content)
  return dir
}

function auditReasons(store) {
  // listAudit() is newest-first; return chronological order for run-by-run assertions.
  return store.listAudit(100).filter((row) => row.action === 'import.csv').map((row) => row.reason).reverse()
}

function assertNoSensitiveAudit(reason, words) {
  for (const word of words) assert.ok(!reason.includes(word), 'audit reason must not include ' + word)
}

function seedFiles() {
  return {
    'clients.csv': ['name,aliases,tags,secrecy,notes', '王工,王总,老客户,0,原备注', ''].join('\n'),
    'projects.csv': ['client,name,started_at,due_at,notes', '王工,官网改版,2026-01-01,2026-06-30,旧项目备注', ''].join('\n'),
    'commitments.csv': ['client,project,matter,action,due_at,debtor,creditor,timezone,capability,reminder_offsets', '王工,官网改版,官网改版,首款提醒,2026-12-15,user,me,Asia/Shanghai,todo,-1d', ''].join('\n'),
    'receivables.csv': ['client,project,matter,label,amount,currency,due_at,kind,memo,reminder_offsets', '王工,官网改版,,尾款,8000.00,CNY,2026-12-31,other,旧回款备注,-1d', ''].join('\n'),
  }
}

function updateFiles() {
  return {
    'clients.csv': ['name,aliases,tags,secrecy,notes', '王工,王总,老客户;重点,1,新备注', '李总,,,0,', ''].join('\n'),
    'projects.csv': ['client,name,started_at,due_at,notes', '王工,官网改版,2026-01-02,,新项目备注', '李总,新项目,2026-02-01,,', ''].join('\n'),
    'commitments.csv': ['client,project,matter,action,due_at,debtor,creditor,timezone,capability,reminder_offsets', '王工,官网改版,官网改版,首款提醒,2026-12-15,user,me,UTC,,-2d', '李总,新项目,,新任务,2026-12-20,user,me,Asia/Shanghai,todo,', ''].join('\n'),
    'receivables.csv': ['client,project,matter,label,amount,currency,due_at,kind,memo,reminder_offsets', '王工,官网改版,,尾款,8000.00,CNY,2026-12-31,milestone,,-2d', '李总,新项目,,咨询费,500.00,CNY,2026-12-28,other,新回款备忘,-1d', ''].join('\n'),
  }
}

function seedFour(store, root, name = 'seed') {
  const dir = csvDir(root, name, seedFiles())
  const result = importCsvMigration(store, { dir, now: NOW })
  assert.equal(result.ok, true, JSON.stringify(result.errors))
  return dir
}

test('BOM + CRLF + quoted commas, newlines and doubled quotes import across all four files', () => {
  withHome(({ root, store }) => {
    const dir = csvDir(root, 'bom', {
      'clients.csv': BOM + ['name,aliases,tags,secrecy,notes', '王工,王总,报价;老客户,1,"第一行""引号"",含逗号' + CRLF + '第二行,尾随"', ''].join(CRLF),
      'projects.csv': BOM + ['client,name,started_at,due_at,notes', '王工,官网改版,2026-01-01,2026-06-30,"项目,说明' + CRLF + '第二行"', ''].join(CRLF),
      'commitments.csv': BOM + ['client,project,matter,action,due_at,debtor,creditor,timezone,capability,reminder_offsets', '王工,官网改版,官网改版,"首款,提醒",2026-12-15,user,me,Asia/Shanghai,todo,"-3d,-1d"', ''].join(CRLF),
      'receivables.csv': BOM + ['client,project,matter,label,amount,currency,due_at,kind,memo,reminder_offsets', '王工,官网改版,,尾款,8000.00,CNY,2026-12-31,milestone,"含""引号""与,逗号","-1d"', ''].join(CRLF),
    })
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, true, JSON.stringify(result.errors))
    assert.equal(result.applied, true)
    assert.equal(result.rolledBack, false)
    assert.deepEqual(result.errors, [])
    assert.equal(result.counts.clients.inserted, 1)
    assert.equal(result.counts.projects.inserted, 1)
    assert.equal(result.counts.commitments.inserted, 1)
    assert.equal(result.counts.receivables.inserted, 1)
    assert.equal(result.counts.matters.inserted, 2)
    assert.equal(result.counts.sidecarCommitments.inserted, 1)
    assert.equal(result.counts.totals.rows, 4)
    assert.equal(result.counts.totals.inserted, 4)
    assert.deepEqual(result.audit, { action: 'import.csv', seq: 1 })
    const wang = store.findClientByName('王工')
    assert.deepEqual(wang.aliases, ['王总'])
    assert.deepEqual(wang.tags, ['报价', '老客户'])
    assert.equal(wang.secrecyDefault, 1)
    assert.equal(wang.notes, '第一行"引号",含逗号\r\n第二行,尾随')
    const project = store.findProjectByName(wang.id, '官网改版')
    assert.equal(project.startedAt, '2026-01-01')
    assert.equal(project.dueAt, '2026-06-30')
    assert.equal(project.notes, '项目,说明\r\n第二行')
    const task = store.db.prepare('SELECT * FROM commitments ORDER BY rowid').all()
    assert.equal(task.length, 2)
    const first = store.getCommitment(task[0].id)
    assert.equal(first.action, '首款,提醒')
    assert.equal(first.dueAt, '2026-12-15')
    assert.deepEqual(first.reminderOffsets, normalizeReminderOffsets(['-3d', '-1d']))
    const matter = store.getMatter(first.matterId)
    assert.equal(matter.title, '官网改版')
    assert.equal(matter.projectId, project.id)
    assert.equal(matter.secrecy, 1)
    const receivable = store.db.prepare('SELECT * FROM receivables ORDER BY rowid').get()
    assert.equal(receivable.amount_minor, 800000)
    assert.equal(receivable.currency, 'CNY')
    assert.equal(receivable.kind, 'milestone')
    assert.equal(receivable.memo, '含"引号"与,逗号')
    assert.equal(receivable.project_id, project.id)
    const receivableMatter = store.getMatter(receivable.matter_id)
    assert.equal(receivableMatter.title, '回款')
    assert.equal(receivableMatter.projectId, project.id)
    const sidecar = store.getCommitment(receivable.commitment_id)
    assert.equal(sidecar.action, '尾款')
    assert.equal(sidecar.debtor, 'third:王工')
    assert.deepEqual(sidecar.reminderOffsets, normalizeReminderOffsets(['-1d']))
    const audits = store.listAudit(10)
    assert.equal(audits.length, 1)
    assert.equal(audits[0].reason, 'import csv clients=1/0/0 projects=1/0/0 commitments=1/0/0 receivables=1/0/0 matters=2 sidecarCommitments=1 files=4')
    assertNoSensitiveAudit(audits[0].reason, ['王工', '8000', '尾款', '首款', '回款'])
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('options.files resolves files in dependency order and warns about unused CSVs', () => {
  withHome(({ root, store }) => {
    const dir = csvDir(root, 'custom', {
      'z_clients.csv': ['name', '王工', ''].join('\n'),
      'a_projects.csv': ['client,name', '王工,官网改版', ''].join('\n'),
      'm_commitments.csv': ['client,project,action,due_at', '王工,官网改版,任务,2026-12-20', ''].join('\n'),
      'b_receivables.csv': ['client,project,label,amount,due_at', '王工,官网改版,尾款,100.00,2026-12-31', ''].join('\n'),
      'payments.csv': ['client,amount', '王工,100.00', ''].join('\n'),
      'notes.txt': 'not a csv, silently ignored\n',
    })
    const result = importCsvMigration(store, {
      dir,
      now: NOW,
      files: {
        clients: 'z_clients.csv',
        projects: 'a_projects.csv',
        commitments: 'm_commitments.csv',
        receivables: 'b_receivables.csv',
      },
    })
    assert.equal(result.ok, true, JSON.stringify(result.errors))
    assert.deepEqual(result.warnings, [{
      code: 'W_CSV_UNUSED_FILE',
      file: 'payments.csv',
      message: 'CSV file is not one of the configured inputs and was ignored',
    }])
    assert.equal(result.counts.clients.inserted, 1)
    assert.equal(result.counts.projects.inserted, 1)
    assert.equal(result.counts.commitments.inserted, 1)
    assert.equal(result.counts.receivables.inserted, 1)
    // Commitments default to the project matter '迁移导入'; receivables to '回款'.
    assert.equal(result.counts.matters.inserted, 2)
    assert.equal(result.counts.sidecarCommitments.inserted, 1)
    const wang = store.findClientByName('王工')
    const project = store.findProjectByName(wang.id, '官网改版')
    const commitments = store.db.prepare('SELECT * FROM commitments ORDER BY rowid').all()
    assert.equal(commitments.length, 2)
    assert.equal(store.getMatter(commitments[0].matter_id).title, '迁移导入')
    assert.equal(store.getMatter(commitments[1].matter_id).title, '回款')
    const receivableRow = store.db.prepare('SELECT * FROM receivables ORDER BY rowid').get()
    assert.equal(receivableRow.matter_id, commitments[1].matter_id)
    assert.equal(receivableRow.project_id, project.id)
    assert.equal(auditReasons(store)[0], 'import csv clients=1/0/0 projects=1/0/0 commitments=1/0/0 receivables=1/0/0 matters=2 sidecarCommitments=1 files=4')
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('conflict=update updates non-key fields across all four kinds, inserts new rows and preserves empty cells', () => {
  withHome(({ root, store }) => {
    seedFour(store, root)
    const wangBefore = store.findClientByName('王工')
    const projectBefore = store.findProjectByName(wangBefore.id, '官网改版')
    const taskBefore = store.db.prepare("SELECT * FROM commitments WHERE action = '首款提醒'").get()
    const receivableBefore = store.db.prepare('SELECT * FROM receivables ORDER BY rowid').get()
    const sidecarBefore = store.getCommitment(receivableBefore.commitment_id)
    const wangMattersBefore = store.db.prepare('SELECT id, title FROM matters WHERE client_id = ? ORDER BY id').all(wangBefore.id)

    const dir = csvDir(root, 'update', updateFiles())
    const result = importCsvMigration(store, { dir, now: NOW, conflict: 'update' })
    assert.equal(result.ok, true, JSON.stringify(result.errors))
    assert.equal(result.applied, true)
    assert.equal(result.rolledBack, false)
    assert.deepEqual(result.errors, [])
    assert.deepEqual(result.counts.clients, { rows: 2, inserted: 1, updated: 1, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.projects, { rows: 2, inserted: 1, updated: 1, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.commitments, { rows: 2, inserted: 1, updated: 1, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.receivables, { rows: 2, inserted: 1, updated: 1, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.matters, { inserted: 2 })
    assert.deepEqual(result.counts.sidecarCommitments, { inserted: 1 })
    assert.deepEqual(result.counts.totals, { rows: 8, inserted: 4, updated: 4, skipped: 0, failed: 0 })

    // Existing client: tags/secrecy/notes change; aliases and id stay.
    const wangAfter = store.findClientByName('王工')
    assert.equal(wangAfter.id, wangBefore.id)
    assert.deepEqual(wangAfter.aliases, ['王总'])
    assert.deepEqual(wangAfter.tags, ['老客户', '重点'])
    assert.equal(wangAfter.secrecyDefault, 1)
    assert.equal(wangAfter.notes, '新备注')
    // New client row.
    const li = store.findClientByName('李总')
    assert.ok(li && li.id !== wangBefore.id)
    assert.equal(li.secrecyDefault, 0)
    assert.deepEqual(li.aliases, [])

    // Existing project: started_at/notes change; empty due_at keeps 2026-06-30.
    const projectAfter = store.findProjectByName(wangAfter.id, '官网改版')
    assert.equal(projectAfter.id, projectBefore.id)
    assert.equal(projectAfter.startedAt, '2026-01-02')
    assert.equal(projectAfter.dueAt, '2026-06-30')
    assert.equal(projectAfter.notes, '新项目备注')
    const liProject = store.findProjectByName(li.id, '新项目')
    assert.equal(liProject.startedAt, '2026-02-01')

    // Existing commitment: timezone and reminders change; empty capability keeps todo.
    const taskAfter = store.getCommitment(taskBefore.id)
    assert.equal(taskAfter.timezone, 'UTC')
    assert.equal(taskAfter.capability, 'todo')
    assert.deepEqual(taskAfter.reminderOffsets, normalizeReminderOffsets(['-2d']))
    assert.equal(taskAfter.action, '首款提醒')
    assert.equal(taskAfter.matterId, taskBefore.matter_id)
    // New commitment gets its project-scoped default matter without touching existing matters.
    const liTask = store.db.prepare("SELECT * FROM commitments WHERE action = '新任务'").get()
    assert.ok(liTask)
    assert.equal(liTask.debtor, 'user')
    assert.equal(liTask.creditor, 'me')
    const liTaskMatter = store.getMatter(liTask.matter_id)
    assert.equal(liTaskMatter.title, '迁移导入')
    assert.equal(liTaskMatter.projectId, liProject.id)
    assert.equal(liTaskMatter.clientId, li.id)
    assert.equal(liTaskMatter.secrecy, 0)
    assert.equal(store.getCommitment(liTask.id).evidence[0].command, 'import csv')

    // Existing receivable: kind/reminders change; empty memo keeps the old memo.
    const receivableAfter = store.db.prepare('SELECT * FROM receivables WHERE id = ?').get(receivableBefore.id)
    assert.equal(receivableAfter.kind, 'milestone')
    assert.equal(receivableAfter.memo, '旧回款备注')
    assert.equal(receivableAfter.amount_minor, 800000)
    assert.equal(receivableAfter.updated_at, NOW)
    const sidecarAfter = store.getCommitment(receivableBefore.commitment_id)
    assert.equal(sidecarAfter.id, sidecarBefore.id)
    assert.equal(sidecarAfter.timezone, 'Asia/Shanghai')
    assert.equal(sidecarAfter.capability, 'todo')
    assert.deepEqual(sidecarAfter.reminderOffsets, normalizeReminderOffsets(['-2d']))
    // New receivable + sidecar under the new project's '回款' matter.
    const liReceivable = store.db.prepare('SELECT r.* FROM receivables r JOIN commitments cm ON cm.id = r.commitment_id WHERE cm.action = ?').get('咨询费')
    assert.ok(liReceivable)
    assert.equal(liReceivable.client_id, li.id)
    assert.equal(liReceivable.project_id, liProject.id)
    assert.equal(liReceivable.amount_minor, 50000)
    assert.equal(liReceivable.currency, 'CNY')
    assert.equal(liReceivable.kind, 'other')
    assert.equal(liReceivable.memo, '新回款备忘')
    const liReceivableMatter = store.getMatter(liReceivable.matter_id)
    assert.equal(liReceivableMatter.title, '回款')
    assert.equal(liReceivableMatter.projectId, liProject.id)
    const liSidecar = store.getCommitment(liReceivable.commitment_id)
    assert.equal(liSidecar.action, '咨询费')
    assert.equal(liSidecar.debtor, 'third:李总')
    assert.equal(liSidecar.creditor, 'me')
    assert.equal(liSidecar.capability, 'todo')
    assert.deepEqual(liSidecar.reminderOffsets, normalizeReminderOffsets(['-1d']))

    // Existing 王工 matters keep their ids; only the two new 李总 matters were added.
    const wangMattersAfter = store.db.prepare('SELECT id, title FROM matters WHERE client_id = ? ORDER BY id').all(wangBefore.id)
    assert.deepEqual(wangMattersAfter, wangMattersBefore)
    assert.equal(store.db.prepare('SELECT COUNT(*) AS c FROM matters').get().c, 4)
    assert.equal(store.db.prepare('SELECT COUNT(*) AS c FROM commitments').get().c, 4)
    assert.equal(store.db.prepare('SELECT COUNT(*) AS c FROM receivables').get().c, 2)
    assert.equal(auditReasons(store).length, 2)
    assert.equal(auditReasons(store)[1], 'import csv clients=1/1/0 projects=1/1/0 commitments=1/1/0 receivables=1/1/0 matters=2 sidecarCommitments=1 files=4')
    assert.equal(store.verifyAudit().ok, true)

    // Re-running the same update input changes nothing: every row falls back to skipped.
    const dataBefore = snapshot(store, TABLES.filter((table) => table !== 'audit'))
    const stable = importCsvMigration(store, { dir, now: NOW, conflict: 'update' })
    assert.equal(stable.ok, true, JSON.stringify(stable.errors))
    assert.deepEqual(stable.counts.clients, { rows: 2, inserted: 0, updated: 0, skipped: 2, failed: 0 })
    assert.deepEqual(stable.counts.projects, { rows: 2, inserted: 0, updated: 0, skipped: 2, failed: 0 })
    assert.deepEqual(stable.counts.commitments, { rows: 2, inserted: 0, updated: 0, skipped: 2, failed: 0 })
    assert.deepEqual(stable.counts.receivables, { rows: 2, inserted: 0, updated: 0, skipped: 2, failed: 0 })
    assert.equal(stable.counts.matters.inserted, 0)
    assert.equal(stable.counts.sidecarCommitments.inserted, 0)
    assert.deepEqual(stable.counts.totals, { rows: 8, inserted: 0, updated: 0, skipped: 8, failed: 0 })
    assert.equal(snapshot(store, TABLES.filter((table) => table !== 'audit')), dataBefore)
    assert.equal(auditReasons(store)[2], 'import csv clients=0/0/2 projects=0/0/2 commitments=0/0/2 receivables=0/0/2 matters=0 sidecarCommitments=0 files=4')
  })
})

test('conflict=skip skips existing rows while inserting new ones in the same run', () => {
  withHome(({ root, store }) => {
    seedFour(store, root)
    const wangBefore = store.findClientByName('王工')
    const projectBefore = store.findProjectByName(wangBefore.id, '官网改版')
    const taskBefore = store.db.prepare("SELECT * FROM commitments WHERE action = '首款提醒'").get()
    const receivableBefore = store.db.prepare('SELECT * FROM receivables ORDER BY rowid').get()
    const sidecarBefore = store.getCommitment(receivableBefore.commitment_id)

    const skipFiles = {
      'clients.csv': ['name,aliases,tags,secrecy,notes', '王工,王总,改标签,2,改备注', '李总,,,0,', ''].join('\n'),
      'projects.csv': ['client,name,started_at,due_at,notes', '王工,官网改版,2026-01-09,2026-07-01,改项目', '李总,新项目,2026-02-01,,', ''].join('\n'),
      'commitments.csv': ['client,project,matter,action,due_at,debtor,creditor,timezone,capability,reminder_offsets', '王工,官网改版,官网改版,首款提醒,2026-12-15,user,me,UTC,none,-2d', '李总,新项目,,新任务,2026-12-20,user,me,Asia/Shanghai,todo,', ''].join('\n'),
      'receivables.csv': ['client,project,matter,label,amount,currency,due_at,kind,memo,reminder_offsets', '王工,官网改版,,尾款,8000.00,CNY,2026-12-31,milestone,改回款,-2d', '李总,新项目,,咨询费,500.00,CNY,2026-12-28,other,新回款备忘,-1d', ''].join('\n'),
    }
    const dir = csvDir(root, 'skip', skipFiles)
    const result = importCsvMigration(store, { dir, now: NOW, conflict: 'skip' })
    assert.equal(result.ok, true, JSON.stringify(result.errors))
    assert.deepEqual(result.counts.clients, { rows: 2, inserted: 1, updated: 0, skipped: 1, failed: 0 })
    assert.deepEqual(result.counts.projects, { rows: 2, inserted: 1, updated: 0, skipped: 1, failed: 0 })
    assert.deepEqual(result.counts.commitments, { rows: 2, inserted: 1, updated: 0, skipped: 1, failed: 0 })
    assert.deepEqual(result.counts.receivables, { rows: 2, inserted: 1, updated: 0, skipped: 1, failed: 0 })
    assert.equal(result.counts.matters.inserted, 2)
    assert.equal(result.counts.sidecarCommitments.inserted, 1)
    assert.deepEqual(result.counts.totals, { rows: 8, inserted: 4, updated: 0, skipped: 4, failed: 0 })

    // Existing rows are byte-for-byte unchanged.
    const wangAfter = store.findClientByName('王工')
    assert.deepEqual(wangAfter.tags, ['老客户'])
    assert.equal(wangAfter.secrecyDefault, 0)
    assert.equal(wangAfter.notes, '原备注')
    const projectAfter = store.findProjectByName(wangAfter.id, '官网改版')
    assert.equal(projectAfter.startedAt, '2026-01-01')
    assert.equal(projectAfter.dueAt, '2026-06-30')
    assert.equal(projectAfter.notes, '旧项目备注')
    const taskAfter = store.getCommitment(taskBefore.id)
    assert.equal(taskAfter.timezone, 'Asia/Shanghai')
    assert.equal(taskAfter.capability, 'todo')
    assert.deepEqual(taskAfter.reminderOffsets, normalizeReminderOffsets(['-1d']))
    const receivableAfter = store.db.prepare('SELECT * FROM receivables WHERE id = ?').get(receivableBefore.id)
    assert.equal(receivableAfter.kind, 'other')
    assert.equal(receivableAfter.memo, '旧回款备注')
    const sidecarAfter = store.getCommitment(sidecarBefore.id)
    assert.equal(sidecarAfter.timezone, 'Asia/Shanghai')
    assert.equal(sidecarAfter.capability, 'todo')
    assert.deepEqual(sidecarAfter.reminderOffsets, normalizeReminderOffsets(['-1d']))

    // New rows were inserted in the same run.
    const li = store.findClientByName('李总')
    assert.ok(li)
    assert.ok(store.findProjectByName(li.id, '新项目'))
    assert.ok(store.db.prepare("SELECT * FROM commitments WHERE action = '新任务'").get())
    assert.ok(store.db.prepare("SELECT r.id FROM receivables r JOIN commitments cm ON cm.id = r.commitment_id WHERE cm.action = '咨询费'").get())
    assert.equal(auditReasons(store)[1], 'import csv clients=1/0/1 projects=1/0/1 commitments=1/0/1 receivables=1/0/1 matters=2 sidecarCommitments=1 files=4')

    // Now every row exists: a second skip run is a pure no-op with one audit row.
    const dataBefore = snapshot(store, TABLES.filter((table) => table !== 'audit'))
    const again = importCsvMigration(store, { dir, now: NOW, conflict: 'skip' })
    assert.equal(again.ok, true, JSON.stringify(again.errors))
    assert.deepEqual(again.counts.clients, { rows: 2, inserted: 0, updated: 0, skipped: 2, failed: 0 })
    assert.deepEqual(again.counts.projects, { rows: 2, inserted: 0, updated: 0, skipped: 2, failed: 0 })
    assert.deepEqual(again.counts.commitments, { rows: 2, inserted: 0, updated: 0, skipped: 2, failed: 0 })
    assert.deepEqual(again.counts.receivables, { rows: 2, inserted: 0, updated: 0, skipped: 2, failed: 0 })
    assert.equal(again.counts.matters.inserted, 0)
    assert.equal(again.counts.sidecarCommitments.inserted, 0)
    assert.equal(snapshot(store, TABLES.filter((table) => table !== 'audit')), dataBefore)
    assert.equal(auditReasons(store)[2], 'import csv clients=0/0/2 projects=0/0/2 commitments=0/0/2 receivables=0/0/2 matters=0 sidecarCommitments=0 files=4')
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('conflict=error reports one E_CSV_CONFLICT per existing row across all four files and writes nothing', () => {
  withHome(({ root, store }) => {
    seedFour(store, root)
    const before = snapshot(store)
    const auditCount = store.listAudit(20).length
    const dir = csvDir(root, 'error', updateFiles())
    const result = importCsvMigration(store, { dir, now: NOW, conflict: 'error' })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.equal(result.rolledBack, false)
    assert.equal(result.audit, null)
    assert.equal(result.errors.length, 4)
    assert.deepEqual(result.errors.map((entry) => ({ code: entry.code, file: entry.file, row: entry.row })), [
      { code: 'E_CSV_CONFLICT', file: 'clients.csv', row: 2 },
      { code: 'E_CSV_CONFLICT', file: 'projects.csv', row: 2 },
      { code: 'E_CSV_CONFLICT', file: 'commitments.csv', row: 2 },
      { code: 'E_CSV_CONFLICT', file: 'receivables.csv', row: 2 },
    ])
    assert.deepEqual(result.counts.clients, { rows: 2, inserted: 1, updated: 0, skipped: 0, failed: 1 })
    assert.deepEqual(result.counts.projects, { rows: 2, inserted: 1, updated: 0, skipped: 0, failed: 1 })
    assert.deepEqual(result.counts.commitments, { rows: 2, inserted: 1, updated: 0, skipped: 0, failed: 1 })
    assert.deepEqual(result.counts.receivables, { rows: 2, inserted: 1, updated: 0, skipped: 0, failed: 1 })
    assert.equal(result.counts.matters.inserted, 2)
    assert.equal(result.counts.sidecarCommitments.inserted, 1)
    assert.deepEqual(result.counts.totals, { rows: 8, inserted: 4, updated: 0, skipped: 0, failed: 4 })
    // Nothing was written: the planned new rows and matters are discarded too.
    assert.equal(snapshot(store), before)
    assert.equal(store.listAudit(20).length, auditCount)
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('dry-run plans update/error outcomes against existing data with zero writes and no audit row', () => {
  withHome(({ root, store }) => {
    seedFour(store, root)
    const dir = csvDir(root, 'dry', updateFiles())
    const before = snapshot(store)
    let mutateCalls = 0
    store.mutate = () => {
      mutateCalls += 1
      throw new Error('dry-run must never call store.mutate()')
    }
    const dryUpdate = importCsvMigration(store, { dir, now: NOW, conflict: 'update', dryRun: true })
    assert.equal(dryUpdate.ok, true, JSON.stringify(dryUpdate.errors))
    assert.equal(dryUpdate.dryRun, true)
    assert.equal(dryUpdate.applied, false)
    assert.equal(dryUpdate.rolledBack, false)
    assert.equal(dryUpdate.audit, null)
    assert.deepEqual(dryUpdate.errors, [])
    assert.deepEqual(dryUpdate.counts.clients, { rows: 2, inserted: 1, updated: 1, skipped: 0, failed: 0 })
    assert.deepEqual(dryUpdate.counts.projects, { rows: 2, inserted: 1, updated: 1, skipped: 0, failed: 0 })
    assert.deepEqual(dryUpdate.counts.commitments, { rows: 2, inserted: 1, updated: 1, skipped: 0, failed: 0 })
    assert.deepEqual(dryUpdate.counts.receivables, { rows: 2, inserted: 1, updated: 1, skipped: 0, failed: 0 })
    assert.equal(dryUpdate.counts.matters.inserted, 2)
    assert.equal(dryUpdate.counts.sidecarCommitments.inserted, 1)
    assert.deepEqual(dryUpdate.counts.totals, { rows: 8, inserted: 4, updated: 4, skipped: 0, failed: 0 })
    assert.equal(mutateCalls, 0)
    assert.equal(snapshot(store), before)

    const dryError = importCsvMigration(store, { dir, now: NOW, conflict: 'error', dryRun: true })
    assert.equal(dryError.ok, false)
    assert.equal(dryError.dryRun, true)
    assert.equal(dryError.applied, false)
    assert.equal(dryError.audit, null)
    assert.equal(dryError.errors.length, 4)
    assert.ok(dryError.errors.every((entry) => entry.code === 'E_CSV_CONFLICT'))
    assert.equal(dryError.counts.totals.inserted, 4)
    assert.equal(dryError.counts.totals.failed, 4)
    assert.equal(mutateCalls, 0)
    assert.equal(snapshot(store), before)
    assert.equal(auditReasons(store).length, 1)
  })
})

test('clients.csv duplicate natural keys via aliases fail the batch with E_CSV_DUPLICATE', () => {
  withHome(({ root, store }) => {
    const dir = csvDir(root, 'client-dup', {
      'clients.csv': [
        'name,aliases',
        '王工,王总',
        '王总工作室,王总',
        '王工工作室,王工',
        '李总,',
        '',
      ].join('\n'),
    })
    const before = snapshot(store)
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.equal(result.audit, null)
    assert.deepEqual(result.errors.map((entry) => ({ code: entry.code, file: entry.file, row: entry.row })), [
      { code: 'E_CSV_DUPLICATE', file: 'clients.csv', row: 3 },
      { code: 'E_CSV_DUPLICATE', file: 'clients.csv', row: 4 },
    ])
    assert.match(result.errors[0].message, /duplicates an earlier row/)
    assert.match(result.errors[1].message, /duplicates an earlier row/)
    assert.deepEqual(result.counts.clients, { rows: 4, inserted: 2, updated: 0, skipped: 0, failed: 2 })
    assert.deepEqual(result.counts.totals, { rows: 4, inserted: 2, updated: 0, skipped: 0, failed: 2 })
    assert.equal(snapshot(store), before)
    assert.equal(store.listAudit(10).length, 0)
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('project, commitment and receivable natural keys reject duplicates inside one file but allow distinct keys', () => {
  withHome(({ root, store }) => {
    const dir = csvDir(root, 'natural-dup', {
      'clients.csv': ['name', '王工', '李总', ''].join('\n'),
      'projects.csv': ['client,name,notes', '王工,官网改版,first', '王工,官网改版,second', '李总,官网改版,other', ''].join('\n'),
      'commitments.csv': [
        'client,matter,action,due_at,debtor,creditor',
        '王工,官网改版,首款提醒,2026-12-15,user,me',
        '王工,官网改版,首款提醒,2026-12-15,user,me',
        '王工,官网改版,首款提醒,2026-12-16,user,me',
        '王工,客户会议,首款提醒,2026-12-15,user,me',
        '',
      ].join('\n'),
      'receivables.csv': [
        'client,label,amount,currency,due_at',
        '王工,尾款,100.00,CNY,2026-12-31',
        '王工,尾款,100.00,CNY,2026-12-31',
        '王工,尾款,100.00,USD,2026-12-31',
        '李总,尾款,100.00,CNY,2026-12-31',
        '',
      ].join('\n'),
    })
    const before = snapshot(store)
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.equal(result.audit, null)
    assert.deepEqual(result.errors.map((entry) => ({ code: entry.code, file: entry.file, row: entry.row })), [
      { code: 'E_CSV_DUPLICATE', file: 'projects.csv', row: 3 },
      { code: 'E_CSV_DUPLICATE', file: 'commitments.csv', row: 3 },
      { code: 'E_CSV_DUPLICATE', file: 'receivables.csv', row: 3 },
    ])
    assert.deepEqual(result.counts.clients, { rows: 2, inserted: 2, updated: 0, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.projects, { rows: 3, inserted: 2, updated: 0, skipped: 0, failed: 1 })
    assert.deepEqual(result.counts.commitments, { rows: 4, inserted: 3, updated: 0, skipped: 0, failed: 1 })
    assert.deepEqual(result.counts.receivables, { rows: 4, inserted: 3, updated: 0, skipped: 0, failed: 1 })
    assert.equal(result.counts.matters.inserted, 4)
    assert.equal(result.counts.sidecarCommitments.inserted, 3)
    assert.deepEqual(result.counts.totals, { rows: 13, inserted: 10, updated: 0, skipped: 0, failed: 3 })
    // Distinct natural keys (different client, due date, matter or currency) were
    // planned, but the three duplicate rows abort the whole batch before writing.
    assert.equal(snapshot(store), before)
    assert.equal(store.listAudit(10).length, 0)
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('the same matter title in commitments.csv and receivables.csv resolves to one matter', () => {
  withHome(({ root, store }) => {
    const dir = csvDir(root, 'shared-matter', {
      'clients.csv': ['name', '王工', ''].join('\n'),
      'commitments.csv': ['client,matter,action,due_at,debtor,creditor', '王工,共同事项,任务A,2026-12-20,user,me', ''].join('\n'),
      'receivables.csv': ['client,matter,label,amount,due_at', '王工,共同事项,尾款,100.00,2026-12-31', ''].join('\n'),
    })
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, true, JSON.stringify(result.errors))
    assert.equal(result.counts.matters.inserted, 1)
    assert.equal(result.counts.commitments.inserted, 1)
    assert.equal(result.counts.receivables.inserted, 1)
    assert.equal(result.counts.sidecarCommitments.inserted, 1)
    assert.deepEqual(result.counts.totals, { rows: 3, inserted: 3, updated: 0, skipped: 0, failed: 0 })
    const matters = store.db.prepare('SELECT * FROM matters').all()
    assert.equal(matters.length, 1)
    assert.equal(matters[0].title, '共同事项')
    const wang = store.findClientByName('王工')
    assert.equal(matters[0].client_id, wang.id)
    assert.equal(matters[0].secrecy, 0)
    const commitments = store.db.prepare('SELECT * FROM commitments ORDER BY rowid').all()
    assert.equal(commitments.length, 2)
    assert.equal(commitments[0].matter_id, matters[0].id)
    assert.equal(commitments[1].matter_id, matters[0].id)
    const receivable = store.db.prepare('SELECT * FROM receivables ORDER BY rowid').get()
    assert.equal(receivable.matter_id, matters[0].id)
    assert.equal(receivable.commitment_id, commitments[1].id)
    assert.equal(auditReasons(store)[0], 'import csv clients=1/0/0 projects=0/0/0 commitments=1/0/0 receivables=1/0/0 matters=1 sidecarCommitments=1 files=3')
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('duplicate natural keys already in the ledger fail closed with E_CSV_CONFLICT', () => {
  withHome(({ root, store }) => {
    const seed = csvDir(root, 'dup-seed', {
      'clients.csv': ['name', '王工', ''].join('\n'),
      'commitments.csv': ['client,matter,action,due_at,debtor,creditor', '王工,官网改版,首款提醒,2026-12-15,user,me', ''].join('\n'),
      'receivables.csv': ['client,matter,label,amount,due_at', '王工,回款,尾款,8000.00,2026-12-31', ''].join('\n'),
    })
    const seeded = importCsvMigration(store, { dir: seed, now: NOW })
    assert.equal(seeded.ok, true, JSON.stringify(seeded.errors))
    // Simulate legacy dirty data: a second commitment and a second receivable
    // with the same natural keys as the seeded rows.
    const task = store.getCommitment(store.db.prepare("SELECT id FROM commitments WHERE action = '首款提醒'").get().id)
    const rcvRow = store.db.prepare('SELECT * FROM receivables ORDER BY rowid').get()
    const sidecar = store.getCommitment(rcvRow.commitment_id)
    store.mutate(() => {
      store.insertCommitment({ ...task, id: 'cm_dup_task' })
      store.insertCommitment({ ...sidecar, id: 'cm_dup_sidecar' })
      store.db.prepare('INSERT INTO receivables(id, commitment_id, client_id, project_id, matter_id, delivery_id, amount_minor, currency, kind, memo, closed_by_payment_id, written_off_at, created_at, updated_at, deleted_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        .run('rcv_dup', 'cm_dup_sidecar', rcvRow.client_id, rcvRow.project_id, rcvRow.matter_id, rcvRow.delivery_id, rcvRow.amount_minor, rcvRow.currency, rcvRow.kind, rcvRow.memo, rcvRow.closed_by_payment_id, rcvRow.written_off_at, rcvRow.created_at, rcvRow.updated_at, rcvRow.deleted_at)
    })
    const before = snapshot(store)
    const auditCount = store.listAudit(20).length
    const dir = csvDir(root, 'dup-run', {
      'commitments.csv': ['client,matter,action,due_at,debtor,creditor', '王工,官网改版,首款提醒,2026-12-15,user,me', ''].join('\n'),
      'receivables.csv': ['client,matter,label,amount,due_at', '王工,回款,尾款,8000.00,2026-12-31', ''].join('\n'),
    })
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.equal(result.audit, null)
    assert.equal(result.errors.length, 2)
    assert.deepEqual(result.errors.map((entry) => ({ code: entry.code, file: entry.file, row: entry.row, message: entry.message })), [
      { code: 'E_CSV_CONFLICT', file: 'commitments.csv', row: 2, message: 'commitments: more than one existing commitment matches this row' },
      { code: 'E_CSV_CONFLICT', file: 'receivables.csv', row: 2, message: 'receivables: more than one existing receivable matches this row' },
    ])
    assert.deepEqual(result.counts.commitments, { rows: 1, inserted: 0, updated: 0, skipped: 0, failed: 1 })
    assert.deepEqual(result.counts.receivables, { rows: 1, inserted: 0, updated: 0, skipped: 0, failed: 1 })
    assert.equal(result.counts.matters.inserted, 0)
    assert.equal(snapshot(store), before)
    assert.equal(store.listAudit(20).length, auditCount)
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('mixed valid and invalid rows across files reject the whole batch and write nothing', () => {
  withHome(({ root, store }) => {
    const dir = csvDir(root, 'mixed', {
      'clients.csv': ['name', '甲', '乙', ''].join('\n'),
      'projects.csv': [
        'client,name,started_at,due_at,notes',
        '甲,项目一,2026-01-01,2026-06-30,ok',
        '甲,项目二,2026-02-30,,bad date',
        '乙,项目三,2026-01-01,,ok',
        '',
      ].join('\n'),
      'commitments.csv': [
        'client,project,matter,action,due_at,debtor,creditor',
        '甲,项目一,事项一,任务一,2026-12-20,user,me',
        '乙,项目三,事项三,任务三,2026-12-21,agent:bot,me',
        '',
      ].join('\n'),
      'receivables.csv': [
        'client,project,matter,label,amount,currency,due_at',
        '甲,项目一,,尾款,8000.00,CNY,2026-12-31',
        '甲,项目一,,坏金额,0.00,CNY,2026-12-31',
        '乙,项目三,,坏日期,10.00,CNY,2026-02-30',
        '乙,项目三,,好金额,10.00,CNY,2026-12-31',
        '',
      ].join('\n'),
    })
    const before = snapshot(store)
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.equal(result.rolledBack, false)
    assert.equal(result.audit, null)
    assert.deepEqual(result.errors.map((entry) => ({ code: entry.code, file: entry.file, row: entry.row, column: entry.column })), [
      { code: 'E_CSV_FIELD', file: 'projects.csv', row: 3, column: 'started_at' },
      { code: 'E_CSV_FIELD', file: 'commitments.csv', row: 3, column: 'debtor' },
      { code: 'E_CSV_FIELD', file: 'receivables.csv', row: 3, column: 'amount' },
      { code: 'E_CSV_FIELD', file: 'receivables.csv', row: 4, column: 'due_at' },
    ])
    assert.deepEqual(result.counts.clients, { rows: 2, inserted: 2, updated: 0, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.projects, { rows: 3, inserted: 2, updated: 0, skipped: 0, failed: 1 })
    assert.deepEqual(result.counts.commitments, { rows: 2, inserted: 1, updated: 0, skipped: 0, failed: 1 })
    assert.deepEqual(result.counts.receivables, { rows: 4, inserted: 2, updated: 0, skipped: 0, failed: 2 })
    assert.equal(result.counts.matters.inserted, 3)
    assert.equal(result.counts.sidecarCommitments.inserted, 2)
    assert.deepEqual(result.counts.totals, { rows: 11, inserted: 7, updated: 0, skipped: 0, failed: 4 })
    // The 7 valid rows and 3 planned matters were only planned, never written.
    assert.equal(snapshot(store), before)
    assert.equal(store.listAudit(10).length, 0)
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('file-level errors (invalid UTF-8 and bad header) reject a batch with valid rows elsewhere', () => {
  withHome(({ root, store }) => {
    const dir = csvDir(root, 'file-errors', {
      'clients.csv': ['name', '甲', ''].join('\n'),
      'projects.csv': Buffer.from([0x6e, 0x61, 0x6d, 0x65, 0x0a, 0xff, 0x80]),
      'commitments.csv': ['client,unknown', '甲,x', ''].join('\n'),
      'receivables.csv': ['client,matter,label,amount', '甲,回款,尾款,100.00', ''].join('\n'),
    })
    const before = snapshot(store)
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.equal(result.audit, null)
    assert.equal(result.errors.length, 3)
    assert.deepEqual(result.errors.map((entry) => ({ code: entry.code, file: entry.file, row: entry.row, column: entry.column })), [
      { code: 'E_CSV_ENCODING', file: 'projects.csv', row: undefined, column: undefined },
      { code: 'E_CSV_COLUMNS', file: 'commitments.csv', row: 1, column: 'unknown' },
      { code: 'E_CSV_COLUMNS', file: 'commitments.csv', row: 1, column: 'action' },
    ])
    assert.match(result.errors[0].message, /not valid UTF-8/)
    assert.match(result.errors[1].message, /unknown column "unknown"/)
    assert.match(result.errors[2].message, /missing required column "action"/)
    assert.deepEqual(result.counts.clients, { rows: 1, inserted: 1, updated: 0, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.projects, { rows: 0, inserted: 0, updated: 0, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.commitments, { rows: 0, inserted: 0, updated: 0, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.receivables, { rows: 1, inserted: 1, updated: 0, skipped: 0, failed: 0 })
    assert.equal(result.counts.matters.inserted, 1)
    assert.equal(result.counts.sidecarCommitments.inserted, 1)
    assert.deepEqual(result.counts.totals, { rows: 2, inserted: 2, updated: 0, skipped: 0, failed: 0 })
    assert.equal(snapshot(store), before)
    assert.equal(store.listAudit(10).length, 0)
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('a store failure after clients, projects, matters and one commitment rolls back the whole multi-file batch', () => {
  withHome(({ root, store }) => {
    const dir = csvDir(root, 'rollback', {
      'clients.csv': ['name', '甲', '乙', ''].join('\n'),
      'projects.csv': ['client,name', '甲,项目一', '乙,项目二', ''].join('\n'),
      'commitments.csv': ['client,project,matter,action,due_at', '甲,项目一,事项一,任务一,2026-12-20', ''].join('\n'),
      'receivables.csv': ['client,project,label,amount,due_at', '甲,项目一,尾款,8000.00,2026-12-31', ''].join('\n'),
    })
    const before = snapshot(store)
    let addClientCalls = 0
    let insertMatterCalls = 0
    let insertCommitmentCalls = 0
    const originalAddClient = store.addClient.bind(store)
    const originalInsertMatter = store.insertMatter.bind(store)
    const originalInsertCommitment = store.insertCommitment.bind(store)
    store.addClient = (input) => {
      addClientCalls += 1
      return originalAddClient(input)
    }
    store.insertMatter = (matter) => {
      insertMatterCalls += 1
      return originalInsertMatter(matter)
    }
    store.insertCommitment = (commitment) => {
      insertCommitmentCalls += 1
      if (insertCommitmentCalls === 2) throw new Error('injected sidecar failure')
      return originalInsertCommitment(commitment)
    }
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.equal(result.rolledBack, true)
    assert.equal(result.audit, null)
    assert.equal(result.errors.length, 1)
    assert.equal(result.errors[0].code, 'E_CSV_WRITE')
    assert.equal(result.errors[0].file, 'receivables.csv')
    assert.equal(result.errors[0].row, 2)
    assert.match(result.errors[0].message, /rolled back: injected sidecar failure/)
    // The earlier writes did run inside the transaction before the injected failure.
    assert.equal(addClientCalls, 2)
    assert.equal(insertMatterCalls, 2)
    assert.equal(insertCommitmentCalls, 2)
    assert.deepEqual(result.counts.clients, { rows: 2, inserted: 2, updated: 0, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.projects, { rows: 2, inserted: 2, updated: 0, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.commitments, { rows: 1, inserted: 1, updated: 0, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.receivables, { rows: 1, inserted: 1, updated: 0, skipped: 0, failed: 0 })
    assert.equal(result.counts.matters.inserted, 2)
    assert.equal(result.counts.sidecarCommitments.inserted, 1)
    assert.deepEqual(result.counts.totals, { rows: 6, inserted: 6, updated: 0, skipped: 0, failed: 0 })
    // Every earlier insert was rolled back and no audit row exists.
    assert.equal(snapshot(store), before)
    assert.equal(store.listAudit(10).length, 0)
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('existing client/project/matter references resolve by id, alias, name and project default matter', () => {
  withHome(({ root, store }) => {
    store.mutate(() => {
      store.addClient({ id: 'cl_wang', name: '王工', aliases: ['王总'] })
      store.addProject({ id: 'prj_web', clientId: 'cl_wang', name: '官网改版' })
      store.insertMatter({
        id: 'm_default', title: '默认事项', status: 'active', domain: 'customer', secrecy: 0,
        participants: [], deadlines: [], openQuestions: [], createdAt: NOW, updatedAt: NOW,
        clientId: 'cl_wang', projectId: 'prj_web',
      })
      store.updateProject('prj_web', { defaultMatterId: 'm_default' })
    })
    const dir = csvDir(root, 'existing-refs', {
      'projects.csv': ['client,name,started_at,due_at,notes', '王总,二期,2026-02-01,,旧改', ''].join('\n'),
      'commitments.csv': [
        'client,project,matter,action,due_at,debtor,creditor',
        'cl_wang,prj_web,默认事项,跟进,2026-12-20,user,me',
        '王总,官网改版,,默认任务,2026-12-21,user,me',
        '',
      ].join('\n'),
      'receivables.csv': ['client,project,matter,label,amount,due_at', '王总,官网改版,默认事项,尾款,8000.00,2026-12-31', ''].join('\n'),
    })
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, true, JSON.stringify(result.errors))
    assert.deepEqual(result.counts.clients, { rows: 0, inserted: 0, updated: 0, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.projects, { rows: 1, inserted: 1, updated: 0, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.commitments, { rows: 2, inserted: 2, updated: 0, skipped: 0, failed: 0 })
    assert.deepEqual(result.counts.receivables, { rows: 1, inserted: 1, updated: 0, skipped: 0, failed: 0 })
    assert.equal(result.counts.matters.inserted, 0)
    assert.equal(result.counts.sidecarCommitments.inserted, 1)
    assert.deepEqual(result.counts.totals, { rows: 4, inserted: 4, updated: 0, skipped: 0, failed: 0 })

    // Project row resolved the existing client through its alias.
    const phase2 = store.findProjectByName('cl_wang', '二期')
    assert.ok(phase2)
    assert.equal(phase2.clientId, 'cl_wang')
    assert.equal(phase2.startedAt, '2026-02-01')
    assert.equal(store.findProjectByName('cl_wang', '官网改版').id, 'prj_web')

    // Both commitment rows reused the existing matter (by title under the project,
    // then by the project's default matter) without creating another matter.
    const commitments = store.db.prepare('SELECT * FROM commitments ORDER BY rowid').all()
    assert.equal(commitments.length, 3) // two file rows + the receivable sidecar
    for (const row of commitments) assert.equal(row.matter_id, 'm_default')
    const followUp = store.getCommitment(commitments[0].id)
    assert.equal(followUp.action, '跟进')
    assert.equal(followUp.debtor, 'user')
    assert.equal(followUp.creditor, 'me')
    assert.equal(store.getCommitment(commitments[1].id).action, '默认任务')

    // Receivable: canonical client id, project by name, matter by title; the
    // sidecar commitment uses the canonical client name, not the alias.
    const receivable = store.db.prepare('SELECT * FROM receivables ORDER BY rowid').get()
    assert.equal(receivable.client_id, 'cl_wang')
    assert.equal(receivable.project_id, 'prj_web')
    assert.equal(receivable.matter_id, 'm_default')
    assert.equal(receivable.amount_minor, 800000)
    const sidecar = store.getCommitment(receivable.commitment_id)
    assert.equal(sidecar.action, '尾款')
    assert.equal(sidecar.debtor, 'third:王工')
    assert.equal(sidecar.creditor, 'me')
    assert.equal(sidecar.matterId, 'm_default')
    assert.equal(sidecar.capability, 'todo')

    assert.equal(store.db.prepare('SELECT COUNT(*) AS c FROM matters').get().c, 1)
    assert.equal(auditReasons(store)[0], 'import csv clients=0/0/0 projects=1/0/0 commitments=2/0/0 receivables=1/0/0 matters=0 sidecarCommitments=1 files=3')
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('archived clients and projects are rejected as CSV references and fail closed', () => {
  withHome(({ root, store }) => {
    store.mutate(() => {
      store.addClient({ id: 'cl_wang', name: '王工' })
      store.addClient({ id: 'cl_old', name: '旧客户', status: 'archived' })
      store.addProject({ id: 'prj_web', clientId: 'cl_wang', name: '官网改版' })
      store.addProject({ id: 'prj_old', clientId: 'cl_wang', name: '旧项目' })
      store.archiveProject('prj_old')
    })
    const dir = csvDir(root, 'archived-refs', {
      'projects.csv': ['client,name', 'cl_old,新项目', ''].join('\n'),
      'commitments.csv': [
        'client,project,action',
        'cl_wang,prj_old,任务一',
        'cl_wang,旧项目,任务二',
        '',
      ].join('\n'),
    })
    const before = snapshot(store)
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.equal(result.audit, null)
    assert.deepEqual(result.errors.map((entry) => ({ code: entry.code, file: entry.file, row: entry.row, column: entry.column })), [
      { code: 'E_CSV_REFERENCE', file: 'projects.csv', row: 2, column: 'client' },
      { code: 'E_CSV_REFERENCE', file: 'commitments.csv', row: 2, column: 'project' },
      { code: 'E_CSV_REFERENCE', file: 'commitments.csv', row: 3, column: 'project' },
    ])
    assert.match(result.errors[0].message, /client is archived or not active/)
    assert.match(result.errors[1].message, /project is not active/)
    assert.match(result.errors[2].message, /project not found for this client/)
    assert.deepEqual(result.counts.projects, { rows: 1, inserted: 0, updated: 0, skipped: 0, failed: 1 })
    assert.deepEqual(result.counts.commitments, { rows: 2, inserted: 0, updated: 0, skipped: 0, failed: 2 })
    assert.equal(result.counts.matters.inserted, 0)
    assert.equal(result.counts.totals.failed, 3)
    assert.equal(snapshot(store), before)
    assert.equal(store.listAudit(10).length, 0)
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('client alias updates: a removed alias cannot be referenced in the same batch, and rollback keeps old data', () => {
  withHome(({ root, store }) => {
    const seed = csvDir(root, 'alias-seed', {
      'clients.csv': ['name,aliases', '王工,王总', ''].join('\n'),
      'projects.csv': ['client,name,started_at,notes', '王工,官网改版,2026-01-01,旧', ''].join('\n'),
    })
    const seeded = importCsvMigration(store, { dir: seed, now: NOW })
    assert.equal(seeded.ok, true, JSON.stringify(seeded.errors))
    const wangBefore = store.findClientByName('王工')
    const projectBefore = store.findProjectByName(wangBefore.id, '官网改版')
    const before = snapshot(store)

    // Update removes alias 王总 while projects.csv still references 王总: fail closed.
    const removedDir = csvDir(root, 'alias-removed', {
      'clients.csv': ['name,aliases', '王工,王总工作室', ''].join('\n'),
      'projects.csv': ['client,name,started_at,notes', '王总,官网改版,2026-01-02,新', ''].join('\n'),
    })
    const removed = importCsvMigration(store, { dir: removedDir, now: NOW, conflict: 'update' })
    assert.equal(removed.ok, false)
    assert.equal(removed.audit, null)
    assert.equal(removed.errors.length, 1)
    assert.equal(removed.errors[0].code, 'E_CSV_REFERENCE')
    assert.match(removed.errors[0].message, /client not found/)
    assert.deepEqual(removed.counts.clients, { rows: 1, inserted: 0, updated: 1, skipped: 0, failed: 0 })
    assert.deepEqual(removed.counts.projects, { rows: 1, inserted: 0, updated: 0, skipped: 0, failed: 1 })
    assert.equal(snapshot(store), before)
    assert.deepEqual(store.findClientByName('王工').aliases, ['王总'])

    // Referencing the new alias works and updates both rows in one batch.
    const newDir = csvDir(root, 'alias-new', {
      'clients.csv': ['name,aliases', '王工,王总工作室', ''].join('\n'),
      'projects.csv': ['client,name,started_at,notes', '王总工作室,官网改版,2026-01-02,新', ''].join('\n'),
    })
    const updated = importCsvMigration(store, { dir: newDir, now: NOW, conflict: 'update' })
    assert.equal(updated.ok, true, JSON.stringify(updated.errors))
    assert.deepEqual(updated.counts.clients, { rows: 1, inserted: 0, updated: 1, skipped: 0, failed: 0 })
    assert.deepEqual(updated.counts.projects, { rows: 1, inserted: 0, updated: 1, skipped: 0, failed: 0 })
    const wangAfter = store.findClientByName('王工')
    assert.deepEqual(wangAfter.aliases, ['王总工作室'])
    const projectAfter = store.findProjectByName(wangAfter.id, '官网改版')
    assert.equal(projectAfter.id, projectBefore.id)
    assert.equal(projectAfter.startedAt, '2026-01-02')
    assert.equal(projectAfter.notes, '新')
    assert.equal(auditReasons(store).length, 2)
    assert.equal(auditReasons(store)[1], 'import csv clients=0/1/0 projects=0/1/0 commitments=0/0/0 receivables=0/0/0 matters=0 sidecarCommitments=0 files=2')
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('a commitments.csv row can match an existing receivable sidecar commitment under skip/error/update', () => {
  withHome(({ root, store }) => {
    const seed = csvDir(root, 'sidecar-seed', {
      'clients.csv': ['name', '王工', ''].join('\n'),
      'receivables.csv': ['client,label,amount,due_at', '王工,尾款,8000.00,2026-12-31', ''].join('\n'),
    })
    const seeded = importCsvMigration(store, { dir: seed, now: NOW })
    assert.equal(seeded.ok, true, JSON.stringify(seeded.errors))
    const receivableBefore = store.db.prepare('SELECT * FROM receivables ORDER BY rowid').get()
    const sidecarBefore = store.getCommitment(receivableBefore.commitment_id)
    const matterBefore = store.getMatter(sidecarBefore.matterId)
    assert.equal(matterBefore.title, '回款')
    assert.equal(store.db.prepare('SELECT COUNT(*) AS c FROM matters').get().c, 1)

    const dir = csvDir(root, 'sidecar-run', {
      'commitments.csv': [
        'client,matter,action,due_at,debtor,creditor,timezone,capability,reminder_offsets',
        '王工,回款,尾款,2026-12-31,third:王工,me,UTC,none,-2d',
        '',
      ].join('\n'),
    })
    const afterSeedData = snapshot(store, TABLES.filter((table) => table !== 'audit'))

    // skip: the sidecar row exists, nothing changes, one audit row is still written.
    const skipped = importCsvMigration(store, { dir, now: NOW, conflict: 'skip' })
    assert.equal(skipped.ok, true, JSON.stringify(skipped.errors))
    assert.deepEqual(skipped.counts.commitments, { rows: 1, inserted: 0, updated: 0, skipped: 1, failed: 0 })
    assert.equal(skipped.counts.matters.inserted, 0)
    assert.equal(skipped.counts.sidecarCommitments.inserted, 0)
    assert.equal(snapshot(store, TABLES.filter((table) => table !== 'audit')), afterSeedData)
    assert.equal(auditReasons(store)[1], 'import csv clients=0/0/0 projects=0/0/0 commitments=0/0/1 receivables=0/0/0 matters=0 sidecarCommitments=0 files=1')

    // error: fail closed, no writes, no audit row.
    const afterSkip = snapshot(store)
    const auditAfterSkip = store.listAudit(20).length
    const errored = importCsvMigration(store, { dir, now: NOW, conflict: 'error' })
    assert.equal(errored.ok, false)
    assert.equal(errored.audit, null)
    assert.equal(errored.errors.length, 1)
    assert.equal(errored.errors[0].code, 'E_CSV_CONFLICT')
    assert.equal(errored.errors[0].file, 'commitments.csv')
    assert.equal(errored.errors[0].row, 2)
    assert.match(errored.errors[0].message, /commitment already exists/)
    assert.equal(snapshot(store), afterSkip)
    assert.equal(store.listAudit(20).length, auditAfterSkip)

    // update: only the sidecar's non-key fields change; the receivable is untouched.
    const updated = importCsvMigration(store, { dir, now: NOW, conflict: 'update' })
    assert.equal(updated.ok, true, JSON.stringify(updated.errors))
    assert.deepEqual(updated.counts.commitments, { rows: 1, inserted: 0, updated: 1, skipped: 0, failed: 0 })
    assert.equal(updated.counts.matters.inserted, 0)
    assert.equal(updated.counts.sidecarCommitments.inserted, 0)
    const sidecarAfter = store.getCommitment(sidecarBefore.id)
    assert.equal(sidecarAfter.timezone, 'UTC')
    assert.equal(sidecarAfter.capability, 'none')
    assert.deepEqual(sidecarAfter.reminderOffsets, normalizeReminderOffsets(['-2d']))
    assert.equal(sidecarAfter.action, '尾款')
    assert.equal(sidecarAfter.debtor, 'third:王工')
    assert.equal(sidecarAfter.creditor, 'me')
    assert.equal(sidecarAfter.matterId, sidecarBefore.matterId)
    const receivableAfter = store.db.prepare('SELECT * FROM receivables ORDER BY rowid').get()
    assert.deepEqual(receivableAfter, receivableBefore)
    assert.equal(store.db.prepare('SELECT COUNT(*) AS c FROM matters').get().c, 1)
    assert.equal(auditReasons(store)[2], 'import csv clients=0/0/0 projects=0/0/0 commitments=0/1/0 receivables=0/0/0 matters=0 sidecarCommitments=0 files=1')
    assert.equal(store.verifyAudit().ok, true)
  })
})

test('ambiguous duplicate matter titles fail closed instead of attaching to the first matter', () => {
  // Project-scoped title with two active matches: fail closed, but a matter id
  // disambiguates and imports normally.
  withHome(({ root, store }) => {
    store.mutate(() => {
      store.addClient({ id: 'cl_wang', name: '王工' })
      store.addProject({ id: 'prj_web', clientId: 'cl_wang', name: '官网改版' })
      for (const id of ['m_dup1', 'm_dup2']) {
        store.insertMatter({
          id, title: '同名事项', status: 'active', domain: 'customer', secrecy: 0,
          participants: [], deadlines: [], openQuestions: [], createdAt: NOW, updatedAt: NOW,
          clientId: 'cl_wang', projectId: 'prj_web',
        })
      }
    })
    const before = snapshot(store)
    const auditBefore = store.listAudit(20).length
    const dir = csvDir(root, 'ambiguous-project-title', {
      'commitments.csv': ['client,project,matter,action,due_at,debtor,creditor', '王工,官网改版,同名事项,跟进,2026-12-20,user,me', ''].join('\n'),
    })
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.ok(
      result.errors.some((entry) => entry.code === 'E_CSV_CONFLICT' && /more than one active matter in this project has this title/.test(entry.message)),
      JSON.stringify(result.errors),
    )
    assert.equal(snapshot(store), before)
    assert.equal(store.listAudit(20).length, auditBefore)

    const byIdDir = csvDir(root, 'ambiguous-project-by-id', {
      'commitments.csv': ['client,project,matter,action,due_at,debtor,creditor', '王工,官网改版,m_dup2,跟进,2026-12-20,user,me', ''].join('\n'),
    })
    const byId = importCsvMigration(store, { dir: byIdDir, now: NOW })
    assert.equal(byId.ok, true, JSON.stringify(byId.errors))
    assert.equal(store.db.prepare('SELECT matter_id FROM commitments').get().matter_id, 'm_dup2')
  })

  // Root-level default title with two active matches: fail closed.
  withHome(({ root, store }) => {
    store.mutate(() => {
      store.addClient({ id: 'cl_wang', name: '王工' })
      for (const id of ['m_root1', 'm_root2']) {
        store.insertMatter({
          id, title: '迁移导入', status: 'active', domain: 'customer', secrecy: 0,
          participants: [], deadlines: [], openQuestions: [], createdAt: NOW, updatedAt: NOW,
          clientId: 'cl_wang',
        })
      }
    })
    const before = snapshot(store)
    const dir = csvDir(root, 'ambiguous-root-default', {
      'commitments.csv': ['client,project,matter,action,due_at,debtor,creditor', '王工,,,跟进,2026-12-20,user,me', ''].join('\n'),
    })
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.ok(
      result.errors.some((entry) => entry.code === 'E_CSV_CONFLICT' && /more than one active matter has the default title/.test(entry.message)),
      JSON.stringify(result.errors),
    )
    assert.equal(snapshot(store), before)
  })

  // Project default title with two active matches and no project defaultMatterId.
  withHome(({ root, store }) => {
    store.mutate(() => {
      store.addClient({ id: 'cl_wang', name: '王工' })
      store.addProject({ id: 'prj_web', clientId: 'cl_wang', name: '官网改版' })
      for (const id of ['m_p1', 'm_p2']) {
        store.insertMatter({
          id, title: '迁移导入', status: 'active', domain: 'customer', secrecy: 0,
          participants: [], deadlines: [], openQuestions: [], createdAt: NOW, updatedAt: NOW,
          clientId: 'cl_wang', projectId: 'prj_web',
        })
      }
    })
    const before = snapshot(store)
    const dir = csvDir(root, 'ambiguous-project-default', {
      'commitments.csv': ['client,project,matter,action,due_at,debtor,creditor', '王工,官网改版,,跟进,2026-12-20,user,me', ''].join('\n'),
    })
    const result = importCsvMigration(store, { dir, now: NOW })
    assert.equal(result.ok, false)
    assert.equal(result.applied, false)
    assert.ok(
      result.errors.some((entry) => entry.code === 'E_CSV_CONFLICT' && /more than one active matter in this project has the default title/.test(entry.message)),
      JSON.stringify(result.errors),
    )
    assert.equal(snapshot(store), before)
  })
})
