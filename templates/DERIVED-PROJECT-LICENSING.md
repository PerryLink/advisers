# Derived Project Licensing Guide (Advisers two-license policy)

This guide is for projects that directly derive from Advisers: projects that depend on
an Advisers package, track an Advisers interface contract in their own source, or
copy/adapt Advisers code, templates or documentation. It is a checklist and copy-ready
text, **not legal advice**; have a qualified legal professional (or your own counsel)
review it before publishing. Since 0.8.0 (2026-12-24) Advisers software is **Apache-2.0**
(open source, OSI-approved) and documentation/data/design are **CC BY-NC-SA 4.0**; prior
releases keep their original licenses.

## 0. Scope: policy A (decision of 2026-11-17; license names updated 2026-12-24)

Advisers applies a **limited derivative policy**: only projects that are *direct
derivatives* of Advisers must preserve the Advisers two-license model for the derived
parts. Everything else keeps the licence it already has.

### 0.1 In scope: direct derivative projects

A project is a direct derivative if **any** of the following is true:

1. **Package dependency** — it declares a dependency on a published Advisers package:
   `advisers`, `advisers-core`, `advisers-office`, `advisers-policy-strict`,
   `advisers-bridge-hermes`, `dsh-advisers`, `advisers-link-email` or
   `advisers-link-feishu` (in a package manifest, lockfile, bundle or vendored copy).
2. **Contract consumption** — its own source consumes or tracks an Advisers interface
   contract in a way that goes beyond an independent implementation: the Pet Brief
   contract, the CLI `--json` contract, the MCP resources/tools contract, the source
   schema, or copied schemas/test vectors/fixtures of those contracts.
3. **Code or document copying** — it copies or adapts Advisers source code, scripts,
   templates, documentation, evaluation data or design material into the project.

When a project mixes Advisers-derived parts with unrelated parts, the Advisers-derived
parts follow this guide; the unrelated parts keep their own licences and copyright
holders.

### 0.2 Out of scope: independent DSH plugin compositions

Independent DeepSeek Harness (DSH) plugin projects — plugins that run on DSH but do not
depend on an Advisers package, do not track an Advisers contract in their source, and do
not copy Advisers code or docs — are **not** covered by this policy. They keep their
own licences (commonly Apache-2.0, MIT or another licence chosen by their authors).
Policy A does **not** relicense them and does not ask them to adopt the Advisers
licences.

Also out of scope:

- third-party policy packs, DLC and Link providers, which stay under their publisher's
  licence;
- a project that only independently implements a published Advisers interface (see
  LICENSING.md boundary rule 3). Copying the interface documentation itself still
  follows CC BY-NC-SA 4.0.

If you are unsure which side a project is on, record the facts and decision in the
project's own issue/commit before publishing, and ask at
<https://github.com/PerryLink/advisers/issues>.

### 0.3 What migration does and does not mean

- Upstream files keep their upstream licences. You may licence **your own original
  additions** separately, but that does not change the upstream licence or its notice
  conditions.
- Migration is **not retroactive**. Releases published before your migration remain under
  the licence in force when they were published; already-granted rights stay irrevocable.
- Migration is a licensing change, not a lawyer-approval claim. Do not describe the
  project as "approved", "cleared" or "compliant" unless that is separately true.

## 1. Policy to inherit

Advisers uses a two-license model:

| Scope | License | SPDX |
| --- | --- | --- |
| Software (source, scripts, workflows, package manifests, files shipped in tarballs) | Apache License 2.0 | Apache-2.0 |
| Documentation, evaluation data, design materials (and project art, if any) | CC BY-NC-SA 4.0 | CC-BY-NC-SA-4.0 |

A direct derivative should keep the same split. The software is open source under
Apache-2.0 (retain notices, include the licence, state changes); documentation
adaptations must be shared under CC BY-NC-SA 4.0 (or a compatible licence) with
attribution and without extra restrictions.

## 2. Software files

1. Copy the official Apache License 2.0 text **verbatim** into `LICENSE`:
   <https://www.apache.org/licenses/LICENSE-2.0> (plain text:
   <https://www.apache.org/licenses/LICENSE-2.0.txt>). If the project is a fork of an
   Advisers 0.8.0+ release, the upstream `LICENSE` is already the official text.
