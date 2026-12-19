/**
 * CSV migration import library (clients, projects, commitments, receivables).
 *
 * Library only: the CLI wiring belongs to bin/advisers.js. This module reads
 * CSV files from a caller-supplied directory, plans every row first, then
 * applies all valid rows in ONE audited store.mutate() transaction. Dry-run
 * returns the same validation/plan result without writing (no transaction, no
 * audit row, no implicit matter/client ids persisted). Any validation error
 * rejects the whole batch before writing; any store error inside the write
 * transaction rolls the whole batch back. No network, no new dependencies.
 *
 * Files (fixed names, override with options.files): clients.csv, projects.csv,
 * commitments.csv, receivables.csv. A missing file is skipped. At least one
 * configured file must exist. UTF-8 only (fatal decode), optional BOM, RFC 4180
 * quoting, CRLF/LF/CR row endings. Header mapping is optional per file kind:
 *   { headers: { clients: { '客户名称': 'name' } } }  // external header -> field
 * Unknown or duplicate headers, wrong column counts and malformed quoting are
 * file/row errors. Limits: 10 MiB per file, 20000 data rows per file.
 *
 * Constraints mirrored from the existing models: client/project display names
 * normalize like lib/sqlite.js; commitments always belong to a matter (the
 * importer reuses/creates one, with no cross-client attachment); amounts are
 * decimal strings parsed to integer minor units; due dates use the receivable
 * date rules; existing money rows are never silently re-amounted. All rows are
 * validated before anything is written. Conflict strategy (options.conflict):
 *   'skip'   (default) existing row -> counted skipped, nothing changed
 *   'error'            existing row -> row error E_CSV_CONFLICT
 *   'update'           existing row -> field update (empty cells leave the
 *                      existing value unchanged; never clears a field)
 * Natural keys: client = normalized name/alias; project = client + name;
 * commitment = matter + action + due_at + debtor + creditor; receivable =
 * client + label + currency + amount + due_at. Duplicate rows inside one file
 * are always errors. Payments are not imported (limitation).
 *
 * Audit: exactly one 'import.csv' row per successful real import, written in
 * the same transaction; reason contains counts only (no names, amounts, notes
 * or paths). Dry-run and failed imports write no audit row.
 */

import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { normalizeClientName } from './sqlite.js'
import {
  RECEIVABLE_KINDS,
  RECEIVABLE_MATTER_TITLE,
  parseAmountToMinor,
  parseCurrency,
  receivableDueInstant,
} from './receivables.js'
import { normalizeReminderOffsets } from './remind.js'

// Same fallback ladder as lib/receivables.js and bin/advisers.js.
let core
if (process.env.ADVISERS_CORE_LOCAL === '1') {
  core = await import('../../core/dist/index.js')
} else {
  try {
    core = await import('advisers-core')
  } catch {
    core = await import('../../core/dist/index.js')
  }
}
const { createCommitment } = core

/* --------------------------------- constants ------------------------------ */

/** Default input filenames inside the import directory. */
export const CSV_IMPORT_FILES = Object.freeze({
  clients: 'clients.csv',
  projects: 'projects.csv',
  commitments: 'commitments.csv',
  receivables: 'receivables.csv',
})

/** Canonical columns per file (also the target vocabulary for header maps). */
export const CSV_IMPORT_COLUMNS = Object.freeze({
  clients: Object.freeze(['name', 'aliases', 'tags', 'secrecy', 'notes']),
  projects: Object.freeze(['client', 'name', 'started_at', 'due_at', 'notes']),
  commitments: Object.freeze(['client', 'project', 'matter', 'action', 'due_at', 'debtor', 'creditor', 'timezone', 'capability', 'reminder_offsets']),
  receivables: Object.freeze(['client', 'project', 'matter', 'label', 'amount', 'currency', 'due_at', 'kind', 'memo', 'reminder_offsets']),
})

/** Required canonical columns per file. */
export const CSV_IMPORT_REQUIRED = Object.freeze({
  clients: Object.freeze(['name']),
  projects: Object.freeze(['client', 'name']),
  commitments: Object.freeze(['client', 'action']),
  receivables: Object.freeze(['client', 'label', 'amount']),
})

/** Allowed options.conflict values. */
export const CSV_CONFLICT_POLICIES = Object.freeze(['skip', 'error', 'update'])

/** Matter title used when a commitment row names no matter and no project default exists. */
export const CSV_IMPORT_MATTER_TITLE = '迁移导入'

/** Hard input limits (bytes per file / data rows per file). */
export const CSV_IMPORT_MAX_FILE_BYTES = 10 * 1024 * 1024
export const CSV_IMPORT_MAX_ROWS = 20000

const KINDS = Object.freeze(['clients', 'projects', 'commitments', 'receivables'])
const COLUMN_SPECS = Object.freeze({
  clients: { columns: CSV_IMPORT_COLUMNS.clients, required: CSV_IMPORT_REQUIRED.clients },
  projects: { columns: CSV_IMPORT_COLUMNS.projects, required: CSV_IMPORT_REQUIRED.projects },
  commitments: { columns: CSV_IMPORT_COLUMNS.commitments, required: CSV_IMPORT_REQUIRED.commitments },
  receivables: { columns: CSV_IMPORT_COLUMNS.receivables, required: CSV_IMPORT_REQUIRED.receivables },
})

const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/g
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/
const DATE_TEXT = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/
const CAPABILITIES = new Set(['calendar', 'todo', 'none'])
const CAPABILITY_DEFAULT = 'todo'
const DAY_MS = 86_400_000

/* -------------------------------- utilities ------------------------------- */

function newId(prefix) {
  return prefix + '_' + randomUUID().replace(/-/g, '').slice(0, 16)
}

function sha256HexText(text) {
  return createHash('sha256').update(String(text), 'utf8').digest('hex')
}

let cachedVersion
function advisersVersion() {
  if (cachedVersion !== undefined) return cachedVersion
  try {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    cachedVersion = typeof pkg.version === 'string' && pkg.version ? pkg.version : null
  } catch {
    cachedVersion = null
  }
  return cachedVersion
}

function manualEvidence(quote, now) {
  const text = String(quote ?? '')
  const version = advisersVersion()
  return {
    kind: 'manual', type: 'manual', source: 'operator', quote: text,
    quoteSha256: sha256HexText(text), capturedAt: now, capturedBy: 'local',
    command: 'import csv', ...(version ? { cliVersion: version } : {}),
  }
}

function emptyCounts() {
  const kind = () => ({ rows: 0, inserted: 0, updated: 0, skipped: 0, failed: 0 })
  return {
    clients: kind(), projects: kind(), commitments: kind(), receivables: kind(),
    matters: { inserted: 0 }, sidecarCommitments: { inserted: 0 },
    totals: { rows: 0, inserted: 0, updated: 0, skipped: 0, failed: 0 },
  }
}

function finalizeTotals(counts) {
  const totals = { rows: 0, inserted: 0, updated: 0, skipped: 0, failed: 0 }
  for (const kind of KINDS) {
    for (const key of Object.keys(totals)) totals[key] += counts[kind][key]
  }
  counts.totals = totals
}

function errorEntry(code, message, extra = {}) {
  return { code, message, ...extra }
}

function rowError(code, message, column = null) {
  const error = new Error(message)
  error.code = code
  error.column = column
  error.csvRow = true
  return error
}

