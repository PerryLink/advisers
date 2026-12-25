/**
 * Full-Duplex Level 2 Wire Protocol & CJK Voice Disambiguation (Phase 3).
 *
 * Transport-agnostic NDJSON / WebSocket frame codec and session bridge for
 * `DuplexCoordinator` (`lib/runtime/duplex.js`). Designed to connect cleanly
 * to `dsh-talk`, local Silero VAD + Smart Turn v3 bridges, or browser audio
 * clients without coupling `advisers` to any specific audio transport.
 */
import {
  BARGE_IN_INTENTS,
  DuplexCoordinator,
  isValidVoiceConfirmation,
} from './duplex.js'

export const DUPLEX_PROTOCOL_VERSION = 1
export const MAX_DUPLEX_FRAME_BYTES = 1024 * 1024

export const DUPLEX_FRAME_TYPES = Object.freeze({
  AUDIO_INPUT: 'audio.input',
  BARGE_IN_DETECTED: 'barge_in.detected',
  PLAYBACK_STARTED: 'playback.started',
  PLAYBACK_TRUNCATED: 'playback.truncated',
  TASK_SPAWNED: 'task.spawned',
  TASK_STEERED: 'task.steered',
  TASK_CANCELLED: 'task.cancelled',
  TASK_COMMITTED: 'task.committed',
  CONFIRM_CHALLENGE: 'confirm.challenge',
  CONFIRM_RESPONSE: 'confirm.response',
})

const VALID_FRAME_TYPE_SET = new Set(Object.values(DUPLEX_FRAME_TYPES))

/** Encode one protocol frame as a single NDJSON line. */
export function encodeDuplexFrame(type, payload = {}, meta = {}) {
  if (!VALID_FRAME_TYPE_SET.has(type)) {
    throw new TypeError(`unknown duplex frame type: ${String(type)}`)
  }
  const frame = {
    v: DUPLEX_PROTOCOL_VERSION,
    type,
    ts: typeof meta.ts === 'number' ? meta.ts : Date.now(),
    payload: payload && typeof payload === 'object' ? payload : {},
  }
  const line = JSON.stringify(frame)
  if (Buffer.byteLength(line, 'utf8') > MAX_DUPLEX_FRAME_BYTES) {
    throw new RangeError('duplex frame exceeds 1 MiB cap')
  }
  return line
}

/** Decode and validate one NDJSON line. Returns `{ ok: true, frame }` or `{ ok: false, reason }`. */
export function decodeDuplexFrame(line) {
  if (typeof line !== 'string' || line.trim() === '') {
    return { ok: false, reason: 'empty_frame' }
  }
  if (Buffer.byteLength(line, 'utf8') > MAX_DUPLEX_FRAME_BYTES) {
    return { ok: false, reason: 'frame_too_large' }
  }
  let parsed
  try {
    parsed = JSON.parse(line)
  } catch {
    return { ok: false, reason: 'invalid_json' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'invalid_frame' }
  }
  if (parsed.v !== DUPLEX_PROTOCOL_VERSION) {
    return { ok: false, reason: 'unsupported_version' }
  }
  if (!VALID_FRAME_TYPE_SET.has(parsed.type)) {
    return { ok: false, reason: 'unknown_frame_type' }
  }
  if (!parsed.payload || typeof parsed.payload !== 'object' || Array.isArray(parsed.payload)) {
    return { ok: false, reason: 'invalid_payload' }
  }
  return { ok: true, frame: parsed }
}

/**
 * Normalize a spoken entity query for CJK / Latin ambiguity comparison.
 * Strips honorifics/punctuation/whitespace so short spoken references like
 * "王总" or "星河科技" are compared cleanly against candidate ledger entities.
 */
function normalizeEntityText(text) {
  return String(text ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s,，。！？!?:：\-_·()（）【】[\]]+/g, '')
}

/**
 * CJK / voice entity disambiguation guard for irreversible actions.
 *
 * Checks whether a spoken entity reference uniquely identifies one candidate
 * or is ambiguous (multiple substring/prefix matches or shared surname/stem
 * collision). Returns:
 *   - `{ status: 'unique', match }` when exactly one candidate matches cleanly
 *   - `{ status: 'ambiguous', matches }` when 2+ candidates collide (caller must disambiguate)
 *   - `{ status: 'none', matches: [] }` when nothing matches
 *
 * @param {string} spokenQuery
 * @param {Array<{ id: string, name: string, aliases?: string[] }>} candidates
 */