2. Set `"license": "Apache-2.0"` in every package manifest (including workspace
   packages). Use `CC-BY-NC-SA-4.0` only for documentation-only packages that are
   published separately.
3. Create `NOTICE` with the copyright line, project URL, the Apache-2.0 software licence,
   both licence names, upstream provenance and the non-retroactive history. Keep any
   upstream NOTICE attribution.
4. Ship `LICENSE`, `NOTICE` and `THIRD-PARTY-NOTICES.md` in every tarball / installer /
   distribution (files allowlist and installer resources) and list them in package
   metadata where applicable.
5. If you modify upstream code, keep the copyright and attribution notices, include the
   Apache-2.0 text, and state that the work is modified in a changelog or NOTICE. Keep
   package copies of `LICENSE` and `NOTICE` byte-identical to the root copies.

Example NOTICE skeleton:

```text
<Project name>
Copyright <year> <copyright holder>
<project URL>

Software: Apache License 2.0 (SPDX: Apache-2.0). Terms: LICENSE in this distribution,
or https://www.apache.org/licenses/LICENSE-2.0

Documentation, evaluation data and design materials: CC BY-NC-SA 4.0
https://creativecommons.org/licenses/by-nc-sa/4.0/ (see LICENSE-DOCS).

Upstream provenance: this project is derived from Advisers
(https://github.com/PerryLink/advisers). Upstream releases published before the licence
change keep their original licenses (MIT; Apache-2.0 for advisers@0.2.0-preview.71;
PolyForm Noncommercial 1.0.0 for 0.2.0 through 0.7.x); this project does not relicense
them. See the upstream NOTICE.

Software is open source under Apache-2.0: commercial use, including paid client work,
is permitted without a separate commercial licence. Documentation remains
noncommercial under CC BY-NC-SA 4.0.
```

## 3. Documentation, data and design files

1. Put the CC BY-NC-SA 4.0 legal code in `LICENSE-DOCS` and state its scope in the file
   header. Canonical text:
   <https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode.en>.
2. Keep the attribution: author/copyright line, licence name, canonical URL, the project
   URI, a modification note, and the access date.
3. Share adaptations under CC BY-NC-SA 4.0 (or a compatible licence) and add no extra
   restrictions. The licence covers copyright and, where applicable, database rights.
4. Never put real personal information into evaluation corpora or example data.
5. **Output exception**: deliverables you produce *with* the templates (DOCX/XLSX/PPTX
   and similar output documents) remain yours to use and distribute, including
   commercially; the NC/SA conditions of CC BY-NC-SA 4.0 do not apply to your output
   documents. This exception does not allow redistributing the templates themselves as
   templates, and does not change the software licence.
6. Projects that ship original art/setting material may keep the Advisers-style split of
   `LICENSE-ART` (CC BY-NC-SA 4.0 for art and setting text) in addition to
   `LICENSE-DOCS`; if the project has no separate art, say so in the NOTICE.

Attribution template:

```text
<Project> documentation (c) <year> <copyright holder>, CC BY-NC-SA 4.0,
<project URL> (accessed YYYY-MM-DD); changes: <none / describe>.
```

## 4. Required directory and metadata checklist

Every direct derivative project must carry all of the following.

| # | Item | Path / field | Must contain |
| --- | --- | --- | --- |
| 1 | Software licence text | `LICENSE` | Full official Apache License 2.0 text (title, URL, terms); no PolyForm language as the current licence |
| 2 | Documentation licence text | `LICENSE-DOCS` | CC BY-NC-SA 4.0 legal code (title + canonical URL) |
| 3 | Notice | `NOTICE` | Copyright, project URL, both licence names, upstream provenance, non-retroactive history, Apache attribution |
| 4 | Third-party notices | `THIRD-PARTY-NOTICES.md` | Generated from the production dependency closure; no GPL/AGPL-only dependency; ships in every tarball |
| 5 | Manifest licence fields | `package.json` `"license"` (every package) | `Apache-2.0`; `CC-BY-NC-SA-4.0` only for separate documentation packages |
| 6 | README declaration | `README.md` / `README-zh.md` | Two-licence split (Apache-2.0 software / CC BY-NC-SA 4.0 docs), historical licence mapping, links to LICENSE, NOTICE, LICENSING |
| 7 | Changelog note | `CHANGELOG.md` | Entry for the licence change: effective date/version, not retroactive |
| 8 | Package copies | `packages/*/LICENSE`, `packages/*/NOTICE` | Byte-identical to the root copies; listed in `files` allowlist |
| 9 | Art licence (if art ships) | `LICENSE-ART` | CC BY-NC-SA 4.0 for art/setting material; scope and attribution template |