function fieldError(column, message) {
  return rowError('E_CSV_FIELD', column + ': ' + message, column)
}

function messageOf(error) {
  return String(error?.message ?? error).replace(/^E_[A-Z0-9_]+:\s*/, '')
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/* ------------------------------- CSV parsing ------------------------------ */

/**
 * Strict RFC 4180 CSV reader (comma delimiter, double-quote quoting).
 * Returns every non-blank record with its starting physical line number, plus
 * the first syntax error when the text is malformed. No I/O, no validation of
 * column meaning. A UTF-8 BOM at offset 0 is ignored.
 *
 * @param {string} input
 * @returns {{records: {line: number, cells: string[]}[], errors: {line: number, column: number, message: string}[]}}
 */
export function parseCsv(input) {
  const text = (typeof input === 'string' ? input : '').replace(/^\uFEFF/, '')
  const records = []
  const errors = []
  const length = text.length
  let index = 0
  let line = 1
  let recordLine = 1
  let cells = []
  let field = ''
  let inQuotes = false
  let afterQuote = false
  let recordStarted = false
  const finishRecord = () => {
    if (!cells.every((cell) => cell.trim() === '')) records.push({ line: recordLine, cells })
    cells = []
    field = ''
    afterQuote = false
    inQuotes = false
    recordStarted = false
  }
  const fail = (message) => {
    errors.push({ line, column: index + 1, message })
    return { records, errors }
  }
  while (index < length) {
    const ch = text.charCodeAt(index)
    if (inQuotes) {
      if (ch === 34) {
        if (text.charCodeAt(index + 1) === 34) { field += '"'; index += 2; continue }
        inQuotes = false
        afterQuote = true
        index += 1
        continue
      }
      if (ch === 13) {
        if (text.charCodeAt(index + 1) === 10) { field += '\r\n'; index += 2; line += 1; continue }
        field += '\r'
        index += 1
        line += 1
        continue
      }
      if (ch === 10) { field += '\n'; index += 1; line += 1; continue }
      field += text[index]
      index += 1
      continue
    }
    if (afterQuote) {
      if (ch === 44) {
        cells.push(field)
        field = ''
        afterQuote = false
        recordStarted = true
        index += 1
        continue
      }
      if (ch === 13 || ch === 10) {
        cells.push(field)
        finishRecord()
        if (ch === 13 && text.charCodeAt(index + 1) === 10) index += 2
        else index += 1
        line += 1
        recordLine = line
        continue
      }
      return fail('unexpected character after closing quote')
    }
    if (ch === 34) {
      if (field.length > 0) return fail('quote character inside an unquoted field')
      inQuotes = true
      recordStarted = true
      index += 1
      continue
    }
    if (ch === 44) {
      cells.push(field)
      field = ''
      recordStarted = true
      index += 1
      continue
    }
    if (ch === 13 || ch === 10) {
      if (!recordStarted && cells.length === 0 && field.length === 0) {
        if (ch === 13 && text.charCodeAt(index + 1) === 10) index += 2
        else index += 1
        line += 1
        recordLine = line
        continue
      }
      cells.push(field)
      finishRecord()
      if (ch === 13 && text.charCodeAt(index + 1) === 10) index += 2
      else index += 1
      line += 1
      recordLine = line
      continue
    }
    field += text[index]
    recordStarted = true
    index += 1
  }
  if (inQuotes) return fail('unterminated quoted field')
  if (afterQuote || recordStarted || cells.length > 0 || field.length > 0) {
    cells.push(field)
    finishRecord()
  }
  return { records, errors }
}

function normalizeHeaderName(value) {
  return String(value ?? '').normalize('NFKC').replace(ZERO_WIDTH, '').trim().toLowerCase().replace(/[\s-]+/g, '_')
}

function clipHeader(value) {
  const text = String(value ?? '').replace(CONTROL_CHARS, ' ').trim()
  return text.length > 40 ? text.slice(0, 40) : text
}

function buildHeader(kind, record, mapping, file, errors) {
  const spec = COLUMN_SPECS[kind]
  const fields = []
  const seen = new Map()
  const local = []
  for (let index = 0; index < record.cells.length; index += 1) {
    const raw = record.cells[index]
    const norm = normalizeHeaderName(raw)
    if (!norm) {
      local.push(errorEntry('E_CSV_COLUMNS', 'header column ' + (index + 1) + ' is empty', { file, row: record.line }))
      continue
    }
    let field = null
    if (mapping && Object.prototype.hasOwnProperty.call(mapping, norm)) field = mapping[norm]
    else if (spec.columns.includes(norm)) field = norm
    if (!field) {
      local.push(errorEntry('E_CSV_COLUMNS', 'unknown column "' + clipHeader(raw) + '"', { file, row: record.line, column: clipHeader(raw) }))
      continue
    }
    if (seen.has(field)) {
      local.push(errorEntry('E_CSV_COLUMNS', 'duplicate column for "' + field + '"', { file, row: record.line, column: field }))
      continue
    }
    seen.set(field, index)
    fields.push({ field, index })
  }
  for (const required of spec.required) {
    if (!seen.has(required)) {
      local.push(errorEntry('E_CSV_COLUMNS', 'missing required column "' + required + '"', { file, row: record.line, column: required }))
    }
  }
  if (local.length) {
    errors.push(...local)
    return null
  }
  return { fields, cellCount: record.cells.length }
}

/* ----------------------------- field validators ---------------------------- */

function resolveOptions(options, errors) {
  if (!isPlainObject(options)) {
    errors.push(errorEntry('E_CSV_OPTION', 'options must be an object'))
    return null
  }
  const resolved = { conflict: 'skip', now: new Date().toISOString(), headerMaps: {}, files: { ...CSV_IMPORT_FILES } }
  if (options.conflict !== undefined) {
    if (!CSV_CONFLICT_POLICIES.includes(options.conflict)) {
      errors.push(errorEntry('E_CSV_OPTION', 'conflict must be one of ' + CSV_CONFLICT_POLICIES.join(', ')))
      return null
    }
    resolved.conflict = options.conflict
  }
  if (options.now !== undefined && options.now !== null) {
    const date = options.now instanceof Date ? options.now : new Date(String(options.now))
    if (!Number.isFinite(date.getTime())) {
      errors.push(errorEntry('E_CSV_OPTION', 'now must be a valid Date or ISO instant'))
      return null
    }
    resolved.now = date.toISOString()
  }
  if (options.headers !== undefined) {
    if (!isPlainObject(options.headers)) {
      errors.push(errorEntry('E_CSV_OPTION', 'headers must be an object keyed by file kind'))
      return null
    }
    for (const [kind, mapping] of Object.entries(options.headers)) {
      if (!KINDS.includes(kind)) {
        errors.push(errorEntry('E_CSV_OPTION', 'headers key must be one of ' + KINDS.join(', ')))
        return null
      }
      if (!isPlainObject(mapping)) {
        errors.push(errorEntry('E_CSV_OPTION', 'headers.' + kind + ' must be an object'))
        return null
      }
      const allowed = COLUMN_SPECS[kind].columns
      const normalized = {}
      for (const [source, target] of Object.entries(mapping)) {
        if (typeof target !== 'string' || !allowed.includes(target)) {
          errors.push(errorEntry('E_CSV_OPTION', 'headers.' + kind + ' target must be one of ' + allowed.join(', ')))
          return null
        }
        const norm = normalizeHeaderName(source)
        if (!norm) {
          errors.push(errorEntry('E_CSV_OPTION', 'headers.' + kind + ' has an empty source header'))
          return null
        }
        if (Object.prototype.hasOwnProperty.call(normalized, norm) && normalized[norm] !== target) {
          errors.push(errorEntry('E_CSV_OPTION', 'headers.' + kind + ' maps one header to two fields'))
          return null
        }
        normalized[norm] = target
      }
      resolved.headerMaps[kind] = normalized
    }
  }
  if (options.files !== undefined) {
    if (!isPlainObject(options.files)) {
      errors.push(errorEntry('E_CSV_OPTION', 'files must be an object keyed by file kind'))
      return null
    }
    for (const [kind, name] of Object.entries(options.files)) {
      if (!KINDS.includes(kind)) {
        errors.push(errorEntry('E_CSV_OPTION', 'files key must be one of ' + KINDS.join(', ')))
        return null
      }
      if (typeof name !== 'string' || !name.trim()) {
        errors.push(errorEntry('E_CSV_OPTION', 'files.' + kind + ' must be a non-empty filename'))
        return null
      }
      const trimmed = name.trim()
      if (trimmed === '.' || trimmed === '..' || /[\\/]/.test(trimmed) || CONTROL_CHARS.test(trimmed)) {
        errors.push(errorEntry('E_CSV_OPTION', 'files.' + kind + ' must be a bare filename inside the import directory'))
        return null
      }
      resolved.files[kind] = trimmed
    }
    const names = new Set()
    for (const kind of KINDS) {
      const name = resolved.files[kind]
      if (names.has(name)) {
        errors.push(errorEntry('E_CSV_OPTION', 'the same input filename is configured for more than one file kind'))
        return null
      }
      names.add(name)
    }
  }
  return resolved
}

function decodeCsvBuffer(buffer) {
  let text
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buffer)
  } catch {
    throw rowError('E_CSV_ENCODING', 'file is not valid UTF-8')
  }
  return text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text
}

