/**
 * Handoff continuation objects for the SQLite ledger (schema v23, spec 91 section 2).
 *
 * A handoff is a cross-AI/session continuation note: seven plain-text content
 * sections plus a one-time claim receipt and an expiry. This module is the
 * library layer only: bin/advisers.js owns HOME handling, TOS, CLI flags and
 * rendering; no network, no model call, no background daemon, no table creation.
 *
 * Contract:
 * - status machine: active -> claimed | cancelled | expired; all terminal.
 * - expiry is LAZY: list/show compute the expired status without writing. A claim
 *   that hits a stored-active row past expires_at persists status='expired' and
 *   writes one handoff.expire audit row inside the same transaction, then
 *   returns E_HANDOFF_EXPIRED. There is no background cleanup.
 * - create validates and sanitizes every field through lib/text-safe.js and runs
 *   the local-file capture classifier (surface capture.input) before any write;
 *   a block-level input fails closed with no handoff row and no audit row.
 * - claim is a one-time READ RECEIPT, never execution authority. It writes only
 *   handoff_claims, handoffs.status and one handoff.claim audit row; it never
 *   touches commitments/facts/preferences/memory_candidates, never schedules a
 *   task, never changes clearance and never parses content into an action.
 * - confersExecutionAuthority is a code constant false. It is not stored, cannot
 *   be passed in, and every create/list/show/claim/cancel result carries false
 *   plus the fixed note (HANDOFF_NOT_AUTHORITY_NOTE).
 * - claim atomicity: the whole check/insert/status update/audit runs in ONE
 *   store.mutate() (BEGIN IMMEDIATE); handoff_claims.handoff_id is the primary
 *   key, so a second claim can never commit. Repeating the claim with the same
 *   requestId returns the SAME receipt with deduped:true and writes nothing; a
 *   different requestId (or no requestId) is refused with E_HANDOFF_CLAIMED.
 * - secrecy: handoff.secrecy = min(3, max(explicit 0..3, matter.secrecy,
 *   client.secrecyDefault)). list/show/claim/cancel apply the caller clearance
 *   (default HANDOFF_DEFAULT_CLEARANCE=3 for local owner use; MCP/DSH must pass
 *   0 explicitly). Rows above clearance are filtered before counting/paging and
 *   show/claim/cancel fail closed as E_HANDOFF_NOT_FOUND (no existence leak).
 * - payloadSha256 hashes the canonical seven-section content with
 *   evidence.stableStringify; receipt_sha256 hashes the canonical receipt fields.
 * - audit rows carry ids/counts only (never summary, array entries, claimant or
 *   requestId): handoff.create/cancel/claim/expire.
 *
 * Error codes introduced here (register in lib/error-codes.js, docs/contracts):
 *   E_HANDOFF_INVALID, E_HANDOFF_NOT_FOUND, E_HANDOFF_LIMIT,
 *   E_HANDOFF_EXPIRED, E_HANDOFF_CLAIMED, E_HANDOFF_CANCELLED.
 * Existing codes reused: E_SCHEMA_STALE, E_MATTER_NOT_FOUND and the
 * ContentSafetyError thrown by inspectCaptureText().
 */
import { randomBytes } from 'node:crypto'
import { inspectCaptureText } from './capture.js'
import { sha256Hex, stableStringify } from './evidence.js'
import { entityError } from './sqlite.js'
import { stripBidiControls, stripControlChars, stripTerminalSequences } from './text-safe.js'

