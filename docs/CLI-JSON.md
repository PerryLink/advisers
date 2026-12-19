# CLI JSON contract v1 (E6-T1 + 0.2.0 data plane; 0.4.0/0.5.0/0.5.1/0.5.2/0.5.3/0.6.0/0.7.0 additive surfaces)

Advisers is CLI-first. Scripts should be able to consume every read-only view without
parsing human text. JSON mode never mixes human prose into stdout; diagnostics go to
stderr and `--json` must not require a TTY. Shapes are additive: new optional keys may
appear, existing keys keep their meaning.

> Status: **0.7.0 (schema v23)**, published 2026-12-16 (npm `latest` and `next` both
> point at `0.7.0`; 0.5.1–0.6.0 deprecated; the repository is lockstep at package version `0.7.0`).
> 0.7.0 adds additive receipt-acceptance fields (`deliveries --receipt` `acceptanceCount`,
> `evidence verify` `acceptancesRecorded` and warnings) and full Chinese fallback error
> hints; 0.6.0 added the handoff/CSV/disclosures/acceptance commands. No frozen v1
> shape was removed. Every 0.4.x, 0.5.x, 0.6.0 and 0.7.0 change in this document is additive inside the v1 contract: new
> commands, new optional fields and new `--scope` values. Existing commands, keys,
> ordering and exit codes are unchanged, so a 0.3.2 consumer keeps working without
> modification — with the deliberate exceptions scripts must handle: keyless
> `capture` now succeeds as a local-rule run instead of exiting 1 (`capture --model`
> keeps the missing-key exit 1), `--help`/`-h` is a global exit-0 short-circuit, and
> `sync push --dry-run` is now truly read-only (0.4.3 only advertised it in help and
> still wrote). The 0.4.0-only additions are marked **(0.4.0)**; the 0.4.1 follow-ups
> (KB/mail review links, reminder delivery policy) and the 0.4.2 follow-ups (manual fact
> entry, mail probe/watch, `sync pull --dry-run`, the backup-age hint and subcommand
> `--help`) are called out inline; the 0.4.3 additions are collected in §0.4.3 additive
> surfaces and the 0.5.0 additions in §0.5.0 additive surfaces; anything not marked is
> 0.3.2/earlier behaviour.

## Current JSON surfaces (2026-11; 0.2.3 additions marked)

| Command | Shape (top-level) | Stable? |
|---|---|---|
| `advisers status --json` | `{version,node,office,home,store{type,path},model,matters,prefs,routines,links,sessions,deliveries,clients,projects,soul,modelUsage?}` (clients/projects are 0.3.0 additive) | v1 |
| `advisers tick --json` | `{now,localDay,due[]}` | v1 (existing) |
| `advisers today --json [--calendar] [--sources] [--limit n]` | `{now,localDay,counts{today,overdue,week,waiting,noDue},overdue[],today[],week[],waiting[],noDue[],next,calendar?[],sources?[],limit?,truncated?}` (0.3.2 additive `limit`/`truncated` only with `--limit`) | v1 |
| `advisers remind --json` | `{now,reminders[]}` | v1 |
| `advisers commit ls --json` | `Commitment[]` | v1 |
| `advisers who --json` | `{mine[],waiting[]}` | v1 |
| `advisers deliveries --json` | `Delivery[]` (+0.3.0 lineage keys `clientId/projectId/templateName/templateVersion/quoteNo/dataSha256` when present) | v1 |
| `advisers deliveries --receipt [--client <id> [--project <id>]]` | receipt pack summary (below) — always JSON, even without `--json`; 0.3.2 adds `scope`/`subject`/`deliveriesTotal`/`deliveriesTruncated` | v1 (additive) |
| `advisers deliveries --pack` | evidence-pack JSON `{out,files,receipt,verification}` | existing |
| `advisers evidence show <id> --json` | `{commitment\|fact\|preference,sources[],missing[],unverifiable[],summary{byKind{observed,manual},missing,unverifiable,operatorEntered}}` | v1 (+0.2.3 additive fields) |
| `advisers evidence verify <dir>` | `{ok,errors[],warnings[],dir,fileCount,checksumCount,files[],checksums{},manifest}` | v1 |
| `advisers capture --json` / `capture --from-mail\|--from-transcript\|--from-imap --json` | `{ok,command,count,candidates[]}` (+ `seen,skipped,failed` for imports, `alreadyImported` on transcript dedupe) | v1 |
| `advisers memory candidates --json [--all]` | `Candidate[]` | v1 |
| `advisers verify <file> --json [--content]` | office `VerifyResult`: `{ok,checks[],entries,bytes,layers,...}`; with `--content`: `{structure,content}` | existing/office |
| `advisers privacy --json` | data/egress facts | v1 |
| `advisers export [--all]` | ledger JSON / `{version,schemaVersion?,exportedAt,ledger,data,auditAnchor}` with `data` = every `DATA_TABLES` table (clients/projects/client_notes included in 0.3.0) | existing (additive) |
| `advisers client/project ... --json` | customer/project rows + derived timeline/counts (0.3.0, see below and [CLIENTS.md](CLIENTS.md)) | v1 (0.3.0 additive) |
| `advisers office-edit ...` | `{ok,out,changes}` | existing |
| `advisers matter add\|ls\|show\|rename\|archive\|use --json` | matter row / `{ok,command,matter,...}` (below; 0.3.0 adds real `clientId/projectId` + `--client/--project/--unclassified` filters) | v1 (0.2.3) |
| `advisers agenda --json [--days 1..31] [--from] [--matter] [--no-calendar] [--include-done]` | agenda window (below) | v1 (0.2.3) |
| `advisers morning --json` (alias `digest morning`) | deterministic brief payload (below) | v1 (0.2.3) |
| `advisers template quote\|proposal <data.json> <out> --json` | generation result + totals + verification (below) | v1 (0.2.3) |
| `advisers verify <file> --content --template quote\|proposal --data <json>` | `{structure,content{checks[],template{...}}}` (below) | v1 (0.2.3) |
| `advisers search <q> --json [--scope turns\|kb\|pages\|facts\|all]` | unified search payload (below) | v1 (0.4.0 additive) |
| `advisers kb add\|ls\|show\|rm\|purge\|reindex --json` | KB document payloads (below, [KB.md](KB.md)) | v1 (0.4.0 additive) |
| `advisers kb page ls\|show\|rebuild\|diff --json` | compiled-page payloads (below) | v1 (0.4.0 additive) |
| `advisers fact show\|history\|as-of --json` | fact time-travel payloads (below) | v1 (0.4.0 additive) |
| `advisers mail account add\|ls\|show\|rm --json` | account payloads (below) | v1 (0.4.0 additive) |
| `advisers mail sync\|ls\|show\|extract\|import\|purge --json` | mail payloads (below) | v1 (0.4.0 additive) |
| `advisers receivable add\|ls\|show\|edit\|void --json` / `payment add\|ls\|void --json` | money sidecar payloads (below, [CLIENTS.md](CLIENTS.md)) | v1 (0.4.0 additive) |
| `advisers consent status\|grant\|revoke --json` | consent file status/entry (below) | v1 (0.4.0 additive) |
| `advisers privacy --matrix --json` | policy surface matrix (below) | v1 (0.4.0 additive) |
| `advisers client export --pack --json` | client status pack v2 summary (below, [CLIENTS.md](CLIENTS.md)) | v1 (0.4.0 additive) |
| `advisers export --bundle <dir> [--force] --json` | bundle v1 summary: `{ok,command:"export",mode:"bundle",out,format,version,scope,generatedAt,schemaVersion,counts,tables,dataDigest,manifestDigest,fileCount,checksumCount,bytes,verificationBasis,verification,warnings}` (§0.5.0; [PORTABILITY.md](PORTABILITY.md)) | v1 (0.5.0 additive) |
| `advisers import --bundle <dir> [--verify] [--dry-run] [--replace] --json` | bundle import/dry-run summary: `{ok,command:"import",mode:"bundle",dryRun,verify,bundleDir,bootstrap,replaced,backup,dataDigest,counts,tables,restored,pagesRebuilt,ftsRebuilt,syncStateCleared,verificationBasis,verification,warnings}` (§0.5.0) | v1 (0.5.0 additive) |
| `advisers context-pack create ... --json` | candidate mode (`mode:"candidates"`, nothing written) or pack summary with `manifestDigest`/`disclosure` (§0.5.0; [CONTEXT-PACK.md](CONTEXT-PACK.md)) | v1 (0.5.0 additive) |
| `advisers context-pack verify <dir> [--expect-manifest-sha256 <hex>] --json` | offline verify report (`ok`, `errors`, `manifestDigest`, `verificationBasis`, ...); exit 0/1 | v1 (0.5.0 additive) |
| `advisers sync push --json` / `sync pull [--dry-run] --json` / `sync status [--check] --json` | snapshot plan/result and precheck payloads (§0.5.0, [SYNC.md](SYNC.md)); the real-pull success document (`{ok,command:"sync pull",...}`) was added in 0.5.2 | v1 (0.5.0 additive; 0.5.2 pull success) |
| `advisers setup [--dry-run] --json` / `advisers demo --json` | setup plan/apply and isolated demo payloads (§0.5.0) | v1 (0.5.0 additive) |
| `advisers help <topic>` / `help --list` | plain text only (no `--json`); 10 topics with Chinese aliases (§0.5.0) | 0.5.0 additive |

