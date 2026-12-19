# advisers

The standalone CLI distribution of **Advisers** — a local-first verifiable
delivery & commitment layer for independent consultants, with one continuous
conversation, a user ledger, a commitment ledger, and reviewable routines.

## Install

```sh
# 0.7.0 is the current release (2026-12-16); npm @latest should report 0.7.0:
#   npm i -g --registry=https://registry.npmjs.org advisers@latest advisers-office@latest
# From checkout:
#   corepack pnpm install && corepack pnpm -r build
#   ADVISERS_OFFICE_LOCAL=1 node packages/advisers/bin/advisers.js status
# npm `next` also points at 0.7.0; pin the release if needed:
#   advisers@0.7.0 advisers-office@0.7.0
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

The CLI is a **local-first verifiable delivery & commitment ledger**: one REPL,
a user ledger, a commitment ledger, a routine ledger, Office artifacts, receipts
and an optional model loop. Without an API key it records the session and can
build/search files, but it does not turn natural language into commitments or
artifacts.

## Status

`0.7.0` is the current lockstep release (2026-12-16). It carries operator-recorded
delivery acceptance into delivery receipt packs as additive
`manifest.deliveries[].acceptance` (shown in README.txt and receipt.docx;
`acceptanceCount` in CLI JSON), validated for shape by both verifiers with an
"operator-recorded/unverified" warning, and expands Chinese fallback error hints
to every registered CLI error code. Acceptance remains **not** an e-signature,
trusted timestamp or proof of receipt. No schema change (stays **v23**), no new
network path and no new runtime dependency; MCP stays 8 tools / 5 resources and
DSH 6 tools; legal texts stay v2026.11.4. npm `next` also points at `0.7.0`;
0.5.1–0.6.0 are deprecated with `Superseded by 0.7.0` pointers (0.3.0–0.5.0 already were).

`0.6.0` introduced local continuation (`handoff`), write-once operator delivery
acceptance (`deliveries accept`), a zero-install offline `verify.html` in
delivery receipt packs, opt-in encrypted portable bundles, `csv import`,
`disclosures ls`, `mcp print-config` and `demo --quick` (used by `setup`),
with safety fixes: `kb purge`/`mail purge` reject conflicting
`--dry-run --yes`; `mail account rm --purge-messages` takes a fail-closed safety
backup; the `ws`/`unzipper` advisories are fixed with `pnpm.overrides` and
`check-deps --strict` blocks CI/publish.

Owner decisions not invented here: D1/D8 pricing and commercial licensing, D10b
legal texts v2026.11.5, D2 human-gold budget, D9 MCP write/handoff-claim surface
(not added), and D13 encrypted-handoff boundary (only opt-in bundle transport
encryption is shipped). `0.6.0` and earlier remain installable by pinning but
are superseded — use `0.7.0`. Schema v23 (introduced in 0.5.1) is a one-way
migration; 0.6.0 and 0.7.0 make no schema change. The `0.7.0` tarballs are
published from GitHub Actions OIDC/Trusted Publishing with SLSA provenance.
Release notes: <https://github.com/PerryLink/advisers/releases/tag/v0.7.0>.
Verify with:

```sh
npm view advisers@0.7.0 dist.attestations --json --registry=https://registry.npmjs.org/
node scripts/verify-release.mjs --version 0.7.0 --tag latest \
  --sbom artifacts/sbom.cdx.json --require-sbom
```

Model-backed KB compile/ask, embeddings, full PolicyGrant/exit 4–6 and DSH writes
remain future work; see the repository CHANGELOG for the full not-delivered list
and `docs/DELIVERY-RECEIPT.md`, `docs/HANDOFF.md`, `docs/CSV-MIGRATION.md`,
`docs/PORTABILITY.md` and `docs/LEDGER-READ-API.md` for these surfaces.

## Documentation

The npm tarball ships the CLI, legal texts in `lib/tos/` and this README; the
full documentation lives in the repository:

- [Quickstart (English)](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/QUICKSTART.md) · [快速上手（中文）](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/QUICKSTART-zh.md)
- [FAQ](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/FAQ.md) · [Error codes](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/ERROR-CODES.md) · [CLI JSON](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/CLI-JSON.md)
- [Delivery receipt and verify.html](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/DELIVERY-RECEIPT.md) · [Handoff](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/HANDOFF.md) · [CSV migration](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/CSV-MIGRATION.md) · [Portability](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/PORTABILITY.md)
- [Security](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/SECURITY.md) · [Quality evidence](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/QUALITY.md) · [Windows](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/WINDOWS.md) · [Owner decisions](https://github.com/PerryLink/advisers/blob/v0.7.0/docs/OWNER-DECISIONS.md)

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
