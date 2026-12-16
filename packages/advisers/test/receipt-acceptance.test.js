// 0.7.0: operator-recorded delivery acceptance in delivery receipt manifest v2.
//
// Acceptance is an operator-entered record (schema v23 columns written by
// `deliveries accept`), never an e-signature or proof of receipt. The receipt
// manifest carries it as additive `deliveries[].acceptance`; both the Node and
// browser verifiers validate its shape and warn that it is unverified.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test, { after } from 'node:test'
import { tosEnv } from './tos-fixture.js'

// Never touch the real ~/.advisers: isolate every path under a fresh mktemp dir.
const sandboxRoot = mkdtempSync(join(tmpdir(), 'advisers-receipt-acceptance-'))
process.env.ADVISERS_HOME = join(sandboxRoot, 'home')
after(() => { rmSync(sandboxRoot, { recursive: true, force: true }) })

const { buildReceiptPack, RECEIPT_MANIFEST_VERSION } = await import('../lib/evidence.js')
const { verifyReceiptPackDir } = await import('../lib/receipt-verify.js')
const { receiptVerifyPageRuntime, RECEIPT_VERIFY_HTML_VERSION } = await import('../lib/receipt-verify-html.js')
const { DELIVERY_ACCEPT_LIMITS, DELIVERY_ACCEPT_METHODS } = await import('../lib/acceptance-contract.js')
const { SqliteStore } = await import('../lib/sqlite.js')

const bin = fileURLToPath(new URL('../bin/advisers.js', import.meta.url))
const FIXED_NOW = '2026-12-16T03:04:05.000Z'
const ACCEPTED_AT = '2026-12-16T02:03:04.000Z'
const ACCEPTANCE = { acceptedAt: ACCEPTED_AT, acceptedBy: '王工', method: 'email', evidenceRef: '<reply@example.com>' }
const FLAT_ACCEPTANCE = {
  acceptedAt: ACCEPTED_AT,
  acceptedBy: '王工',
  acceptMethod: 'email',
  acceptEvidenceRef: '<reply@example.com>',
}

function sha256(data) {
  return createHash('sha256').update(data).digest('hex')
}

function buf(value) {
  if (Buffer.isBuffer(value)) return value
  if (value instanceof Uint8Array) return Buffer.from(value.buffer, value.byteOffset, value.byteLength)
  return Buffer.from(String(value), 'utf8')
}

let dirCounter = 0
function newDir(name) {
  dirCounter += 1
  const dir = join(sandboxRoot, name + '-' + dirCounter)
  mkdirSync(dir, { recursive: true })
  return dir
}

function deliveriesWith(extra = {}) {
  return [
    {
      id: 'del_1',
      title: '报价单',
      tool: 'template:quote',
      createdAt: FIXED_NOW,
      files: [{ name: 'quote.txt', content: 'quote bytes\n' }],
      ...extra,
    },
    {
      id: 'del_2',
      title: '会议纪要',
      tool: 'template:minutes',
      createdAt: FIXED_NOW,
      files: [{ name: 'minutes.txt', content: 'minutes bytes\n' }],
    },
  ]
}

async function buildPack(name, { deliveries, outDir = true } = {}) {
  const dir = newDir(name)
  const target = outDir ? join(dir, 'pack') : undefined
  const pack = await buildReceiptPack({
    deliveries: deliveries ?? deliveriesWith(),
    verifyResults: [{ source: 'advisers verify', ok: true, checkedAt: null, errors: [], checks: [], summary: null }],
    env: { advisersVersion: '0.7.0-test', nodeVersion: 'v-test', platform: 'test', templateName: null, templateVersion: null, command: 'test' },
    recipient: { name: '王工', email: 'wang@example.com' },
    now: FIXED_NOW,
    docxBuilder: false,
    ...(outDir ? { outDir: target } : {}),
  })
  return { pack, outDir: target, dir }
}

function packEntries(pack) {
  return Object.keys(pack.files).sort().map((path) => ({ path, bytes: buf(pack.files[path]) }))
}

function resealVirtual(pack, mutate) {
  const manifest = JSON.parse(pack.files['manifest.json'])
  mutate(manifest)
  const manifestText = JSON.stringify(manifest, null, 2) + '\n'
  const sumsText = pack.files['SHA256SUMS']
    .split('\n')
    .filter(Boolean)
    .map((line) => (line.endsWith('  manifest.json') ? sha256(manifestText) + '  manifest.json' : line))
    .join('\n') + '\n'
  const files = packEntries(pack).map((entry) => {
    if (entry.path === 'manifest.json') return { path: entry.path, bytes: Buffer.from(manifestText) }
    if (entry.path === 'SHA256SUMS') return { path: entry.path, bytes: Buffer.from(sumsText) }
    return entry
  })
  return { files, manifestText, sumsText }
}

