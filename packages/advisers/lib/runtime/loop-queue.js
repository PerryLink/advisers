/**
 * Full-Duplex Agent Loop Queue & Concurrent Tool Batch Scheduler (P0 + P2).
 *
 * Synthesizes battle-tested patterns from:
 * - `pi-agent-core`: dual-priority `steering` (next-step) vs `followUp` (next-turn)
 *   message queues with `all` / `one-at-a-time` delivery modes.
 * - `deepseek-harness` (`dsh-agent-loop`, Discussions #6451 & #10112):
 *   - Mandatory `source` metadata on every queued message to prevent undefined-source crashes.
 *   - Strict non-reentrant enqueue (listeners notified asynchronously, never re-entering loop).
 *   - Read-only parallel tool dispatch with exclusive write barriers, preserving model order.
 *   - Cooperative steering interruption of slow tools after a grace period (`steerGraceMs`),
 *     failing closed with `TOOL_INTERRUPTED_BY_STEERING` so the model knows outcome is unknown.
 */

export const DEFAULT_READ_ONLY_TOOLS = Object.freeze(new Set([
  'file_read',
  'file_list',
  'office_read',
  'office_check',
  'search_memory',
  'search_turns',
  'routine_view',
]))

function normalizeSource(source) {
  if (source && typeof source === 'object' && typeof source.kind === 'string' && source.kind.trim()) {
    return Object.freeze({
      kind: source.kind.trim(),
      channel: typeof source.channel === 'string' ? source.channel : 'local',
      timestamp: Number.isFinite(source.timestamp) ? source.timestamp : Date.now(),
    })
  }
  return Object.freeze({
    kind: typeof source === 'string' && source.trim() ? source.trim() : 'user',
    channel: 'local',
    timestamp: Date.now(),
  })
}

/**
 * Create a dual-priority steering / follow-up queue for `runAgent()`.
 *
 * - `steer()` delivers at the next step boundary (after current tool batch, before next LLM call)
 *   and cooperatively signals any slow in-flight tools past `steerGraceMs`.
 * - `followUp()` delivers only when the model emits no tool calls and the steering queue is empty.
 */
export function createLoopQueue({ steeringMode = 'all', maxQueueSize = 64 } = {}) {
  const defaultMode = steeringMode === 'one-at-a-time' ? 'one-at-a-time' : 'all'
  const cap = Math.max(1, Math.min(512, Math.floor(Number(maxQueueSize) || 64)))
  const steering = []
  const followUps = []
  const steerListeners = new Set()
  let seq = 0
  let steeringVersion = 0

  function makeEntry(content, options = {}) {
    const text = String(content ?? '').trim()
    if (!text) return null
    seq += 1
    return Object.freeze({
      id: seq,
      role: 'user',
      content: text,
      source: normalizeSource(options.source),
      deliveryMode: options.deliveryMode === 'one-at-a-time' || options.deliveryMode === 'all'
        ? options.deliveryMode
        : defaultMode,
    })
  }

  return {
    /** Enqueue a high-priority steering message (pure enqueue; notifies listeners via microtask). */
    steer(content, options = {}) {
      const entry = makeEntry(content, options)
      if (!entry) return null
      if (steering.length >= cap) steering.shift()
      steering.push(entry)
      steeringVersion += 1
      if (steerListeners.size > 0) {
        const snapshot = [...steerListeners]
        queueMicrotask(() => {
          for (const listener of snapshot) {
            try { listener(entry) } catch {}
          }
        })
      }
      return entry
    },

    /** Enqueue a FIFO follow-up message (runs after current turn settles; never interrupts tools). */
    followUp(content, options = {}) {
      const entry = makeEntry(content, options)
      if (!entry) return null
      if (followUps.length >= cap) followUps.shift()
      followUps.push(entry)
      return entry
    },

    /** Drain pending steering messages according to `mode` ('all' | 'one-at-a-time'). */
    drainSteering({ mode } = {}) {
      if (steering.length === 0) return []
      const effectiveMode = mode || steering[0].deliveryMode || defaultMode
      if (effectiveMode === 'one-at-a-time') return [steering.shift()]
      return steering.splice(0, steering.length)
    },

    /** Pop the next FIFO follow-up message (returns [] if empty). */
    drainFollowUp({ mode = 'one-at-a-time' } = {}) {
      if (followUps.length === 0) return []
      if (mode === 'all') return followUps.splice(0, followUps.length)
      return [followUps.shift()]
    },

    hasSteering() {
      return steering.length > 0
    },

    hasFollowUp() {
      return followUps.length > 0
    },

    get steeringVersion() {
      return steeringVersion
    },

    /** Subscribe to steering arrivals; returns an unsubscribe function. */
    onSteer(listener) {
      if (typeof listener !== 'function') return () => {}
      steerListeners.add(listener)
      return () => { steerListeners.delete(listener) }
    },

    stats() {
      return Object.freeze({
        steeringPending: steering.length,
        followUpPending: followUps.length,
        steeringVersion,
      })
    },

    clear() {
      steering.length = 0
      followUps.length = 0
    },
  }
}

/**
 * Partition a batch of tool calls into contiguous read-only parallel runs and
 * single-call exclusive write barriers while preserving exact model call order.
 */
