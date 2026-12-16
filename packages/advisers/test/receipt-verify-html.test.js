import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'

// Never touch the real ~/.advisers: isolate every path under a fresh mktemp dir.
const sandboxRoot = mkdtempSync(join(tmpdir(), 'advisers-receipt-verify-html-'))
process.env.ADVISERS_HOME = join(sandboxRoot, 'home')
after(() => { rmSync(sandboxRoot, { recursive: true, force: true }) })

const {
  buildReceiptPack,
  RECEIPT_MANIFEST_FORMAT,
  RECEIPT_MANIFEST_VERSION,
  RECEIPT_MANIFEST_VERSIONS,
  RECEIPT_VERIFY_HTML_FILE,
} = await import('../lib/evidence.js')
const { verifyReceiptPackDir } = await import('../lib/receipt-verify.js')
const { buildReceiptVerifyHtml, receiptVerifyPageRuntime } = await import('../lib/receipt-verify-html.js')

const FIXED_NOW = '2026-01-02T03:04:05.000Z'
const DELIVERY_PATH = 'deliveries/del_1/quote.txt'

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

async function buildPack(name, { outDir = true } = {}) {
  const dir = newDir(name)
  const target = outDir ? join(dir, 'pack') : undefined
  const pack = await buildReceiptPack({
    deliveries: [
      {
        id: 'del_1',
        title: '交付 1',
        tool: 'deliver',
        createdAt: FIXED_NOW,
        files: [{ name: 'quote.txt', content: '报价单内容 v1\n' }],
      },
    ],
    verifyResults: [{ source: 'advisers verify', ok: true, checkedAt: null, errors: [], checks: [], summary: null }],
    env: { advisersVersion: 'test', nodeVersion: 'v-test', platform: 'test', templateName: null, templateVersion: null, command: 'test' },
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

function expectVerifyFailure(dir, needle) {
  const result = verifyReceiptPackDir(dir)
  assert.equal(result.ok, false, 'expected verification failure')
  assert.ok(result.errors.some((error) => error.includes(needle)), 'expected error containing ' + needle + ', got: ' + result.errors.join(' | '))
  return result
}

function writeLegacyPack(name) {
  const dir = join(newDir(name), 'legacy')
  mkdirSync(join(dir, 'deliveries', 'del_legacy'), { recursive: true })
  const artifactPath = 'deliveries/del_legacy/report.txt'
  const artifactBytes = Buffer.from('legacy delivered bytes')
  const receiptBytes = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('word/document.xml')])
  const quote = 'legacy quote'
  const manifest = {
    format: RECEIPT_MANIFEST_FORMAT,
    version: 1,
    createdAt: FIXED_NOW,
    generator: { advisersVersion: '0.3.1', nodeVersion: 'v-test', platform: 'test', templateName: null, templateVersion: null, command: 'test' },
    recipient: null,
    deliveries: [{
      id: 'del_legacy',
      title: 'legacy',
      tool: null,
      createdAt: null,
      validation: null,
      files: [{ path: artifactPath, name: 'report.txt', size: artifactBytes.length, sha256: sha256(artifactBytes) }],
    }],
    receipt: { path: 'receipt.docx', size: receiptBytes.length, sha256: sha256(receiptBytes) },
    verify: [{ source: 'advisers verify', ok: true, checkedAt: null, errors: [], checks: [], summary: null }],
    verifyStatus: 'passed',
    anchors: [],
    evidence: {
      format: 'advisers-evidence-pack',
      version: 1,
      entryCount: 1,
      counts: { commitment: 1, fact: 0, preference: 0, unknown: 0 },
      sourceCount: 1,
      missingCount: 0,
      entries: [{
        kind: 'commitment',
        id: 'cm_legacy',
        found: true,
        sources: [{ sessionId: 'conv', turnId: 'turn', quote, quoteChars: Array.from(quote).length, truncated: false, quoteSha256: sha256(quote) }],
        missing: [],
      }],
    },
    fileCount: 4,
  }
  const manifestText = JSON.stringify(manifest, null, 2) + '\n'
  const readme = 'Advisers delivery receipt pack\nformat: ' + RECEIPT_MANIFEST_FORMAT + ' v1\n'
  writeFileSync(join(dir, 'deliveries', 'del_legacy', 'report.txt'), artifactBytes)
  writeFileSync(join(dir, 'receipt.docx'), receiptBytes)
  writeFileSync(join(dir, 'README.txt'), readme)
  writeFileSync(join(dir, 'manifest.json'), manifestText)
  const sums = [
    sha256(manifestText) + '  manifest.json',
    sha256(readme) + '  README.txt',
    sha256(receiptBytes) + '  receipt.docx',
    sha256(artifactBytes) + '  ' + artifactPath,
  ]
  writeFileSync(join(dir, 'SHA256SUMS'), sums.join('\n') + '\n')
  return dir
}

test('buildReceiptPack attaches verify.html with additive manifest.verifier and no hash cycle', async () => {
  const { pack, outDir } = await buildPack('complete')
  const names = Object.keys(pack.files).sort()
  assert.ok(names.includes(RECEIPT_VERIFY_HTML_FILE))
  assert.ok(names.includes('SHA256SUMS'))
  const manifestText = pack.files['manifest.json']
  const manifest = JSON.parse(manifestText)
  assert.equal(manifest.version, RECEIPT_MANIFEST_VERSION)
  assert.equal(manifest.version, 2)
  assert.deepEqual([...RECEIPT_MANIFEST_VERSIONS], [1, 2])
  assert.equal(manifest.scope, 'local-all')
  assert.equal('subject' in manifest, false)
  assert.equal(manifest.verifier.path, RECEIPT_VERIFY_HTML_FILE)
  const verifyBytes = buf(pack.files[RECEIPT_VERIFY_HTML_FILE])
  assert.equal(manifest.verifier.size, verifyBytes.length)
  assert.equal(manifest.verifier.sha256, sha256(verifyBytes))
  assert.equal(manifest.fileCount, 5)
  assert.equal(pack.summary.fileCount, 5)
  const result = verifyReceiptPackDir(outDir)
  assert.equal(result.ok, true, result.errors.join(' | '))
  assert.equal(result.checksumCount, 5)
  assert.equal(result.fileCount, 6)
  const sumsText = readFileSync(join(outDir, 'SHA256SUMS'), 'utf8')
  assert.ok(sumsText.includes(manifest.verifier.sha256 + '  verify.html'))
  const verifyHtml = verifyBytes.toString('utf8')
  assert.equal(verifyHtml, buildReceiptVerifyHtml())
  assert.equal(verifyHtml.includes(manifest.verifier.sha256), false, 'verify.html must not contain its own digest')
  assert.equal(verifyHtml.includes(pack.summary.manifestDigest), false, 'verify.html must not contain the manifest digest')
  assert.equal(manifestText.includes(verifyHtml), false, 'manifest must not embed verify.html bytes (no cycle)')
  assert.equal(buildReceiptVerifyHtml(), buildReceiptVerifyHtml())
  if (process.platform !== 'win32') {
    assert.equal(statSync(join(outDir, 'verify.html')).mode & 0o777, 0o600)
  }
})

test('verify.html is offline-only: no external links, CDN scripts or network APIs', () => {
  const html = buildReceiptVerifyHtml()
  assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'none';/)
  assert.equal(/https?:\/\//i.test(html), false, 'must not contain http(s) URLs')
  assert.equal(html.includes('http:'), false)
  assert.equal(html.includes('https:'), false)
  assert.equal(/<script[^>]*\bsrc\s*=/i.test(html), false, 'no external script')
  assert.equal(/<link\b/i.test(html), false, 'no external link')
  assert.equal(/@import/i.test(html), false)
  assert.equal(/\burl\s*\(/i.test(html), false)
  assert.equal(/\bfetch\s*\(/.test(html), false)
  assert.equal(/\bXMLHttpRequest\b/.test(html), false)
  assert.equal(/\bWebSocket\b/.test(html), false)
  assert.equal(/\bEventSource\b/.test(html), false)
  assert.equal(/\bsendBeacon\b/.test(html), false)
  assert.equal(/<img\b/i.test(html), false)
  const match = /<script>([\s\S]*)<\/script>/.exec(html)
  assert.ok(match, 'inline script tag must exist')
  assert.equal(match[1].includes('</script>'), false, 'inline script must not contain a closing tag')
})

test('inline verifier script runs in a clean VM and pure-JS SHA-256 matches node:crypto', () => {
  const html = buildReceiptVerifyHtml()
  const script = /<script>([\s\S]*)<\/script>/.exec(html)[1]
  const browserWindow = {}
  vm.runInNewContext(script, { window: browserWindow })
  const pageCore = browserWindow.__advisersReceiptVerify
  assert.equal(typeof pageCore, 'object')
  assert.equal(typeof pageCore.verifyReceiptPack, 'function')
  const core = receiptVerifyPageRuntime({})
  const vectors = [
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    ['abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq', '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'],
  ]
  for (const [text, expected] of vectors) {
    assert.equal(core.sha256HexText(text), expected)
    assert.equal(pageCore.sha256HexText(text), expected)
  }
  const unicode = '交付回执 verify.html 中文 😀'
  assert.equal(core.sha256HexText(unicode), sha256(unicode))
  assert.equal(pageCore.sha256HexText(unicode), sha256(unicode))
  for (const length of [0, 1, 55, 56, 63, 64, 65, 127, 128, 129, 1000]) {
    const bytes = new Uint8Array(length)
    for (let i = 0; i < length; i += 1) bytes[i] = (i * 37 + length) & 255
    const expected = sha256(Buffer.from(bytes))
    assert.equal(core.sha256HexBytes(bytes), expected, 'sha256 length ' + length)
    const hasher = core.createSha256()
    for (let offset = 0; offset < bytes.length; offset += 7) hasher.update(bytes.subarray(offset, Math.min(offset + 7, bytes.length)))
    assert.equal(hasher.digestHex(), expected, 'chunked sha256 length ' + length)
  }
})

test('browser core verifies a real pack and reports tampered, missing or extra files', async () => {
  const { pack } = await buildPack('browser-core')
  const core = receiptVerifyPageRuntime({})
  const files = packEntries(pack)
  const ok = core.verifyReceiptPack({ files })
  assert.equal(ok.ok, true, ok.errors.join(' | '))
  assert.ok(ok.warnings.some((warning) => /not externally anchored/.test(warning)))
  assert.equal(ok.checksumCount, 5)
  assert.equal(ok.fileCount, 6)
  assert.deepEqual(ok.fileChecks.filter((check) => check.status !== 'ok'), [])
  const prehashed = files.map((entry) => ({ path: entry.path, size: entry.bytes.length, sha256: core.sha256HexBytes(entry.bytes) }))
  const pre = core.verifyReceiptPack({ files: prehashed, manifestText: pack.files['manifest.json'], sumsText: pack.files['SHA256SUMS'] })
  assert.equal(pre.ok, true, pre.errors.join(' | '))
  const tampered = files.map((entry) => (entry.path === DELIVERY_PATH ? { path: entry.path, bytes: Buffer.from('tampered') } : entry))
  const bad = core.verifyReceiptPack({ files: tampered })
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.some((error) => error.includes('hash mismatch: ' + DELIVERY_PATH)), bad.errors.join(' | '))
  const verifyTampered = files.map((entry) => (entry.path === 'verify.html' ? { path: entry.path, bytes: Buffer.concat([entry.bytes, Buffer.from(' ')]) } : entry))
  const vbad = core.verifyReceiptPack({ files: verifyTampered })
  assert.equal(vbad.ok, false)
  assert.ok(vbad.errors.some((error) => error.includes('hash mismatch: verify.html')))
  const missing = files.filter((entry) => entry.path !== DELIVERY_PATH)
  const mbad = core.verifyReceiptPack({ files: missing })
  assert.equal(mbad.ok, false)
  assert.ok(mbad.errors.some((error) => error.includes('missing file: ' + DELIVERY_PATH)))
  const missingVerify = files.filter((entry) => entry.path !== 'verify.html')
  const mvb = core.verifyReceiptPack({ files: missingVerify })
  assert.equal(mvb.ok, false)
  assert.ok(mvb.errors.some((error) => error.includes('missing file: verify.html')))
  const extra = files.concat([{ path: 'smuggled.txt', bytes: Buffer.from('x') }])
  const ebad = core.verifyReceiptPack({ files: extra })
  assert.equal(ebad.ok, false)
  assert.ok(ebad.errors.some((error) => error.includes('file not covered by SHA256SUMS: smuggled.txt')))
  const manifestTampered = files.map((entry) => (entry.path === 'manifest.json' ? { path: entry.path, bytes: Buffer.from(entry.bytes.toString('utf8') + ' ') } : entry))
  const mfbad = core.verifyReceiptPack({ files: manifestTampered })
  assert.equal(mfbad.ok, false)
  assert.ok(mfbad.errors.some((error) => error.includes('hash mismatch: manifest.json')))
})

test('schema drift is rejected even when the manifest hash is resealed', async () => {
  const { pack } = await buildPack('schema-drift')
  const core = receiptVerifyPageRuntime({})
  const wrongCount = core.verifyReceiptPack(resealVirtual(pack, (manifest) => { manifest.fileCount = 999 }))
  assert.equal(wrongCount.ok, false)
  assert.ok(wrongCount.errors.some((error) => error.includes('manifest.fileCount')), 'got: ' + wrongCount.errors.join(' | '))
  const noVerifier = core.verifyReceiptPack(resealVirtual(pack, (manifest) => { delete manifest.verifier }))
  assert.equal(noVerifier.ok, false)
  assert.ok(noVerifier.errors.some((error) => error.includes('manifest.verifier is required when verify.html is present')))
  const wrongDigest = core.verifyReceiptPack(resealVirtual(pack, (manifest) => { manifest.verifier.sha256 = '0'.repeat(64) }))
  assert.equal(wrongDigest.ok, false)
  assert.ok(wrongDigest.errors.some((error) => error.includes('manifest digest disagrees with SHA256SUMS for verify.html')))
})

test('node verifier requires/validates verify.html when manifest.verifier is present', async () => {
  const { pack, outDir } = await buildPack('node-verifier')
  assert.equal(verifyReceiptPackDir(outDir).ok, true)

  const missing = join(newDir('missing-verify'), 'pack')
  cpSync(outDir, missing, { recursive: true })
  rmSync(join(missing, 'verify.html'))
  expectVerifyFailure(missing, 'missing file: verify.html')

  const tampered = join(newDir('tampered-verify'), 'pack')
  cpSync(outDir, tampered, { recursive: true })
  writeFileSync(join(tampered, 'verify.html'), Buffer.concat([readFileSync(join(tampered, 'verify.html')), Buffer.from(' ')]))
  expectVerifyFailure(tampered, 'hash mismatch: verify.html')

  const wrongDigest = join(newDir('wrong-verifier-digest'), 'pack')
  cpSync(outDir, wrongDigest, { recursive: true })
  resealDir(wrongDigest, (manifest) => { manifest.verifier.sha256 = '0'.repeat(64) })
  expectVerifyFailure(wrongDigest, 'manifest digest disagrees with SHA256SUMS for verify.html')

  const noField = join(newDir('no-verifier-field'), 'pack')
  cpSync(outDir, noField, { recursive: true })
  resealDir(noField, (manifest) => { delete manifest.verifier })
  expectVerifyFailure(noField, 'manifest.verifier is required when verify.html is present')

  const wrongSize = join(newDir('wrong-verifier-size'), 'pack')
  cpSync(outDir, wrongSize, { recursive: true })
  resealDir(wrongSize, (manifest) => { manifest.verifier.size = manifest.verifier.size + 1 })
  expectVerifyFailure(wrongSize, 'manifest size disagrees with the file on disk for verify.html')

  // Sanity: the original pack's manifest.verifier digest matches verify.html.
  const manifest = JSON.parse(pack.files['manifest.json'])
  assert.equal(manifest.verifier.sha256, sha256(pack.files['verify.html']))
})

test('legacy v1 packs without manifest.verifier still verify in both verifiers', async () => {
  const dir = writeLegacyPack('legacy-v1')
  const nodeResult = verifyReceiptPackDir(dir)
  assert.equal(nodeResult.ok, true, nodeResult.errors.join(' | '))
  assert.equal(nodeResult.manifest.version, 1)
  assert.equal('verifier' in nodeResult.manifest, false)
  const core = receiptVerifyPageRuntime({})
  const paths = ['manifest.json', 'README.txt', 'receipt.docx', 'SHA256SUMS', 'deliveries/del_legacy/report.txt']
  const files = paths.map((path) => ({ path, bytes: readFileSync(join(dir, ...path.split('/'))) }))
  const browserResult = core.verifyReceiptPack({ files })
  assert.equal(browserResult.ok, true, browserResult.errors.join(' | '))
  assert.equal(browserResult.checksumCount, 4)
  assert.equal(browserResult.fileCount, 5)
})

test('same inputs build byte-identical verify.html, manifest and SHA256SUMS', async () => {
  const first = await buildPack('determinism-a', { outDir: false })
  const second = await buildPack('determinism-b', { outDir: false })
  assert.equal(Buffer.compare(buf(first.pack.files['verify.html']), buf(second.pack.files['verify.html'])), 0)
  assert.equal(first.pack.files['manifest.json'], second.pack.files['manifest.json'])
  assert.equal(first.pack.files['SHA256SUMS'], second.pack.files['SHA256SUMS'])
  assert.equal(Buffer.compare(buf(first.pack.files['receipt.docx']), buf(second.pack.files['receipt.docx'])), 0)
  assert.equal(JSON.parse(first.pack.files['manifest.json']).version, 2)
})

// ---------------------------------------------------------------------------
// 0.7.0 parity: evidence v2/v1 schema checks that previously passed only the
// browser verifier, plus the receipt.docx structure smoke check.
// ---------------------------------------------------------------------------

function evidenceFixture(overrides = {}) {
  const quote = 'evidence quote'
  const clamped = { quote, quoteChars: Array.from(quote).length, truncated: false, quoteSha256: sha256(quote) }
  return {
    kind: 'commitment',
    id: 'cm_1',
    found: true,
    sources: [{
      kind: 'observed',
      type: 'conversation',
      resolution: 'verified',
      ...clamped,
      sessionId: 'conv-1',
      turnId: 'turn-1',
      quoteVerified: true,
      turn: { seq: 1, role: 'user' },
      retained: true,
      chunkIndex: 0,
      sourceDigest: sha256('source'),
      ref: 'conv-1#turn-1',
    }],
    missing: [{ reason: 'missing_ref', kind: 'observed', type: 'conversation', id: 'cm_old', ref: 'conv#old' }],
    unverifiable: [{ kind: 'manual', type: 'manual', resolution: 'unverifiable', reason: 'operator_entered', ...clamped }],
    notChecked: [{ kind: 'derived', type: 'web', resolution: 'not_checked', reason: 'no_lookup' }],
    ...overrides,
  }
}

async function buildEvidencePack(name, entry = evidenceFixture()) {
  const dir = newDir(name)
  const outDir = join(dir, 'pack')
  const pack = await buildReceiptPack({
    deliveries: [{ id: 'del_1', title: '交付 1', tool: 'deliver', createdAt: FIXED_NOW, files: [{ name: 'quote.txt', content: 'x' }] }],
    evidence: { entries: [entry] },
    verifyResults: [{ source: 'advisers verify', ok: true, checkedAt: null, errors: [], checks: [], summary: null }],
    env: { advisersVersion: 'test', nodeVersion: 'v-test', platform: 'test', templateName: null, templateVersion: null, command: 'test' },
    recipient: { name: '王工', email: 'wang@example.com' },
    now: FIXED_NOW,
    docxBuilder: false,
    outDir,
  })
  return { pack, outDir }
}

function rewriteReceiptBytes(dir, newBytes) {
  const manifestPath = join(dir, 'manifest.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.receipt = { path: 'receipt.docx', size: newBytes.length, sha256: sha256(newBytes) }
  const manifestText = JSON.stringify(manifest, null, 2) + '\n'
  writeFileSync(manifestPath, manifestText)
  writeFileSync(join(dir, 'receipt.docx'), newBytes)
  const sumsPath = join(dir, 'SHA256SUMS')
  const paths = readFileSync(sumsPath, 'utf8').split('\n').filter(Boolean).map((line) => line.slice(66))
  const sums = paths.map((path) => sha256(readFileSync(join(dir, ...path.split('/')))) + '  ' + path).sort().join('\n') + '\n'
  writeFileSync(sumsPath, sums)
}

function virtualWithReceiptBytes(pack, newBytes) {
  const manifest = JSON.parse(pack.files['manifest.json'])
  manifest.receipt = { path: 'receipt.docx', size: newBytes.length, sha256: sha256(newBytes) }
  const manifestText = JSON.stringify(manifest, null, 2) + '\n'
  const entries = packEntries(pack).map((entry) => {
    if (entry.path === 'manifest.json') return { path: entry.path, bytes: Buffer.from(manifestText) }
    if (entry.path === 'receipt.docx') return { path: entry.path, bytes: newBytes }
    return entry
  })
  const sumsText = entries
    .filter((entry) => entry.path !== 'SHA256SUMS')
    .map((entry) => ({ path: entry.path, digest: sha256(entry.bytes) }))
    .sort((left, right) => (left.path < right.path ? -1 : 1))
    .map((entry) => entry.digest + '  ' + entry.path)
    .join('\n') + '\n'
  const files = entries.map((entry) => (entry.path === 'SHA256SUMS' ? { path: entry.path, bytes: Buffer.from(sumsText) } : entry))
  return { files, manifestText, sumsText }
}

test('evidence v2 optional/typed fields are rejected by both verifiers on resealed packs', async () => {
  const { pack, outDir } = await buildEvidencePack('evidence-parity')
  const core = receiptVerifyPageRuntime({})
  const baselineNode = verifyReceiptPackDir(outDir)
  assert.equal(baselineNode.ok, true, baselineNode.errors.join(' | '))
  const baselineHtml = core.verifyReceiptPack({ files: packEntries(pack) })
  assert.equal(baselineHtml.ok, true, baselineHtml.errors.join(' | '))

  const cases = [
    ['source-retained', (m) => { m.evidence.entries[0].sources[0].retained = 'yes' }, 'sources[0].retained must be a boolean'],
    ['source-quote-verified', (m) => { m.evidence.entries[0].sources[0].quoteVerified = 'yes' }, 'sources[0].quoteVerified must be a boolean'],
    ['source-chunk-index', (m) => { m.evidence.entries[0].sources[0].chunkIndex = -1 }, 'sources[0].chunkIndex must be a non-negative integer'],
    ['source-digest', (m) => { m.evidence.entries[0].sources[0].sourceDigest = 'zz' }, 'sources[0].sourceDigest must be 64 lowercase hex characters'],
    ['source-turn-seq', (m) => { m.evidence.entries[0].sources[0].turnSeq = 1.5 }, 'sources[0].turnSeq must be an integer'],
    ['source-turn-role', (m) => { m.evidence.entries[0].sources[0].turnRole = 1 }, 'sources[0].turnRole must be a string'],
    ['missing-kind', (m) => { m.evidence.entries[0].missing[0].kind = 'fact' }, 'missing[0].kind must be one of'],
    ['missing-type', (m) => { m.evidence.entries[0].missing[0].type = '' }, 'missing[0].type must be a non-empty string'],
    ['missing-chunk-index', (m) => { m.evidence.entries[0].missing[0].chunkIndex = -1 }, 'missing[0].chunkIndex must be a non-negative integer'],
    ['missing-ref', (m) => { m.evidence.entries[0].missing[0].ref = 5 }, 'missing[0].ref must be a string'],
    ['missing-retained', (m) => { m.evidence.entries[0].missing[0].retained = 'x' }, 'missing[0].retained must be a boolean'],
    ['unverifiable-type', (m) => { m.evidence.entries[0].unverifiable[0].type = '' }, 'unverifiable[0].type must be a non-empty string'],
    ['notchecked-kind', (m) => { m.evidence.entries[0].notChecked[0].kind = 'fact' }, 'notChecked[0].kind must be one of'],
  ]
  for (const [suffix, mutate, needle] of cases) {
    const dir = join(newDir('evidence-invalid-' + suffix), 'pack')
    cpSync(outDir, dir, { recursive: true })
    resealDir(dir, mutate)
    const node = verifyReceiptPackDir(dir)
    assert.equal(node.ok, false, suffix + ' should fail the Node verifier')
    assert.ok(node.errors.some((error) => error.includes(needle)), suffix + ' node: ' + node.errors.join(' | '))
    const html = core.verifyReceiptPack(resealVirtual(pack, mutate))
    assert.equal(html.ok, false, suffix + ' should fail the browser verifier')
    assert.ok(html.errors.some((error) => error.includes(needle)), suffix + ' html: ' + html.errors.join(' | '))
  }
})

test('v1 missing item types are rejected by both verifiers; builder drops invalid missing kind', async () => {
  const legacy = writeLegacyPack('v1-missing-types')
  resealDir(legacy, (manifest) => { manifest.evidence.entries[0].missing = [{ reason: 'bad', id: 123 }] })
  expectVerifyFailure(legacy, 'missing[0].id must be a string')
  const legacyManifest = JSON.parse(readFileSync(join(legacy, 'manifest.json'), 'utf8'))
  const legacyFiles = ['manifest.json', 'README.txt', 'receipt.docx', 'SHA256SUMS', 'deliveries/del_legacy/report.txt']
    .map((path) => ({ path, bytes: readFileSync(join(legacy, ...path.split('/'))) }))
  const legacyHtml = receiptVerifyPageRuntime({}).verifyReceiptPack({ files: legacyFiles })
  assert.equal(legacyHtml.ok, false)
  assert.ok(legacyHtml.errors.some((error) => error.includes('missing[0].id must be a string')), legacyHtml.errors.join(' | '))
  assert.equal(legacyManifest.evidence.version, 1)

  // A builder must not copy an unknown missing kind into a v2 manifest (the
  // Node/browser verifiers reject it); the default observed kind is used.
  const badMissing = evidenceFixture({ missing: [{ reason: 'bad_kind', kind: 'fact', id: 'cm_old' }] })
  const { pack, outDir } = await buildEvidencePack('missing-kind-dropped', badMissing)
  const manifest = JSON.parse(pack.files['manifest.json'])
  assert.equal('kind' in manifest.evidence.entries[0].missing[0], false)
  const node = verifyReceiptPackDir(outDir)
  assert.equal(node.ok, true, node.errors.join(' | '))
  const html = receiptVerifyPageRuntime({}).verifyReceiptPack({ files: packEntries(pack) })
  assert.equal(html.ok, true, html.errors.join(' | '))
})

test('browser verifier checks receipt.docx ZIP/document structure when bytes are selected', async () => {
  const { pack, outDir } = await buildEvidencePack('docx-parity')
  const core = receiptVerifyPageRuntime({})
  assert.equal(core.verifyReceiptPack({ files: packEntries(pack) }).ok, true)

  const cases = [
    ['not-zip', Buffer.from('not a docx'), 'receipt.docx is not a ZIP/DOCX file'],
    ['missing-document', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]), 'receipt.docx is missing word/document.xml'],
  ]
  for (const [suffix, bytes, needle] of cases) {
    const dir = join(newDir('docx-' + suffix), 'pack')
    cpSync(outDir, dir, { recursive: true })
    rewriteReceiptBytes(dir, bytes)
    const node = verifyReceiptPackDir(dir)
    assert.equal(node.ok, false)
    assert.ok(node.errors.some((error) => error.includes(needle)), suffix + ' node: ' + node.errors.join(' | '))
    const html = core.verifyReceiptPack(virtualWithReceiptBytes(pack, bytes))
    assert.equal(html.ok, false)
    assert.ok(html.errors.some((error) => error.includes(needle)), suffix + ' html: ' + html.errors.join(' | '))
  }
})
