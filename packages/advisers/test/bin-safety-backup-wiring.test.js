import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { tosEnv } from './tos-fixture.js'
import { SqliteStore } from '../lib/sqlite.js'

// 0.5.2: the 0.5.0 release notes announced a fail-closed managed safety backup
// before destructive commands, but only import --replace/bundle import took a
// recovery copy. These tests pin the four wired CLI paths: when the backup
// cannot be written, the command must exit 1 and leave the data untouched; when
// it can, the managed backup must exist before the destructive write.

const bin = fileURLToPath(new URL('../bin/advisers.js', import.meta.url))

function setup(prefix) {
  const root = mkdtempSync(join(tmpdir(), 'advisers-safety-wiring-' + prefix + '-'))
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

/** Make the managed backup directory unusable without touching the database. */
function breakBackups(home) {
  writeFileSync(join(home, 'backups'), 'not a directory\n')
}

test('purge refuses to delete when the safety backup cannot be written, then succeeds once it can', () => {
  const { root, home } = setup('purge')
  try {
    const made = runJson(home, ['matter', 'add', '测试事项', '--json'])
    const id = made.matter.id
    breakBackups(home)

    const refused = run(home, ['purge', id, '--yes'])
    assert.equal(refused.status, 1, refused.stdout)
    assert.match(refused.stderr, /E_BACKUP_DIR_FAILED/)
    assert.match(refused.stderr, /nothing was deleted/)
    const row = readDb(home, (store) => store.db.prepare('SELECT status, title FROM matters WHERE id = ?').get(id))
    assert.equal(row.status, 'active')
    assert.equal(row.title, '测试事项')

    rmSync(join(home, 'backups'))
    const purged = run(home, ['purge', id, '--yes'])
    assert.equal(purged.status, 0, purged.stderr)
    assert.match(purged.stdout, /safety backup:/)
    assert.ok(readdirSync(join(home, 'backups')).some((file) => file.includes('-pre-purge.db')))
    const after = readDb(home, (store) => store.db.prepare('SELECT status, title FROM matters WHERE id = ?').get(id))
    assert.equal(after.status, 'archived')
    assert.equal(after.title, '[purged]')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('kb purge refuses to delete a document when the safety backup fails', () => {
  const { root, home } = setup('kb')
  try {
    const source = join(root, 'doc.txt')
    writeFileSync(source, '这是测试知识库文档。\n')
    const added = runJson(home, ['kb', 'add', source, '--title', '测试文档', '--json'])
    const id = added.added[0].id
    breakBackups(home)

    const refused = run(home, ['kb', 'purge', id, '--yes', '--json'])
    assert.equal(refused.status, 1, refused.stdout)
    assert.match(refused.stderr, /E_BACKUP_DIR_FAILED/)
    const count = readDb(home, (store) => Number(store.db.prepare('SELECT COUNT(*) AS n FROM kb_documents WHERE id = ?').get(id).n))
    assert.equal(count, 1, 'the document must still exist')

    rmSync(join(home, 'backups'))
    const purged = run(home, ['kb', 'purge', id, '--yes', '--json'])
    assert.equal(purged.status, 0, purged.stderr)
    assert.ok(readdirSync(join(home, 'backups')).some((file) => file.includes('-pre-kb-purge.db')))
    assert.equal(readDb(home, (store) => Number(store.db.prepare('SELECT COUNT(*) AS n FROM kb_documents WHERE id = ?').get(id).n)), 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('mail purge refuses to clear bodies when the safety backup fails', () => {
  const { root, home } = setup('mail')
  try {
    const eml = join(root, 'a.eml')
    writeFileSync(eml, [
      'From: a@example.com',
      'To: b@example.com',
      'Subject: 测试邮件',
      'Date: Thu, 12 Nov 2020 09:00:00 +0800',
      'Message-ID: <safety-wiring@example.com>',
      '',
      '这是一封测试邮件正文。',
      '',
    ].join('\n'))
    runJson(home, ['mail', 'import', eml, '--json'])
    breakBackups(home)

    const refused = run(home, ['mail', 'purge', '--older-than', '1d', '--yes', '--json'])
    assert.equal(refused.status, 1, refused.stdout)
    assert.match(refused.stderr, /E_BACKUP_DIR_FAILED/)
    const row = readDb(home, (store) => store.db.prepare('SELECT COUNT(*) AS n, MAX(LENGTH(body_text)) AS len FROM mail_messages').get())
    assert.equal(Number(row.n), 1)
    assert.ok(Number(row.len) > 0, 'the body must still be present')

    rmSync(join(home, 'backups'))
    const purged = run(home, ['mail', 'purge', '--older-than', '1d', '--yes', '--json'])
    assert.equal(purged.status, 0, purged.stderr)
    assert.ok(readdirSync(join(home, 'backups')).some((file) => file.includes('-pre-mail-purge.db')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('client merge refuses to merge when the safety backup fails', () => {
  const { root, home } = setup('clients')
  try {
    const source = runJson(home, ['client', 'add', '甲公司', '--json']).client
    const target = runJson(home, ['client', 'add', '乙公司', '--json']).client
    breakBackups(home)

    const refused = run(home, ['client', 'merge', source.id, target.id, '--json'])
    assert.equal(refused.status, 1, refused.stdout)
    assert.match(refused.stderr, /E_BACKUP_DIR_FAILED/)
    const rows = readDb(home, (store) => store.db.prepare('SELECT id, status FROM clients WHERE id IN (?, ?) ORDER BY id').all(source.id, target.id))
    assert.equal(rows.length, 2)
    assert.ok(rows.every((row) => row.status === 'active'))

    rmSync(join(home, 'backups'))
    const merged = run(home, ['client', 'merge', source.id, target.id, '--json'])
    assert.equal(merged.status, 0, merged.stderr)
    assert.ok(readdirSync(join(home, 'backups')).some((file) => file.includes('-pre-client-merge.db')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
