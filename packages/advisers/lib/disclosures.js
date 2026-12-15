/**
 * Local disclosure issuance view (lib-only; no CLI/MCP wiring yet).
 *
 * `context-pack create` appends one `context_pack.create` audit row per written
 * pack (lib/context-pack.js). The audit table has no recipient column: the row
 * carries the disclosure receipt in its single-line reason, ids/hashes only:
 *
 *   subject=<kind>:<id> purpose=<purpose> items=<n>
 *   manifestDigest=<64hex> recipientHash=<64hex>
 *
 * listDisclosures() is a strictly read-only projection over those audit rows.
 * It opens no home, writes nothing and adds no MCP tool. Rows whose reason does
 * not match the fixed format (hand edits, a future format, truncation) are
 * skipped and counted in `skipped`, with one bounded warning that contains
 * audit seq numbers only - never the raw reason, recipient name or email.
 *
 * Ordering and paging:
 *   - newest first by audit seq DESC (seq is monotonic, so equal `at` values
 *     stay deterministic);
 *   - `total` counts parseable rows matching the subject filter; skipped rows
 *     are not part of `total` and do not make `truncated` true;
 *   - default page 50, hard page cap 500;
 *   - `all: true` ignores the page limit and returns matched rows up to
 *     DISCLOSURE_LIST_ALL_MAX (5000), still setting `truncated` when the audit
 *     has more; this keeps a huge audit from being serialized unbounded;
 *   - `subject` (`client:<id>`, `matter:<id>` or `{kind, id}`) is applied in
 *     SQL before parsing/counting/skipping and is an anchored prefix match on
 *     `subject=<kind>:<id> `, so client:cl_a never includes client:cl_ab.
 *
 * Only allowed=1 rows are considered: an allowed=0 `context_pack.create` row
 * is a refused attempt, not an issued disclosure. Complexity is O(audit rows
 * for the action) because the audit table is append-only and has no action
 * index; memory stays O(page size) while iterating.
 */
import { entityError } from './sqlite.js'
import { CONTEXT_PACK_AUDIT_ACTION } from './context-pack.js'
import { CONTEXT_PACK_SUBJECT_KINDS } from './context-candidates.js'

/** CLI-style command label returned in every result. */
export const DISCLOSURE_LIST_COMMAND = 'disclosures ls'
/** Audit action written by `context-pack create` (single source of truth). */
export const DISCLOSURE_AUDIT_ACTION = CONTEXT_PACK_AUDIT_ACTION
/** Default page size for `disclosures ls`. */
export const DISCLOSURE_LIST_LIMIT_DEFAULT = 50
/** Hard cap for one `disclosures ls` page. */
export const DISCLOSURE_LIST_LIMIT_MAX = 500
/** Hard cap when `all: true` opts out of the page size. */
export const DISCLOSURE_LIST_ALL_MAX = 5000
/** Result ordering: newest audit seq first. */
export const DISCLOSURE_LIST_ORDER = 'newest-first'

const MAX_SUBJECT_ID_CHARS = 200
const MAX_WARNING_SEQS = 20
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/
const REASON_RE = /^subject=([^:\s]+):(.+?) purpose=(\S+) items=(0|[1-9]\d*) manifestDigest=([0-9a-f]{64}) recipientHash=([0-9a-f]{64})$/

function usageError(message, hint) {
  return entityError('E_USAGE', message, hint)
}

/**
 * Parse one `context_pack.create` audit reason. Pure and strict: returns null
 * for any deviation (missing/extra fields, wrong hash shape, unknown subject
 * kind, control characters, invalid item count). The result never contains the
 * raw reason or any recipient material beyond the one-way recipientHash.
 *
 * @param {unknown} reason audit.reason value
 * @returns {{subjectKind:string, subjectId:string, purpose:string, items:number,
 *   manifestDigest:string, recipientHash:string}|null}
 */
export function parseDisclosureReason(reason) {
  if (typeof reason !== 'string' || reason.length === 0) return null
  if (CONTROL_CHARS_RE.test(reason)) return null
  const match = REASON_RE.exec(reason)
  if (!match) return null
  const subjectKind = match[1]
  const subjectId = match[2]
  const purpose = match[3]
  const items = Number(match[4])
  const manifestDigest = match[5]
  const recipientHash = match[6]
  if (!CONTEXT_PACK_SUBJECT_KINDS.includes(subjectKind)) return null
  if (!subjectId || subjectId !== subjectId.trim()) return null
  if (Array.from(subjectId).length > MAX_SUBJECT_ID_CHARS) return null
  if (!purpose) return null
  if (!Number.isSafeInteger(items) || items < 0) return null
  return { subjectKind, subjectId, purpose, items, manifestDigest, recipientHash }
}

