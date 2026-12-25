# Changelog

> Workspace compatibility note (not a release): verified against DeepSeek Harness `0.3.0-rc.4` on 2026-12-18; `devDependencies` and peer ranges are aligned to that release. The section below is the current published release.
> Workspace checkpoint `v0.0.5` (2026-12-19): root workspace version `0.0.5`; nested product packages remain `0.7.0` (not an npm release). Includes CSV fail-closed fix (`6736b22`), docs/npm-cleanup & release-hygiene record (`7586cbf`), and DSH `0.3.0-rc.4` compatibility (`7cecdefd`).

## 0.8.0 (2026-12-25)

"Apache-2.0 software license and TOS v2026.12.1": 0.8.0 transitions all
Advisers software packages from PolyForm Noncommercial 1.0.0 to **Apache
License 2.0** (`Apache-2.0`) and ships **TOS v2026.12.1** aligned with that
license model. No schema change (still **v23**), no new runtime network path,
no new runtime dependency; MCP stays **8 tools / 5 resources**, and DSH stays
**6 tools**.

Status: **published 2026-12-25** — npm `latest` = 0.8.0 for all six published
packages; tag `v0.8.0` -> `4d034af`; OIDC release-gate run 51704873520; evidence
record in [docs/RELEASING.md](docs/RELEASING.md) §13.

### Licensing & legal texts

- **Software license changed to Apache-2.0 (non-retroactive):** root `LICENSE`,
  `NOTICE`, `LICENSING.md`, and all eight lockstep workspace packages
  (`advisers`, `advisers-core`, `advisers-office`, `advisers-policy-strict`,
  `advisers-bridge-hermes`, `dsh-advisers`, `advisers-link-email`,
  `advisers-link-feishu`) now declare `Apache-2.0`. Commercial use, including
  paid client work and internal organizational deployment, is permitted without
  a separate commercial license. Prior published releases (`0.2.0`–`0.7.x`) keep
  PolyForm-Noncommercial-1.0.0 as published.
- **Documentation, evaluation data, and design remain CC BY-NC-SA 4.0**
  (`LICENSE-DOCS`), with executable code under `eval/` and `examples/` governed
  by Apache-2.0 (boundary rule 1) and machine-readable interface contracts open
  to interoperable implementers (boundary rule 3).
- **TOS updated to v2026.12.1 (effective 2026-12-24):** `docs/TOS.md`,
  `docs/DISCLAIMER.md`, packaged copies under `packages/advisers/lib/tos/`, and
  `manifest.json` hashes updated to reflect Apache-2.0 software licensing,
  accurate Apache-2.0 Section 3 (patent termination) and Section 4
  (redistribution) references, and non-retroactive license history.

### Owner decisions updated

- **D1 / D8 (commercial licensing):** resolved by adopting Apache-2.0 for all
  software from `0.8.0` onward. Optional paid support/customization remains
  independent of the software license.
- **D2 / D9 / D13:** unchanged from `0.7.0`.

## 0.7.0 (2026-12-16)

"Receipt acceptance and full Chinese error hints": 0.7.0 is a local-first
additive feature release on 0.6.0. No schema change (still **v23**), no new
runtime network path, no new runtime dependency; MCP stays **8 tools / 5
resources**, DSH stays **6 tools**, and legal texts stay **v2026.11.4**.

Status: **published 2026-12-16** — the tag/publish/evidence record is in
[docs/RELEASING.md](docs/RELEASING.md) §13.

Post-release update (2026-12-19): with the rotated owner npm token, `next` was
moved to `0.7.0` on all six packages and 0.5.1–0.6.0 were deprecated with
`Superseded by 0.7.0; use <pkg>@0.7.0.` (0.3.0–0.5.0 were already deprecated;
0.7.0 is not). `verify-release --version 0.7.0 --tag next` -> 228 checks PASS.
Owner decisions below are not changed by this release.

### Delivery acceptance in receipt packs

- **`deliveries --receipt` carries operator acceptance** as additive
  `manifest.deliveries[].acceptance {acceptedAt, acceptedBy, method, evidenceRef}`,
  written only when the delivery has all four v23 acceptance columns
  (`acceptedAt`/`acceptedBy`/`acceptMethod`/`acceptEvidenceRef`). The builder accepts
  either the flat v23 row fields or a nested `acceptance` object; partial or
  conflicting input fails closed. `summary.acceptanceCount` reports how many
  rows carry a complete record.
- **Visible and explicit:** README.txt and receipt.docx show each acceptance with
  an "operator-recorded / unverified" disclosure, and `deliveries --receipt --json`
  adds `acceptanceCount`. The acceptance record remains **not** an e-signature,
  certificate, notarization, trusted timestamp or proof of receipt;
  `acceptedBy` and `evidenceRef` are plaintext pack metadata, and `evidenceRef`
  is stored verbatim without verification.
- **Both offline verifiers validate shape and warn:** the Node verifier and
  `verify.html` check ISO-8601 UTC `acceptedAt`, method in
  email|scan|quote|manual, non-empty single-line `acceptedBy`/`evidenceRef` within
  the 200/500 code-point caps, and no absolute-path `evidenceRef`; both emit an
  "operator-recorded, unverified" warning and report `acceptancesRecorded`.
  The browser verifier page version advances to `advisers-receipt-verifier-2`.
- **Compatibility:** additive on manifest v2 (no manifest version bump); v1 packs
  keep the old validation rules; packs without acceptance keep the 0.6.0 row
  shape. Older 0.5.x/0.6.x verifiers ignore the additive field while still
  checking checksums — use 0.7.0+ when acceptance validation matters. No MCP/DSH
  tool was added and acceptance remains outside `deliveries --pack` (no delivery
  rows in that evidence-only pack).
- The shared method enum/caps live in `lib/acceptance-contract.js` and are
  reused by `delivery-accept.js`, `evidence.js` and `receipt-verify.js` (the browser
  verifier mirrors them; parity tests pin the shared behaviour).

### Chinese error hints, tests and docs

- **Full Chinese fallback hint coverage:** every registered CLI error code (238
  codes at this release) now has a Chinese fallback hint; an explicit
  `error.hint` always wins, and hints remain presentation-only data with no
  secrets, URLs or placeholders. 0.6.0 shipped about 27 high-frequency hints.
- **Tests:** new receipt-acceptance coverage (builder, Node + browser verifier
  positive/negative resealed manifests, CLI round-trip), full error-hint
  coverage/lookup/CLI-precedence tests, and additional CSV combination tests
  (multi-file dependency order, BOM/CRLF/quoting, existing-data interactions).
  Verifier parity: `verify.html` now mirrors the Node evidence v2 optional/typed
  field checks, v1 missing item types and (when selected bytes are available)
  the `receipt.docx` ZIP/document structure check; the builder no longer copies
  an unknown missing `kind`; whitespace-only acceptance fields are rejected by
  both verifiers. Remaining browser limits (symlinks/unselected files, anchors,
  structured limit metadata, prehashed DOCX skip) are documented in
  [DELIVERY-RECEIPT.md](docs/DELIVERY-RECEIPT.md). Full `pnpm -r test`:
  **1,926 tests / 0 fail** (advisers 1,738; core 84; office 43; dsh-advisers 45;
  link-feishu 8; link-email 5; bridge 2; policy-strict 1).
- **Docs:** `DELIVERY-RECEIPT.md`, `CLI-JSON.md`, `SECURITY.md`, `QUALITY.md`,
  `README.md`/`README-zh.md` and package READMEs updated; new
  `docs/OWNER-DECISIONS-BRIEF.md` collects facts/options/impact for D1/D8/D10b/D2/
  D9/D13/npm without deciding anything, and `docs/OWNER-DECISIONS.md` links it.
  The 0.6.0 tag-tree §14→§13 link drift is recorded in RELEASING §13 without
  moving the published tag. Research-only hub notes cover npm OIDC dist-tag /
  deprecate feasibility, docs-in-npm-package evaluation, and AIVS/Tracekit
  alignment; no AIVS/Tracekit implementation or interop is claimed.
- **Contracts:** no new error codes and no contract artifact changes
  (`check-contracts` stays at 90 checks / 238 codes). No schema migration, no
  new dependency, no new MCP/DSH tool and no legal-text change.

### Owner decisions / not shipped (unchanged)

- **D1 pricing / D8 commercial licensing** and **D10b legal texts v2026.11.5**:
  owner decisions; no prices, legal text or commercial terms were invented. The
  v2026.11.4 legal texts remain unchanged; the 0.7.0 receipt-pack acceptance field
  is now part of the D10b review scope.
- **D2 humanGold** remains null; **D9 MCP write/handoff claim** remains denied
  (no MCP/DSH handoff, acceptance or CSV tool added); **D13 encrypted-handoff
  boundary** unchanged (opt-in transport encryption only, not at-rest handoff
  encryption).
- **npm `next`/deprecation:** completed on 2026-12-19 with the rotated owner npm
  token — `next` moved to `0.7.0` and 0.5.1–0.6.0 deprecated with `Superseded by
  0.7.0; use <pkg>@0.7.0.` (0.3.0–0.5.0 already were; 0.7.0 is not).
  `verify-release --tag next` -> 228 checks PASS. Publishing itself still goes
  through GitHub OIDC; OIDC dist-tag (owner opt-in) remains un-wired and OIDC
  does not cover `npm deprecate`. Pre-0.3 previews remain un-deprecated by owner
  choice; no `npm unpublish`.
- **Research only, not product features:** npm OIDC/docs-in-package evaluation and
  AIVS/Tracekit alignment were recorded as research notes. Advisers has **not**
  implemented, adopted or interop-tested AIVS/Tracekit; do not claim otherwise.
- No cloud SaaS, automatic sending, CRM, invoicing, e-signature service, legal
  advice, MCP/DSH tool expansion, or automatic AIGC labelling.

## 0.6.0 (2026-12-15)

"Local continuation, delivery acceptance and verified portability": 0.6.0 is a
local-first feature and safety release on 0.5.3. No schema change (still **v23**),
no new runtime network path, no new runtime dependency; MCP stays **8 tools / 5
resources**, DSH stays **6 tools**, and legal texts stay **v2026.11.4**. Handoff,
CSV import and delivery acceptance are CLI/local-library surfaces only; no
MCP/DSH tools or remote service were added.

Status: **published 2026-12-15** — the tag/publish/evidence record is in
[docs/RELEASING.md](docs/RELEASING.md) §13. npm `next`/deprecations and owner
decisions below are not changed by this release.

### Safety and release hygiene

- **`kb purge` / `mail purge` flag conflict fixed**: passing `--dry-run --yes`
  together now fails with `E_USAGE` before any deletion; `mail purge` also now
  passes its effective dry-run flag through to the library. A `--dry-run` without
  `--yes` still deletes nothing.
- **`mail account rm --purge-messages` takes a fail-closed managed safety backup**
  (tag `pre-mail-account-rm`) before deleting messages; a backup failure exits
  non-zero and leaves mail rows untouched. The flag is documented in usage.
- **Dependency advisories fixed**: `pnpm.overrides` pins `ws@8.23.0` and
  `unzipper@0.12.5` (the two unwaived high advisories were `ws@8.22.2` and
  `unzipper@0.10.14`). `check-deps` is now blocking (`--strict`) in CI and the
  publish gate; the tracked image-size/uuid whitelist entries keep their review
  date. Office/Excel and link-feishu regression tests pass with the overrides.
- **Branding and release metadata**: CLI banner, package descriptions/keywords,
  package READMEs and GitHub About/topics now describe a local-first verifiable
  delivery & commitment layer (no "staff of AI advisers"/secretary positioning).
  The SBOM root component now tracks the published product version instead of the
  private 0.0.3 workspace version. GitHub releases `v0.0.1`–`v0.0.3` are marked
  prerelease (workspace checkpoints, no artifacts). 0.5.3's GitHub Release,
  portable ZIP and SHA256SUMS were completed and recorded in RELEASING §13.
- **README legal notices compacted** above the first screen; the full licence and
  safety statements remain in the linked docs and the License/Security sections.

### New local features

- **`advisers handoff create|ls|show|claim|cancel`** — schema-v23 handoff/continuation
  objects with seven sections, inherited secrecy, 5m–7d expiry (default 24h),
  local clearance filtering, one-time claim receipts with optional
  `--request-id` dedupe, and audit actions `handoff.create/claim/cancel/expire`.
  A claim is a **read receipt, not permission to act**:
  `confersExecutionAuthority:false` is on every result. No MCP/DSH surface.
- **`advisers deliveries accept`** — records operator-entered acceptance in the
  reserved v23 delivery columns (`accepted_at/by/method/evidence_ref`) with one
  `delivery.accept` audit row in the same transaction; write-once; never an
  electronic signature, notarization, trusted timestamp or proof of receipt.
- **Receipt packs get `verify.html`** — a zero-install offline browser verifier
  (pure inline SHA-256, CSP `default-src 'none'`, no network/external links) for
  the whole pack folder; declared by additive `manifest.verifier` and covered by
  SHA256SUMS. Old v1/v2 packs without it still verify; packs containing it without
  `manifest.verifier` are rejected. `fileCount` now counts it.
- **Opt-in encrypted portable bundles** — `export --bundle <dir> --encrypted` and
  `import --bundle` use `ADVISERS_BUNDLE_PASSPHRASE` (min 8 chars, never stored):
  AES-256-GCM/scrypt payload envelope, outer manifest metadata still plaintext,
  missing/wrong passphrase `E_BUNDLE_PASSPHRASE`, tampering `E_BUNDLE_TAMPERED`,
  fail closed with zero writes. Plaintext bundle v1 remains the default.
- **`advisers csv import <dir>`** — strict UTF-8/RFC-4180 CSV migration for
  clients, projects, commitments and receivables with optional input files,
  dry-run zero-write validation, natural-key conflict policies
  (`skip|error|update`), single-transaction apply and one counts-only
  `import.csv` audit row. Payments/historical status are not imported.
- **`advisers disclosures ls`** — read-only disclosure issuance view parsed from
  `context_pack.create` audit rows (newest first; limit/--all; subject filter;
  malformed reasons counted as skipped/warned). It does not inspect pack
  directories and adds no MCP tool.
- **Host/onboarding**: `advisers mcp print-config --host claude-code|cursor|codex|goose|openclaw`
  prints copy-paste MCP config (no file/HOME/network; TOS-exempt); `advisers demo --quick`
  runs the short client→quote→receipt→verify story and `setup` uses it by default
  (full demo remains `advisers demo`). About 27 high-frequency error codes now
  receive a Chinese fallback hint when the error carries none (explicit hints are
  preserved), and [docs/QUICKSTART-zh.md](docs/QUICKSTART-zh.md) is the Chinese
  quickstart.
- **Contracts/docs**: 24 additive 0.6.0 error codes (handoff 6, delivery acceptance
  2, CSV 16), generated ERROR-CODES/registry updates, and docs for
  [HANDOFF.md](docs/HANDOFF.md), [CSV-MIGRATION.md](docs/CSV-MIGRATION.md),
  [PORTABILITY.md](docs/PORTABILITY.md), [DELIVERY-RECEIPT.md](docs/DELIVERY-RECEIPT.md),
  [CLI-JSON.md](docs/CLI-JSON.md) and [AGENT-INTEROP.md](docs/AGENT-INTEROP.md).

### Owner decisions / not shipped (unchanged or blocked)

- **D1 pricing / D8 commercial licensing** and **D10b legal texts v2026.11.5**:
  owner decisions; no prices, legal text or commercial terms were invented.
- **D2 humanGold** remains null; **D9 MCP write/handoff claim** remains denied (no
  MCP claim tool added); **D13 encrypted-handoff boundary** — encrypted bundles are
  implemented as transport encryption with plaintext outer metadata, not as an
  at-rest handoff/secret-matter encryption claim.
- **npm `next` dist-tag and deprecating old versions** require an npm credential
  that currently returns 401; publishing itself goes through GitHub OIDC. This is
  an owner/credential action and is not claimed done. See
  [docs/OWNER-DECISIONS.md](docs/OWNER-DECISIONS.md) for the index.
- No cloud SaaS, automatic sending, CRM, invoicing, e-signature service, legal
  advice, MCP/DSH tool expansion, or automatic AIGC labelling.

## 0.5.3 (2026-12-15)

"Release-metadata and channel-documentation patch": the 0.5.2 tarballs shipped
stale package metadata and README text; 0.5.3 publishes the same CLI behaviour
with those corrections. No schema change (stays v23), no migration, no new
network path and no new runtime dependency; MCP stays 8 tools / 5 resources and
DSH stays 6 tools; legal texts stay **v2026.11.4**.

Status: **published 2026-12-15.** npm `latest` = `0.5.3` for the six published
packages (`advisers`, `advisers-core`, `advisers-office`,
`advisers-policy-strict`, `advisers-bridge-hermes`, `dsh-advisers`); `next` still
points at `0.5.1`, and moving that dist-tag or deprecating older versions remain
owner credential actions. The eight workspace packages are lockstep at `0.5.3`.
The six tarballs are published from `refs/tags/v0.5.3` with OIDC/Trusted
Publishing provenance; the tag object, publish run and `verify-release` result
are recorded in [docs/RELEASING.md](docs/RELEASING.md) §13.

### Fixes

- **Tarball docs now describe the release**: the 0.5.2 tarballs still contained
  package READMEs that called `0.5.1` the current release. The package READMEs
  now name the current version, and `check-docs` rejects a package README that
  calls a superseded version the current release.
- **`dsh-advisers` metadata**: the npm description now names all six tools
  (`advisers_brief`, `advisers_office`, `advisers_today`, `advisers_who`,
  `advisers_evidence`, `advisers_clients`) and the README `engines.dsh` range
  matches `package.json`. The six DSH tool names themselves are unchanged.
- **`@deepseek-ai/dsh-tools` dependency placement**: in `dsh-advisers` it is now
  only a `devDependency` (alongside the existing `peerDependency` range), not a
  runtime `dependency`, so installing the bundle cannot shadow the host's shared
  instance. `pnpm-lock.yaml`, the shipped `THIRD-PARTY-NOTICES.md` and
  `scripts/host-smoke.mjs` follow; the notice no longer lists a peer/dev-only
  package as part of the production closure.
- **Standalone metadata**: the `cordis-native`/`cordis-only`/"built on cordis"
  keywords and claims are removed from the root and `advisers` package metadata
  and `docs/ARCHITECTURE.md`; the root package is described as a standalone CLI
  and `packages/advisers/index.js` reports `distribution: standalone`,
  `status: published`.
- **Channel documentation**: `README.md`/`README-zh.md`, the package READMEs and
  the 0.5.x docs now say plainly that npm `next` still points at `0.5.1` (an
  owner-credential step), instead of implying it advanced with 0.5.2; install
  examples pin `0.5.3`.
- **`link-email` docs**: the package README now states it is not wired into the
  CLI (`capture --from-imap` uses the built-in `lib/mail-imap.js`); it is a
  library for future/external consumers.
- **`docs/RELEASING.md`**: the stale "0.5.1 §13 TBD" note is removed (the 0.5.1
  record is complete; publish run 45439065673).

### Compatibility

- No CLI, MCP, DSH, contract, schema, legal or runtime-dependency addition
  beyond removing `dsh-advisers`'s runtime dependency on `@deepseek-ai/dsh-tools`
  (it stays a host-provided peer range); no new error codes and no new network
  path.

## 0.5.2 (2026-12-13)

"Safety-claim patch": the fail-closed managed backup announced in 0.5.0 is now
actually wired, and the 0.5.1 leftover `sync pull --json` success path is
implemented. No schema change (stays v23), no new network path, no new runtime
dependency; MCP stays 8 tools / 5 resources and DSH stays 6 tools; legal texts
stay **v2026.11.4**.

### Fixes

- **Fail-closed safety backup before destructive commands**: `purge`,
  `kb purge`, `mail purge` and `client merge` now call
  `ensureSafetyBackup()` before their first write, with tags `pre-purge`,
  `pre-kb-purge`, `pre-mail-purge` and `pre-client-merge`. A checkpoint,
  WAL, backup-directory, disk or verification failure aborts the command with
  the existing `E_BACKUP_*` code and leaves the ledger untouched; a managed
  backup with the same tag and database hash taken in the last 10 minutes is
  reused. This closes the 0.5.0/0.5.1 gap where the release notes announced the
  guard but only `import --replace`/bundle import took a recovery copy — see
  [docs/ERRATA-0.5.0.md](docs/ERRATA-0.5.0.md) §6. Covered by the new
  `bin-safety-backup-wiring.test.js` (each command refuses and preserves data
  when the backup directory is unusable, then succeeds once it is fixed).
- **`sync pull --json` success path**: a real (non-dry-run) pull now prints one
  machine-readable document `{ok:true, command:"sync pull", ...result}` after
  its audit row and baseline refresh, instead of the 0.4.x human summary (the
  0.5.0/0.5.1 behaviour); `sync pull --dry-run --json` is unchanged.