### `today --json`

The same classification as the one-screen view (a third-party commitment is also
counted under `waiting`). Group arrays hold the full ledger `Commitment` rows.

- `now`: ISO-8601 UTC timestamp of the run; `localDay`: the Asia/Shanghai day.
- `counts`: `{today,overdue,week,waiting,noDue}` integers.
- `next`: the earliest due commitment as `{id,action,dueAt}` or `null`.
- `--limit N` (0.3.2, `--json` only; N=1..10000, cannot combine with
  `--sources`): each group array keeps at most N **full Commitment entities**
  (hydrated on demand), while `counts` and `next` stay the true totals. The
  output gains `limit: N` and `truncated: boolean`; without the flag the output
  is byte-identical to v1 (`today --json` remains output-bound on a 200k ledger —
  use `--limit` for the bounded read path).
- `calendar` (only with `--calendar`): `[{uid,summary,startsAt,endsAt,allDay,recurring,location,rrule}]`
  for the occurrences that start today (RRULE expanded locally; `startsAt` is
  `YYYY-MM-DD` for all-day and `YYYY-MM-DDTHH:MM:SS+08:00` for timed).
- `sources` (only with `--sources`): `[{commitmentId,action,type,ref,quote}]` with the
  normalised v2 source type (`email` rows read back as `mail`; no DB rewrite).

### `matter --json` (0.2.3)

`matter` creates/inspects the client/project dimension; it does not move ledger rows.
All shapes are additive and keep `--json` stdout machine-only (errors go to stderr):

- `matter add <title> [--secrecy 0-3] [--domain d] [--summary s] --json` →
  `{ok:true, command:"matter add", matter}` where `matter` is the ledger `Matter`
  (`id,title,status,domain,secrecy,summary?,createdAt,updatedAt,...`).
- `matter ls [--all] [--client <id>] [--project <id>] [--unclassified] --json` → `MatterRow[]`:
  `{id,title,status,domain,secrecy,clientId|null,projectId|null,openCommitments,nextDueAt}`.
  Default is active matters only; `--all` adds paused/archived. 0.3.0 (schema v21) fills the
  real ownership ids (they were hard-coded `null` before) and the filters are scoped by
  that ownership; an unknown `--client`/`--project` fails with `E_CLIENT_NOT_FOUND` /
  `E_PROJECT_NOT_FOUND` instead of returning an empty list. Unclassified (pre-v21 or
  not-yet-linked) matters stay in the default list and `--unclassified` shows only them.
- `matter show <id> --json` →
  `{ok:true, command:"matter show", matter, client:{id,name,status}|null, project:{id,name,status,clientId}|null, counts{commitments,open,done}, open[{id,action,dueAt|null,debtor,creditor}], nextDueAt}`
  (`client`/`project` are 0.3.0 additive resolved names; the raw ids stay on `matter`).
- `matter rename <id> <title> --json` → `{ok:true, command:"matter rename", matter}`.
- `matter archive <id> [--dry-run] --json` → `{ok:true, command:"matter archive", matter}`;
  with `--dry-run` the payload also has `dryRun:true` and nothing is written.
- `matter use <id> --json` → `{ok:true, command:"matter use", matterId}` (sets the default
  matter for later `--matter`-less writes).
- Errors are `{error:{code,message,hint?}}` on stderr with exit 1:
  `E_USAGE`, `E_MATTER_NOT_FOUND`, `E_MATTER_ARCHIVED`. The same errors now gate
  `--matter` on write commands instead of silently writing a dangling `matter_id`.

### `agenda --json` (0.2.3)

`{ok:true, command:"agenda", now, window{from,to,days,timezone}, overdue[], days[],
waiting[], unscheduled[], conflicts[], counts{overdue,today,days,waiting,unscheduled,conflicts,perDayLoad{}}, degraded[]}`

- `window`: Asia/Shanghai days; `from` is today unless `--from YYYY-MM-DD` is given,
  `to` is the last day of the window (`--days 1..31`, default 7).
- Item shape (commitments and calendar events):
  `{id,kind:"commitment"|"calendar"|"done",title,allDay,at,localDate,localTime,matterId,
  ref{kind,id},meta{...}}`; calendar items add `endAt` when the event ends and
  `meta.rrule`/`meta.location` when present. `title` is clipped to 120 characters.
- `overdue[]` (≤50), `days[].items` (≤20/day), `waiting[]`/`unscheduled[]` (≤20 each) are
  deterministically sorted; `load` is the item count before the cap and `counts` carries
  the full totals.
- `conflicts[].items` is a sorted pair of ids (overlapping timed calendar events, or a
  timed commitment inside a calendar event), not a free-text warning.
- `degraded[]` lists data sources that could not be read (partial ledger/calendar) instead
  of silently showing an empty window.
- Errors: `{error:{code:"E_USAGE"|"E_MATTER_NOT_FOUND"|"E_MATTER_ARCHIVED",message,hint?}}`
  on stderr, exit 1.

### `morning --json` (0.2.3)

`digest morning` is the same command. Deterministic local brief (no model, no network):

`{ok:true, command:"morning", generatedAt, localDay, window, mustDo[], overdue[], meetings[],
waiting[], upcoming[], unscheduled[], conflicts[], counts{mustDo,overdue,meetings,waiting,
upcoming,unscheduled,conflicts}, dataSha256, degraded[], out?}`

- `dataSha256` is the SHA-256 of the stable-stringified source data, so two runs with the
  same ledger/calendar day produce the same brief (the markdown quotes its first 16 chars).
- `--out <file>` also writes the markdown (mode 600) and adds `out` to the payload.
- Item shapes are the agenda shapes; `upcoming[]` is days 2..N flattened.
- Without `--json` the command prints the markdown brief only.

### Manual / operator evidence (0.2.3)

`commit add --quote <text>` and `commit done --evidence <text>` store a typed manual
source instead of a fake conversation pointer:
`{kind:"manual",type:"manual",source:"operator",quote,quoteSha256,capturedAt,capturedBy,
command,cliVersion}`. Readers classify it as **unverifiable (operator_entered), not
missing**:

- `evidence show <id> --json` adds `unverifiable[]` and
  `summary{byKind{observed,manual},missing,unverifiable,operatorEntered}`; resolved
  conversation sources stay in `sources[]`, and `missing[]` only holds refs that were
  expected to resolve but did not.
- Evidence packs / receipt packs count operator-entered entries separately
  (`operatorEntered` vs `missingCount`) and label them as unverifiable. No schema
  migration: evidence is a JSON column and pre-0.2.3 rows are read through the same
  classification.

### `deliveries --receipt`

Two separate bundle commands exist; do not mix them:
`deliveries --pack` is the v1 evidence pack, `deliveries --receipt` is the
delivery receipt pack. 0.3.2 generates **manifest v2** (subject/scope/lineage);
the verifier accepts v1 and v2 packs, so receipts written by 0.3.0/0.3.1 still
verify.

```json
{
  "ok": true,
  "format": "advisers-delivery-receipt-pack",
  "version": 2,
  "scope": "subject",
  "subject": { "kind": "client", "id": "cl_wang", "name": "王工" },
  "out": "/home/me/.advisers/receipts/receipt-2026-11-17T...",
  "replaced": null,
  "deliveryCount": 1,
  "acceptanceCount": 1,
  "deliveriesTotal": 1,
  "deliveriesTruncated": false,
  "fileCount": 5,
  "verifyStatus": "passed",
  "anchored": false,
  "recipient": { "name": "王工", "email": "wang@example.com", "note": null },
  "manifestDigest": "<sha256>",
  "receiptSha256": "<sha256>",
  "evidence": { "entryCount": 1, "counts": {...}, "sourceCount": 0, "missingCount": 1 },
  "files": [{ "path": "deliveries/<id>/quote.docx", "size": 10013, "sha256": "<sha256>" }],
  "skippedFiles": [],
  "verification": { "ok": true, "errors": [], "warnings": ["..."], "checksumCount": 5 }
}
```

- `--client <id> [--project <id>]` (0.3.2) scopes the pack to one subject: only
  that client's/project's deliveries (current matter ownership **or** the
  generation-time lineage snapshot) and the evidence under those matters are
  copied. Global facts/preferences are excluded unless `--include-global`;
  `--ids` cannot be combined with a subject. `scope` becomes `"subject"` and
  the pack states it contains only that subject's data.
- Without a subject the historical local-all pack is kept, but it is labelled
  `scope: "local-all"` and README.txt/receipt.docx state that it contains every
  local customer's data and must not be forwarded to a third party.
- `deliveriesTotal`/`deliveriesTruncated` report the scoped delivery count
  before the readable-file and `--limit` filters, so a bounded pack is never
  mistaken for the whole set.
- Secrecy: every delivery row is gated by `max(client.secrecyDefault,
  matter.secrecy)` at clearance 0; protected rows are counted
  (`deliveriesProtectedExcluded`) and never copied. A subject client whose
  default secrecy is above 0 fails closed with `E_SECRECY_BLOCKED` instead of
  producing an empty pack. The evidence section uses the same rule
  (`evidenceClientDefaultExcluded`).