function checkStore(store, needsWrite) {
  if (!store || typeof store !== 'object' || !store.db || typeof store.db.prepare !== 'function') {
    return 'CSV import requires an opened SQLite SqliteStore (money and client rows are SQLite-only)'
  }
  for (const method of ['getClient', 'findClientByName', 'getProject', 'findProjectByName', 'getMatter', 'getCommitment']) {
    if (typeof store[method] !== 'function') return 'CSV import requires a SqliteStore with ' + method + '()'
  }
  if (needsWrite && typeof store.mutate !== 'function') return 'CSV import needs a writable SqliteStore (mutate() is missing)'
  return null
}

function readInputFiles(dir, fileNames, warnings, errors) {
  let stat
  try {
    stat = statSync(dir)
  } catch {
    errors.push(errorEntry('E_CSV_DIR', 'import directory does not exist or is not readable'))
    return null
  }
  if (!stat.isDirectory()) {
    errors.push(errorEntry('E_CSV_DIR', 'import path is not a directory'))
    return null
  }
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  } catch {
    errors.push(errorEntry('E_CSV_DIR', 'import directory could not be listed'))
    return null
  }
  const byName = new Map(entries.map((entry) => [entry.name, entry]))
  const used = new Set(Object.values(fileNames))
  const loaded = {}
  let anyPresent = false
  for (const kind of KINDS) {
    const name = fileNames[kind]
    const entry = byName.get(name)
    if (!entry) continue
    anyPresent = true
    if (!entry.isFile()) {
      errors.push(errorEntry('E_CSV_IO', 'input is not a regular file', { file: name }))
      continue
    }
    let buffer
    try {
      buffer = readFileSync(join(dir, name))
    } catch {
      errors.push(errorEntry('E_CSV_IO', 'input file could not be read', { file: name }))
      continue
    }
    if (buffer.length > CSV_IMPORT_MAX_FILE_BYTES) {
      errors.push(errorEntry('E_CSV_LIMIT', 'file is larger than ' + CSV_IMPORT_MAX_FILE_BYTES + ' bytes', { file: name }))
      continue
    }
    try {
      loaded[kind] = { name, text: decodeCsvBuffer(buffer) }
    } catch (error) {
      errors.push(errorEntry('E_CSV_ENCODING', messageOf(error), { file: name }))
    }
  }
  if (!anyPresent) {
    errors.push(errorEntry('E_CSV_NO_FILES', 'no input CSV files found (expected ' + KINDS.map((kind) => fileNames[kind]).join(', ') + ')'))
  }
  for (const entry of entries) {
    if (!entry.isFile() || !/\.csv$/i.test(entry.name) || used.has(entry.name)) continue
    warnings.push({ code: 'W_CSV_UNUSED_FILE', file: entry.name, message: 'CSV file is not one of the configured inputs and was ignored' })
  }
  return loaded
}

function stripDisplay(value) {
  return String(value ?? '').normalize('NFKC').replace(ZERO_WIDTH, '').trim()
}

function hasControl(text) {
  return CONTROL_CHARS.test(text)
}

function displayNameField(column, value, max = 200) {
  const text = stripDisplay(value)
  if (!text) throw fieldError(column, 'is required')
  if (text.length > max) throw fieldError(column, 'is longer than ' + max + ' characters')
  return text
}

function parseAliasList(column, value) {
  const text = String(value ?? '').trim()
  if (!text) return []
  const seen = new Set()
  const list = []
  for (const part of text.split(';')) {
    const raw = part.trim()
    if (!raw) continue
    const name = stripDisplay(raw)
    if (!name) throw fieldError(column, 'entries must not be empty')
    if (name.length > 200) throw fieldError(column, 'entries must be at most 200 characters')
    if (seen.has(name)) continue
    seen.add(name)
    list.push(name)
  }
  if (list.length > 100) throw fieldError(column, 'has more than 100 entries')
  return list
}

function parseTagList(column, value) {
  const text = String(value ?? '').trim()
  if (!text) return []
  const seen = new Set()
  const list = []
  for (const part of text.split(';')) {
    const item = part.trim()
    if (!item) continue
    if (item.length > 40) throw fieldError(column, 'entries must be at most 40 characters')
    if (seen.has(item)) continue
    seen.add(item)
    list.push(item)
  }
  if (list.length > 20) throw fieldError(column, 'has more than 20 entries')
  return list
}

function parseSecrecyCell(column, value) {
  const text = String(value ?? '').trim()
  if (!text) return undefined
  if (!/^\d+$/.test(text)) throw fieldError(column, 'must be an integer 0..3')
  const number = Number(text)
  if (!Number.isInteger(number) || number < 0 || number > 3) throw fieldError(column, 'must be an integer 0..3')
  return number
}

function optionalNote(column, value, max) {
  const text = String(value ?? '').trim()
  if (!text) return undefined
  if (text.length > max) throw fieldError(column, 'is longer than ' + max + ' characters')
  return text
}

function sameList(left, right) {
  const a = Array.isArray(left) ? left : []
  const b = Array.isArray(right) ? right : []
  if (a.length !== b.length) return false
  for (let index = 0; index < a.length; index += 1) if (a[index] !== b[index]) return false
  return true
}

