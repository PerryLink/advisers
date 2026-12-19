# CSV migration (0.6.0)

Status: **0.6.0 feature (released; 0.7.0 unchanged; 2026-12-19 hardening makes ambiguous duplicate matter titles fail closed).** `advisers csv import <dir>` imports existing consultant data
from four optional UTF-8 CSV files into the local SQLite ledger. It is a local
file read only: no network, no model, no new dependency. Named `csv import` to
keep it separate from `import` (whole-ledger export / portable bundle).

```sh
advisers csv import <dir> [--dry-run] [--conflict skip|error|update] [--json]
```

`--dry-run` validates and plans with **zero writes** (no rows, no audit row,
no implicit ids persisted). A real import validates the whole batch first and
then applies every row plus exactly one `import.csv` audit entry in one
transaction; any validation error rejects the whole batch, and a store failure
rolls the whole batch back (`rolledBack: true`). Default `--conflict` is `skip`
(idempotent re-run); `error` rejects a row that already exists; `update` changes
non-key fields (empty cells never clear an existing value). Duplicate rows inside
one file are always `E_CSV_DUPLICATE`.

## Files and columns

All files are optional; at least one must exist. File names may be overridden in
the library, but the CLI uses these fixed names. Header names are normalized
(NFKC, case/space/hyphen tolerant) and must match the canonical columns unless a
library caller supplies a header map.

| File | Required columns | Optional columns |
|---|---|---|
| `clients.csv` | `name` | `aliases` (`;` separated), `tags` (`;`), `secrecy` (0..3), `notes` |
| `projects.csv` | `client`, `name` | `started_at`, `due_at`, `notes` |
| `commitments.csv` | `client`, `action` | `project`, `matter`, `due_at`, `debtor`, `creditor`, `timezone`, `capability`, `reminder_offsets` |
| `receivables.csv` | `client`, `label`, `amount` | `project`, `matter`, `currency`, `due_at`, `kind`, `memo`, `reminder_offsets` |

- Encodings: UTF-8 only (fatal decode), optional BOM; CRLF/LF/CR line endings;
  RFC 4180 quoting with embedded commas, newlines and doubled quotes. Comma
  separator only. Limits: 10 MiB per file and 20000 data rows per file.
- `client` resolves to an existing client id/name/alias or a row in the same
  batch. `project` resolves by id or by name under that client. `matter` resolves
  by id or title for that client, and a missing matter may be created (title
  `迁移导入` when no matter/project is named). Nothing is attached across clients.
  **Ambiguous titles fail closed**: if more than one active matter matches the
  given title in that project, or more than one root-level matter has the
  default title `迁移导入`, or more than one project matter has the default title
  (and the project has no `defaultMatterId`), the batch fails with
  `E_CSV_CONFLICT`; pass the matter id to disambiguate.
- **Sole-matter reuse:** when neither `project` nor `matter` is given and the
  client has exactly one active matter (even if that matter belongs to a
  project), the row attaches to that matter. With several active matters the row
  uses/creates the root-level `迁移导入` matter, or fails closed if that default
  title is ambiguous. A project row with `defaultMatterId` uses that default
  matter when no `matter` is named.
- Commitments always belong to a matter. Receivables create a follow-up
  commitment with `debtor=third:<client name>`, `creditor=me`,
  `capability=todo`; their counts are reported under
  `sidecarCommitments.inserted`, not as commitment file rows. Matter creation is
  reported under `matters.inserted`.
- Money uses strict decimal strings converted to integer minor units (no
  thousands separators, signs or scientific notation). Dates are strict
  `YYYY-MM-DD` or ISO instants; real calendar dates are checked. Defaults:
  `debtor=user`, `creditor=me`, `timezone=Asia/Shanghai`, `capability=todo`,
  `currency=CNY`, `kind=other`. New rows use the import time.
- Only clients, projects, commitments and receivables are imported. **Payments,
  received amounts, historical payment status, done commitments, source-system
  ids and original created_at are not imported.** No external-id mapping; natural
  keys define conflicts:
  - client = normalized name/alias; project = client + name;
  - commitment = matter + action + due_at + debtor + creditor;
  - receivable = client + label + currency + amount + due_at.

## Output

`--json` returns the library result (exit 0 when `ok`, 1 otherwise):

```json
{
  "ok": true,
  "command": "import csv",
  "dryRun": false,
  "applied": true,
  "rolledBack": false,
  "counts": {
    "clients": {"rows": 1, "inserted": 1, "updated": 0, "skipped": 0, "failed": 0},
    "projects": {"rows": 0, "inserted": 0, "updated": 0, "skipped": 0, "failed": 0},
    "commitments": {"rows": 1, "inserted": 1, "updated": 0, "skipped": 0, "failed": 0},
    "receivables": {"rows": 1, "inserted": 1, "updated": 0, "skipped": 0, "failed": 0},
    "matters": {"inserted": 1},
    "sidecarCommitments": {"inserted": 1},
    "totals": {"rows": 3, "inserted": 3, "updated": 0, "skipped": 0, "failed": 0}
  },
  "errors": [],
  "warnings": [],
  "audit": {"action": "import.csv", "seq": 2}
}
```

For `dryRun:true` or a rejected batch, `applied:false` and the counts are
**planned/validated** counts, not rows written. `errors[]` entries carry
`{code,message,file?,row?,column?}`; `warnings[]` includes
`W_CSV_UNUSED_FILE` when a file is present but unrecognized. The audit reason
contains counts only (no names, amounts, notes, paths or file names); dry-run and
failed imports write no audit row. `--json` prints the result object on stdout
and sets exit 1 on failure (this command returns its structured result rather
than the generic stderr envelope).

## Error codes (0.6.0)

Validation errors are per-row/per-file and abort the whole batch:
`E_CSV_STORE`, `E_CSV_OPTION`, `E_CSV_DIR`, `E_CSV_NO_FILES`, `E_CSV_IO`,
`E_CSV_ENCODING`, `E_CSV_LIMIT`, `E_CSV_HEADER`, `E_CSV_COLUMNS`,
`E_CSV_PARSE`, `E_CSV_ROW`, `E_CSV_FIELD`, `E_CSV_REFERENCE`,
`E_CSV_CONFLICT`, `E_CSV_DUPLICATE`, `E_CSV_WRITE`. The CLI maps all to the
structured result's `errors[]` and exit 1.

## Limits and non-claims

- There is no interactive confirmation inside the library; `--json` is the
  scripted surface. The command is TOS-gated like other ledger writes (no
  dry-run exemption in 0.6.0).
- A successful import has no cross-batch undo; validation/transaction failures
  roll back, but successful rows must be corrected with normal ledger commands.
- It is not an invoice/reconciliation system and does not import payments. For
  the client/project/matter model see [CLIENTS.md](CLIENTS.md); for the command
  surface see [CLI-JSON.md](CLI-JSON.md).
- **Cross-file duplicate limits:** duplicate natural-key detection is per input
  file (`E_CSV_DUPLICATE` inside one file; existing-ledger matches follow
  `--conflict`). A `commitments.csv` row and a receivable sidecar commitment, or
  two receivables that differ only by amount, can create distinct commitments
  with the same commitment natural key; reconcile after import. Receivable
  conflict matching uses the receivable natural key (which includes amount).
- **No external-id mapping:** natural keys are the only conflict identity; there
  is no source-system id column and no dry-run persistence of created ids.