- **Docs**: [docs/CLI-JSON.md](docs/CLI-JSON.md) and
  [docs/SYNC.md](docs/SYNC.md) record the new pull shape;
  [docs/ERRATA-0.5.0.md](docs/ERRATA-0.5.0.md) §6 records the
  announced-but-unwired backup claim for the immutable 0.5.0/0.5.1 tags.

### Compatibility (not npm releases)

- Declares DeepSeek Harness `0.2.3-alpha.4`, `0.3.0-alpha.1` and
  `0.3.0-rc.1` support in `engines.dsh`, peer ranges and `devDependencies`;
  the workspace stays on the 0.5.x version line (the separate `v0.0.1`/
  `v0.0.2` tags only mark compatibility checkpoints).

## Workspace compatibility record (2026-12-06, not a release)

- Compatibility: declare DeepSeek Harness 0.2.3-alpha.4 support (>=0.2.3-0 <0.3.0-0 in engines.dsh and every @deepseek-ai/dsh-* peer range) and refresh README verification stamps.

## 0.5.1 (2026-11-24)

"Follow-up workflow and release evidence" patch release on the 0.5.0 tree. **One
database schema jump (v22 -> v23)**, no new network path, no new runtime
dependency; MCP stays 8 tools / 5 resources and DSH stays 6 tools; packaged and
public legal texts stay **v2026.11.4** (a v2026.11.5 revision is deferred to the
separate legal decision D10b and is not part of this release).

Status: **published 2026-11-24.** npm `latest` = `0.5.1`, and `next` also points
at `0.5.1` after this release advanced it. The eight workspace packages are
lockstep at `0.5.1`: the six published packages (`advisers`, `advisers-core`,
`advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes`,
`dsh-advisers`) and the two private `advisers-link-*` packages held at the same
version. The eight internal workspace pins, the three version constants and
`pnpm-lock.yaml` follow; the six per-package `THIRD-PARTY-NOTICES.md` files are
regenerated (version line only; the dependency closure is unchanged from 0.5.0),
and the six tarballs are published from GitHub Actions OIDC/Trusted Publishing
with SLSA provenance naming the release tag ref; verify with
`node scripts/verify-release.mjs --version 0.5.1 --tag latest --sbom artifacts/sbom.cdx.json --require-sbom`.
Release notes, the CycloneDX SBOM and `SHA256SUMS` are attached to
<https://github.com/PerryLink/advisers/releases/tag/v0.5.1>; the tag object,
publish run, `verify-release` count and asset hashes are recorded in
[docs/RELEASING.md](docs/RELEASING.md) §13 once the publish completes.

### Features

- **Read-only mail follow-up** (`mail followup add|ls|check|show|dismiss|mark-replied`):
  a local, header-only state engine over the existing read-only IMAP mail store.
  It creates an ordinary commitment (`debtor: third`, `capability: none`, verbatim
  subject quote) plus a `waiting_replies` row, so `remind`/`today`/`who`/`morning`
  see the pending reply without any new reminder logic. Replies are detected only
  from `In-Reply-To`/`References`/`thread_root` headers with exact ids; automatic
  replies (`Auto-Submitted`, out-of-office subjects, mailer-daemon/postmaster/
  no-reply senders), foreign senders and fuzzy subject matches are recorded as
  ignored/warnings/`possibleReplies[]` and never flip the state. It **never sends
  mail, opens no connection, fetches no body and adds no egress path**; it is not
  exposed over MCP, DSH, receipt packs or Pet Brief. Default due is the anchor
  message time + 3 days at 18:00 Asia/Shanghai (`dueBasis: waiting-default`).
  See [docs/MAIL-FOLLOWUP.md](docs/MAIL-FOLLOWUP.md).
- **Schema v23, one single jump from v22** (migration step
  `fact-claim-fields-and-handoffs`; there is no second schema version in 0.5.1):
  `facts` gains the nine claim/evidence columns (`conditions`, `polarity`,
  `modality`, `revision_intent`, `valid_time_unknown`, `quote_source_kind`,
  `quote_source_id`, `quote_char_start`, `quote_char_end` — all nullable, the
  `valid_time_unknown` default `0`), `mail_messages` gains the thread headers
  (`in_reply_to`, `references`, `thread_root`, `direction`, `auto_submitted`, plus
  `idx_mail_thread`), three tables are added — `waiting_replies` (follow-up state,
  16 columns), `handoffs` and `handoff_claims` (the handoff *schema* only — 0.5.1
  ships no handoff CLI/read surface, the tables stay empty) — and five nullable
  reserved columns are added for the 0.6 customer-acceptance/payment-proof work
  (`deliveries.accepted_at/accepted_by/accept_method/accept_evidence_ref`,
  `payments.proof_sha256`; DDL only, no 0.5.1 command reads or writes them). All
  three tables join `DATA_TABLES` so export/import/bundle/backup carry them. The step is
  idempotent, writes the existing
  `state.db.before-migrate-v22-<ts>` managed backup before changing anything,
  rolls back as a unit and can be retried; reopening a migrated home does not
  create a second backup. The migration does **not** backfill history: mail
  synced before the upgrade has no stored headers and is reported as
  `unknown`/`no-threading-headers` instead of being guessed. A 0.5.0 binary opens
  a v23 database with `E_SCHEMA_NEWER`; downgrading means restoring the backup.
- **Verifiable exit drill and one-command digest expectation**: new
  `scripts/bundle-drill.mjs` runs source home -> `export --bundle` -> clean home ->
  `import --bundle --verify` -> re-export and asserts `dataDigest`/counts/table
  parity, plus tamper/extra-file/non-empty-home/no-credential/zero-network
  negatives plus a **v22 bundle -> v23 home** compatibility case; it is wired as a
  CI step (Node 22.16, after the restore drill) and as release evidence. Note the
  bundle `dataDigest` covers `DATA_TABLES` only — the ledger snapshot is protected by
  `SHA256SUMS` and asserted separately by the drill, so do not read `dataDigest` as
  "every ledger row is identical".
  `import --bundle --verify --expect-dataDigest <64hex>` turns the acceptance check
  into one pass/fail command (`--json` adds `expectedDigest`/`dataDigestMatch`; a
  mismatch is `E_BUNDLE_TAMPERED`, exit 1, zero writes to the target home).
  Bundles now carry a `FORMAT.md` (layout, table/field dictionary, `dataDigest`
  algorithm, minimal-reader pseudocode) covered by `SHA256SUMS`; bundles written by
  0.5.1 are **not** readable by the 0.5.0 CLI (strict layout), while 0.5.0 bundles
  remain verifiable/importable by 0.5.1 with a warning.
- **Disclosure issuance audit and host verification**: `context-pack create` now
  writes one local `context_pack.create` audit row (subject kind/id, purpose, item
  count, `manifestDigest`, salted `recipientHash`; never the recipient name) and
  `create --json` exposes it additively. MCP `advisers_pack_verify` dispatches on
  `manifest.format` so a host agent can verify a received context pack offline;
  the evidence-pack/receipt path keeps its exact previous output and the tool
  count stays 8 tools / 5 resources (tool names, descriptions and input schemas
  unchanged).
- **Release-level quality evidence**: [docs/QUALITY.md](docs/QUALITY.md) records
  every gate with its command, metric, `n` and unknowns; the release gate runs
  `check-eval-report --release` (a dirty tree or a failed gate fails the release)
  and `check-release --eval-evidence` consumes the five-slot release-evidence directory
  instead of trusting a stale local run; the report is uploaded as the
  `quality-reports-node-*` CI artifact and attached to the release by the operator.
  The independent human-gold tooling (`compute-agreement.mjs`/`adjudicate.mjs`) is
  included for review packets, but **no independent human gold has been run**, so
  `unknowns.humanGold` stays `null`. The deterministic baseline keeps its frozen
  bytes (recorded from the 0.4.3 tree); [docs/QUALITY.md](docs/QUALITY.md) states that
  provenance instead of silently re-recording it.
- **Docs**: new [docs/MAIL-FOLLOWUP.md](docs/MAIL-FOLLOWUP.md),
  [docs/QUALITY.md](docs/QUALITY.md) and
  [docs/ERRATA-0.5.0.md](docs/ERRATA-0.5.0.md); docs/PRICING.md,
  docs/COMMERCIAL.md and docs/FAQ.md skeleton pages state that pricing, evaluation
  terms and ordering are **not open yet** (owner decision D1/D8 pending), with the
  private enquiry channel; `docs/AGENT-INTEROP.md` records the corrected DSH
  catalog facts (no official DSH marketplace; the community catalog lists 6,808
  entries with 159 `PerryLink/*` entries and no `dsh-advisers` entry yet) and the
  host smoke table. 0.5.0 release-note corrections are collected in the errata page.

### Behaviour changes

- The v23 migration is **one-way** and runs once, with a managed
  `state.db.before-migrate-v22-*` backup before the step; there is no v22/v23
  dual-write, no lazy per-table migration and no second jump in this release. The
  upgrade suite covers fresh/upgrade/backup/rollback/idempotent-reopen and the
  v22-bundle-to-v23-home case; a real 0.5.0 binary opening a v23 database and a
  real Windows/200k-row upgrade were not exercised on a real install in this
  release (the `E_SCHEMA_NEWER` path is covered by the suite).
- `mail sync` now parses and stores `In-Reply-To`/`References`/`Auto-Submitted`.
  Mail already in the ledger keeps `thread_root = NULL` (reported as `unknown`);
  replies that arrive after the upgrade are detectable without a full re-sync.
- `import --bundle` accepts an optional `--expect-dataDigest`; the flag is
  additive and offline. Bundles written by 0.5.1 carry `FORMAT.md` and are not
  readable by 0.5.0 (old bundles remain readable by 0.5.1).
- `context-pack create` now appends an audit row (new audit action
  `context_pack.create`) and prints it in `--json`; the pack itself and its
  disclosure fields are unchanged.
- MCP `advisers_pack_verify` now accepts both the evidence-pack (unchanged
  output) and a context pack (`manifest.format: advisers-context-pack`); the tool
  count, resource count and schemas are unchanged (additive dispatch only).
- The release checklist consumes a release-quality report: `check-eval-report
  --release` and `check-release --eval-evidence` are now part of the pre-tag
  gate, and a missing/dirty report blocks the release.

### Known limits / not done

- **Read-only by design.** Mail follow-up never sends, never drafts, has no
  OAuth/Gmail/Microsoft 365, no IMAP write, no inbox IDLE and no daemon; the
  only network path is still an explicit `mail sync`. `possibleReplies[]` is a
  human review queue, not an automated answer detector. Mail/follow-up data is
  not exposed over MCP, DSH, receipt packs or Pet Brief, and `mail purge` leaves
  the follow-up rows readable (headers only).
- **Historical mail is not back-filled.** Old rows stay `unknown`; there is no
  `--full` re-fetch in 0.5.1.
- **Bundle v1 is still plaintext** (`--encrypted` remains a 0.6 item); new
  bundles are not downward-compatible with the 0.5.0 CLI. Context packs remain
  local checksum consistency, not a signature/trusted timestamp, and there is no
  recipient acknowledgement or revocation.
- **Quality gates are synthetic deterministic regression gates, not accuracy**
  claims: `unknowns.humanGold` stays `null`, no live-model report is shipped and
  there is no nightly CI run; reports are produced at release time (manual,
  recorded as such).
- **Legal texts are unchanged (v2026.11.4).** The new mail-thread header and
  follow-up state are local email metadata, not a new egress; the v2026.11.5
  revision (bundle/context pack/sync data rows) stays a separate decision (D10b)
  and no legal or privacy claim is made here.
- **Distribution**: the DSH community catalog has no `dsh-advisers` entry yet;
  the host smoke is recorded as configuration guidance, not as a verified
  third-party host matrix. Windows CI is Windows Server 2025; a real Windows 11
  client is still not covered.
- **Not in 0.5.1**: handoff/session brief, the memory read-side, encrypted
  bundle, `flow`, migration CSV import, AIGC labelling, portal/CRM/invoicing/
  sending, cloud MCP directories and paid marketplaces.
- Release mechanics (tag, publish, `verify-release` count, SBOM/asset hashes)
  are recorded in `docs/RELEASING.md` section 13; that record starts with `TBD`
  placeholders that the release operator fills in once the publish completes.

## 0.5.0 (2026-11-22)


"Portable, disclosable, verifiable" release. 0.5.0 adds no new AI capability
line; it turns the 0.4.x assets into artifacts a customer, another agent or a
future reader can check offline. **Zero database schema change (still v22), zero
new network path, zero new runtime dependency.** MCP stays 8 tools / 5 resources
and DSH stays 6 tools; no new MCP/DSH tool or resource is added.

Status: **published 2026-11-22.** npm `latest` = `0.5.0`, and `next` also points
at `0.5.0` after this release advanced it. The eight workspace packages are
lockstep at `0.5.0`: the six published packages (`advisers`, `advisers-core`,
`advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes`,
`dsh-advisers`) and the two private `advisers-link-*` packages held at the same
version. The eight internal workspace pins, the three version constants and
`pnpm-lock.yaml` follow; the six per-package `THIRD-PARTY-NOTICES.md` files were
regenerated (version line only; the dependency closure is unchanged from 0.4.3).
The six tarballs are published from GitHub Actions OIDC/Trusted Publishing with
SLSA provenance naming the release tag ref; verify with
`node scripts/verify-release.mjs --version 0.5.0 --tag latest --sbom artifacts/sbom.cdx.json --require-sbom`.
Release notes, the CycloneDX SBOM and `SHA256SUMS` are attached to
<https://github.com/PerryLink/advisers/releases/tag/v0.5.0>; the tag object,
publish run, `verify-release` count and asset hashes are recorded in
[docs/RELEASING.md](docs/RELEASING.md) §13 once the publish completes.

### Features

- **Portable home bundle v1** (`export --bundle <dir>` / `import --bundle <dir>
  --verify [--dry-run] [--replace]`): a plaintext directory with
  `manifest.json`, authoritative `ledger.json`, human-readable `facts.md` /
  `kb/*.md` / `pages/*.md`, `IMPORT.md` and `SHA256SUMS`. A whole home moves to
  another machine (or survives the product) without an account or network; the
  acceptance metric is `dataDigest`/counts parity. Import bootstraps a clean home
  or replaces a populated one after a pre-import managed backup, rebuilds compiled
  KB pages/FTS and clears a stale `sync.state.json`. Credentials, `audit.key`,
  `audit-anchor.json`, scheduler, logs, briefs, soul, workspace, mail cursors,
  undo, exports and receipts never travel. Bundle v1 is **plaintext**
  (`verificationBasis: local-checksums-only`; encryption is a later opt-in) and a
  bundle is `scope: local-all`, not a selective export. New `E_BUNDLE_*` codes.
- **Context pack v1** (`context-pack create|verify`): a bounded, one-way
  disclosure directory (`manifest.json` / `README.txt` / `SHA256SUMS`) with a
  subject, recipient, purpose enum (`client-delivery` / `external-review` /
  `handoff`), expiry and a disclosure block. `create` without `--ids`/`--yes`
  only lists read-only auto-assembled candidates (secrecy filtered before
  counting; `excluded.byReason{secrecy,stale,unsupportedKind,notFound}`);
  writing needs explicit selection plus recipient/purpose. Caps: <=16 items,
  item <=8 KiB, items <=32 KiB, manifest <=64 KiB, total <=256 KiB.
  `context-pack verify` is offline (no HOME, no DB, no network; exit 0/1) and
  `--expect-manifest-sha256` pins the manifest. Money amounts, mail bodies, KB
  full text, attachment bytes and file paths never enter a pack;
  `confersReadAuthority`/`confersExecutionAuthority` are always false; there is
  no import path. `evidence verify` dispatches context pack -> client pack ->
  receipt. New `E_CONTEXT_PACK_*` codes.
- **Read disclosure in MCP/DSH**: the five MCP read tools and five resources gain
  an additive `disclosure{surface,tool,basis,callId,fields,view,clearance,
  protectedExcluded,truncated,audited,digest}` block and per-row `view`
  (`verified|pending|historical|derived`); the single `mcp.call` audit row carries
  the call id/counts/field names/digest (metadata only). Legacy 8-tool/5-resource
  and DSH 6-tool payloads are otherwise unchanged: stripping the new fields
  reproduces the 0.4.3 bytes. DSH never writes the local audit chain, so its
  disclosures are always `audited:false` with a fixed warning.
- **Snapshot sync v2 and conflict precheck**: new snapshots record
  `dbMtimeMs/dbSha256/sourceSchemaVersion` (v1 payloads remain readable);
  `$ADVISERS_HOME/sync.state.json` stores the last push/pull baseline; push/pull
  refuse a proved stale overwrite (`E_SYNC_CONFLICT`) unless `--force` (which
  keeps and prints a `.before-sync-*` backup); `sync status --check` reports
  `conflict/localChanged/remoteAdvanced` as a read-only query. The transfer
  semantics remain whole-database last-writer-wins: this is a refusal guard, not
  a merge.
- **Onboarding**: `setup` (7 idempotent steps, `--dry-run`, `--json`, non-TTY
  matrix; its own TOS refusal leaves HOME byte-empty), `demo` (steps run against
  an isolated temp demo home; synthetic "one consulting delivery", zero
  model/network; the CLI's TOS gate still applies; `--clean` only removes a
  directory this run created under the OS temp root), `help <topic>` /
  `help --list` (10 task topics with Chinese
  aliases whose pages are byte-identical) and Chinese help pages. The planned
  193-code Chinese error-hint layer (`lib/error-hints.zh-CN.js`) did **not** ship
  in 0.5.0; that claim is narrowed — see
  [docs/ERRATA-0.5.0.md](docs/ERRATA-0.5.0.md).
- **Data safety**: fail-closed managed backup before destructive commands
  (purge/kb purge/mail purge/client merge/`import --replace`); `doctor
  --check-db --json` gains an additive `backup{status,managedCount,
  newestManaged,...}` block without changing its exit code.
- **Quality evidence**: evaluation report `schemaVersion: 2` with explicit
  `unknowns`/null dimensions and a `check-eval-report` gate (`modelQuality:0`
  must fail); memory/projection/model-contract deterministic suites and the
  KB-retrieval/mail-local gold sets behind the release gate. "Regression gate
  passes" is not an accuracy claim; independent human gold remains `null` until
  the owner decision.
- **Docs**: new [docs/PORTABILITY.md](docs/PORTABILITY.md),
  [docs/CONTEXT-PACK.md](docs/CONTEXT-PACK.md) and
  [docs/AGENT-INTEROP.md](docs/AGENT-INTEROP.md); rewritten
  [docs/SYNC.md](docs/SYNC.md); positioning updated to "verifiable delivery &
  commitment layer" with an explicit not-do list; MCP/CLI-JSON received the
  0.5.0 additive surfaces.

### Behaviour changes

- `sync push --dry-run` is now genuinely read-only: no snapshot, no audit row,
  no checkpoint, no `sync.state.json` write. 0.4.3 only advertised the flag in
  help while still writing; a script that relied on that side effect is broken by
  design.
- The disclosure command name is `context-pack create|verify`. The earlier
  `pack context`/`pack verify` names from one plan draft do not exist and have no
  alias. `deliveries --pack`/`--receipt` are unchanged, and MCP
  `advisers_pack_verify` still verifies evidence-pack v1 only.
- A bundle is plaintext: `export --bundle --encrypted` is refused in 0.5.0 and
  `import --bundle` requires an explicit `--replace` before overwriting a
  populated ledger. Do not present a bundle as encryption, a signature, a trusted
  timestamp or a compliance artifact.
- `demo` is a real workflow demo (about ten child commands), not a five-second
  preview: its runtime is not a contract, and the demo home is kept (no automatic
  deletion).
- TOS exemptions for read-only/untrusted-directory verification:
  `import --bundle --verify --dry-run`, `context-pack verify`, `setup` (its first
  step is a read-only preflight; lib/setup re-checks TOS before any write) and
  `--help` work without consent. Real imports, real pushes/pulls and
  `context-pack create` stay gated; `--replace` re-confirms the terms.
- MCP and CLI JSON changes are additive; the new error codes are registered as
  0.5.0 additive (`E_BUNDLE_*`, `E_CONTEXT_PACK_*`, `E_SYNC_CONFLICT`,
  `E_SYNC_STATE_INVALID`, `E_DEMO_STEP`).

### Known limits / not done

- **Bundle v1 is not encrypted.** `--encrypted` is a later opt-in, not a 0.5.0
  claim. A bundle contains customer, mail, KB and money data in plaintext; store
  it accordingly.
- **Context packs are CLI-only.** They are not exposed over MCP/DSH, are not
  importable, and MCP `advisers_pack_verify` does not verify them.
- **No merge and no background sync.** Sync remains manual, whole-database,
  last-writer-wins with a conflict refusal guard; there is no daemon, no
  continuous sync and no multi-writer resolution. A successful real `sync pull`
  still prints the human summary even with `--json`; `sync pull --dry-run --json`
  is the machine-readable pull plan.
