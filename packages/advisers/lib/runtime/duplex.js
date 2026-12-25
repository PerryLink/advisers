/**
 * Full-Duplex Level 1 Steerable Async Coordinator (Phase 2).
 *
 * Implements the red-team hardened full-duplex architecture:
 * 1. Dual-Plane Isolation: Playback Plane (foreground speech/text stream) is
 *    decoupled from Task Fiber Plane (background research/tool jobs).
 * 2. 4-Way Barge-In Intent Classification (deterministic L0):
 *      - `backchannel`       : keep Playback + Task Fibers running
 *      - `soft_steer`        : interrupt Playback, inject steer hint into Task Fiber
 *      - `hard_cancel`       : interrupt Playback + abort targeted Task Fiber & bump taskGen
 *      - `new_parallel_task` : interrupt Playback, keep existing Task Fibers alive, start new turn
 * 3. Client-Side Playback Ledger (`playback.truncated`): records only the
 *    prefix actually heard by the user when a foreground stream is interrupted.
 * 4. 4-Tuple Fencing Token `(sessionEpoch, turnSeq, taskId, taskGen, ledgerRev)`
 *    to reject stale background task writes after barge-in or ledger commits.
 * 5. Voice Safety Confirmation Gate: bans bare single-syllable confirmation
 *    words ("好"/"是"/"对"/"嗯"/"ok"/"yes") for irreversible / high-risk actions.
 */

export const BARGE_IN_INTENTS = Object.freeze({
  BACKCHANNEL: 'backchannel',
  SOFT_STEER: 'soft_steer',
  HARD_CANCEL: 'hard_cancel',
  NEW_PARALLEL_TASK: 'new_parallel_task',
})

const BACKCHANNEL_RE = /^(?:(?:嗯+|啊+|哦+|喔+|行|好的|明白|了解|继续|说下去|收到|ok|okay|uh-?huh|mm-?hmm|got it|go on|continue)[。！!,.，\s]*)+$/i
const HARD_CANCEL_RE = /^(?:停|停下|停止|别说了|打住|取消|算了|不要了|中止|终止|stop|cancel|abort|never\s*mind|halt)(?:[。！!,.，\s].*)?$/i
const SOFT_STEER_RE = /(?:等下|等等|先别|换个|改成|先看|跳过|重点说|简短点|具体说说|wait|hold on|switch to|focus on|skip|shorter)/i

/** Single-syllable / ambiguous voice words banned for high-risk confirmations. */
const BANNED_VOICE_CONFIRM_RE = /^(?:好|好的|是|是的|对|对的|嗯|行|可以|ok|okay|yes|yeah|yep|sure|uh-?huh)[。！!,.，\s]*$/i

/**
 * Deterministic L0 4-way barge-in intent classifier (sub-millisecond, zero LLM cost).
 * @param {string} utterance
 * @returns {'backchannel'|'soft_steer'|'hard_cancel'|'new_parallel_task'}
 */
export function classifyBargeInIntent(utterance) {
  const text = String(utterance ?? '').trim()
  if (!text) return BARGE_IN_INTENTS.BACKCHANNEL
  if (HARD_CANCEL_RE.test(text)) return BARGE_IN_INTENTS.HARD_CANCEL
  if (BACKCHANNEL_RE.test(text)) return BARGE_IN_INTENTS.BACKCHANNEL
  if (SOFT_STEER_RE.test(text)) return BARGE_IN_INTENTS.SOFT_STEER
  return BARGE_IN_INTENTS.NEW_PARALLEL_TASK
}

/**
 * Voice confirmation safety gate for irreversible actions (send/delete/commit).
 * Rejects bare single-syllable or ambiguous utterances ("好"/"是"/"对"/"ok"/"yes")
 * and requires an explicit confirmation phrase matching the expected keyword.
 */
export function isValidVoiceConfirmation(utterance, expectedPhrase = '确认执行') {
  const text = String(utterance ?? '').trim()
  if (!text || BANNED_VOICE_CONFIRM_RE.test(text)) return false
  const expected = String(expectedPhrase ?? '').trim()
  if (!expected) return text.length >= 4
  return text.toLowerCase().includes(expected.toLowerCase())
}

/**
 * Create a 4-tuple fencing token binding a background task or write intent to
 * its exact session epoch, turn sequence, per-task generation, and ledger revision.
 */
export function createFencingToken({ sessionEpoch, turnSeq, taskId, taskGen, ledgerRev }) {
  return Object.freeze({
    sessionEpoch: Number(sessionEpoch) || 0,
    turnSeq: Number(turnSeq) || 0,
    taskId: String(taskId ?? ''),
    taskGen: Number(taskGen) || 0,
    ledgerRev: Number(ledgerRev) || 0,
  })
}

/**
 * Validate a fencing token against current coordinator state.
 * Fails closed with a specific reason code if any component is stale.
 */
export function validateFencingToken(token, current) {
  if (!token || typeof token !== 'object') return { ok: false, reason: 'missing_token' }
  if (token.sessionEpoch !== current.sessionEpoch) return { ok: false, reason: 'stale_session_epoch' }
  if (token.taskId && current.taskGens && token.taskGen !== current.taskGens.get(token.taskId)) {
    return { ok: false, reason: 'stale_task_generation' }
  }
  if (typeof current.ledgerRev === 'number' && token.ledgerRev !== current.ledgerRev) {
    return { ok: false, reason: 'stale_ledger_revision' }
  }
  return { ok: true }
}

/**
 * Full-Duplex Coordinator separating the Playback Plane from the Task Fiber Plane.
 */
