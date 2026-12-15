/**
 * Delivery acceptance records for the SQLite ledger (schema v23 reserved columns).
 *
 * Library layer only: no CLI wiring, no HOME handling, no migration/DDL, no
 * network, no console output. The caller owns the opened SqliteStore and the
 * command surface.
 *
 * What this records: an operator-entered statement that a delivery was
 * accepted, with who/where/when and a reference to the supporting evidence.
 * It is NOT an electronic signature, certificate, notarization, trusted
 * timestamp, proof of receipt or proof that the evidence is authentic. The
 * acceptedAt value is the local clock / caller-supplied `now`; nothing here
 * verifies provenance. Acceptance does not grant any execution permission.
 *
 * Persistence contract:
 * - writes only the four v23 reserved deliveries columns
 *   (accepted_at, accepted_by, accept_method, accept_evidence_ref); no schema
 *   change, no new table, no file writes;
 * - all four columns are written together in one store.mutate() transaction
 *   together with exactly one audit row; any failure rolls both back;
 * - existing acceptance records are never overwritten: a second call for the
 *   same delivery (even with identical values) fails closed with
 *   E_DELIVERY_ALREADY_ACCEPTED and writes no audit row;
 * - audit rows are ids/method only (actor='local',
 *   action='delivery.accept', reason='<deliveryId> method=<method>'); the
 *   acceptedBy value, evidenceRef text and delivery title/files never enter
 *   the audit reason.
 *
 * Input contract:
 * - deliveryId must exist (unknown -> E_DELIVERY_NOT_FOUND);
 * - method is one of DELIVERY_ACCEPT_METHODS (E_DELIVERY_INVALID otherwise);
 * - acceptedBy/evidenceRef are required single-line strings with caps from
 *   DELIVERY_ACCEPT_LIMITS; control characters are rejected and evidenceRef
 *   must not be an absolute local file path;
 * - now is optional (Date or parseable ISO instant), stored as UTC ISO.
 */
import { entityError } from './sqlite.js'

/** Audit action of one committed delivery acceptance. */
export const DELIVERY_ACCEPT_ACTION = 'delivery.accept'
/** Command label carried by acceptDelivery() results (per the 0.6 task). */
export const DELIVERY_ACCEPT_COMMAND = 'deliveries accept'
/**
 * How acceptance evidence was supplied (operator self-reported, never
 * inferred or verified):
 * - email: an email reply/confirmation; evidenceRef is normally the RFC
 *   Message-ID (id, not body);
 * - scan: a scanned/signed acceptance document; evidenceRef is normally its
 *   SHA-256 hash, not the file path;
 * - quote: a quoted acceptance statement from a message/document;
 * - manual: any other operator-recorded acceptance (e.g. phone/in person).
 */
export const DELIVERY_ACCEPT_METHODS = Object.freeze(['email', 'scan', 'quote', 'manual'])
/** Input caps (Unicode code points for text fields). */
export const DELIVERY_ACCEPT_LIMITS = Object.freeze({
  deliveryId: 200,
  acceptedBy: 200,
  evidenceRef: 500,
  listLimit: 50,
  maxListLimit: 500,
})
/** Wording callers may reuse when describing the record. */
export const DELIVERY_ACCEPT_DISCLAIMER = 'Operator-recorded acceptance only: not an electronic signature, certificate, notarization, trusted timestamp, or proof that the recipient received or agreed.'

const ACCEPTANCE_COLUMNS = ['accepted_at', 'accepted_by', 'accept_method', 'accept_evidence_ref']
const ABSOLUTE_PATH_RE = /^(?:[A-Za-z]:[\\/]|\/|\\\\)/
const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/

function invalid(message, hint) {
  return entityError('E_DELIVERY_INVALID', message, hint)
}

function assertStore(store, { write = false } = {}) {
  if (!store || typeof store !== 'object' || typeof store.db?.prepare !== 'function') {
    throw new TypeError('delivery acceptance requires an opened SqliteStore')
  }
  if (write && typeof store.mutate !== 'function') {
    throw new TypeError('delivery acceptance requires a writable SqliteStore (missing mutate)')
  }
}