- **Not in 0.5.0**: handoff/session brief, v23 migration, mail follow-up,
  `flow`, `draft-eml`/`notice`/monthly report subscriptions, OAuth/IMAP write,
  sending/calendar write-back, CRM/portal, hosted payments/e-sign, cloud MCP
  directories/paid MCP, plugin marketplace, mobile app, vector retrieval and
  default encryption.
- **Not verified in 0.5.0**: real-machine Windows 11 client smoke for the new
  surfaces (CI coverage is recorded at the release commit); third-party
  Codex/Goose/OpenClaw host integrations are configuration guidance only; no
  independent human gold or usability pass has been completed.
- Release mechanics (tag, publish, `verify-release` count, SBOM/asset hashes)
  are recorded in `docs/RELEASING.md` section 13; that record starts with `TBD`
  placeholders that the release operator fills in once the publish completes.
- **Errata:** see [docs/ERRATA-0.5.0.md](docs/ERRATA-0.5.0.md) for the
  corrections to the 0.5.0 release notes that are not in this tag tree
  (`REACH.md`/`UX-TESTING.md` not shipped, the narrowed Chinese error-hint claim,
  and the memory `decay` example not being part of the deterministic suite).

## 0.4.3 (2026-11-22)

Patch release on the 0.4.2 tree. **No schema migration, no new runtime
dependency and no frozen-shape change**: the ledger stays schema v22, the
packaged and public legal texts stay **v2026.11.4 (2026-11-21)**, and the
published 0.4.0/0.4.1/0.4.2 CLI JSON, MCP and DSH shapes keep their meaning.
0.4.3 carries the mainline follow-up work that landed after the `v0.4.2` tag —
Chinese relative dates for `--due`, local-rule `capture` plus the read-only
`inbox`, the explicit-null `doctor --report` / `privacy --prove --brief` /
`profile` trust outputs, the enhanced `remind --ics` export and the
per-commitment notification cooldown, quote/proposal schema v2 payment
channels and the receivable CSV export, the end-to-end restore drill, the
global `--help` short-circuit and the `mail sync --watch` JSON/exit contract —
plus the documentation restated for this tarball.

Status: **published 2026-11-22.** npm `latest` = `0.4.3`, and `next` also points
at `0.4.3` after this release advanced it. The eight workspace packages are
lockstep at `0.4.3`: the six published packages (`advisers`, `advisers-core`,
`advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes`,
`dsh-advisers`) and the two private `advisers-link-*` packages held at the same
version. The eight internal workspace pins, the three version constants and
`pnpm-lock.yaml` follow; the six per-package `THIRD-PARTY-NOTICES.md` files were
regenerated (version line only; the dependency closure is unchanged from 0.4.2).
The six tarballs are published from GitHub Actions OIDC/Trusted Publishing with
SLSA provenance naming the release tag ref; verify with
`node scripts/verify-release.mjs --version 0.4.3 --tag latest --sbom artifacts/sbom.cdx.json --require-sbom`.
Release notes, the CycloneDX SBOM and `SHA256SUMS` are attached to
<https://github.com/PerryLink/advisers/releases/tag/v0.4.3>; the tag object,
publish run, `verify-release` count and asset hashes are recorded in
[docs/RELEASING.md](docs/RELEASING.md) §13 once the publish completes.

### Chinese relative dates for `--due` (behaviour change)

- `commit add/edit --due` and `receivable add/edit --due` now resolve Chinese
  relative dates and date-only ISO instead of writing the raw string: 今天 /
  明天 / 后天 / 大后天, 本周X / 下周X, 月底 / 季度末 / 年底, calendar dates
  (11月28日 / 2027年1月10日), N 天后 / N 周后 / N 个月后, an explicit time of
  day (下周三下午3点半前), a bare `YYYY-MM-DD` (that day 18:00 Asia/Shanghai),
  an ISO timestamp (passed through byte-for-byte) and any other
  `Date.parse`-able string. Human output adds a
  `due 解析：…` line and `--json` adds a `due:{raw,at,calendar,basis,ambiguous}`
  object.
- **Behaviour change:** 0.4.2 stored a non-ISO `--due` verbatim and silently;
  it is now parsed to an instant, or fails with `E_DUE_UNRESOLVED` (no
  date/time found) or `E_DUE_CONFLICT` (several different dates in one
  expression). The raw string is never written to the ledger. Ambiguous
  expressions (周五前, 月底前, 半个月后) still resolve and set `ambiguous: true`
  rather than guessing silently.

### Local capture and the read-only inbox (behaviour change)

- `advisers capture` now reads stdin with `--file -` (or a positional `-`), so a
  pasted note never has to be written to a temporary file; `--rules` / `--local`
  force the deterministic local extractor even when a model key is set, and
  `--source wechat|meeting|email|note|stdin|transcript|contract` records the
  provenance channel (default `wechat`).
- The local rules are the same rules as `mail extract --local` (verbatim quote,
  relative dates, money, client hints) plus a clause-level negation guard
  (`我不会在周五前交付` is not a promise) and a conversation source pointer
  `capture:<sha256(text)[0:16]>`; they are zero-model and zero-network, cap
  input at 20,000 characters and produce pending commitments only — nothing is
  auto-accepted.
- **Behaviour change:** with no `ADVISERS_API_KEY`, `capture` no longer fails
  with a key error: it runs the local rules, prints a `[local]` note on stderr
  and exits 0. `capture --model` keeps the 0.4.2 key requirement and its
  missing-key exit 1. Empty and over-long input fail closed with the new
  `E_CAPTURE_EMPTY` / `E_CAPTURE_TOO_LONG` codes.
- `advisers inbox ls|show [--json]` is the read-only review surface over those
  pending candidates: pending only, source filter before counting, matter-secrecy
  clearance before paging (`protectedExcluded` count; protected ids and quotes
  are never returned), quotes sanitised to one line capped at 120 code points.
  Nothing is accepted here — `memory accept`/`memory reject` remain the write
  path. Missing / non-pending ids are `E_CANDIDATE_NOT_FOUND`; an
  above-clearance id is `E_POLICY_DENIED`.

### Trust outputs: `doctor --report`, `privacy --prove --brief`, `profile`

- `advisers doctor --report [--json]` emits a `reportVersion: 1` report whose
  quality/verification dimensions (`modelQuality`, `semanticCorrectness`,
  `captureQuality`, `independentGoldStandard`, `realMailAccount`,
  `win11RealMachine`, `windowsClientIme`, `officeAppFidelity`,
  `externalTimestamp`) are explicitly `null`, each with one reason in
  `nulls[]`, plus stable notices and limitations. `ok` only mirrors the check
  table; an unmeasured dimension is never reported as `0`, `false` or `PASS`.
  `--report` is a read-only mode and cannot be combined with `--repair`.
- `advisers privacy --prove --brief` prints a fixed four-line card
  (`at-rest`, `sync`, `export`, `egress`) condensed from PRIVACY/SYNC/
  AT-REST-VAULT, and `--json` returns the structured brief (`briefVersion: 1`).
  Without `--brief` the full 0.4.2 facts/self-check output is unchanged.
- `advisers profile show|export` is a read-only projection of the `preferences`
  table grouped by scope then kind, carrying `authority`, `lastConfirmed`, the
  0.8/30-day decay projection and a `dataSha256` over exactly the visible
  fields; `export` writes Markdown/JSON only with an explicit `--out` (0600).
  No model, no network, no ledger write, and two runs over the same rows are
  byte-identical.

### Reminders: enhanced ICS and the 24h notification cooldown (behaviour change)

- `advisers remind --ics [path]` now writes an explicit `VTIMEZONE`
  (`TZID=Asia/Shanghai`), a local-wall `DTSTART;TZID=…`, an
  `X-ADVISERS-COMMITMENT-ID` property per event and the commitment id appended
  to every `VALARM DESCRIPTION`, so a TickTick/Feishu/Outlook import can match
  an alarm back to the local row. Human and `--json` reminder output is
  unchanged. **Behaviour change:** the CLI `--ics` bytes differ from 0.4.2; the
  library `toIcs()` default (no `tzid`, no `alarmCommitmentId`) keeps its 0.4.2
  bytes for existing callers.
- `remind --deliver --notify` adds a per-commitment 24-hour notification
  cooldown: a commitment notified within the window is skipped from the
  notification batch (channel `cooldown-suppressed`), while the local
  `reminders.log` line is still written for every delivery and
  `--force-notify` bypasses the cooldown for one explicit run. Bookkeeping is
  local metadata only (`notify:cooldown:*`, pruned after 7 days) and adds no
  egress.

### Money: quote/proposal schema v2 and receivable CSV

- `template quote` / `template proposal` accept an explicit `schemaVersion: 2`
  document with `payment.channels[]`: `bank`, `wechat`, `alipay`,
  `stripe_link` and `wise_link`. Bank accounts must be masked
  (`****1234` / `尾号1234`), full 13–19 digit accounts and full mainland mobile
  numbers are rejected, payment links must be `https` on `stripe.com` /
  `wise.com` (or their subdomains), unknown fields fail closed and a document
  carries at most 8 channels. v1 documents still reject `payment.channels`
  (no silent v1 behaviour change), and v2 output records `templateVersion: "2"`.
- `verify --content --template quote` on a v2 document adds the
  `quote.payment_channels`, `quote.payment_url` and `quote.no_full_account`
  checks; the existing template checks keep their meaning.
- `receivable export --out <file> [--bom] [--clearance n] [--json]` writes the
  RFC 4180 CSV an accountant can import: 16 fixed columns, CRLF, deterministic
  order (overdue first, due date, createdAt desc, id), no totals row,
  formula-injection neutralised with a leading apostrophe, 0600 file. `--out -`
  streams only the CSV to stdout, an explicit `--out` is required (no HOME
  default path), and `--json` returns metadata only — no client names or
  amounts, with `protectedExcluded` counting the clearance-filtered rows.

### Mail watch JSON and exit codes (behaviour change)

- `advisers mail sync --watch` gains the machine contract: `--once` bounds a
  single round, `--json` prints one final summary on stdout (per-round lines
  go to stderr) and `--json-lines` prints one JSON document per round with the
  summary last. Exit codes: `0` at least one successful round, `1` every round
  or the configuration failed, `130` SIGINT, `143` SIGTERM; the summary names
  `interruptedBy`. An empty account list fails immediately with `E_MAIL_CONFIG`
  (no empty round), and invalid loop/output combinations are `E_USAGE` before
  any round runs.
- **Behaviour change:** 0.4.2 printed human round lines only; the human watch
  keeps round-by-round lines on stderr and one final line on stdout, and
  scripts that consumed the old stdout must switch to `--json-lines` for round
  data. Process exit codes are now the documented 0/1/130/143 set.

### Global `--help` short-circuit (behaviour change)

- `--help` / `-h` anywhere — top level or after any command or nested
  subcommand — is a pure help request: it prints the usage (specific where the
  command has one, generic otherwise), exits 0 and executes no side effect.
  `init --help` writes no `soul.md`, `purge --help` reads no matter id,
  `ui --help` starts nothing, and help no longer requires TOS acceptance or a
  home. **Behaviour change:** several 0.4.2 subcommands executed or failed with
  `E_USAGE` on `--help`; they now short-circuit before any work.

### Restore drill

- `node scripts/restore-drill.mjs` runs an end-to-end round trip on a throwaway
  `ADVISERS_HOME` created under the OS temp directory (the real home is never
  read or written): `init` -> seed a commitment and a KB document -> managed
  `backup` -> mutate the ledger and delete the KB document -> `restore
  --dry-run` (the audit-anchor gate refuses the time travel without
  `--allow-anchor-behind`) -> `restore --yes --allow-anchor-behind` -> assert
  counts, the `export --all` `dataDigest`, the audit head (backup rows plus one
  `db.restore` row), backup verification and `doctor --check-db`. It prints one
  PASS/FAIL JSON object and exits 0/1; `test/restore-drill-e2e.test.js` covers
  the PASS path plus the FAIL/usage paths. Linux CI runs it once on Node 22.16
  (Windows is not wired yet; the library-level restore matrix stays in
  `windows-full`).

### Error registry, contracts and eval

- Five error codes are registered and documented: `E_CANDIDATE_NOT_FOUND`,
  `E_CAPTURE_EMPTY`, `E_CAPTURE_TOO_LONG`, `E_DUE_CONFLICT` and
  `E_DUE_UNRESOLVED` (all exit 1, `since: 0.4.3`), for **193 CLI codes**;
  `contracts/errors/codes.v1.json` and `docs/ERROR-CODES.md` are regenerated.
  `check-contracts` reports **90 checks PASS** with the error layer green, and
  the frozen v1 CLI/MCP/DSH shapes keep their meaning; the new commands and
  flags are documented additively in [docs/CLI-JSON.md](docs/CLI-JSON.md)
  §0.4.3 additive surfaces.
- `eval:det` keeps its 30 cases / 277 checks default run (0.4.3 adds no new
  case); the `exit` group's missing-key probe now uses `capture --model`, since
  keyless `capture` is a successful local run as of this release.

### Docs

- Current-version statements move to 0.4.3 across the READMEs and the status
  headers (`ARCHITECTURE`, `QUICKSTART`, `PERFORMANCE`, `SECURITY`, `SBOM`,
  `EVAL`, `CONTRACTS`, `WINDOWS`, `DELIVERY-RECEIPT`, `KB`, `CLI-JSON`,
  `CLIENTS`, `MCP`, `POSITIONING`, `RELEASING`, `contracts/README`,
  `eval/det/README`); the 0.4.2/0.4.1/0.4.0 sections, §13 release records and
  the audit/quality history keep their historical wording. The six
  per-package `THIRD-PARTY-NOTICES.md` files were regenerated for the new
  version line.

Release gates on the 0.4.3 tree: `check-docs`, `check-release` and
`check-licenses` pass after the version/docs bump; `check-contracts` passes with
**90 checks** and **193 registered error codes**; the 14 targeted 0.4.3 test
files pass (129 tests) and `node scripts/restore-drill.mjs` passes on Linux
(Node 24.22.1). The post-publish `verify-release` run and its check count are
recorded in [docs/RELEASING.md](docs/RELEASING.md) §13 once the publish
completes.

Still not in 0.4.3: model-backed `kb compile`/`kb ask`, embeddings/vector
search, model mail extraction, a full PolicyGrant with exit 4-6, DSH ledger
writes, TUI history persistence, Pet Brief v3, Homebrew/winget/MSI packaging,
OAuth/CalDAV/SMTP, a resident daemon or inbox IDLE watch, an independent human
gold set, the Wave/Xero/FreshBooks CSV column profiles and the external legal
review — plus the Windows IME/Office/OneDrive/Terminal large-path items listed
in [docs/WINDOWS.md](docs/WINDOWS.md) §8.

## 0.4.2 (2026-11-22)

Patch release on the 0.4.1 tree. **No schema migration, no new runtime
dependency and no change to a frozen contract**: the ledger stays schema v22,
the packaged and public legal texts stay **v2026.11.4 (2026-11-21)**, and the
published 0.4.0/0.4.1 CLI JSON, MCP and DSH shapes keep their meaning. 0.4.2
carries the mainline follow-up work that landed after the `v0.4.1` tag — manual
fact entry, the read-only IMAP probe, the foreground mail watch, the sync-pull
preview, the backup-age hint in `doctor --check-db`, the subcommand `--help`
consistency pass, the local mail-extraction quality gate and the audit-driven
documentation corrections — plus the documentation restated for this tarball.

Status: **published 2026-11-22.** npm `latest` = `0.4.2`, and `next` also points
at `0.4.2` after this release advanced it. The eight workspace packages are
lockstep at `0.4.2`: the six published packages (`advisers`, `advisers-core`,
`advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes`,
`dsh-advisers`) and the two private `advisers-link-*` packages held at the same
version. The eight internal workspace pins, the three version constants and
`pnpm-lock.yaml` follow; the six per-package `THIRD-PARTY-NOTICES.md` files were
regenerated (version line only; the dependency closure is unchanged from 0.4.1).
The six tarballs are published from GitHub Actions OIDC/Trusted Publishing with
SLSA provenance naming the release tag ref; verify with
`node scripts/verify-release.mjs --version 0.4.2 --tag latest --sbom artifacts/sbom.cdx.json --require-sbom`.
Release notes, the CycloneDX SBOM and `SHA256SUMS` are attached to
<https://github.com/PerryLink/advisers/releases/tag/v0.4.2>; the tag object,
publish run, `verify-release` count and asset hashes are recorded in
[docs/RELEASING.md](docs/RELEASING.md) §13 once the publish completes.

### Manual fact entry (`fact add`)

- `advisers fact add <subject> <predicate> <object> --quote "evidence"` is the
  manual write side of the facts table: it records `authority="user"`,
  `status="confirmed"`, `confidence=1` and an `evidence:[{quote, source?}]`
  array, with optional `--matter`, `--valid-from`, `--source` and
  `--supersedes`, and returns `{ok, command:"fact add", fact, deduped, audit}`.
- `--doc` + `--relation source|mentions` maintains the explicit
  `kb_fact_links` row in the same transaction (`--relation` defaults to
  `source` when `--doc` is given). The fact, the supersede chain, the KB link
  and one `fact.add` audit row commit atomically; any failure rolls the whole
  entry back. Repeating the same active identity returns `deduped: true`
  instead of a second fact, and a missing/empty `--quote` fails with `E_USAGE`
  — no fact is accepted without evidence.

### Mail: read-only probe and foreground watch

- `advisers mail account test <ref> [--mailbox INBOX] [--timeout <seconds>] [--json]`
  probes an existing account read-only: TLS/STARTTLS, LOGIN, CAPABILITY and
  EXAMINE, then LOGOUT. It returns `{ok, command:"mail account test", accountId,
  host, port, tls, mailbox, latencyMs, uidValidity, messages, capabilities}`,
  never FETCHes a body, writes no mail rows and keeps the existing 30s bound.
  The built-in local `.eml` account has no server and fails closed with
  `E_MAIL_CONFIG` without network.
- `advisers mail sync --watch [--interval 300s] [--max-runs n]` keeps the
  explicit foreground command alive: each round opens the ledger, syncs and
  closes it again (an idle watch holds no writer lock), a failed round backs
  off from 5s up to 5min, and Ctrl+C/SIGTERM stops after the in-flight round
  with exit code 130. `--interval` accepts 1s..24h and `--max-runs` bounds a
  run. This is a foreground poll, not a daemon: no IDLE, no inbox listener and
  nothing survives the process. `mail sync --help` and the other family
  `--help` requests print their own usage before TOS acceptance.

### Sync preview and `doctor` backup age

- `advisers sync pull --dir <dir> --dry-run [--file name] [--force] [--json]`
  runs the full pull decision path — snapshot selection, decryption, SHA-256
  verification and local-state checks — but never swaps the database and
  writes no backup, temp file or audit row. It returns
  `wouldChange`/`wouldStatus`/`wouldBackup` plus the same warnings a real pull
  would report; the non-dry-run behaviour is unchanged.
- `advisers doctor --check-db` now appends the age of the newest managed backup
  to the `db-backup` row (`age <n.n>d`) and hints at `advisers backup` when it
  is older than seven days. The age is informational: a readable old backup
  still passes.

### Subcommand help and the local quality gate

- Subcommand `--help` is a pure help request again: `kb add --help`,
  `mail account add --help`, `client show --help`, `project show --help`,
  `doctor --help`, `mail sync --help` and `sync --help` print their own usage
  instead of failing with `E_USAGE`. `--help`/`-h` anywhere is now TOS-exempt,
  so it also works on a fresh home before consent.
- The CLI contracts are unchanged (90 checks): the new commands are documented
  additively in [docs/CLI-JSON.md](docs/CLI-JSON.md) and do not alter the
  frozen v1 entries.
- `pnpm eval:mail-local` runs the new local mail-extraction gold set: 30
  synthetic `.eml` fixtures (20 commitment-bearing, 10 negative) with 21 labelled
  commitments. It gates candidate precision/recall/F1, due-date accuracy and author
  accuracy, exits non-zero below threshold and is wired into the Linux CI test
  job. Baseline: **precision 95.2%, recall 95.2%, due 89.5%, author 100%**. The
  labels are author-written and the four known limitations are documented in
  `eval/mail-local-gold/README.md`: this is a zero-model/zero-network
  regression gate for the local rules, not an independent human gold set or a
  general accuracy claim.

### Audit-driven documentation corrections

- README/README-zh and [docs/POSITIONING.md](docs/POSITIONING.md) restate the
  local-workbench positioning and its non-goals (no resident recording, mobile
  app or automatic sending); EVAL marks the `windows-full` job as blocking;
  WINDOWS separates the Windows Server 2025 CI image from the Windows 11
  real-machine record; KB/CLIENTS/REMINDERS add the verified boundaries; the
  new [docs/AUDIT-2026-11-22.md](docs/AUDIT-2026-11-22.md) records the audit
  summary and the unresolved gaps.