## 5. Migration steps

1. **Classify the project** against §0.1/§0.2 and record the decision (issue + commit
   message + date) in the project's own history.
2. **Pick an effective version/date.** The migration applies to releases published at or
   after that version; do not relicense already-published releases.
3. **Copy the texts verbatim** into `LICENSE` and `LICENSE-DOCS`; verify their sha256
   against the upstream table in
   <https://github.com/PerryLink/advisers/blob/main/LICENSING.md>.
4. **Update every manifest** (`license` field, `files` allowlist) and add package-level
   copies of `LICENSE`/`NOTICE` if the project publishes packages.
5. **Write `NOTICE`** from the skeleton above; state upstream provenance and the
   non-retroactive mapping explicitly.
6. **Update the READMEs** (licence matrix, Apache-2.0/CC BY-NC-SA 4.0 statement) and add
   the changelog entry.
7. **Generate `THIRD-PARTY-NOTICES.md`** from the production dependency closure and check
   for copyleft; audit any dependency without a licence field.
8. **Verify distributions**: every npm tarball, installer and portable bundle ships the
   licence files (and, where the project has art, `LICENSE-ART` and the credits file).
9. **Run the checks in §6 in CI** before publishing, and keep them running for later
   releases.

## 6. Acceptance commands

Portable checks (POSIX shell; adapt paths on Windows). Run them in the project root.

```sh
# 1. Software licence: official Apache License 2.0 text.
grep -F 'Apache License' LICENSE
grep -F 'Version 2.0' LICENSE

# 2. Byte-identical to the upstream Advisers LICENSE (hash from Advisers LICENSING.md).
printf '%s  %s
' 'c73ab177a12e164148c0f7708ff9cd63317b38566bc905fbcc1297bc6420981b' LICENSE | sha256sum -c -

# 3. Documentation licence text.
grep -F 'Attribution-NonCommercial-ShareAlike 4.0 International' LICENSE-DOCS
grep -F 'https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode.en' LICENSE-DOCS

# 4. Manifest licence field (run from each published package directory too).
node -e "const p=require('./package.json'); if(p.license!=='Apache-2.0'){console.error('bad license: '+p.license);process.exit(1)}; console.log('OK', p.license)"

# 5. README declaration.
grep -F 'Apache-2.0' README.md
grep -F 'CC BY-NC-SA 4.0' README.md

# 6. Tarball ships the required files (npm 10+; adjust for older npm output shapes).
npm pack --dry-run --json > /tmp/pack.json
node -e "const raw=require('/tmp/pack.json');const files=(Array.isArray(raw)?raw:[raw]).flatMap(x=>x.files.map(f=>f.path));for(const r of ['LICENSE','NOTICE','THIRD-PARTY-NOTICES.md']){if(!files.includes(r)){console.error('missing '+r);process.exit(1)}};console.log('OK tarball files')"
```

If the project copies Advisers' check scripts, adapt the package list first, then run
`node scripts/check-licenses.mjs` and the licence assertions in
`node scripts/check-docs.mjs`; they are the same gates Advisers runs in CI.

## 7. What you must not do

- Do not add licence restrictions to Apache-2.0 software beyond the Apache-2.0 terms;
  do not relicense upstream parts under different terms.
- **Documentation:** adaptations must be shared under CC BY-NC-SA 4.0 (or a compatible
  licence) with attribution, and no extra restrictions may be added.
- Do not strip `NOTICE`, `LICENSE` or `LICENSE-DOCS` from distributions, or remove
  upstream copyright/attribution notices.
- Do not assume an upstream version's licence changed retroactively. The 0.0.0-stage
  placeholder packages published without a licence field remain unusable; do not treat
  them as a licence grant.
- Do not use the "Advisers" or "PerryLink" names, logos or other marks as your own. The
  licences do not grant trademark or endorsement rights; forks must be clearly marked as
  unaffiliated or renamed.
- Do not claim the migration was lawyer-approved unless a qualified legal professional
  reviewed it; if you rely on self-review, say so in your release notes.

## 8. Commercial use

