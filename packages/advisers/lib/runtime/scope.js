/**
 * Native Node.js 22.16+ runtime primitives for Advisers (Phase 2).
 *
 * Zero external dependencies and zero Cordis coupling:
 * - `ReadScope` (`AsyncLocalStorage`) propagates request metadata, clearance,
 *   AbortSignal, and fencing tokens across async boundaries.
 * - `DisposableStack` executes async cleanup callbacks strictly in serial LIFO
 *   order (avoiding `Promise.all` disposer races and Node 24-only native
 *   `AsyncDisposableStack`), aggregating errors without skipping later disposers.
 * - `GatePipeline` runs an immutable-order async gate chain fail-closed:
 *   if any gate returns without calling `next()` and without returning an
 *   explicit decision, the pipeline fails closed with `E_GATE_SHORT_CIRCUIT`.
 * - `linkAbortSignals` combines caller AbortSignals with an optional timeout
 *   using native `AbortSignal.any()` and `AbortSignal.timeout()`.
 */
import { AsyncLocalStorage } from 'node:async_hooks'

const scopeStorage = new AsyncLocalStorage()

export const ReadScope = Object.freeze({
  /** Run `fn` inside a frozen scope inherited across async calls. */
  run(context, fn) {
    const parent = scopeStorage.getStore()
    const merged = Object.freeze({ ...(parent ?? {}), ...(context ?? {}) })
    return scopeStorage.run(merged, fn)
  },
  /** Current scope or null when outside a ReadScope. */
  current() {
    return scopeStorage.getStore() ?? null
  },
  /** Current AbortSignal if bound in scope, otherwise undefined. */
  signal() {
    return scopeStorage.getStore()?.signal
  },
})

/**
 * Serial LIFO async cleanup stack.
 * Guarantees inner resources (e.g. active SQLite statements / transactions)
 * finish closing before outer resources (e.g. file handles / temp dirs).
 */
export class DisposableStack {
  #disposers = []
  #disposed = false

  get disposed() {
    return this.#disposed
  }

  get size() {
    return this.#disposers.length
  }

  /** Register a sync or async cleanup callback. Throws if already disposed. */
  defer(fn) {
    if (typeof fn !== 'function') throw new TypeError('disposer must be a function')
    if (this.#disposed) throw new Error('DisposableStack is already disposed')
    this.#disposers.push(fn)
    return this
  }

  /** Run all registered disposers in strict serial LIFO order. Idempotent. */
  async dispose() {
    if (this.#disposed) return
    this.#disposed = true
    const errors = []
    for (let i = this.#disposers.length - 1; i >= 0; i -= 1) {
      try {
        await this.#disposers[i]()
      } catch (error) {
        errors.push(error)
      }
    }
    this.#disposers.length = 0
    if (errors.length === 1) throw errors[0]
    if (errors.length > 1) {
      throw new AggregateError(errors, `${errors.length} disposer(s) failed during LIFO cleanup`)
    }
  }
}

/**
 * Immutable-order async gate pipeline (fail-closed).
 * Each gate has signature `(input, next) => Promise<decision> | decision`.
 * Returning an explicit decision (`{ kind: 'deny' | 'allow' | 'confirm', ... }`)
 * short-circuits cleanly; returning `undefined` without calling `next()` fails
 * closed with `E_GATE_SHORT_CIRCUIT` so a buggy gate can never silently allow.
 */
export function createGatePipeline(gates = []) {
  const list = Object.freeze(gates.slice())
  for (const gate of list) {
    if (typeof gate !== 'function') throw new TypeError('every gate must be a function')
  }
  return Object.freeze({
    size: list.length,
    async run(input, terminal = async () => ({ kind: 'allow' })) {
      let index = -1
      const dispatch = async (i) => {
        if (i <= index) {
          const err = new Error('gate called next() multiple times')
          err.code = 'E_GATE_DOUBLE_NEXT'
          throw err
        }
        index = i
        if (i >= list.length) return terminal(input)
        let nextCalled = false
        const result = await list[i](input, () => {
          nextCalled = true
          return dispatch(i + 1)
        })
        if (result !== undefined) return result
        if (!nextCalled) {
          const err = new Error(`gate at index ${i} returned undefined without calling next()`)
          err.code = 'E_GATE_SHORT_CIRCUIT'
          throw err
        }
        return result
      }
      return dispatch(0)
    },
  })
}

/** Combine multiple optional AbortSignals and an optional timeoutMs into one signal. */
export function linkAbortSignals(signals = [], timeoutMs = null) {
  const active = []
  for (const sig of Array.isArray(signals) ? signals : [signals]) {
    if (sig && typeof sig.aborted === 'boolean') active.push(sig)
  }
  if (typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0) {
    active.push(AbortSignal.timeout(Math.floor(timeoutMs)))
  }
  if (active.length === 0) return new AbortController().signal
  if (active.length === 1) return active[0]
  return AbortSignal.any(active)
}
