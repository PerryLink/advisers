/**
 * Shared contract for operator-recorded delivery acceptance (schema v23).
 *
 * One source of truth for the accepted methods, input caps and single-line /
 * absolute-path rules used by:
 * - `lib/delivery-accept.js` (CLI writes the four v23 delivery columns),
 * - `lib/evidence.js` (receipt manifest `deliveries[].acceptance`), and
 * - `lib/receipt-verify.js` (offline manifest validation).
 *
 * The browser verifier in `lib/receipt-verify-html.js` is self-contained and
 * mirrors these constants; parity tests pin the shared behaviour. This module
 * has no imports and no side effects. It is NOT a signature, timestamp or
 * proof-of-receipt contract: acceptance is an operator-entered record.
 */

/** How acceptance evidence was supplied (operator self-reported, never verified). */
export const DELIVERY_ACCEPT_METHODS = Object.freeze(['email', 'scan', 'quote', 'manual'])

/** Input caps (Unicode code points for text fields). */
export const DELIVERY_ACCEPT_LIMITS = Object.freeze({
  deliveryId: 200,
  acceptedBy: 200,
  evidenceRef: 500,
  listLimit: 50,
  maxListLimit: 500,
})

/** Evidence references must not be absolute local file paths. */
export const ACCEPTANCE_ABSOLUTE_PATH_RE = /^(?:[A-Za-z]:[\\/]|\/|\\\\)/

/** Single-line text: reject C0/C1 controls and Unicode line separators. */
export const ACCEPTANCE_CONTROL_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/

/** Count Unicode code points (matches delivery-accept.js input caps). */
export function acceptanceCodePointLength(text) {
  return Array.from(String(text)).length
}
