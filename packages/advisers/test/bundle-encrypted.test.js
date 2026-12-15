import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { kbPageRebuild } from '../lib/kb-pages.js'
import { SCHEMA_VERSION, SqliteStore, openReadStore } from '../lib/sqlite.js'
import {
  BUNDLE_DATA_TABLES,
  BUNDLE_MANIFEST_FILE,
  BUNDLE_SHA256SUMS_FILE,
  buildBundle,
  compareBundleDirs,
  exportBundle,
  importBundle,
  verifyBundleDir,
} from '../lib/bundle.js'
import { decryptJson, encryptJson } from '../lib/vault.js'
import { assertPrivateMode } from './win-compat.mjs'

// Opt-in encrypted bundle (vault AES-256-GCM + scrypt envelope). Every fixture
// is a mkdtemp() home/directory; the real ~/.advisers is never read or written.

const NOW = '2026-11-01T00:00:00.000Z'
const EXPORTED_AT = '2026-11-22T00:00:00.000Z'
const SHA = 'ab'.repeat(32)
const NL = String.fromCharCode(10)
const PASSPHRASE = 'correct-horse-battery-staple-9'
const WRONG_PASSPHRASE = 'wrong-passphrase-1234'
const MARKERS = ['SECRET_NOTE_7f3a', 'SECRET_MAIL_7f3a', 'SECRET_KB_7f3a', 'SECRET_FACT_7f3a']

function makeRoot(prefix) {
  const root = mkdtempSync(join(tmpdir(), prefix))
  return { root, home: join(root, 'source-home') }
}

function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function ledgerSnapshot() {
  return {
    version: 1,
    matters: [{
      id: 'm1', title: 'Encrypted bundle matter', status: 'active', domain: 'general', secrecy: 0,
      participants: ['王工'], deadlines: [], openQuestions: [], createdAt: NOW, updatedAt: NOW,
      clientId: 'cl_1', projectId: 'pj_1',
    }],
    facts: [{
      id: 'f1', matterId: 'm1', subject: '客户', predicate: '预算', object: 'SECRET_FACT_7f3a',
      recordedAt: NOW, authority: 'user', confidence: 0.9, status: 'active',
    }],
    commitments: [{
      id: 'cm_1', matterId: 'm1', debtor: 'user', creditor: '王工', action: '发送报价',
      timezone: 'Asia/Shanghai', status: 'open', evidence: [], capability: 'quote', createdAt: NOW,
    }],
    preferences: [], links: [], updates: [], routes: { activeMatter: 'm1' }, routines: [], routinePatches: [],
  }
}

