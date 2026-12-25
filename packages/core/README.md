# advisers-core

Core types and runtime for **Advisers**:

- `Matter` — a dimension on the three ledgers, not a fourth ledger;
- `Ledger` — user preferences, facts, commitments, evidence;
- `FocusFrame` — the whitelist injected for one matter;
- `assembleContext` — global user model + active matter, hints only for others;
- `LinkProvider` / `LinkHost` — the only integration surface for IM/email.

SQLite/FTS persistence lives in the `advisers` distribution; this package has no cordis or DSH dependency. The runtime is plain TypeScript and is used by the CLI and DSH adapter.

## Status

`0.8.0` is the current lockstep release (2026-12-25). The 0.8.0 change is the Apache-2.0 software license and TOS v2026.12.1 (public TypeScript surface unchanged from 0.3.2). The 0.7.0 feature — carrying
delivery acceptance into the receipt manifest, validating it in the receipt
verifiers, and full Chinese fallback error hints — lives in the `advisers`
package; this package's public TypeScript surface is unchanged from 0.3.2. The
0.6.0 features — handoff objects, delivery acceptance, CSV migration, encrypted
portable bundles, offline receipt `verify.html`, disclosure listing and
README/onboarding changes — also live in `advisers` and/or `dsh-advisers`. 0.4/0.5 features such as the knowledge
base, mail entry, interactive shell, receivables, policy/evidence subset and
portable/disclosure formats also live outside this package). `0.5.3` was a
metadata-only release; `0.5.2` added fail-closed safety backups and a machine-readable
`sync pull --json` in `advisers`; `0.5.1` was the schema v23 migration and
follow-up/drill/quality-evidence release. The 0.2.3 baseline added pure ledger
operations (`ops.ts`: commit add/edit/done/snooze, correct, decay, forget, memory
accept/reject) and a partial-snapshot contract so the CLI can write incrementally
and read only the tables it needs; 0.3.0+ keeps those public contracts additive.
The 0.2.4 candidate superseded by the 0.3.0 line was never published.

## License

Software: [Apache License 2.0](LICENSE) (SPDX `Apache-2.0`); see [LICENSE](LICENSE) and
[NOTICE](NOTICE). An OSI-approved open source license; commercial use, including paid
client work, is permitted without a separate commercial license.

Documentation, evaluation data and design materials of the repository are licensed under
[CC BY-NC-SA 4.0](https://github.com/PerryLink/advisers/blob/main/LICENSE-DOCS); this
package README ships with the software and is covered by Apache-2.0. Third-party
components keep their own licenses: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Versions published before 0.8.0 keep their original licenses (MIT; Apache-2.0 for
`advisers@0.2.0-preview.71`; PolyForm Noncommercial 1.0.0 for 0.2.0 through 0.7.x); the
change is not retroactive. See the repository LICENSING.md, LICENSE-DOCS and NOTICE.