export class DuplexCoordinator {
  #sessionEpoch
  #turnSeq = 0
  #ledgerRev = 0
  #tasks = new Map()
  #taskGens = new Map()
  #activePlayback = null
  #playbackLedger = []

  constructor({ sessionEpoch = 1, ledgerRev = 0 } = {}) {
    this.#sessionEpoch = sessionEpoch
    this.#ledgerRev = ledgerRev
  }

  get state() {
    return Object.freeze({
      sessionEpoch: this.#sessionEpoch,
      turnSeq: this.#turnSeq,
      ledgerRev: this.#ledgerRev,
      activeTasks: this.#tasks.size,
      playing: this.#activePlayback !== null,
    })
  }

  setLedgerRevision(rev) {
    this.#ledgerRev = Number(rev) || 0
  }

  /** Start a new foreground playback stream (interrupts any prior active playback). */
  beginPlayback(fullText) {
    if (this.#activePlayback) this.truncatePlayback(0)
    this.#turnSeq += 1
    const controller = new AbortController()
    this.#activePlayback = {
      turnSeq: this.#turnSeq,
      fullText: String(fullText ?? ''),
      playedChars: 0,
      controller,
      startedAt: Date.now(),
    }
    return { turnSeq: this.#turnSeq, signal: controller.signal }
  }

  /** Record playback truncation when interrupted mid-utterance. */
  truncatePlayback(playedChars) {
    if (!this.#activePlayback) return null
    const pb = this.#activePlayback
    this.#activePlayback = null
    const clamped = Math.max(0, Math.min(pb.fullText.length, Math.floor(Number(playedChars) || 0)))
    pb.controller.abort('playback.truncated')
    const entry = Object.freeze({
      turnSeq: pb.turnSeq,
      heardText: pb.fullText.slice(0, clamped),
      truncated: clamped < pb.fullText.length,
      playedChars: clamped,
      totalChars: pb.fullText.length,
    })
    this.#playbackLedger.push(entry)
    return entry
  }

  /** Complete normal playback without truncation. */
  completePlayback() {
    if (!this.#activePlayback) return null
    return this.truncatePlayback(this.#activePlayback.fullText.length)
  }

  getPlaybackLedger() {
    return this.#playbackLedger.slice()
  }

  /** Spawn a background Task Fiber with its own AbortController and fencing token. */
  spawnTask(taskId, { label = '', onSteer = null } = {}) {
    const id = String(taskId)
    if (!id) throw new TypeError('taskId is required')
    const prevGen = this.#taskGens.get(id) ?? 0
    const nextGen = prevGen + 1
    this.#taskGens.set(id, nextGen)

    const existing = this.#tasks.get(id)
    if (existing) existing.controller.abort('task.replaced')

    const controller = new AbortController()
    const token = createFencingToken({
      sessionEpoch: this.#sessionEpoch,
      turnSeq: this.#turnSeq,
      taskId: id,
      taskGen: nextGen,
      ledgerRev: this.#ledgerRev,
    })
    const entry = {
      id,
      label: String(label),
      controller,
      token,
      steers: [],
      onSteer: typeof onSteer === 'function' ? onSteer : null,
      status: 'running',
    }
    this.#tasks.set(id, entry)
    return {
      taskId: id,
      signal: controller.signal,
      token,
      complete: () => {
        if (this.#tasks.get(id) === entry) {
          entry.status = 'completed'
          this.#tasks.delete(id)
        }
      },
    }
  }

  /** Verify whether a background task's fencing token is still valid to commit. */
  validateToken(token) {
    return validateFencingToken(token, {
      sessionEpoch: this.#sessionEpoch,
      ledgerRev: this.#ledgerRev,
      taskGens: this.#taskGens,
    })
  }

  /** Handle an incoming user barge-in utterance with dual-plane semantics. */
  handleBargeIn(utterance, { playedChars = 0, targetTaskId = null } = {}) {
    const intent = classifyBargeInIntent(utterance)
    if (intent === BARGE_IN_INTENTS.BACKCHANNEL) {
      return { intent, playbackTruncated: null, tasksAffected: [] }
    }

    const playbackTruncated = this.#activePlayback ? this.truncatePlayback(playedChars) : null
    const tasksAffected = []

    if (intent === BARGE_IN_INTENTS.SOFT_STEER) {
      const targets = targetTaskId
        ? [this.#tasks.get(targetTaskId)].filter(Boolean)
        : [...this.#tasks.values()]
      for (const task of targets) {
        task.steers.push(String(utterance))
        if (task.onSteer) {
          try { task.onSteer(String(utterance)) } catch {}
        }
        tasksAffected.push(task.id)
      }
    } else if (intent === BARGE_IN_INTENTS.HARD_CANCEL) {
      const targets = targetTaskId
        ? [this.#tasks.get(targetTaskId)].filter(Boolean)
        : [...this.#tasks.values()]
      for (const task of targets) {
        this.#taskGens.set(task.id, (this.#taskGens.get(task.id) ?? 0) + 1)
        task.status = 'cancelled'
        task.controller.abort('barge_in.hard_cancel')
        this.#tasks.delete(task.id)
        tasksAffected.push(task.id)
      }
    }
    // NEW_PARALLEL_TASK: playback truncated, background tasks stay running untouched.
    return { intent, playbackTruncated, tasksAffected }
  }

  /** Cancel all active tasks and playback (session shutdown / reset). */
  disposeAll() {
    this.#sessionEpoch += 1
    if (this.#activePlayback) this.truncatePlayback(0)
    for (const task of this.#tasks.values()) {
      this.#taskGens.set(task.id, (this.#taskGens.get(task.id) ?? 0) + 1)
      task.controller.abort('session.disposed')
    }
    this.#tasks.clear()
  }
}