function seedHome(home) {
  mkdirSync(home, { recursive: true })
  const dbPath = join(home, 'state.db')
  const store = new SqliteStore(dbPath)
  store.saveWithAudit(ledgerSnapshot(), { actor: 'local', action: 'encrypted.seed.ledger', allowed: true, reason: null })
  store.transaction(() => {
    store.db.prepare('INSERT INTO clients(id,name,name_norm,aliases,status,tags,secrecy_default,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run('cl_1', '王工', '王工', '[]', 'active', '[]', 1, 'SECRET_NOTE_7f3a', NOW, NOW)
    store.db.prepare('INSERT INTO projects(id,client_id,name,name_norm,status,started_at,due_at,default_matter_id,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
      .run('pj_1', 'cl_1', '年报项目', '年报项目', 'active', NOW, null, 'm1', null, NOW, NOW)
    store.db.prepare('INSERT INTO sessions(conversation_id,matter_id,title,created_at,updated_at) VALUES(?,?,?,?,?)')
      .run('cv_1', 'm1', '报价讨论', NOW, NOW)
    store.db.prepare('INSERT INTO turns(id,conversation_id,seq,role,content,created_at) VALUES(?,?,?,?,?,?)')
      .run('tr_1', 'cv_1', 1, 'user', '整理报价', NOW)
    store.db.prepare('INSERT INTO deliveries(id,matter_id,conversation_id,files,tool,title,validation,created_at,client_id,project_id) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run('dv_1', 'm1', 'cv_1', '[]', 'quote', '报价 v1', null, NOW, 'cl_1', 'pj_1')
    store.db.prepare('INSERT INTO kb_documents(id,kind,title,client_id,project_id,matter_id,source_name,source_sha256,mime,size_bytes,encoding,extractor,status,secrecy,needs_ocr,truncated,text_bytes,chunk_count,safety,created_at,captured_at,deleted_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run('kb_1', 'note', '会议纪要', 'cl_1', 'pj_1', 'm1', 'minutes.md', SHA, 'text/markdown', 42, 'utf8', 'local', 'active', 0, 0, 0, 12, 1, null, NOW, NOW, null)
    store.db.prepare('INSERT INTO kb_chunks(id,doc_id,seq,text,char_count) VALUES(?,?,?,?,?)')
      .run('kc_1', 'kb_1', 1, 'SECRET_KB_7f3a', 6)
    store.db.prepare('INSERT INTO kb_fact_links(fact_id,doc_id,chunk_id,relation,created_at) VALUES(?,?,?,?,?)')
      .run('f1', 'kb_1', 'kc_1', 'source', NOW)
    store.db.prepare('INSERT INTO mail_accounts(id,name,host,port,tls,username,mailbox,status,retention_days,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
      .run('ma_1', '工作邮箱', 'imap.example.com', 993, 'tls', 'wang@example.com', 'INBOX', 'active', 30, NOW, NOW)
    store.db.prepare('INSERT INTO mail_messages(id,account_id,mailbox,uid,dedupe_key,from_addr,subject,received_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run('mm_1', 'ma_1', 'INBOX', 7, 'dd_1', 'wang@example.com', 'SECRET_MAIL_7f3a', NOW, NOW, NOW)
    store.db.prepare('INSERT INTO receivables(id,commitment_id,client_id,project_id,matter_id,delivery_id,amount_minor,currency,kind,memo,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
      .run('rc_1', 'cm_1', 'cl_1', 'pj_1', 'm1', 'dv_1', 100000, 'CNY', 'quote', null, NOW, NOW)
    store.db.prepare('INSERT INTO payments(id,client_id,commitment_id,amount_minor,currency,paid_at,method,memo,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run('pm_1', 'cl_1', 'cm_1', 50000, 'CNY', NOW, 'bank', null, NOW, NOW)
  })
  store.appendAudit({ actor: 'local', action: 'encrypted.seed.audit', allowed: true, reason: null })
  kbPageRebuild(store, {})
  const snapshot = {}
  for (const table of BUNDLE_DATA_TABLES) snapshot[table] = store.db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all()
  store.close()
  return { home, dbPath, snapshot }
}

function dataTablesOf(dbPath) {
  const store = openReadStore(dbPath)
  try {
    const snapshot = {}
    for (const table of BUNDLE_DATA_TABLES) snapshot[table] = store.db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all()
    return snapshot
  } finally { store.close() }
}

function listFiles(root, relativeDir = '') {
  const out = []
  const dir = relativeDir ? join(root, ...relativeDir.split('/')) : root
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const relative = relativeDir ? relativeDir + '/' + entry.name : entry.name
    if (entry.isDirectory()) out.push(...listFiles(root, relative))
    else out.push(relative)
  }
  return out.sort()
}

function copyBundle(root, pristine, name) {
  const dir = join(root, 'bundle-' + name)
  cpSync(pristine, dir, { recursive: true })
  return dir
}

/** Recompute manifest.files + SHA256SUMS after an outer-file edit. */
function resealOuter(dir) {
  const manifestPath = join(dir, BUNDLE_MANIFEST_FILE)
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const records = listFiles(dir)
    .filter((name) => name !== BUNDLE_MANIFEST_FILE && name !== BUNDLE_SHA256SUMS_FILE)
    .map((name) => ({ path: name, size: statSync(join(dir, ...name.split('/'))).size, sha256: sha256Hex(readFileSync(join(dir, ...name.split('/')))) }))
  manifest.files = records
  manifest.fileCount = records.length
  manifest.checksumCount = records.length + 1
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + NL)
  const lines = listFiles(dir).filter((name) => name !== BUNDLE_SHA256SUMS_FILE)
    .map((name) => sha256Hex(readFileSync(join(dir, ...name.split('/')))) + '  ' + name)
  writeFileSync(join(dir, BUNDLE_SHA256SUMS_FILE), lines.join(NL) + NL)
}

function exportEncrypted(root, home, name) {
  const dir = join(root, name)
  const exported = exportBundle({ home, outDir: dir, encrypted: true, passphrase: PASSPHRASE, generatedAt: EXPORTED_AT })
  assert.equal(exported.ok, true, JSON.stringify(exported.errors))
  return { dir, exported }
}

test('encrypted export -> verify -> dry-run -> clean-home import round-trips with no plaintext or passphrase on disk', () => {
  const { root, home } = makeRoot('advisers-bundle-enc-roundtrip-')
  try {
    const source = seedHome(home)
    const { dir, exported } = exportEncrypted(root, home, 'bundle-encrypted')
    assert.equal(exported.encrypted, true)
    assert.equal(exported.encryption.alg, 'aes-256-gcm')
    assert.equal(exported.encryption.kdf, 'scrypt')
    assert.equal(exported.encryption.file, 'payload.enc.json')
    assert.equal(exported.verification.ok, true, JSON.stringify(exported.verification.errors))
    assert.equal(exported.verification.encrypted, true)
    assert.deepEqual(Object.keys(exported.counts).sort(), [...BUNDLE_DATA_TABLES])
    assert.equal(exported.schemaVersion, SCHEMA_VERSION)

    // The encrypted directory carries only outer metadata + ciphertext; no
    // plaintext ledger/projections, private keys, credentials or passphrase.
    const files = listFiles(dir)
    assert.deepEqual(files, ['FORMAT.md', 'IMPORT.md', 'SHA256SUMS', 'manifest.json', 'payload.enc.json'])
    assert.equal(files.some((name) => name === 'ledger.json' || name === 'facts.md' || name.startsWith('kb/') || name.startsWith('pages/')), false)
    assert.equal(files.some((name) => name.includes('credentials') || name.includes('audit.key') || name.includes('audit-anchor')), false)
    for (const name of files) {
      const text = readFileSync(join(dir, ...name.split('/'))).toString('utf8')
      for (const marker of MARKERS) assert.equal(text.includes(marker), false, marker + ' leaked into ' + name)
      assert.equal(text.includes(PASSPHRASE), false, 'passphrase leaked into ' + name)
      assert.equal(text.includes('BEGIN PRIVATE KEY'), false, 'private key leaked into ' + name)
      assert.equal(text.includes('BEGIN RSA PRIVATE KEY'), false, 'private key leaked into ' + name)
      assert.equal(text.includes('ADVISERS_IMAP_PASS'), false, 'credential env name leaked into ' + name)
    }
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
    assert.equal(manifest.encryption.alg, 'aes-256-gcm')
    assert.match(manifest.encryption.keyCheck, /^[0-9a-f]{64}$/)
    assert.equal(manifest.format, 'advisers-bundle')
    assert.equal(manifest.version, 1)
    assert.equal(manifest.verificationBasis, 'local-checksums-only')
    assertPrivateMode(dir, 0o700, 'encrypted bundle directory')
    assertPrivateMode(join(dir, 'payload.enc.json'), 0o600, 'payload.enc.json')

    // Missing passphrase is refused; correct passphrase verifies.
    const noPass = verifyBundleDir(dir)
    assert.equal(noPass.ok, false)
    assert.equal(noPass.code, 'E_BUNDLE_PASSPHRASE')
    assert.equal(noPass.encrypted, true)
    assert.match(noPass.errors.join(' | '), /requires a passphrase/i)

    const verified = verifyBundleDir(dir, { passphrase: PASSPHRASE })
    assert.equal(verified.ok, true, JSON.stringify(verified.errors))
    assert.equal(verified.encrypted, true)
    assert.equal(verified.encryption.file, 'payload.enc.json')
    assert.equal(verified.dataDigest, exported.dataDigest)
    assert.equal(verified.computedDataDigest, exported.dataDigest)
    assert.equal(verified.payload, undefined)
    const withPayload = verifyBundleDir(dir, { passphrase: PASSPHRASE, includePayload: true })
    assert.equal(withPayload.ok, true)
    assert.equal(withPayload.payload.ledger.matters[0].id, 'm1')
    assert.equal(withPayload.payload.data.clients[0].notes, 'SECRET_NOTE_7f3a')
    const expectedOk = verifyBundleDir(dir, { passphrase: PASSPHRASE, expectDataDigest: exported.dataDigest })
    assert.equal(expectedOk.ok, true, JSON.stringify(expectedOk.errors))
    assert.equal(expectedOk.dataDigestMatch, true)
    const expectedBad = verifyBundleDir(dir, { passphrase: PASSPHRASE, expectDataDigest: '0'.repeat(64) })
    assert.equal(expectedBad.ok, false)
    assert.equal(expectedBad.code, 'E_BUNDLE_TAMPERED')
    assert.equal(expectedBad.dataDigestMatch, false)

    // dry-run decrypts/verifies in memory and writes nothing (no HOME creation).
    const dryHome = join(root, 'dry-target-home')
    const dryRun = importBundle({ home: dryHome, bundleDir: dir, dryRun: true, passphrase: PASSPHRASE })
    assert.equal(dryRun.ok, true, JSON.stringify(dryRun.errors))
    assert.equal(dryRun.dryRun, true)
    assert.equal(dryRun.bootstrap, true)
    assert.equal(dryRun.encrypted, true)
    assert.equal(dryRun.dataDigest, exported.dataDigest)
    assert.equal(existsSync(dryHome), false, 'dry-run must not create the target HOME')

    // Real import into a clean mkdtemp home restores the same dataDigest/counts.
    const targetHome = join(root, 'target-home')
    const imported = importBundle({ home: targetHome, bundleDir: dir, passphrase: PASSPHRASE })
    assert.equal(imported.ok, true, JSON.stringify(imported.errors))
    assert.equal(imported.bootstrap, true)
    assert.equal(imported.encrypted, true)
    assert.equal(imported.encryption.alg, 'aes-256-gcm')
    assert.equal(imported.dataDigest, exported.dataDigest)
    assert.deepEqual(imported.counts, exported.counts)
    const targetTables = dataTablesOf(join(targetHome, 'state.db'))
    assert.deepEqual(targetTables, source.snapshot)

    // A re-export from the imported home compares equal with the encrypted bundle.
    const reExport = exportEncrypted(root, targetHome, 'bundle-reexport')
    const compared = compareBundleDirs(dir, reExport.dir, { passphrase: PASSPHRASE })
    assert.equal(compared.ok, true, JSON.stringify(compared.errors))
    assert.equal(compared.match, true)
    assert.equal(compared.a.encrypted, true)
    assert.equal(compared.b.encrypted, true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('wrong or missing passphrase fails closed before any write and is distinguishable from tamper', () => {
  const { root, home } = makeRoot('advisers-bundle-enc-passphrase-')
  try {
    seedHome(home)
    const { dir } = exportEncrypted(root, home, 'bundle-encrypted')

    const missing = verifyBundleDir(dir)
    assert.equal(missing.ok, false)
    assert.equal(missing.code, 'E_BUNDLE_PASSPHRASE')
    assert.match(missing.errors.join(' | '), /requires a passphrase/i)

    const wrong = verifyBundleDir(dir, { passphrase: WRONG_PASSPHRASE })
    assert.equal(wrong.ok, false)
    assert.equal(wrong.code, 'E_BUNDLE_PASSPHRASE')
    assert.match(wrong.errors.join(' | '), /wrong passphrase/i)
    assert.equal(wrong.computedDataDigest, null)

    const dryWrong = importBundle({ home: join(root, 'wrong-dry-home'), bundleDir: dir, dryRun: true, passphrase: WRONG_PASSPHRASE })
    assert.equal(dryWrong.ok, false)
    assert.equal(dryWrong.code, 'E_BUNDLE_PASSPHRASE')
    assert.equal(existsSync(join(root, 'wrong-dry-home')), false)

    const wrongHome = join(root, 'wrong-target-home')
    const wrongImport = importBundle({ home: wrongHome, bundleDir: dir, passphrase: WRONG_PASSPHRASE })
    assert.equal(wrongImport.ok, false)
    assert.equal(wrongImport.code, 'E_BUNDLE_PASSPHRASE')
    assert.equal(wrongImport.encrypted, true)
    assert.equal(existsSync(wrongHome), false, 'no HOME or DB may be created for a wrong passphrase')

    const missingImport = importBundle({ home: join(root, 'missing-target-home'), bundleDir: dir })
    assert.equal(missingImport.ok, false)
    assert.equal(missingImport.code, 'E_BUNDLE_PASSPHRASE')
    assert.equal(existsSync(join(root, 'missing-target-home')), false)

    const noPassExportDir = join(root, 'encrypted-without-passphrase')
    const noPassExport = exportBundle({ home, outDir: noPassExportDir, encrypted: true })
    assert.equal(noPassExport.ok, false)
    assert.equal(noPassExport.code, 'E_BUNDLE_PASSPHRASE')
    assert.equal(existsSync(noPassExportDir), false)

    const shortExportDir = join(root, 'encrypted-short-passphrase')
    const shortExport = exportBundle({ home, outDir: shortExportDir, encrypted: true, passphrase: 'short' })
    assert.equal(shortExport.ok, false)
    assert.equal(shortExport.code, 'E_BUNDLE_PASSPHRASE')
    assert.equal(existsSync(shortExportDir), false)

    const wrongCompare = compareBundleDirs(dir, dir, { passphrase: WRONG_PASSPHRASE })
    assert.equal(wrongCompare.ok, false)
    assert.equal(wrongCompare.code, 'E_BUNDLE_PASSPHRASE')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('tampering with the outer ciphertext or the inner encrypted ledger is E_BUNDLE_TAMPERED', () => {
  const { root, home } = makeRoot('advisers-bundle-enc-tamper-')
  try {
    seedHome(home)
    const { dir } = exportEncrypted(root, home, 'bundle-encrypted')

    // Outer tamper: edit one ciphertext character without recomputing SHA256SUMS.
    const outerTampered = copyBundle(root, dir, 'outer-tampered')
    const payloadPath = join(outerTampered, 'payload.enc.json')
    const envelope = JSON.parse(readFileSync(payloadPath, 'utf8'))
    const last = envelope.data[envelope.data.length - 1]
    envelope.data = envelope.data.slice(0, -1) + (last === 'A' ? 'B' : 'A')
    writeFileSync(payloadPath, JSON.stringify(envelope, null, 2) + NL)
    const outerResult = verifyBundleDir(outerTampered, { passphrase: PASSPHRASE })
    assert.equal(outerResult.ok, false)
    assert.equal(outerResult.code, 'E_BUNDLE_TAMPERED', JSON.stringify(outerResult.errors))
    assert.match(outerResult.errors.join(' | '), /hash mismatch: payload\.enc\.json/)
    assert.equal(outerResult.errors.join(' | ').includes('wrong passphrase'), false)

    // Ciphertext tamper with recomputed outer checksums: the correct passphrase
    // is proven by keyCheck, so the AEAD failure is classified as tamper; the
    // same directory with a wrong passphrase is still a passphrase error.
    const resealedTamper = copyBundle(root, dir, 'resealed-tamper')
    const resealedPayload = join(resealedTamper, 'payload.enc.json')
    const resealedEnvelope = JSON.parse(readFileSync(resealedPayload, 'utf8'))
    const resealedLast = resealedEnvelope.data[resealedEnvelope.data.length - 1]
    resealedEnvelope.data = resealedEnvelope.data.slice(0, -1) + (resealedLast === 'A' ? 'B' : 'A')
    writeFileSync(resealedPayload, JSON.stringify(resealedEnvelope, null, 2) + NL)
    resealOuter(resealedTamper)
    const resealedRight = verifyBundleDir(resealedTamper, { passphrase: PASSPHRASE })
    assert.equal(resealedRight.ok, false)
    assert.equal(resealedRight.code, 'E_BUNDLE_TAMPERED', JSON.stringify(resealedRight.errors))
    assert.match(resealedRight.errors.join(' | '), /authentication failed after the passphrase was verified/)
    const resealedWrong = verifyBundleDir(resealedTamper, { passphrase: WRONG_PASSPHRASE })
    assert.equal(resealedWrong.ok, false)
    assert.equal(resealedWrong.code, 'E_BUNDLE_PASSPHRASE')

    // Inner tamper: decrypt, alter the ledger, re-encrypt and re-seal the outer
    // checksums. The AEAD tag is valid, but the recomputed dataDigest differs.
    const innerTampered = copyBundle(root, dir, 'inner-tampered')
    const innerPayloadPath = join(innerTampered, 'payload.enc.json')
    const innerEnvelope = JSON.parse(readFileSync(innerPayloadPath, 'utf8'))
    const decrypted = decryptJson(innerEnvelope, PASSPHRASE)
    const ledgerRecord = decrypted.files.find((record) => record.path === 'ledger.json')
    const ledgerPayload = JSON.parse(Buffer.from(ledgerRecord.dataBase64, 'base64').toString('utf8'))
    ledgerPayload.data.clients[0].notes = 'TAMPERED_NOTE'
    const alteredBytes = Buffer.from(JSON.stringify(ledgerPayload, null, 2) + NL, 'utf8')
    ledgerRecord.size = alteredBytes.length
    ledgerRecord.sha256 = sha256Hex(alteredBytes)
    ledgerRecord.dataBase64 = alteredBytes.toString('base64')
    writeFileSync(innerPayloadPath, JSON.stringify(encryptJson(decrypted, PASSPHRASE), null, 2) + NL)
    resealOuter(innerTampered)
    const innerResult = verifyBundleDir(innerTampered, { passphrase: PASSPHRASE })
    assert.equal(innerResult.ok, false)
    assert.equal(innerResult.code, 'E_BUNDLE_TAMPERED', JSON.stringify(innerResult.errors))
    assert.match(innerResult.errors.join(' | '), /dataDigest mismatch/)
    assert.equal(existsSync(join(root, 'tampered-target-home')), false)
    const tamperedImport = importBundle({ home: join(root, 'tampered-target-home'), bundleDir: innerTampered, passphrase: PASSPHRASE })
    assert.equal(tamperedImport.ok, false)
    assert.equal(tamperedImport.code, 'E_BUNDLE_TAMPERED')
    assert.equal(existsSync(join(root, 'tampered-target-home')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('plaintext bundle v1 stays unchanged and readable; encrypted and plaintext bundles compare equal', () => {
  const { root, home } = makeRoot('advisers-bundle-enc-legacy-')
  try {
    seedHome(home)
    const plainDir = join(root, 'bundle-plain')
    const plain = exportBundle({ home, outDir: plainDir, generatedAt: EXPORTED_AT })
    assert.equal(plain.ok, true, JSON.stringify(plain.errors))
    assert.equal(plain.encrypted, false)
    assert.equal(plain.encryption, null)
    assert.equal(existsSync(join(plainDir, 'ledger.json')), true)
    assert.equal(existsSync(join(plainDir, 'facts.md')), true)
    assert.equal(existsSync(join(plainDir, 'payload.enc.json')), false)
    const plainManifest = JSON.parse(readFileSync(join(plainDir, 'manifest.json'), 'utf8'))
    assert.equal('encryption' in plainManifest, false, 'plaintext manifest bytes/shape stay unchanged')

    const verifiedPlain = verifyBundleDir(plainDir)
    assert.equal(verifiedPlain.ok, true, JSON.stringify(verifiedPlain.errors))
    assert.equal(verifiedPlain.encrypted, false)
    assert.equal(verifiedPlain.encryption, null)
    const verifiedPlainWithPass = verifyBundleDir(plainDir, { passphrase: PASSPHRASE })
    assert.equal(verifiedPlainWithPass.ok, true, 'plaintext bundles ignore an unrelated passphrase')

    const targetHome = join(root, 'plain-target-home')
    const importedPlain = importBundle({ home: targetHome, bundleDir: plainDir })
    assert.equal(importedPlain.ok, true, JSON.stringify(importedPlain.errors))
    assert.equal(importedPlain.encrypted, false)
    assert.equal(importedPlain.dataDigest, plain.dataDigest)

    const { dir: encryptedDir, exported: encrypted } = exportEncrypted(root, home, 'bundle-encrypted')
    assert.equal(encrypted.dataDigest, plain.dataDigest)
    const matched = compareBundleDirs(plainDir, encryptedDir, { passphrase: PASSPHRASE })
    assert.equal(matched.ok, true, JSON.stringify(matched.errors))
    assert.equal(matched.match, true)
    assert.equal(matched.a.encrypted, false)
    assert.equal(matched.b.encrypted, true)
    const noPassCompare = compareBundleDirs(plainDir, encryptedDir)
    assert.equal(noPassCompare.ok, false)
    assert.equal(noPassCompare.code, 'E_BUNDLE_PASSPHRASE')

    // buildBundle itself opts in only with encrypted:true + passphrase.
    const builtEncrypted = buildBundle({ home, encrypted: true, passphrase: PASSPHRASE, generatedAt: EXPORTED_AT })
    assert.equal(builtEncrypted.ok, true, JSON.stringify(builtEncrypted.errors))
    assert.equal(builtEncrypted.encrypted, true)
    assert.equal(builtEncrypted.files.has('payload.enc.json'), true)
    assert.equal(builtEncrypted.files.has('ledger.json'), false)
    const builtNoPass = buildBundle({ home, encrypted: true })
    assert.equal(builtNoPass.ok, false)
    assert.equal(builtNoPass.code, 'E_BUNDLE_PASSPHRASE')
    const builtPlain = buildBundle({ home, generatedAt: EXPORTED_AT })
    assert.equal(builtPlain.ok, true)
    assert.equal(builtPlain.files.has('ledger.json'), true)
    assert.equal(builtPlain.files.has('payload.enc.json'), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