export function partitionToolBatch(calls, readOnlyTools = DEFAULT_READ_ONLY_TOOLS) {
  const list = Array.isArray(calls) ? calls : []
  const segments = []
  let currentReadRun = null

  for (let index = 0; index < list.length; index += 1) {
    const call = list[index]
    const name = call?.function?.name ?? call?.name ?? ''
    const isReadOnly = readOnlyTools.has(name)
    if (isReadOnly) {
      if (!currentReadRun) {
        currentReadRun = { mode: 'parallel', items: [] }
        segments.push(currentReadRun)
      }
      currentReadRun.items.push({ index, call })
    } else {
      currentReadRun = null
      segments.push({ mode: 'exclusive', items: [{ index, call }] })
    }
  }
  return segments
}

/**
 * Execute one tool call with cooperative outer-signal + steering-grace abort.
 */
async function executeWithCooperativeSignal(item, executor, { signal, loopQueue, steerGraceMs }) {
  if (signal?.aborted) {
    return {
      index: item.index,
      call: item.call,
      payload: {
        ok: false,
        interrupted: true,
        code: 'TOOL_SKIPPED_ABORTED',
        error: 'Tool skipped because turn was aborted.',
      },
    }
  }

  const controller = new AbortController()
  const startedAt = Date.now()
  let graceTimer = null
  let interruptedBySteering = false

  const abortFromOuter = () => {
    if (!controller.signal.aborted) {
      controller.abort(signal.reason ?? 'turn.aborted')
    }
  }
  if (signal) {
    signal.addEventListener('abort', abortFromOuter, { once: true })
  }

  const scheduleSteerAbort = (entry) => {
    if (controller.signal.aborted || graceTimer !== null) return
    const elapsed = Date.now() - startedAt
    const waitMs = Math.max(0, steerGraceMs - elapsed)
    const trigger = () => {
      graceTimer = null
      if (!controller.signal.aborted) {
        interruptedBySteering = true
        const reasonText = entry?.content ? `: ${String(entry.content).slice(0, 80)}` : ''
        controller.abort(`TOOL_INTERRUPTED_BY_STEERING${reasonText}`)
      }
    }
    if (waitMs === 0) trigger()
    else {
      graceTimer = setTimeout(trigger, waitMs)
      graceTimer.unref?.()
    }
  }

  const unsubSteer = loopQueue?.onSteer ? loopQueue.onSteer(scheduleSteerAbort) : () => {}
  // If steering already arrived before this tool started, schedule grace abort immediately.
  if (loopQueue?.hasSteering?.()) {
    scheduleSteerAbort(null)
  }

  try {
    const payload = await executor(item.call, { signal: controller.signal, index: item.index })
    return { index: item.index, call: item.call, payload }
  } catch (error) {
    if (interruptedBySteering) {
      return {
        index: item.index,
        call: item.call,
        payload: {
          ok: false,
          interrupted: true,
          code: 'TOOL_INTERRUPTED_BY_STEERING',
          error: 'Tool interrupted by user steering; outcome is unknown.',
        },
      }
    }
    if (signal?.aborted) {
      return {
        index: item.index,
        call: item.call,
        payload: {
          ok: false,
          interrupted: true,
          code: 'TOOL_INTERRUPTED_ABORTED',
          error: 'Tool interrupted because turn was cancelled.',
        },
      }
    }
    return {
      index: item.index,
      call: item.call,
      payload: {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
    }
  } finally {
    if (graceTimer !== null) clearTimeout(graceTimer)
    unsubSteer()
    if (signal) signal.removeEventListener('abort', abortFromOuter)
  }
}

/**
 * Run a batch of tool calls with read-only concurrency, exclusive write barriers,
 * cooperative steering interruption, and strict model-declaration result ordering.
 */
export async function scheduleToolBatch(calls, executor, {
  maxParallel = 4,
  readOnlyTools = DEFAULT_READ_ONLY_TOOLS,
  signal = null,
  loopQueue = null,
  steerGraceMs = 250,
} = {}) {
  const list = Array.isArray(calls) ? calls : []
  if (list.length === 0) return []
  const concurrency = Math.max(1, Math.min(16, Math.floor(Number(maxParallel) || 4)))
  const graceMs = Math.max(0, Math.floor(Number(steerGraceMs) || 0))
  const segments = partitionToolBatch(list, readOnlyTools)
  const results = new Array(list.length)

  for (const segment of segments) {
    if (segment.mode === 'exclusive' || concurrency === 1 || segment.items.length === 1) {
      for (const item of segment.items) {
        const res = await executeWithCooperativeSignal(item, executor, {
          signal,
          loopQueue,
          steerGraceMs: graceMs,
        })
        results[res.index] = res
        // If the executor signaled an early-return sentinel (e.g. write confirmation declined), stop batch.
        if (res.payload && res.payload.__earlyReturn) {
          return results.filter(Boolean)
        }
      }
    } else {
      // Bounded parallel pool for read-only segment
      let cursor = 0
      const workers = Array.from({ length: Math.min(concurrency, segment.items.length) }, async () => {
        while (cursor < segment.items.length) {
          const item = segment.items[cursor]
          cursor += 1
          const res = await executeWithCooperativeSignal(item, executor, {
            signal,
            loopQueue,
            steerGraceMs: graceMs,
          })
          results[res.index] = res
        }
      })
      await Promise.all(workers)
    }
  }

  return results
}
