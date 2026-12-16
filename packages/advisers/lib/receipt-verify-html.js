/**
 * Offline, zero-install browser verifier page for delivery receipt packs.
 *
 * buildReceiptVerifyHtml() returns one self-contained HTML file: the CSS, the
 * pure-JS SHA-256 implementation and the manifest/SHA256SUMS checks are all
 * inline. It makes no network requests, loads no CDN or external resource and
 * needs no account, Node.js or Advisers install. The customer opens
 * verify.html, selects the receipt-pack folder in the browser and the page
 * recomputes SHA-256 for every selected file and verifies SHA256SUMS +
 * manifest.json.
 *
 * The page is a convenience verifier for the receiving side. lib/receipt-verify.js
 * remains the authoritative Node verifier; both mirror the same layout rules.
 * The page carries no pack-specific data and no manifest digest of its own, so
 * hashing verify.html into SHA256SUMS/manifest.verifier creates no hash cycle
 * (the bytes are static and deterministic).
 */

export const RECEIPT_VERIFY_HTML_FILE = 'verify.html'
export const RECEIPT_VERIFY_HTML_VERSION = 'advisers-receipt-verifier-2'

/**
 * The complete browser runtime. It is deliberately self-contained: the HTML
 * generator embeds its Function.prototype.toString() form inside a <script>
 * tag, and tests can call it directly in Node to exercise the same code.
 *
 * @param {object} [env] browser global (window) or an object without document
 * @returns {object} core API (sha256HexBytes, parseReceiptSums, verifyReceiptPack, ...)
 */