function resealDir(dir, mutate) {
  const manifestPath = join(dir, 'manifest.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  mutate(manifest)
  const manifestText = JSON.stringify(manifest, null, 2) + '\n'
  writeFileSync(manifestPath, manifestText)
  const sumsPath = join(dir, 'SHA256SUMS')
  const sumsText = readFileSync(sumsPath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => (line.endsWith('  manifest.json') ? sha256(manifestText) + '  manifest.json' : line))
    .join('\n') + '\n'
  writeFileSync(sumsPath, sumsText)
}

function cliEnv(home) {
  return tosEnv(home, {
    ...process.env,
    ADVISERS_HOME: home,
    ADVISERS_CORE_LOCAL: '1',
    ADVISERS_OFFICE_LOCAL: '1',
    ADVISERS_STORE: 'sqlite',
  })
}
function run(home, args) {
  return spawnSync(process.execPath, [bin, ...args], { env: cliEnv(home), encoding: 'utf8', timeout: 120000 })
}
function runJson(home, args) {
  const result = run(home, args)
  assert.equal(result.status, 0, result.stderr || result.stdout)
  return JSON.parse(result.stdout)
}

test('acceptance contract constants stay aligned with delivery-accept', async () => {
  const deliveryAccept = await import('../lib/delivery-accept.js')
  assert.deepEqual(deliveryAccept.DELIVERY_ACCEPT_METHODS, DELIVERY_ACCEPT_METHODS)
  assert.deepEqual(deliveryAccept.DELIVERY_ACCEPT_LIMITS, DELIVERY_ACCEPT_LIMITS)
})

test('receipt manifest carries operator acceptance; README/receipt.docx disclose it; both verifiers accept', async () => {
  const { pack, outDir } = await buildPack('accepted', { deliveries: deliveriesWith(FLAT_ACCEPTANCE) })
  assert.equal(pack.summary.version, RECEIPT_MANIFEST_VERSION)
  assert.equal(pack.summary.acceptanceCount, 1)
  assert.equal(pack.summary.fileCount, 6)

  const manifest = JSON.parse(pack.files['manifest.json'])
  assert.equal(manifest.version, 2)
  assert.deepEqual(manifest.deliveries[0].acceptance, ACCEPTANCE)
  assert.equal('acceptance' in manifest.deliveries[1], false)

  const readme = pack.files['README.txt']
  assert.match(readme, /acceptance:  1 operator-recorded \(unverified; not e-signatures\)/)
  assert.match(readme, /acceptance: operator-recorded 2026-12-16T02:03:04\.000Z by 王工 via email; evidenceRef <reply@example\.com>/)
  assert.match(readme, /not verified; not an e-signature or proof of receipt/)
  assert.match(readme, /Delivery acceptance fields are operator-entered records/)

  const receipt = buf(pack.files['receipt.docx'])
  assert.ok(receipt.includes(Buffer.from('交付验收（操作者记录）')))
  assert.ok(receipt.includes(Buffer.from('王工')))
  assert.ok(receipt.includes(Buffer.from('&lt;reply@example.com&gt;')))
  assert.ok(receipt.includes(Buffer.from('非电子签名')))

  const nodeResult = verifyReceiptPackDir(outDir)
  assert.equal(nodeResult.ok, true, nodeResult.errors.join(' | '))
  assert.equal(nodeResult.acceptancesRecorded, 1)
  assert.ok(nodeResult.warnings.some((warning) => /operator-recorded delivery acceptance/.test(warning)))

  const htmlResult = receiptVerifyPageRuntime({}).verifyReceiptPack({ files: packEntries(pack) })
  assert.equal(htmlResult.ok, true, htmlResult.errors.join(' | '))
  assert.equal(htmlResult.acceptancesRecorded, 1)
  assert.ok(htmlResult.warnings.some((warning) => /operator-recorded delivery acceptance/.test(warning)))
  assert.equal(htmlResult.pageVersion, RECEIPT_VERIFY_HTML_VERSION)
})

test('a pack without acceptance keeps the old row shape and does not warn about acceptance', async () => {
  const { pack, outDir } = await buildPack('unaccepted')
  assert.equal(pack.summary.acceptanceCount, 0)
  const manifest = JSON.parse(pack.files['manifest.json'])
  assert.equal('acceptance' in manifest.deliveries[0], false)
  assert.equal(/acceptance:/.test(pack.files['README.txt']), false)
  assert.equal(buf(pack.files['receipt.docx']).includes(Buffer.from('交付验收（操作者记录）')), false)

  const nodeResult = verifyReceiptPackDir(outDir)
  assert.equal(nodeResult.ok, true, nodeResult.errors.join(' | '))
  assert.equal(nodeResult.acceptancesRecorded, 0)
  assert.equal(nodeResult.warnings.some((warning) => /operator-recorded delivery acceptance/.test(warning)), false)

  const htmlResult = receiptVerifyPageRuntime({}).verifyReceiptPack({ files: packEntries(pack) })
  assert.equal(htmlResult.ok, true, htmlResult.errors.join(' | '))
  assert.equal(htmlResult.acceptancesRecorded, 0)
  assert.equal(htmlResult.warnings.some((warning) => /operator-recorded delivery acceptance/.test(warning)), false)
})

test('builder accepts nested or matching flat acceptance and rejects partial/conflicting/invalid records', async () => {
  const nested = await buildPack('nested', {
    deliveries: deliveriesWith({ acceptance: { ...ACCEPTANCE, acceptedAt: new Date(ACCEPTED_AT), acceptedBy: '  王工  ' } }),
  })
  assert.deepEqual(JSON.parse(nested.pack.files['manifest.json']).deliveries[0].acceptance, ACCEPTANCE)

  const both = await buildPack('both', { deliveries: deliveriesWith({ ...FLAT_ACCEPTANCE, acceptance: ACCEPTANCE }) })
  assert.deepEqual(JSON.parse(both.pack.files['manifest.json']).deliveries[0].acceptance, ACCEPTANCE)

  const rejects = async (extra, pattern) => {
    await assert.rejects(buildPack('reject', { deliveries: deliveriesWith(extra) }), pattern)
  }
  await rejects({ acceptedAt: ACCEPTED_AT }, /all four of acceptedAt\/acceptedBy\/acceptMethod\/acceptEvidenceRef/)
  await rejects({ acceptance: { ...ACCEPTANCE, evidenceRef: '' } }, /acceptance\.evidenceRef must be a non-empty string/)
  await rejects({ acceptance: { ...ACCEPTANCE, acceptedBy: '   ' } }, /acceptance\.acceptedBy must be a non-empty string/)
  await rejects({ acceptance: 'email' }, /acceptance must be an object/)
  await rejects({ acceptance: { ...ACCEPTANCE, method: 'fax' } }, /acceptance\.method must be one of/)
  await rejects({ acceptance: { ...ACCEPTANCE, acceptedAt: 'not-a-date' } }, /acceptance\.acceptedAt must be a valid ISO-8601 instant/)
  await rejects(
    { ...FLAT_ACCEPTANCE, acceptedBy: 'a'.repeat(DELIVERY_ACCEPT_LIMITS.acceptedBy + 1) },
    /acceptance\.acceptedBy is too long/,
  )
  await rejects({ ...FLAT_ACCEPTANCE, acceptedBy: 'a\nb' }, /acceptance\.acceptedBy must be a single line/)
  await rejects({ ...FLAT_ACCEPTANCE, acceptEvidenceRef: '/tmp/scan.pdf' }, /must not be an absolute file path/)
  await rejects({ ...FLAT_ACCEPTANCE, acceptEvidenceRef: 'C:\\scan.pdf' }, /must not be an absolute file path/)
  await rejects(
    { ...FLAT_ACCEPTANCE, acceptance: { ...ACCEPTANCE, acceptedBy: '李工' } },
    /acceptance fields conflict with delivery\.acceptance/,
  )
  await rejects({ ...FLAT_ACCEPTANCE, acceptedAt: undefined }, /all four of acceptedAt\/acceptedBy\/acceptMethod\/acceptEvidenceRef/)
})

test('both verifiers reject malformed acceptance in a resealed v2 manifest and accept its removal', async () => {
  const { pack, outDir } = await buildPack('verify-invalid', { deliveries: deliveriesWith(FLAT_ACCEPTANCE) })
  const cases = [
    ['not-object', (manifest) => { manifest.deliveries[0].acceptance = 'email' }, 'acceptance must be an object'],
    ['missing-at', (manifest) => { delete manifest.deliveries[0].acceptance.acceptedAt }, 'acceptance.acceptedAt must be an ISO-8601 UTC timestamp'],
    ['bad-at', (manifest) => { manifest.deliveries[0].acceptance.acceptedAt = '2026-12-16' }, 'acceptance.acceptedAt must be an ISO-8601 UTC timestamp'],
    ['empty-by', (manifest) => { manifest.deliveries[0].acceptance.acceptedBy = '' }, 'acceptance.acceptedBy must be a non-empty string'],
    ['whitespace-by', (manifest) => { manifest.deliveries[0].acceptance.acceptedBy = '   ' }, 'acceptance.acceptedBy must be a non-empty string'],
    ['space-ref', (manifest) => { manifest.deliveries[0].acceptance.evidenceRef = ' /tmp/scan.pdf' }, 'acceptance.evidenceRef must not have leading or trailing whitespace'],
    ['long-by', (manifest) => { manifest.deliveries[0].acceptance.acceptedBy = 'a'.repeat(DELIVERY_ACCEPT_LIMITS.acceptedBy + 1) }, 'acceptance.acceptedBy is too long'],
    ['newline-by', (manifest) => { manifest.deliveries[0].acceptance.acceptedBy = 'a\nb' }, 'acceptance.acceptedBy must be a single line without control characters'],
    ['bad-method', (manifest) => { manifest.deliveries[0].acceptance.method = 'fax' }, 'acceptance.method must be one of'],
    ['abs-ref', (manifest) => { manifest.deliveries[0].acceptance.evidenceRef = '/tmp/scan.pdf' }, 'acceptance.evidenceRef must not be an absolute file path'],
    ['empty-ref', (manifest) => { manifest.deliveries[0].acceptance.evidenceRef = '' }, 'acceptance.evidenceRef must be a non-empty string'],
    ['long-ref', (manifest) => { manifest.deliveries[0].acceptance.evidenceRef = 'a'.repeat(DELIVERY_ACCEPT_LIMITS.evidenceRef + 1) }, 'acceptance.evidenceRef is too long'],
  ]
  for (const [suffix, mutate, needle] of cases) {
    const dir = join(newDir('invalid-' + suffix), 'pack')
    cpSync(outDir, dir, { recursive: true })
    resealDir(dir, mutate)
    const nodeResult = verifyReceiptPackDir(dir)
    assert.equal(nodeResult.ok, false, suffix + ' should fail the Node verifier')
    assert.ok(nodeResult.errors.some((error) => error.includes(needle)), suffix + ' node: ' + nodeResult.errors.join(' | '))

    const htmlResult = receiptVerifyPageRuntime({}).verifyReceiptPack(resealVirtual(pack, mutate))
    assert.equal(htmlResult.ok, false, suffix + ' should fail the browser verifier')
    assert.ok(htmlResult.errors.some((error) => error.includes(needle)), suffix + ' html: ' + htmlResult.errors.join(' | '))
  }

  // The acceptance object is optional: removing it keeps a valid pack.
  const removedDir = join(newDir('acceptance-removed'), 'pack')
  cpSync(outDir, removedDir, { recursive: true })
  resealDir(removedDir, (manifest) => { delete manifest.deliveries[0].acceptance })
  assert.equal(verifyReceiptPackDir(removedDir).ok, true)
  const removedHtml = receiptVerifyPageRuntime({}).verifyReceiptPack(resealVirtual(pack, (manifest) => { delete manifest.deliveries[0].acceptance }))
  assert.equal(removedHtml.ok, true, removedHtml.errors.join(' | '))
})

test('CLI: deliveries accept enters the receipt manifest, README and offline verify output', () => {
  const root = mkdtempSync(join(tmpdir(), 'advisers-receipt-accept-cli-'))
  const home = join(root, 'home')
  const work = join(root, 'work')
  mkdirSync(home, { recursive: true })
  mkdirSync(work, { recursive: true })
  try {
    const matter = runJson(home, ['matter', 'add', '验收回执测试', '--json']).matter
    const artifact = join(work, 'quote.txt')
    writeFileSync(artifact, 'quote bytes\n')
    let deliveryId
    {
      const store = new SqliteStore(join(home, 'state.db'))
      try {
        deliveryId = store.addDelivery({
          matterId: matter.id,
          conversationId: 'local',
          files: [artifact],
          tool: 'template:quote',
          title: '报价单',
          validation: 'txt',
        })
      } finally {
        store.close?.()
      }
    }
    const accepted = runJson(home, ['deliveries', 'accept', deliveryId, '--by', '王工', '--method', 'email', '--evidence-ref', '<reply@example.com>', '--at', ACCEPTED_AT, '--json'])
    assert.deepEqual(accepted.acceptance, { deliveryId, ...ACCEPTANCE })

    const out = join(work, 'pack')
    const payload = runJson(home, ['deliveries', '--receipt', '--out', out])
    assert.equal(payload.ok, true)
    assert.equal(payload.acceptanceCount, 1)
    assert.equal(payload.verification.ok, true)

    const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'))
    assert.deepEqual(manifest.deliveries[0].acceptance, ACCEPTANCE)
    const readme = readFileSync(join(out, 'README.txt'), 'utf8')
    assert.match(readme, /acceptance:  1 operator-recorded/)
    assert.match(readme, /evidenceRef <reply@example\.com>/)
    assert.ok(readFileSync(join(out, 'verify.html'), 'utf8').includes('advisers-receipt-verifier-2'))

    const verified = runJson(home, ['evidence', 'verify', out])
    assert.equal(verified.ok, true)
    assert.equal(verified.acceptancesRecorded, 1)
    assert.ok(verified.warnings.some((warning) => /operator-recorded delivery acceptance/.test(warning)))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