- `files` lists every file covered by `SHA256SUMS` (manifest/README/receipt + delivery copies).
- `verification` is a fresh offline `verifyReceiptPackDir(out)` run; `ok:false` sets exit 1.
- `skippedFiles` names delivery files that no longer exist (they are not in the pack).
- Exit 1 when there is no readable delivery file or the evidence pack exceeds the
  2000-entry default (`--ids` narrows, `--all` lifts the cap).
- `--recipient` accepts `"Name <mail>"`, a bare address or a bare name; it is an
  operator-entered record, not a signed/legal receipt.
- 0.7.0: delivery acceptance rows (the v23 `acceptedAt`/`acceptedBy`/
  `acceptMethod`/`acceptEvidenceRef` columns) are written into additive
  `manifest.deliveries[].acceptance` only when complete, and
  `acceptanceCount` reports how many deliveries carry one. README.txt and
  receipt.docx show the acceptance with an "operator-recorded / unverified"
  disclosure; the verifier validates its shape and warns. It is not an
  e-signature, trusted timestamp or proof of receipt, and older verifiers ignore
  the additive field (checksums still verify).
- Compatibility: a pre-0.3.2 verifier rejects a v2 pack, but
  `sha256sum -c SHA256SUMS` always works; use 0.3.2+ for full receipt
  verification.

### `evidence verify <dir>`

Offline verifier result, identical to the library's `verifyReceiptPackDir`:
`{ok,errors[],warnings[],dir,fileCount,checksumCount,files[],checksums{},manifest}`
plus additive 0.6.0/0.7.0 fields such as `anchorsRecorded`,
`acceptancesRecorded` and `anchorsVerified`.
Exit `0` when `ok === true`, `1` otherwise. It reads only `<dir>` (no
`~/.advisers`, no network) and is exempt from the TOS gate, so it works on a
clean machine.

### `capture --json`

```json
{
  "ok": true,
  "command": "capture",
  "source": "wechat",
  "count": 1,
  "candidates": [
    {
      "id": "cand_...",
      "kind": "commitment",
      "payload": { "matterId": "matter_...", "debtor": "user", "creditor": "王工", "action": "发报价", "dueAt": "...", "capability": "none" },
      "evidence": [{ "quote": "...", "turnId": "turn_...", "sessionId": "...", "source": { "sourceVersion": 2, "type": "conversation", "ref": "...", "quote": "...", "capturedAt": "..." } }],
      "status": "pending",
      "createdAt": "..."
    }
  ]
}
```

- Import variants use `command: "capture --from-mail"` / `"capture --from-transcript"` /
  `"capture --from-imap"` and add `seen`, `skipped`, `failed`; a deduped transcript
  returns `{ok:true, alreadyImported:true, count:0, candidates:[]}`.
- `evidence[].source` is source schema **v2** (`sourceVersion: 2`), see
  [`SOURCE-SCHEMA.md`](SOURCE-SCHEMA.md).
- Errors (missing `ADVISERS_API_KEY`, rejected source, bad input) are written to
  stderr and exit 1; stdout stays empty so `... --json | jq` fails loudly instead of
  silently parsing human text.

### `memory candidates --json`

`Candidate[]` where Candidate =
`{id,kind,payload,evidence,status,createdAt,reviewedAt?,rejectReason?}`.
`--all` includes accepted/rejected rows (default: pending only).

### `verify --json`

The office `VerifyResult` object: `ok` is true only when no blocker check failed,
and `checks[]` is a stable machine-readable list of `{id,ok,severity,detail,skipped?}`.
With `--content` the output is `{structure,content}` (`structure` is the same
VerifyResult, `content` adds deterministic content checks); exit 1 when either view
reports failure.

### `template quote|proposal --json` (0.2.3)

Deterministic Office builders (no model, no network, no new dependency). Money is parsed
from **decimal strings** into integer cents (BigInt while multiplying), never floating
point:

```json
{
  "ok": true,
  "command": "template",
  "template": "quote",
  "format": "docx",
  "out": "/path/to/quote.docx",
  "bytes": 10123,
  "templateVersion": "1",
  "dataSha256": "<sha256 of the normalized data>",
  "quoteNo": "Q-20261118-001",
  "totals": {
    "subtotal": "2,469.12", "discount": "0.00", "tax": "0.00", "total": "2,469.12",
    "currency": "CNY",
    "formatted": { "subtotal": "¥2,469.12", "discount": "¥0.00", "tax": "¥0.00", "total": "¥2,469.12" }
  },
  "verify": { "structure": { "ok": true, "checks": [] }, "content": { "ok": true, "checks": [], "findings": [] } },
  "deliveryId": "del_...   (only with --record-delivery)"
}
```

- Data (quote): `issuedAt`, `validUntil` (`YYYY-MM-DD`), `currency` (CNY/USD/EUR/HKD),
  `issuer{name,contact?}`, `client{name,company?}`, `project{name,summary,deliverables[]}`,
  `items[{desc,qty,unit,unitPrice}]`, optional `discount{kind:"percent"|"amount",value}`,
  `tax{mode:"exclusive"|"inclusive",ratePct}`, `payment`, `timeline`,
  `changeProcess`, `disclaimer`, `signature`, `quoteNo` (defaults to
  `Q-YYYYMMDD-NNN`). Proposal adds `scope{included,excluded,assumptions}` and
  `timeline[{name,start,end}]`.
- Quantity/unit price/rate are **strings**; a JSON number is rejected. Unknown fields,
  bad dates, missing names, out-of-range amounts and over-limit lists fail with exit 1 and
  `{error:{code:"E_TEMPLATE_INVALID"|"E_AMOUNT"|"E_TEMPLATE_OUTPUT",message,details?}}` on
  stderr, before any output file is written.
- `quote` writes DOCX or XLSX; `proposal` writes DOCX only. `--record-delivery`
  records the file in `deliveries` (audited) and returns `deliveryId`.
- The normalized data and totals are embedded in the document for offline re-verification.

### `verify --content --template quote|proposal --data <json>` (0.2.3)

```json
{
  "structure": { "ok": true, "checks": [] },
  "content": {
    "ok": true,
    "checks": [
      { "id": "quote.required", "ok": true },
      { "id": "quote.totals", "ok": true },
      { "id": "quote.data_hash", "ok": true },
      { "id": "quote.no_placeholders", "ok": true }
    ],
    "template": { "name": "quote", "version": "1", "dataSha256": "<sha256>", "totals": { "...": "..." } }
  }
}
```

Re-checks the totals and the data SHA-256 against the supplied data file, offline (no
ledger, no network). Proposal uses `proposal.*` check ids. Exit 1 when any check fails
(for example the document was generated from tampered data), and the failing check id plus
`detail` says what mismatched.

### `client` / `project --json` (0.3.0)

Contract v1 additive commands for the customer/project dimension (schema v21; v22
adds the money sidecar, mail and KB tables without changing these shapes); the
full product contract is [CLIENTS.md](CLIENTS.md). Rows are SQLite-only (the legacy
JSON store answers `E_STORE`), and every `--json` stdout is one pure JSON document.

- `client list [--all] [--limit n] --json` → `ClientRow[]`:
  `{id,name,nameNorm,aliases,status,tags,secrecyDefault,notes?,createdAt,updatedAt,deletedAt?,counts,nextDueAt,clearance,protectedExcluded}`.
- `client show <id> [--timeline-limit n] [--clearance 0-3] --json` →
  `{ok:true, command:"client show", client, projects[{…project,counts,nextDueAt}], matters[{id,title,status,secrecy,projectId,openCommitments,nextDueAt}], counts, open{mine[],waiting[]}, nextDueAt, timeline[], timelineTotal, timelineTruncated, nextCursor:null, clearance, protectedExcluded, degraded[]}`.
- `client timeline <id> [--since 90d|ISO] [--kind delivery,note,commitment] [--limit n] [--clearance 0-3] --json` →
  `{ok:true, command:"client timeline", clientId, client:{id,name}, items[], total, truncated, nextCursor:null, clearance, protectedExcluded, degraded[]}`.
- `client add|archive|merge --json` → `{ok:true, command, …}`; merge adds
  `mergedFrom, movedMatters, movedProjects, mergedProjects, movedNotes, movedDeliveries, carriedAliases`.
  `--dry-run` adds `dryRun:true` and a `plan` (archive adds `activeProjects/wouldBlock`).
- `client note add|list --json` → the note row / `NoteRow[]`.
- `project list [--client <id>] [--all] [--limit n] --json` → `ProjectRow[]`;
  `project show|add|archive --json` mirror the client shapes.
- `counts` is `{matters,mattersArchived,deliveries,notes,commitments,openMine,openWaiting,overdue}`.
- Timeline item: `{at,kind,title,ref:{kind,id},matterId?,projectId?,secrecy,status?,dueAt?,doneAt?,debtor?,creditor?,templateName?}`
  ordered `at` DESC, then `delivery > note > commitment`, then id ASC (frozen; a commitment is
  placed at its `createdAt`, never at its due date).
- `--clearance N` is an opt-in per-item secrecy gate (default 3 = the local user sees
  their own data). A matter whose effective secrecy `max(client.secrecyDefault, matter.secrecy)`
  exceeds `N` is withheld together with its rows, and only `protectedExcluded` (a count) is
  reported — no id/title/name/note/quote. The filter runs before counting/paging, so
  `counts`/`total` never leak hidden rows. Visible items always carry their `secrecy` label.
