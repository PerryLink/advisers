# Advisers

**A verifiable delivery & commitment layer for independent consultants — local ledgers, offline-verifiable receipts, portable by design.**

> **Notice** — Advisers is a local-first work assistant, not a companion, lawyer, doctor
> or financial adviser; AI output can be wrong. Illegal, infringing, fraudulent,
> harassing or forged use is prohibited; label AI-generated content as required; minors
> need guardian consent. The software is **open source under Apache-2.0**
> (commercial use, including paid client work, needs no separate licence); docs, data
> and design are CC BY-NC-SA 4.0. Read the
> [Terms of Service](docs/TOS.md) (v2026.12.1), [Disclaimer](docs/DISCLAIMER.md),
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

Last verified on DeepSeek Harness `dsh-v0.3.0-rc.4` (2026-12-18).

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
missing buttons (see [docs/POSITIONING.md](docs/POSITIONING.md)). In the 0.4.3–0.7.0
line there is no background daemon and no inbox IDLE watch; `mail sync --watch` is an
explicit foreground poll you start and stop, mail is read-only IMAP, and IM is
reachable only through the optional, externally installed Hermes bridge. 0.7.0 adds
**no new network path** and no new runtime dependency; 0.5.1 added the one
database schema jump (**v22 -> v23**) for mail follow-up state, and new artifacts stay
local (bundle `FORMAT.md`, handoff/delivery-acceptance rows, receipt acceptance
metadata, CSV imports, receipt verifiers, release evidence).

## Status

**`0.8.0` is the current release** (2026-12-25) and the npm **`latest`** for the
six published packages. npm **`next`** now points at `0.8.0` as well; `0.5.1`–`0.6.0`
are deprecated with `Superseded by 0.7.0` pointers (`0.3.0`–`0.5.0` already were;
see [docs/RELEASING.md](docs/RELEASING.md) §7/§13). The repository is lockstep at
`0.8.0`. This release moves all software packages to **Apache-2.0** and ships
**TOS v2026.12.1**; documentation/data/design remain CC BY-NC-SA 4.0. No schema
migration (still **v23**), no new network path and no new runtime dependency; MCP
stays **8 tools / 5 resources** and DSH **6 tools**.

`0.7.0` closes the delivery-acceptance loop in receipt packs: acceptance
records written by `deliveries accept` are copied into additive
`manifest.deliveries[].acceptance` by `deliveries --receipt` and shown in
README.txt and receipt.docx (`acceptanceCount` joins the CLI JSON summary).
Both the Node verifier and `verify.html` validate the object's shape and warn
that it is operator-entered and unverified; v1 packs keep the old rules and
older verifiers ignore the additive field while still checking checksums. The
acceptance record remains **not** an e-signature, trusted timestamp or proof of
receipt, and `acceptedBy`/`evidenceRef` are plaintext pack metadata. Chinese
fallback error hints now cover every registered CLI error code (explicit hints
still win). No new schema, network path, runtime dependency, MCP/DSH tool or
legal-text change. See the [CHANGELOG](CHANGELOG.md),
[docs/DELIVERY-RECEIPT.md](docs/DELIVERY-RECEIPT.md),
[docs/OWNER-DECISIONS-BRIEF.md](docs/OWNER-DECISIONS-BRIEF.md),
[docs/CLI-JSON.md](docs/CLI-JSON.md) and [docs/OWNER-DECISIONS.md](docs/OWNER-DECISIONS.md).

`0.6.0` introduced local continuation (`handoff`), write-once operator delivery
acceptance (`deliveries accept`), zero-install `verify.html` receipt
verification (additive `manifest.verifier`), opt-in encrypted portable bundles,
CSV migration, `disclosures ls`, `mcp print-config`, `demo --quick`/
`setup` quick demo, and the safety fixes (`kb purge`/`mail purge`
`--dry-run --yes` rejection, `mail account rm --purge-messages` safety backup,
dependency overrides and `check-deps --strict`). See
[docs/HANDOFF.md](docs/HANDOFF.md), [docs/CSV-MIGRATION.md](docs/CSV-MIGRATION.md),
[docs/PORTABILITY.md](docs/PORTABILITY.md) and
[docs/AGENT-INTEROP.md](docs/AGENT-INTEROP.md) for those features.