export function receiptVerifyPageRuntime(env) {
  'use strict'
  env = env || {}
  var MANIFEST_FORMAT = 'advisers-delivery-receipt-pack'
  var MANIFEST_VERSIONS = [1, 2]
  var REQUIRED_FILES = ['manifest.json', 'README.txt', 'receipt.docx']
  var VERIFY_FILE = 'verify.html'
  var SCOPES = ['subject', 'local-all']
  var SUBJECT_KINDS = ['client', 'project', 'matter', 'none']
  var ACCEPT_METHODS = ['email', 'scan', 'quote', 'manual']
  var ACCEPT_LIMITS = { acceptedBy: 200, evidenceRef: 500 }
  var ACCEPT_CONTROL_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/
  var ACCEPT_ABS_PATH_RE = /^(?:[A-Za-z]:[\\/]|\/|\\\\)/
  var TYPED_ITEM_STRING_FIELDS = ['ref', 'sessionId', 'turnId', 'messageId', 'subject', 'docId', 'pageId', 'url', 'tool', 'chunkId']
  var EVIDENCE_RESOLUTIONS = ['verified', 'missing', 'unverifiable', 'not_checked']
  var EVIDENCE_KINDS = ['observed', 'derived', 'inferred', 'manual']
  var EVIDENCE_PACK_VERSIONS = [1, 2]
  var MAX_QUOTE_CHARS = 500
  var LIMIT_DEFAULTS = { maxEntries: 5000, maxDepth: 8, maxFileBytes: 33554432, maxTotalBytes: 268435456, maxSumsBytes: 65536, maxManifestBytes: 1048576 }
  var SUMS_LINE_RE = /^([0-9a-f]{64})  (.+)$/
  var ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/
  var DRIVE_RE = /^[A-Za-z]:[\\/]/
  var PATH_SPLIT_RE = /[\\/]/
  var HEX = '0123456789abcdef'
  var SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]

  function toBytes(value) {
    if (value instanceof Uint8Array) return value
    if (typeof ArrayBuffer !== 'undefined' && value instanceof ArrayBuffer) return new Uint8Array(value)
    if (value && value.buffer && typeof value.byteLength === 'number') {
      return new Uint8Array(value.buffer, value.byteOffset || 0, value.byteLength)
    }
    if (typeof value === 'string') return utf8Bytes(value)
    throw new TypeError('expected bytes')
  }

  function utf8Bytes(text) {
    var s = String(text)
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s)
    var out = []
    for (var i = 0; i < s.length; i += 1) {
      var code = s.charCodeAt(i)
      if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
        var next = s.charCodeAt(i + 1)
        if (next >= 0xdc00 && next <= 0xdfff) {
          code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00)
          i += 1
        } else {
          code = 0xfffd
        }
      } else if (code >= 0xdc00 && code <= 0xdfff) {
        code = 0xfffd
      }
      if (code < 0x80) out.push(code)
      else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
      else if (code < 0x10000) out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
      else out.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
    }
    return new Uint8Array(out)
  }

  function bytesToText(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      try { return new TextDecoder('utf-8').decode(bytes) } catch (error) { /* fall through */ }
    }
    var out = ''
    var i = 0
    while (i < bytes.length) {
      var b = bytes[i]
      i += 1
      var code
      if (b < 0x80) code = b
      else if (b >= 0xc0 && b < 0xe0) code = ((b & 0x1f) << 6) | (bytes[i] & 0x3f), i += 1
      else if (b >= 0xe0 && b < 0xf0) code = ((b & 0x0f) << 12) | ((bytes[i] & 0x3f) << 6) | (bytes[i + 1] & 0x3f), i += 2
      else if (b >= 0xf0) code = ((b & 0x07) << 18) | ((bytes[i] & 0x3f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f), i += 3
      else code = 0xfffd
      if (code <= 0xffff) out += String.fromCharCode(code)
      else { code -= 0x10000; out += String.fromCharCode(0xd800 + (code >> 10), 0xdc00 + (code & 0x3ff)) }
    }
    return out
  }

  function hexByte(value) {
    return HEX.charAt((value >>> 4) & 15) + HEX.charAt(value & 15)
  }

  function createSha256() {
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]
    var W = new Uint32Array(64)
    var block = new Uint8Array(64)
    var blockLen = 0
    var totalLen = 0
    function rotr(value, bits) { return (value >>> bits) | (value << (32 - bits)) }
    function processBlock(bytes, offset) {
      var i
      for (i = 0; i < 16; i += 1) {
        var j = offset + i * 4
        W[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0
      }
      for (i = 16; i < 64; i += 1) {
        var x = W[i - 15]
        var y = W[i - 2]
        var s0 = (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) >>> 0
        var s1 = (rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10)) >>> 0
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7]
      for (i = 0; i < 64; i += 1) {
        var S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0
        var ch = ((e & f) ^ (~e & g)) >>> 0
        var t1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0
        var S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0
        var t2 = (S0 + maj) >>> 0
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0
      }
      H[0] = (H[0] + a) >>> 0
      H[1] = (H[1] + b) >>> 0
      H[2] = (H[2] + c) >>> 0
      H[3] = (H[3] + d) >>> 0
      H[4] = (H[4] + e) >>> 0
      H[5] = (H[5] + f) >>> 0
      H[6] = (H[6] + g) >>> 0
      H[7] = (H[7] + h) >>> 0
    }
    function update(data) {
      var bytes = toBytes(data)
      totalLen += bytes.length
      var offset = 0
      if (blockLen > 0) {
        var need = 64 - blockLen
        var take = bytes.length < need ? bytes.length : need
        for (var i = 0; i < take; i += 1) block[blockLen + i] = bytes[i]
        blockLen += take
        offset += take
        if (blockLen === 64) { processBlock(block, 0); blockLen = 0 }
      }
      while (offset + 64 <= bytes.length) { processBlock(bytes, offset); offset += 64 }
      if (offset < bytes.length) {
        var rest = bytes.length - offset
        for (var j = 0; j < rest; j += 1) block[j] = bytes[offset + j]
        blockLen = rest
      }
    }
    function digestHex() {
      block[blockLen] = 0x80
      blockLen += 1
      if (blockLen > 56) {
        while (blockLen < 64) { block[blockLen] = 0; blockLen += 1 }
        processBlock(block, 0)
        blockLen = 0
      }
      while (blockLen < 56) { block[blockLen] = 0; blockLen += 1 }
      var high = Math.floor(totalLen / 536870912)
      var low = (totalLen * 8) % 4294967296
      block[56] = (high >>> 24) & 255
      block[57] = (high >>> 16) & 255
      block[58] = (high >>> 8) & 255
      block[59] = high & 255
      block[60] = (low >>> 24) & 255
      block[61] = (low >>> 16) & 255
      block[62] = (low >>> 8) & 255
      block[63] = low & 255
      processBlock(block, 0)
      var out = ''
      for (var k = 0; k < 8; k += 1) {
        var v = H[k] >>> 0
        out += hexByte((v >>> 24) & 255) + hexByte((v >>> 16) & 255) + hexByte((v >>> 8) & 255) + hexByte(v & 255)
      }
      return out
    }
    return { update: update, digestHex: digestHex }
  }

  function sha256HexBytes(bytes) {
    var hasher = createSha256()
    hasher.update(bytes)
    return hasher.digestHex()
  }

  function sha256HexText(text) {
    return sha256HexBytes(utf8Bytes(text))
  }

  function hasOwn(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key) }
  function isPlainObject(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value) }
  function isNonNegativeInteger(value) { return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0 }
  function isHex64(value) { return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value) }
  function isIsoDate(value) {
    if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false
    var date = new Date(value)
    return !isNaN(date.getTime()) && date.toISOString() === value
  }
  function isUnsafePath(name) {
    if (!name) return true
    if (name.charAt(0) === '/' || name.charAt(0) === String.fromCharCode(92)) return true
    if (DRIVE_RE.test(name)) return true
    var parts = name.split(PATH_SPLIT_RE)
    for (var i = 0; i < parts.length; i += 1) if (parts[i] === '..') return true
    return false
  }
  function codePointLength(text) {
    return Array.from(String(text)).length
  }
  function addError(errors, message) {
    if (errors.length < 300) errors.push(message)
    else if (errors.length === 300) errors.push('... too many errors; further details suppressed')
  }
  function normalizeLimits(input) {
    var limits = { maxEntries: LIMIT_DEFAULTS.maxEntries, maxDepth: LIMIT_DEFAULTS.maxDepth, maxFileBytes: LIMIT_DEFAULTS.maxFileBytes, maxTotalBytes: LIMIT_DEFAULTS.maxTotalBytes, maxSumsBytes: LIMIT_DEFAULTS.maxSumsBytes, maxManifestBytes: LIMIT_DEFAULTS.maxManifestBytes }
    if (!input || typeof input !== 'object') return limits
    var keys = Object.keys(limits)
    for (var i = 0; i < keys.length; i += 1) {
      var key = keys[i]
      if (!hasOwn(input, key)) continue
      var value = Number(input[key])
      if (isFinite(value) && value > 0) limits[key] = Math.floor(value)
    }
    return limits
  }

  function parseReceiptSums(text) {
    var entries = Object.create(null)
    var errors = []
    if (typeof text !== 'string') {
      addError(errors, 'SHA256SUMS is missing or unreadable')
      return { entries: entries, errors: errors, count: 0 }
    }
    var lines = text.split(/\r?\n/)
    for (var i = 0; i < lines.length; i += 1) {
      var raw = lines[i]
      if (raw === '') continue
      if (raw.trim() !== raw) {
        addError(errors, 'SHA256SUMS line ' + (i + 1) + ': leading/trailing whitespace')
        continue
      }
      var match = SUMS_LINE_RE.exec(raw)
      if (!match) {
        addError(errors, 'malformed SHA256SUMS line ' + (i + 1) + ': ' + raw.slice(0, 80))
        continue
      }
      var name = match[2]
      if (name === 'SHA256SUMS') { addError(errors, 'SHA256SUMS must not list itself'); continue }
      if (isUnsafePath(name)) { addError(errors, 'unsafe path in SHA256SUMS: ' + name); continue }
      if (hasOwn(entries, name)) { addError(errors, 'duplicate entry in SHA256SUMS: ' + name); continue }
      entries[name] = match[1]
    }
    return { entries: entries, errors: errors, count: Object.keys(entries).length }
  }

  function validateQuote(item, where, errors, strictSource) {
    if (!hasOwn(item, 'quote')) {
      if (strictSource) addError(errors, 'schema: ' + where + '.quote must be a string')
      return
    }
    if (typeof item.quote !== 'string') { addError(errors, 'schema: ' + where + '.quote must be a string'); return }
    var quoteLength = Array.from(item.quote).length
    if (quoteLength > MAX_QUOTE_CHARS) addError(errors, 'schema: ' + where + '.quote is longer than ' + MAX_QUOTE_CHARS + ' characters')
    if (!isHex64(item.quoteSha256)) addError(errors, 'schema: ' + where + '.quoteSha256 must be 64 lowercase hex characters')
    else if (sha256HexText(item.quote) !== item.quoteSha256) addError(errors, 'evidence quoteSha256 mismatch at ' + where)
    if (strictSource) {
      if (!isNonNegativeInteger(item.quoteChars)) addError(errors, 'schema: ' + where + '.quoteChars must be a non-negative integer')
      else if (item.quoteChars < quoteLength) addError(errors, 'schema: ' + where + '.quoteChars is smaller than the stored quote')
      if (typeof item.truncated !== 'boolean') addError(errors, 'schema: ' + where + '.truncated must be a boolean')
    }
  }

  function validateTypedItem(item, where, errors, requireKind) {
    if (!isPlainObject(item)) { addError(errors, 'schema: ' + where + ' must be an object'); return false }
    if (typeof item.reason !== 'string' || !item.reason) addError(errors, 'schema: ' + where + '.reason must be a non-empty string')
    if (requireKind && EVIDENCE_KINDS.indexOf(item.kind) === -1) addError(errors, 'schema: ' + where + '.kind must be one of observed, derived, inferred, manual')
    else if (hasOwn(item, 'kind') && EVIDENCE_KINDS.indexOf(item.kind) === -1) addError(errors, 'schema: ' + where + '.kind must be one of observed, derived, inferred, manual')
    if (hasOwn(item, 'type') && (typeof item.type !== 'string' || !item.type)) addError(errors, 'schema: ' + where + '.type must be a non-empty string')
    for (var i = 0; i < TYPED_ITEM_STRING_FIELDS.length; i += 1) {
      var key = TYPED_ITEM_STRING_FIELDS[i]
      if (hasOwn(item, key) && typeof item[key] !== 'string') addError(errors, 'schema: ' + where + '.' + key + ' must be a string')
    }
    if (hasOwn(item, 'retained') && typeof item.retained !== 'boolean') addError(errors, 'schema: ' + where + '.retained must be a boolean')
    if (hasOwn(item, 'chunkIndex') && !isNonNegativeInteger(item.chunkIndex)) addError(errors, 'schema: ' + where + '.chunkIndex must be a non-negative integer')
    if (hasOwn(item, 'quote')) {
      if (typeof item.quote !== 'string') addError(errors, 'schema: ' + where + '.quote must be a string')
      else {
        if (Array.from(item.quote).length > MAX_QUOTE_CHARS) addError(errors, 'schema: ' + where + '.quote is longer than ' + MAX_QUOTE_CHARS + ' characters')
        if (!isHex64(item.quoteSha256) || sha256HexText(item.quote) !== item.quoteSha256) addError(errors, 'evidence quoteSha256 mismatch at ' + where)
      }
    }
    return true
  }

  function validateSource(source, where, errors, version) {
    if (!isPlainObject(source)) { addError(errors, 'schema: ' + where + ' must be an object'); return }
    if (version >= 2) {
      if (EVIDENCE_KINDS.indexOf(source.kind) === -1) addError(errors, 'schema: ' + where + '.kind must be one of observed, derived, inferred, manual')
      if (typeof source.type !== 'string' || !source.type) addError(errors, 'schema: ' + where + '.type must be a non-empty string')
      if (EVIDENCE_RESOLUTIONS.indexOf(source.resolution) === -1) addError(errors, 'schema: ' + where + '.resolution must be one of verified, missing, unverifiable, not_checked')
      else if (source.resolution !== 'verified') addError(errors, 'schema: ' + where + '.resolution must be "verified" for entries in sources[]')
      if ((source.kind === 'manual' || source.type === 'manual') && source.resolution === 'verified') addError(errors, 'manual evidence must not be marked verified: ' + where)
      if (source.type === 'conversation') {
        if (typeof source.sessionId !== 'string') addError(errors, 'schema: ' + where + '.sessionId must be a string')
        if (typeof source.turnId !== 'string') addError(errors, 'schema: ' + where + '.turnId must be a string')
      } else {
        if (hasOwn(source, 'sessionId') && typeof source.sessionId !== 'string') addError(errors, 'schema: ' + where + '.sessionId must be a string')
        if (hasOwn(source, 'turnId') && typeof source.turnId !== 'string') addError(errors, 'schema: ' + where + '.turnId must be a string')
      }
      validateQuote(source, where, errors, true)
      if (hasOwn(source, 'quoteVerified') && typeof source.quoteVerified !== 'boolean') addError(errors, 'schema: ' + where + '.quoteVerified must be a boolean')
      for (var ti = 0; ti < TYPED_ITEM_STRING_FIELDS.length; ti += 1) {
        var tkey = TYPED_ITEM_STRING_FIELDS[ti]
        if (hasOwn(source, tkey) && typeof source[tkey] !== 'string') addError(errors, 'schema: ' + where + '.' + tkey + ' must be a string')
      }
      if (hasOwn(source, 'retained') && typeof source.retained !== 'boolean') addError(errors, 'schema: ' + where + '.retained must be a boolean')
      if (hasOwn(source, 'chunkIndex') && !isNonNegativeInteger(source.chunkIndex)) addError(errors, 'schema: ' + where + '.chunkIndex must be a non-negative integer')
      if (hasOwn(source, 'sourceDigest') && !isHex64(source.sourceDigest)) addError(errors, 'schema: ' + where + '.sourceDigest must be 64 lowercase hex characters')
      if (hasOwn(source, 'turnSeq') && !Number.isInteger(source.turnSeq)) addError(errors, 'schema: ' + where + '.turnSeq must be an integer')
      if (hasOwn(source, 'turnRole') && typeof source.turnRole !== 'string') addError(errors, 'schema: ' + where + '.turnRole must be a string')
    } else {
      if (typeof source.sessionId !== 'string') addError(errors, 'schema: ' + where + '.sessionId must be a string')
      if (typeof source.turnId !== 'string') addError(errors, 'schema: ' + where + '.turnId must be a string')
      validateQuote(source, where, errors, true)
      if (hasOwn(source, 'turnSeq') && !Number.isInteger(source.turnSeq)) addError(errors, 'schema: ' + where + '.turnSeq must be an integer')
      if (hasOwn(source, 'turnRole') && typeof source.turnRole !== 'string') addError(errors, 'schema: ' + where + '.turnRole must be a string')
    }
  }

  function tallyEvidence(entries) {
    var byKind = { observed: 0, derived: 0, inferred: 0, manual: 0 }
    var sourceCount = 0
    var missingCount = 0
    var unverifiableCount = 0
    var operatorEnteredCount = 0
    var notCheckedCount = 0
    var keys = ['sources', 'missing', 'unverifiable', 'notChecked']
    for (var i = 0; i < entries.length; i += 1) {
      var entry = entries[i]
      if (!isPlainObject(entry)) continue
      for (var k = 0; k < keys.length; k += 1) {
        var key = keys[k]
        var list = Array.isArray(entry[key]) ? entry[key] : []
        if (key === 'sources') sourceCount += list.length
        else if (key === 'missing') missingCount += list.length
        else if (key === 'unverifiable') unverifiableCount += list.length
        else notCheckedCount += list.length
        for (var j = 0; j < list.length; j += 1) {
          var item = list[j]
          var kind = item && EVIDENCE_KINDS.indexOf(item.kind) !== -1 ? item.kind : 'observed'
          byKind[kind] += 1
          if (key === 'unverifiable' && item && (item.kind === 'manual' || item.type === 'manual')) operatorEnteredCount += 1
        }
      }
    }
    return { byKind: byKind, sourceCount: sourceCount, missingCount: missingCount, unverifiableCount: unverifiableCount, operatorEnteredCount: operatorEnteredCount, notCheckedCount: notCheckedCount }
  }

  function validateEvidenceV2(evidence, errors) {
    var tallied = tallyEvidence(evidence.entries)
    if (!isNonNegativeInteger(evidence.notCheckedCount)) addError(errors, 'schema: manifest.evidence.notCheckedCount must be a non-negative integer (v2)')
    else if (evidence.notCheckedCount !== tallied.notCheckedCount) addError(errors, 'schema: manifest.evidence.notCheckedCount disagrees with the entries')
    if (!isNonNegativeInteger(evidence.unverifiableCount)) addError(errors, 'schema: manifest.evidence.unverifiableCount must be a non-negative integer (v2)')
    else if (evidence.unverifiableCount !== tallied.unverifiableCount) addError(errors, 'schema: manifest.evidence.unverifiableCount disagrees with the entries')
    if (!isNonNegativeInteger(evidence.operatorEnteredCount)) addError(errors, 'schema: manifest.evidence.operatorEnteredCount must be a non-negative integer (v2)')
    else if (evidence.operatorEnteredCount !== tallied.operatorEnteredCount) addError(errors, 'schema: manifest.evidence.operatorEnteredCount disagrees with the entries')
    if (!isPlainObject(evidence.byKind)) addError(errors, 'schema: manifest.evidence.byKind must be an object (v2)')
    else {
      var declaredTotal = 0
      var declaredKeys = Object.keys(evidence.byKind)
      for (var ki = 0; ki < declaredKeys.length; ki += 1) {
        if (EVIDENCE_KINDS.indexOf(declaredKeys[ki]) === -1) addError(errors, 'schema: manifest.evidence.byKind has an unknown kind: ' + declaredKeys[ki])
      }
      for (var kk = 0; kk < EVIDENCE_KINDS.length; kk += 1) {
        var kind = EVIDENCE_KINDS[kk]
        var value = evidence.byKind[kind]
        if (!isNonNegativeInteger(value)) addError(errors, 'schema: manifest.evidence.byKind.' + kind + ' must be a non-negative integer')
        else {
          declaredTotal += value
          if (value !== tallied.byKind[kind]) addError(errors, 'schema: manifest.evidence.byKind.' + kind + ' disagrees with the entries')
        }
      }
      var totalItems = tallied.sourceCount + tallied.missingCount + tallied.unverifiableCount + tallied.notCheckedCount
      if (declaredTotal !== totalItems) addError(errors, 'schema: manifest.evidence.byKind does not sum to the evidence item total')
    }
    if (typeof evidence.verificationBasis !== 'string' || ['build-time', 'offline-consistency-only'].indexOf(evidence.verificationBasis) === -1) addError(errors, 'schema: manifest.evidence.verificationBasis must be build-time or offline-consistency-only (v2)')
  }

  function validateEvidence(evidence, errors) {
    if (!isPlainObject(evidence)) { addError(errors, 'schema: manifest.evidence must be an object'); return }
    if (typeof evidence.format !== 'string' || !evidence.format) addError(errors, 'schema: manifest.evidence.format must be a non-empty string')
    if (!Number.isInteger(evidence.version) || EVIDENCE_PACK_VERSIONS.indexOf(evidence.version) === -1) addError(errors, 'schema: manifest.evidence.version must be 1 or 2 (got ' + JSON.stringify(evidence.version) + ')')
    if (!Array.isArray(evidence.entries)) { addError(errors, 'schema: manifest.evidence.entries must be an array'); return }
    var version = Number.isInteger(evidence.version) ? evidence.version : 1
    var actualCounts = Object.create(null)
    var sourceCount = 0
    var missingCount = 0
    for (var i = 0; i < evidence.entries.length; i += 1) {
      var entry = evidence.entries[i]
      var where = 'manifest.evidence.entries[' + i + ']'
      if (!isPlainObject(entry)) { addError(errors, 'schema: ' + where + ' must be an object'); continue }
      if (typeof entry.kind !== 'string' || !entry.kind) addError(errors, 'schema: ' + where + '.kind must be a non-empty string')
      else actualCounts[entry.kind] = (actualCounts[entry.kind] || 0) + 1
      if (typeof entry.id !== 'string') addError(errors, 'schema: ' + where + '.id must be a string')
      if (typeof entry.found !== 'boolean') addError(errors, 'schema: ' + where + '.found must be a boolean')
      if (!Array.isArray(entry.sources)) addError(errors, 'schema: ' + where + '.sources must be an array')
      else {
        sourceCount += entry.sources.length
        for (var s = 0; s < entry.sources.length; s += 1) validateSource(entry.sources[s], where + '.sources[' + s + ']', errors, version)
      }
      if (!Array.isArray(entry.missing)) addError(errors, 'schema: ' + where + '.missing must be an array')
      else {
        missingCount += entry.missing.length
        for (var m = 0; m < entry.missing.length; m += 1) {
          var mw = where + '.missing[' + m + ']'
          var mitem = entry.missing[m]
          if (version >= 2) { validateTypedItem(mitem, mw, errors, false); continue }
          if (!isPlainObject(mitem)) { addError(errors, 'schema: ' + mw + ' must be an object'); continue }
          if (typeof mitem.reason !== 'string' || !mitem.reason) addError(errors, 'schema: ' + mw + '.reason must be a non-empty string')
          var missingKeys = ['id', 'ref', 'sessionId', 'turnId']
          for (var mk = 0; mk < missingKeys.length; mk += 1) {
            if (hasOwn(mitem, missingKeys[mk]) && typeof mitem[missingKeys[mk]] !== 'string') addError(errors, 'schema: ' + mw + '.' + missingKeys[mk] + ' must be a string')
          }
          validateQuote(mitem, mw, errors, false)
        }
      }
      var extraKeys = ['unverifiable', 'notChecked']
      for (var e = 0; e < extraKeys.length; e += 1) {
        var key = extraKeys[e]
        if (!hasOwn(entry, key)) continue
        if (!Array.isArray(entry[key])) { addError(errors, 'schema: ' + where + '.' + key + ' must be an array'); continue }
        for (var it = 0; it < entry[key].length; it += 1) {
          var item = entry[key][it]
          var iw = where + '.' + key + '[' + it + ']'
          validateTypedItem(item, iw, errors, key === 'notChecked')
        }
      }
    }
    if (evidence.entryCount !== evidence.entries.length) addError(errors, 'schema: manifest.evidence.entryCount must equal the number of entries')
    if (!isNonNegativeInteger(evidence.sourceCount)) addError(errors, 'schema: manifest.evidence.sourceCount must be a non-negative integer')
    if (!isNonNegativeInteger(evidence.missingCount)) addError(errors, 'schema: manifest.evidence.missingCount must be a non-negative integer')
    if (isNonNegativeInteger(evidence.sourceCount) && evidence.sourceCount !== sourceCount) addError(errors, 'schema: manifest.evidence.sourceCount disagrees with the entries')
    if (isNonNegativeInteger(evidence.missingCount) && evidence.missingCount !== missingCount) addError(errors, 'schema: manifest.evidence.missingCount disagrees with the entries')
    if (!isPlainObject(evidence.counts)) addError(errors, 'schema: manifest.evidence.counts must be an object')
    else {
      var declared = 0
      var actualKeys = Object.keys(actualCounts)
      for (var ak = 0; ak < actualKeys.length; ak += 1) {
        var actualKind = actualKeys[ak]
        if (evidence.counts[actualKind] !== actualCounts[actualKind]) addError(errors, 'schema: manifest.evidence.counts.' + actualKind + ' disagrees with the entries')
      }
      var countKeys = Object.keys(evidence.counts)
      for (var ck = 0; ck < countKeys.length; ck += 1) {
        var countValue = evidence.counts[countKeys[ck]]
        if (!isNonNegativeInteger(countValue)) { addError(errors, 'schema: manifest.evidence.counts values must be non-negative integers'); break }
        declared += countValue
      }
      if (declared !== evidence.entries.length) addError(errors, 'schema: manifest.evidence.counts do not sum to entryCount')
    }
    if (version >= 2) validateEvidenceV2(evidence, errors)
  }

  function validateVerifyResult(result, where, errors) {
    if (!isPlainObject(result)) { addError(errors, 'schema: ' + where + ' must be an object'); return false }
    if (!(result.source === null || typeof result.source === 'string')) addError(errors, 'schema: ' + where + '.source must be a string or null')
    if (typeof result.ok !== 'boolean') addError(errors, 'schema: ' + where + '.ok must be a boolean')
    if (!(result.checkedAt === null || isIsoDate(result.checkedAt))) addError(errors, 'schema: ' + where + '.checkedAt must be null or an ISO-8601 UTC timestamp')
    if (!Array.isArray(result.errors) || result.errors.some(function (item) { return typeof item !== 'string' })) addError(errors, 'schema: ' + where + '.errors must be an array of strings')
    if (!Array.isArray(result.checks)) addError(errors, 'schema: ' + where + '.checks must be an array')
    else {
      for (var i = 0; i < result.checks.length; i += 1) {
        var check = result.checks[i]
        var checkWhere = where + '.checks[' + i + ']'
        if (!isPlainObject(check)) { addError(errors, 'schema: ' + checkWhere + ' must be an object'); continue }
        if (typeof check.id !== 'string' || !check.id) addError(errors, 'schema: ' + checkWhere + '.id must be a non-empty string')
        if (typeof check.ok !== 'boolean') addError(errors, 'schema: ' + checkWhere + '.ok must be a boolean')
        if (hasOwn(check, 'severity') && typeof check.severity !== 'string') addError(errors, 'schema: ' + checkWhere + '.severity must be a string')
        if (hasOwn(check, 'detail') && typeof check.detail !== 'string') addError(errors, 'schema: ' + checkWhere + '.detail must be a string')
        if (hasOwn(check, 'skipped') && typeof check.skipped !== 'boolean') addError(errors, 'schema: ' + checkWhere + '.skipped must be a boolean')
      }
    }
    if (!(result.summary === null || typeof result.summary === 'string')) addError(errors, 'schema: ' + where + '.summary must be a string or null')
    return result.ok === true
  }

  function validateSubject(subject, errors) {
    var where = 'manifest.subject'
    if (!isPlainObject(subject)) { addError(errors, 'schema: ' + where + ' must be an object'); return }
    if (SUBJECT_KINDS.indexOf(subject.kind) === -1) addError(errors, 'schema: ' + where + '.kind must be one of client, project, matter, none')
    if (subject.kind === 'none') {
      if (hasOwn(subject, 'id') || hasOwn(subject, 'name')) addError(errors, 'schema: ' + where + ' must not carry id/name when kind is none')
      return
    }
    var keys = ['id', 'name']
    for (var i = 0; i < keys.length; i += 1) {
      var key = keys[i]
      if (hasOwn(subject, key) && !(typeof subject[key] === 'string' && subject[key].length > 0)) addError(errors, 'schema: ' + where + '.' + key + ' must be a non-empty string')
    }
    if (!(typeof subject.id === 'string' && subject.id.length > 0) && !(typeof subject.name === 'string' && subject.name.length > 0)) addError(errors, 'schema: ' + where + ' requires at least one of id/name')
  }

  function validateDeliveryLineage(delivery, where, errors) {
    var idKeys = ['clientId', 'projectId', 'matterId']
    for (var i = 0; i < idKeys.length; i += 1) {
      var key = idKeys[i]
      if (hasOwn(delivery, key) && !(typeof delivery[key] === 'string' && delivery[key].length > 0)) addError(errors, 'schema: ' + where + '.' + key + ' must be a non-empty string')
    }
    if (!hasOwn(delivery, 'template')) return
    var template = delivery.template
    if (!isPlainObject(template)) { addError(errors, 'schema: ' + where + '.template must be an object'); return }
    if (!(typeof template.name === 'string' && template.name.length > 0)) addError(errors, 'schema: ' + where + '.template.name must be a non-empty string')
    if (!(typeof template.version === 'string' && template.version.length > 0)) addError(errors, 'schema: ' + where + '.template.version must be a non-empty string')
    if (hasOwn(template, 'quoteNo') && !(typeof template.quoteNo === 'string' && template.quoteNo.length > 0)) addError(errors, 'schema: ' + where + '.template.quoteNo must be a non-empty string')
    if (hasOwn(template, 'dataSha256') && !isHex64(template.dataSha256)) addError(errors, 'schema: ' + where + '.template.dataSha256 must be 64 lowercase hex characters')
  }

  // Additive manifest v2 field deliveries[].acceptance (0.7.0). Shape only:
  // this is an operator-entered record, NOT a signature/receipt proof, and the
  // evidence reference is stored verbatim without verification.
  function validateDeliveryAcceptance(acceptance, where, errors) {
    if (!isPlainObject(acceptance)) { addError(errors, 'schema: ' + where + ' must be an object'); return }
    if (!isIsoDate(acceptance.acceptedAt)) addError(errors, 'schema: ' + where + '.acceptedAt must be an ISO-8601 UTC timestamp')
    var fields = [['acceptedBy', ACCEPT_LIMITS.acceptedBy, false], ['evidenceRef', ACCEPT_LIMITS.evidenceRef, true]]
    for (var i = 0; i < fields.length; i += 1) {
      var field = fields[i][0]
      var max = fields[i][1]
      var forbidAbsolutePath = fields[i][2]
      var value = acceptance[field]
      if (!(typeof value === 'string' && value.length > 0 && value.trim().length > 0)) { addError(errors, 'schema: ' + where + '.' + field + ' must be a non-empty string'); continue }
      if (value !== value.trim()) { addError(errors, 'schema: ' + where + '.' + field + ' must not have leading or trailing whitespace'); continue }
      if (ACCEPT_CONTROL_RE.test(value)) addError(errors, 'schema: ' + where + '.' + field + ' must be a single line without control characters')
      if (codePointLength(value) > max) addError(errors, 'schema: ' + where + '.' + field + ' is too long (' + max + ' characters max)')
      if (forbidAbsolutePath && ACCEPT_ABS_PATH_RE.test(value)) addError(errors, 'schema: ' + where + '.' + field + ' must not be an absolute file path')
    }
    if (typeof acceptance.method !== 'string' || ACCEPT_METHODS.indexOf(acceptance.method) === -1) addError(errors, 'schema: ' + where + '.method must be one of ' + ACCEPT_METHODS.map(function (value) { return '"' + value + '"' }).join(', '))
  }

  function validateVerifier(verifier, sums, fileMap, errors) {
    var where = 'manifest.verifier'
    if (!isPlainObject(verifier)) { addError(errors, 'schema: ' + where + ' must be an object'); return }
    if (verifier.path !== VERIFY_FILE) addError(errors, 'schema: ' + where + '.path must be ' + VERIFY_FILE)
    if (!isNonNegativeInteger(verifier.size)) addError(errors, 'schema: ' + where + '.size must be a non-negative integer')
    if (!isHex64(verifier.sha256)) addError(errors, 'schema: ' + where + '.sha256 must be 64 lowercase hex characters')
    var listed = sums[VERIFY_FILE]
    if (listed === undefined) addError(errors, VERIFY_FILE + ' is not covered by SHA256SUMS')
    else if (isHex64(verifier.sha256) && listed !== verifier.sha256) addError(errors, 'manifest digest disagrees with SHA256SUMS for ' + VERIFY_FILE)
    var selected = fileMap[VERIFY_FILE]
    if (selected && isNonNegativeInteger(verifier.size) && selected.size !== verifier.size) addError(errors, 'schema: manifest size disagrees with the file on disk for ' + VERIFY_FILE)
  }

  function validateManifest(manifest, sums, fileMap, errors, warnings, result) {
    if (!isPlainObject(manifest)) { addError(errors, 'schema: manifest.json must be a JSON object'); return }
    if (manifest.format !== MANIFEST_FORMAT) addError(errors, 'schema: manifest.format must be ' + MANIFEST_FORMAT)
    if (MANIFEST_VERSIONS.indexOf(manifest.version) === -1) addError(errors, 'schema: manifest.version must be 1 or 2 (got ' + JSON.stringify(manifest.version) + ')')
    if (!isIsoDate(manifest.createdAt)) addError(errors, 'schema: manifest.createdAt must be an ISO-8601 UTC timestamp')
    if (!isPlainObject(manifest.generator)) addError(errors, 'schema: manifest.generator must be an object')
    else {
      var generatorKeys = ['advisersVersion', 'templateName', 'templateVersion', 'command']
      for (var gi = 0; gi < generatorKeys.length; gi += 1) {
        var gkey = generatorKeys[gi]
        if (!hasOwn(manifest.generator, gkey)) addError(errors, 'schema: manifest.generator.' + gkey + ' is missing')
        else if (!(manifest.generator[gkey] === null || typeof manifest.generator[gkey] === 'string')) addError(errors, 'schema: manifest.generator.' + gkey + ' must be a string or null')
      }
      if (typeof manifest.generator.nodeVersion !== 'string' || !manifest.generator.nodeVersion) addError(errors, 'schema: manifest.generator.nodeVersion must be a non-empty string')
      if (typeof manifest.generator.platform !== 'string' || !manifest.generator.platform) addError(errors, 'schema: manifest.generator.platform must be a non-empty string')
    }
    if (manifest.recipient !== null) {
      if (!isPlainObject(manifest.recipient)) addError(errors, 'schema: manifest.recipient must be null or an object')
      else {
        var recipientKeys = ['name', 'email', 'note']
        for (var ri = 0; ri < recipientKeys.length; ri += 1) {
          var rkey = recipientKeys[ri]
          if (!hasOwn(manifest.recipient, rkey)) addError(errors, 'schema: manifest.recipient.' + rkey + ' is missing')
          else if (!(manifest.recipient[rkey] === null || typeof manifest.recipient[rkey] === 'string')) addError(errors, 'schema: manifest.recipient.' + rkey + ' must be a string or null')
        }
      }
    }
    var version = manifest.version
    if (version === 2) {
      if (!hasOwn(manifest, 'scope')) addError(errors, 'schema: manifest.scope is required for manifest version 2')
      else if (SCOPES.indexOf(manifest.scope) === -1) addError(errors, 'schema: manifest.scope must be one of subject, local-all')
      if (hasOwn(manifest, 'subject')) validateSubject(manifest.subject, errors)
    }
    var deliveryFiles = Object.create(null)
    var deliveryFileCount = 0
    var acceptancesRecorded = 0
    if (!Array.isArray(manifest.deliveries) || manifest.deliveries.length === 0) addError(errors, 'schema: manifest.deliveries must be a non-empty array')
    else {
      var ids = Object.create(null)
      for (var di = 0; di < manifest.deliveries.length; di += 1) {
        var delivery = manifest.deliveries[di]
        var where = 'manifest.deliveries[' + di + ']'
        if (!isPlainObject(delivery)) { addError(errors, 'schema: ' + where + ' must be an object'); continue }
        if (version === 2) validateDeliveryLineage(delivery, where, errors)
        if (version === 2 && hasOwn(delivery, 'acceptance')) {
          validateDeliveryAcceptance(delivery.acceptance, where + '.acceptance', errors)
          if (isPlainObject(delivery.acceptance)) acceptancesRecorded += 1
        }
        if (typeof delivery.id !== 'string' || !delivery.id) addError(errors, 'schema: ' + where + '.id must be a non-empty string')
        else if (hasOwn(ids, delivery.id)) addError(errors, 'schema: ' + where + '.id is duplicated: ' + delivery.id)
        else ids[delivery.id] = true
        var deliveryFields = ['title', 'tool', 'validation']
        for (var df = 0; df < deliveryFields.length; df += 1) {
          var dkey = deliveryFields[df]
          if (!hasOwn(delivery, dkey) || !(delivery[dkey] === null || typeof delivery[dkey] === 'string')) addError(errors, 'schema: ' + where + '.' + dkey + ' must be a string or null')
        }
        if (!hasOwn(delivery, 'createdAt') || !(delivery.createdAt === null || isIsoDate(delivery.createdAt))) addError(errors, 'schema: ' + where + '.createdAt must be null or an ISO-8601 UTC timestamp')
        if (!Array.isArray(delivery.files) || delivery.files.length === 0) { addError(errors, 'schema: ' + where + '.files must be a non-empty array'); continue }
        for (var fi = 0; fi < delivery.files.length; fi += 1) {
          var file = delivery.files[fi]
          var fileWhere = where + '.files[' + fi + ']'
          if (!isPlainObject(file)) { addError(errors, 'schema: ' + fileWhere + ' must be an object'); continue }
          if (typeof file.path !== 'string' || isUnsafePath(file.path)) { addError(errors, 'schema: ' + fileWhere + '.path must be a safe relative path'); continue }
          if (file.path.indexOf('deliveries/') !== 0) addError(errors, 'schema: ' + fileWhere + '.path must start with deliveries/')
          if (typeof file.name !== 'string' || !file.name) addError(errors, 'schema: ' + fileWhere + '.name must be a non-empty string')
          if (!isNonNegativeInteger(file.size)) addError(errors, 'schema: ' + fileWhere + '.size must be a non-negative integer')
          if (!isHex64(file.sha256)) addError(errors, 'schema: ' + fileWhere + '.sha256 must be 64 lowercase hex characters')
          var listed = sums[file.path]
          if (listed === undefined) addError(errors, 'file referenced by manifest is not covered by SHA256SUMS: ' + file.path)
          else if (isHex64(file.sha256) && listed !== file.sha256) addError(errors, 'manifest digest disagrees with SHA256SUMS for ' + file.path)
          if (hasOwn(deliveryFiles, file.path)) addError(errors, 'duplicate delivery file path in manifest: ' + file.path)
          else { deliveryFiles[file.path] = true; deliveryFileCount += 1 }
          var selectedFile = fileMap[file.path]
          if (selectedFile && isNonNegativeInteger(file.size) && selectedFile.size !== file.size) addError(errors, 'schema: manifest size disagrees with the file on disk for ' + file.path)
        }
      }
    }
    if (version === 2) {
      result.acceptancesRecorded = acceptancesRecorded
      if (acceptancesRecorded > 0) warnings.push('pack contains ' + acceptancesRecorded + ' operator-recorded delivery acceptance record(s); they are NOT verified as signatures or proof of receipt and the evidence references are unverified')
    }
    if (!isPlainObject(manifest.receipt)) addError(errors, 'schema: manifest.receipt must be an object')
    else {
      if (manifest.receipt.path !== 'receipt.docx') addError(errors, 'schema: manifest.receipt.path must be "receipt.docx"')
      if (!isNonNegativeInteger(manifest.receipt.size)) addError(errors, 'schema: manifest.receipt.size must be a non-negative integer')
      if (!isHex64(manifest.receipt.sha256)) addError(errors, 'schema: manifest.receipt.sha256 must be 64 lowercase hex characters')
      var listedReceipt = sums['receipt.docx']
      if (listedReceipt === undefined) addError(errors, 'receipt.docx is not covered by SHA256SUMS')
      else if (isHex64(manifest.receipt.sha256) && listedReceipt !== manifest.receipt.sha256) addError(errors, 'manifest digest disagrees with SHA256SUMS for receipt.docx')
      var selectedReceipt = fileMap['receipt.docx']
      if (selectedReceipt && isNonNegativeInteger(manifest.receipt.size) && selectedReceipt.size !== manifest.receipt.size) addError(errors, 'schema: manifest size disagrees with the file on disk for receipt.docx')
    }
    var expectedStatus = 'not-recorded'
    if (!Array.isArray(manifest.verify)) addError(errors, 'schema: manifest.verify must be an array')
    else {
      var allOk = true
      for (var vi = 0; vi < manifest.verify.length; vi += 1) {
        if (!validateVerifyResult(manifest.verify[vi], 'manifest.verify[' + vi + ']', errors)) allOk = false
      }
      if (manifest.verify.length) expectedStatus = allOk ? 'passed' : 'failed'
      if (manifest.verifyStatus !== expectedStatus) addError(errors, 'schema: manifest.verifyStatus is ' + JSON.stringify(manifest.verifyStatus) + ' but the verify array implies ' + JSON.stringify(expectedStatus))
    }
    if (!Array.isArray(manifest.anchors)) addError(errors, 'schema: manifest.anchors must be an array')
    else {
      result.anchorsRecorded = manifest.anchors.length
      for (var ai = 0; ai < manifest.anchors.length; ai += 1) {
        var anchor = manifest.anchors[ai]
        var anchorWhere = 'manifest.anchors[' + ai + ']'
        if (!isPlainObject(anchor)) { addError(errors, 'schema: ' + anchorWhere + ' must be an object'); continue }
        if (typeof anchor.file !== 'string' || isUnsafePath(anchor.file)) addError(errors, 'schema: ' + anchorWhere + '.file must be a safe relative path')
        if (!isHex64(anchor.fileSha256)) addError(errors, 'schema: ' + anchorWhere + '.fileSha256 must be 64 lowercase hex characters')
        if (typeof anchor.adapterId !== 'string' || !anchor.adapterId) addError(errors, 'schema: ' + anchorWhere + '.adapterId must be a non-empty string')
        if (!(anchor.issuedAt === null || isIsoDate(anchor.issuedAt))) addError(errors, 'schema: ' + anchorWhere + '.issuedAt must be null or an ISO-8601 UTC timestamp')
        if (typeof anchor.proof !== 'string' || !anchor.proof.length) addError(errors, 'schema: ' + anchorWhere + '.proof must be a non-empty string')
        if (typeof anchor.file === 'string' && !isUnsafePath(anchor.file)) {
          var anchorListed = sums[anchor.file]
          if (anchorListed === undefined) addError(errors, 'anchor file is not covered by SHA256SUMS: ' + anchor.file)
          else if (isHex64(anchor.fileSha256) && anchorListed !== anchor.fileSha256) addError(errors, 'anchor fileSha256 disagrees with SHA256SUMS for ' + anchor.file)
        }
      }
      if (manifest.anchors.length > 0) warnings.push('anchors are recorded but NOT cryptographically verified by this tool; verify each proof with the adapter that issued it and do not treat this pack as externally anchored')
    }
    validateEvidence(manifest.evidence, errors)
    var hasVerifier = hasOwn(manifest, 'verifier')
    if (hasVerifier) validateVerifier(manifest.verifier, sums, fileMap, errors)
    else if (hasOwn(sums, VERIFY_FILE) || hasOwn(fileMap, VERIFY_FILE)) addError(errors, 'schema: manifest.verifier is required when ' + VERIFY_FILE + ' is present')
    var expectedFileCount = REQUIRED_FILES.length + deliveryFileCount + (hasVerifier ? 1 : 0)
    if (manifest.fileCount !== expectedFileCount) addError(errors, 'schema: manifest.fileCount is ' + manifest.fileCount + ' but manifest lists ' + expectedFileCount + ' files')
    var sumsCount = Object.keys(sums).length
    if (manifest.fileCount !== sumsCount) addError(errors, 'schema: manifest.fileCount is ' + manifest.fileCount + ' but SHA256SUMS has ' + sumsCount + ' entries')
    for (var req = 0; req < REQUIRED_FILES.length; req += 1) {
      if (!hasOwn(sums, REQUIRED_FILES[req])) addError(errors, 'SHA256SUMS does not cover ' + REQUIRED_FILES[req])
    }
    if (Array.isArray(manifest.anchors) && manifest.anchors.length === 0) warnings.push('pack is not externally anchored: SHA-256 proves internal consistency only')
    if (manifest.verifyStatus === 'not-recorded') warnings.push('no verify results were recorded in this pack')
  }

  function verifyReceiptPack(input) {
    input = input || {}
    var limits = normalizeLimits(input.limits)
    var errors = []
    var warnings = []
    var result = {
      ok: false,
      errors: errors,
      warnings: warnings,
      fileCount: 0,
      checksumCount: 0,
      files: [],
      fileChecks: [],
      checksums: {},
      manifest: null,
      anchorsRecorded: 0,
      anchorsVerified: false,
      anchored: false,
      acceptancesRecorded: 0,
      totalBytes: 0,
      limits: limits,
      pageVersion: 'advisers-receipt-verifier-2',
    }
    if (!Array.isArray(input.files)) { addError(errors, 'no files selected'); return result }
    if (input.files.length > limits.maxEntries) { addError(errors, 'E_RECEIPT_LIMIT: receipt pack entry count exceeded the limit ' + limits.maxEntries + ' (actual ' + input.files.length + ')'); return result }
    var fileMap = Object.create(null)
    var rawTextBytes = Object.create(null)
    var receiptBytes = null
    var paths = []
    var totalBytes = 0
    for (var i = 0; i < input.files.length; i += 1) {
      var entry = input.files[i]
      if (!entry || typeof entry !== 'object') { addError(errors, 'file #' + (i + 1) + ' is not an object'); continue }
      var path = typeof entry.path === 'string' ? entry.path.replace(/\\/g, '/') : ''
      if (!path) { addError(errors, 'file #' + (i + 1) + ' has an empty path'); continue }
      if (isUnsafePath(path)) { addError(errors, 'unsafe path in selection: ' + path); continue }
      if (hasOwn(fileMap, path)) { addError(errors, 'duplicate file in selection: ' + path); continue }
      var bytes = null
      var size
      var sha256
      if (entry.bytes !== undefined && entry.bytes !== null) {
        try { bytes = toBytes(entry.bytes) } catch (err) { addError(errors, 'cannot read file ' + path + ': ' + (err && err.message ? err.message : String(err))); continue }
        size = bytes.length
        sha256 = sha256HexBytes(bytes)
      } else {
        if (!isNonNegativeInteger(entry.size)) { addError(errors, 'file ' + path + ' is missing its size'); continue }
        if (typeof entry.sha256 !== 'string' || !isHex64(entry.sha256)) { addError(errors, 'file ' + path + ' is missing its SHA-256'); continue }
        size = entry.size
        sha256 = entry.sha256
      }
      if (size > limits.maxFileBytes) { addError(errors, 'E_RECEIPT_LIMIT: receipt pack single file size exceeded the limit ' + limits.maxFileBytes + ' (actual ' + size + ', ' + path + ')'); return result }
      var depth = path.split(/[\\/]/).length - 1
      if (depth > limits.maxDepth) { addError(errors, 'E_RECEIPT_LIMIT: receipt pack directory depth exceeded the limit ' + limits.maxDepth + ' (actual ' + depth + ', ' + path + ')'); return result }
      totalBytes += size
      if (totalBytes > limits.maxTotalBytes) { addError(errors, 'E_RECEIPT_LIMIT: receipt pack total pack size exceeded the limit ' + limits.maxTotalBytes + ' (actual ' + totalBytes + ', ' + path + ')'); return result }
      fileMap[path] = { size: size, sha256: sha256 }
      paths.push(path)
      if (bytes && (path === 'manifest.json' || path === 'SHA256SUMS')) rawTextBytes[path] = bytes
      if (bytes && path === 'receipt.docx') receiptBytes = bytes
    }
    result.files = paths.slice().sort()
    result.fileCount = paths.length
    result.totalBytes = totalBytes
    if (!hasOwn(fileMap, 'SHA256SUMS')) { addError(errors, 'missing file: SHA256SUMS'); return result }
    if (!hasOwn(fileMap, 'manifest.json')) { addError(errors, 'missing file: manifest.json'); return result }
    if (fileMap['SHA256SUMS'].size > limits.maxSumsBytes) { addError(errors, 'E_RECEIPT_LIMIT: receipt pack SHA256SUMS size exceeded the limit ' + limits.maxSumsBytes + ' (actual ' + fileMap['SHA256SUMS'].size + ')'); return result }
    if (fileMap['manifest.json'].size > limits.maxManifestBytes) { addError(errors, 'E_RECEIPT_LIMIT: receipt pack manifest size exceeded the limit ' + limits.maxManifestBytes + ' (actual ' + fileMap['manifest.json'].size + ')'); return result }
    var sumsText = typeof input.sumsText === 'string' ? input.sumsText : rawTextBytes['SHA256SUMS'] ? bytesToText(rawTextBytes['SHA256SUMS']) : null
    var manifestText = typeof input.manifestText === 'string' ? input.manifestText : rawTextBytes['manifest.json'] ? bytesToText(rawTextBytes['manifest.json']) : null
    if (typeof sumsText !== 'string') { addError(errors, 'SHA256SUMS is missing or unreadable'); return result }
    var parsed = parseReceiptSums(sumsText)
    for (var pe = 0; pe < parsed.errors.length; pe += 1) addError(errors, parsed.errors[pe])
    var sums = parsed.entries
    result.checksumCount = parsed.count
    var sumNames = Object.keys(sums).sort()
    for (var sn = 0; sn < sumNames.length; sn += 1) result.checksums[sumNames[sn]] = sums[sumNames[sn]]
    for (var req = 0; req < REQUIRED_FILES.length; req += 1) {
      if (!hasOwn(sums, REQUIRED_FILES[req])) addError(errors, 'SHA256SUMS does not cover ' + REQUIRED_FILES[req])
      if (!hasOwn(fileMap, REQUIRED_FILES[req])) addError(errors, 'missing file: ' + REQUIRED_FILES[req])
    }
    for (var si = 0; si < sumNames.length; si += 1) {
      var name = sumNames[si]
      var expected = sums[name]
      var info = fileMap[name]
      if (!info) { addError(errors, 'missing file: ' + name); result.fileChecks.push({ path: name, expected: expected, actual: null, status: 'missing' }); continue }
      var status = info.sha256 === expected ? 'ok' : 'mismatch'
      if (status === 'mismatch') addError(errors, 'hash mismatch: ' + name + ' (expected ' + expected.slice(0, 12) + '..., computed ' + info.sha256.slice(0, 12) + '...)')
      result.fileChecks.push({ path: name, size: info.size, sha256: info.sha256, expected: expected, status: status })
    }
    var sortedPaths = result.files
    for (var pi = 0; pi < sortedPaths.length; pi += 1) {
      var selectedPath = sortedPaths[pi]
      if (selectedPath === 'SHA256SUMS') continue
      if (!hasOwn(sums, selectedPath)) {
        addError(errors, 'file not covered by SHA256SUMS: ' + selectedPath)
        result.fileChecks.push({ path: selectedPath, size: fileMap[selectedPath].size, sha256: fileMap[selectedPath].sha256, expected: null, status: 'unlisted' })
      }
    }
    if (receiptBytes) {
      var docxZip = receiptBytes.length >= 2 && receiptBytes[0] === 0x50 && receiptBytes[1] === 0x4b
      if (!docxZip) addError(errors, 'receipt.docx is not a ZIP/DOCX file')
      else if (bytesToText(receiptBytes).indexOf('word/document.xml') === -1) addError(errors, 'receipt.docx is missing word/document.xml')
    } else if (hasOwn(fileMap, 'receipt.docx')) {
      warnings.push('receipt.docx structure was not checked (prehashed input without bytes)')
    }
    if (typeof manifestText !== 'string') { addError(errors, 'manifest.json is not readable as text'); return result }
    var manifest
    var parseError = null
    try { manifest = JSON.parse(manifestText) } catch (err) { parseError = err }
    if (parseError) { addError(errors, 'manifest.json is not valid JSON: ' + (parseError && parseError.message ? parseError.message : String(parseError))); return result }
    result.manifest = manifest
    validateManifest(manifest, sums, fileMap, errors, warnings, result)
    result.ok = errors.length === 0
    return result
  }

  function normalizeSelectedPaths(files) {
    var paths = []
    for (var i = 0; i < files.length; i += 1) {
      var file = files[i]
      var raw = file && (file.webkitRelativePath || file.name) ? (file.webkitRelativePath || file.name) : ''
      paths.push(String(raw).replace(/\\/g, '/'))
    }
    var prefix = ''
    for (var j = 0; j < paths.length; j += 1) {
      if (paths[j] === 'manifest.json') { prefix = ''; break }
      if (paths[j].slice(-14) === '/manifest.json') { prefix = paths[j].slice(0, paths[j].length - 13); break }
    }
    if (prefix) {
      for (var k = 0; k < paths.length; k += 1) if (paths[k].indexOf(prefix) === 0) paths[k] = paths[k].slice(prefix.length)
    } else if (paths.length > 0 && paths[0].indexOf('/') > 0) {
      var firstSlash = paths[0].indexOf('/')
      var firstSegment = paths[0].slice(0, firstSlash + 1)
      var common = true
      for (var m = 0; m < paths.length; m += 1) if (paths[m].indexOf(firstSegment) !== 0) { common = false; break }
      if (common) for (var n = 0; n < paths.length; n += 1) paths[n] = paths[n].slice(firstSegment.length)
    }
    return paths
  }

  function wireUi(env, api) {
    var doc = env.document
    var dirInput = doc.getElementById('pack-directory')
    var filesInput = doc.getElementById('pack-files')
    var statusEl = doc.getElementById('status')
    var progressEl = doc.getElementById('progress')
    var summaryEl = doc.getElementById('summary')
    var errorsEl = doc.getElementById('errors')
    var warningsEl = doc.getElementById('warnings')
    var filesBody = doc.getElementById('files-body')
    if (!dirInput && !filesInput) return
    function clear(el) { if (!el) return; while (el.firstChild) el.removeChild(el.firstChild) }
    function setStatus(text, kind) { if (!statusEl) return; statusEl.textContent = text; statusEl.className = 'status' + (kind ? ' ' + kind : '') }
    function renderList(el, items) {
      if (!el) return
      clear(el)
      for (var i = 0; i < items.length; i += 1) {
        var li = doc.createElement('li')
        li.textContent = items[i]
        el.appendChild(li)
      }
    }
    function readAsBuffer(blob) {
      if (blob && typeof blob.arrayBuffer === 'function') return blob.arrayBuffer()
      return new Promise(function (resolve, reject) {
        var reader = new FileReader()
        reader.onload = function () { resolve(reader.result) }
        reader.onerror = function () { reject(reader.error || new Error('read failed')) }
        reader.readAsArrayBuffer(blob)
      })
    }
    function hashFile(file, path) {
      var size = file.size
      if (path === 'manifest.json' || path === 'SHA256SUMS' || path === 'receipt.docx') {
        var cap = path === 'SHA256SUMS' ? LIMIT_DEFAULTS.maxSumsBytes : path === 'manifest.json' ? LIMIT_DEFAULTS.maxManifestBytes : LIMIT_DEFAULTS.maxFileBytes
        if (size > cap) return Promise.reject(new Error('E_RECEIPT_LIMIT: ' + path + ' is larger than the page limit (' + cap + ' bytes)'))
        return readAsBuffer(file).then(function (buffer) {
          var bytes = new Uint8Array(buffer)
          return { size: bytes.length, sha256: api.sha256HexBytes(bytes), text: path === 'receipt.docx' ? null : api.bytesToText(bytes), bytes: path === 'receipt.docx' ? bytes : null }
        })
      }
      var hasher = api.createSha256()
      var offset = 0
      var chunkSize = 1048576
      function next() {
        if (offset >= size) return Promise.resolve({ size: size, sha256: hasher.digestHex(), text: null })
        var end = Math.min(offset + chunkSize, size)
        return readAsBuffer(file.slice(offset, end)).then(function (buffer) {
          hasher.update(new Uint8Array(buffer))
          offset = end
          return next()
        })
      }
      return next()
    }
    function render(result) {
      if (statusEl) setStatus(result.ok ? '验证通过：SHA-256 与 SHA256SUMS 一致，manifest 自洽。' : '验证失败：发现 ' + result.errors.length + ' 个问题。请勿信任此包。', result.ok ? 'pass' : 'fail')
      if (summaryEl) {
        clear(summaryEl)
        var lines = ['文件数：' + result.fileCount + '；SHA256SUMS 条目：' + result.checksumCount]
        if (result.manifest && typeof result.manifest === 'object') {
          var m = result.manifest
          lines.push('格式：' + String(m.format) + ' v' + String(m.version))
          lines.push('生成时间：' + String(m.createdAt))
          if (m.scope !== undefined) lines.push('范围：' + String(m.scope))
          if (m.subject && typeof m.subject === 'object') lines.push('主体：' + String(m.subject.kind) + ' ' + String(m.subject.id || m.subject.name || ''))
          if (Array.isArray(m.deliveries)) lines.push('交付项：' + m.deliveries.length)
          if (result.acceptancesRecorded > 0) lines.push('交付验收记录：' + result.acceptancesRecorded + ' 条（操作者填写，本页只校验结构，不验证其真实性）')
          lines.push('生成时记录的校验状态：' + String(m.verifyStatus))
          lines.push('外部时间锚：' + (result.anchorsRecorded ? result.anchorsRecorded + ' 条（本页未验证锚证明）' : '无（仅本地自证）'))
        }
        for (var i = 0; i < lines.length; i += 1) {
          var p = doc.createElement('p')
          p.textContent = lines[i]
          summaryEl.appendChild(p)
        }
      }
      renderList(errorsEl, result.errors)
      renderList(warningsEl, result.warnings)
      if (filesBody) {
        clear(filesBody)
        var checks = result.fileChecks || []
        for (var c = 0; c < checks.length; c += 1) {
          var check = checks[c]
          var tr = doc.createElement('tr')
          var tdPath = doc.createElement('td')
          tdPath.textContent = check.path
          var tdStatus = doc.createElement('td')
          tdStatus.textContent = check.status === 'ok' ? '通过' : check.status === 'mismatch' ? '哈希不一致' : check.status === 'missing' ? '缺失' : '未列入 SHA256SUMS'
          var tdHash = doc.createElement('td')
          tdHash.textContent = check.sha256 ? check.sha256.slice(0, 16) + '…' : '-'
          tr.appendChild(tdPath)
          tr.appendChild(tdStatus)
          tr.appendChild(tdHash)
          filesBody.appendChild(tr)
        }
      }
    }
    function handleSelection(fileList) {
      var files = Array.prototype.slice.call(fileList || [])
      if (!files.length) { setStatus('请选择整个回执包文件夹（仅选择 verify.html 无法校验）。', ''); return }
      clear(summaryEl)
      clear(errorsEl)
      clear(warningsEl)
      clear(filesBody)
      if (progressEl) progressEl.textContent = ''
      var paths = api.normalizeSelectedPaths(files)
      var total = 0
      for (var i = 0; i < files.length; i += 1) {
        if (files[i].size > LIMIT_DEFAULTS.maxFileBytes) { setStatus('E_RECEIPT_LIMIT: 单个文件超过 ' + LIMIT_DEFAULTS.maxFileBytes + ' 字节上限：' + paths[i], 'fail'); return }
        total += files[i].size
        if (total > LIMIT_DEFAULTS.maxTotalBytes) { setStatus('E_RECEIPT_LIMIT: 所选文件总大小超过 ' + LIMIT_DEFAULTS.maxTotalBytes + ' 字节上限。', 'fail'); return }
      }
      setStatus('正在读取并计算 SHA-256…', 'working')
      var entries = []
      var texts = {}
      var sequence = Promise.resolve()
      files.forEach(function (file, index) {
        sequence = sequence.then(function () {
          if (progressEl) progressEl.textContent = '读取 ' + (index + 1) + '/' + files.length + '：' + paths[index]
          return hashFile(file, paths[index]).then(function (info) {
            var entry = { path: paths[index], size: info.size, sha256: info.sha256 }
            if (info.bytes) entry.bytes = info.bytes
            entries.push(entry)
            if (paths[index] === 'manifest.json' || paths[index] === 'SHA256SUMS') texts[paths[index]] = info.text
          })
        })
      })
      sequence.then(function () {
        setStatus('正在核对 SHA256SUMS 与 manifest.json…', 'working')
        var result = api.verifyReceiptPack({ files: entries, manifestText: texts['manifest.json'], sumsText: texts['SHA256SUMS'] })
        render(result)
      }).catch(function (error) {
        setStatus('读取文件失败：' + (error && error.message ? error.message : String(error)), 'fail')
      })
    }
    if (dirInput) dirInput.addEventListener('change', function () { handleSelection(dirInput.files) })
    if (filesInput) filesInput.addEventListener('change', function () { handleSelection(filesInput.files) })
  }

  var api = {
    version: 'advisers-receipt-verifier-2',
    verifyReceiptPack: verifyReceiptPack,
    parseReceiptSums: parseReceiptSums,
    sha256HexBytes: sha256HexBytes,
    sha256HexText: sha256HexText,
    createSha256: createSha256,
    normalizeSelectedPaths: normalizeSelectedPaths,
    bytesToText: bytesToText,
    utf8Bytes: utf8Bytes,
    limitDefaults: LIMIT_DEFAULTS,
  }
  if (env.document && typeof env.document.getElementById === 'function') {
    if (env.document.readyState === 'loading') env.document.addEventListener('DOMContentLoaded', function () { wireUi(env, api) })
    else wireUi(env, api)
  }
  return api
}

