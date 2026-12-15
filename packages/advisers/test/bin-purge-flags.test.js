import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { tosEnv } from './tos-fixture.js'
import { SqliteStore } from '../lib/sqlite.js'

const bin = fileURLToPath(new URL('../bin/advisers.js', import.meta.url))

function setup(prefix) {
  const root = mkdtempSync(join(tmpdir(), 'advisers-purge-flags-' + prefix + '-'))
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
function readDb(home, fn) {
  const store = new SqliteStore(join(home, 'state.db'), { readOnly: true })
  try { return fn(store) } finally { store.close?.() }
}
function makeEml(root) {
  const file = join(root, 'old.eml')
  writeFileSync(file, [
    'From: a@example.com',
    'To: b@example.com',
    'Subject: 旧邮件',
    'Date: Thu, 12 Nov 2020 09:00:00 +0800',
    'Message-ID: <flags-test@example.com>',
    '',
    '旧邮件正文。',
    '',
  ].join('\n'))
  return file
}

test('kb purge rejects --dry-run together with --yes and keeps the document', () => {
  const { root, home } = setup('kb')
  try {
    const source = join(root, 'doc.txt')
    writeFileSync(source, '这是测试知识库文档。\n')
    const id = runJson(home, ['kb', 'add', source, '--title', '测试', '--json']).added[0].id
    const rejected = run(home, ['kb', 'purge', id, '--dry-run', '--yes', '--json'])
    assert.equal(rejected.status, 1, rejected.stdout)
    assert.match(rejected.stderr, /E_USAGE/)
    assert.match(rejected.stderr, /--dry-run and --yes are mutually exclusive/)
    assert.equal(readDb(home, (store) => Number(store.db.prepare('SELECT COUNT(*) AS n FROM kb_documents WHERE id = ?').get(id).n)), 1)

    const dry = runJson(home, ['kb', 'purge', id, '--dry-run', '--json'])
    assert.equal(dry.dryRun, true)
    assert.equal(readDb(home, (store) => Number(store.db.prepare('SELECT COUNT(*) AS n FROM kb_documents WHERE id = ?').get(id).n)), 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('mail purge rejects --dry-run together with --yes and keeps the body', () => {
  const { root, home } = setup('mail')
  try {
    runJson(home, ['mail', 'import', makeEml(root), '--json'])
    const rejected = run(home, ['mail', 'purge', '--older-than', '1d', '--dry-run', '--yes', '--json'])
    assert.equal(rejected.status, 1, rejected.stdout)
    assert.match(rejected.stderr, /--dry-run and --yes are mutually exclusive/)
    const row = readDb(home, (store) => store.db.prepare('SELECT COUNT(*) AS n, MAX(LENGTH(body_text)) AS len FROM mail_messages').get())
    assert.equal(Number(row.n), 1)
    assert.ok(Number(row.len) > 0)

    const dry = runJson(home, ['mail', 'purge', '--older-than', '1d', '--dry-run', '--json'])
    assert.equal(dry.dryRun, true)
    const still = readDb(home, (store) => store.db.prepare('SELECT MAX(LENGTH(body_text)) AS len FROM mail_messages').get())
    assert.ok(Number(still.len) > 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('mail account remove --purge-messages refuses when the safety backup fails, then succeeds with a backup', () => {
  const { root, home } = setup('account')
  try {
    runJson(home, ['mail', 'import', makeEml(root), '--json'])
    writeFileSync(join(home, 'backups'), 'not a directory\n')
    const refused = run(home, ['mail', 'account', 'rm', 'acct_local_eml', '--purge-messages', '--json'])
    assert.equal(refused.status, 1, refused.stdout)
    assert.match(refused.stderr, /E_BACKUP_DIR_FAILED/)
    assert.equal(readDb(home, (store) => Number(store.db.prepare('SELECT COUNT(*) AS n FROM mail_messages').get().n)), 1)

    rmSync(join(home, 'backups'))
    const removed = runJson(home, ['mail', 'account', 'rm', 'acct_local_eml', '--purge-messages', '--json'])
    assert.equal(removed.messagesDeleted, 1)
    assert.equal(readDb(home, (store) => Number(store.db.prepare('SELECT COUNT(*) AS n FROM mail_messages').get().n)), 0)
    assert.ok(readdirSync(join(home, 'backups')).some((file) => file.includes('-pre-mail-account-rm.db')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