Owner decisions remain open and are not invented here: **D1/D8** optional
pricing/services (the software licence is settled: **Apache-2.0 since 2026-12-24**),
**D10b** remaining legal-text/data-surface updates, **D2** human-gold budget,
**D9** MCP write/handoff-claim surface (no MCP claim tool was added), and **D13**
encrypted-handoff boundary beyond the opt-in bundle transport encryption. The
npm `next`/deprecation cleanup was completed on 2026-12-19. See
[docs/OWNER-DECISIONS.md](docs/OWNER-DECISIONS.md) and the new
[docs/OWNER-DECISIONS-BRIEF.md](docs/OWNER-DECISIONS-BRIEF.md), which sets out
facts, options and impacts without deciding anything for the owner.

**Schema v23 is a one-way migration** introduced in 0.5.1: the CLI writes
`state.db.before-migrate-v22-*` before upgrading, a 0.5.0 binary opening a v23
database fails with `E_SCHEMA_NEWER`, and downgrading means restoring that
backup. 0.6.0, 0.7.0 and 0.8.0 make no schema change. `0.6.0`, `0.5.3`, `0.5.2`, `0.5.1` and
earlier releases remain installable by pinning but are superseded — use
`0.8.0`. The six published packages are `advisers`, `advisers-core`,
`advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes` and
`dsh-advisers`; the two private `advisers-link-*` packages are held at the same
version but are not published. The `0.8.0` tarballs are published from GitHub
Actions OIDC/Trusted Publishing with SLSA provenance; Release notes (SBOM,
`SHA256SUMS` and the release-quality report attached):
<https://github.com/PerryLink/advisers/releases/tag/v0.8.0>. Verify the published
release yourself:

```sh
npm view advisers@0.8.0 dist.attestations --json --registry=https://registry.npmjs.org/
corepack pnpm install && corepack pnpm run sbom   # writes artifacts/sbom.cdx.json (gitignored)
node scripts/verify-release.mjs --version 0.8.0 --tag latest \
  --sbom artifacts/sbom.cdx.json --require-sbom
```

0.8.0 continues the 0.7.0, 0.6.0 and 0.5 "trustworthy delivery" lines and earlier topics:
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
- Receipt-pack delivery acceptance is an operator-entered record validated for
  shape only (not an e-signature, trusted timestamp or proof of receipt).
  `acceptedBy` and `evidenceRef` appear in plain text in manifest.json,
  README.txt and receipt.docx; older verifiers ignore the additive field.

## License

Advisers software is **open source under Apache-2.0** from `0.8.0`; documentation, data
and design remain under CC BY-NC-SA 4.0 (neither change is retroactive):

- **Software** — `packages/**`, `scripts/**`, `.github/**`, package manifests, and the
  README/NOTICE/THIRD-PARTY-NOTICES shipped in npm tarballs:
  [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)
  (SPDX: `Apache-2.0`). Commercial use, including paid client work, is permitted
  without a separate commercial license.
- **Documentation, data and design** — root docs, `docs/**`, `eval/**`, `examples/**`,
  `templates/**`: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)
  (SPDX: `CC-BY-NC-SA-4.0`). Attribution, noncommercial use and ShareAlike apply.

Prior releases keep the licenses they were published under: MIT releases stay MIT,
releases published under Apache-2.0 before `0.2.0` (up to the 2026-11-17 preview) stay
Apache-2.0, and `0.2.0` through `0.7.x` stay under PolyForm Noncommercial 1.0.0
(software) and CC BY-NC-SA 4.0 (docs). See [LICENSE](LICENSE),
[LICENSE-DOCS](LICENSE-DOCS), [NOTICE](NOTICE) and [LICENSING.md](LICENSING.md) for the
definitive policy and required notices.

**Commercial use and pricing:** commercial use of the software needs no separate
licence. [docs/PRICING.md](docs/PRICING.md) remains a **skeleton** for optional
services — prices, evaluation terms and ordering are **not open yet** (remaining
pricing/evaluation decisions pending), so nothing there is an offer or quotation.
[docs/COMMERCIAL.md](docs/COMMERCIAL.md) covers the process and inquiry channel;
[docs/FAQ.md](docs/FAQ.md) answers related questions. The definitive licence text
remains [LICENSING.md](LICENSING.md) and [TOS.md](docs/TOS.md).

Advisers is an independent core, not coupled to the famling desktop pet.