- Isolation: every read is scoped by the entity's own matter ids; client A's output must
  never contain client B's id/name/title/quote (covered by `test/bin-clients.test.js`).
- Errors (stderr `{error:{code,message,hint?}}`, exit 1; exit 3 when the TOS gate blocks):
  `E_CLIENT_NOT_FOUND`/`E_CLIENT_ARCHIVED`/`E_CLIENT_DUPLICATE`/`E_CLIENT_ALIAS_CONFLICT`/`E_CLIENT_HAS_ACTIVE_PROJECTS`/`E_CLIENT_MERGE_SELF`/`E_CLIENT_INVALID`/`E_CLIENT_NOTE_INVALID`/`E_CLIENT_NOTE_NOT_FOUND`,
  `E_PROJECT_NOT_FOUND`/`E_PROJECT_INVALID`/`E_PROJECT_DUPLICATE`/`E_PROJECT_CLIENT_MISMATCH`/`E_MATTER_CLIENT_MISMATCH`,
  `E_STORE` (JSON store), `E_USAGE`, `E_TOS_REQUIRED` (exit 3), `E_SCHEMA_NEWER` (newer import).
- `client export <id> [--format md|docx] [--out <file>] [--redact-names] --json` (0.3.2) →
  `{ok:true, command:"client export", format, scope:"client", subject{kind,id,name}, out, bytes, sha256, generatedAt, clearance:0, protectedExcluded, counts, nextDueAt, timelineCount, timelineTotal, timelineTruncated, disclaimer:true}`.
  Writes a deterministic, external-facing status sheet (markdown or DOCX, mode 0600):
  client profile/counts, active projects, open buckets, recent delivery/commitment
  timeline, fixed disclaimer. It never contains evidence quotes or note bodies;
  protected matters are counted only; `--redact-names` replaces the client/project
  display names (it is not an anonymizer for titles/notes). An audit row
  `client.export` records the client id/format/size only.