function normalizeSubjectFilter(input) {
  if (input === undefined || input === null) return null
  if (typeof input === 'string' && input.trim() === '') return null
  let kind = ''
  let id = ''
  if (typeof input === 'string') {
    const text = input.trim()
    const index = text.indexOf(':')
    if (index <= 0) {
      throw usageError('subject must be client:<id> or matter:<id>', 'examples: --subject client:cl_wang, --subject matter:m_web')
    }
    kind = text.slice(0, index).trim().toLowerCase()
    id = text.slice(index + 1).trim()
  } else if (input && typeof input === 'object' && !Array.isArray(input)) {
    kind = typeof input.kind === 'string' ? input.kind.trim().toLowerCase() : ''
    id = typeof input.id === 'string' ? input.id.trim() : ''
  } else {
    throw usageError('subject must be client:<id> or matter:<id>')
  }
  if (!CONTEXT_PACK_SUBJECT_KINDS.includes(kind)) {
    throw usageError('unsupported disclosure subject kind: ' + (kind || '(empty)'), 'use client:<id> or matter:<id>')
  }
  if (!id) throw usageError('subject id is required', 'examples: --subject client:cl_wang')
  if (Array.from(id).length > MAX_SUBJECT_ID_CHARS) throw usageError('subject id is too long')
  if (CONTROL_CHARS_RE.test(id)) throw usageError('subject id contains control characters')
  return { kind, id, prefix: 'subject=' + kind + ':' + id + ' ' }
}

function normalizeLimit(value, all) {
  if (all) return DISCLOSURE_LIST_ALL_MAX
  if (value === undefined || value === null) return DISCLOSURE_LIST_LIMIT_DEFAULT
  const number = Number(value)
  if (!Number.isInteger(number) || number < 1) return DISCLOSURE_LIST_LIMIT_DEFAULT
  return Math.min(number, DISCLOSURE_LIST_LIMIT_MAX)
}

/**
 * Read-only view of issued context-pack disclosures.
 *
 * @param {object} store opened SqliteStore (writable or read-only)
 * @param {{limit?: number, subject?: string|{kind:string, id:string}, all?: boolean}} [options]
 * @returns {{ok: true, command: 'disclosures ls',
 *   items: Array<{at:string, subjectKind:string, subjectId:string,
 *     purpose:string, items:number, manifestDigest:string,
 *     recipientHash:string, actor:string}>,
 *   total: number, truncated: boolean, limit: number, order: string,
 *   skipped: number, warnings: string[]}}
 */
export function listDisclosures(store, options = {}) {
  if (!store || !store.db || typeof store.db.prepare !== 'function' || typeof store.read !== 'function') {
    throw new TypeError('disclosures requires an opened SqliteStore (the audit table is SQLite-only)')
  }
  const opts = options && typeof options === 'object' ? options : {}
  const all = opts.all === true
  const limit = normalizeLimit(opts.limit, all)
  const subject = normalizeSubjectFilter(opts.subject)
  const action = DISCLOSURE_AUDIT_ACTION
  return store.read(() => {
    const sql = subject
      ? 'SELECT seq, at, actor, reason FROM audit WHERE action = ? AND allowed = 1 AND instr(reason, ?) = 1 ORDER BY seq DESC'
      : 'SELECT seq, at, actor, reason FROM audit WHERE action = ? AND allowed = 1 ORDER BY seq DESC'
    let statement
    try {
      statement = store.db.prepare(sql)
    } catch (error) {
      throw usageError('cannot read the ledger audit table: ' + String(error?.message ?? error).slice(0, 200))
    }
    const iterator = subject ? statement.iterate(action, subject.prefix) : statement.iterate(action)
    const items = []
    let total = 0
    let skipped = 0
    const skippedSeqs = []
    for (const row of iterator) {
      const parsed = parseDisclosureReason(row.reason)
      if (!parsed) {
        skipped += 1
        if (skippedSeqs.length < MAX_WARNING_SEQS) skippedSeqs.push(Number(row.seq))
        continue
      }
      total += 1
      if (items.length >= limit) continue
      items.push({
        at: typeof row.at === 'string' ? row.at : '',
        subjectKind: parsed.subjectKind,
        subjectId: parsed.subjectId,
        purpose: parsed.purpose,
        items: parsed.items,
        manifestDigest: parsed.manifestDigest,
        recipientHash: parsed.recipientHash,
        actor: typeof row.actor === 'string' ? row.actor : '',
      })
    }
    const warnings = []
    if (skipped > 0) {
      const seqText = skippedSeqs.map((seq) => 'seq ' + seq).join(', ')
      const more = skipped > skippedSeqs.length ? ', ...' : ''
      warnings.push('skipped ' + skipped + ' ' + action + ' audit row(s) with an unparseable reason (' + seqText + more + ')')
    }
    return {
      ok: true,
      command: DISCLOSURE_LIST_COMMAND,
      items,
      total,
      truncated: total > items.length,
      limit,
      order: DISCLOSURE_LIST_ORDER,
      skipped,
      warnings,
    }
  })
}

export default Object.freeze({
  DISCLOSURE_LIST_COMMAND,
  DISCLOSURE_AUDIT_ACTION,
  DISCLOSURE_LIST_LIMIT_DEFAULT,
  DISCLOSURE_LIST_LIMIT_MAX,
  DISCLOSURE_LIST_ALL_MAX,
  DISCLOSURE_LIST_ORDER,
  parseDisclosureReason,
  listDisclosures,
})