function isValidCalendarDate(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function normalizeDateField(column, value) {
  const text = String(value ?? '').trim()
  if (!text) return undefined
  if (!DATE_TEXT.test(text) || !isValidCalendarDate(text.slice(0, 10))) {
    throw fieldError(column, 'must be a YYYY-MM-DD date or an ISO date-time')
  }
  if (!Number.isFinite(Date.parse(text.replace(' ', 'T')))) {
    throw fieldError(column, 'must be a valid date')
  }
  return text
}

function normalizeDueDateField(column, value) {
  const text = String(value ?? '').trim()
  if (!text) return undefined
  if (!DATE_TEXT.test(text) || !isValidCalendarDate(text.slice(0, 10)) || receivableDueInstant(text) === null) {
    throw fieldError(column, 'must be a YYYY-MM-DD date or an ISO date-time')
  }
  return text
}

function looksLikeAbsolutePath(text) {
  if (!text) return false
  if (text.startsWith('/') || text.startsWith('\\\\')) return true
  if (text.includes(':/') || text.includes(':\\')) return true
  for (let index = 0; index + 2 < text.length; index += 1) {
    const code = text.charCodeAt(index)
    if (!((code >= 65 && code <= 90) || (code >= 97 && code <= 122))) continue
    if (text.charCodeAt(index + 1) !== 58) continue
    const third = text.charCodeAt(index + 2)
    if (third === 47 || third === 92) return true
  }
  return false
}

function normalizeReceivableText(column, value, { required = false, max = 200 } = {}) {
  const text = String(value ?? '').trim()
  if (!text) {
    if (required) throw fieldError(column, 'is required')
    return undefined
  }
  if (hasControl(text)) throw fieldError(column, 'must be a single line without control characters')
  if (Array.from(text).length > max) throw fieldError(column, 'is longer than ' + max + ' characters')
  if (looksLikeAbsolutePath(text)) throw fieldError(column, 'must not contain an absolute file path')
  return text
}

function normalizeCommitmentText(column, value, { required = false, max = 200 } = {}) {
  const text = String(value ?? '').trim()
  if (!text) {
    if (required) throw fieldError(column, 'is required')
    return undefined
  }
  if (hasControl(text)) throw fieldError(column, 'must be a single line without control characters')
  if (text.length > max) throw fieldError(column, 'is longer than ' + max + ' characters')
  return text
}

function parseDebtor(value) {
  const text = String(value ?? '').trim()
  if (!text) return 'user'
  if (text === 'user' || text === 'agent') return text
  if (text.startsWith('third:')) {
    const name = text.slice(6).trim()
    if (!name) throw fieldError('debtor', 'third:<name> requires a name')
    if (hasControl(text) || text.length > 200) throw fieldError('debtor', 'must be one line of at most 200 characters')
    return 'third:' + name
  }
  throw fieldError('debtor', 'must be user, agent or third:<name>')
}

function parseCreditor(value) {
  const text = String(value ?? '').trim()
  if (!text) return 'me'
  if (hasControl(text) || text.length > 200) throw fieldError('creditor', 'must be one line of at most 200 characters')
  return text
}

function parseTimezone(value) {
  const text = String(value ?? '').trim()
  if (!text) return undefined
  if (hasControl(text) || text.length > 64) throw fieldError('timezone', 'must be a valid IANA time zone')
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: text })
  } catch {
    throw fieldError('timezone', 'must be a valid IANA time zone')
  }
  return text
}

function parseCapability(value) {
  const text = String(value ?? '').trim()
  if (!text) return undefined
  if (!CAPABILITIES.has(text)) throw fieldError('capability', 'must be one of calendar, todo, none')
  return text
}

function parseReminderField(column, value) {
  const text = String(value ?? '').trim()
  if (!text) return undefined
  const items = text.split(/[,;]/).map((item) => item.trim()).filter(Boolean)
  if (!items.length) throw fieldError(column, 'contains no reminder offsets')
  try {
    const offsets = normalizeReminderOffsets(items)
    if (!offsets.length) throw new Error('contains no reminder offsets')
    return offsets
  } catch (error) {
    throw fieldError(column, messageOf(error))
  }
}

function parseReceivableKindField(value) {
  const text = String(value ?? '').trim()
  if (!text) return 'other'
  if (!RECEIVABLE_KINDS.includes(text)) throw fieldError('kind', 'must be one of ' + RECEIVABLE_KINDS.join(', '))
  return text
}

/* -------------------------- client / project refs ------------------------- */

function uniqueNorms(names) {
  const seen = new Set()
  for (const name of names) {
    if (typeof name !== 'string') continue
    const norm = normalizeClientName(name)
    if (norm) seen.add(norm)
  }
  return [...seen]
}

function clientViewOf(client) {
  return {
    id: client.id,
    name: client.name,
    aliases: Array.isArray(client.aliases) ? client.aliases : [],
    secrecyDefault: Number(client.secrecyDefault ?? 0),
    status: client.status ?? 'active',
  }
}

function clientIdentities(client) {
  return uniqueNorms([client.name, ...(Array.isArray(client.aliases) ? client.aliases : [])])
}

function resolveClientRef(ctx, value, column = 'client') {
  const text = String(value ?? '').trim()
  if (!text) throw rowError('E_CSV_REFERENCE', column + ': client is required', column)
  let view = ctx.clientById.get(text)
  if (!view) {
    const stored = ctx.store.getClient(text)
    if (stored) view = clientViewOf(stored)
  }
  if (view) {
    if (view.status !== 'active') throw rowError('E_CSV_REFERENCE', column + ': client is archived or not active', column)
    ctx.clientById.set(view.id, view)
    return view
  }
  let display
  try {
    display = displayNameField(column, text, 200)
  } catch {
    throw rowError('E_CSV_REFERENCE', column + ': client reference is not valid', column)
  }
  const norm = normalizeClientName(display)
  const planned = ctx.clientLookup.get(norm)
  if (planned) {
    if (planned.status !== 'active') throw rowError('E_CSV_REFERENCE', column + ': client is archived or not active', column)
    return planned
  }
  let found
  try {
    found = ctx.store.findClientByName(display)
  } catch {
    found = undefined
  }
  if (found) {
    const finalNorms = ctx.clientFinalNorms.get(found.id)
    if (finalNorms && !finalNorms.has(norm)) found = undefined
  }
  if (!found) throw rowError('E_CSV_REFERENCE', column + ': client not found', column)
  const foundView = clientViewOf(found)
  ctx.clientById.set(foundView.id, foundView)
  return foundView
}

function projectViewOf(project) {
  return {
    id: project.id,
    clientId: project.clientId,
    name: project.name,
    nameNorm: normalizeClientName(project.name),
    startedAt: project.startedAt ?? undefined,
    dueAt: project.dueAt ?? undefined,
    defaultMatterId: project.defaultMatterId ?? null,
    notes: project.notes ?? undefined,
    status: project.status ?? 'active',
  }
}

