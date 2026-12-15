# advisers

The standalone CLI distribution of **Advisers** — a staff of AI advisers with one
continuous conversation, a user ledger, a commitment ledger, and reviewable
routines.

## Install

```sh
# 0.5.3 was published on 2026-12-15; npm @latest is now 0.5.3:
#   npm i -g --registry=https://registry.npmjs.org advisers@latest advisers-office@latest
# From checkout:
#   corepack pnpm install && corepack pnpm -r build
#   ADVISERS_OFFICE_LOCAL=1 node packages/advisers/bin/advisers.js status
# The `next` dist-tag still points at 0.5.1 (owner credential action):
#   pin the release instead: advisers@0.5.3 advisers-office@0.5.3
advisers soul init
advisers brief "做一份 Q4 预算 Excel，周五前给老板"
advisers chat "周五前把报价发给王工"
advisers office xlsx spec.json out.xlsx
advisers ls
advisers export
```

> **AI & legal notice** — Advisers is a local-first work assistant, not a companion or a
> professional adviser. AI output can be wrong; verify before use. Illegal, infringing,
> fraudulent, harassing, or unlabeled synthetic content is prohibited; distribute
> AI-generated content only with the required labels. Minors need guardian consent.
> Software licence: PolyForm Noncommercial 1.0.0 (source-available, not OSI open source;
> commercial use requires a separate licence). Terms:
> <https://github.com/PerryLink/advisers/blob/main/docs/TOS.md> (v2026.11.4) · Disclaimer:
> <https://github.com/PerryLink/advisers/blob/main/docs/DISCLAIMER.md> · Safety:
> <https://github.com/PerryLink/advisers/blob/main/docs/SAFETY.md> · Privacy & data-flow:
> <https://github.com/PerryLink/advisers/blob/main/docs/PRIVACY.md>. The local database is
> not encrypted by default; the default model provider is DeepSeek (api.deepseek.com) when
> you set an API key. Offline copies ship in `lib/tos/` (`terms.zh-CN.md`,
> `summary.zh-CN.md`, `privacy.zh-CN.md`, `safety.zh-CN.md`).

The CLI is a **local secretary runtime**: one REPL, a user ledger, a commitment
ledger, a routine ledger, Office artifacts, and an optional model loop. Without
an API key it records the session and can build/search files, but it does not
turn natural language into commitments or artifacts.

## Status

