# Advisers

**A verifiable delivery & commitment layer for independent consultants — local ledgers, offline-verifiable receipts, portable by design.**

> **Notice** — Advisers is a local-first work assistant, not a companion, lawyer, doctor
> or financial adviser; AI output can be wrong. Illegal, infringing, fraudulent,
> harassing or forged use is prohibited; label AI-generated content as required; minors
> need guardian consent. The software is **source-available, not open source**
> (PolyForm Noncommercial 1.0.0; paid client work needs a separate written commercial
> licence); docs, data and design are CC BY-NC-SA 4.0. Read the
> [Terms of Service](docs/TOS.md) (v2026.11.4), [Disclaimer](docs/DISCLAIMER.md),
> [Safety](docs/SAFETY.md), [Privacy](docs/PRIVACY.md) and [LICENSING.md](LICENSING.md)
> before use. The local database is **not encrypted by default** (DeepSeek is the
> default model provider; see the Privacy notice for the full egress list).

Advisers is not another chat window. It is a local-first ledger for independent
consultants: deterministic Office deliverables, evidence traceback and
offline-verifiable receipts over three ledgers:

- **user ledger** — who you are, preferences, boundaries, evidence;
- **commitment ledger** — who owes whom, due dates, external proof;
- **routine ledger** — how this kind of work is done here; routine changes can be reviewed as diffs before approval.

The core is standalone (no cordis dependency). The DSH bundle is a thin,
cordis-compatible host adapter (six tools: `advisers_brief`, `advisers_office`,
`advisers_today`, `advisers_who`, `advisers_evidence`, `advisers_clients`), not a
feature-complete second product:

Last verified on DeepSeek Harness `dsh-v0.3.0-rc.1` (2026-12-12).

| Package | Role |
|---|---|
| `advisers` | primary runtime + CLI (no DSH dependency) |
| `dsh-advisers` | thin DSH adapter (brief/office + read-only today/who/evidence) |

IM is a **Link SPI**, not a hard dependency. The repository currently ships
`link-email` (draft-only email provider/transport) and `link-feishu` (Feishu
message provider/source), plus `bridge-hermes`; the CLI does not wire these link
packages into an end-to-end inbox yet (0.4.0's `mail sync` is a separate built-in
read-only IMAP entry). Other gateways are not bundled. The core does not depend
on any link package; adapters load one only when configured.

**Scope: a local ledger and verification layer, not an always-on assistant.**
"Secretary" in older text means the local ledger/Office/reminder loop, not
always-on recording or meeting transcription, not a companion mobile app, and not
automatic sending or rescheduling — those are explicit product non-goals, not
missing buttons (see [docs/POSITIONING.md](docs/POSITIONING.md)). In the 0.4.3–0.6.0
line there is no background daemon and no inbox IDLE watch; `mail sync --watch` is an
explicit foreground poll you start and stop, mail is read-only IMAP, and IM is
reachable only through the optional, externally installed Hermes bridge. 0.6.0 adds
**no new network path** and no new runtime dependency; 0.5.1 added the one
database schema jump (**v22 -> v23**) for mail follow-up state, and new artifacts stay
local (bundle `FORMAT.md`, handoff/delivery-acceptance rows, CSV imports, receipt
verifiers, release evidence).

## Status

**`0.6.0` is the current release** (2026-12-15) and the npm **`latest`** for the
six published packages. npm **`next`** still points at `0.5.1`; moving that
dist-tag and deprecating older versions remain owner credential actions (see
[docs/RELEASING.md](docs/RELEASING.md) §14). The repository is lockstep at
`0.6.0`. No schema migration (still **v23**), no new network path and no new
runtime dependency; MCP stays **8 tools / 5 resources**, DSH **6 tools**, and the
legal texts stay **v2026.11.4**.

`0.6.0` adds local continuation, delivery-acceptance and portability features:
`handoff create|ls|show|claim|cancel` (schema-v23 continuation objects; a claim
is a read receipt, **not** execution authority), `deliveries accept` (operator
acceptance record; **not** an e-signature), a zero-install offline
`verify.html` inside delivery receipt packs (with additive
`manifest.verifier`), opt-in encrypted portable bundles
(`--encrypted` + `ADVISERS_BUNDLE_PASSPHRASE`), `csv import` for
clients/projects/commitments/receivables, `disclosures ls` (read-only issued
context-pack view), `mcp print-config` for Claude Code/Cursor/Codex/Goose/OpenClaw,
and a faster onboarding path (`demo --quick`; `setup` uses it by default).
Safety fixes: `kb purge`/`mail purge` now reject `--dry-run --yes` together,
`mail account rm --purge-messages` takes a fail-closed safety backup, the
`ws`/`unzipper` high advisories are fixed via `pnpm.overrides` and
`check-deps --strict` is blocking in CI/publish. See the
[CHANGELOG](CHANGELOG.md) and [docs/HANDOFF.md](docs/HANDOFF.md),
[docs/CSV-MIGRATION.md](docs/CSV-MIGRATION.md),
[docs/DELIVERY-RECEIPT.md](docs/DELIVERY-RECEIPT.md),
[docs/PORTABILITY.md](docs/PORTABILITY.md), [docs/CLI-JSON.md](docs/CLI-JSON.md)
and [docs/AGENT-INTEROP.md](docs/AGENT-INTEROP.md).

Owner decisions remain open and are not invented here: **D1/D8** pricing and
commercial licensing, **D10b** legal texts v2026.11.5, **D2** human-gold budget,
**D9** MCP write/handoff-claim surface (no MCP claim tool was added), and **D13**
encrypted-handoff boundary beyond the opt-in bundle transport encryption. The
npm `next` dist-tag/deprecations are also owner-credential actions. See
[docs/OWNER-DECISIONS.md](docs/OWNER-DECISIONS.md).

