# Licensing

Advisers uses a **two-license model**, effective **2026-12-24** from the upcoming
**0.8.0** line onward:

- **Software — Apache License 2.0** (SPDX: `Apache-2.0`), an OSI-approved open source
  license. Commercial use, including paid client work, is permitted without a separate
  commercial license.
- **Documentation, evaluation data and design — CC BY-NC-SA 4.0**
  (SPDX: `CC-BY-NC-SA-4.0`), a noncommercial documentation license.

Neither change is retroactive. Prior releases keep the licenses they were published
under; see the history table below and [NOTICE](NOTICE).

## Software: Apache License 2.0

SPDX identifier: **Apache-2.0**.

- Full terms: [LICENSE](LICENSE)
- Attribution and history: [NOTICE](NOTICE)
- Official text: <https://www.apache.org/licenses/LICENSE-2.0>

Scope (software):

- **packages/** — source code, dist/bin/lib, tests, package manifests, and the
  README/NOTICE/THIRD-PARTY-NOTICES files shipped inside npm tarballs (subject to the
  packaged legal-text exception in boundary rule 1a);
- **scripts/** — repository automation;
- **.github/** — CI and release workflows;
- root package.json, pnpm-lock.yaml, pnpm-workspace.yaml;
- **executable or source-code files anywhere in the repository**, including
  `eval/**/*.mjs`, other `eval/**/*.{js,cjs,ts}`, `examples/**/*.{ts,js,mjs,cjs}` and
  shell/Python helpers — see boundary rule 1.

Permitted uses: Apache-2.0 grants everyone a perpetual, worldwide, non-exclusive,
royalty-free license to use, reproduce, modify, distribute and sublicense the software,
including for commercial purposes, subject to the Apache-2.0 conditions. Distributions
must retain the copyright, license and attribution notices, include the Apache-2.0
text, and state significant changes. The license terminates only as provided by its
own terms. No trademark rights are granted (see Trademarks below).

## Documentation, evaluation data and design: CC BY-NC-SA 4.0

SPDX identifier: **CC-BY-NC-SA-4.0**.

- Full legal code, scope and attribution template: [LICENSE-DOCS](LICENSE-DOCS)
- Canonical legal code: <https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode.en>
- Deed: <https://creativecommons.org/licenses/by-nc-sa/4.0/>

Scope (documentation, data, design):

- root README.md, README-zh.md, CHANGELOG.md, CONTRIBUTING.md, SECURITY.md,
  LICENSING.md;
- **docs/** and **contracts/** — prose, JSON Schemas, test vectors and
  machine-readable CLI/JSON/MCP interface documentation (non-code data/schema; executable
  helpers remain software under rule 1);
- **eval/** — corpora, gold labels, reviews, results and non-code JSON data (the license
  also covers sui generis database rights; never add real personal information);
- **examples/** — non-code prose and data files;
- **templates/** — non-code template text and design materials.

Executable code under `eval/` and `examples/` (for example `eval/run-*.mjs` or
`examples/demo.ts`) is software, not documentation: it is licensed under Apache-2.0,
not CC BY-NC-SA 4.0 (boundary rule 1). Boundary rule 1 governs if a scope statement in
this file and the file class disagree.

Attribution requirement (CC BY-NC-SA 4.0 section 3(a)(1)) — use a form like:

> Advisers documentation (c) 2026 PerryLink contributors, CC BY-NC-SA 4.0,
> https://github.com/PerryLink/advisers (accessed YYYY-MM-DD); changes: describe them.

You must keep the attribution and license links, indicate whether you modified the
material, and share adaptations under the same or a compatible license (CC BY-NC-SA 4.0
or later). No commercial use of the documentation. Do not add real personal information
to the evaluation corpora.

## Boundary rules

1. **One primary license per file; code wins.** If two rules seem to apply, the file class
   decides: every executable or source-code file (`*.js`, `*.mjs`, `*.cjs`, `*.ts`,
   `*.tsx`, `*.sh`, `*.py` and equivalent) anywhere in this repository — including
   `eval/` and `examples/` — is **software** and is licensed under Apache-2.0. Pure
   prose, corpora, gold labels, JSON data/schema intended to be read as data, and design
   materials are **documentation/data** and are licensed under CC BY-NC-SA 4.0. Package
   files and anything shipped inside an npm tarball are Apache-2.0; repository-root docs
   and `docs/**` prose are CC BY-NC-SA 4.0 (subject to rule 1a).
1a. **File-level exception (packaged legal texts).** `packages/advisers/lib/tos/terms.zh-CN.md`,
   `summary.zh-CN.md`, `privacy.zh-CN.md` and `safety.zh-CN.md` are byte-identical copies of
   `docs/TOS.md`, `docs/DISCLAIMER.md`, `docs/PRIVACY.md` and `docs/SAFETY.md`. They are
   shipped inside the npm tarball but remain **CC BY-NC-SA 4.0**; they do not become
   Apache-2.0 merely because they live under `packages/**`. `scripts/check-tos.mjs`
   enforces byte-identical copies and manifest hashes.
2. Code examples inside CC-licensed documentation are licensed with the document (CC),
   unless the block is explicitly marked "SPDX-License-Identifier: Apache-2.0".
3. **Machine-readable interface contracts are open to implementers.** JSON Schemas, test
   vectors and CLI/JSON/MCP contract documents in `docs/**` are published so third parties
   — including commercial ones — can implement interoperable consumers and producers. As an
   additional permission from the licensor, copying a schema or test vector solely to
   implement the documented interface is **not** subject to the Attribution, ShareAlike or
   NonCommercial conditions of CC BY-NC-SA 4.0; redistributing or adapting the documentation
   itself as a document still is. This permission does not change the software license.
   No trademark or endorsement right is granted.
4. Third-party policy packs, DLC and Link providers are licensed by their own
   publisher; this project's LICENSE/NOTICE does not cover them.
5. LICENSE, LICENSE-DOCS and NOTICE are license texts and notices; they are distributed
   as-is and are not themselves relicensed.
6. Evaluations and templates are **not** relicensed by their use: outputs you produce with
   Advisers templates (DOCX/XLSX/PPTX and similar deliverables) are yours to use and
   distribute, including commercially, and the NC/SA conditions of CC BY-NC-SA 4.0 do not
   apply to your output documents. This permission does not allow redistributing the
   templates themselves as templates.
7. The English license texts are authoritative for licensing. This file's Chinese summary
   and the README summaries are working translations for convenience; if a translation and
   the English legal text conflict, the English legal text governs licensing, while
   `docs/TOS.md` (Chinese) governs user conduct.

## Interface contracts and interoperability

Implementing the published interfaces (Pet Brief contract, CLI `--json` contract, MCP
resources/tools, source schema) is free for everyone, including commercial integrators,
and does not by itself make your implementation a derivative work of the documentation.
The permission in boundary rule 3 is an additional, non-exclusive permission: the licensor
grants it to all recipients of the repository at once, and it is not a separate license for
the software. Commercial use of the Advisers software itself is already permitted by
Apache-2.0 and needs no separate license.

## Language

The Apache-2.0 and CC license texts are authoritative in English. The Chinese summary in
this file and in the READMEs is a working translation for convenience; if there is any
ambiguity, the English license text governs licensing, while `docs/TOS.md` (Chinese)
governs user conduct.

## Commercial use in client work

Using Advisers software in paid client work, inside a for-profit organization, or as part
of a commercial service is permitted by Apache-2.0 **without a separate commercial
license**. You must still comply with Apache-2.0 (notices, license text, stating changes)
and with the documentation license for any CC BY-NC-SA 4.0 material you redistribute.
Optional paid services (support, customization, hosted offerings) are independent of the
software license; any such offering is not an offer or price commitment until published in
[docs/PRICING.md](docs/PRICING.md).

## Trademarks

The "Advisers" and "PerryLink" names and logos are not licensed with the software or the
documentation. Apache-2.0 also grants no trademark rights. Forks and derivative
distributions must not imply endorsement by, or affiliation with, PerryLink.

## License history (not retroactive)

Releases published before 0.8.0 keep the licenses they were published under; the 0.8.0
change does not reach back into already-published tarballs.

| Published artifacts | License |
| --- | --- |
| advisers 0.0.1 through 0.1.0-preview.4 | MIT |
| advisers 0.2.0-preview.71 | Apache-2.0 |
| advisers 0.2.0 through 0.7.x | PolyForm-Noncommercial-1.0.0 |
| advisers-core (all earlier releases) | MIT |
| advisers-office 0.1.0-preview.1/.2 and 0.2.0-preview.14 | MIT |
| advisers-policy-strict 0.2.0-preview.12 | MIT |
| dsh-advisers 0.0.1 through 0.1.0-preview.3 | MIT |
| advisers 0.8.0 and later | Apache-2.0 |
| other workspace packages from 0.8.0 and later | Apache-2.0 |
| 0.0.0-stage placeholder builds of the six published packages | no license declared (empty placeholders; do not use) |
| documentation/data/design (0.2.0 and later) | CC-BY-NC-SA-4.0 |

See [NOTICE](NOTICE) for the same mapping. Already-granted rights are **irrevocable**:
recipients of MIT/Apache-2.0/PolyForm versions may continue to use and redistribute those
versions under the license in force when they received them. The 0.8.0 change does not
reach back into already-published tarballs or snapshots.

The history above does **not** cover the 0.0.0-stage placeholder packages, which were
published without a license field; they are empty build placeholders and must not be used.

## File integrity (sha256)

The root license files are the source of truth; package copies must be byte-identical.
CI verifies this with "node scripts/check-licenses.mjs".

| File | sha256 |
| --- | --- |
| LICENSE | c73ab177a12e164148c0f7708ff9cd63317b38566bc905fbcc1297bc6420981b |
| NOTICE | 267943162b4dc38851b8a6854b0de1512ac79908bb9afe23032302fd39fe8f9e |
| LICENSE-DOCS | 8dc114eb5ddb78ad708ea4cd726216822df017e032b141262d5654b312cb0410 |

After changing LICENSE, NOTICE or LICENSE-DOCS, regenerate the package copies and update
this table; the gate compares the recorded hashes with the files on disk.

## Third-party components

Dependencies keep their own licenses and are not relicensed by this project; see
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). jszip is used under its MIT option (it
is offered as MIT OR GPL-3.0-or-later). buffers@0.1.1 publishes no license field; it is
whitelisted as an upstream gap (do not extract or redistribute it) and replacing it is a
P2 follow-up.

## Derived projects

Advisers applies a **limited derivative-project policy (policy A, decision of
2026-11-17, license names updated 2026-12-24)**: projects that are *direct derivatives*
of Advisers must preserve the same license model for the Advisers-derived parts.

- **In scope — direct derivative projects.** A project is a direct derivative if it
  depends on a published Advisers package (`advisers`, `advisers-core`,
  `advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes`,
  `dsh-advisers`, `advisers-link-*`), if its own source consumes or tracks an Advisers
  interface contract beyond an independent implementation (Pet Brief contract, CLI
  `--json` contract, MCP resources/tools, source schema, copied schemas/test
  vectors/fixtures), or if it copies or adapts Advisers code, templates or
  documentation. Those projects license the Advisers-derived software parts under
  **Apache-2.0** (retaining the NOTICE attribution) and the Advisers-derived
  documentation/data/design under **CC BY-NC-SA 4.0**.
- **Out of scope — independent DSH plugin compositions.** Plugin projects that run on
  DeepSeek Harness but do not depend on an Advisers package and do not copy or track
  Advisers code/contracts keep their own licenses (commonly Apache-2.0). This policy
  does not relicense them and does not ask them to adopt the Advisers licenses.
- **Deriving is not the same as implementing an interface.** Independently implementing
  a published interface remains free under boundary rule 3 above; copying the interface
  documentation itself still triggers CC BY-NC-SA 4.0.
- **Not retroactive.** A derived project's releases published before its migration keep
  the license in force at publication.

Current direct derivative projects are listed in
[docs/DERIVED-PROJECTS.md](docs/DERIVED-PROJECTS.md). The copy-ready guide, directory
checklist, migration steps and acceptance commands are in
[templates/DERIVED-PROJECT-LICENSING.md](templates/DERIVED-PROJECT-LICENSING.md).
Project channel: <https://github.com/PerryLink/advisers/issues>.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), section "Licensing of contributions". Contributions
are licensed to the project under the licenses above (Apache-2.0 for software,
CC BY-NC-SA 4.0 for documentation), and contributors additionally grant the project a
relicensing right so future license versions remain possible; sign off with
"git commit -s" (DCO 1.1).

## 中文摘要

Advisers 自 **0.8.0** 起（2026-12-24 生效）采用双许可模型：

- **软件采用 Apache License 2.0**（SPDX：`Apache-2.0`，OSI 认证的开源许可；全文见
  LICENSE，署名与历史见 NOTICE）。商业使用（含为付费客户交付、营利组织内部使用）
  **无需另行取得商业授权**，但须遵守 Apache-2.0 的保留声明、附许可证文本与标注修改等
  义务；不得暗示 PerryLink 背书。
- **文档、评测数据与设计材料采用 CC BY-NC-SA 4.0**（SPDX：`CC-BY-NC-SA-4.0`；全文与
  署名模板见 LICENSE-DOCS）：须署名、非商业使用、相同方式共享。

历史版本保留原许可（不追溯）：`advisers` 0.0.1 至 0.1.0-preview.4 为 MIT；
0.2.0-preview.71 为 Apache-2.0；0.2.0 至 0.7.x 为 PolyForm Noncommercial 1.0.0（软件）
与 CC BY-NC-SA 4.0（文档/数据/设计）；0.8.0 及以后软件为 Apache-2.0。详见 NOTICE 与
本文件的历史表。用户用模板生成的交付物（DOCX/XLSX/PPTX 等）归用户所有，可含商业用途。