function resolveProjectRef(ctx, client, value, column = 'project') {
  const text = String(value ?? '').trim()
  if (!text) return null
  let view = ctx.projectById.get(text)
  if (!view) {
    const stored = ctx.store.getProject(text)
    if (stored) view = projectViewOf(stored)
  }
  if (view) {
    if (view.clientId !== client.id) throw rowError('E_CSV_REFERENCE', column + ': project belongs to another client', column)
    if (view.status !== 'active') throw rowError('E_CSV_REFERENCE', column + ': project is not active', column)
    ctx.projectById.set(view.id, view)
    return view
  }
  let display
  try {
    display = displayNameField(column, text, 200)
  } catch {
    throw rowError('E_CSV_REFERENCE', column + ': project reference is not valid', column)
  }
  const key = client.id + '\0' + normalizeClientName(display)
  const planned = ctx.projectLookup.get(key)
  if (planned) return planned
  let found
  try {
    found = ctx.store.findProjectByName(client.id, display)
  } catch {
    found = undefined
  }
  if (!found) throw rowError('E_CSV_REFERENCE', column + ': project not found for this client', column)
  const foundView = projectViewOf(found)
  ctx.projectLookup.set(key, foundView)
  ctx.projectById.set(foundView.id, foundView)
  return foundView
}

/* ------------------------------ matter helpers ---------------------------- */

function getMatterRef(ctx, id) {
  if (ctx.matterById.has(id)) return ctx.matterById.get(id)
  const stored = ctx.store.getMatter(id)
  if (!stored) return null
  const ref = {
    id: stored.id, title: stored.title, status: stored.status,
    clientId: stored.clientId ?? null, projectId: stored.projectId ?? null,
    secrecy: Number(stored.secrecy ?? 0),
  }
  ctx.matterById.set(id, ref)
  return ref
}

function activeMattersForClient(ctx, clientId) {
  const rows = ctx.store.db.prepare("SELECT id,title,status,client_id,project_id,secrecy FROM matters WHERE client_id = ? AND status = 'active' ORDER BY created_at ASC, rowid ASC").all(clientId)
  const existing = rows.map((row) => ({
    id: row.id, title: row.title, status: row.status,
    clientId: row.client_id ?? null, projectId: row.project_id ?? null,
    secrecy: Number(row.secrecy ?? 0),
  }))
  const planned = ctx.plannedMatters.filter((matter) => matter.clientId === clientId && matter.status === 'active')
  return existing.concat(planned)
}

function createPlannedMatter(ctx, { client, projectId, title, file, row }) {
  const matter = {
    id: newId('matter'), title, status: 'active', domain: 'customer',
    secrecy: Number(client.secrecyDefault ?? 0), participants: [], deadlines: [], openQuestions: [],
    createdAt: ctx.now, updatedAt: ctx.now, clientId: client.id,
    ...(projectId ? { projectId } : {}),
  }
  ctx.ops.matters.push({ type: 'insert', matter, file, row })
  ctx.plannedMatters.push(matter)
  ctx.matterById.set(matter.id, matter)
  ctx.counts.matters.inserted += 1
  return matter
}

function normalizeMatterTitle(value) {
  const text = stripDisplay(value)
  if (!text) throw fieldError('matter', 'is required')
  if (text.length > 200) throw fieldError('matter', 'is longer than 200 characters')
  return text
}

function resolveMatterForRow(ctx, { client, project, matterValue, file, row, defaultTitle }) {
  const raw = String(matterValue ?? '').trim()
  if (raw) {
    const byId = getMatterRef(ctx, raw)
    if (byId) {
      if (byId.status !== 'active') throw rowError('E_CSV_REFERENCE', 'matter: matter is not active', 'matter')
      if (byId.clientId !== client.id) throw rowError('E_CSV_REFERENCE', 'matter: matter belongs to another client', 'matter')
      const matterProjectId = byId.projectId ?? null
      if (project && matterProjectId && matterProjectId !== project.id) {
        throw rowError('E_CSV_REFERENCE', 'matter: matter belongs to another project', 'matter')
      }
      return { matter: byId, projectId: project ? project.id : matterProjectId }
    }
    const title = normalizeMatterTitle(raw)
    const all = activeMattersForClient(ctx, client.id)
    if (project) {
      const matches = all.filter((matter) => matter.title === title && (matter.projectId ?? null) === project.id)
      if (matches.length > 1) throw rowError('E_CSV_CONFLICT', 'matter: more than one active matter in this project has this title; specify a matter id', 'matter')
      if (matches.length === 1) return { matter: matches[0], projectId: project.id }
      const created = createPlannedMatter(ctx, { client, projectId: project.id, title, file, row })
      return { matter: created, projectId: project.id }
    }
    const matches = all.filter((matter) => matter.title === title && (matter.projectId ?? null) === null)
    if (matches.length > 1) throw rowError('E_CSV_CONFLICT', 'matter: more than one active matter has this title; specify a project or matter id', 'matter')
    if (matches.length === 1) return { matter: matches[0], projectId: matches[0].projectId ?? null }
    const created = createPlannedMatter(ctx, { client, projectId: null, title, file, row })
    return { matter: created, projectId: null }
  }
  if (project) {
    if (project.defaultMatterId) {
      const candidate = getMatterRef(ctx, project.defaultMatterId)
      if (candidate && candidate.status === 'active' && candidate.clientId === client.id) {
        return { matter: candidate, projectId: project.id }
      }
    }
    const all = activeMattersForClient(ctx, client.id)
    const existingMatches = all.filter((matter) => matter.title === defaultTitle && (matter.projectId ?? null) === project.id)
    if (existingMatches.length > 1) throw rowError('E_CSV_CONFLICT', 'matter: more than one active matter in this project has the default title; specify a matter id', 'matter')
    if (existingMatches.length === 1) return { matter: existingMatches[0], projectId: project.id }
    const created = createPlannedMatter(ctx, { client, projectId: project.id, title: defaultTitle, file, row })
    return { matter: created, projectId: project.id }
  }
  const all = activeMattersForClient(ctx, client.id)
  if (all.length === 1) return { matter: all[0], projectId: all[0].projectId ?? null }
  const existingMatches = all.filter((matter) => matter.title === defaultTitle && (matter.projectId ?? null) === null)
  if (existingMatches.length > 1) throw rowError('E_CSV_CONFLICT', 'matter: more than one active matter has the default title; specify a matter id', 'matter')
  if (existingMatches.length === 1) return { matter: existingMatches[0], projectId: null }
  const created = createPlannedMatter(ctx, { client, projectId: null, title: defaultTitle, file, row })
  return { matter: created, projectId: null }
}

/* -------------------------- row -> planned writes ------------------------- */

