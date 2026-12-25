# advisers-office

Office artifact builders for **Advisers**. The model writes a small JSON spec;
this package produces a real, editable file:

| Builder | Output |
|---|---|
| `buildDocx(spec)` | Word `.docx` (title, headings, paragraphs, bullets, tables) |
| `buildXlsx(spec)` | Excel `.xlsx` (columns, rows, number formats, frozen header, formulas) |
| `buildPptx(spec)` | PowerPoint `.pptx` (cover, bullets, tables, speaker notes) |
| `buildMermaid(spec)` | Mermaid source (`flowchart`, `mindmap`, `gantt`) |
| `buildDrawio(spec)` | draw.io / diagrams.net XML (editable Visio alternative) |
| `buildXmind(spec)` | XMind mind map (`.xmind`; minimal XMind 2020+ file, no styling) |
| `validateOffice(buffer, kind)` | ZIP/OOXML sanity check |
| `containsText(buffer, text)` | assert that the text made it into the package |

## Example

```ts
import { buildDocx, validateOffice } from 'advisers-office'

const buffer = await buildDocx({
  title: 'Q4 预算说明',
  sections: [
    { heading: '结论', paragraphs: ['预算整体可控。'] },
    { heading: '明细', table: { headers: ['项目', '金额'], rows: [['市场', '120']] } },
  ],
})

const check = await validateOffice(buffer, 'docx')
```

## CLI

```sh
# stable channel: advisers@latest / advisers-office@latest (0.8.0, published 2026-12-25)
# pre-release channel: advisers@next / advisers-office@next (0.8.0, same as latest since 2026-12-25)
npm i -g advisers@latest advisers-office@latest
advisers office docx spec.json out.docx
advisers office xlsx spec.json out.xlsx
advisers office pptx spec.json out.pptx
advisers office mermaid spec.json out.mmd
advisers office drawio spec.json out.drawio
```

All builders are deterministic; no macros, no external links, no remote
templates. CJK fonts default to Microsoft YaHei, with a system fallback.

## Status

`0.8.0` is the current lockstep release (2026-12-25). It moves all software to Apache-2.0 and TOS v2026.12.1; the 0.7.0 delivery-acceptance
receipt-manifest feature and full Chinese error hints live in `advisers`, not in
this builder package; the 0.6.0 features (handoff, delivery acceptance, CSV
migration, encrypted bundles, offline receipt `verify.html`, disclosure listing)
also live in `advisers`. The root overrides pin `unzipper@0.12.5` and `ws@8.23.0` (the
Excel/office regression suite passes with them). This package's builder surface is
unchanged from 0.3.2: DOCX/XLSX/PPTX/Mermaid/draw.io/XMind builders, 7 templates,
`readOffice`/`editOffice`/`verifyOffice`, deterministic quote/proposal templates
in the CLI, and the recalc subprocess environment allowlist. `0.5.3` was a
metadata-only patch on 0.5.2; `0.5.2` added fail-closed safety backups and
`sync pull --json` in `advisers`. Structural verification only (no
Word/WPS/LibreOffice application layer in this package).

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