- `export --all` carries every `DATA_TABLES` table (including the three customer tables) plus an
  additive `schemaVersion`; `import --replace` restores the ledger **and** the customer tables in one
  transaction, refuses a newer `schemaVersion` before writing, and aborts atomically on a dangling
  reference. See [CLIENTS.md §5](CLIENTS.md#5-export--import-parity).

## 0.4.0 additive read models

Every shape in this section is new in 0.4.0 and additive to contract v1: old keys
keep their meaning and old consumers can ignore the new objects. Commands marked
**not wired in 0.4.0** are accepted by the library/design but are not reachable from
the 0.4.0 CLI yet; do not script against them before they appear in
`advisers --help`.

### `search --json` (0.4.0)

`advisers search <q> [--scope turns|kb|pages|facts|all] [--client/--matter/--kind]
[--limit 1..200] [--clearance 0-3] [--json]`

- **Without `--scope`** the command keeps 0.3.2 behaviour byte for byte: plain turn
  search with the same human lines; `--json` does not change that legacy path.
- `--json` and the scoped path are additive and require `--scope`.
  `search --scope turns --json` returns the unified envelope for turns only.
- `kb search <q>` is the KB alias (`--scope kb|pages|all`).
- Scope behaviour in 0.4.0: `kb` searches document titles + chunks; `pages` searches
  compiled pages; `all` merges KB + pages + turns. The value `facts` is accepted by
  the parser but **currently resolves to the KB scope** — fact/preference search is
  still `memory search` / the legacy `search` path; a real fact scope is a 0.4.x
  item, so `counts.facts`/`counts.preferences` stay 0 in the scoped payload.
- `--client`/`--matter`/`--kind` filter KB/pages hits; turns are not filtered.
- Query length is capped at 200 code points (`E_QUERY_TOO_LONG`). A 3+ character
  query uses FTS `MATCH`; a 2-character CJK query or an untokenizable token uses a
  `LIKE` scan and adds `degraded` values. FTS syntax is never passed through.

```json
{
  "ok": true, "command": "search", "query": "报价", "scope": "kb",
  "limit": 20, "clearance": 3, "degraded": ["short_query_like"],
  "counts": {"turns": 0, "kbDocs": 1, "kbChunks": 3, "kbPages": 0, "facts": 0, "preferences": 0},
  "hits": [
    {"kind": "kb_doc", "ref": {"kind": "kb_doc", "id": "kb_..."}, "docId": "kb_...",
     "title": "报价单", "snippet": "", "highlights": [], "matchPath": "title", "at": "..."},
    {"kind": "kb_chunk", "ref": {"kind": "kb_chunk", "id": "chk_..."}, "docId": "kb_...",
     "title": "报价单", "snippet": "...报价...", "highlights": [{"start": 0, "end": 2}],
     "matchPath": "like"}
  ],
  "total": 4, "truncated": false, "protectedExcluded": 0
}
```

Hit kinds: `turn`, `kb_doc`, `kb_chunk`, `kb_page`, `fact`, `preference`. `ref` is a
stable reference (`{kind,id}`); KB ids are never reused. `highlights` are character
offsets into `snippet` (never HTML/Markdown), and `protectedExcluded` counts rows
hidden by clearance (only the count is emitted).

### `kb add|ls|show|rm|purge|reindex --json` (0.4.0)

Full semantics, formats and limits: [KB.md](KB.md).

- `kb add <file>...` always returns the **batch envelope** (one file is a batch of one):

```json
{
  "ok": true, "command": "kb add",
  "counts": {"added": 1, "skipped": 0, "failed": 0, "chunks": 16, "textBytes": 12000},
  "added": [{"id": "kb_...", "title": "报价单", "kind": "contract", "sizeBytes": 10123,
             "textBytes": 12000, "chunks": 16, "truncated": false, "needsOcr": false,
             "encoding": "utf-8"}],
  "skipped": [], "failed": [],
  "truncated": 0, "needsOcr": 0
}
```

  `truncated`/`needsOcr` are **counts** of the added files that hit a limit or need OCR,
  not booleans. `skipped` is `[{file,code:"E_KB_DUPLICATE",existingId}]` where `file`
  is a basename; `failed` is `[{file,code,message}]` (also basename-only). A batch with
  failures exits 1; per-file duplicates are skip-level. `--from <list.txt>` appends
  one path per line (`#` comments allowed).
- `kb ls`: `{ok, command:"kb ls", documents:[document], total, truncated, limit, clearance, protectedExcluded}`.
  Filters: `--client`, `--matter`, `--kind`; `--all` includes tombstones (they carry
  `status:"deleted"`/`deletedAt`).
- `kb show`: `{ok, command:"kb show", document, chunks[], chunksTotal, clearance}`;
  `chunks` is empty unless `--chunks N` (0..20) is given; each chunk preview is ≤400 chars.
  `document.sourceName` is a basename; `sourceSha256` identifies the source bytes.
- `kb rm`: `{ok, command:"kb rm", removed:true, document, counts:{chunks}}`.
- `kb purge` (dry-run default): `{ok, command:"kb purge", dryRun:true, purged:false, document, counts:{chunks,factLinks}, hint}`;
  with `--yes`: `{ok, command:"kb purge", dryRun:false, purged:true, document, counts:{chunks,factLinks}}`.
- `kb reindex`: `{ok, command:"kb reindex", ...}` reports both KB FTS indexes and
  rebuilds only when inconsistent (`--rebuild` forces). It never re-reads source files.

### `kb page ls|show|rebuild|diff --json` (0.4.0)

Pages are deterministic, rebuildable projections of the local ledger; the four kinds
are `client`, `project`, `timeline`, `facts`. Full semantics: [KB.md](KB.md) §5.4.

- `kb page ls` → `{ok, command:"kb page ls", pages:[{id,kind,subjectId,title,generatedAt,status,inputsSha256,stale?}], total, truncated, limit, clearance, protectedExcluded, staleCount?}`.
  `--check` recomputes every page and reports `stale`/`staleCount` without writing;
  `--kind`, `--limit` and `--clearance` filter the list.
- `kb page show <id>` → `{ok, command:"kb page show", page:{id,kind,subjectId,title,markdown,data,sourceRefs,inputsSha256,generatedAt,status}, live:{inputsSha256,markdown,data,sourceRefs}, stale, stored:{exists,inputsSha256,generatedAt,status}, clearance, diff?}`.
  Live content is recomputed by default (pure read); `--stored` shows the stored copy;
  `--diff` adds a bounded unified diff when the page is stale.
- `kb page rebuild` → `{ok, command:"kb page rebuild", dryRun, counts:{built,written,unchanged,skipped}, pages:[{id,kind}], degraded[], clearance}`.
  Only changed hashes are written; `--only-stale` narrows the rebuild to stale pages;
  one `kb.page.rebuild` audit row. `--dry-run` reports the plan without writing.
- `kb page diff <id>` → `{ok, command:"kb page diff", pageId, stale, diff}`.

### `fact add|show|history|as-of --json` (0.4.0; add = 0.4.x follow-up)

Read-only fact views over the existing facts table (no migration). A fact row is
`{id,subject,predicate,object,matterId?,clientId?,authority,confidence,status,recordedAt,`
`validFrom?,validTo?,expiredAt?,supersedes?,supersededBy?,shadowedBy?,lastSeenAt?,`
`deletedAt?,deletedReason?,evidence[],fallback:{validFromFromRecordedAt}}`.

- `fact add <subject> <predicate> <object> --quote "evidence"` (0.4.2) →
  `{ok, command:"fact add", fact, deduped, audit}`. This is the manual write side of
  the facts table: `authority="user"`, `status="confirmed"`, `confidence=1`,
  `evidence:[{quote, source?}]`; repeat entry of the same active identity returns
  the existing row with `deduped:true` and writes nothing. `--matter`, `--valid-from`,
  `--supersedes <fact-id>`, `--doc <kb-doc-id>` and `--relation source|mentions` are
  optional; a supersede marks the old row `superseded` in the same transaction, and
  the audit row contains ids only (never the quote/subject/object).
- `fact show <id>` → `{ok, command:"fact show", fact, kbSources[], warnings[], includeDeleted}`.
  `kbSources` is additive and lists explicit KB links (`kb_fact_links`); manual
  `kb link` / `kb unlink` are wired in 0.4.1 (the 0.4.0 tarball exposed the library
  only, so the array is normally empty there).
- `fact history <id>` → `{ok, command:"fact history", rootId, items[], warnings[], counts:{items}, includeDeleted}`;
  walks `supersedes` back and `supersededBy` forward, tolerating broken links/cycles;
  tombstones are included by default (the chain is the audit history).
- `fact as-of <YYYY-MM-DD|ISO>` → `{ok, command:"fact as-of", at, asOfLocalDay, items[], counts:{groups,candidates,overlappingGroups}, warnings[], degraded[], includeDeleted, truncated}`.
  Date-only values mean the start of that Asia/Shanghai day; superseded facts stay
  visible for the past; deleted facts require `--include-deleted`.

### `mail account ... --json` (0.4.0)

Credentials never appear in JSON, argv, the database, logs or audit rows; the
password is read from a TTY prompt or `--pass-stdin` (`--pass` is refused).

- `mail account add` → `{ok, command:"mail account add", account:{...,hasCredential}}`.
- `mail account ls` → `{ok, command:"mail account ls", accounts:[{...,hasCredential}], total}`.
- `mail account show <ref>` → `{ok, command:"mail account show", account:{...,hasCredential}}`.
- `mail account rm <ref>` → `{ok, command:"mail account rm", accountId, removed:true, credentialRemoved, messagesDeleted}`.
- `mail account test <ref>` (0.4.2) → `{ok, command:"mail account test", accountId, host, port, tls, mailbox, latencyMs, uidValidity, messages, capabilities:{count,list,flags:{starttls,uidplus,idle,move},auth}}`.
  Read-only probe: TLS/STARTTLS + LOGIN + CAPABILITY + EXAMINE, then LOGOUT; it never
  fetches bodies, writes no mail rows and uses the existing 30s bound. The built-in
  local `.eml` account has no server and fails with `E_MAIL_CONFIG` without network.

`mail link` and `mail dismiss` are wired in **0.4.1**; they were **not wired in the 0.4.0 tarball**.

### `mail sync|ls|show|extract|import|purge --json` (0.4.0)

- `mail sync [account]` → `{ok, command:"mail sync", accountId, mailbox, uidValidity?, fetched, inserted, skipped, failed, duplicates, needsResync, dryRun, full, durationMs}`; multiple accounts return `{ok, command:"mail sync", results:[...]}`.
  `--watch [--interval 300s] [--max-runs n]` (0.4.2) keeps the foreground
  command alive: each round opens the ledger, syncs and closes it again (so an idle
  watch does not hold the writer lock), a failed round backs off from 5s up to 5min,
  Ctrl+C stops after the in-flight round. `--json` prints the final
  `{runs, success, errors, consecutiveErrors, stopped, last, history, intervalMs,
  maxRuns, startedAt, finishedAt, durationMs}` summary. This is still an explicitly
  started foreground process, not an installed daemon.
  The only IMAP network path: read-only `EXAMINE`/`UID FETCH`, TLS only (implicit 993
  or opt-in STARTTLS; never a cleartext fallback). Messages + cursor + run row commit
  in one transaction after the network fetch. A UIDVALIDITY change is
  `E_IMAP_UIDVALIDITY` and requires `--full`; nothing is deleted.
- `mail ls` → `{ok, command:"mail ls", messages:[message], total, limit, offset, truncated}` where
  `message = {id,accountId,mailbox,uid,uidvalidity?,messageId?,dedupeKey,from,subject,sentAt?,receivedAt,sizeBytes?,retained,purgedAt?,bodySha256?,attachments[],clientId?,projectId?,status,candidateIds[],createdAt,updatedAt}`.
  `attachments` is metadata only (`{name,size,mime}`); attachment bytes are never stored.
- `mail show <id>` → `{ok, command:"mail show", message}`; `--body` adds `bodyText`
  (only while the body is retained, otherwise `E_MAIL_NOT_RETAINED`).
- `mail extract [ids|--all-new] [--local|--model]` → `{ok, command:"mail extract", mode:"local"|"model", dryRun, scanned, candidates:[Candidate], skipped, failed, failures?, safetyWarnings?}`.
  `--local` is the default (zero network, no key). `--model` requires explicit
  `--yes` + `ADVISERS_API_KEY` + consent + `secrecy == 0`; candidates are always
  `pending` and are never auto-accepted. `Candidate` reuses the
  `memory candidates --json` shape with mail evidence (`{quote, source}`; no turn).
- `mail import <file|dir>` (`.eml`/`.mbox`) → `{ok, command:"mail import", accountId, dryRun, files, scanned, inserted, skipped, failed}`.
  Offline fallback for providers without password IMAP (Gmail Workspace/M365).
- `mail purge [--older-than 30d]` → `{ok, command:"mail purge", dryRun, messagesPurged|wouldPurge, bytesFreed|bytesWouldFree, skippedPending}`.
  Default retention is 30 days per account; metadata/`bodySha256` stay and messages
  with pending candidates are skipped.

### `sync pull --dry-run` (0.4.2)

`advisers sync pull --dir <dir> --dry-run [--file name] [--force] [--json]` runs the
same snapshot selection/decryption/SHA-256/local-state checks as a real pull and
returns `{...pullBase, changed:false, dryRun:true, wouldChange, wouldStatus,
wouldBackup}`; it writes no database, backup, staging temp or audit row. The
passphrase is still required (the snapshot must be decrypted to decide), and the
snapshot's `quick_check` is intentionally deferred to the real pull. Human output
starts with `dry-run:`. This is the safe preview for the manual file-based E2EE
sync; it is not a discovery mechanism for snapshots.

### `receivable|payment --json` (0.4.0)

The money sidecar records operator-entered local bookkeeping; it never moves money
and never prints amounts into reminders, receipts, MCP/DSH or Pet Brief. Amounts are
accepted as decimal strings ("8000.00"), stored as integer minor units (BigInt),
capped at 1e12 minor units, and limited to CNY/USD/EUR/HKD (no FX, no cross-currency
totals). Full semantics: [CLIENTS.md](CLIENTS.md) §11.

- `receivable add` → `{receivable, commitment, createdMatter}` (write commands return
  the library payload directly, without an `ok`/`command` envelope). `commitment` is
  the follow-up "回款跟进" commitment that drives reminders; `createdMatter` says a
  "回款" matter was created for the client.
- `receivable edit` → `{receivable, commitment}`; `receivable void` →
  `{receivable, alreadyVoid, reopenedCommitment, droppedCommitment, reason?}`.
- `receivable show` → `{ok, command:"receivable show", receivable, payments:[payment], clearance, protectedExcluded}`.
- `receivable ls` → `{ok, command:"receivable ls", receivables:[row], totals:[currencyTotal], total, truncated, limit, clearance, protectedExcluded}`.
  Row: `{id,commitmentId,label,kind,memo?,clientId,clientName,projectId?,matterId?,deliveryId?,amountMinor,amount,currency,paidMinor,paid,outstandingMinor,outstanding,overpaidMinor?,overpaid?,state,dueAt,overdueDays,payments:{count,lastPaidAt?},reminderOffsets?,createdAt,updatedAt?,writtenOffAt?,deletedAt?,closedByPaymentId?}`.
  `state` is derived (`open|partial|overdue|settled|written_off|void`) and never stored.
- `payment add` → `{payment, receivable, commitment, completedCommitment}`; a full
  payment completes the follow-up commitment in the same transaction unless
  `--no-complete`. `payment void` → `{payment, receivable, alreadyVoid, reopenedCommitment, reason?}`
  and reopens that commitment only when the payment is the one that closed it.
- `payment ls` → `{ok, command:"payment ls", payments:[row], total, truncated, limit}`;
  row: `{id,clientId,commitmentId?,amountMinor,amount,currency,paidAt,method,memo?,deletedAt?,createdAt,updatedAt?}`.
- `receivable ls --aging` returns the summary payload
  `{ok, command:"receivable summary", total, unsettled, settled, overdue, writtenOff, void, totals[], unmatchedPayments[], nextDueAt, clearance, protectedExcluded}`.
- `client show --json` adds `receivables:{count,overdueCount,totals[],nextDueAt,protectedExcluded}`
  (additive; amounts are per-currency and never sum across currencies).

### `consent status|grant|revoke --json` (0.4.0)

Consent is a separate, revocable record for model egress (`$ADVISERS_HOME/consent.json`,
0600); accepting the TOS is **not** model-egress consent.

- `consent status` → `{ok, command:"consent status", path, configured, entries:[entry]}` where
  `entry = {surface,dataClass,provider,baseUrl?,grantedAt,channel,revokedAt,active}`.
- `consent grant <surface> [--data-class mail|kb] [--provider] [--base-url]` →
  `{ok, command:"consent grant", version, entry, record, auditWritten}`.
  TTY requires an explicit confirmation; non-interactive requires `--yes`;
  grant/revoke/use are audited (no message bodies or quotes).
- `consent revoke <surface>` → `{ok, command:"consent revoke", revoked, entries, record, auditWritten}`
  (`revoked` is the count of revoked entries; rows are kept with `revokedAt`).

Provider/base-url changes invalidate a prior grant; `mail extract --model` refuses
without a matching active grant (`E_POLICY_CONSENT_REQUIRED`).

### `privacy --matrix --json` (0.4.0)

```json
{
  "ok": true, "command": "privacy --matrix",
  "policyVersion": 1, "rulesetVersion": "2026.11.4", "generatedAt": "...",
  "rows": [{"surface": "mail.extract", "description": "...", "actions": ["read", "model-egress"],
    "dataClass": "mail", "sink": "model", "default": "off",
    "gate": "enforced-policy", "tosRef": "docs/TOS.md#9.3", "doc": "docs/ARCHITECTURE.md"}]
}
```

`privacy` keeps its existing `--json` facts; `--matrix` is additive. The matrix is
generated from the policy surface registry, and each row's `gate` is honest:
`enforced-policy`, `legacy-gate`, `self-attested` or `not-wired`. Do not read it as a
claim that every surface is fully policy-enforced (see [ARCHITECTURE.md](ARCHITECTURE.md) §9).

### `client export --pack --json` and the client status pack v2 (0.4.0)

`advisers client export <id> --pack [--out <dir>] [--force] [--json]` writes a directory pack
(`manifest.json`, `status.md`, `status.json`, `README.txt`, `SHA256SUMS`; 0700 dir /
0600 files, all files covered by coreutils-format sums). Without `dir` it defaults
under `$ADVISERS_HOME/exports/client-<id>-<timestamp>/`; a non-empty target is
refused unless `--force` is used (the old tree is moved aside, never deleted
silently). The pack contains **no receivable/payment amounts** in 0.4.0
(`--include-receivables` is reserved for 0.4.1 after legal sign-off and fails closed).

```json
{
  "ok": true, "command": "client export --pack",
  "format": "advisers-client-status-pack", "version": 1, "scope": "client",
  "subject": {"kind": "client", "id": "cl_...", "name": "王工"},
  "out": "/path/to/pack", "replaced": null, "generatedAt": "...",
  "counts": {"...": 0}, "bytes": 12000, "fileCount": 4, "checksumCount": 5,
  "manifestDigest": "<sha256>", "verificationBasis": "local-checksums-only",
  "verification": {"ok": true, "errors": [], "warnings": [], "fileCount": 4, "checksumCount": 5},
  "clearance": 0, "protectedExcluded": 0, "disclaimer": true
}
```

`advisers evidence verify <dir>` dispatches on `manifest.format`: a client status pack
uses the independent client-pack verifier (same envelope, plus `format`, `version`,
`verificationBasis`, `totalBytes`, `limitViolation`), a delivery-receipt pack uses the
receipt verifier, and an evidence pack keeps the existing evidence verifier. Offline
verification proves internal consistency + SHA-256 only; it is not a signature or a
third-party attestation (`verificationBasis: "local-checksums-only"`).

### 0.4.0 additive fields on existing read models

- `agenda --json`: commitment items (including `overdue[]`, `days[].items`,
  `waiting[]`, `unscheduled[]`) gain an optional `urgency`; calendar items never do.
  `urgency = {id,modelVersion:1,score,level,terms:[{id,contribution,explain}],topFactors[],whyNow,dueAt,excluded,degraded}`.
  It is derived at read time and is **not** part of `dataSha256`.
- `morning --json`: adds `top:[{id,kind,title,localTime?,urgency,whyNow,source:"today"|"overdue"}]`
  (≤3 by default, `--top 1..5`), `urgencyModelVersion:1`, and `archive:{path,latestPath,keep,bytes,removed[],failed[]}`
  when `--archive` was used. `counts` and `dataSha256` are unchanged, and the full
  `mustDo` list keeps its 0.3.2 meaning.
- `remind --json`: keeps `now`/`reminders` and adds `ok:true`, `command:"remind"`,
  `timezone:"Asia/Shanghai"` and an optional per-reminder `urgency`. `--now ISO`
  fixes both the planning instant and the echoed `now`. `--json` is a pure read and
  never delivers notifications.
- `remind --deliver --notify` (0.4.1): `--quiet-hours
  HH:MM-HH:MM` suppresses notification channels inside the window (the local
  `reminders.log` line is still written and the recorded channel is
  `quiet-suppressed`); a second delivery for the same commitment/bucket/rule/local
  day is recorded as `deduped`; `--force-notify` bypasses both policies for one
  explicit run. These are delivery side effects only; `--json` output is unchanged.
- `evidence show --json`: additive `resolution`, `quoteVerified`, `notChecked[]`,
  `summary.notCheckedCount` and (for facts) `kbSources[]`. The four resolutions are
  `verified|missing|unverifiable|not_checked`; manual operator evidence stays
  `unverifiable(operator_entered)`, and purged mail bodies are
  `unverifiable(source_not_retained)`, never `missing`.
- `deliveries --pack`: the evidence-pack manifest moves to **v2** (additive
  `byKind{observed,derived,inferred,manual}`, `notCheckedCount`,
  `verificationBasis:"build-time"`, typed source rows with `kind/type/resolution`).
  The verifier accepts v1 and v2 packs; `deliveries --receipt` keeps its separate
  delivery-receipt manifest v2 (subject/scope/lineage) from 0.3.2.
- `status --json`: additive 0.4.0 counts `receivables` and `payments` (row counts,
  never amounts); existing v1 keys keep their meaning. Treat any further new key as
  additive.

## 0.5.1 additive surfaces (2026-11-24)

No frozen v1 shape is removed; the new commands are documented-additive and the
database schema is v23. New in 0.5.1:

- **`mail followup` subcommand family** (local, header-only; see
  [MAIL-FOLLOWUP.md](MAIL-FOLLOWUP.md)). Every subcommand returns
  `{ok, command, …}` and exits 0 on success / 1 on a domain failure:
  - `mail followup add (--mail <row-id|message-id> | --thread <message-id>)
    [--action <text>] [--counterparty <addr>] [--due <expr|ISO>]
    [--remind-offsets -3d,-1d] [--matter <id>] [--json]` ->
    `{ok, command, followup:{…}, commitment:{id,action,dueAt,debtor,creditor,
    capability}, dueBasis:"waiting-default"|"explicit"}`.
  - `mail followup ls [--state waiting|replied|unknown|dismissed|all] [--all]
    [--stale 7d] [--limit 1..500] [--offset N] [--json]` ->
    `{ok, command, coverage, items[], total, truncated}` (`--all` is the `--state all`
    alias).
  - `mail followup show <wr_id> [--json]` -> `{ok, command, followup, coverage}`.
  - `mail followup check [--dry-run] [--json]` ->
    `{ok, command, dryRun, checked, changed|wouldChange[], coverage}`; `--dry-run`
    writes nothing (no state, no audit row), a real run updates only changed rows and
    always writes one `followup.check` audit row.
  - `mail followup dismiss <wr_id> --reason replied-elsewhere|no-follow-up|
    wrong-thread|other [--note] [--json]` and `mail followup mark-replied <wr_id>
    [--note] [--json]` -> `{ok, command, followup}`.
  - `followup` item: `{id, commitmentId, accountId, anchorRowId, anchorMessageId,
    threadRoot, counterparty, subject, anchorAt, dueAt, state, daysWaiting, replies[],
    ignoredReplies[], possibleReplies[], warnings[], lastCheckedAt, createdAt,
    updatedAt}` plus additive `repliedAt`/`repliedRowId`/`dismissReason`/
    `dismissNote`/`note` when present; `replies[]`/`ignoredReplies[]`/
    `possibleReplies[]` entries carry `rowId`, `messageId?`, `receivedAt`, `from`
    and (for ignored/possible) `reason`/`basis`. `coverage`: `{syncedMailboxes,
    sentMailboxSeen, basis:"headers", warnings[]}`. `dismiss`/`mark-replied` add
    `alreadyDismissed:true`/`alreadyReplied:true` on an idempotent repeat.
  New 0.5.1 error codes: `E_FOLLOWUP_EXISTS`, `E_FOLLOWUP_INVALID`,
  `E_FOLLOWUP_NOT_FOUND` (all exit 1; an unknown anchor is
  `E_MAIL_MESSAGE_NOT_FOUND`, a bad `--due` is `E_DUE_UNRESOLVED`/`E_DUE_CONFLICT`).
- **`mail ls` / `mail show` messages gain additive threading fields**: `inReplyTo`,
  `references[]`, `threadRoot`, `direction` (`inbound|outbound|unknown`, always
  present) and `autoSubmitted` (when the header exists); the rest of the message
  shape is unchanged (documented-additive).
- **`import --bundle … --expect-dataDigest <64hex>`** (offline, additive): when the
  flag is present the JSON adds top-level `expectedDigest` (string) and
  `dataDigestMatch` (boolean); a mismatch fails `ok:false` with `E_BUNDLE_TAMPERED`,
  exit 1, and writes nothing to the target home (also in `--dry-run`). Without the
  flag the 0.5.0 output is unchanged. 0.5.1 bundles also carry a `FORMAT.md` inside
  the directory (see [PORTABILITY.md](PORTABILITY.md)); `export --bundle` keeps its
  previous JSON shape.
- **`context-pack verify --json`** gains additive `expiresAt`/`expired`; an expired
  pack only adds a warning and does not change the 0/1 `ok` result.
- **`context-pack create --json`** gains an additive
  `audit:{ok:true, action:"context_pack.create", reason:"subject=… purpose=…
  items=… manifestDigest=… recipientHash=…", subject:{kind,id}, purpose, items,
  manifestDigest, recipientHash}` block after the pack is written and self-verified
  (ids/hashes only, never the recipient name or item text); if the audit row cannot
  be written the new pack is removed and create fails closed. The rest of the
  create/verify shapes are unchanged.
- **MCP** (not CLI JSON, listed for completeness): `advisers_pack_verify` now
  dispatches on `manifest.format` — `advisers-context-pack` is verified by the
  context-pack offline verifier (additive fields `format/version/manifestDigest/
  fileCount/checksumCount/verificationBasis/expiresAt/expired/warnings`), while the
  evidence-pack/receipt payload keeps its exact previous shape. Tool count stays 8
  and resources 5.

0.5.1 behaviour a script may notice: `mail followup check --dry-run` writes nothing
(no state change, no audit, no `updated_at`); a bundle written by 0.5.1 is **not**
readable by the 0.5.0 CLI (strict v1 layout does not know `FORMAT.md`), while a
0.5.0 bundle stays readable/importable by 0.5.1; the schema v23 migration is one
way (`E_SCHEMA_NEWER` for a 0.5.0 binary).

## 0.5.0 additive surfaces (2026-11-22)

No frozen v1 shape is removed; all new commands are documented-additive and the
database schema stays v22. The new evidence chains are:

- `export --bundle <dir> [--force] [--json]` writes the portable bundle
  `manifest.json / ledger.json / facts.md / kb/<id>.md / pages/<id>.md / IMPORT.md /
  SHA256SUMS`; `import --bundle <dir> --verify [--dry-run] [--replace] [--json]`
  verifies offline, refuses tampered/unsafe/non-empty targets, writes a pre-import
  backup and rebuilds compiled KB pages. `dataDigest` covers
  `DATA_TABLES − audit − kb_pages`; audit is represented by
  `sourceAudit{count,headHash}`. Old `export --all`/`import <file>` are unchanged.
- `context-pack create [--subject client:<id>|matter:<id>] [--ids ...] [--yes]
  --recipient <name> --purpose client-delivery|external-review|handoff [--expires 24h|7d|<ISO>]
  [--include-quotes] [--out <dir>] [--force]` builds a disclosure pack: ≤16 items,
  item ≤8 KiB, items ≤32 KiB, manifest ≤64 KiB, total ≤256 KiB; the manifest
  records recipient/purpose/expiry, the disclosure block and excluded counts, and
  `confersReadAuthority/confersExecutionAuthority=false`. Without `--ids`/`--yes`
  it only lists auto-assembled candidates (read-only, nothing written);
  `--ids` and `--yes` are mutually exclusive; `--out` defaults under
  `$ADVISERS_HOME/exports/`; `--force` renames a non-empty old tree aside instead
  of deleting it. `context-pack verify <dir> [--expect-manifest-sha256 <hex>]
  [--json]` is offline (0/1) and `evidence verify` dispatches context-pack →
  client-pack → receipt. Context packs cannot be imported back.
- `sync push --dry-run` is truly read-only (no snapshot/audit/checkpoint/state);
  `sync pull --dry-run` stays read-only as in 0.4.2. `sync status --check` reports
  `conflict/localChanged/remoteAdvanced` from `sync.state.json`; push/pull refuse
  a proven stale overwrite with `E_SYNC_CONFLICT` unless `--force` (a
  `.before-sync-*` backup is kept and printed). Snapshot v2 records
  `dbMtimeMs/dbSha256/sourceSchemaVersion`; v1 snapshots remain readable. The
  transfer semantics stay whole-database last-writer-wins (no merge).
- `doctor --check-db --json` adds `backup{status,managedCount,newestManaged,...}`
  without changing the exit code.
- `setup [--dry-run] [--json] [--yes] [--accept-tos] [--no-demo]` and
  `demo [--json] [--clean]` provide first-run orchestration and an isolated
  synthetic "one consulting delivery"; `help <topic>` / `help --list` exposes
  10 task topics with Chinese aliases. `--help`/server-side reads remain
  side-effect free.
- MCP read payloads gain additive `disclosure{surface,tool,basis,callId,fields,
  view,clearance,protectedExcluded,truncated,audited,digest}` and per-row `view`
  (`verified|pending|historical|derived`) on the five read tools
  (`advisers_today`, `advisers_commit_ls`, `advisers_who`, `advisers_evidence`,
  `advisers_clients`) and the five resources. `advisers_remind`,
  `advisers_capture_candidate` and `advisers_pack_verify` keep their exact 0.4.3
  payload. `audited` is true only when the process has an audit sink; the DSH
  adapter never writes the local audit chain and is always `audited:false` (with a
  fixed warning). The legacy 8-tool/5-resource and DSH 6-tool catalogues are
  unchanged; stripping the new fields reproduces the 0.4.3 payload byte-for-byte.

New 0.5.0 error codes: `E_BUNDLE_IMPORT_BACKUP`, `E_BUNDLE_INVALID`,
`E_BUNDLE_LIMIT`, `E_BUNDLE_PASSPHRASE`, `E_BUNDLE_SQLITE_REQUIRED`,
`E_BUNDLE_TAMPERED`, `E_BUNDLE_TARGET`, `E_CONTEXT_PACK_DIGEST_MISMATCH`,
`E_CONTEXT_PACK_ENTRY_NOT_FOUND`, `E_CONTEXT_PACK_ENTRY_STALE`,
`E_CONTEXT_PACK_IMPORT_UNSUPPORTED`, `E_CONTEXT_PACK_INVALID`,
`E_CONTEXT_PACK_LIMIT`, `E_CONTEXT_PACK_SECRECY_BLOCKED`,
`E_CONTEXT_PACK_UNSUPPORTED_KIND`, `E_SYNC_CONFLICT`, `E_SYNC_STATE_INVALID`,
`E_DEMO_STEP`. All exit 1 (usage/verify/state/policy as appropriate).

0.5.0 behaviour changes that a script may notice (beyond additive fields):

- `sync push --dry-run` is now genuinely read-only. 0.4.3 only advertised it in
  help but still wrote; on 0.5.0 it writes no snapshot, no audit row, no checkpoint
  and no `sync.state.json`. A script that relied on the old side effect is broken
  by design.
- The new command names are `context-pack create|verify`; there is no
  `pack context`/`pack verify` alias.
- A bundle is **plaintext**: `export --bundle --encrypted` is refused and
  `import --bundle` needs an explicit `--replace` for a populated target.
- `demo` is a real workflow demo (about ten child commands), not a five-second
  preview: its runtime is not a contract. Its steps run against an isolated temp
  demo home; the CLI's TOS gate still applies (accept once or pass `--accept-tos`).
- Since 0.5.2 a successful real `sync pull --json` prints one machine-readable
  document after its audit row and baseline refresh; 0.5.0/0.5.1 printed the
  0.4.x human summary. `sync pull --dry-run --json` is unchanged.
- `setup`/`demo`/`context-pack verify`/`import --bundle --verify --dry-run` are
  TOS-exempt read/orchestration paths; real writes stay gated.

## 0.4.3 additive surfaces (2026-11-22)

All new shapes are additive; the 0.4.2 shapes above are unchanged. New commands
are documented-additive (no frozen v1 entry removed).

- `commit add/edit --due` and `receivable add/edit --due` accept Chinese relative
  dates (今天/明天/后天/周X/下周X/月底/季度末/N 天后/YYYY-MM-DD/ISO). Human output
  adds a `due 解析：…` line; JSON adds a `due:{raw,at,calendar,basis,ambiguous}`
  object. Failures are `E_DUE_UNRESOLVED` (unparseable) and `E_DUE_CONFLICT`
  (multiple different dates); the raw string is never written to the ledger.
- `capture --file -` / positional `-` reads stdin; `capture --rules` (or
  `--local`) forces the zero-model local rules even when a model key is set.
  With no key, capture now defaults to local rules (pending candidates),
  prints a `[local]` note on stderr and performs zero network calls;
  `capture --model` keeps the 0.4.2 key requirement. Empty/oversized input are
  `E_CAPTURE_EMPTY`/`E_CAPTURE_TOO_LONG`.
- `inbox ls|show [--json]`: read-only view over pending memory candidates with
  clearance filtering before counting (`protectedExcluded`), no accept and no
  writes. Unknown/not-pending ids are `E_CANDIDATE_NOT_FOUND`; above-clearance
  rows are `E_POLICY_DENIED`.
- `doctor --report --json`: `{ok,mode:"report",reportVersion:1,generatedAt,
  advisersVersion,schemaVersion,measured,nulls,notices,limitations}`.
  `measured` keys (modelQuality, semanticCorrectness, captureQuality,
  independentGoldStandard, realMailAccount, win11RealMachine, windowsClientIme,
  officeAppFidelity, externalTimestamp) are explicitly `null` with one reason
  per `nulls[]` entry; they must never be reported as 0/false/PASS.
- `privacy --prove --brief [--json]`: a fixed four-line brief
  (at-rest/sync/export/egress) sourced from PRIVACY/SYNC/AT-REST-VAULT; without
  `--brief` the 0.4.2 output is unchanged.
- `profile show|export` (JSON/Markdown): read-only grouping of preferences by
  scope/kind with authority/lastConfirmed/decay/priority and a deterministic
  `dataSha256`; `export` requires an explicit `--out` (0600). No writes/model/
  network.
- `mail sync --watch`: `--once`, `--json-lines`, `--json`; JSON stdout is a
  single final summary (round lines go to stderr). Exit codes: 0 = at least one
  successful round, 1 = all rounds/config failed, 130 = SIGINT, 143 = SIGTERM.
  An empty account list fails immediately with `E_MAIL_CONFIG` (no empty round).
- `remind --ics`: emits `VTIMEZONE` (`TZID=Asia/Shanghai`), local-wall
  `DTSTART;TZID=…` and a VALARM description carrying the commitment id; the
  default human/JSON reminder output is unchanged. `remind --deliver --notify`
  adds a per-commitment 24h notification cooldown; the local reminders log is
  still written on every delivery and `--force-notify` bypasses the cooldown.
- `template quote`/`template proposal` schema v2 (explicit `schemaVersion:2`)
  adds `payment.channels[]` (bank/wechat/alipay/stripe_link/wise_link, masked
  accounts/URLs); v1 documents still reject the field and their output is
  unchanged. `verify --content --template quote` adds
  `quote.payment_channels`, `quote.payment_url` and `quote.no_full_account`.
- `receivable export --csv --out <file>`: RFC 4180 CRLF, 16 fixed columns,
  deterministic order, no totals, formula-injection prefix, 0600 file; `--out -`
  writes only the CSV to stdout. `--json` returns metadata only (no customer
  names/amounts). Requires an explicit `--out` (no HOME default path).
- `--help` / `-h` is a global short-circuit: no command or subcommand executes
  side effects, including `init`, `ui`, `purge` and nested subcommands; it does
  not require TOS acceptance or a HOME.

## 0.6.0 additive surfaces (2026-12-15)

0.6.0 adds local commands and additive JSON fields; it does not change the
frozen CLI v1 error envelope or any existing read-model shape. New error codes are
registered in [ERROR-CODES.md](ERROR-CODES.md) under the `0.6.0` layer.

- **`advisers handoff create|ls|show|claim|cancel`** — local continuation objects in
  schema v23. JSON results use `command: "handoff …"`, `handoff`/`items`,
  `confersExecutionAuthority: false` and a `note`; claim returns
  `claim`/`receipt`/`content`/`deduped`; errors are the standard stderr envelope.
  Full shapes, limits and disclaimers: [HANDOFF.md](HANDOFF.md).
- **`advisers deliveries accept <id> --by … --method … --evidence-ref … [--at …]`**
  — records the four v23 delivery-acceptance columns and one audit row
  (`delivery.accept`). Result `{ok,command:"deliveries accept",delivery,acceptance}`;
  write-once (`E_DELIVERY_ALREADY_ACCEPTED`), unknown id `E_DELIVERY_NOT_FOUND`.
  It is an operator record, not an e-signature. `deliveries --json` rows now
  include `acceptedAt`/`acceptedBy`/`acceptMethod`/`acceptEvidenceRef` when set.
  Delivery receipt packs additionally contain `verify.html` and
  `manifest.verifier {path,size,sha256}` (additive; receipt `fileCount` includes it;
  packs without it still verify). See [DELIVERY-RECEIPT.md](DELIVERY-RECEIPT.md).
- **`advisers export --bundle <dir> --encrypted`** — opt-in AES-256-GCM bundle with
  the passphrase read only from `ADVISERS_BUNDLE_PASSPHRASE` (min 8 chars);
  `import --bundle` auto-detects the encrypted layout and reads the same variable.
  JSON export/import results add `encrypted: true|false` and
  `encryption: {alg,kdf,n,r,p,file,keyCheck}|null`; missing/wrong passphrase ->
  `E_BUNDLE_PASSPHRASE`, tampered ciphertext -> `E_BUNDLE_TAMPERED`, both with zero
  writes. The outer manifest metadata remains plaintext. See
  [PORTABILITY.md](PORTABILITY.md).
- **`advisers csv import <dir> [--dry-run] [--conflict skip|error|update] [--json]`**
  — validates clients/projects/commitments/receivables CSV files; dry-run is
  zero-write, a real import applies all rows plus one `import.csv` audit row in
  one transaction. Returns `{ok,command:"import csv",dryRun,applied,rolledBack,
  counts,errors,warnings,audit}` on stdout for both success and validation
  failure (exit 0/1; this command does not use the generic stderr envelope).
  Full columns, natural keys and error codes: [CSV-MIGRATION.md](CSV-MIGRATION.md).
- **`advisers disclosures ls [--subject client:<id>|matter:<id>] [--limit 1..500] [--all] [--json]`**
  — read-only list of issued context packs parsed from `context_pack.create`
  audit rows (newest first; default limit 50, max 500; `--all` max 5000). Returns
  `{ok,command:"disclosures ls",items,total,truncated,limit,order,skipped,warnings}`;
  item fields `at,subjectKind,subjectId,purpose,items,manifestDigest,recipientHash,actor`.
  Pack directories are not inspected; malformed audit reasons are counted in
  `skipped` and summarized in `warnings`. Subject filtering is an anchored prefix
  on the audit reason. No MCP tool.
- **`advisers mcp print-config --host claude-code|cursor|codex|goose|openclaw [--bin path] [--json]`**
  — pure local config printer, TOS-exempt, no file/HOME/connection; `--json`
  returns `{ok,command,host,format,config}` where `config` is the snippet string.
- **`advisers demo --quick`** runs the short story (client → quote → receipt →
  verify) instead of all eight steps; `advisers setup` now invokes this quick
  demo. The full demo remains `advisers demo`.

New command names are known to the TOS gate unless explicitly exempt above:
`handoff`, `csv`, `disclosures`, `deliveries` and `mcp --stdio` remain TOS-gated;
`mcp print-config` and the existing offline verification/dry-run paths are exempt.

## 0.7.0 additive surfaces (2026-12-16)

No frozen v1 shape is removed; schema stays **v23** and MCP/DSH counts are
unchanged (8 tools / 5 resources; DSH 6). New fields are additive:

- **Delivery receipt acceptance.** `deliveries --receipt` adds
  `acceptanceCount` to its JSON output and writes additive
  `manifest.deliveries[].acceptance {acceptedAt,acceptedBy,method,evidenceRef}`
  only for deliveries with a complete operator-recorded acceptance. README.txt
  and receipt.docx display the acceptance with an explicit operator-recorded/
  unverified disclosure. `evidence verify` gains
  `acceptancesRecorded` and a warning; both verifiers validate the object
  (ISO-8601 UTC `acceptedAt`, `method` in email|scan|quote|manual,
  non-empty single-line `acceptedBy`/`evidenceRef` within the 200/500
  code-point caps, no absolute-path `evidenceRef`). v1 packs keep the old
  rules; older 0.5.x/0.6.x verifiers ignore the field while still checking
  checksums — use 0.7.0+ for acceptance validation. Acceptance remains an
  operator-entered record, not an e-signature, trusted timestamp, notarization
  or proof of receipt; `acceptedBy` and `evidenceRef` appear in plain text in
  the pack. Full format: [DELIVERY-RECEIPT.md](DELIVERY-RECEIPT.md).

## Exit codes

| Code | Meaning |
|---|---|
| `0` | success |
| `1` | user/config/runtime error (bad args, missing key, unknown id, failed verification, receipt-pack evidence cap) |
| `3` | TOS consent required: a non-interactive command was blocked by the consent gate. Accept in a TTY with `advisers tos accept`, or pass `--accept-tos` / set `ADVISERS_ACCEPT_TOS=1`. `advisers evidence verify <dir>` is offline/read-only and exempt (never exits 3). |

Future codes must not reuse `1` for a different meaning; add new codes only with a
version bump.

## Examples

```sh
advisers status --json | jq .version
advisers today --json --calendar | jq '.calendar[] | select(.recurring)'
advisers remind --json | jq '.reminders[] | {action,bucket,level,reminderOffsets}'
advisers memory candidates --json | jq '.[].payload.action'
advisers deliveries --receipt --out ./receipt-pack | jq '{ok,verifyStatus,fileCount}'
advisers evidence verify ./receipt-pack | jq '.ok'
advisers matter ls --json | jq '.[] | select(.openCommitments > 0)'
advisers agenda --json | jq '{today: .counts.today, conflicts: .counts.conflicts}'
advisers morning --json | jq '{mustDo: .counts.mustDo, hash: .dataSha256[0:16]}'
advisers template quote quote.json out.docx --json | jq '{quoteNo, totals}'
advisers verify out.docx --content --template quote --data quote.json | jq '.content.checks'
```
