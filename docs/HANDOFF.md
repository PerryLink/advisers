# Handoff (0.6.0)

Status: **0.6.0 feature (released; unchanged in 0.7.0).** Handoffs are continuation
objects stored in the local SQLite ledger (schema v23 tables `handoffs` and
`handoff_claims`). They are **not** a new agent loop, not an authorization grant
and not an MCP/DSH tool: 0.6.0 shipped the CLI only, and the MCP surface stays at
8 tools / 5 resources (0.7.0 adds no MCP/DSH tool; receipt-pack acceptance is a
separate CLI/local surface).

> **A claim is a read receipt, not permission to act.** Every JSON result carries
> `confersExecutionAuthority: false`. Claiming a handoff changes no commitments,
> facts, preferences, schedules or clearance; it never causes mail to be sent,
> money to move, or files to be written.

## Commands

```sh
advisers handoff create --summary "给下一位接续者的摘要" \
  --completed "已完成的事" --open "未完成的事" --decisions "已定的事" \
  --failed "试过但失败的事" --constraints "限制" --next "下一步" \
  [--expires 24h|<ISO>] [--matter <matter-id>] [--json]

advisers handoff ls [--all] [--limit 1..100] [--json]
advisers handoff show <hd-id> [--json]
advisers handoff claim <hd-id> [--claimant <name>] [--request-id <id>] [--json]
advisers handoff cancel <hd-id> [--json]
```

- `create`: seven sections (`summary` required; each array at most 20 items of
  at most 500 characters; summary at most 2000 characters). `--expires` accepts
  a duration from 5m to 7d (default 24h) or an ISO instant in that window.
  The text passes the same local content-safety input scan as capture; a blocked
  text is rejected before any row or audit write. Matter secrecy and client
  default secrecy are inherited (only raised, never lowered).
- `ls`: metadata only (id/status/expiresAt/matterId), newest first; default
  hides terminal rows, `--all` shows them; `truncated` is set when more rows exist.
  `protectedExcluded` counts rows hidden by the CLI's local clearance (3).
- `show`: full seven sections plus `warnings` (`expired`/`claimed`/`cancelled`).
  Expiry is computed on read; show/ls do not rewrite the row.
- `claim`: one-time. With the same `--request-id` a retry returns the original
  receipt with `deduped: true` and writes no second audit row. A different or
  missing request id after a claim fails with `E_HANDOFF_CLAIMED`; expired rows
  fail with `E_HANDOFF_EXPIRED` (claim may persist `expired` plus a
  `handoff.expire` audit row); cancelled rows fail with `E_HANDOFF_CANCELLED`.
  A successful claim returns `claim`, `receipt` (includes `payloadSha256` and
  `receiptSha256`) and `content`.
- `cancel`: only an active handoff can be cancelled; terminal rows fail with
  `E_HANDOFF_INVALID`. Cancellation is a status change, not a delete.

## JSON shapes

```json
{
  "ok": true,
  "command": "handoff create",
  "handoff": { "id": "hd_…", "status": "active", "expiresAt": "…", "summary": "…", "completed": [], "openTasks": [], "decisions": [], "failedAttempts": [], "constraints": [], "nextSteps": [] },
  "confersExecutionAuthority": false,
  "note": "A handoff claim is a read receipt, not permission to act: …"
}
```

The other commands use `command` values `handoff ls`, `handoff show`,
`handoff claim` and `handoff cancel`. Success payloads are additive; error
envelopes are the standard CLI v1 `{error:{code,message,hint?}}` envelope.
New error codes (registered in 0.6.0): `E_HANDOFF_INVALID`,
`E_HANDOFF_NOT_FOUND`, `E_HANDOFF_LIMIT`, `E_HANDOFF_EXPIRED`,
`E_HANDOFF_CLAIMED`, `E_HANDOFF_CANCELLED`. A missing v23 table fails closed
with `E_SCHEMA_STALE`.

## Privacy, audit and limits

- Audit actions: `handoff.create`, `handoff.claim`, `handoff.cancel`,
  `handoff.expire`; the audit reason contains ids/counts/claim id only — never
  the summary, array content, claimant or request id. Claim/cancel/expire audit
  rows are written in the same transaction and roll back with it.
- Handoffs are plaintext in the local SQLite ledger (use the vault or an encrypted
  device if at-rest confidentiality is required); the encrypted whole-home bundle
  is a transport feature, not at-rest encryption.
- No MCP/DSH tool is added for handoffs in 0.6.0. MCP write/claim surfaces remain
  an owner decision (D9); if added later they must run at clearance 0 and still
  return `confersExecutionAuthority:false`.
- The local CLI uses clearance 3 (owner). There is no remote/agent HTTP surface.
- Expiry is a local-clock policy, not an external attestation or trusted timestamp.

See [ENCRYPTED-HANDOFF.md](ENCRYPTED-HANDOFF.md) for the older encrypted
whole-home export (a different feature). Related: [CLI-JSON.md](CLI-JSON.md),
[SECURITY.md](SECURITY.md), [AUDIT-2026-11-22.md](AUDIT-2026-11-22.md).