- Current-version statements move to 0.4.2 across the READMEs and the status
  headers (`ARCHITECTURE`, `QUICKSTART`, `PERFORMANCE`, `SECURITY`, `SBOM`,
  `EVAL`, `CONTRACTS`, `WINDOWS`, `DELIVERY-RECEIPT`, `KB`, `CLI-JSON`,
  `CLIENTS`, `MCP`, `POSITIONING`, `RELEASING`); the 0.4.1 and 0.4.0 sections
  keep their historical record unchanged.

Release gates on the 0.4.2 tree: `check-docs`, `check-release` and
`check-licenses` pass after the version/docs bump. The 0.4.1 follow-up tree
(commit `0c9de72`) had already recorded `check-contracts` at **90 checks**,
`pnpm eval:det` at **30 cases / 277 checks**, `pnpm eval:mail-local` PASS (the
baseline above), `check-tos --release`, the security/fault-injection suites and
`pack-smoke` green, plus 55 targeted 0.4.2 tests in seven new test files; CI run
`44975234220` was green on Linux (Node 22.16/24), `windows-smoke` and the
blocking `windows-full` (Node 22.16/24). The post-publish `verify-release` run
and its check count are recorded in [docs/RELEASING.md](docs/RELEASING.md) §13.

Still not in 0.4.2: model-backed `kb compile`/`kb ask`, embeddings/vector
search, model mail extraction, a full PolicyGrant with exit 4-6, DSH ledger
writes, TUI history persistence, Pet Brief v3, Homebrew/winget/MSI packaging,
OAuth/CalDAV/SMTP, a resident daemon or inbox IDLE watch, an independent human
gold set and the external legal review — plus the Windows IME/Office/OneDrive/
Terminal large-path items listed in [docs/WINDOWS.md](docs/WINDOWS.md) §8.

## 0.4.1 (2026-11-21)

Same-day follow-up patch on the 0.4.0 feature release. **No schema migration, no
new runtime dependency and no change to a frozen contract**: the ledger stays
schema v22 and the published 0.4.0 CLI JSON/MCP/DSH shapes keep their meaning.
0.4.1 carries the mainline closeout that landed after the `v0.4.0` tag — the
review links, the reminder delivery policy, the expanded deterministic eval
groups, the documented-additive CLI contracts and the real-Windows machine smoke
— plus the documentation restated for this tarball.

Status: **published 2026-11-21.** npm `latest` = `0.4.1`, and `next` also points
at `0.4.1` after this release advanced it. The eight workspace packages are
lockstep at `0.4.1`: the six published packages (`advisers`, `advisers-core`,
`advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes`,
`dsh-advisers`) and the two private `advisers-link-*` packages held at the same
version. The eight internal workspace pins, the three version constants and
`pnpm-lock.yaml` follow; the six per-package `THIRD-PARTY-NOTICES.md` files were
regenerated (version line only; the dependency closure is unchanged from 0.4.0).
The packaged and public legal texts stay **v2026.11.4 (2026-11-21)** — this patch
does not revise them — and schema v22 keeps the one-way migration rule from
0.4.0. The six tarballs are published from GitHub Actions OIDC/Trusted Publishing
with SLSA provenance naming the release tag ref; verify with
`node scripts/verify-release.mjs --version 0.4.1 --tag latest --sbom artifacts/sbom.cdx.json --require-sbom`.
Release notes, the CycloneDX SBOM and `SHA256SUMS` are attached to
<https://github.com/PerryLink/advisers/releases/tag/v0.4.1>.

### KB and mail review links

- `advisers kb link <doc> <fact> [--relation source|mentions]` and `kb unlink`
  maintain explicit `kb_fact_links` rows: the document -> fact association is a
  user decision, validated (both ids must exist) and audited (`kb.link` /
  `kb.unlink`), and fails closed rather than guessing. `kb show --chunks` /
  `fact show --json` expose the linked rows; no model or network path is added.
- `advisers mail link <message> [--client/--project/--commitment/--fact]` and
  `mail dismiss <message> [--reason]` turn the mail review queue into explicit
  decisions (`mail.link` / `mail.dismiss` audit rows, id validation, fail
  closed). Hints remain display-only; nothing is bound automatically. This also
  fixes a `mailLink` SQLite binding bug where an undefined `projectId` was bound
  instead of `NULL`.

### Reminder delivery policy (`remind --deliver --notify`)

- `--quiet-hours HH:MM-HH:MM` is now enforced at delivery time (cross-midnight
  windows included). It suppresses only the notification channel: the local
  `reminders.log` line is always written, and the recorded channel is
  `quiet-suppressed` with the suppression audited.
- Same local day + same commitment/bucket/rule is deduplicated: a second
  delivery is recorded with channel `deduped` and is not sent again. The
  bookkeeping lives in local metadata only (`notify:dedupe:*`, 30-day cleanup)
  and adds no egress.
- `--force-notify` bypasses both policies for one explicit run. The opt-in
  webhook signature and payload bytes are unchanged.

### Deterministic eval and CLI contracts

- `eval:det` gains three fully deterministic groups: **kb** (4 cases), **mail**
  (2) and **policy** (4) — 10 cases / 95 checks — for **30 cases / 277 checks**
  in the default run. They use a temporary `ADVISERS_HOME`, fixed
  `TZ=Asia/Shanghai`, no model key and no network; the committed baseline is
  unchanged.
- CLI contracts stay documented-additive: `cli/commands-v1.json` adds 38
  `x-documented-additive` commands, `read-models-v1.schema.json` adds 77 `$defs`
  and the vectors add 76 cases. `check-contracts` grows from 49 to **90 checks**
  and now validates documented-additive defs/commands/vectors too; the frozen v1
  entries keep their meaning.

### Windows real-machine evidence

- A manual smoke run on **Windows 11 25H2 x64 (build 26200.9974)**, Windows Node
  v24.22.1 and PowerShell 5.1 exercised 25 commands in a temporary `%TEMP%`
  home. The run was fixed to the published 0.4.0 tag-identical `bin` (`git archive`;
  `bin/advisers.js` sha256
  `c91d8e2630b92ed769295eb41f41dcca5e0e30cd75b5abfae8237b27cdfe9cd2`) because the
  0.4.1 wiring landed after the tag; that wiring is covered by the package tests and
  CI, and this smoke is the real-machine record for the 0.4 line. Commands:
  `--version`, `init`, `status`, `commit add/ls`, `kb add/ls/search`,
  `search --scope all`, `doctor --check-db`, `backup`, `export --all`,
  `import --replace` and `tos status` — **29/29 assertions PASS**, including
  Chinese text, GB18030 input, and Chinese/space filesystem paths. The export
  JSON contains no absolute paths, KB rows keep only basenames, and the real
  `C:\Users\<user>\.advisers` was never created. The WSL-mounted-checkout
  symlink limitation (`jszip` `ERR_MODULE_NOT_FOUND`, missing policy pack) is
  documented in `docs/WINDOWS.md` and is a checkout-assembly limit, not a product
  defect.
- CI on the follow-up commit `5373055` was green (run `44891176769`): Linux
  `test` on Node 22.16/24, `windows-smoke` and blocking `windows-full` on Node
  22.16/24.

### Docs

- [docs/KB.md](docs/KB.md), [docs/CLI-JSON.md](docs/CLI-JSON.md),
  [docs/CLIENTS.md](docs/CLIENTS.md), [docs/REMINDERS.md](docs/REMINDERS.md),
  [docs/CONTRACTS.md](docs/CONTRACTS.md), [docs/EVAL.md](docs/EVAL.md) and
  [eval/det/README.md](eval/det/README.md) are updated: additions that were
  labelled "main after 0.4.0" / "next patch" are now shipped in 0.4.1.
- Current-version statements move to 0.4.1 across the READMEs and the status
  headers (`ARCHITECTURE`, `QUICKSTART`, `PERFORMANCE`, `SECURITY`, `SBOM`,
  `EVAL`, `CONTRACTS`, `WINDOWS`, `DELIVERY-RECEIPT`, `KB`, `CLI-JSON`,
  `CLIENTS`, `RELEASING`); the 0.4.0 sections keep their historical record
  unchanged.

Release gates on the follow-up tree: `check-docs`, `check-release`,
`check-licenses`, `check-contracts` (90 checks), `pnpm eval:det` (30 cases / 277
checks), `check-tos --release`, the security/fault-injection suites and
`pack-smoke` all pass. The post-publish `verify-release` run and its check count
are recorded in [docs/RELEASING.md](docs/RELEASING.md) §13.

Still not in 0.4.1: model-backed `kb compile`/`kb ask`, embeddings/vector
search, model mail extraction, a full PolicyGrant with exit 4-6, DSH ledger
writes, TUI history persistence, Pet Brief v3, Homebrew/winget/MSI packaging and
the external legal review — plus the Windows IME/Office/OneDrive/Terminal
large-path items listed in [docs/WINDOWS.md](docs/WINDOWS.md) §8.

## 0.4.0 (2026-11-21)

"Local knowledge, mail and money" feature release. 0.4.0 is the single 0.4 line
approved for this cycle and carries all ten 0.4 directions — the knowledge base,
IMAP mail entry, the interactive shell, proactive briefs, the policy/evidence
subset, receivables and client packs, MCP modern dual-era, Windows CI plus a
portable ZIP, the v2026.11.4 legal revision, and the docs/release closeout — on
top of one **schema v22** migration. The default posture is unchanged: every new
local command works offline and without a model call, there is still no
background daemon, and IMAP sync is the one new explicit network path (TLS-only,
user-invoked, read-only).

Status: **published 2026-11-21.** npm `latest` = `0.4.0`, and `next` also points
at `0.4.0` after this release advanced it. The eight workspace packages are
lockstep at `0.4.0`: the six published packages (`advisers`, `advisers-core`,
`advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes`,
`dsh-advisers`) and the two private `advisers-link-*` packages held at the same
version. The eight internal workspace pins, the three version constants and
`pnpm-lock.yaml` follow; the six per-package `THIRD-PARTY-NOTICES.md` files were
regenerated (version line only; the dependency closure is unchanged). The
packaged and public legal texts are **v2026.11.4 (2026-11-21)**. The six tarballs
are published from GitHub Actions OIDC/Trusted Publishing with SLSA provenance
naming the release tag ref; verify with
`node scripts/verify-release.mjs --version 0.4.0 --tag latest --sbom artifacts/sbom.cdx.json --require-sbom`. Release notes, the CycloneDX
SBOM and `SHA256SUMS` are attached to
<https://github.com/PerryLink/advisers/releases/tag/v0.4.0>.

### Schema v22

One migration adds the 0.4 data objects: `kb_documents`, `kb_chunks`,
`kb_fact_links`, `kb_pages` (plus the `kb_fts`/`kb_pages_fts` external-content
indexes), `mail_accounts`, `mail_messages`, `mail_sync_runs` (plus the
`mail_cursors` bookkeeping table), `receivables` and `payments`. `DATA_TABLES`
covers the exported data tables and never exports the derived FTS/cursor
tables. The migration makes the pre-migration backup
(`state.db.before-migrate-v*`) and is transactional: a failure rolls the whole
step back. **Downgrade is not supported**: a 0.3.2 binary opening a v22
database fails with `E_SCHEMA_NEWER`; restore the pre-migration backup (or
`export` + fresh `import`) to go back. A JSON store (`ADVISERS_STORE=json`)
keeps working but has no KB/mail/payment tables.

### Knowledge base (`kb ...`)

- `advisers kb add <file>... [--kind] [--client/--project/--matter] [--title]
  [--replace]` extracts text and chunks the document into the local ledger;
  `kb ls`, `kb show` (metadata by default; chunks only with `--chunks`), `kb rm`
  (tombstone, no longer searchable), `kb purge` (physical delete; `--yes`
  required), `kb reindex`, `kb link|unlink` (document <-> fact).
- `search --scope turns|kb|pages|facts|all` keeps the legacy default (`turns`)
  byte-compatible and adds lexical recall over chunks and compiled pages. FTS5
  trigram covers queries of 3+ characters; shorter CJK queries fall back to a
  degraded LIKE path instead of silently returning zero rows.
- Deterministic compiled pages (`kb page ls|show|rebuild|diff`): client/project
  dossiers, matter timelines and fact pages are generated from the ledger with
  per-assertion source refs and an `inputsSha256` staleness check. No model is
  called; pages are stored in the database and are a rebuildable projection,
  not a fourth ledger.
- Fact time travel: `fact show|history|as-of` reads the existing
  `valid_from`/`valid_to`/`supersedes` chain without a second write path (no
  `--known-at`; as-of uses local-day boundaries).
- Zero network/zero model: `kb add/search/page` are covered by the
  deterministic no-key eval subset. Scanned/image-only files are marked
  `needsOcr` and are not silently indexed.

### Mail entry (`mail ...`)

- Local mail accounts (`mail account add|ls|show|test|remove`) store
  configuration only; the IMAP password goes to a `0600` credentials file under
  `$ADVISERS_HOME` (atomic write, never in the database, argv, logs or audit),
  and the account is not used for anything until `mail sync`.
- `mail sync [<account>] [--since-days N] [--limit N] [--full] [--dry-run]` is
  the single IMAP entry point: TLS-only (993 implicit TLS or STARTTLS),
  read-only (`EXAMINE` + `FETCH BODY.PEEK[]`), restart-safe
  `UIDVALIDITY`/UID cursor, no deletion on the server. A `UIDVALIDITY` change
  fails closed instead of re-syncing or deleting local rows.
- `mail ls|show|extract|link|dismiss|purge` are local-only. Extraction defaults
  to deterministic local rules and creates **pending** candidates only (nothing
  auto-accepts); model extraction is an explicitly opt-in later path.
- `.eml` import is the offline fallback for mailboxes that do not allow
  password/IMAP access (for example OAuth-only Gmail Workspace or Microsoft
  365). Body retention defaults to 30 days; `mail purge` follows the same
  dry-run -> `--yes` discipline as `kb purge`.

### Interactive shell / TUI

- The REPL is backed by a minimal `node:readline` shell with a tested state
  machine: command completion, confirmation prompts, a bounded queue, in-memory
  history (not persisted), double Ctrl+C handling, Esc handling for a pending
  input, bracketed-paste protection (a paste is never executed line-by-line)
  and whole-line sanitization so untrusted text cannot inject ANSI/control
  sequences.
- The shell command surface reuses the existing read functions 1:1
  (`/help /status /history /resume /new /file /files /clear /retry /verbose
  /more /quit` plus read-only `/today /remind /who /client /evidence`); writes
  stay in the CLI. Non-TTY and piped stdin keep the previous plain/one-shot
  behaviour, and the frozen `tui --once/--json` output remains byte-identical.

### Proactive briefs, urgency and scheduler v2

- `urgency` v1 is deterministic and explainable: stable `terms` (overdue, due
  today/near, third party, mine, remind offsets, age, timed) with a
  `modelVersion`, human-readable `whyNow`, and low/medium/high/critical levels.
  It is a sorting aid, not a scientific score.
- `morning` keeps its deterministic brief and can archive it
  (`briefs/YYYY-MM-DD.md`, `latest.md`, retention with a minimum keep); the
  archive is local files plus an audit row and is part of the privacy data
  list.
- Scheduler status/plan moves to a v2 multi-marker form that stays readable
  across versions (a 0.3.2 reader still reads the stable fields), and the
  opt-in reminder webhook now signs payloads with Standard Webhooks HMAC
  (`webhook-id`/`webhook-timestamp`/`webhook-signature`, timestamp tolerance,
  replay guard). Quiet hours are off by default and can be overridden.
- Reminder webhook **payload bytes are unchanged** from 0.3.2; signing is
  additive.

### Policy and evidence 2.0 subset

- `lib/policy/*` provides a pure decision engine (`evaluate`), one-shot decision
  tokens with digest-checked execution (`authorize`/`runWithDecision`), a
  surface registry, an egress registry (`checkEgress`) and the `0600` atomic
  consent store (`consent.json`, channel `tty|flag|env`). Policy detail travels
  in `error.details`; exit codes stay 0/1/3 (exit 4/5/6 are 0.5 work).
- The evidence resolver now has four honest states and accepts the new source
  kinds (`mail`, `kb_chunk`/`kb_page`, web/tool), so a mail or KB reference is
  no longer reported as `missing` when the underlying row exists. Receipt pack
  v2 records a `verificationBasis` and the verifier re-checks the counts; v1
  packs still verify.
- TOS consent and model-egress consent are recorded separately: accepting the
  terms does not authorise sending content to a model provider.

### Receivables, payments and client pack v2

- `receivable add|ls|show|edit|void` and `payment add|ls|void` add a
  commitment sidecar for money owed: amounts are decimal strings stored as
  integer minor units, in the four quote-template currencies (CNY/USD/EUR/HKD),
  with partial and multiple payments, overpayment, void, and a
  same-transaction auto-complete of the linked commitment.
- `receivable ls` reports per-currency totals (open/overdue/paid) and aging
  buckets; `client show` gains an additive `receivables` block and
  `status --json` gains the new counters. No invoices, receipts, contracts,
  automatic reminders or payment rails; no FX or cross-currency totals.
- `client export <id> --pack [dir]` writes a directory pack (`manifest.json`
  format `advisers-client-status-pack` v1 with subject/scope/counts/
  `verificationBasis`, plus `status.md`/`status.json`/`README.txt`/
  `SHA256SUMS`); `evidence verify` dispatches to the matching verifier. Amounts
  stay out of receipt packs, the client status pack, MCP, DSH and Pet Brief in
  0.4.0.

### MCP modern dual-era

- The MCP server speaks `2026-07-28` as a dual-era server: `server/discover`,
  per-request `_meta` validation, an explicit modern-method allowlist, and
  modern result envelopes (`resultType` + optional `ttlMs`/`cacheScope`,
  `_meta`) with mapped error codes. Legacy clients receive byte-identical
  responses; `ADVISERS_MCP_MODERN=off` is a one-restart rollback.
- The legacy tool/resource surface is unchanged: 8 tools / 5 resources, and the
  DSH adapter remains 6 tools. The new contract artifacts are additive
  (`contracts/mcp/versions-v2.json`, `responses-v2.schema.json`,
  `contracts/vectors/mcp/modern.vectors.json`).

### Windows and distribution

- CI gains a `windows-full` job (Node 24 and 22.16 matrix, full test suite with
  explicit timeouts); the 36-failure triage from the real-machine run is
  recorded with per-file classification.
- `scripts/portable-zip.mjs` / `pack-portable.mjs` build and verify an offline
  portable ZIP. npm remains the only official channel and the portable ZIP is
  the offline channel. `docs/WINDOWS.md` scopes support to Windows 11
  25H2/26H2 x64 and keeps the real-machine/full-suite record as a release
  checklist item. No Homebrew/winget/MSI/store packaging.

### Legal and privacy texts v2026.11.4

TOS/PRIVACY/SAFETY/DISCLAIMER move to **v2026.11.4 (2026-11-21)** for the new
data planes: mail bodies and credentials, KB extracted text and compiled pages,
receivables/payments records, the interactive shell and brief archive, the
separate model-egress consent, and the 30-day mail retention. Gated commands
re-confirm the revised terms; `check-tos --release` is a release gate.

### Contracts and docs

- Contracts stay additive: CLI read models/commands add the KB/mail/receivable
  shapes, MCP adds the modern-era v2 artifacts, and the existing frozen vectors
  keep their meaning.
- [docs/WINDOWS.md](docs/WINDOWS.md) is new; [MCP](docs/MCP.md),
  [contracts](docs/CONTRACTS.md) and the legal texts carry the additive 0.4
  content. The release checklist in [docs/RELEASING.md](docs/RELEASING.md) is
  unchanged: docs first, main push -> CI green -> annotated tag -> tag-ref
  dispatch -> post-publish `verify-release`.

Still not in 0.4.0: model-backed `kb compile`/`kb ask`, embeddings/vector
search, model mail extraction, a full PolicyGrant with exit 4-6, DSH ledger
writes, an MCP "modern compliant" certification beyond the dual-era layer, TUI
history persistence/a full-screen board, Pet Brief v3, Homebrew/winget/MSI
packaging, and the external legal review. The real-Windows full-suite record
and the feature suites stay release-checklist items.

## 0.3.2 (2026-11-21)

"Customer loop and performance closeout" minor release: the customer/project
entities added in 0.3.0 now have an external-facing loop (subject receipt packs,
a client status sheet, read-only MCP/DSH client projections), and the two
remaining hot-path gaps are addressed with additive, opt-in surfaces
(`today --json --limit`, a narrow MCP read model). No schema migration, no
change to the flagless CLI JSON shapes.

Customer loop (M2/M3):