`0.5.3` was published on 2026-12-15 (npm `latest` = `0.5.3`; `next` still points at
`0.5.1`). It is a release-metadata/documentation patch on 0.5.2: the tarballs now carry
current-version package READMEs and the full `dsh-advisers` tool list,
`@deepseek-ai/dsh-tools` is only a peer/dev dependency of `dsh-advisers` (not a runtime
dependency), the misleading cordis metadata is gone, and the docs state that `next` is
still 0.5.1; the CLI behaviour, schema (v23), contracts and legal texts are unchanged
from 0.5.2. `0.5.2` (2026-12-13) was a safety-claim patch on 0.5.1: it wires the fail-closed managed safety backup
announced in 0.5.0 into `purge`, `kb purge`, `mail purge` and `client merge` (a backup
failure aborts and leaves the ledger untouched) and makes a successful real
`sync pull --json` machine-readable; no schema change (stays v23), no new network
path, no new runtime dependency. `0.5.1` (2026-11-24) was a follow-up patch on the
0.5.0 tree: one database schema jump (**v22 -> v23**, a
single migration step) for mail thread metadata, `waiting_replies` and the handoff
schema; read-only **mail follow-up** (`mail followup add|ls|check|show|dismiss|
mark-replied` — header-only, never sends, never opens a connection, not exposed over
MCP/DSH/receipts); a **verifiable exit drill** (`scripts/bundle-drill.mjs`) with
one-command acceptance (`import --bundle --verify --expect-dataDigest <hex>`) and a
`FORMAT.md` inside new bundles; a **disclosure issuance audit** (`context_pack.create`)
with host-side `advisers_pack_verify` format dispatch (tool counts unchanged); and
**release-level quality evidence** (`docs/QUALITY.md`, clean-checkout report,
`check-release --eval-evidence`). The 0.5.0 feature surface is unchanged: portable home
bundle v1, context pack v1, additive MCP/DSH disclosure, sync snapshot v2,
`setup`/`demo`/`help <topic>` onboarding, a fail-closed managed backup before
`import --replace` (the purge/merge wiring announced here only landed in 0.5.2) and
the report-v2 quality gate. The 0.4.0 feature surface is unchanged: the local knowledge base,
TLS-only IMAP mail entry, the interactive shell, proactive urgent-first briefs, the
policy/evidence 2.0 subset, receivables/payments with client pack v2, MCP modern
dual-era, Windows CI plus a portable ZIP, and the v2026.11.4 legal revision (v2026.11.5
is a separate legal decision and not part of 0.5.1). No new command requires a model
call, there is no background daemon, and `mail sync` remains the one explicit network
path (TLS-only, read-only, user-invoked). Zero new network path, zero new runtime
dependency; MCP stays 8 tools / 5 resources and DSH 6 tools.
**Schema v23 is a one-way migration**: the CLI writes
`state.db.before-migrate-v22-*` before upgrading, a 0.5.0 binary opening a v23 database
fails with `E_SCHEMA_NEWER`, and downgrading means restoring that backup.
`0.5.2`/`0.5.1`/`0.5.0`/`0.4.3`/`0.4.2`/`0.4.1`/`0.4.0`/`0.3.2`/`0.3.1`/`0.3.0` remain installable by pinning but are
superseded — use `0.5.3`.
The runtime baseline remains the
"trustworthy delivery" line: per-item secrecy clearance on every egress surface, a local
audit tail anchor, backup rotation/verified restore and `doctor --repair`, 200k-row read
paths, MCP output caps plus legacy protocol negotiation, a read-only ledger facade, machine
readable contracts, a deterministic no-key eval suite and an SBOM gate. The `0.5.3` tarballs
are published from GitHub Actions OIDC/Trusted Publishing with SLSA provenance; verify with
`scripts/verify-release.mjs --version 0.5.3 --tag latest --sbom artifacts/sbom.cdx.json
--require-sbom` (the SBOM is generated by `pnpm run sbom`).
Release notes: <https://github.com/PerryLink/advisers/releases/tag/v0.5.3>. Model-backed KB
compile/ask, embeddings, the full PolicyGrant/exit 4–6 and DSH writes remain future work;
see the repository CHANGELOG for the full not-delivered list.