**Schema v23 is a one-way migration** introduced in 0.5.1: the CLI writes
`state.db.before-migrate-v22-*` before upgrading, a 0.5.0 binary opening a v23
database fails with `E_SCHEMA_NEWER`, and downgrading means restoring that
backup. 0.6.0 itself makes no schema change. `0.5.3`, `0.5.2`, `0.5.1` and
earlier releases remain installable by pinning but are superseded — use
`0.6.0`. The six published packages are `advisers`, `advisers-core`,
`advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes` and
`dsh-advisers`; the two private `advisers-link-*` packages are held at the same
version but are not published. The `0.6.0` tarballs are published from GitHub
Actions OIDC/Trusted Publishing with SLSA provenance; Release notes (SBOM,
`SHA256SUMS` and the release-quality report attached):
<https://github.com/PerryLink/advisers/releases/tag/v0.6.0>. Verify the published
release yourself:

```sh
npm view advisers@0.6.0 dist.attestations --json --registry=https://registry.npmjs.org/
corepack pnpm install && corepack pnpm run sbom   # writes artifacts/sbom.cdx.json (gitignored)
node scripts/verify-release.mjs --version 0.6.0 --tag latest \
  --sbom artifacts/sbom.cdx.json --require-sbom
```

0.6.0 builds on the 0.5 "trustworthy delivery" line and earlier topics:
[Windows support matrix](docs/WINDOWS.md), [MCP output caps + protocol
negotiation](docs/MCP.md), [200k read A/B and the write-amplification
fix](docs/PERFORMANCE.md), [read-only ledger facade](docs/LEDGER-READ-API.md),
[interface contracts](docs/CONTRACTS.md), [TUI output kernel](docs/TUI.md),
[read-only mail follow-up](docs/MAIL-FOLLOWUP.md), [quality
evidence](docs/QUALITY.md), [reachability](docs/REACH.md) and the
[release checklist](docs/RELEASING.md). Each release records its own
`verify-release` check count rather than inheriting an older figure.

## Security boundary

- Local-first by default: no telemetry; no network calls without an API key or a configured link provider.
- `research --web` / `--url` is the only built-in **web** egress command; it requires an explicit flag and refuses matters with `secrecy > 0` (fail closed until the 0–3 secrecy levels are productized).
- When `ADVISERS_API_KEY` is set, model-backed commands (`chat`, `capture`, `review`, `brief --deep`, `learn review`) send their inputs to the configured model API; local-only commands (`status`, `office`, `template`, `verify`, `commit add`, `tick`) do not.
- Audit is a **local hash chain plus, since 0.3.0, an optional local tail anchor** (`audit-anchor.json` + `audit --expect-head`), not a third-party attestation or timestamp: it detects edits to its own rows and (with an anchor) tail deletion, not a compromised host.
- Office verification checks structure and deterministic content signals; it does not prove factual correctness.
- Mail follow-up state is **local header evidence only**: "no reply found" means no provable reply in the messages this home has synced, not that the other person did not reply, and it is never proof that mail was sent (an unsynced Sent mailbox is reported as a warning).
- Portable bundles are **plaintext** (checksum-only, `verificationBasis: local-checksums-only`)
  and contain customer/mail/money PII from the source home; store them on an encrypted
  disk and do not share them. Encryption is not part of bundle v1 in 0.5.3 either.
- Snapshot sync is different: snapshots are AES-256-GCM encrypted with a passphrase you
  supply (`ADVISERS_SYNC_PASSPHRASE`); the sync directory itself is whatever storage you
  already replicate, and the whole database transfers (last-writer-wins).
- Bundle/context-pack checksums prove internal consistency only — not a signature, a
  trusted timestamp, proof of authorship or compliance certification. Treat
  `verified` as "the local evidence pointer resolved", never as "the record is true".

## License

Advisers is **source-available, not open source**. From `0.2.0` the licenses are split
(neither is retroactive):

- **Software** — `packages/**`, `scripts/**`, `.github/**`, package manifests, and the
  README/NOTICE/THIRD-PARTY-NOTICES shipped in npm tarballs:
  [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0)
  (SPDX: `PolyForm-Noncommercial-1.0.0`). Noncommercial use only; use by or for a
  for-profit organization requires a separate commercial license.
- **Documentation, data and design** — root docs, `docs/**`, `eval/**`, `examples/**`,
  `templates/**`: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)
  (SPDX: `CC-BY-NC-SA-4.0`). Attribution, noncommercial use and ShareAlike apply.

Prior releases keep the licenses they were published under: MIT releases stay MIT and
releases published under Apache-2.0 before `0.2.0` (up to the 2026-11-17 preview) stay
Apache-2.0. See [LICENSE](LICENSE),
[LICENSE-DOCS](LICENSE-DOCS), [NOTICE](NOTICE) and [LICENSING.md](LICENSING.md) for the
definitive policy, required notices and the commercial-licensing channel.

**Commercial licensing and pricing:** [docs/PRICING.md](docs/PRICING.md) is the
single future price source and is currently a **skeleton** — prices, evaluation
terms and ordering are **not open yet** (owner decisions D1/D8 pending), so nothing
there is an offer or quotation. [docs/COMMERCIAL.md](docs/COMMERCIAL.md) covers the
process and the private inquiry channel; [docs/FAQ.md](docs/FAQ.md) answers the 12
commercial-licensing questions. The definitive licence text remains
[LICENSING.md](LICENSING.md) and [TOS.md](docs/TOS.md).

Advisers is an independent core, not coupled to the famling desktop pet.