function processClientRow(values, line, file, ctx) {
  const name = displayNameField('name', values.name, 200)
  const aliases = parseAliasList('aliases', values.aliases)
  const tags = parseTagList('tags', values.tags)
  const secrecy = parseSecrecyCell('secrecy', values.secrecy)
  const notes = optionalNote('notes', values.notes, 4000)
  const rowNorms = uniqueNorms([name, ...aliases])
  for (const norm of rowNorms) {
    const first = ctx.clientSeen.get(norm)
    if (first) throw rowError('E_CSV_DUPLICATE', 'clients row duplicates an earlier row in this import (row ' + first.row + ')')
  }
  const existing = ctx.store.findClientByName(name)
  for (const alias of aliases) {
    const other = ctx.store.findClientByName(alias)
    if (other && (!existing || other.id !== existing.id)) throw rowError('E_CSV_CONFLICT', 'aliases: alias conflicts with an existing client', 'aliases')
  }
  const existingNorms = existing ? clientIdentities(existing) : []
  const markSeen = (norms) => {
    for (const norm of norms) if (!ctx.clientSeen.has(norm)) ctx.clientSeen.set(norm, { row: line, file })
  }
  if (existing) {
    if (ctx.conflict === 'error') throw rowError('E_CSV_CONFLICT', 'clients: client already exists', 'name')
    markSeen(existingNorms)
    markSeen(rowNorms)
    const existingView = clientViewOf(existing)
    if (ctx.conflict === 'skip') {
      for (const norm of existingNorms) ctx.clientLookup.set(norm, existingView)
      ctx.clientFinalNorms.set(existing.id, new Set(existingNorms))
      ctx.clientById.set(existing.id, existingView)
      ctx.counts.clients.skipped += 1
      return
    }
    const changed = {}
    if (aliases.length > 0 && !sameList(aliases, existing.aliases)) changed.aliases = aliases
    if (tags.length > 0 && !sameList(tags, existing.tags)) changed.tags = tags
    if (secrecy !== undefined && secrecy !== existing.secrecyDefault) changed.secrecyDefault = secrecy
    if (notes !== undefined && notes !== (existing.notes ?? undefined)) changed.notes = notes
    const finalAliases = changed.aliases ?? existing.aliases
    const finalSecrecy = changed.secrecyDefault ?? existing.secrecyDefault
    const finalNorms = uniqueNorms([existing.name, ...finalAliases])
    const view = { ...existingView, aliases: finalAliases, secrecyDefault: finalSecrecy }
    for (const norm of finalNorms) ctx.clientLookup.set(norm, view)
    ctx.clientFinalNorms.set(existing.id, new Set(finalNorms))
    ctx.clientById.set(existing.id, view)
    if (Object.keys(changed).length) {
      ctx.ops.clients.push({ type: 'update', id: existing.id, patch: changed, file, row: line })
      ctx.counts.clients.updated += 1
    } else {
      ctx.counts.clients.skipped += 1
    }
    return
  }
  const id = newId('cl')
  const view = { id, name, aliases, secrecyDefault: secrecy ?? 0, status: 'active' }
  for (const norm of rowNorms) ctx.clientLookup.set(norm, view)
  markSeen(rowNorms)
  ctx.clientFinalNorms.set(id, new Set(rowNorms))
  ctx.clientById.set(id, view)
  ctx.ops.clients.push({ type: 'insert', record: { id, name, aliases, tags, secrecyDefault: secrecy ?? 0, notes }, file, row: line })
  ctx.counts.clients.inserted += 1
}

function processProjectRow(values, line, file, ctx) {
  const client = resolveClientRef(ctx, values.client, 'client')
  const name = displayNameField('name', values.name, 200)
  const startedAt = normalizeDateField('started_at', values.started_at)
  const dueAt = normalizeDateField('due_at', values.due_at)
  const notes = optionalNote('notes', values.notes, 4000)
  const key = client.id + '\u0000' + normalizeClientName(name)
  const first = ctx.projectSeen.get(key)
  if (first) throw rowError('E_CSV_DUPLICATE', 'projects row duplicates an earlier row in this import (row ' + first.row + ')')
  const existing = ctx.store.findProjectByName(client.id, name)
  if (existing) {
    if (ctx.conflict === 'error') throw rowError('E_CSV_CONFLICT', 'projects: project already exists', 'name')
    ctx.projectSeen.set(key, { row: line, file })
    const existingView = projectViewOf(existing)
    ctx.projectById.set(existing.id, existingView)
    ctx.projectLookup.set(key, existingView)
    if (ctx.conflict === 'skip') {
      ctx.counts.projects.skipped += 1
      return
    }
    const changed = {}
    if (startedAt !== undefined && startedAt !== (existing.startedAt ?? undefined)) changed.startedAt = startedAt
    if (dueAt !== undefined && dueAt !== (existing.dueAt ?? undefined)) changed.dueAt = dueAt
    if (notes !== undefined && notes !== (existing.notes ?? undefined)) changed.notes = notes
    const view = { ...existingView, ...changed }
    ctx.projectById.set(existing.id, view)
    ctx.projectLookup.set(key, view)
    if (Object.keys(changed).length) {
      ctx.ops.projects.push({ type: 'update', id: existing.id, patch: changed, file, row: line })
      ctx.counts.projects.updated += 1
    } else {
      ctx.counts.projects.skipped += 1
    }
    return
  }
  const id = newId('prj')
  const record = { id, clientId: client.id, name, startedAt, dueAt, notes }
  const view = { id, clientId: client.id, name, nameNorm: normalizeClientName(name), startedAt, dueAt, defaultMatterId: null, notes, status: 'active' }
  ctx.projectSeen.set(key, { row: line, file })
  ctx.projectLookup.set(key, view)
  ctx.projectById.set(id, view)
  ctx.ops.projects.push({ type: 'insert', record, file, row: line })
  ctx.counts.projects.inserted += 1
}

function processCommitmentRow(values, line, file, ctx) {
  const client = resolveClientRef(ctx, values.client, 'client')
  const project = resolveProjectRef(ctx, client, values.project, 'project')
  const action = normalizeCommitmentText('action', values.action, { required: true, max: 2000 })
  const dueAt = normalizeDueDateField('due_at', values.due_at)
  const debtor = parseDebtor(values.debtor)
  const creditor = parseCreditor(values.creditor)
  const timezone = parseTimezone(values.timezone)
  const capability = parseCapability(values.capability)
  const reminderOffsets = parseReminderField('reminder_offsets', values.reminder_offsets)
  const resolved = resolveMatterForRow(ctx, { client, project, matterValue: values.matter, file, row: line, defaultTitle: CSV_IMPORT_MATTER_TITLE })
  const matter = resolved.matter
  const key = [matter.id, action, dueAt ?? '', debtor, creditor].join('\u0000')
  const first = ctx.commitmentSeen.get(key)
  if (first) throw rowError('E_CSV_DUPLICATE', 'commitments row duplicates an earlier row in this import (row ' + first.row + ')')
  ctx.commitmentSeen.set(key, { row: line, file })
  const ids = ctx.store.db.prepare('SELECT id FROM commitments WHERE matter_id = ? AND action = ? AND debtor = ? AND creditor = ? AND (due_at IS ?) ORDER BY rowid').all(matter.id, action, debtor, creditor, dueAt ?? null).map((row) => row.id)
  if (ids.length > 1) throw rowError('E_CSV_CONFLICT', 'commitments: more than one existing commitment matches this row')
  const existing = ids.length ? ctx.store.getCommitment(ids[0]) : undefined
  if (existing) {
    if (ctx.conflict === 'error') throw rowError('E_CSV_CONFLICT', 'commitments: commitment already exists')
    if (ctx.conflict === 'skip') {
      ctx.counts.commitments.skipped += 1
      return
    }
    const patch = {}
    if (timezone !== undefined && timezone !== existing.timezone) patch.timezone = timezone
    if (capability !== undefined && capability !== existing.capability) patch.capability = capability
    if (reminderOffsets !== undefined && !sameList(reminderOffsets, existing.reminderOffsets ?? [])) patch.reminderOffsets = reminderOffsets
    if (Object.keys(patch).length) {
      ctx.ops.commitments.push({ type: 'update', id: existing.id, patch, file, row: line })
      ctx.counts.commitments.updated += 1
    } else {
      ctx.counts.commitments.skipped += 1
    }
    return
  }
  const evidence = manualEvidence('import csv ' + file + ' row ' + line, ctx.now)
  const input = {
    matterId: matter.id, debtor, creditor, action,
    ...(dueAt ? { dueAt } : {}),
    timezone: timezone ?? 'Asia/Shanghai',
    capability: capability ?? CAPABILITY_DEFAULT,
    evidence: [evidence],
    ...(reminderOffsets && reminderOffsets.length ? { reminderOffsets } : {}),
  }
  const commitment = createCommitment(ctx.ports, input)
  ctx.ops.commitments.push({ type: 'insert', commitment, file, row: line })
  ctx.counts.commitments.inserted += 1
}