/** Fail closed when the v23 acceptance columns are missing (read-only old DB). */
function assertAcceptanceColumns(store) {
  let columns
  try {
    columns = store.db.prepare('PRAGMA table_info(deliveries)').all().map((row) => row.name)
  } catch (error) {
    throw entityError('E_SCHEMA_STALE', 'cannot inspect the deliveries table: ' + String(error?.message ?? error).slice(0, 160), 'upgrade the ledger with advisers doctor')
  }
  if (!columns.length) {
    throw entityError('E_SCHEMA_STALE', 'the deliveries table is missing', 'upgrade the ledger with advisers doctor')
  }
  const missing = ACCEPTANCE_COLUMNS.filter((column) => !columns.includes(column))
  if (missing.length) {
    throw entityError('E_SCHEMA_STALE', 'delivery acceptance needs schema v23 (missing deliveries.' + missing.join(', ') + ')', 'upgrade the ledger with advisers doctor')
  }
}

function hasAcceptance(row) {
  return ACCEPTANCE_COLUMNS.some((column) => row[column] !== null && row[column] !== undefined)
}

function normalizeDeliveryId(value) {
  if (typeof value !== 'string') throw invalid('deliveryId must be a string')
  const text = value.trim()
  if (!text) throw invalid('deliveryId is required')
  if (CONTROL_RE.test(text)) throw invalid('deliveryId must be a single line without control characters')
  const chars = Array.from(text).length
  if (chars > DELIVERY_ACCEPT_LIMITS.deliveryId) {
    throw invalid('deliveryId is too long (' + chars + ' > ' + DELIVERY_ACCEPT_LIMITS.deliveryId + ' characters)')
  }
  return text
}

function normalizeSingleLine(field, value, max, { forbidAbsolutePath = false } = {}) {
  if (typeof value !== 'string') throw invalid(field + ' must be a string')
  const text = value.trim()
  if (!text) throw invalid(field + ' is required and must not be empty')
  if (CONTROL_RE.test(text)) throw invalid(field + ' must be a single line without control characters')
  const chars = Array.from(text).length
  if (chars > max) throw invalid(field + ' is too long (' + chars + ' > ' + max + ' characters)')
  if (forbidAbsolutePath && ABSOLUTE_PATH_RE.test(text)) throw invalid(field + ' must not be an absolute file path')
  return text
}

function normalizeMethod(value) {
  if (typeof value !== 'string') {
    throw invalid('method must be one of ' + DELIVERY_ACCEPT_METHODS.join(', '))
  }
  const text = value.trim()
  if (!DELIVERY_ACCEPT_METHODS.includes(text)) {
    throw invalid('method must be one of ' + DELIVERY_ACCEPT_METHODS.join(', ') + ' (got ' + (text || '<empty>') + ')')
  }
  return text
}

function normalizeNow(value) {
  if (value === undefined || value === null) return new Date().toISOString()
  const date = value instanceof Date ? value : new Date(String(value))
  if (!Number.isFinite(date.getTime())) throw invalid('now must be a valid Date or ISO instant')
  return date.toISOString()
}