/** All persisted statuses (the only values the status column may hold). */
export const HANDOFF_STATUSES = Object.freeze(['active', 'claimed', 'cancelled', 'expired'])
/** Terminal statuses; none may transition again. */
export const HANDOFF_TERMINAL_STATUSES = Object.freeze(['claimed', 'cancelled', 'expired'])
/** Canonical content fields, in payloadSha256 order. */
export const HANDOFF_CONTENT_FIELDS = Object.freeze(['summary', 'completed', 'openTasks', 'decisions', 'failedAttempts', 'constraints', 'nextSteps'])
/** Array content fields (each <= 20 entries x <= 500 characters). */
export const HANDOFF_ARRAY_FIELDS = Object.freeze(['completed', 'openTasks', 'decisions', 'failedAttempts', 'constraints', 'nextSteps'])
/** Field caps (code points for text, item counts for arrays). */
export const HANDOFF_LIMITS = Object.freeze({ summary: 2000, arrayItems: 20, itemChars: 500, claimant: 200, requestId: 200 })
export const HANDOFF_DEFAULT_TTL_MS = 24 * 60 * 60 * 1000
export const HANDOFF_MIN_TTL_MS = 5 * 60 * 1000
export const HANDOFF_MAX_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const HANDOFF_LIST_LIMIT_DEFAULT = 50
export const HANDOFF_LIST_LIMIT_MAX = 100
/** Local owner default clearance; MCP/DSH callers must pass 0 explicitly. */
export const HANDOFF_DEFAULT_CLEARANCE = 3
/** Audit actions emitted by this module. */
export const HANDOFF_AUDIT_ACTIONS = Object.freeze({
  create: 'handoff.create',
  claim: 'handoff.claim',
  cancel: 'handoff.cancel',
  expire: 'handoff.expire',
})
/** Stable error codes owned by handoff (see header). */
export const HANDOFF_ERROR_CODES = Object.freeze({
  NOT_FOUND: 'E_HANDOFF_NOT_FOUND',
  INVALID: 'E_HANDOFF_INVALID',
  EXPIRED: 'E_HANDOFF_EXPIRED',
  CLAIMED: 'E_HANDOFF_CLAIMED',
  CANCELLED: 'E_HANDOFF_CANCELLED',
  LIMIT: 'E_HANDOFF_LIMIT',
})
/** Fixed constant note attached to every output (claim is a read receipt). */
export const HANDOFF_NOT_AUTHORITY_NOTE = 'A handoff claim is a read receipt, not permission to act: it confers no execution authority and changes no commitments, facts, preferences, schedules or clearance.'

function handoffError(code, message, hint) {
  return entityError(code, message, hint)
}

function invalid(message, hint) {
  return handoffError(HANDOFF_ERROR_CODES.INVALID, message, hint)
}

function limitError(message, hint) {
  return handoffError(HANDOFF_ERROR_CODES.LIMIT, message, hint)
}

function newId(prefix) {
  const id = prefix + '_' + randomBytes(8).toString('hex')
  const pattern = prefix === 'hd' ? /^hd_[0-9a-f]{16}$/ : /^clm_[0-9a-f]{16}$/
  if (!pattern.test(id)) throw new Error('generated ' + prefix + ' id is malformed: ' + id)
  return id
}

function normalizeClock(value) {
  let ms
  if (value === undefined || value === null) ms = Date.now()
  else if (value instanceof Date) ms = value.getTime()
  else if (typeof value === 'number') ms = value
  else ms = Date.parse(String(value))
  if (!Number.isFinite(ms)) throw invalid('now must be a valid date/time')
  return { ms, iso: new Date(ms).toISOString() }
}

function sanitizeLine(value) {
  return stripControlChars(stripBidiControls(stripTerminalSequences(value)), { keepNewlines: false, keepTabs: false, replacement: ' ' })
    .replace(/\s+/gu, ' ')
    .trim()
}

function singleLine(value, field, max) {
  if (typeof value !== 'string') throw invalid('handoff ' + field + ' must be a string')
  const text = sanitizeLine(value)
  if (!text) throw invalid('handoff ' + field + ' is required and must not be empty')
  const chars = Array.from(text)
  if (chars.length > max) throw limitError('handoff ' + field + ' is too long (' + chars.length + ' > ' + max + ' characters)')
  return text
}

function optionalLabel(value, field, max) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string') throw invalid('handoff ' + field + ' must be a string')
  const text = sanitizeLine(value)
  if (!text) return null
  const chars = Array.from(text)
  if (chars.length > max) throw limitError('handoff ' + field + ' is too long (' + chars.length + ' > ' + max + ' characters)')
  return text
}