/** Build the self-contained offline verifier HTML page (deterministic bytes). */
export function buildReceiptVerifyHtml() {
  const runtimeSource = receiptVerifyPageRuntime.toString()
  const lines = [
    '<!doctype html>',
    '<html lang="zh-CN">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'; connect-src \'none\'; img-src \'none\'; font-src \'none\'; object-src \'none\'">',
    '<title>Advisers 交付回执包离线校验</title>',
    '<style>',
    'body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; max-width: 920px; margin: 24px auto; padding: 0 16px; color: #1f2933; line-height: 1.5; }',
    'h1 { font-size: 1.4rem; }',
    '.status { padding: 10px 12px; border-radius: 6px; background: #f3f4f6; border: 1px solid #d1d5db; font-weight: 600; }',
    '.status.pass { background: #ecfdf5; border-color: #6ee7b7; }',
    '.status.fail { background: #fef2f2; border-color: #fca5a5; }',
    '.status.working { background: #eff6ff; border-color: #93c5fd; }',
    'label { display: block; margin: 14px 0 6px; font-weight: 600; }',
    'table { border-collapse: collapse; width: 100%; margin-top: 8px; }',
    'th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; font-size: 0.9rem; word-break: break-all; }',
    'code { background: #f3f4f6; padding: 1px 4px; border-radius: 4px; }',
    'ul { margin: 6px 0; padding-left: 22px; }',
    '.hint { color: #4b5563; font-size: 0.9rem; }',
    '</style>',
    '</head>',
    '<body>',
    '<h1>Advisers 交付回执包离线校验</h1>',
    '<p>无需安装、无需账号、无需联网。用浏览器打开本页，选择整个回执包文件夹（包含 <code>manifest.json</code>、<code>SHA256SUMS</code>、<code>receipt.docx</code>、<code>verify.html</code> 以及 <code>deliveries/</code> 子目录），本页会在本机重新计算 SHA-256，并核对 SHA256SUMS 与 manifest.json。</p>',
    '<p class="hint">本页只验证包内自洽性：能发现生成后的改动或缺失文件；它不是电子签名、可信时间戳或公证。能整体重写本包并重算校验和的人仍可伪造。</p>',
    '<label for="pack-directory">选择回执包文件夹（推荐）</label>',
    '<input id="pack-directory" type="file" webkitdirectory multiple>',
    '<label for="pack-files">或选择本包内的文件（需保留 deliveries 目录结构）</label>',
    '<input id="pack-files" type="file" multiple>',
    '<noscript><p>本页需要浏览器启用 JavaScript 才能校验。</p></noscript>',
    '<p id="status" class="status" role="status" aria-live="polite">尚未选择文件。</p>',
    '<p id="progress" class="hint"></p>',
    '<section><h2>结果摘要</h2><div id="summary"></div></section>',
    '<section><h2>错误</h2><ul id="errors"></ul></section>',
    '<section><h2>提示</h2><ul id="warnings"></ul></section>',
    '<section><h2>文件核对</h2><table><thead><tr><th>文件</th><th>结果</th><th>SHA-256（前 16 位）</th></tr></thead><tbody id="files-body"></tbody></table></section>',
    '<p class="hint">本页由 Advisers 生成；全部校验逻辑内联在本文件中，不发起网络请求。</p>',
    '<script>',
    'window.__advisersReceiptVerify = (' + runtimeSource + ')(window);',
    '</script>',
    '</body>',
    '</html>',
    '',
  ]
  return lines.join('\n')
}