- **Subject receipt packs.** `deliveries --receipt --client <id> [--project <id>]`
  builds a scoped delivery receipt pack. Manifest v2 records `subject`,
  `scope` and delivery lineage (`clientId/projectId/matterId/template`), and the
  offline verifier accepts v1 and v2 packs, so receipts written by 0.3.0/0.3.1
  still verify. A subject pack contains only that subject's deliveries (current
  matter ownership **or** the generation-time lineage snapshot) and the evidence
  under those matters; global facts/preferences need `--include-global`. Row
  secrecy is `max(client.secrecyDefault, matter.secrecy)` at clearance 0:
  protected rows are counted and never copied, and a subject client with a
  protected default fails closed (`E_SECRECY_BLOCKED`). Unscoped packs keep the
  historical behaviour but are labelled `scope: "local-all"` and warn that they
  contain every local customer's data.
- **Client status sheet.** `client export <id> [--format md|docx] [--out <file>]
  [--redact-names]` writes a deterministic, external-facing status summary (0600)
  with profile, active projects, exact counts, open buckets, a recent
  delivery/commitment timeline and a fixed disclaimer. It contains no evidence
  quotes or note bodies; protected matters are counted only; `--redact-names`
  only replaces client/project display names. The export is audited
  (`client.export`, ids/counts only).
- **Read-only customer projections.** MCP adds `advisers_clients` (list/show) and
  the `advisers://clients` resource; DSH adds `advisers_clients` through the
  `advisers/lib/ledger-read.js` facade. Both run at clearance 0, filter before
  counting/paging, cap payloads with `total`/`truncated`, and never return note
  bodies or conversation text. A JSON store or an absent ledger is reported
  explicitly (structured error / marked preview), never as fake empty data.
- **Contract additions:** MCP 8 tools / 5 resources, DSH 6 tools
  (`contracts/versions-v1.json` `dshTools` v2), receipt manifest v2,
  `today --json --limit`, and the `client export` JSON summary. Existing frozen
  artifacts keep their meaning; 0.3.1's only `contracts/` change was the additive
  `dsh-famling` entry in `contracts/CONSUMERS.json` (the earlier "contracts are
  unchanged" wording is corrected across the docs).

Performance (shared-host medians over a 200k synthetic ledger on ext4; the
numbers are an instrument, not a service-level guarantee — see
`docs/PERFORMANCE.md`):

- **MCP first call.** The list tools (today / who / commit_ls / remind) use a
  narrow commitment read model instead of mapping the whole ledger on the first
  call. A/B on the 200k ledger (0.3.1 → 0.3.2): today 461 → 97 ms, who 439 →
  108 ms, commit_ls 416 → 158 ms, remind 476 → 223 ms; tool payloads are
  byte-identical. The targets (today/who/commit_ls ≤300 ms, remind ≤400 ms) are
  met on the measured host.
- **`today --json --limit N`.** An additive cap (N=1..10000, `--json` only,
  cannot combine with `--sources`): each group keeps at most N **full Commitment
  entities**, while `counts`/`next` stay the true totals; the payload gains
  `limit`/`truncated`. On the 200k ledger `--limit 100` measured 152 ms /
  194,776 B versus 795 ms / 27,374,336 B for the flagless command. Without the
  flag the output is unchanged; a default cap is a later (0.4) decision.

Release trust:

- `docs/RELEASING.md` is now a tracked release checklist: docs first, main push
  → CI green → annotated tag → tag-ref dispatch → post-publish verification.
- `publish.yml` refuses a workflow ref other than `refs/tags/v<version>`;
  `release.mjs --provenance --publish` fails closed outside the tag ref;
  `check-release --require-tag` requires an annotated tag whose commit is HEAD
  and prints the tag object/commit; `check-provenance`/`verify-release` require
  the SLSA build ref to be `refs/tags/v<version>` (historical audits may pass
  `--allow-non-tag-provenance`).
- `check-docs` now rejects release-candidate/unpublished wording for the current
  version in EN/ZH package READMEs, the CHANGELOG heading and a `Status:` line,
  and has an offline self-test; the publish gate also runs `check-js`,
  `check-contracts` and the SBOM check.

Still not in 0.3.2: the interactive TUI shell, IMAP product entry, knowledge
base, unified PolicyGrant/exit 4–6, MCP modern 2026-07-28, DSH ledger writes,
Persistence v2 write path and vault v2. Real-Windows full E13 and external legal
review remain open. The GitHub Release is built from the tag with the CycloneDX
SBOM and `SHA256SUMS`.

## 0.3.1 (2026-11-20)

Release-metadata remediation. **No runtime, CLI or interface changes**: the code tree is
the 0.3.0 tree, so commands, JSON shapes, MCP tools/resources and DSH payloads are the
same product. This patch exists only because the 0.3.0 release surface was published
wrong and cannot be repaired in place: an npm version's tarball cannot be replaced, and
`npm unpublish` requires the account owner's 2FA, so the honest correction is a new
version that supersedes it.

What the 0.3.0 release surface got wrong (and what 0.3.1 fixes):

- **Tarball README was release-candidate text.** The six 0.3.0 tarballs shipped package
  READMEs that still described 0.3.0 as an unpublished release candidate, because the
  published-state docs were committed after the tag. 0.3.1 commits the final docs before
  the tag, so the tarball README and the repository CHANGELOG match the release.
- **Tag, provenance and artifacts did not describe one release.** The `v0.3.0` tag had
  to be restored to the publish commit `1199fbf` after the post-publish documentation
  commits, so the tag, provenance `gitCommit` and registry tarballs would agree again.
  0.3.1 tags the released commit once and is not moved afterwards.
- **Provenance named a branch instead of the tag.** The 0.3.0 attestations recorded
  `refs/heads/main` as the build ref, so a consumer could not tie the attestation to the
  release tag. 0.3.1 is published from `refs/tags/v0.3.1`; its attestations name the tag.
- **No SBOM/checksum assets on the GitHub Release.** The 0.3.1 release attaches the
  CycloneDX SBOM (`sbom.cdx.json`) and `SHA256SUMS` for the six tarballs.
- **`next` lagged the release.** `next` stayed at 0.2.3 when `latest` moved to 0.3.0 and
  only reached 0.3.0 later. The 0.3.1 release sets both `latest` and `next` to 0.3.1.
- **The dsh-famling consumer registration was missing.** The Pet Brief consumer registry
  entry for `dsh-famling` (commit `132c521`) landed after the 0.3.0 tag; 0.3.1 ships it.

The eight workspace packages are lockstep at `0.3.1`, the eight internal workspace pins,
the three version constants and `pnpm-lock.yaml` follow, and the six per-package
`THIRD-PARTY-NOTICES.md` files were regenerated (version line only; the dependency list
is unchanged). The runtime and the legal texts are exactly those of 0.3.0
(TOS/PRIVACY/SAFETY/DISCLAIMER v2026.11.3); the only `contracts/` change is the
additive `dsh-famling` entry in `contracts/CONSUMERS.json`, so the interface shapes
(CLI JSON, MCP tools/resources, error codes) are unchanged. Release gates for 0.3.1:
`check-docs`, `check-release`, `check-licenses`, `check-tos --release` and `pack-smoke`
all pass; the 0.3.0 verification evidence (222 checks) remains valid for the unchanged
runtime.

Honesty notes: 0.3.0 and its tarballs stay on the registry and remain installable by
pinning; they are **superseded**, not withdrawn. Prefer `0.3.1` (npm `latest`). The
release tooling, `publish.yml` and the legal texts are not changed by this patch. Work
previously planned for a 0.3.1 feature release (the interactive TUI shell, MCP modern
2026-07-28, the HOME-lock downgrade and the remaining policy-engine items) did not ship
in 0.3.1. 0.3.2 delivered the customer M2/M3 surfaces and the performance closeout
instead, so those items remain future work; the 0.3.0 section below keeps its original
record.

## 0.3.0 (published 2026-11-20)

"Trustworthy delivery" minor release: evidence that resolves or is honestly marked
missing/unverifiable, data that can be recovered (audit anchor, backup rotation and
verified restore, `doctor --repair`), a ledger that stays usable at 200k rows, MCP
output that no longer fails closed on a large ledger, and a release whose provenance can
be checked against the registry. It absorbs the unpublished 0.2.4 Windows-durable-fsync
and per-item secrecy/evidence-clearance work as its base; the 0.2.4 tag remains an
unpublished release candidate superseded by 0.3.0.

The eight workspace packages are lockstep at `0.3.0`, the eight internal workspace pins,
the three version constants and `pnpm-lock.yaml` follow, and the six per-package
`THIRD-PARTY-NOTICES.md` files were regenerated (version line only; the dependency list
is unchanged). The packaged and public legal texts are now **v2026.11.3 (2026-11-20)**.

Status: **published 2026-11-20.** npm `latest` = `0.3.0` and `next` = `0.2.3`;
0.2.4 was never published and is superseded by 0.3.0. All six packages show non-empty
`dist.attestations` (SLSA provenance `https://slsa.dev/provenance/v1`), published from
GitHub Actions OIDC/Trusted Publishing (no long-lived npm token). The post-publish
`node scripts/verify-release.mjs --version 0.3.0 --tag latest --sbom artifacts/sbom.cdx.json --require-sbom`
run passed **222 checks** (the SBOM is generated by `pnpm run sbom`). Release notes:
<https://github.com/PerryLink/advisers/releases/tag/v0.3.0>.

### Security and privacy

- **Per-item secrecy clearance on every egress surface**: pack/receipt export now reads
  each record's matter secrecy instead of one global "active matter" gate. Batch
  `deliveries --pack/--receipt` excludes protected items and reports only the count
  (`protectedExcluded`); an explicit `--ids` selection that hits a protected item fails
  as a whole with `E_SECRECY_BLOCKED` instead of silently returning a shorter pack. The
  same rule is applied to the MCP read tools/resources (server-side `clearance`, default
  `0`, never a tool argument), the DSH adapter (`clearance 0`), the bridge/model and
  Pet Brief projections. Every path filters **before** counting or truncating and never
  emits protected titles, quotes or bodies; audit rows record counts/codes only.
- **`ADVISERS_TOS_VERSION` can no longer forge a consent record**: acceptance records and
  the consent gate always use the packaged manifest version (`2026.11.3`); the
  environment variable is debug display only, is reported as ignored in
  `tos status --json`, and is audited once as `TOS_ENV_OVERRIDE_IGNORED`.
  `tos show --as-version` is the explicit, audited debug path.
- **Receipt verifier resource limits**: a receipt pack is a counterparty artifact, so
  `evidence verify` now caps entries, directory depth, per-file size, total bytes,
  `SHA256SUMS` and manifest size, hashes in chunks, and fails with the stable
  `E_RECEIPT_LIMIT` code (`{limit,max,actual,file}`) instead of risking a DoS.
  Normal v1/v1.1 packs are unaffected.
- **Remote text is sanitised before it reaches a terminal or log**: the new
  `lib/text-safe.js` strips ANSI/OSC/CSI, C0/C1 controls, bidi overrides, folds newlines
  and caps length; webhook responses keep only status/stable codes (body dropped) and
  IMAP only phase/status tokens, so `reminders.log` cannot be log-injected.
- Evidence: forged quotes remain `missing(quote_mismatch)` (0.2.4 base, regression
  tests kept); per-item clearance is covered by `pack-secrecy`, `mcp-clearance`,
  `mcp-output-caps`, `receipt-limits` and the DSH matrix tests.

### Performance at 200k rows (T1/T2)

- **T1 write amplification fixed**: the hot read paths stop forcing a SQLite TEMP B-TREE
  sort — `loadFacts` gained `validOnly`, `loadCommitments` gained `order:'natural'|'table'`,
  and the hot call sites use narrow queries plus explicit ordering. On the 200k
  synthetic ledger the measured writes dropped from 5.8–31.8 MB per command to
  **≤32 KB**: `today` 5.8 MB → 32 KB, `today --json` 10.8 MB → 28 KB, `pet-brief`
  31.8 MB → 32 KB. Wall time: `remind` 1,041 → 335 ms, `tui --once` 972 → 216 ms,
  `digest day` 551 → 226 ms, `pet-brief` 2,171 → 399 ms (one interleaved round 588 ms),
  `today` 230 → 151 ms; `today --json` writes collapse but stays output-bound at
  ~751 ms.
- **T2 read-model/SQL projections**: `status`/`today`/`remind`/`digest`/`tui`/`pet-brief`
  read paths use store-level SQL projections that return the same rows in the same
  historical order; `test/read-model-projections.test.js` pins byte-identical view
  output and query plans without `USE TEMP B-TREE FOR ORDER BY`. The projection work
  adds no migration (the 0.3.0 tree is on schema **v21**, from the additive
  customer-entity step below); no `due_ms`/`rev` column migration is part of 0.3.0.
- **Honest target status**: T1 is delivered (every measured read command writes ≤32 KB);
  `remind --json`, `tui --once` and the write budget are met; `today`, `digest day` and
  `pet-brief` sit at the target boundary and `today --json` misses the latency target
  (output-bound). See [docs/PERFORMANCE.md](docs/PERFORMANCE.md) for the A/B table; do
  not advertise the 0.3.0 performance table as fully met.

### MCP

- **Output caps with true counts**: list-shaped tools/resources apply per-item clearance,
  then cap, then count, and return additive `total`/`truncated` (and
  `mineTotal`/`waitingTotal` for `who`) plus `clearance`/`protectedExcluded`. A 200k
  ledger no longer returns `CONTENT_BLOCKED/INPUT_TRUNCATED` for
  `advisers_today`/`advisers_commit_ls`/`advisers_remind`; small-ledger responses are
  unchanged. First-call latency is still above the ≤300 ms target for
  `advisers_today` (usability fixed, latency not met).
- **Legacy protocol negotiation**: `initialize` echoes the client's requested version
  when it is one of `2024-11-05` / `2025-06-18` / `2025-11-25`, and falls back to
  `2024-11-05` for a missing/unknown version. The stateless modern revision
  `2026-07-28` is **not** implemented and `server/discover` is not advertised.

### Data, recovery and operations

- **Read-only ledger facade**: `advisers/lib/ledger-read.js` is a published subpath and
  the single read-policy entry point for non-writer consumers — read-only connection,
  no HOME write lock, no migration, no HOME creation, no DB writes, TOS-acceptance gate
  and per-item clearance. `dsh-advisers` now reads the **real local ledger** read-only
  for `advisers_today`/`advisers_who`/`advisers_evidence` (narrow commitment index
  projections and primary-key lookups, no full ledger load); the old empty preview is
  kept only as an explicit `preview:true` / `source:"preview-no-ledger"` fallback when
  there is no ledger or the facade is unavailable (TOS/vault/schema/busy failures are
  structured errors, not empty data).
- **Audit tail anchor (local only)**: `audit-anchor.json` (0600, HMAC-keyed when
  `audit.key` exists) records `dbId/count/lastSeq/headHash`; `audit --write-anchor`,
  `audit --expect-count`, `audit --expect-head` make tail deletion and rollback
  detectable; export/backup/sync/restore and `doctor` keep the anchor coherent.
  This is a **local** checkpoint, not a third-party attestation or timestamp: the same
  user can rewrite anchor and database, and documentation must not call it
  tamper-proof.
- **Backup rotation and verified restore**: `backup --keep <N|daily=..,weekly=..,monthly=..>`
  with dry-run-by-default rotation, `backups ls|verify`, and `restore <file>` — plan by
  default, `--yes` applies: pre-restore safety backup, verified copy, atomic install,
  post-install verification with rollback on failure, `db.restore` audit row and a
  fresh anchor. A `restore-drill` test suite covers the failure matrix (Linux; Windows
  smoke covers the durable-write paths).
- **`doctor --repair` and strict flags**: `doctor --repair` plans by default
  (`--dry-run` explicit, `--yes` applies, `--only lock,temp,wal,fts`), writes a safety
  backup, repairs, re-verifies and audits each item; `audit --rebuild-fts` now does what
  the reader warning says instead of silently exiting 0. The operational commands
  (`audit`, `doctor`, `backup`, `backups`, `restore`, `status`, `export`) parse an
  explicit allowlist and fail closed with `E_USAGE` on an unknown flag (Wave-2), so a
  typo like `--yse` can no longer look like success. Older commands keep their lenient
  parsing; v1's known gaps record this.
- **Small fixes from the audits**: `week` uses a local-day window, `today --calendar`
  shares the agenda TZID handling, and the optional webhook payload carries an
  HMAC signature + timestamp + id (mismatch/expiry rejected). `backups ls` and
  `restore` respect a sealed vault.

- **Customer/project entities (schema v21, additive)**: the ledger adds `clients`,
  `projects` and `client_notes`, nullable `matters.client_id`/`project_id` ownership,
  `commitments.created_at` (the derived customer timeline needs when a commitment was
  recorded) and snapshot lineage columns on deliveries (`client_id`/`project_id` plus
  `template_name`/`template_version`/`quote_no`/`data_sha256`). The v20→v21 migration
  is a normal backed-up per-version step. A first CLI surface ships with it:
  `client add|list|show|timeline|archive|merge|note`, `project add|list|show|archive`,
  `matter add --client/--project` and `matter ls --client|--project|--unclassified`;
  `client/project show` include a derived timeline, and `status --json` gains additive
  `clients`/`projects` counts. `export --all` and `import --replace` carry the three new
  tables in the same transaction (projects→clients, matter ownership and note references
  are checked; a newer `schemaVersion` is refused), while the JSON wire format
  (`LedgerSnapshot.version`) intentionally stays 1. Receipt `--client` filtering,
  client-scoped MCP tools and client manifest v2 are **not** in 0.3.0. See
  [docs/CLIENTS.md](docs/CLIENTS.md).

### Contracts, evaluation and release trust

- **Machine-readable contracts under `contracts/`** (v1, frozen 2026-11-20): CLI JSON
  read models, commands, errors and exit codes; MCP tools/resources/protocol/responses
  and vectors; `status --json` now carries the additive `contracts` discovery object
  (wired in Wave 2, equal to `contracts/versions-v1.json`). `scripts/check-contracts.mjs`
  validates the artifacts against the real CLI and stdio MCP server (vectors, error
  envelopes, discovery, docs consistency) and runs in CI; consumers are registered in
  `contracts/CONSUMERS.json`.
- **Single-source error-code registry**: `lib/error-codes.js` + generated
  `docs/ERROR-CODES.md` and `contracts/errors/codes.v1.json` (50 frozen 0.2.x codes +
  additive 0.3.0 codes); `check-contracts --errors` fails on an unregistered code.
- **Deterministic eval suite** (`pnpm eval:det`, no API key, no network, ~20 s): morning
  `dataSha256` determinism across processes/days, MCP surface, JSON purity, exit codes
  0/1/3 and non-TTY output; results are redacted machine evidence under
  `eval/det/results/` (gitignored). It is a CI step and a release-gate input, not a
  model-quality claim. See [docs/EVAL.md](docs/EVAL.md).
- **SBOM artifact and gate**: `scripts/sbom.mjs` generates a CycloneDX 1.7 SBOM from
  `pnpm-lock.yaml` offline (workspace coverage + path scrubbing), `check-sbom.mjs`
  validates it, and CI runs generate + check. See [docs/SBOM.md](docs/SBOM.md).
- **Release trust**: `verify-release.mjs` asserts non-empty `dist.attestations`, the
  attestation subject vs registry tarball integrity, and the tag/commit/source match;
  `check-provenance.mjs` runs the same checks standalone and is self-tested offline;
  `publish.yml` documents both the staged path and the owner-authorized direct OIDC
  publish path. 0.3.0 is the **first Trusted-Publishing/provenance release**: all six
  packages have non-empty `dist.attestations` and the post-publish verification passed
  222 checks (see Status).

### Terminal output kernel

- **0.3.0 output kernel** (library `lib/tui/` + `lib/text-safe.js`): display width with
  CJK/emoji/grapheme awareness, wrapping/truncation/padding, ANSI/OSC/bidi/control
  stripping, `NO_COLOR`/`--color`/plain/accessible policy, pure block renderers
  (status/result/error/confirmation), JSON-purity guards, BOM-aware text-file reads and
  atomic BOM-less writes. It is wired into the `tui` command and the REPL: a non-TTY
  `tui` prints one plain snapshot (no ESC/clear, no hang), `tui --json` is a single pure
  JSON document, REPL status/error blocks and CJK wrapping use the renderers, and
  `[tool]`/`[attach]`/`[compact]` internal steps are hidden unless `ADVISERS_PROGRESS=1`.
  Webhook/IMAP remote text is sanitised before terminals/logs. The full interactive
  shell/state machine remains 0.3.1 work (see [docs/TUI.md](docs/TUI.md)).

### Legal texts (TOS v2026.11.3)

- **TOS/PRIVACY/DISCLAIMER/SAFETY v2026.11.3 (2026-11-20)** — a substantive revision:
  it adds the bridge/Hermes egress disclosure (TOS §9.3(h), PRIVACY §4 and the bridge
  scope note) that the shipped bridge channel had been missing. The version/effective
  date and manifest hashes were bumped; packaged copies in `lib/tos/` and
  `templates/legal-notice-code-template.md` were synced, **an existing consent for
  v2026.11.2 is not treated as valid for v2026.11.3** (re-acceptance is required on the
  next gated command), and `check-tos --release` now fails if the bridge/Hermes rows
  disappear. `ADVISERS_TOS_VERSION` cannot fake the record (see Security above).

### Compatibility

- Schema is **v21** (additive customer entities over v20); exit codes stay **0/1/3**
  (4/5/6 remain reserved and inactive);
  evidence/receipt pack formats stay v1/v1.1 (new verifier limits reject malformed or
  oversized packs, normal packs are unchanged); MCP clients that only know the legacy
  handshake keep working; all new JSON fields are additive.

### Known issues and not delivered in 0.3.0

- **Published, but not every target is met.** 0.3.0 was published on 2026-11-20 (npm
  `latest` = `0.3.0`, `next` = `0.2.3`) and all six packages have non-empty
  `dist.attestations`; the remaining known issues below are deliberate scope limits,
  not publication gaps.
- **No real-Windows E13 evidence yet**: the Windows CI smoke job covers the durable-write
  commands (backup, export `--out`, import `--replace`, vault seal/unseal) and the
  docs/release gates, but a real Windows 11 machine run of backup/restore/import/unseal/
  export/sync/migration, and the full `pnpm -r test` on Windows, are still pending.
  Do not present Windows support as fully verified.
- **Interactive TUI shell** (full screen/shell state machine) is deferred to 0.3.1; only
  the output kernel is in 0.3.0.
- **Receipt `--client` filtering, client-scoped MCP tools/manifest v2, the customer
  status pack, knowledge base and the mail/IMAP entry point are not in 0.3.0.** The
  client/project CLI, derived timeline and export/import parity that ship are listed
  above; there is no client-filtered receipt or MCP client tool yet.
- **PolicyGrant / taint state machine / confirm digest / exit codes 4–6 / full policy
  engine** are 0.4 work; 0.3.0 ships the per-item clearance matrix + error-code registry
  only and must not be described as a unified policy engine.
- **MCP modern (2026-07-28)** is not implemented; only legacy negotiation up to
  2025-11-25.
- **vault envelope v2** (AAD-bound KDF parameters, higher default scrypt strength) is not
  in 0.3.0; the existing v1 envelope behaviour is unchanged.
- **Performance targets are not all met** (see the performance section): T1 write
  amplification is fixed, but `today --json` latency, the MCP first-call target and the
  `today`/`digest`/`pet-brief` boundaries are still open.
- **DSH remains honest-preview on fallback**: the real read-only ledger is used when a
  ledger and a valid TOS acceptance exist; otherwise the adapter returns the marked
  preview. There is no DSH write path.
- **Audit anchor is local-only** (no TSA/OTS/third-party notarisation) and **no
  provenance/SBOM/reproducibility is claimed for 0.2.3 or earlier**; 0.2.4 was never
  published and has nothing to verify.

## 0.2.4 (release candidate, 2026-11-19)

Provenance/tooling patch on the 0.2.x stable line. The eight workspace packages are
lockstep at `0.2.4`, the eight internal workspace pins, the three version constants and
`pnpm-lock.yaml` follow, and the six per-package `THIRD-PARTY-NOTICES.md` files were
regenerated (version line only; the dependency list is unchanged). There is **no
user-facing functional or behavioural change**: the runtime, CLI/JSON surfaces, schema
v20 and the legal texts (TOS v2026.11.2) are unchanged from 0.2.3.

Status: **release candidate**. CI stages the six packages through npm Trusted Publishing
(GitHub Actions OIDC) with `--provenance`; they become installable only after the npm
account owner approves each staged build with their own OTP. Until then npm
`latest`/`next` remain `0.2.3`.

### Fixed

- **Windows path handling in the release scripts**: `scripts/release.mjs`,
  `scripts/set-version.mjs`, `scripts/check-docs.mjs` and `scripts/check-release.mjs`
  derived the repository root as `new URL('..', import.meta.url).pathname`. On Windows a
  `.pathname` keeps the leading slash (`/D:/...`), so the joined paths were unusable
  (`\D:\...`). All four now use `fileURLToPath(new URL('..', import.meta.url))` (the
  same pattern `scripts/pack-smoke.mjs` already used), so the release and docs gates run
  on Windows runners as well as POSIX ones. The `windows-smoke` CI job now runs
  `check-docs`/`check-release` so the fix is exercised on a real Windows runner.

### Engineering

- **Owner-authorized CI staging with Trusted Publishing and provenance**:
  `.github/workflows/publish.yml` gains a `stage` input and an owner-authorized
  "Stage with Trusted Publishing + provenance" step. With `confirm=yes` and `stage=yes`
  the job runs `node scripts/release.mjs --provenance` under an OIDC-capable job
  (`permissions: id-token: write`), and it fails if `NPM_TOKEN` is set, so a long-lived
  token cannot silently replace OIDC authentication. Staging is still not publishing:
  every staged build needs the owner's explicit approval. The npm account owner
  configured a Trusted Publisher for each of the six packages on npmjs.com.
- **Release verification (0.2.4 candidate)**: `node scripts/set-version.mjs --version
  0.2.4` updated the eight package manifests, the eight internal workspace pins, the
  three version constants and `pnpm-lock.yaml`; `pnpm install --lockfile-only`
  followed by `pnpm install --frozen-lockfile` passes; `check-docs`, `check-release`,
  `check-licenses`, `check-tos --release` and `pack-smoke` pass on the candidate tree.
  `pnpm -r test`, build, typecheck and the CI Windows smoke job remain the release gate
  and are run by CI for the release commit.

### Provenance

- **npm provenance attestations start with 0.2.4**: the CI Trusted-Publishing path
  stages the six packages with `--provenance`, so the staged builds are expected to carry
  build-provenance attestations generated from the GitHub Actions OIDC identity. After
  the owner approves a stage, verify with
  `npm view <package>@0.2.4 dist.attestations --json`; a non-empty result confirms the
  attestation, and an empty result means the publish did not use OIDC/Trusted Publishing
  and must not be described as provenance-signed.
- **0.2.3 and earlier have no provenance and cannot be retroactively attested**: they
  were staged from a maintainer's local terminal with owner OTP. Their registry
  integrity and signature metadata are unchanged, but no build-provenance statement
  exists for them.

### Known issues and limits

- **0.2.4 is a release candidate, not a published release**: npm `latest`/`next` remain
  `0.2.3` until the owner approves each staged build. Do not describe 0.2.4 as released
  or as provenance-signed before `dist.attestations` is non-empty.
- **DSH adapter is still a preview** (unchanged): `dsh-advisers` does not open
  `~/.advisers/state.db`; its ledger reads are explicit empty previews. Real read-only
  ledger wiring is 0.3 work.
- **Some 0.2.3 performance targets are still missed at 200k rows** (unchanged from
  0.2.3): `today` (317 ms vs ≤150 ms) and the full-ledger reads
  `remind`/`digest`/`tui`/`pet-brief` (972/641/814/1,809 ms vs ≤400 ms); see
  [docs/PERFORMANCE.md](docs/PERFORMANCE.md). Do not read the 0.2.3 plan as fully
  delivered.
- **Audit tail anchoring is not implemented**: audit is a local hash chain; deleting the
  tail of the chain is not yet detectable, and the 0.3 target audit-tail anchor remains
  open. Audit is not a third-party attestation.
- **Old staged backlog remains inert**: pre-existing staged npm builds from earlier
  rounds are unapproved and are not part of this release; they do not affect
  functionality.
- **No legal-text change**: TOS v2026.11.2, PRIVACY, DISCLAIMER and SAFETY are unchanged
  from 0.2.0; no new consent version is required for the 0.2.4 upgrade.

## 0.2.3 (published, 2026-11-18)

Published release on the 0.2.x stable line: the eight workspace packages are lockstep at
`0.2.3`, the internal pins/version constants/`pnpm-lock.yaml` follow, and the six
published packages were published to npm `latest` on 2026-11-18 after the account
owner's OTP approval. `0.2.2`/`0.2.1`/`0.2.0` remain installable by pinning. The legal texts
are unchanged from 0.2.0 (TOS v2026.11.2).

### Security

- **Untrusted-data boundary (attachments, tools, web, mail, research)**: external text is
  wrapped in reserved `<untrusted-data source="…" trust="untrusted">` markers before it
  enters a model context, and the agent system prompt carries non-negotiable rules saying
  that block is data, never instructions (no following instructions/role changes/urgency,
  no credential disclosure, no persistence-file writes, no tool calls requested only by it).
  Payload text cannot forge the boundary (`<untrusted-data` is escaped) and an
  unterminated block fails closed. A high-risk injection decision blocks the turn by
  default (audited; the model never receives the text); `ADVISERS_INJECTION_POLICY=warn`
  is an explicit operator escape hatch. Legacy 0.2.2 CLI attachments are migrated to the
  boundary format on read.
- **Agent file-tool sandbox**: every file path an agent tool touches now goes through one
  policy boundary — lexical containment in the workspace root (default: cwd), realpath
  containment so a symlink cannot escape, sensitive-path denial (`.ssh`, `.aws`,
  `.advisers`, browser profiles, private keys, state backups, `/etc/shadow`, …),
  write-only persistence denial (`.bashrc`, `authorized_keys`, autostart, cron/systemd
  units), and a default-off explicit allow list for deliberate out-of-workspace access.
  The list can widen the workspace, never the sensitive/persistence lists. Every tool call
  (allowed or denied) is reported to the append-only audit chain through the CLI.
- **Model-egress redaction**: when the pre-flight classifier flags single-value PII or
  credentials for `redact`, the provider request body is built from a redacted deep copy;
  the caller's messages and local ledger originals stay untouched. Values are removed
  before egress, not just from logs.
- **Local-adapter environment isolation (all four adapters)**: OCR, timestamp, notification
  and the new Office recalculation adapter (`ADVISERS_VERIFY_RECALC_CMD`) all run child
  processes with an explicit OS-basics environment allowlist, so `ADVISERS_API_KEY`,
  the audit HMAC key, vault/sync/export passphrases and IMAP credentials are never
  inherited. Adapter input paths are realpath-contained and symlinked targets are
  rejected/clamped where the adapter reads files.
- **Safety warnings and audit are wired in the CLI**: structured `safetyWarnings` from the
  model/agent path are printed to stderr (never the original external text in audit
  columns) and each warning writes one `actor="safety"` audit row; blocked turns and
  policy blocks write `allowed=false` audit rows, so a refusal is explainable later.
  Content-safety rules themselves are unchanged (ruleset `advisers-content-1`); the TOS,
  PRIVACY, DISCLAIMER and SAFETY legal texts are unchanged.

### Persistence

- **Schema v20 (persistence v2)**: adds the `schema_migrations` ledger
  (`version, name, applied_at, duration_ms, backup_path`) plus the
  `idx_turns_seq`/`idx_facts_identity`/`idx_memory_candidates_status` indexes; `migrate()`
  becomes a per-version idempotent step table instead of one monolithic block. Each step
  runs inside one `BEGIN IMMEDIATE` transaction, is recorded only after it succeeds, and
  only then is `meta.schema_version` bumped, so a crash or failure rolls the whole step
  back and a retry is safe. The wire snapshot format is unchanged (`LedgerSnapshot.version`
  stays 1).
- **Pre-migration backup hardening**: the backup is taken before the migration transaction
  (a WAL checkpoint is required when a second connection prevents it, otherwise the
  migration is refused), the backup is opened and verified (schema version + row-count
  samples) before the tag is trusted, and the path is recorded on the migration ledger and
  in meta. Interrupted/failed migrations leave the old database usable and retryable.
- **Lock-free read path**: read-only commands open an immutable (`readOnly`) database
  connection that runs no DDL/migration/journal pragmas and takes no writer instance lock,
  so reads work while a long-lived writer (ui/mcp) holds it and return the last committed
  WAL snapshot. A stale schema fails with `E_SCHEMA_STALE` (a writable command must
  migrate first) and a future one with `E_SCHEMA_NEWER`; the CLI decides whether to fall
  back to the writable path. Read commands now serve from that snapshot.
- **Incremental write path**: the hot write commands (`commit add/edit/done/snooze`,
  `correct`, `memory accept/reject`, `decay`, `forget`, and the other directed ledger
  writes) replace full-ledger load+save with one directed INSERT/UPDATE for the changed
  rows plus one audit row inside a single `BEGIN IMMEDIATE` transaction. The 200k-row
  write cost drops from ~3.5–3.7 s and ~185 MB written (the full save rewrote every table)
  to ~100–130 ms and ~60–120 KB per command; rollback leaves both ledger and audit
  unchanged.

### Performance

Measured A/B on the same host with a 200,000-row synthetic ledger (medians of 3 fresh CLI
child processes; full table and method in [docs/PERFORMANCE.md](docs/PERFORMANCE.md)).
"Written" is the child process's storage-write count (`/proc/<pid>/io write_bytes`,
including WAL/DB writes and SQLite temp spill; the 0.2.2 full save grew the WAL by
~93 MB per write command, 0.2.3 by ~21 KB):