function normalizeMatterId(value) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string') throw invalid('handoff matterId must be a string')
  const id = value.trim()
  return id || null
}

function normalizeInputSecrecy(value) {
  if (value === undefined || value === null) return 0
  const number = Number(value)
  if (!Number.isInteger(number) || number < 0 || number > 3) throw invalid('handoff secrecy must be an integer 0..3')
  return number
}

function storedSecrecy(value) {
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0) return 3
  return Math.min(3, Math.floor(number))
}

function rowSecrecy(row) {
  const number = Number(row?.secrecy)
  if (!Number.isFinite(number) || number < 0) return Number.POSITIVE_INFINITY
  return Math.floor(number)
}

function normalizeClearance(value) {
  if (value === undefined || value === null || value === '') return HANDOFF_DEFAULT_CLEARANCE
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0) return 0
  return Math.min(3, Math.floor(number))
}

function normalizeListLimit(value) {
  if (value === undefined || value === null || value === '') return HANDOFF_LIST_LIMIT_DEFAULT
  const number = Number(value)
  if (!Number.isInteger(number) || number < 1) return HANDOFF_LIST_LIMIT_DEFAULT
  return Math.min(number, HANDOFF_LIST_LIMIT_MAX)
}

function normalizeListOffset(value) {
  const number = Number(value)
  if (!Number.isInteger(number) || number < 0) return 0
  return number
}

function normalizeArray(value, field) {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw invalid('handoff ' + field + ' must be an array of strings')
  if (value.length > HANDOFF_LIMITS.arrayItems) {
    throw limitError('handoff ' + field + ' has too many items (' + value.length + ' > ' + HANDOFF_LIMITS.arrayItems + ')')
  }
  return value.map((entry, index) => {
    if (typeof entry !== 'string') throw invalid('handoff ' + field + '[' + index + '] must be a string')
    const text = sanitizeLine(entry)
    if (!text) throw invalid('handoff ' + field + '[' + index + '] must not be empty')
    const chars = Array.from(text)
    if (chars.length > HANDOFF_LIMITS.itemChars) {
      throw limitError('handoff ' + field + '[' + index + '] is too long (' + chars.length + ' > ' + HANDOFF_LIMITS.itemChars + ' characters)')
    }
    return text
  })
}

function normalizeContent(input) {
  const summary = singleLine(input.summary, 'summary', HANDOFF_LIMITS.summary)
  const content = { summary }
  for (const field of HANDOFF_ARRAY_FIELDS) content[field] = normalizeArray(input[field], field)
  return content
}

function normalizeHandoffId(value) {
  if (typeof value !== 'string') throw invalid('a handoff id is required')
  const id = value.trim()
  if (!id) throw invalid('a handoff id is required')
  return id
}

/** Parse an optional expiry: 5m..7d duration or ISO instant within 5m..7d of now. */
export function resolveHandoffExpiresAt(value, now) {
  const clock = normalizeClock(now)
  if (value === undefined || value === null || value === '') {
    return new Date(clock.ms + HANDOFF_DEFAULT_TTL_MS).toISOString()
  }
  if (typeof value !== 'string') throw invalid('handoff expires must be a duration like 24h or an ISO date-time')
  const text = value.trim()
  if (!text) return new Date(clock.ms + HANDOFF_DEFAULT_TTL_MS).toISOString()
  const match = /^([0-9]+)(m|h|d)$/i.exec(text)
  if (match) {
    const amount = Number(match[1])
    const unit = match[2].toLowerCase()
    const unitMs = unit === 'd' ? 86400000 : unit === 'h' ? 3600000 : 60000
    const span = amount * unitMs
    if (!Number.isFinite(span) || span < HANDOFF_MIN_TTL_MS || span > HANDOFF_MAX_TTL_MS) {
      throw limitError('handoff expires must be between 5m and 7d')
    }
    return new Date(clock.ms + span).toISOString()
  }
  const parsed = Date.parse(text)
  if (!Number.isFinite(parsed)) throw invalid('handoff expires must be a duration like 24h or an ISO date-time')
  const span = parsed - clock.ms
  if (span <= 0) throw invalid('handoff expiresAt must be in the future')
  if (span < HANDOFF_MIN_TTL_MS || span > HANDOFF_MAX_TTL_MS) throw limitError('handoff expires must be between 5m and 7d from now')
  return new Date(parsed).toISOString()
}