export function detectAmbiguousEntityMatch(spokenQuery, candidates = []) {
  const q = normalizeEntityText(spokenQuery)
  if (!q) return { status: 'none', matches: [] }

  const exactMatches = []
  const fuzzyMatches = []

  for (const cand of Array.isArray(candidates) ? candidates : []) {
    if (!cand || typeof cand !== 'object') continue
    const labels = [cand.name, ...(Array.isArray(cand.aliases) ? cand.aliases : [])]
      .map(normalizeEntityText)
      .filter(Boolean)
    if (labels.some((label) => label === q)) {
      exactMatches.push(cand)
    } else if (labels.some((label) => label.includes(q) || q.includes(label))) {
      fuzzyMatches.push(cand)
    }
  }

  if (exactMatches.length === 1) return { status: 'unique', match: exactMatches[0], matches: exactMatches }
  if (exactMatches.length > 1) return { status: 'ambiguous', matches: exactMatches }
  if (fuzzyMatches.length === 1) return { status: 'unique', match: fuzzyMatches[0], matches: fuzzyMatches }
  if (fuzzyMatches.length > 1) return { status: 'ambiguous', matches: fuzzyMatches }
  return { status: 'none', matches: [] }
}

/**
 * High-level full-duplex session bridge connecting wire frames to `DuplexCoordinator`.
 */
export class DuplexSessionBridge {
  #coordinator
  #emitFrame
  #pendingConfirm = null

  constructor({ coordinator = new DuplexCoordinator(), onFrame = () => {} } = {}) {
    this.#coordinator = coordinator
    this.#emitFrame = onFrame
  }

  get coordinator() {
    return this.#coordinator
  }

  #send(type, payload) {
    const line = encodeDuplexFrame(type, payload)
    this.#emitFrame(line, { type, payload })
    return line
  }

  /** Issue a high-risk voice confirmation challenge (requires explicit phrase + optional entity disambiguation). */
  requestConfirmation({ actionId, expectedPhrase = '确认执行', spokenEntity = null, candidates = null }) {
    if (spokenEntity !== null && Array.isArray(candidates)) {
      const entityCheck = detectAmbiguousEntityMatch(spokenEntity, candidates)
      if (entityCheck.status === 'ambiguous') {
        return {
          ok: false,
          reason: 'ambiguous_entity',
          candidates: entityCheck.matches.map((c) => ({ id: c.id, name: c.name })),
        }
      }
      if (entityCheck.status === 'none') {
        return { ok: false, reason: 'entity_not_found', candidates: [] }
      }
    }
    this.#pendingConfirm = { actionId: String(actionId), expectedPhrase: String(expectedPhrase) }
    this.#send(DUPLEX_FRAME_TYPES.CONFIRM_CHALLENGE, {
      actionId: this.#pendingConfirm.actionId,
      expectedPhrase: this.#pendingConfirm.expectedPhrase,
    })
    return { ok: true, actionId: this.#pendingConfirm.actionId }
  }

  /** Process one inbound NDJSON frame line. */
  handleLine(line) {
    const decoded = decodeDuplexFrame(line)
    if (!decoded.ok) return decoded
    const { type, payload } = decoded.frame

    if (type === DUPLEX_FRAME_TYPES.BARGE_IN_DETECTED || type === DUPLEX_FRAME_TYPES.AUDIO_INPUT) {
      const res = this.#coordinator.handleBargeIn(payload.text ?? '', {
        playedChars: payload.playedChars ?? 0,
        targetTaskId: payload.targetTaskId ?? null,
      })
      if (res.playbackTruncated) {
        this.#send(DUPLEX_FRAME_TYPES.PLAYBACK_TRUNCATED, res.playbackTruncated)
      }
      if (res.intent === BARGE_IN_INTENTS.SOFT_STEER) {
        for (const taskId of res.tasksAffected) {
          this.#send(DUPLEX_FRAME_TYPES.TASK_STEERED, { taskId, hint: String(payload.text ?? '') })
        }
      } else if (res.intent === BARGE_IN_INTENTS.HARD_CANCEL) {
        for (const taskId of res.tasksAffected) {
          this.#send(DUPLEX_FRAME_TYPES.TASK_CANCELLED, { taskId, reason: 'barge_in.hard_cancel' })
        }
      }
      return { ok: true, result: res }
    }

    if (type === DUPLEX_FRAME_TYPES.CONFIRM_RESPONSE) {
      if (!this.#pendingConfirm || payload.actionId !== this.#pendingConfirm.actionId) {
        return { ok: false, reason: 'no_matching_confirmation' }
      }
      const valid = isValidVoiceConfirmation(payload.text, this.#pendingConfirm.expectedPhrase)
      if (!valid) {
        return { ok: false, reason: 'invalid_voice_confirmation' }
      }
      const confirmed = this.#pendingConfirm
      this.#pendingConfirm = null
      return { ok: true, confirmedActionId: confirmed.actionId }
    }

    if (type === DUPLEX_FRAME_TYPES.TASK_COMMITTED) {
      const verdict = this.#coordinator.validateToken(payload.fencingToken)
      if (!verdict.ok) return { ok: false, reason: verdict.reason }
      return { ok: true, committedTaskId: payload.fencingToken.taskId }
    }

    return { ok: true, ignored: true }
  }
}