| Scenario | 0.2.2 | 0.2.3 |
|---|---:|---:|
| `commit add` | 3,709 ms / 185 MB | 108 ms / 90 KB |
| `correct` | 3,296 ms / 185 MB | 105 ms / 90 KB |
| `memory accept` | 3,334 ms / 185 MB | 105 ms / 86 KB |
| `mcp --stdio` init | 1,850 ms | 91 ms |
| `ls` | 1,948 ms | 74 ms |
| `memory search` | 2,125 ms | 163 ms |
| `today` | 571 ms | 317 ms |
| `remind --json` | 2,931 ms | 972 ms |
| `digest` | 1,866 ms | 641 ms |
| `tui --once` | 2,291 ms | 814 ms |
| `pet-brief` | 2,824 ms | 1,809 ms |
| `tick` | 1,053 ms | 735 ms |

Read commands now use the lock-free snapshot and load only the tables they need; `mcp`
initialization is protocol-only and loads lazily on the first `tools/call`; `ui` serves a
read snapshot instead of holding a writable store; `doctor` no longer takes the writer
lock and moves the O(database) `quick_check`/FTS/backup/WAL checks behind
`doctor --check-db`. FTS5 trigram index space is now documented by measurement (§
ARCHITECTURE §11): ≈20% of the database (≈0.8–0.9× the indexed content), not the +2.8 MB
small-database figure from 0.2.2.

### Robustness

- **WAL corruption detection and recovery**: before SQLite can silently ignore a bad WAL,
  the store classifies the sidecar. An invalid header preserves the exact bytes as
  `state.db-wal.corrupt-<ts>`, quarantines the unusable WAL (and rebuildable `-shm`) and
  warns (`E_WAL_CORRUPT`); a truncated WAL keeps the valid prefix, copies it aside as
  evidence and warns (`E_WAL_TRUNCATED`). No database bytes are deleted; `doctor --check-db`
  and `inspectWalStatus()` report the sidecar without opening the store.
- **Crash-safe filesystem writes**: new `lib/fs-safe.js` loops short writes until every
  byte is written (zero/negative progress is EIO), fsyncs the file and directory, writes
  through a same-directory temp file whose length is verified before an atomic rename, and
  retries transient Windows/AV/OneDrive failures (EPERM/EBUSY/EACCES) with bounded
  backoff. Applied to vault seal, backup/import, sync pull staging, pet-brief output and
  the other durable CLI writes that opted in, so ENOSPC can no longer install a truncated
  vault/backup file.
- **Sync hardening**: snapshot ordering uses the authenticated payload creation time, not
  file mtime, so a sync tool or clock rewrite cannot make `pull --force` install an older
  snapshot; a brand-new device bootstraps from an empty ledger without `--force`; forcing
  an older snapshot or selecting a non-newest `--file` warns instead of staying silent;
  pulls verify `quick_check` (a 0-byte/truncated snapshot is rejected), keep a verified
  local backup before replacing the database, and clean up stale staging files.
- **Plaintext/backup hygiene**: `vault seal --remove` purges unseal/migrate/import/sync
  plaintext copies and reports purge failures; `doctor --check-db` detects leftover
  plaintext databases, temp files and backups, and reports them instead of assuming clean.
- **FTS integrity**: `doctor --check-db` verifies the FTS index against its source tables
  and reports `db-fts FAIL state=inconsistent`; searches still return rows through the
  `LIKE` fallback with a warning rather than silently dropping hits (the migration also
  rebuilds the index transactionally on upgrade).
- **Migration and backup short-write faults** are covered by the new fault-injection suite
  (below), which asserts crash-safe invariants end to end.

### Product

- **`matter` CLI + `--matter` validation**: `matter add|ls|show|rename|archive|use`
  (`--json` on each; `archive --dry-run`) creates/inspects/renames/archives matters and
  `matter use` records the default matter for later writes. Write commands that take
  `--matter` now fail with `E_MATTER_NOT_FOUND`/`E_MATTER_ARCHIVED` instead of writing a
  dangling `matter_id`; Pet Brief no longer drops a commitment silently when its matter is
  unknown (it is surfaced in the brief instead).
- **Operator/manual evidence discipline**: a CLI operator can only assert what they typed.
  `commit add --quote` / `commit done --evidence` now store a typed manual source
  (`kind/type: "manual"`, `source: "operator"`, `quoteSha256`, `command`, `cliVersion`)
  instead of the fake `{sessionId:"local",turnId:"cli"}` pointer. Evidence display, packs and
  receipts classify it as **unverifiable / operator_entered**, never as missing; `evidence
  show --json` adds `unverifiable[]` and `summary.byKind{observed,manual}`; receipt packs
  count `operatorEntered` separately from `missing`. No schema migration (evidence is a JSON
  column), and pre-0.2.3 rows are read through the same classification.
- **Quote and proposal templates (deterministic, no model)**: `template quote` (DOCX, and
  XLSX) and `template proposal` (DOCX) build business documents from a JSON data file with
  strict validation (known fields only, decimal-string money parsed to integer cents with
  BigInt, date ordering, item/list caps, currency symbols) and no model or network call.
  The normalized data and totals are embedded in the document so `verify --content
  --template quote|proposal --data <json>` re-checks totals and a data SHA-256;
  `--record-delivery` records the delivery with audit.
- **7-day agenda + deterministic morning brief**: `agenda --days 1..31 [--from]
  [--matter] [--no-calendar] [--include-done] [--json]` merges open/done commitments and
  imported calendar events into Asia/Shanghai days, with overdue/waiting/unscheduled lists,
  calendar-commitment conflict detection, per-day caps and a `degraded` field when the
  ledger/calendar source is partial. `morning` (also `digest morning`) renders a
  deterministic local brief (markdown or `--out` mode 600) over the same data with a stable
  `dataSha256`; no model, no network.
- **DSH adapter preview is honest about the ledger**: `dsh-advisers` still creates an
  in-memory runtime and does **not** open `~/.advisers/state.db` (read-only ledger wiring is
  planned for 0.3). The three read tools therefore carry additive `preview: true`,
  `source: "preview-no-ledger"` and a `note`, and rendered text is prefixed
  `[preview: no ledger]` so an empty preview is never mistaken for an empty real ledger;
  `EVIDENCE_NOT_FOUND` says it only searched the preview. Users are pointed at the CLI/MCP
  for real data. `advisers_brief` and the workspace-confined `advisers_office` are unchanged.

### Engineering

- **Windows CI smoke**: a `windows-smoke` job (windows-latest, Node 22.16) runs frozen
  install, build, `pack-smoke` and a minimal CLI flow on a fresh temporary
  `ADVISERS_HOME` (`--version`, `init`, `status`, `commit add`, `commit ls`,
  `doctor`, `doctor --check-db`). It does not require Office/Word.
- **Production-JS static gate (`scripts/check-js.mjs`)**: `node --check` on every
  production JS file under `packages/*` (excluding builds/tests), no `eval`/`new
  Function`/`Function()`, no `child_process.exec/execSync`/`shell: true`, no hardcoded
  credential material (cloud tokens, JWTs, PEM headers); TODO/FIXME markers are counted
  informationally. Reviewed exceptions live in an explicit (currently empty) allowlist.
- **Fault-injection suite (`scripts/fault-injection.mjs`)**: 9 deterministic cases against
  the real CLI on temporary homes — SIGKILL before/after commit, interrupted and failed
  v19→v20 migration, invalid and truncated WAL, desynchronised FTS, ENOSPC via filesystem
  stub and (where unprivileged namespaces allow) a real 2 MiB tmpfs — asserting
  `quick_check`, audit-chain verification, row/audit consistency, no half-installed files
  and successful recovery. Wired into CI on Node 22.16; full scope/limitations are in
  [docs/FAULT-INJECTION.md](docs/FAULT-INJECTION.md).