function canonicalContent(content) {
  const out = {}
  for (const field of HANDOFF_CONTENT_FIELDS) {
    if (field === 'summary') out.summary = typeof content?.summary === 'string' ? content.summary : ''
    else out[field] = Array.isArray(content?.[field]) ? content[field] : []
  }
  return out
}

/** SHA-256 of the canonical seven-section content (stableStringify). */
export function handoffPayloadSha256(content) {
  return sha256Hex(stableStringify(canonicalContent(content)))
}

function receiptBaseOf(input) {
  return {
    handoffId: input?.handoffId ?? null,
    claimId: input?.claimId ?? null,
    claimedAt: input?.claimedAt ?? null,
    claimant: input?.claimant ?? null,
    requestId: input?.requestId ?? null,
    payloadSha256: input?.payloadSha256 ?? null,
  }
}

/** SHA-256 of the canonical receipt fields (receiptSha256 excluded). */
export function handoffReceiptSha256(receipt) {
  return sha256Hex(stableStringify(receiptBaseOf(receipt)))
}

function parseJsonArray(value) {
  if (value === undefined || value === null || value === '') return []
  try {
    const parsed = JSON.parse(String(value))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function contentOfRow(row) {
  return {
    summary: String(row.summary ?? ''),
    completed: parseJsonArray(row.completed),
    openTasks: parseJsonArray(row.open_tasks),
    decisions: parseJsonArray(row.decisions),
    failedAttempts: parseJsonArray(row.failed_attempts),
    constraints: parseJsonArray(row.constraints),
    nextSteps: parseJsonArray(row.next_steps),
  }
}

function isExpired(row, nowMs) {
  const expiresMs = Date.parse(String(row?.expires_at ?? ''))
  if (!Number.isFinite(expiresMs)) return true
  return nowMs >= expiresMs
}

function effectiveStatus(row, nowMs) {
  if (row.status === 'active' && isExpired(row, nowMs)) return 'expired'
  return String(row.status)
}

/** Fail closed when the v23 handoff sidecar tables are missing. */
export function assertHandoffTables(store) {
  if (!store || typeof store !== 'object' || typeof store.db?.prepare !== 'function') {
    throw new TypeError('handoff requires an opened SqliteStore')
  }
  let rows
  try {
    rows = store.db.prepare('SELECT name FROM sqlite_master WHERE type = ? AND name IN (?, ?)')
      .all('table', 'handoffs', 'handoff_claims')
  } catch (error) {
    throw handoffError('E_SCHEMA_STALE', 'the ledger database is not readable: ' + String(error?.message ?? error).slice(0, 200))
  }
  const present = new Set((rows || []).map((row) => row.name))
  const missing = ['handoffs', 'handoff_claims'].filter((name) => !present.has(name))
  if (missing.length) {
    throw handoffError('E_SCHEMA_STALE', 'handoff requires the v23 schema but this ledger is missing: ' + missing.join(', '), 'upgrade advisers and run advisers init to migrate the ledger')
  }
}

function requireWritable(store, operation) {
  if (typeof store.mutate !== 'function') throw invalid(operation + ' requires a writable SQLite ledger')
}

function getHandoffRow(store, id) {
  const row = store.db.prepare('SELECT * FROM handoffs WHERE id = ?').get(id)
  return row && row.deleted_at == null ? row : undefined
}

function requireVisibleRow(store, id, clearance) {
  const key = normalizeHandoffId(id)
  const row = getHandoffRow(store, key)
  if (!row || rowSecrecy(row) > clearance) {
    throw handoffError(HANDOFF_ERROR_CODES.NOT_FOUND, 'unknown handoff: ' + key, 'advisers handoff ls')
  }
  return { key, row }
}

function mapClaimRow(row) {
  return { claimId: row.claim_id, claimedAt: row.claimed_at, claimant: row.claimant ?? null }
}

function handoffView(row, nowMs, options = {}) {
  const claim = options.claim ?? null
  const view = {
    id: row.id,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    status: effectiveStatus(row, nowMs),
    ...contentOfRow(row),
    ...(row.matter_id == null ? {} : { matterId: row.matter_id }),
    secrecy: Number.isFinite(Number(row.secrecy)) ? Number(row.secrecy) : 3,
    payloadSha256: row.payload_sha256,
    ...(claim ? { claim: mapClaimRow(claim) } : {}),
    confersExecutionAuthority: false,
  }
  return view
}

function handoffListItem(row, nowMs) {
  const item = { id: row.id, status: effectiveStatus(row, nowMs), expiresAt: row.expires_at }
  if (row.matter_id != null) item.matterId = row.matter_id
  return item
}

function buildClaimResponse({ handoffRow, claimRow, deduped }) {
  const content = contentOfRow(handoffRow)
  const actualPayloadSha256 = handoffPayloadSha256(content)
  if (actualPayloadSha256 !== handoffRow.payload_sha256) {
    throw invalid('handoff ' + handoffRow.id + ' content does not match its payloadSha256; refusing to issue a claim receipt')
  }
  const base = receiptBaseOf({
    handoffId: handoffRow.id,
    claimId: claimRow.claim_id,
    claimedAt: claimRow.claimed_at,
    claimant: claimRow.claimant ?? null,
    requestId: claimRow.request_id ?? null,
    payloadSha256: handoffRow.payload_sha256,
  })
  const receiptSha256 = handoffReceiptSha256(base)
  if (receiptSha256 !== claimRow.receipt_sha256) {
    throw invalid('handoff ' + handoffRow.id + ' claim receipt does not match its receipt_sha256; refusing to return a forged receipt')
  }
  return {
    ok: true,
    command: 'handoff claim',
    claim: mapClaimRow(claimRow),
    receipt: { ...base, receiptSha256 },
    content,
    confersExecutionAuthority: false,
    deduped: deduped === true,
    note: HANDOFF_NOT_AUTHORITY_NOTE,
  }
}

class DedupedClaimSignal extends Error {
  constructor(result) {
    super('handoff claim already recorded for this request id')
    this.name = 'DedupedClaimSignal'
    this.result = result
  }
}

/** Create one handoff in one audited transaction. Requires the v23 schema. */
export function createHandoff(store, input = {}, options = {}) {
  assertHandoffTables(store)
  requireWritable(store, 'handoff create')
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('handoff input must be an object')
  if (Object.prototype.hasOwnProperty.call(input, 'confersExecutionAuthority')) {
    throw invalid('handoff refuses confersExecutionAuthority: the field is a constant false and can never be set')
  }
  const opts = options && typeof options === 'object' ? options : {}
  const clock = normalizeClock(opts.now)
  const content = normalizeContent(input)
  const inputSecrecy = normalizeInputSecrecy(input.secrecy)
  const matterId = normalizeMatterId(input.matterId)
  const expiresAt = resolveHandoffExpiresAt(input.expires !== undefined ? input.expires : opts.expires, clock.ms)
  const payloadSha256 = handoffPayloadSha256(content)
  const itemCount = HANDOFF_ARRAY_FIELDS.reduce((sum, field) => sum + content[field].length, 0)
  const scanText = [content.summary, ...HANDOFF_ARRAY_FIELDS.flatMap((field) => content[field])].join('\n')
  inspectCaptureText(scanText, { hmacKey: opts.hmacKey })
  const id = newId('hd')
  const audit = { actor: opts.actor ?? 'local', action: HANDOFF_AUDIT_ACTIONS.create, allowed: true, reason: id }
  const made = store.mutate((s) => {
    let secrecy = inputSecrecy
    if (matterId !== null) {
      const matter = s.db.prepare('SELECT id, secrecy, client_id FROM matters WHERE id = ?').get(matterId)
      if (!matter) throw entityError('E_MATTER_NOT_FOUND', 'unknown matter: ' + matterId, 'advisers matter ls')
      secrecy = Math.max(secrecy, storedSecrecy(matter.secrecy))
      if (matter.client_id) {
        const client = s.db.prepare('SELECT secrecy_default FROM clients WHERE id = ?').get(matter.client_id)
        if (client) secrecy = Math.max(secrecy, storedSecrecy(client.secrecy_default))
      }
      secrecy = Math.min(3, secrecy)
    }
    s.db.prepare('INSERT INTO handoffs(id, created_at, expires_at, status, summary, completed, open_tasks, decisions, failed_attempts, constraints, next_steps, matter_id, secrecy, payload_sha256, deleted_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL)')
      .run(
        id,
        clock.iso,
        expiresAt,
        'active',
        content.summary,
        JSON.stringify(content.completed),
        JSON.stringify(content.openTasks),
        JSON.stringify(content.decisions),
        JSON.stringify(content.failedAttempts),
        JSON.stringify(content.constraints),
        JSON.stringify(content.nextSteps),
        matterId,
        secrecy,
        payloadSha256,
      )
    audit.reason = id + ' items=' + itemCount + (matterId === null ? '' : ' matter=' + matterId)
    const row = s.db.prepare('SELECT * FROM handoffs WHERE id = ?').get(id)
    if (!row) throw new Error('handoff ' + id + ' was not persisted')
    return row
  }, audit)
  return {
    ok: true,
    command: 'handoff create',
    handoff: handoffView(made.result, clock.ms),
    confersExecutionAuthority: false,
    note: HANDOFF_NOT_AUTHORITY_NOTE,
  }
}

/** List metadata only (no content). Clearance filters before counting/paging. */
export function listHandoffs(store, options = {}) {
  assertHandoffTables(store)
  const opts = options && typeof options === 'object' ? options : {}
  const clock = normalizeClock(opts.now)
  const clearance = normalizeClearance(opts.clearance)
  const all = opts.all === true
  const limit = normalizeListLimit(opts.limit)
  const offset = normalizeListOffset(opts.offset)
  const rows = store.db.prepare('SELECT * FROM handoffs WHERE deleted_at IS NULL ORDER BY created_at DESC, rowid DESC').all()
  const visible = []
  let protectedExcluded = 0
  for (const row of rows) {
    const status = effectiveStatus(row, clock.ms)
    if (!all && status !== 'active') continue
    if (rowSecrecy(row) > clearance) {
      protectedExcluded += 1
      continue
    }
    visible.push(row)
  }
  const total = visible.length
  const page = visible.slice(offset, offset + limit).map((row) => handoffListItem(row, clock.ms))
  return {
    ok: true,
    command: 'handoff ls',
    items: page,
    total,
    truncated: offset + page.length < total,
    limit,
    offset,
    clearance,
    protectedExcluded,
    confersExecutionAuthority: false,
    note: HANDOFF_NOT_AUTHORITY_NOTE,
  }
}

/** Owner view: full content plus warnings; never writes (lazy expiry stays computed). */
export function showHandoff(store, id, options = {}) {
  assertHandoffTables(store)
  const opts = options && typeof options === 'object' ? options : {}
  const clock = normalizeClock(opts.now)
  const clearance = normalizeClearance(opts.clearance)
  const { row } = requireVisibleRow(store, id, clearance)
  const claim = store.db.prepare('SELECT * FROM handoff_claims WHERE handoff_id = ?').get(row.id) ?? null
  const view = handoffView(row, clock.ms, { claim })
  const warnings = []
  if (view.status === 'expired') warnings.push('expired')
  else if (view.status === 'claimed') warnings.push('claimed')
  else if (view.status === 'cancelled') warnings.push('cancelled')
  return {
    ok: true,
    command: 'handoff show',
    handoff: view,
    warnings,
    confersExecutionAuthority: false,
    note: HANDOFF_NOT_AUTHORITY_NOTE,
  }
}

/** One-time claim receipt. Same requestId returns the same receipt deduped:true. */
export function claimHandoff(store, id, options = {}) {
  assertHandoffTables(store)
  requireWritable(store, 'handoff claim')
  const opts = options && typeof options === 'object' ? options : {}
  const clock = normalizeClock(opts.now)
  const clearance = normalizeClearance(opts.clearance)
  const claimant = optionalLabel(opts.claimant, 'claimant', HANDOFF_LIMITS.claimant)
  const requestId = optionalLabel(opts.requestId, 'requestId', HANDOFF_LIMITS.requestId)
  const key = normalizeHandoffId(id)
  const claimId = newId('clm')
  const audit = { actor: opts.actor ?? 'local', action: HANDOFF_AUDIT_ACTIONS.claim, allowed: true, reason: key }
  let outcome
  try {
    outcome = store.mutate((s) => {
      const row = getHandoffRow(s, key)
      if (!row || rowSecrecy(row) > clearance) {
        throw handoffError(HANDOFF_ERROR_CODES.NOT_FOUND, 'unknown handoff: ' + key, 'advisers handoff ls')
      }
      const existing = s.db.prepare('SELECT * FROM handoff_claims WHERE handoff_id = ?').get(key)
      if (existing) {
        if (requestId !== null && existing.request_id === requestId) {
          throw new DedupedClaimSignal(buildClaimResponse({ handoffRow: row, claimRow: existing, deduped: true }))
        }
        throw handoffError(HANDOFF_ERROR_CODES.CLAIMED, 'handoff ' + key + ' has already been claimed', 'a handoff claim is a one-time read receipt')
      }
      const status = String(row.status)
      if (status === 'active') {
        if (isExpired(row, clock.ms)) {
          s.db.prepare('UPDATE handoffs SET status = ? WHERE id = ? AND status = ?').run('expired', key, 'active')
          audit.action = HANDOFF_AUDIT_ACTIONS.expire
          audit.reason = key + ' expired'
          return { kind: 'expired' }
        }
        const content = contentOfRow(row)
        if (handoffPayloadSha256(content) !== row.payload_sha256) {
          throw invalid('handoff ' + key + ' content does not match its payloadSha256; refusing to claim')
        }
        const base = receiptBaseOf({
          handoffId: key,
          claimId,
          claimedAt: clock.iso,
          claimant,
          requestId,
          payloadSha256: row.payload_sha256,
        })
        const receiptSha256 = handoffReceiptSha256(base)
        const claimRow = {
          handoff_id: key,
          claim_id: claimId,
          claimed_at: clock.iso,
          claimant,
          request_id: requestId,
          receipt_sha256: receiptSha256,
        }
        try {
          s.db.prepare('INSERT INTO handoff_claims(handoff_id, claim_id, claimed_at, claimant, request_id, receipt_sha256) VALUES(?,?,?,?,?,?)')
            .run(key, claimId, clock.iso, claimant, requestId, receiptSha256)
        } catch (error) {
          if (/constraint|unique/i.test(String(error?.message ?? error))) {
            throw handoffError(HANDOFF_ERROR_CODES.CLAIMED, 'handoff ' + key + ' has already been claimed')
          }
          throw error
        }
        const updated = s.db.prepare('UPDATE handoffs SET status = ? WHERE id = ? AND status = ?').run('claimed', key, 'active')
        if (Number(updated?.changes) !== 1) throw handoffError(HANDOFF_ERROR_CODES.INVALID, 'handoff ' + key + ' could not transition to claimed')
        audit.reason = key + ' ' + claimId
        return { kind: 'claimed', response: buildClaimResponse({ handoffRow: row, claimRow, deduped: false }) }
      }
      if (status === 'expired') {
        throw handoffError(HANDOFF_ERROR_CODES.EXPIRED, 'handoff ' + key + ' has expired', 'create a new handoff instead of claiming an expired one')
      }
      if (status === 'cancelled') {
        throw handoffError(HANDOFF_ERROR_CODES.CANCELLED, 'handoff ' + key + ' was cancelled', 'create a new handoff instead of claiming a cancelled one')
      }
      if (status === 'claimed') {
        throw handoffError(HANDOFF_ERROR_CODES.CLAIMED, 'handoff ' + key + ' has already been claimed', 'a handoff claim is a one-time read receipt')
      }
      throw handoffError(HANDOFF_ERROR_CODES.INVALID, 'handoff ' + key + ' has an unknown status: ' + status)
    }, audit)
  } catch (error) {
    if (error instanceof DedupedClaimSignal) return error.result
    throw error
  }
  if (outcome.result.kind === 'expired') {
    throw handoffError(HANDOFF_ERROR_CODES.EXPIRED, 'handoff ' + key + ' has expired', 'create a new handoff instead of claiming an expired one')
  }
  return outcome.result.response
}

/** Cancel one active handoff (tombstone row, never delete). Returns the updated handoff. */
export function cancelHandoff(store, id, options = {}) {
  assertHandoffTables(store)
  requireWritable(store, 'handoff cancel')
  const opts = options && typeof options === 'object' ? options : {}
  const clock = normalizeClock(opts.now)
  const clearance = normalizeClearance(opts.clearance)
  const key = normalizeHandoffId(id)
  const audit = { actor: opts.actor ?? 'local', action: HANDOFF_AUDIT_ACTIONS.cancel, allowed: true, reason: key }
  const made = store.mutate((s) => {
    const row = getHandoffRow(s, key)
    if (!row || rowSecrecy(row) > clearance) {
      throw handoffError(HANDOFF_ERROR_CODES.NOT_FOUND, 'unknown handoff: ' + key, 'advisers handoff ls')
    }
    const status = effectiveStatus(row, clock.ms)
    if (status !== 'active') {
      throw handoffError(HANDOFF_ERROR_CODES.INVALID, 'cannot cancel handoff ' + key + ': status is ' + status + ' (only active handoffs can be cancelled)', 'advisers handoff show ' + key)
    }
    const updated = s.db.prepare('UPDATE handoffs SET status = ? WHERE id = ? AND status = ?').run('cancelled', key, 'active')
    if (Number(updated?.changes) !== 1) throw handoffError(HANDOFF_ERROR_CODES.INVALID, 'handoff ' + key + ' could not transition to cancelled')
    audit.reason = key
    return s.db.prepare('SELECT * FROM handoffs WHERE id = ?').get(key)
  }, audit)
  return {
    ok: true,
    command: 'handoff cancel',
    handoff: handoffView(made.result, clock.ms),
    confersExecutionAuthority: false,
    note: HANDOFF_NOT_AUTHORITY_NOTE,
  }
}

export default Object.freeze({
  HANDOFF_STATUSES,
  HANDOFF_TERMINAL_STATUSES,
  HANDOFF_CONTENT_FIELDS,
  HANDOFF_ARRAY_FIELDS,
  HANDOFF_LIMITS,
  HANDOFF_DEFAULT_TTL_MS,
  HANDOFF_MIN_TTL_MS,
  HANDOFF_MAX_TTL_MS,
  HANDOFF_LIST_LIMIT_DEFAULT,
  HANDOFF_LIST_LIMIT_MAX,
  HANDOFF_DEFAULT_CLEARANCE,
  HANDOFF_AUDIT_ACTIONS,
  HANDOFF_ERROR_CODES,
  HANDOFF_NOT_AUTHORITY_NOTE,
  assertHandoffTables,
  resolveHandoffExpiresAt,
  handoffPayloadSha256,
  handoffReceiptSha256,
  createHandoff,
  listHandoffs,
  showHandoff,
  claimHandoff,
  cancelHandoff,
})