Apache-2.0 permits commercial use of the software, including paid client work, without
a separate commercial licence. Keep the licence and attribution notices. Documentation
and art remain noncommercial under CC BY-NC-SA 4.0. Optional paid services offered by
the upstream project are independent of the software licence. Licensing questions:
<https://github.com/PerryLink/advisers/issues>.

## 9. Pre-release checklist

- [ ] The project was classified as a direct derivative and the decision was recorded.
- [ ] `LICENSE` is the full official Apache License 2.0 text (title, URL, terms present).
- [ ] `LICENSE` sha256 matches the upstream Advisers `LICENSE` hash recorded in
      Advisers LICENSING.md.
- [ ] `NOTICE` exists, contains both licence names, attribution, provenance and the
      not-retroactive note; it ships in every tarball.
- [ ] Every `package.json` has `"license": "Apache-2.0"` (documentation-only packages
      may use `CC-BY-NC-SA-4.0`).
- [ ] `LICENSE-DOCS` exists and contains the CC BY-NC-SA 4.0 title and canonical URL.
- [ ] README license section states the two-licence split, lists the historical licence
      mapping and links LICENSING/NOTICE.
- [ ] CHANGELOG has the licence-change entry with the effective version and the
      not-retroactive note.
- [ ] Package `LICENSE`/`NOTICE` files are byte-identical to the root copies.
- [ ] `THIRD-PARTY-NOTICES.md` is generated from the production dependency closure and
      ships in every tarball; no GPL/AGPL-only dependency slipped in.
- [ ] `npm pack --dry-run --json` lists `LICENSE`, `NOTICE` and
      `THIRD-PARTY-NOTICES.md`.
- [ ] Upstream NOTICE and provenance are preserved; modifications are noted.
- [ ] The texts were reviewed by a qualified legal professional or your own counsel; if
      you rely on self-review, the release notes say so.
- [ ] A project that is only an independent DSH plugin composition was **not** migrated
      by mistake (it keeps its own licence).

## 10. Reuse the gates

Advisers ships two gates you can copy and adapt: `scripts/check-licenses.mjs` (SPDX
fields, byte-identical licence files, dependency copyleft audit and generated
third-party notices) and the licence assertions in `scripts/check-docs.mjs` (docs and
README claims). Both are written for Advisers' own package list, so adapt the lists and
hashes before using them. Run them in CI before publishing.

## 中文要点（方案 A）

- **适用范围**：只有 **直接衍生项目**（依赖 Advisers 发布包 / 在自身源码中消费 Pet
  Brief、CLI `--json`、MCP、source schema 等契约 / 复制或改编 Advisers 代码与文档）
  须为衍生部分保留 Advisers 双许可；**独立 DSH 插件组合保持各自原许可**（常见
  Apache-2.0），本政策不要求也不触发其迁移。
- **许可拆分**：自 0.8.0 起软件用 **Apache License 2.0 全文**（LICENSE），商业使用
  无需另行授权，须保留版权/许可/署名声明、随附许可证文本并标注修改；文档/数据/设计
  （及原创建材）用 **CC BY-NC-SA 4.0**（LICENSE-DOCS），保留署名、许可链接与修改说明，
  改编须同许可分享、不得附加额外限制。
- **清单**：LICENSE / LICENSE-DOCS / NOTICE / THIRD-PARTY-NOTICES.md /
  package.json license / README 声明 / CHANGELOG 非追溯说明；有独立美术时另加 LICENSE-ART。
- **不追溯**：迁移只对生效版本之后的发布生效；此前的发布保留原许可，已授予权利不可撤销；
  上游代码文件保持上游许可。
- **不得**：剥离 NOTICE/LICENSE/LICENSE-DOCS；凭“上游版本许可变了”追溯已发布版本；
  使用 Advisers/PerryLink 名称与标识暗示背书；把迁移说成已经过律师批准。
- **商业使用**：Apache-2.0 允许商业使用（含付费客户交付），无需另行取得上游商业授权；
  文档与美术材料仍为非商业 CC BY-NC-SA 4.0。
- **验收**：先跑第 6 节可移植检查；复制 Advisers 门禁时先改包清单与 hash，再跑
  `node scripts/check-licenses.mjs` 与 check-docs 的许可断言。正式对外前由合格法律
  专业人士或你方律师复核；若自行复核，须在发布说明中如实说明。