- **Release verification (published release)**: `pnpm -r test` 743/743 PASS (advisers 590,
  core 74, office 43, dsh-advisers 20, link-feishu 8, link-email 5, bridge-hermes 2,
  policy-strict 1); `pnpm -r build` and `pnpm -r typecheck` exit 0; `pack-smoke`,
  `check-docs`, `check-release`, `check-licenses`, `check-tos --release`, `check-deps`,
  `check-js`, `security-suite` and `fault-injection` (9/9) pass. The published registry
  tarballs were verified after approval: `verify-release.mjs --version 0.2.3 --tag latest`
  → PASS, 86 checks (tarballs, sha1/sha512, licence files, fresh-prefix install, per-package
  `import()`). npm: the six packages were published to `latest` and `next` = 0.2.3 on
  2026-11-18 after the account owner OTP approval.

### Known issues and limits

- **Some performance targets were missed at 200k rows**: the release meets the write targets
  (≤200 ms and ≤1 MB written per command), `mcp` init, `ls`, `memory search` and
  `today --json`; it misses `today` (317 ms vs ≤150 ms target), `remind` (972 ms),
  `digest` (641 ms), `tui` (814 ms) and `pet-brief` (1,809 ms) against the ≤400 ms read
  target. The remaining gap is exactly the commands that still need the full ledger/other
  tables; wiring them onto partial loaders is 0.3 work. `status` (102 ms vs ≤100 ms) is
  within run-to-run noise. Regression tests pin behaviour (`EXPLAIN`/throwing loaders), not
  wall-clock thresholds, so CI does not flake on shared runners.
- **DSH is still a preview, not a real ledger**: the adapter does not open
  `~/.advisers/state.db`; read results are empty previews with explicit markers. Real
  read-only ledger wiring is planned for 0.3.
- **PRIVACY/TOS egress inventory is not yet updated for the bridge path**: the legal texts
  are unchanged in 0.2.3 (TOS v2026.11.2) and were not re-issued, but the PRIVACY
  data-flow list and the TOS egress inventory still need a dedicated bridge/outbound-surface
  review before they can be claimed as complete. Do not read the unchanged texts as a
  statement that every egress surface has been re-audited.
- **No npm provenance attestations**: the staged human-approval publishing flow does not
  attach build provenance. The draft Trusted-Publishing/OIDC CI job exists but does not
  publish; see [docs/SECURITY.md](docs/SECURITY.md) §4 for the required owner decisions.
- **Old staged backlog (50 entries) remains inert**: pre-existing staged npm builds from
  earlier rounds are unapproved and are not part of this release; they do not affect
  functionality.
- **Audit tail anchoring is not implemented**: audit is a local hash chain; deleting the
  tail of the chain is not yet detectable, and the 0.3 target audit-tail anchor remains
  open. Audit is not a third-party attestation.
- **Windows results are CI-only for this release**: the `windows-smoke` job is the
  authority for the real Windows runner (it passed for the 0.2.3 release commit); no local
  Windows host was used for this release. Fault-injection is Linux-only and does not cover real power loss or Windows
  filesystem fault windows.

## 0.2.2 (published, 2026-11-18)

Published release on the 0.2.x stable line: the eight workspace packages are lockstep at
`0.2.2`, internal pins/version constants/`pnpm-lock.yaml` follow, and the six published
packages were published to npm `latest` on 2026-11-18 after the account owner's OTP
approval. The legal texts are unchanged from 0.2.0
(TOS v2026.11.2).

### Added

- **Chinese / substring full-text search (FTS5 trigram, schema v19)**: `turns_fts` and
  `summaries_fts` are rebuilt with `tokenize='trigram'`, so Chinese substring and phrase
  search work instead of silently falling back to `LIKE`. Queries of 3+ characters go
  through `MATCH`; shorter queries and malformed FTS syntax keep the v18 `LIKE` path as
  the correctness backstop. The v18→v19 migration drops/recreates the indexes, backfills
  with FTS5 `'rebuild'` and runs inside the same write transaction, after the existing
  `state.db.before-migrate-v18-*` backup; a failed migration rolls the DDL back and
  leaves the v18 database usable. If the SQLite build lacks the trigram tokenizer the
  store rebuilds the legacy unicode61 index, warns once on stderr and answers Chinese
  search through `LIKE` (`ADVISERS_FTS_TOKENIZER=unicode61` forces that path). Measured
  cost: a 3-character Chinese query on a 50k-turn synthetic ledger returned 0→5,032 hits
  and dropped from 12.8 ms (`LIKE`) to ~5.5 ms (FTS); the database grows 2.8 MB at 50k
  turns (trigram index 4.0 MB vs 1.5 MB). Limits: 2-character CJK queries still scan and
  ranking is substring-frequency, not semantic.
- **Partial ledger loading for read commands**: `status`, `today`, `who`, `week`,
  `receipt` and `deliveries` no longer call the full 9-table `store.load()`; `status`
  reads indexed counts and `today` skips the turn/summary/model-call tables. At 50k
  synthetic rows `status` went 664 → 75 ms and `today` 729 → 353 ms; at 100k rows
  `status` is 91 ms and `today` 495 ms. Regression tests pin the behaviour (throwing
  stub loaders plus `EXPLAIN` checks), not wall-clock thresholds.
- **Supply-chain / release security**: `scripts/release.mjs` gained a provenance/OIDC
  path (`--provenance` / `ADVISERS_PROVENANCE`, requiring an OIDC-capable CI runner and
  npm CLI >= 11.15.0) that fails early instead of silently staging unsigned builds;
  `.github/workflows/publish.yml` has an opt-in `trusted-publish-draft` job that
  exercises the OIDC/provenance path without publishing or staging; GitHub Actions are
  pinned to full commit SHAs; `scripts/check-deps.mjs` adds a dependency-audit gate
  (high/critical advisories must be covered by a reviewed, dated whitelist; WARN-only in
  CI by default, `--strict` to fail); `docs/SECURITY.md` documents the supply-chain and
  release-integrity model.
- **Derived-project licensing (policy A)**: `LICENSING.md`, `docs/DERIVED-PROJECTS.md`
  and `templates/DERIVED-PROJECT-LICENSING.md` define which projects are direct
  derivatives of Advisers and must adopt the same two-license model; independent DSH
  plugin compositions keep their own licences.

### Changed

- **Lockstep 0.2.2**: all eight workspace packages (`advisers`, `advisers-core`,
  `advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes`, `dsh-advisers`,
  private `advisers-link-email`, `advisers-link-feishu`) are `0.2.2`; the eight
  internal workspace pins (including `dsh-advisers` → `advisers`), the three version
  constants and `pnpm-lock.yaml` follow.
- **Version references**: user-facing READMEs/QUICKSTART/PERFORMANCE advertise `0.2.2`
  as the current release (published on npm `latest` on 2026-11-18); `0.2.1` and `0.2.0`
  remain installable by pinning and are kept in historical narrative.
- **Generated third-party notices**: the six per-package `THIRD-PARTY-NOTICES.md` files
  were regenerated (`node scripts/check-licenses.mjs --write`) so their embedded package
  version says `0.2.2`; the dependency list itself is unchanged (203 third-party
  packages).

### Fixed / Verified

- **All 0.2.1 fixes are inherited**: dsh-advisers packaging/import, Node >= 22.16 floor,
  single-writer lock, bridge egress, research error redaction, hints secrecy, safety
  block not persisted, subprocess secret isolation, receipt anchors unverified, vault
  cleanup, sync-pull integrity, TOS revoke data rights, UI Host header, MCP EPIPE,
  `privacy --prove` scope, `deliveries --pack --all`, PDF determinism, lazy imports,
  bounded `tick`, office submodule loading (see the 0.2.1 section).
- **Windows second-round smoke: PASS-with-notes (28 PASS / 0 FAIL / 1 SKIP)**: run on
  the published 0.2.1 packages whose fixes are inherited here; Node 22.16 (declared
  floor) verified with `node:sqlite` + FTS5 and `doctor` 10/10 PASS;
  PowerShell 7.6.6 first full pass; four published packages installed and `import`
  verified (bridge-hermes and dsh-advisers load) plus a temporary DSH profile mounting
  `dsh-advisers`; interactive TTY consent identical on PowerShell 5.1 and 7.6.6
  (accept / Enter / `n` / `--accept-tos`, env-var bypass refusal); WPS opened the DOCX
  (1 page A4, Chinese intact) and exported a PDF with an embedded YaHei subset.
- **`chcp 936` console evidence: SKIP** — capturing Chinese under a 936 console is not
  judgeable with the tooling used (the stdout-to-CONOUT path forces UTF-8 bytes and
  conhost re-interprets them); a real Windows Terminal manual check remains open. It is
  not counted as a pass.
- **WPS compatibility layer is not MS Office**: the smoke machine has no
  `WINWORD.EXE`; the `Word.Application` COM server is WPS 12.1.0.29680. The Office
  rendering result describes WPS only, not Microsoft Word.
- **Release verification**: `pnpm -r test` 535/535 PASS; `pnpm -r build` and
  `pnpm -r typecheck` exit 0; `pack-smoke`, `check-docs`, `check-release`,
  `check-tos --release`, `check-licenses`, `check-deps`, `security-suite` and
  `verify-office` PASS.
- **Registry verification**: `node scripts/verify-release.mjs --version 0.2.2 --tag latest`
  → PASS, 86 checks (six tarballs, sha1/sha512, LICENSE/NOTICE/TPN and packaged legal
  texts, fresh-prefix install, per-package `import()` including `dsh-advisers`).
- **npm**: the six packages were published to `latest` and `next` = 0.2.2 on
  2026-11-18 after the account owner OTP approval.

### Known issues

- **No npm provenance attestations for 0.2.x yet**: the current local staged publishing
  path cannot attach provenance. It needs the account owner to configure an npm Trusted
  Publisher for each of the six packages; the draft CI job exists but does not publish.
- **Old staged backlog (50 entries) does not affect functionality**: pre-existing staged
  npm builds from earlier rounds remain unapproved; they are inert and are not part of
  this release.
- **No legal-text change**: TOS v2026.11.2, PRIVACY, DISCLAIMER and SAFETY are unchanged
  from 0.2.0; no new consent version is required for the 0.2.2 upgrade.

## 0.2.1 (published, 2026-11-17)

Hardening release on the 0.2.0 stable line. `0.2.1` is the current release: the eight
workspace packages are lockstep at `0.2.1`, internal pins/version constants/`pnpm-lock.yaml`
follow, and it was published to npm `latest` on 2026-11-17 after the account owner's OTP approval. The legal texts are unchanged from 0.2.0 (TOS v2026.11.2).

### Fixed

- **`dsh-advisers` packaging/import (0.2.0 defect fixed here)**: the published 0.2.0
  bundle imported `../advisers/lib/safety/index.js`, a monorepo-relative path that is not
  in the tarball and had no declared dependency, so `dsh-advisers@0.2.0` failed with
  `ERR_MODULE_NOT_FOUND` after a clean install. The bundle now imports the published
  export subpath `advisers/lib/safety/index.js`, `dsh-advisers` declares `advisers` as a
  dependency, `advisers` exports `./lib/safety/index.js`, `pack-smoke` rejects static
  cross-package relative imports, and `verify-release` imports every published package
  (including `dsh-advisers`) from a temp prefix.
- **Node engine floor `>=22.16`**: 0.2.0 declared `>=22.13`, but `node:sqlite` on Node
  22.13–22.15 is built without FTS5, so the default SQLite ledger failed on
  `status`/`today`/`doctor` (`no such module: fts5`). Packages now require Node >= 22.16
  (Node 24 recommended); Node 22.13–22.15 are not supported, and a CLI guard reports the
  real floor instead of an opaque failure.
- **Single-writer instance lock / concurrent writes**: one SQLite writer per data home
  (cross-process lock with wait/timeout and a stable `E_DB_LOCKED`), atomic/concurrent
  write paths, and corrupt or 0-byte databases fail fast instead of being silently
  replaced; `vault seal` takes the same lock so a running reader cannot lose writes.
- **Bridge egress hardening**: `advisers bridge` applies the matter-secrecy egress gate
  before any model call, strips absolute local attachment paths from outbound JSON,
  quarantines >1 MiB inbox files before the library reads them, and creates bridge
  files/directories 0600/0700.
- **Research error redaction**: upstream response bodies (which can echo the submitted API
  key or contain control characters) are discarded; the CLI prints only stable status/code
  and a hint, never upstream text or stack traces.
- **Hints secrecy**: association hints no longer inject another matter's body or title;
  only `secrecy = 0` matters may contribute titles, and a below-clearance matter raises
  `SecrecyError` instead of leaking content into the model request.
- **Safety block is not persisted + safety audit**: a blocked input is classified before
  `runtime.ingest()`/session-title writes, so it creates no matter/fact/session and is
  audited as a keyed `actor: 'safety'` row without storing the original text; over-long
  payloads fail closed on egress surfaces.
- **Secrets are not inherited by subprocesses**: OCR/timestamp/notification adapters spawn
  with an explicit environment allowlist, so `ADVISERS_API_KEY`, `ADVISERS_AUDIT_KEY`,
  `ADVISERS_VAULT_PASSPHRASE` and the sync/TOS passphrases are not handed to child
  processes.
- **Receipt anchors marked unverified**: `evidence verify` still validates recorded anchor
  schema/checksums, but reports `anchorsVerified: false` / `anchored: false` with an
  explicit warning — a recorded anchor is never presented as cryptographically verified.
- **Vault sealed/seal cleanup**: every command reports `E_VAULT_SEALED` when only the
  ciphertext exists (and creates no empty database); `vault seal --remove` also removes
  `-wal`/`-shm` and stale plaintext copies (`state.db.before-*`, `import-backup-*`) and
  fails loudly if cleanup is incomplete.
- **Sync pull integrity**: `sync pull` validates the snapshot envelope, payload and
  local-write conflict before replacing the database; a partial/corrupt snapshot is refused
  and the local database is kept.
- **TOS revoke / data rights**: after `tos revoke`, the data-rights commands (`privacy`,
  `export`, `audit`, `purge`) and other local-only commands stay usable — no re-consent
  is required to export or delete your own data — and the audit row records the withdrawal.
- **UI Host header**: the local read-only UI rejects non-loopback `Host` headers
  (DNS-rebinding hardening) and only serves loopback clients.
- **MCP EPIPE**: `advisers mcp --stdio` treats a closed client pipe (`EPIPE`) as a clean
  shutdown instead of an uncaught exception / exit 1.
- **`privacy --prove` scope**: the report claims only locally self-checked facts
  (build-time statement, gate-function result) and explicitly labels surfaces it cannot
  verify; it no longer implies network-level proof.
- **`deliveries --pack --all`**: `--all` was parsed but never forwarded, so the documented
  escape hatch was a no-op above the 2000-entry cap; it is now honoured (explicit opt-in)
  while the bounded default stays.
- **PDF determinism**: PDF `/CreationDate` and `/ModDate` are pinned to the supplied
  generation time instead of the wall clock, so identical input produces identical bytes
  (fixes the flaky PDF regression test and makes byte-level comparisons reliable).
- **Lazy imports**: command-specific modules (model/agent, safety, Pet Brief, UI server,
  IMAP, review, undo/diff, context) load on first use; `--version`/`--help` no longer pay
  for the full import graph or create a data home.
- **Bounded `tick`**: the nudge-outcome read now passes the candidate commitment ids and
  uses `idx_nudges_commitment_at`, instead of windowing over the whole `nudges` table on
  every tick.
- **Office submodule loading**: `deliver --format pdf` no longer imports the office barrel
  (PDF delivery also works without the optional office peer); `deliveries --pack` loads
  only the `docx`/`validate` submodules; `doctor` probes module resolution instead of
  importing the barrel.
- **Benchmark / PERFORMANCE**: `scripts/bench.mjs` gained `--keep`/`--home`/`--bin`/
  `--json` for A/B runs, and `docs/PERFORMANCE.md` records 0.2.1 vs 0.2.0 numbers plus the
  regression tests that pin them.

### Changed

- **Lockstep 0.2.1**: all eight workspace packages (`advisers`, `advisers-core`,
  `advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes`, `dsh-advisers`,
  private `advisers-link-email`, `advisers-link-feishu`) are `0.2.1`; internal pins,
  version constants and `pnpm-lock.yaml` follow.
- **Version references**: user-facing READMEs/QUICKSTART advertise `0.2.1` with the npm
  staged/OTP-pending status; `0.2.0` references are kept only in historical narrative.
- **No legal-text change**: TOS v2026.11.2, PRIVACY, DISCLAIMER and SAFETY are unchanged
  from 0.2.0; no new consent version is required for the 0.2.1 upgrade.
- **Generated third-party notices**: the per-package `THIRD-PARTY-NOTICES.md` files were
  regenerated (`node scripts/check-licenses.mjs --write`) so their embedded package
  version says `0.2.1`; the dependency list itself is unchanged.

### Verified (published release, 2026-11-17)

All commands run from the release worktree; no source change is part of this version bump
(only versions, docs and generated notices).

- `pnpm -r build` and `pnpm -r typecheck`: exit 0.
- Full test suite: 510/510 PASS on commit `83ea721` (run by the release lead; not re-run
  here so the version-only worktree is verified by the static gates below).
- `node scripts/pack-smoke.mjs`: PASS for all six packages (`advisers@0.2.1`: 53 files /
  42 local imports; `dsh-advisers@0.2.1`: 7 files; 5 guarded cross-package development
  fallbacks verified, no unguarded ones).
- `node scripts/check-docs.mjs`: PASS (docs/version consistency `0.2.1`).
- `node scripts/check-release.mjs`: PASS (release consistency `0.2.1`; lockstep, pins,
  version constants).
- `node scripts/check-tos.mjs --release`: PASS (TOS v2026.11.2, effective 2026-11-17 —
  unchanged).
- `node scripts/check-licenses.mjs`: PASS (PolyForm-NC 1.0.0 + CC BY-NC-SA 4.0, 203
  third-party packages, `THIRD-PARTY-NOTICES.md` up to date).
- `node scripts/security-suite.mjs`: 5/5 PASS. `node scripts/verify-office.mjs`: PASS
  (the LibreOffice-backed PDF layer is reported "skipped (LibreOffice not found)", never
  as a pass).
- `node scripts/verify-release.mjs --version 0.2.1 --tag latest`: PASS, 86 checks — registry
  tarballs exist, sha1/sha512 match `dist.shasum`/`dist.integrity`, LICENSE/NOTICE/TPN and
  the packaged legal texts are intact, a fresh-prefix install runs 0.2.1, and every package
  (including `dsh-advisers`) imports from a clean temp prefix.
- npm: the six packages were published to `latest` and `next` = 0.2.1 on 2026-11-17 after the account owner OTP approval; registry tarballs, install smoke and per-package `import()` smoke are checked by `scripts/verify-release.mjs`.
- `dsh-advisers@0.2.0` was deprecated with a message pointing at 0.2.1 (its 0.2.0 npm entry cannot load); no other 0.2.0 package was deprecated.

## 0.2.0 (published, 2026-11-17)

First stable release of the 0.2.0 line: the six published packages are lockstep at `0.2.0`
and the two private `advisers-link-*` packages share the same version. Published on npm
`latest` on 2026-11-17 after the account owner's OTP approval; tarballs, license files and
a fresh-prefix install were verified with `scripts/verify-release.mjs` (80/80 checks). See
the internal release evidence retained outside this repository.

### Added

- **Terms / privacy / consent**: TOS v2026.11.2 (`docs/TOS.md`), new `docs/PRIVACY.md`,
  `docs/DISCLAIMER.md`, `docs/SAFETY.md`, `docs/legal-citations.json` and offline packaged
  copies under `packages/advisers/lib/tos/`; first-run and version-change consent gate
  (`advisers tos show|status|accept|revoke`, local `~/.advisers/tos.json`, audited
  `tos.accept|tos.block|tos.reaccept|tos.revoke` events, non-TTY exit 3 `E_TOS_REQUIRED`,
  `--accept-tos` / `ADVISERS_ACCEPT_TOS=1`, re-confirmation for `soul set/init`, routine
  writes and `import --replace`).
- **Local content safety**: offline rule layer (`lib/safety`: 14 categories / 92 rules, zero
  network) wired into the model/research/capture/pet-brief/attachments/MCP/DSH paths.
- **Pet Brief contract v0.2**: `schemaVersion: 2` + `displayPolicy` (default `private`;
  `public` must be explicit), atomic writes, v0.1 briefs readable as legacy; public schema
  and test-case snapshots under `docs/pet-brief/`; consumer guidance updated. The CLI
  exposes `--display-policy public|private|none`, `--check --strict` and `--print-schema`;
  `--check` reports warnings without changing the exit code (strict mode turns legacy v0.1
  briefs / missing `displayPolicy` into errors).
- **Delivery receipt pack v1.1**: `advisers deliveries --receipt` copies the delivered files
  and records every SHA-256, the generator, verify results and recipient; `advisers evidence
  verify <dir>` verifies a pack offline (JSON, exit 0/1, no `~/.advisers`). Evidence entries
  are capped at 2000 by default (`--ids` / `--all` override).
