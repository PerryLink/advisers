/**
 * Closed CLI exit-code contract map for extracted command modules (Phase 2).
 *
 * Mirrors frozen `contracts/exit-codes@1` and `lib/error-codes.js`:
 *   - 0 : success
 *   - 1 : usage, policy, runtime, store, or general failure
 *   - 3 : TOS-required block (derived from `ERROR_CODES` entries with `exit === 3`)
 *
 * Extracted command modules must return or resolve through `EXIT_CODES` so the
 * CLI never accidentally leaks non-contract exit codes or drifts from the
 * error-code registry.
 */
import { ERROR_CODES } from '../error-codes.js'

export const EXIT_CODES = Object.freeze({
  OK: 0,
  ERROR: 1,
  BLOCKED: 3,
})

const ALLOWED_EXIT_CODES = new Set([EXIT_CODES.OK, EXIT_CODES.ERROR, EXIT_CODES.BLOCKED])

/**
 * Map a numeric code or error object to a closed `{0, 1, 3}` CLI exit code.
 * @param {number | { exit?: number, exitCode?: number, code?: string } | null | undefined} input
 * @returns {0 | 1 | 3}
 */
export function resolveExitCode(input) {
  if (input === null || input === undefined) return EXIT_CODES.OK
  if (typeof input === 'number') {
    return ALLOWED_EXIT_CODES.has(input) ? input : EXIT_CODES.ERROR
  }
  if (typeof input === 'object') {
    const explicit = input.exit ?? input.exitCode
    if (typeof explicit === 'number' && ALLOWED_EXIT_CODES.has(explicit)) return explicit
    if (typeof input.code === 'string') {
      const registeredExit = ERROR_CODES[input.code]?.exit
      if (typeof registeredExit === 'number' && ALLOWED_EXIT_CODES.has(registeredExit)) {
        return registeredExit
      }
    }
    return EXIT_CODES.ERROR
  }
  return EXIT_CODES.ERROR
}