function processReceivableRow(values, line, file, ctx) {
  const label = normalizeReceivableText('label', values.label, { required: true, max: 200 })
  const amountText = String(values.amount ?? '').trim()
  if (!amountText) throw fieldError('amount', 'is required')
  let amountMinor
  try {
    amountMinor = parseAmountToMinor(amountText)
  } catch (error) {
    throw fieldError('amount', messageOf(error))
  }
  let currency
  try {
    currency = parseCurrency(String(values.currency ?? '').trim() || undefined)
  } catch (error) {
    throw fieldError('currency', messageOf(error))
  }
  const kindRaw = String(values.kind ?? '').trim()
  const kind = kindRaw ? parseReceivableKindField(values.kind) : undefined
  const dueAt = normalizeDueDateField('due_at', values.due_at)
  const memo = normalizeReceivableText('memo', values.memo, { required: false, max: 200 })
  const reminderOffsets = parseReminderField('reminder_offsets', values.reminder_offsets)
  const client = resolveClientRef(ctx, values.client, 'client')
  const project = resolveProjectRef(ctx, client, values.project, 'project')
  const key = [client.id, label, currency, amountMinor.toString(), dueAt ?? ''].join('\u0000')
  const first = ctx.receivableSeen.get(key)
  if (first) throw rowError('E_CSV_DUPLICATE', 'receivables row duplicates an earlier row in this import (row ' + first.row + ')')
  ctx.receivableSeen.set(key, { row: line, file })
  const ids = ctx.store.db.prepare(
    'SELECT r.id FROM receivables r JOIN commitments cm ON cm.id = r.commitment_id ' +
    'WHERE r.deleted_at IS NULL AND r.client_id = ? AND r.currency = ? AND r.amount_minor = ? AND cm.action = ? AND (cm.due_at IS ?) ORDER BY r.rowid',
  ).all(client.id, currency, Number(amountMinor), label, dueAt ?? null).map((row) => row.id)
  if (ids.length > 1) throw rowError('E_CSV_CONFLICT', 'receivables: more than one existing receivable matches this row')
  if (ids.length === 1) {
    if (ctx.conflict === 'error') throw rowError('E_CSV_CONFLICT', 'receivables: receivable already exists')
    if (ctx.conflict === 'skip') {
      ctx.counts.receivables.skipped += 1
      return
    }
    const current = ctx.store.db.prepare('SELECT * FROM receivables WHERE id = ?').get(ids[0])
    const commitment = current ? ctx.store.getCommitment(current.commitment_id) : undefined
    const receivablePatch = {}
    if (kind !== undefined && kind !== current?.kind) receivablePatch.kind = kind
    if (memo !== undefined && memo !== (current?.memo ?? undefined)) receivablePatch.memo = memo
    const commitmentPatch = {}
    if (reminderOffsets !== undefined && !sameList(reminderOffsets, commitment?.reminderOffsets ?? [])) commitmentPatch.reminderOffsets = reminderOffsets
    if (Object.keys(receivablePatch).length || Object.keys(commitmentPatch).length) {
      ctx.ops.receivables.push({ type: 'update', id: ids[0], commitmentId: current.commitment_id, receivablePatch, commitmentPatch, file, row: line })
      ctx.counts.receivables.updated += 1
    } else {
      ctx.counts.receivables.skipped += 1
    }
    return
  }
  const resolved = resolveMatterForRow(ctx, { client, project, matterValue: values.matter, file, row: line, defaultTitle: RECEIVABLE_MATTER_TITLE })
  const rcvId = newId('rcv')
  const evidence = manualEvidence('receivable ' + rcvId + ' import csv ' + file + ' row ' + line, ctx.now)
  const commitmentInput = {
    matterId: resolved.matter.id,
    debtor: 'third:' + String(client.name ?? ''),
    creditor: 'me',
    action: label,
    ...(dueAt ? { dueAt } : {}),
    timezone: 'Asia/Shanghai',
    capability: 'todo',
    evidence: [evidence],
    ...(reminderOffsets && reminderOffsets.length ? { reminderOffsets } : {}),
  }
  const commitment = createCommitment(ctx.ports, commitmentInput)
  ctx.ops.commitments.push({ type: 'insert', commitment, file, row: line, sidecar: true })
  ctx.ops.receivables.push({
    type: 'insert',
    record: {
      id: rcvId, commitmentId: commitment.id, clientId: client.id,
      projectId: resolved.projectId ?? null, matterId: resolved.matter.id,
      amountMinor: Number(amountMinor), currency, kind: kind ?? 'other',
      memo: memo ?? null, createdAt: ctx.now, updatedAt: ctx.now,
    },
    file, row: line,
  })
  ctx.counts.receivables.inserted += 1
  ctx.counts.sidecarCommitments.inserted += 1
}

function processFile(kind, input, ctx) {
  const { name, text } = input
  const parsed = parseCsv(text)
  if (parsed.errors.length) {
    for (const parseError of parsed.errors) {
      ctx.errors.push(errorEntry('E_CSV_PARSE', parseError.message, { file: name, row: parseError.line }))
    }
    return
  }
  if (!parsed.records.length) {
    ctx.errors.push(errorEntry('E_CSV_HEADER', 'file has no header row', { file: name }))
    return
  }
  const header = buildHeader(kind, parsed.records[0], ctx.headerMaps[kind] ?? {}, name, ctx.errors)
  if (!header) return
  const data = parsed.records.slice(1)
  if (data.length > CSV_IMPORT_MAX_ROWS) {
    ctx.errors.push(errorEntry('E_CSV_LIMIT', 'file has more than ' + CSV_IMPORT_MAX_ROWS + ' data rows', { file: name }))
    return
  }
  for (const record of data) {
    ctx.counts[kind].rows += 1
    if (record.cells.length !== header.cellCount) {
      ctx.errors.push(errorEntry('E_CSV_ROW', 'expected ' + header.cellCount + ' columns, got ' + record.cells.length, { file: name, row: record.line }))
      ctx.counts[kind].failed += 1
      continue
    }
    const values = {}
    for (const field of header.fields) values[field.field] = String(record.cells[field.index] ?? '').trim()
    try {
      if (kind === 'clients') processClientRow(values, record.line, name, ctx)
      else if (kind === 'projects') processProjectRow(values, record.line, name, ctx)
      else if (kind === 'commitments') processCommitmentRow(values, record.line, name, ctx)
      else processReceivableRow(values, record.line, name, ctx)
    } catch (error) {
      if (!error || !error.csvRow) throw error
      ctx.errors.push(errorEntry(error.code ?? 'E_CSV_FIELD', error.message, { file: name, row: record.line, ...(error.column ? { column: error.column } : {}) }))
      ctx.counts[kind].failed += 1
    }
  }
}

/* --------------------------------- context -------------------------------- */