- **Reminders / calendar**: per-commitment reminder offsets
  (`commit add/edit --remind-offsets`), absolute multi-VALARM `.ics` export, opt-in
  `--notify` webhook, `remind install|uninstall|status [--apply]` scheduler with a recorded
  last run (`~/.advisers/scheduler/status.json`), and local RRULE expansion in
  `today --calendar` (all-day `全天` / recurring `（循环）` markers).
- **Calendar / source schema v2**: local RRULE expansion helper and source schema v2
  (`normalizeSource`/`validateSource`, bare capture = `conversation`) with read-side v1
  compatibility.
- **MCP**: server extracted to `lib/mcp-server.js` with 7 tools (5 read:
  today/commitments/who/evidence/remind; 2 write-path: pending-only capture candidate and
  read-only pack verification) plus 4 read-only resources, error codes
  (`-32601/-32602/-32002/-32700`) and a 1 MiB JSON-RPC line cap. `advisers mcp --stdio`
  now serves this library; every `tools/call` is audited and a write whose audit row cannot
  be appended fails closed (created candidate rolled back).
- **DSH bundle**: expanded from 2 to 5 tools (`advisers_brief`, `advisers_office`,
  `advisers_today`, `advisers_who`, `advisers_evidence`); the three ledger views are
  read-only.
- **Performance**: shared `Intl.DateTimeFormat` (no per-commitment ICU churn), batched
  `tick` plus SQLite indexes (schema v18 adds 12 indexes), lazy loading of pdf-lib/jszip
  modules, PDF wrap character-width cache, and an evidence-pack entry cap. The 2026-11-17
  benchmark (before/after, ext4 copy) measured: startup `--version` 185ms/105MB →
  70ms/71MB; `today` at 50k commitments 3.48s/1.57GB → 0.65s/331MB; `tick` 26.2s/1.13GB →
  0.66s first run; PDF `wrap()` 1000 lines 425ms → 3ms; `deliver --format pdf` at 10k data
  7.84s → 1.56s.
- **Robustness / security**: keyed audit transactions, no silent JSON fallback, atomic
  vault/sync writes, IMAP/research input limits, Office zip-bomb budgets shared across
  read/edit/validate/attachments, deeper Office verification, and safety/egress regressions
  covered by new tests.

### Changed

- **Licensing**: from `0.2.0` the source tree is **PolyForm Noncommercial License 1.0.0**
  (software) + **CC BY-NC-SA 4.0** (docs/data/design) — source-available, **not** OSI open
  source; commercial use needs a separate written licence. Every package carries identical
  `LICENSE`/`NOTICE` and ships `THIRD-PARTY-NOTICES.md`; `LICENSING.md`, `NOTICE` and the
  README licence sections document the split and the required notice.
- **Lockstep 0.2.0**: all eight workspace packages (`advisers`, `advisers-core`,
  `advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes`, `dsh-advisers`,
  private `advisers-link-email`, `advisers-link-feishu`) are `0.2.0`; internal pins,
  version constants and `pnpm-lock.yaml` follow.
- **Docs version cleanup**: user-facing READMEs/QUICKSTART describe `0.2.0` as the current
  stable release and explain the `latest` (stable) vs `next` (pre-release) channels.

### Verified (published release, 2026-11-17)

- `pnpm -r build` and `pnpm -r typecheck`: exit 0.
- `node scripts/pack-smoke.mjs`: PASS for all six packages (`advisers@0.2.0`: 53 files /
  41 local imports). Note: the 0.2.0 smoke skipped relative imports that resolve outside a
  package's own directory, so it did not catch the `dsh-advisers` import defect listed under
  Known issues; the 0.2.1 fix wave hardens it.
- `node scripts/check-docs.mjs`: PASS (`0.2.0`).
- `node scripts/check-tos.mjs --release`: PASS (TOS v2026.11.2, effective 2026-11-17).
- `node scripts/check-licenses.mjs`: PASS (PolyForm-NC + CC-BY-NC-SA, 203 third-party
  packages).
- `node scripts/check-release.mjs`: PASS (lockstep `0.2.0`).
- `node scripts/security-suite.mjs`: 5/5 PASS; `node scripts/verify-office.mjs`: PASS.
- Test suite: 450+ tests across 8 packages (static `test()`/`it()` declaration count 456 on
  this tree, including Pet Brief v0.2 and MCP CLI coverage); the full run is recorded on the
  final release commit in the internal evaluation records (not published here).

### Known issues

- **`dsh-advisers@0.2.0` cannot be loaded by a clean install** (packaging defect): the
  published bundle imports `../advisers/lib/safety/index.js`, but that module is not in the
  `dsh-advisers` tarball and `advisers` is not declared as a dependency, so
  `npm install dsh-advisers@0.2.0` followed by an import fails with
  `ERR_MODULE_NOT_FOUND`. The other five packages are unaffected. The fix is tracked for
  the 0.2.1 packaging wave (not published yet); until then use the `advisers` CLI package.
- **Node 22.13–22.15 do not work with the default SQLite ledger**: the published 0.2.0
  packages declare `engines.node >= 22.13`, but `node:sqlite` in Node 22.13.x–22.15.x is
  built without FTS5, so `status`/`today`/`doctor` exit 1 with
  `sqlite unavailable: no such module: fts5`. Node 22.16+ (or Node 24) works. The corrected
  engine floor is part of the 0.2.1 fix wave; `ADVISERS_STORE=json` is a workaround that
  loses turns/search/audit.
- **The README text embedded in the immutable 0.2.0 npm tarballs still says “staged pending
  OTP”/“not published yet”** for `advisers`, `advisers-core` and `advisers-office`. The
  release *is* published (`latest = next = 0.2.0`, 2026-11-17) and the repository copies are
  corrected; the already-published 0.2.0 tarball text cannot be changed.
- **Release-status correction (2026-11-17)**: the six packages were promoted to npm
  `latest` on 2026-11-17 by the account owner (OTP approval in a browser flow). Future
  promotions still require that human approval step; no agent can perform it. An earlier
  draft of this section said “the release is not on `latest` until then”; that sentence was
  stale and is corrected here rather than silently removed.
- The legal texts (TOS v2026.11.2 / PRIVACY / DISCLAIMER / SAFETY) were finalized by the
  release lead acting as legal owner; an external-lawyer review is still recommended before
  commercial rollout. They are not a compliance certification.
- No independent human gold standard for extraction/review quality and no real 5–10
  consultant dogfood yet: the published evaluation is synthetic plus author-run.
  Real-account/WS/Office-L3 validation is still pending.
- `dsh-advisers` depends on the DSH preview line (`@deepseek-ai/dsh-tools` rc) rather than a
  stable upstream; disclosed here as a known constraint.
- 0.2.0 has no npm provenance attestation and the manual `release-gate` workflow was not run
  for the `v0.2.0` tag; Trusted Publishing is a target, not current behavior.
- Historic preview state that should not be read as current: the last Apache-2.0 preview
  (`advisers@0.2.0-preview.71`) remains installable by exact version, but `next` now points
  at 0.2.0 and older staged builds are not part of 0.2.0.

### Prior-version licence mapping

- Releases published before `0.2.0` keep the licence they shipped under (MIT for early
  releases; Apache-2.0 for the previews published up to 2026-11-17). The change is **not
  retroactive**; `NOTICE` records the mapping.

## 0.2.0-preview.71 (published 2026-11-17)

### Added
- **Pet Brief producer (contract v0.1)**: `advisers pet-brief --json|--out [path]|--check [--in file]`
  projects a read-only, redacted brief (today/commitments/risks/facts/mood/counts) for the
  desktop-pet consumer. SQLite is opened read-only; no model call, no network, no ledger
  writes. `secrecy >= 2` matters are excluded entirely, facts with `confidence < 0.7` are
  dropped, TTL is 5 minutes, each section is capped at 10 items. 18 new tests.
  Contract and known limits: `docs/PET-BRIEF-PRODUCER.md`; consumer UI/transport is not wired yet.
- **Apache-2.0 switch finished in the source tree**: every package now carries the Apache-2.0
  `LICENSE` and `NOTICE`, sets `license: Apache-2.0`, and ships `NOTICE` in its npm `files`
  allowlist; package READMEs (EN/ZH), root README-zh, `docs/PRICING-CHANNEL.md` and
  `scripts/check-docs.mjs` were updated to match. Builds from this preview onward are
  Apache-2.0. The already-staged dependency builds `advisers-core@0.2.0-preview.22`,
  `advisers-policy-strict@0.2.0-preview.12` and `advisers-office@0.2.0-preview.14` were built
  before the switch and remain MIT; they are the pinned versions of this release.

### Changed
- `scripts/check-docs.mjs` now fails CI when a publishable package's `license` field,
  `LICENSE`, `NOTICE`, `files` allowlist or README license section drifts from Apache-2.0.
- Docs: Pet Brief added to root/package READMEs, CHANGELOG and `docs/PET-BRIEF-PRODUCER.md`.

### Verified
- `pnpm -r test`: 250 tests / 250 pass / 0 fail (8 packages).
- `pnpm -r build` and `pnpm -r typecheck` pass; `pack-smoke` reports 36 files for `advisers` (incl. `NOTICE`).
- `node scripts/check-docs.mjs`, `node scripts/security-suite.mjs` (5/5) and
  `node scripts/verify-office.mjs` pass.

## 0.2.0-preview.70 (staged, approval pending)

### Added
- **E1 reminders**: `advisers remind` (buckets/dedupe/snooze, 5 rule families),
  `.ics` VEVENT+VALARM export, `--deliver` local log, and opt-in
  `remind install|uninstall|status` scheduler scripts (`~/.advisers/scheduler`).
- **E2 read-only ingress**: `capture --from-mail` (`.eml`/`.mbox`), `capture
  --from-transcript` (VTT/SRT/text), `calendar import --ics`; all candidates
  require `memory accept`, imports are deduped for 30 days, and secret matters
  fail closed before any model/network call.
- **E3 evidence/交付**: `evidence show <id>`, `deliveries --pack` (manifest,
  README, SHA256SUMS, DOCX receipt), `deliver --type ...` (confirmation/weekly/
  statement/ledger; docx/xlsx), and `today --sources`.
- **E6**: read-only JSON for status/commit/who/deliveries; `advisers mcp --stdio`
  (today/commit/who/evidence/remind); OpenAI-compatible/Ollama provider support
  via `ADVISERS_PROVIDER` (DeepSeek remains default).
- **E9**: `advisers privacy [--json] [--prove]`; evidence exports honor secret
  matters.
- **E5 partial**: `memory search` also searches turns; `why`/`forget` accept fact ids.
- **E8**: `advisers ui [--port n]` local-only read-only view (127.0.0.1, GET only; no telemetry/writes).
- **E1-T3 local notifications**: `remind --deliver --notify` with `ADVISERS_NOTIFY_CMD` / macOS osascript / Windows-WSL Toast / Linux notify-send; no channel => explicit `log-only` (no fake push), body only count-style.
- **P2 file-based sync**: `sync push|pull|status --dir` encrypted whole-DB snapshots in a user-provided sync folder (AES-256-GCM; last-snapshot-wins; pull backs up local DB; no server/merge).
- **P2 timestamp/TUI**: local timestamp/signing adapter (`ADVISERS_TIMESTAMP_CMD`) and read-only `advisers tui --once`; plugin boundary and optional-sync contracts documented (no marketplace/sync implemented).
- **E9-T3 vault mode**: `vault seal --remove` / `unseal` / `status` encrypts the whole SQLite DB with AES-256-GCM+scrypt at rest (explicit opt-in, SHA256 verified; not transparent).
- **E7-T3 OCR adapter**: `advisers ocr <image>` + image attachments run a local executable from `ADVISERS_OCR_CMD` (no cloud OCR, 30s/200k limits); unset => fail closed; scanned PDF conversion not included.
- **P2 encrypted handoff**: `export --all --encrypted --out file` / `import file --replace` (AES-256-GCM + scrypt; passphrase via `ADVISERS_EXPORT_PASSPHRASE`, never stored); automatic at-rest DB encryption is still not implemented.
- **E2-T2**: `capture --from-imap` read-only IMAP client (EXAMINE + UID FETCH BODY.PEEK[]; no write commands), env credentials, app-password guidance.
- **E7 (partial)**: `deliver --format pdf` builds a Chinese PDF report via a system CJK font (`ADVISERS_PDF_FONT`); `office-read`/attachments read OFD text; OCR remains explicitly unsupported/fail-closed.
- Docs: `docs/REMINDERS.md`, `docs/SOURCE-SCHEMA.md`, `docs/CLI-JSON.md`, `docs/POSITIONING.md`, `docs/OFD-OCR.md`, `docs/PRICING-CHANNEL.md`.

### Fixed
- Agent no longer tries to backfill facts from earlier turns via `memory_propose` (whose quote must come from the current message); this fixes the continuity-50 8/9 regression. Re-run: 9/9. See the internal evaluation records (not published here).
- `advisers audit` now calls `ensureHome()`/`ensureAuditKey()`, verifies fresh and
  recorded chains, and exits non-zero when the chain is broken.
- `capture` now records a real turn and stores `sessionId` + `turnId`; accepting
  dangling evidence fails closed; default matters are persisted; `capture --file`
  uses the attachment extractor (docx/xlsx/pptx/pdf) instead of raw UTF-8.
- `capture`/`chat` fail closed for `secrecy > 0` before model egress.

### Verified
- `pnpm -r test`: 232 tests, 0 fail (this preview adds E0/E1/E2/E3/JSON/MCP/UI tests).
- `pnpm -r build` and `pnpm -r typecheck` pass.
- Real-model smoke (2026-11-14): `.eml` import produced a pending candidate with
  verbatim quote; `capture --file note.docx` produced a pending candidate and
  persisted the default matter.

## 0.2.0-preview.58 (staged, approval pending)

### Fixed
- Relative-date resolver: `"当天"` is no longer interpreted as the message day.
  It usually refers to a previously mentioned event day; the deterministic pass
  now leaves a valid model dueAt untouched (gold review finding, gold-029) and a
  regression test was added.
- Gold runner retries one transient capture/model error before recording a case
  error, so a single provider timeout does not fail the corpus run.

### Added
- 150-case **user-authorized agent-reviewed** Chinese commitment corpus
  (`eval/corpus/gold/commitments.zh.gold.reviewed.jsonl`) with two independent
  agent review passes, adjudication, per-row `review_mode`/`reviewers`/
  `reviewed_at`/`review_note`, and the two review files under
  `eval/corpus/gold/reviews/`. This is explicitly **not** independent human gold.
- `eval/run-dogfood-5.mjs`: 5 synthetic personas × 3 tasks with cross-session
  continuity and cross-home isolation checks.
- Delivery sample pack `examples/delivery-2026-11-14/` (docx/xlsx/pptx + an
  edited contract) with `verify --content` and WPS real-consumer checks; the
  acceptance bar is tool-agnostic (the user clarified Microsoft Office is not
  required). See the internal evaluation records (not published here).

### Verified (2026-11-14, deepseek-flash, single runs)
- Reviewed gold: quote 100%, firm recall 95.31% (122/128), due accuracy 97.84%
  (136/139), precision 97.13% (169/174), 0 auto-confirmed, exit 0.
- Dogfood: 15/15 tasks, 74/74 global isolation checks, exit 0.
- npm publish still blocked on human OTP (`npm stage approve` returns EOTP);
  `advisers@0.2.0-preview.58` is the staged artifact.
- Upstream DSH PR: not possible under current upstream policy (Issues/PRs
  disabled; CONTRIBUTING rejects external PRs) — see
  the internal evaluation records (not published here).

## 0.2.0-preview.57 (staged, approval pending)

### Fixed
- npm tarball was missing runtime files: `bin/advisers.js` statically imports
  `lib/capture.js`, `lib/doc-review.js` and `lib/research.js`, but the `files`
  allowlist did not include them, so a published CLI would have failed with
  `ERR_MODULE_NOT_FOUND`. `files` now ships the whole `lib/` directory, and
  `scripts/pack-smoke.mjs` walks the local import graph and fails when a packed
  tarball misses a reachable file (the old smoke only checked `bin/advisers.js`
  existed, which is why CI stayed green).
- `capture` gave the model a UTC timestamp while claiming `Asia/Shanghai`;
  messages sent 00:00–07:59 Beijing time showed the previous UTC date. The
  prompt now uses the Asia/Shanghai wall clock with weekday, and
  `lib/relative-date.js` resolves/corrects relative dates against the message
  time (今天/明天/周X/下周X/月底/季度末/年底/N天后/绝对日期), keeping the model's
  time-of-day when only the date was wrong.
- `research` compared numeric `Matter.secrecy` (`0|1|2|3`) to the string
  `'secret'`, so a protected matter was never blocked. Egress now fails closed
  for `secrecy > 0` until the levels are productized (`lib/egress.js` + test).

### Added
- `packages/advisers/lib/relative-date.js` and regression tests for the UTC
  boundary, same-day ambiguity, conflicting expressions and explicit dates.
- `scripts/check-docs.mjs` (version/docs consistency, wired into CI).
- `eval/run-capture-150.mjs`: per-case failures, rule-resolved date count, a
  >=95% due gate, and dual labels for the 9 same-weekday ambiguous cases so the
  old strict reading is still reported.
- `eval/run-continuity.mjs`: `FACTS=10|50|100|200`, deterministic fact/probe
  generation; `eval/run-agent-tasks.mjs`: 8 end-to-end agent tasks.
- `eval/run-office-real.mjs`: 20 realistic-synthetic Office documents
  (10 defect types × 2; docx/xlsx/pptx) with blocker review.
- `eval/run-capture-gold.mjs` + `eval/corpus/gold/`: 50→150 human-gold
  scaffolding, schema, and a 50-case **AI-prelabeled draft seed** (every row
  `pending_human_review: true`; **not** human gold).
- `docs/REMOTE-PARSE-PRIVACY.md`: design proposal for optional remote file
  parsing (not implemented).

### Verified (single runs, 2026-11-14)
- capture synthetic 150: recall 150/150, due 150/150 natural, 141/150 under the
  legacy ambiguous labels, 120 dates resolved by the rule pass, 0 auto-confirmed.
- continuity: `FACTS=50` 9/9, `FACTS=100` 10/10, `FACTS=200` 12/12 (see the internal evaluation records (not published here)).
- agent tasks: 8/8 PASS (the internal evaluation records (not published here)).
- Office realistic-synthetic review: v2 20/20 blocker; v1 (before two
  severity-ambiguous defects were strengthened) was 18/20. See
  the internal evaluation records (not published here).
- Windows/WPS: CLI version/status/office/verify/template PASS; WPS Writer,
  Spreadsheet and Presentation opened/extracted the generated files. Microsoft
  Office is not installed on the test host, so this is WPS-only evidence. See
  the internal evaluation records (not published here).

### Known limitations / not done
- The 150-case **human** gold set is not done; only a 50-case AI draft seed
  exists and it still needs human double review.
- The Office defect set is realistic synthetic, not real desensitized customer
  documents.
- Continuity has been run at 10/50/100/200 facts (see the internal evaluation records (not published here)); each real-model soak is long and is recorded as a single run, not a nightly gate.
- No Microsoft Office validation; WPS only. No 5-user dogfood.
- npm is staged only, not published (OTP approval is a human step).
- remote file parse is a design document only.
- When `ADVISERS_API_KEY` is set, `chat`, `capture`, `review`, `brief --deep` and
  `learn review` send their inputs to the configured model API (documented in
  README); `research --web/--url` remains the only built-in **web** egress path.

## 0.2.0-preview.45 (unreleased)

### Added
- `advisers init` and `advisers doctor` (Node/SQLite/Office/policy/model checks).
- `advisers export --all`, `advisers backup <path>`, `advisers --version`.
- Example specs/templates under `examples/`.
- `docs/QUICKSTART.md` for Windows/PowerShell/BOM.
- Office read/edit/verify, Chinese minutes/notice templates, `office-read`/`office-edit`.
- Memory search, memory candidates, `advisers who`.

### Fixed
- Clean install: policy-strict core pin, frozen lockfile, CI build-before-typecheck.
- DSH bundle schema and dsh-tools/cordis compatibility.
- Office edit block alignment with tables; table grid preservation; refuse lossy xlsx/pptx edits.
- Memory search matter scope; purge redaction/VACUUM; undo workspace isolation.
- Case-insensitive path deny list; DSH workspace guard.
- Model timeout/retry/max_tokens; agent context budget; SQLite busy timeout.
- permit replay persisted; policy fail-closed; bridge crisis/permit audit.
- Docs claims aligned with current preview.

### Known issues
- npm preview is staged only; public `@next` is the old 0.1 stub until OTP approval.
- Windows/WPS open validation and 5-user dogfood pending.
- Office fidelity on real Word/WPS files still partial.
- Facts/preferences FTS not implemented (LIKE search).