- SQLite ledger at `~/.advisers/state.db` (JSON fallback with `ADVISERS_STORE=json`; schema v23 — 0.4.0 added the KB/mail/receivable/payment objects, 0.5.1 added the mail-thread/follow-up and handoff tables — lock-free read snapshot, incremental writes);
- soul at `~/.advisers/soul.md`, human-owned;
- local REPL, `chat`, `office`, `template`, `routine`, `link`, `bridge`, `soul`, `ls`, `why`, `forget`, `export`;
- IntentBrief + clarification policy + readback;
- DOCX/XLSX/PPTX/Mermaid/draw.io/XMind builders, 7 templates, read/edit/verify in `advisers-office`;
- turns + session summaries + FTS search; opening protocol; `/resume`;
- commitment ledger + `commit add/ls/done`, `tick`, `snooze`, nudge outcomes;
- `/memory`, `/week`, `/digest`, `/diff`, `/undo`; CLI: `learn ls`, `learn review <id>`;
- routine draft/approve/patch/curator + active routine index + `routine_view`;
- local agent loop with Office/file tools, `commitment_add`, `search_turns`; attachments (txt/md/docx/xlsx/pptx/pdf); optional model via `ADVISERS_API_KEY` / `ADVISERS_BASE_URL` / `ADVISERS_MODEL`;
- `advisers pet-brief` read-only redacted projection for the desktop-pet consumer (contract v0.2: `schemaVersion: 2` + `displayPolicy`, default `private`; `--json`/`--out`/`--check [--strict]`/`--print-schema`/`--display-policy`; `secrecy >= 2` excluded; 5-minute TTL; v0.1 briefs readable as legacy); no UI wiring yet;
- `matter add|ls|show|rename|archive|use` (client/project loop, `--matter` validation); `agenda --days 1..31 --json` + deterministic `morning` brief; deterministic `template quote|proposal` (DOCX/XLSX) with `verify --content --template` re-check; operator-entered evidence typed as unverifiable instead of missing;
- DSH bundle, email IMAP/draft, Feishu webhook, Hermes bridge; strict policy pack;
- real-account/WS/Office-L3 validation still pending.
- **0.4.0 knowledge base**: `kb add|ls|show|rm|purge|reindex|link`, `search --scope turns|kb|pages|facts|all` (legacy default unchanged), deterministic compiled pages (`kb page ls|show|rebuild|diff`) with stale checks, and `fact show|history|as-of`; no model, no embedding, no network;
- **0.4.0 mail entry**: `mail account add|ls|show|test|remove`, TLS-only read-only `mail sync` with a `UIDVALIDITY`/UID cursor, `mail ls|show|extract|link|dismiss|purge`, `.eml` import, `0600` credentials, 30-day default body retention;
- **0.4.0 interactive shell**: completion, confirmations, bounded queue, paste protection, Ctrl+C/Esc handling and whole-line sanitization; non-TTY stays plain/one-shot and `tui --once/--json` is byte-identical;
- **0.4.0 proactive briefs**: deterministic `urgency` v1 (`terms`/`whyNow`/`modelVersion`), archived `morning` briefs, v2 scheduler plan/status, Standard Webhooks HMAC signing for the opt-in reminder webhook (payload bytes unchanged);
- **0.4.0 policy/evidence**: decision engine, one-shot decision tokens, egress registry, separate TOS/model consent store (`consent.json`, 0600 atomic), four-state evidence resolver with `mail`/`kb_chunk`/`kb_page` sources and pack v2 `verificationBasis`;
- **0.4.0 receivables**: `receivable add|ls|show|edit|void` + `payment add|ls|void` (integer minor units, CNY/USD/EUR/HKD, partial/over/void, auto-complete the linked commitment), per-currency totals and aging, `client export --pack` status packs with `SHA256SUMS` and an offline verifier; amounts stay out of receipt packs, MCP, DSH and Pet Brief;
- **0.4.0 MCP modern dual-era**: `server/discover`, modern method allowlist and `resultType`/`ttlMs`/`cacheScope` envelopes with byte-identical legacy responses and `ADVISERS_MCP_MODERN=off` rollback; 8 tools / 5 resources, DSH 6 tools;
- **0.4.0 Windows/legal**: `windows-full` CI and a portable-ZIP builder/verifier (npm stays the official channel; `docs/WINDOWS.md` scopes support), and TOS/PRIVACY/SAFETY/DISCLAIMER v2026.11.4 for the new data planes.
- **0.5.3 metadata patch**: package READMEs name the current version, the `dsh-advisers` description lists all six tools, `@deepseek-ai/dsh-tools` is a peer/dev-only dependency of `dsh-advisers`, misleading cordis metadata is removed, and the docs say `next` is still 0.5.1; no CLI/schema/contract/legal change.
- **0.5.2 safety patch**: `purge`/`kb purge`/`mail purge`/`client merge` now take a fail-closed managed safety backup before the first write (backup failure exits non-zero and leaves the ledger untouched), and a successful real `sync pull --json` emits one machine-readable document; no schema change. The announced-but-unwired 0.5.0/0.5.1 claim is recorded in `docs/ERRATA-0.5.0.md` §6.
- **0.5.1 follow-up**: read-only `mail followup` (header-only waiting-reply state, no send/network/MCP), schema v23 single jump, `scripts/bundle-drill.mjs` + `import --bundle --verify --expect-dataDigest` + bundle `FORMAT.md`, `context_pack.create` audit + host-side `advisers_pack_verify` format dispatch, and the release-level quality evidence (`docs/QUALITY.md`, `check-release --eval-evidence`). 0.5.0 release-note corrections are in `docs/ERRATA-0.5.0.md`.

Shared core and architecture:

https://github.com/PerryLink/advisers

## License

Software: [PolyForm Noncommercial License 1.0.0](LICENSE) (SPDX
`PolyForm-Noncommercial-1.0.0`); see [LICENSE](LICENSE) and [NOTICE](NOTICE).
Source-available, not open source and not an OSI-approved open source license;
commercial use requires a separate commercial license (open an issue at
<https://github.com/PerryLink/advisers/issues>).

Documentation, evaluation data and design materials of the repository are licensed under
[CC BY-NC-SA 4.0](https://github.com/PerryLink/advisers/blob/main/LICENSE-DOCS); this
package README ships with the software and is covered by PolyForm NC. Third-party
components keep their own licenses: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Versions published before 0.2.0 keep their original licenses (MIT; Apache-2.0 for the
preview releases published up to 2026-11-17); the change is not retroactive. See the
repository LICENSING.md, LICENSE-DOCS and NOTICE.