function createContext(store, resolved, counts, errors, warnings) {
  return {
    store, now: resolved.now, conflict: resolved.conflict, headerMaps: resolved.headerMaps,
    counts, errors, warnings,
    ports: { clock: { now: () => resolved.now }, ids: { next: (prefix) => newId(prefix) } },
    ops: { clients: [], projects: [], matters: [], commitments: [], receivables: [] },
    plannedMatters: [],
    clientLookup: new Map(), clientById: new Map(), clientSeen: new Map(), clientFinalNorms: new Map(),
    projectLookup: new Map(), projectById: new Map(), projectSeen: new Map(),
    matterById: new Map(),
    commitmentSeen: new Map(), receivableSeen: new Map(),
  }
}

/* ---------------------------------- apply --------------------------------- */

function applyOps(store, ctx, onOp) {
  for (const op of ctx.ops.clients) {
    onOp(op)
    if (op.type === 'insert') {
      const record = op.record
      store.addClient({
        id: record.id, name: record.name, aliases: record.aliases, tags: record.tags,
        secrecyDefault: record.secrecyDefault,
        ...(record.notes === undefined ? {} : { notes: record.notes }),
      })
    } else {
      store.updateClient(op.id, op.patch)
    }
  }
  for (const op of ctx.ops.projects) {
    onOp(op)
    if (op.type === 'insert') {
      const record = op.record
      store.addProject({
        id: record.id, clientId: record.clientId, name: record.name,
        ...(record.startedAt === undefined ? {} : { startedAt: record.startedAt }),
        ...(record.dueAt === undefined ? {} : { dueAt: record.dueAt }),
        ...(record.notes === undefined ? {} : { notes: record.notes }),
      })
    } else {
      store.updateProject(op.id, op.patch)
    }
  }
  for (const op of ctx.ops.matters) {
    onOp(op)
    store.insertMatter(op.matter)
  }
  for (const op of ctx.ops.commitments) {
    onOp(op)
    if (op.type === 'insert') store.insertCommitment(op.commitment)
    else store.updateCommitment(op.id, op.patch)
  }
  for (const op of ctx.ops.receivables) {
    onOp(op)
    if (op.type === 'insert') {
      const record = op.record
      store.db.prepare('INSERT INTO receivables(id, commitment_id, client_id, project_id, matter_id, delivery_id, amount_minor, currency, kind, memo, closed_by_payment_id, written_off_at, created_at, updated_at, deleted_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
        record.id, record.commitmentId, record.clientId, record.projectId ?? null, record.matterId, null,
        record.amountMinor, record.currency, record.kind, record.memo ?? null, null, null,
        record.createdAt, record.updatedAt, null,
      )
    } else {
      const receivablePatch = op.receivablePatch ?? {}
      const sets = []
      const params = []
      if (Object.prototype.hasOwnProperty.call(receivablePatch, 'kind')) { sets.push('kind = ?'); params.push(receivablePatch.kind) }
      if (Object.prototype.hasOwnProperty.call(receivablePatch, 'memo')) { sets.push('memo = ?'); params.push(receivablePatch.memo) }
      if (sets.length) {
        sets.push('updated_at = ?')
        params.push(ctx.now)
        params.push(op.id)
        store.db.prepare('UPDATE receivables SET ' + sets.join(', ') + ' WHERE id = ?').run(...params)
      }
      if (op.commitmentPatch && Object.keys(op.commitmentPatch).length) store.updateCommitment(op.commitmentId, op.commitmentPatch)
    }
  }
}

function auditReasonOf(counts, fileCount) {
  const pair = (kind) => counts[kind].inserted + '/' + counts[kind].updated + '/' + counts[kind].skipped
  return 'import csv clients=' + pair('clients') + ' projects=' + pair('projects') +
    ' commitments=' + pair('commitments') + ' receivables=' + pair('receivables') +
    ' matters=' + counts.matters.inserted + ' sidecarCommitments=' + counts.sidecarCommitments.inserted +
    ' files=' + fileCount
}

/* ---------------------------------- API ----------------------------------- */

/**
 * Import CSV migration files from one directory into an opened SqliteStore.
 *
 * @param {object} store opened SqliteStore (read-only is enough for dryRun)
 * @param {object} [options]
 * @param {string} options.dir directory holding the CSV files
 * @param {boolean} [options.dryRun=false] validate/plan only, zero writes
 * @param {'skip'|'error'|'update'} [options.conflict='skip'] existing-row policy
 * @param {string|Date} [options.now] injectable clock for created timestamps
 * @param {object} [options.headers] per-kind header map: { clients: { '客户名称': 'name' } }
 * @param {object} [options.files] per-kind filename override inside dir
 * @returns {{ok: boolean, command: 'import csv', dryRun: boolean, applied: boolean,
 *   rolledBack: boolean, counts: object, errors: object[], warnings: object[],
 *   audit: {action: string, seq: number|null}|null}}
 */
export function importCsvMigration(store, options = {}) {
  const opts = isPlainObject(options) ? options : {}
  const dryRun = opts.dryRun === true
  const counts = emptyCounts()
  const errors = []
  const warnings = []
  const makeResult = (extra = {}) => ({
    ok: false, command: 'import csv', dryRun, applied: false, rolledBack: false,
    counts, errors, warnings, audit: null, ...extra,
  })
  const storeProblem = checkStore(store, !dryRun)
  if (storeProblem) {
    errors.push(errorEntry('E_CSV_STORE', storeProblem))
    return makeResult()
  }
  const dir = typeof opts.dir === 'string' ? opts.dir.trim() : ''
  if (!dir) {
    errors.push(errorEntry('E_CSV_DIR', 'a CSV input directory is required (dir)'))
    return makeResult()
  }
  const resolved = resolveOptions(opts, errors)
  if (!resolved) return makeResult()
  try {
    const loaded = readInputFiles(dir, resolved.files, warnings, errors)
    if (!loaded) return makeResult()
    const ctx = createContext(store, resolved, counts, errors, warnings)
    for (const kind of KINDS) {
      if (loaded[kind]) processFile(kind, loaded[kind], ctx)
    }
    finalizeTotals(counts)
    if (errors.length > 0) return makeResult()
    if (dryRun) {
      return { ok: true, command: 'import csv', dryRun: true, applied: false, rolledBack: false, counts, errors, warnings, audit: null }
    }
    const audit = {
      actor: 'local', action: 'import.csv', allowed: true,
      reason: auditReasonOf(counts, Object.keys(loaded).length),
    }
    let current = null
    try {
      const made = store.mutate((inner) => {
        applyOps(inner, ctx, (op) => { current = op })
        return true
      }, audit)
      return {
        ok: true, command: 'import csv', dryRun: false, applied: true, rolledBack: false,
        counts, errors, warnings, audit: { action: audit.action, seq: made.audit?.seq ?? null },
      }
    } catch (error) {
      errors.push(errorEntry('E_CSV_WRITE', 'import transaction failed and was rolled back: ' + messageOf(error), {
        ...(current?.file ? { file: current.file } : {}),
        ...(current?.row ? { row: current.row } : {}),
      }))
      return makeResult({ rolledBack: true })
    }
  } catch (error) {
    errors.push(errorEntry('E_CSV_STORE', 'cannot read the ledger for CSV import: ' + messageOf(error)))
    try { finalizeTotals(counts) } catch {}
    return makeResult()
  }
}