function parseFiles(value) {
  if (value == null) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** Same shape as SqliteStore's delivery row mapper, plus the v23 acceptance columns. */
function mapDeliveryRow(row) {
  return {
    id: row.id,
    matterId: row.matter_id,
    conversationId: row.conversation_id,
    files: parseFiles(row.files),
    tool: row.tool ?? undefined,
    title: row.title ?? undefined,
    validation: row.validation ?? undefined,
    createdAt: row.created_at,
    ...(row.client_id == null ? {} : { clientId: row.client_id }),
    ...(row.project_id == null ? {} : { projectId: row.project_id }),
    ...(row.template_name == null ? {} : { templateName: row.template_name }),
    ...(row.template_version == null ? {} : { templateVersion: row.template_version }),
    ...(row.quote_no == null ? {} : { quoteNo: row.quote_no }),
    ...(row.data_sha256 == null ? {} : { dataSha256: row.data_sha256 }),
    ...(row.accepted_at == null ? {} : { acceptedAt: row.accepted_at }),
    ...(row.accepted_by == null ? {} : { acceptedBy: row.accepted_by }),
    ...(row.accept_method == null ? {} : { acceptMethod: row.accept_method }),
    ...(row.accept_evidence_ref == null ? {} : { acceptEvidenceRef: row.accept_evidence_ref }),
  }
}

function acceptanceRecord(row) {
  return {
    deliveryId: row.id,
    acceptedAt: row.accepted_at ?? null,
    acceptedBy: row.accepted_by ?? null,
    method: row.accept_method ?? null,
    evidenceRef: row.accept_evidence_ref ?? null,
  }
}

/**
 * Record one delivery's acceptance in the four reserved v23 columns.
 *
 * @param {object} store opened writable SqliteStore
 * @param {{deliveryId: string, acceptedBy: string, method: string,
 *          evidenceRef: string, now?: string|Date}} input
 * @returns {{ok: true, command: string, delivery: object, acceptance: object}}
 */
export function acceptDelivery(store, input = {}) {
  assertStore(store, { write: true })
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw invalid('delivery acceptance input must be an object')
  }
  const deliveryId = normalizeDeliveryId(input.deliveryId)
  const acceptedBy = normalizeSingleLine('acceptedBy', input.acceptedBy, DELIVERY_ACCEPT_LIMITS.acceptedBy)
  const method = normalizeMethod(input.method)
  const evidenceRef = normalizeSingleLine('evidenceRef', input.evidenceRef, DELIVERY_ACCEPT_LIMITS.evidenceRef, { forbidAbsolutePath: true })
  const acceptedAt = normalizeNow(input.now)
  assertAcceptanceColumns(store)
  const audit = {
    actor: 'local',
    action: DELIVERY_ACCEPT_ACTION,
    allowed: true,
    // ids/enum only: never acceptedBy, evidenceRef text, title or files
    reason: deliveryId + ' method=' + method,
  }
  const outcome = store.mutate((s) => {
    const current = s.db.prepare('SELECT * FROM deliveries WHERE id = ?').get(deliveryId)
    if (!current) {
      throw entityError('E_DELIVERY_NOT_FOUND', 'unknown delivery: ' + deliveryId, 'advisers deliveries')
    }
    if (hasAcceptance(current)) {
      throw entityError('E_DELIVERY_ALREADY_ACCEPTED', 'delivery ' + deliveryId + ' already has an acceptance record; acceptance records are never overwritten', 'record the correction as a new delivery row')
    }
    const info = s.db.prepare(
      'UPDATE deliveries SET accepted_at = ?, accepted_by = ?, accept_method = ?, accept_evidence_ref = ?' +
      ' WHERE id = ? AND accepted_at IS NULL AND accepted_by IS NULL AND accept_method IS NULL AND accept_evidence_ref IS NULL',
    ).run(acceptedAt, acceptedBy, method, evidenceRef, deliveryId)
    if (Number(info.changes) !== 1) {
      throw entityError('E_DELIVERY_ALREADY_ACCEPTED', 'delivery ' + deliveryId + ' was already accepted; acceptance records are never overwritten', 'record the correction as a new delivery row')
    }
    const updated = s.db.prepare('SELECT * FROM deliveries WHERE id = ?').get(deliveryId)
    if (!updated) throw new Error('delivery ' + deliveryId + ' disappeared during acceptance')
    return updated
  }, audit)
  const row = outcome.result
  const acceptance = acceptanceRecord(row)
  if (!acceptance.acceptedAt || !acceptance.acceptedBy || !acceptance.method || !acceptance.evidenceRef) {
    throw new Error('delivery ' + deliveryId + ' acceptance was not persisted')
  }
  return {
    ok: true,
    command: DELIVERY_ACCEPT_COMMAND,
    delivery: mapDeliveryRow(row),
    acceptance,
  }
}

/** Alias matching the file name / repo write-module naming. */
export const deliveryAccept = acceptDelivery

/**
 * Read one delivery and its acceptance state (no writes).
 * Unknown delivery throws E_DELIVERY_NOT_FOUND; an existing unaccepted delivery
 * returns ok with accepted:false and acceptance:null.
 *
 * @param {object} store opened SqliteStore (read-only is fine)
 * @param {string} deliveryId
 * @returns {{ok: true, command: string, deliveryId: string, accepted: boolean,
 *            acceptance: object|null, delivery: object}}
 */
export function getDeliveryAcceptance(store, deliveryId) {
  assertStore(store)
  const id = normalizeDeliveryId(deliveryId)
  assertAcceptanceColumns(store)
  const row = store.db.prepare('SELECT * FROM deliveries WHERE id = ?').get(id)
  if (!row) {
    throw entityError('E_DELIVERY_NOT_FOUND', 'unknown delivery: ' + id, 'advisers deliveries')
  }
  const accepted = hasAcceptance(row)
  return {
    ok: true,
    command: 'delivery accept show',
    deliveryId: id,
    accepted,
    acceptance: accepted ? acceptanceRecord(row) : null,
    delivery: mapDeliveryRow(row),
  }
}

/**
 * List delivery acceptance records, newest acceptance first.
 *
 * @param {object} store opened SqliteStore (read-only is fine)
 * @param {{acceptedOnly?: boolean, deliveryId?: string, matterId?: string,
 *          clientId?: string, projectId?: string, limit?: number,
 *          offset?: number}} [options]
 * @returns {{ok: true, command: string, acceptances: object[], count: number,
 *            total: number, limit: number, offset: number, acceptedOnly: boolean}}
 */
export function listDeliveryAcceptances(store, options = {}) {
  assertStore(store)
  assertAcceptanceColumns(store)
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw invalid('delivery acceptance list options must be an object')
  }
  const rawLimit = options.limit === undefined || options.limit === null ? DELIVERY_ACCEPT_LIMITS.listLimit : Number(options.limit)
  if (!Number.isFinite(rawLimit)) throw invalid('limit must be a number')
  const limit = Math.max(1, Math.min(DELIVERY_ACCEPT_LIMITS.maxListLimit, Math.floor(rawLimit)))
  const rawOffset = options.offset === undefined || options.offset === null ? 0 : Number(options.offset)
  if (!Number.isFinite(rawOffset)) throw invalid('offset must be a number')
  const offset = Math.max(0, Math.floor(rawOffset))
  const acceptedOnly = options.acceptedOnly === undefined ? true : options.acceptedOnly
  if (typeof acceptedOnly !== 'boolean') throw invalid('acceptedOnly must be a boolean')
  const where = []
  const params = []
  if (acceptedOnly) {
    where.push('(accepted_at IS NOT NULL OR accepted_by IS NOT NULL OR accept_method IS NOT NULL OR accept_evidence_ref IS NOT NULL)')
  }
  for (const [name, column] of [['deliveryId', 'id'], ['matterId', 'matter_id'], ['clientId', 'client_id'], ['projectId', 'project_id']]) {
    const value = options[name]
    if (value === undefined || value === null || value === '') continue
    if (typeof value !== 'string' || !value.trim()) throw invalid(name + ' must be a non-empty string')
    if (CONTROL_RE.test(value.trim())) throw invalid(name + ' must be a single line without control characters')
    where.push(column + ' = ?')
    params.push(value.trim())
  }
  const whereSql = where.length ? ' WHERE ' + where.join(' AND ') : ''
  const total = Number(store.db.prepare('SELECT COUNT(*) AS n FROM deliveries' + whereSql).get(...params).n)
  const rows = store.db.prepare(
    'SELECT * FROM deliveries' + whereSql + ' ORDER BY accepted_at DESC, created_at DESC, rowid DESC LIMIT ? OFFSET ?',
  ).all(...params, limit, offset)
  return {
    ok: true,
    command: 'delivery accept ls',
    acceptances: rows.map((row) => ({
      ...acceptanceRecord(row),
      accepted: hasAcceptance(row),
      delivery: mapDeliveryRow(row),
    })),
    count: rows.length,
    total,
    limit,
    offset,
    acceptedOnly,
  }
}

export default Object.freeze({
  DELIVERY_ACCEPT_ACTION,
  DELIVERY_ACCEPT_COMMAND,
  DELIVERY_ACCEPT_METHODS,
  DELIVERY_ACCEPT_LIMITS,
  DELIVERY_ACCEPT_DISCLAIMER,
  acceptDelivery,
  deliveryAccept,
  getDeliveryAcceptance,
  listDeliveryAcceptances,
})
