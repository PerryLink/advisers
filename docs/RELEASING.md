# Releasing Advisers

This is the operational release checklist for the Advisers monorepo. It exists
because 0.3.0 was published before its final documentation commit, which shipped
release-candidate README text in the npm tarballs, recorded `refs/heads/main` in
the provenance and left the `v0.3.0` tag pointing at a tree that was not the
published tree. 0.3.1 corrected that by committing the docs first and publishing
from `refs/tags/v0.3.1`. Never repeat the 0.3.0 order.

**0.4.0 (published 2026-11-21) followed the corrected order** — docs first, main
push, CI green, annotated `v0.4.0` tag, tag-ref dispatch, then the post-publish
`verify-release` check and the Windows portable ZIP — and is the reference release
for the 0.4 line (see §13). **0.4.1 (published 2026-11-21)** is the same-day
follow-up patch and followed the identical order; its §13 record is complete.
**0.4.2 (published 2026-11-22)** is the patch-release follow-up; it followed the same
order and its §13 record is complete. **0.4.3 (published 2026-11-22)** is the follow-up patch
and follows the identical order; its §13 record is complete. **0.5.0 (published
2026-11-22)** is a feature release that follows the identical order; its §13 record
was completed after the publish. **0.5.1 (published 2026-11-24)** is the follow-up
patch on the 0.5.0 tree (schema v23 single jump, read-only mail follow-up,
release-level quality evidence, bundle exit drill/digest expectation and
context-pack issuance audit); its §13 record is complete (tag object, publish run
45439065673, verification and asset hashes). **0.5.3 (published 2026-12-15)** is the
release-metadata/documentation patch on 0.5.2 and follows the same order; its §13
record is complete. **0.6.0 (published 2026-12-15)** is the feature + safety release on
0.5.3 and follows the same order; its §13 record is complete. **0.7.0 (published
2026-12-16)** is the additive feature release on 0.6.0 (receipt-pack delivery
acceptance and full Chinese error hints) and follows the same order; its §13
record is complete. One runbook
detail is easy to get wrong: the portable ZIP is assembled **after** the npm publish
from the published tarballs, because
`pack-portable.mjs` installs `advisers@<version>` and `advisers-office@<version>`
from the registry.

Audience: the repository owner / release operator. Agents may prepare a release
(version bump, docs, gates, commit, tag) but **must not publish, unpublish,
deprecate, move a tag or edit a GitHub Release without explicit owner approval**.

## 0. Non-negotiables

1. **Docs first, then tag.** The release tree must already contain the
   published-status README/CHANGELOG. `node scripts/check-docs.mjs` rejects a
   current version described as a release candidate or unpublished (EN/ZH,
   including the package READMEs and the CHANGELOG `Status:` line), and
   `check-release.mjs --require-tag` requires the tag commit to be HEAD.
2. **The tag ref is the publish ref, and the workflow enforces it.**
   `publish.yml` fails unless `GITHUB_REF == refs/tags/v<version>` and HEAD is
   that tag commit; `release.mjs --provenance --publish` fails closed outside
   `refs/tags/v<version>`. Publishing from `main` (even a main that points at
   the tag commit) records `refs/heads/main` in the SLSA provenance — the exact
   0.3.0 defect. `verify-release` requires the build ref to be
   `refs/tags/v<version>`.
3. **Tag is immutable.** Never move or re-create a published `v*` tag. A bad
   release is superseded by a new version, not repaired in place. Record both
   `git rev-parse vX.Y.Z` (tag object) and `vX.Y.Z^{commit}` before dispatch;
   `check-release --require-tag` prints them, and `verify-release` checks the
   registry `gitHead` against the tag commit.
4. **No long-lived npm token in CI.** Trusted Publishing uses OIDC; the publish
   job refuses `NPM_TOKEN`. Local release scripts may use a token only for
   read-only verification; `npm unpublish` always needs the owner's 2FA and is
   normally the wrong fix.
5. **Verify the registry, not the workflow log.** After publishing, check
   registry metadata, tarball hashes, attestations (including the build ref),
   SBOM and a clean-prefix install.
6. **Do not claim "no contract changes" when `contracts/` changed.** 0.3.1
   added the `dsh-famling` entry to `contracts/CONSUMERS.json`; the release
   notes must say which contract artifacts changed rather than reuse the phrase.

## 1. Choose the version

- Patch/minor per semver; never reuse a published number. The release-metadata
  patch 0.3.1 is the only exception in history. The 0.4 line shipped as one
  feature release, **0.4.0** (2026-11-21), followed the same day by the **0.4.1**
  follow-up patch; later fixes are 0.4.x patch releases, and the next feature line
  is 0.5.
- All eight workspace packages are lockstep; six are published
  (`advisers`, `advisers-core`, `advisers-office`, `advisers-policy-strict`,
  `advisers-bridge-hermes`, `dsh-advisers`), two link packages stay private but
  version-locked.
- Freeze code before touching versions. The release commit must contain the
  final docs, CHANGELOG and version constants.
- **A release that adds a schema migration is a compatibility event**, not only a
  version bump: state the `SCHEMA_VERSION`, the one-way rule (older binaries fail
  with `E_SCHEMA_NEWER`), the pre-migration copy name (`state.db.before-migrate-v*`)
  and the restore/export→import rollback in CHANGELOG/README/QUICKSTART. 0.4.0
  added v22 (KB/mail/money) in one transactional step; a downgrade is a restore,
  never a reverse migration.

## 2. Version bump and contract artifacts

```sh
ADVISERS_VERSION_ALLOW_DIRTY=1 node scripts/set-version.mjs --version X.Y.Z
pnpm install --lockfile-only
pnpm install --frozen-lockfile
node scripts/check-licenses.mjs --write   # only the per-package notice version line
```

Then update every current-version reference: `CHANGELOG.md` (top section),
`README.md`, `README-zh.md`, the package READMEs, and the status headers in
`docs/ARCHITECTURE.md`, `docs/QUICKSTART.md`, `docs/PERFORMANCE.md`,
`docs/MCP.md`, `docs/SECURITY.md`, `docs/SBOM.md`, `docs/EVAL.md`,
`docs/CONTRACTS.md`, `docs/RELEASING.md`, `docs/CLI-JSON.md`, `docs/REMINDERS.md`,
`docs/MCP.md`, `docs/DELIVERY-RECEIPT.md`, `eval/det/README.md` and `docs/PRIVACY.md`
when the data surface changes; the 0.4 line also added `docs/WINDOWS.md`,
`docs/KB.md`, `docs/TUI.md` and `docs/CLIENTS.md`. Historical sections keep their original
version numbers. The legal texts are versioned separately in
`packages/advisers/lib/tos/manifest.json`; `check-tos --release` compares them to
`docs/TOS.md`/`PRIVACY.md` and the packaged copies, so a legal revision is its
own release-gate step (0.4.0 shipped v2026.11.4, effective 2026-11-21).

If the release changes the machine contracts (MCP tools/resources, CLI JSON,
error registry, consumers):

- update `contracts/**` (`tools-v1.json`, `resources-v1.json`,
  `responses-v1.schema.json`, `versions-v1.json`, `CONSUMERS.json`,
  `cli/*`, vectors) and `docs/CONTRACTS.md`/`docs/MCP.md`/`docs/CLI-JSON.md`;
- regenerate the generated error artifacts with
  `node scripts/check-contracts.mjs --errors --update` when the registry
  changed;
- run `node scripts/check-contracts.mjs` (all checks, including the MCP probe)
  until green — CI and the publish gate both run it.

## 3. Full gate (local, on the exact release commit)

```sh
pnpm -r --if-present run build
pnpm -r --if-present run typecheck
pnpm -r test
node scripts/check-js.mjs
node scripts/fault-injection.mjs
node scripts/pack-smoke.mjs
node scripts/check-docs.mjs
node scripts/check-docs.mjs --self-test
node scripts/check-release.mjs          # lockstep/pins; tag checks run after tagging (§4)
node scripts/check-licenses.mjs
node scripts/check-tos.mjs --release
node scripts/check-deps.mjs
node scripts/security-suite.mjs
node scripts/check-contracts.mjs
node scripts/check-provenance.mjs --self-test
node scripts/portable-zip.mjs --self-test
node scripts/pack-portable.mjs --self-test
pnpm eval:det
node eval/evidence.mjs                 # release-grade evidence on this pre-tag commit; see QUALITY.md §4
node scripts/check-eval-report.mjs --release eval/results/release-evidence
node scripts/check-release.mjs --eval-evidence eval/results/release-evidence
pnpm run sbom && pnpm run check:sbom
```

All must pass on the exact commit you are about to tag. Also confirm the working
tree is clean (`git status --short` prints nothing).

Note: the **publish workflow gate runs a subset** of this list (install, build,
typecheck, test, pack-smoke, check-js, check-docs, check-release, contracts,
SBOM, licenses, TOS, security, office, deps (warn)). It is not a substitute for
this local list; `eval:det`, `fault-injection` and the portable-bundle self-tests
stay local/CI only unless added there. CI also has a **blocking** `windows-full`
job (Node 22.16 and 24) in 0.4.0, green on `main` after the POSIX-fixture fixes;
`windows-smoke` must stay green too. The real-machine Windows checklist is in
[docs/WINDOWS.md](WINDOWS.md) §8.

## 4. Commit, push main, wait for CI, tag

```sh
git add -A
git commit -m "release: Advisers X.Y.Z"
git push github-direct main        # origin/gitee/gitcode mirrors as configured
# wait until the ci workflow is green on this commit (Linux 22.16/24 + windows-smoke)
git tag -a vX.Y.Z -m "Advisers X.Y.Z"
git rev-parse vX.Y.Z               # tag object SHA: record it
git rev-parse vX.Y.Z^{commit}      # release commit SHA: record it
node scripts/check-release.mjs --stable --require-tag --eval-evidence eval/results/release-evidence
                                                       # tag == HEAD, annotated, evidence commit == HEAD
git push github-direct vX.Y.Z      # then the gitee/gitcode mirrors
```

CI runs on pushes to `main` (and pull requests), **not on tag pushes**, so the
order above matters: main push → CI green → annotated tag → record both SHAs →
push tag. Do not create the tag before the release commit, and do not commit
release content after the tag.

Note: `actions/checkout` materialises a tag-ref workflow checkout as a
lightweight local ref, so `check-release --require-tag` skips the
annotated-tag assertion under `GITHUB_ACTIONS=true` (it still checks tag commit
== HEAD). The annotated-tag evidence is captured locally in step 4 and stays
verifiable through the remote tag object SHA recorded above.

## 5. Dispatch `publish.yml` from the tag ref

GitHub UI: Actions → `release-gate` → Run workflow, and choose the tag in
"Use workflow from". If the tag is not offered, use the CLI:

```sh
gh workflow run release-gate --ref vX.Y.Z \
  -f release_tag=latest -f confirm=yes -f stage=no -f publish=yes
```

Inputs (both jobs enforce `GITHUB_REF == refs/tags/v<version>`):

- `release_tag`: `latest` (or `next` for the pre-release channel)
- `confirm`: `yes`
- `stage`: `no` for the owner-authorized direct OIDC publish path; `yes` only
  when the owner wants staged packages for manual `npm stage approve`
- `publish`: `yes` for direct publish (validates a Pending-validation Trusted
  Publisher); leave `no` for the staged path

The `gate` job re-runs the release gates on the tag tree and never publishes.
The OIDC publish runs `node scripts/release.mjs --provenance --publish` and
fails closed if `NPM_TOKEN` is present or the workflow ref is not the tag. After
each `npm publish` the script now re-reads the registry and fails closed if the
version is not visible within the propagation window (npm can exit 0 without
publishing when a Trusted Publisher is misconfigured or stage-only).
Staged path: `confirm=yes, stage=yes, publish=no`; the owner then runs
`npm stage approve <stage-id>` with their own OTP. Never claim a staged release
is published until the registry shows it.

## 6. Post-publish verification

```sh
# 1) registry state for all six packages
for p in advisers advisers-core advisers-office advisers-policy-strict \
         advisers-bridge-hermes dsh-advisers; do
  curl -s "https://registry.npmjs.org/-/package/$p/dist-tags"
  curl -s "https://registry.npmjs.org/$p/X.Y.Z" | jq '{version, deprecated, dist}'
done

# 2) provenance, standalone (requires the build ref by default)
node scripts/check-provenance.mjs --version X.Y.Z \
  --expected-ref refs/tags/vX.Y.Z

# 3) tag / registry gitHead / tarball / attestations / build ref / SBOM / clean install
node scripts/verify-release.mjs --version X.Y.Z --tag latest \
  --sbom artifacts/sbom.cdx.json --require-sbom
```

Record the actual `verify-release` check count and the tag object SHA in the
release evidence / CHANGELOG note (0.3.1's 222-check claim came from the 0.3.0
tree; every release needs its own run). Verify the GitHub Release assets:

- `sbom-X.Y.Z.cdx.json` sha256 equals the local `artifacts/sbom.cdx.json`;
- `SHA256SUMS-X.Y.Z.txt` lists exactly the six tarballs and every sha256 matches
  a freshly downloaded registry tarball;
- the release body states the version, the provenance tag ref, the known limits,
  and which contract artifacts changed.

```sh
gh release create vX.Y.Z --verify-tag \
  --title "Advisers X.Y.Z" --notes-file release-notes.md \
  artifacts/sbom.cdx.json#sbom-X.Y.Z.cdx.json \
  artifacts/SHA256SUMS-X.Y.Z.txt#SHA256SUMS-X.Y.Z.txt
```

### 6.1 Windows portable ZIP (build after the npm publish succeeds)

The ZIP is the **offline channel**, not a second official channel, and it is
assembled from the **published** tarballs: `pack-portable.mjs` resolves
`advisers@<version>` and `advisers-office@<version>` from the registry, so it must
run after step 6's registry checks, never from an unpublished source tree.
Consumer/verification docs: [docs/WINDOWS.md](WINDOWS.md) §3.4 and §8.

Release path (Windows x64 machine with Node >= 22.16):

```powershell
# 1) install the two published packages into a fresh app tree
$app = Join-Path $env:TEMP "advisers-portable-X.Y.Z"
New-Item -ItemType Directory -Path $app -Force | Out-Null
npm install --omit=dev --no-audit --no-fund --prefix $app --registry=https://registry.npmjs.org advisers@X.Y.Z advisers-office@X.Y.Z

# 2) build and re-verify the deterministic ZIP + sidecar + portable SHA256SUMS
node scripts/pack-portable.mjs --payload $app --out-dir artifacts
node scripts/pack-portable.mjs --verify artifacts/advisers-X.Y.Z-win-x64.zip --smoke
```

- Output: `artifacts/advisers-X.Y.Z-win-x64.zip`, its `.sha256` sidecar and
  `artifacts/SHA256SUMS-X.Y.Z-portable.txt`. The verifier re-reads every ZIP
  entry (CRC-32), checks the required files/licenses/version and the native
  binaries' win32-x64 platform, then optionally runs the bundled CLI
  (`--smoke`).
- `--cross-install` on Linux resolves the win32-x64 optional dependencies for a
  **layout-only** check; a releasable artifact still requires the Windows smoke
  run.
- The ZIP contains no Node.js; the launcher fails with a clear message below
  Node 22.16. It is **not covered by npm provenance** and is not code-signed.
- Attach the ZIP and `SHA256SUMS-X.Y.Z-portable.txt` to the GitHub Release (and a
  GitHub artifact attestation when the operator can produce one):

```sh
gh release upload vX.Y.Z \
  artifacts/advisers-X.Y.Z-win-x64.zip \
  artifacts/SHA256SUMS-X.Y.Z-portable.txt
# when available: gh attestation verify artifacts/advisers-X.Y.Z-win-x64.zip --repo PerryLink/advisers
```

- `verify-release.mjs` does **not** check the ZIP (its scope is the npm
  tarballs/SBOM/provenance); the portable verifier above is the ZIP gate.
- Windows status at release time: `windows-smoke` and `windows-full` are both
  blocking and green on the release commit; the real-client record (docs/WINDOWS.md
  §8) must still be re-run manually, so do not describe the release as "fully
  Windows-verified" from CI alone.

## 7. dist-tags and deprecation (owner only)

```sh
npm dist-tag add advisers@X.Y.Z next --registry=https://registry.npmjs.org/
# repeat for the other five packages when a next channel is used
npm deprecate advisers@OLD "Superseded by X.Y.Z; use advisers@X.Y.Z." \
  --registry=https://registry.npmjs.org/
```

`dist-tag`/`deprecate` use the owner's npm credentials; `npm stage approve`
needs the owner's OTP; `npm unpublish` needs 2FA. Deprecation must point at the
replacement and must not claim the old version was removed.

- **Current registry state (checked 2026-12-19):** `latest` = `0.7.0` and
  `next` = `0.7.0` for all six packages. npm shows deprecation messages for
  **0.3.0–0.6.0** (0.3.0–0.5.0 from earlier releases; **0.5.1–0.6.0** added on
  2026-12-19 with `Superseded by 0.7.0; use <pkg>@0.7.0.`); `0.7.0` is not
  deprecated, and pre-0.3 previews remain un-deprecated by owner choice. Do not
  say "all old versions are un-deprecated".
- **Cleanup executed (2026-12-19):** with the rotated owner token
  (`npm whoami` = `perrylink`), `next` was moved to `0.7.0` on all six packages
  and 0.5.1–0.6.0 were deprecated with the per-package message above;
  `verify-release --version 0.7.0 --tag next --sbom artifacts/sbom.cdx.json
  --require-sbom` -> **228 checks PASS**. No `npm unpublish` and no workflow
  change was needed for these owner-credential actions.
- **OIDC dist-tag (evaluated 2026-12-16, not wired here):** npm Trusted Publishing
  has an opt-in **Allow npm dist-tag** permission (default off, independent of
  publishing; npm CLI ≥ 11.21.0 or 12.2.0+). The owner can enable it on the six
  existing `publish.yml` Trusted Publisher configs and approve a small
  `id-token: write` dist-tag job, or run the CLI in their own terminal. Check the
  runner's bundled npm version before relying on it (the publish workflow only
  targets CLI ≥ 11.15.0 for staging). This path was not added in 0.7.0.
- **OIDC deprecate (evaluated 2026-12-16):** not supported by npm trusted
  publishing; it needs owner credentials/OTP or an npm web action. Single-version
  deprecate only — deprecating the whole package would also mark the current
  version. A long-lived token is not recommended just for deprecation.
- **Credential state (2026-12-19):** the owner rotated the local npm token;
  `npm whoami --registry=https://registry.npmjs.org/` now returns `perrylink` and
  the `dist-tag`/`deprecate` writes succeeded. The token is read from the
  credential file per process and never echoed. Earlier 0.6.0/0.7.0 snapshots
  recorded HTTP 401; see the correction in the 0.6.0 record.

## 8. Other remotes

Gitee and GitCode are mirrors: push `main` and the annotated tag, then verify
with anonymous `git ls-remote <url> refs/heads/main refs/tags/vX.Y.Z` when the
mirror allows anonymous reads. If it does not (Gitee currently returns 403
anonymously), the owner confirms the refs manually; token reads must never echo
or store the token.

## 9. Failure handling

- **Wrong tarball/docs:** ship the next version. A published npm tarball cannot be
  replaced; `npm unpublish` needs the owner's 2FA.
- **Wrong provenance ref:** the release is installable but cannot claim tag-ref
  provenance. Record it honestly in the release notes and supersede it in the
  next version.
- **Partial publish:** do not retry blindly. Check which packages landed, keep
  the version consistent, and either finish the same version through the same
  tag-ref workflow or treat it as an incident and publish a superseding version.
- **Tag moved by mistake:** restore the tag to the original commit if it never
  published; if it published, leave history alone and document it.
- **Release body error:** the GitHub Release body is editable (owner can PATCH);
  npm tarballs are not. Correct the body, not the tag.

## 10. Automation matrix

| Step | Who |
|---|---|
| version bump, docs, CHANGELOG, contract artifacts | agent (lead reviews) |
| full local gate + test suite | agent |
| commit, annotated tag, record tag object/commit | agent (owner approval before push/tag) |
| push main/tag to GitHub/Gitee/GitCode | owner or agent with explicit approval |
| Trusted Publisher configuration on npmjs.com | **owner** |
| dispatch `publish.yml` | owner (or agent on explicit instruction) |
| `npm stage approve` (OTP) | **owner** |
| `npm dist-tag` | **owner** (owner credentials), or an owner-approved OIDC dist-tag job after the owner enables "Allow npm dist-tag" on the six Trusted Publishers |
| `npm deprecate` | **owner** (owner credentials/OTP or npm web; OIDC does not cover it as of 2026-12-16) |
| `npm unpublish` | **owner** (2FA) |
| GitHub Release create/edit + assets | owner (or agent on explicit instruction) |
| Windows portable ZIP build/verify + attach (after npm publish) | agent on a Windows release machine (owner reviews the assets) |
| registry/attestation/SBOM/hash verification | agent (read-only) |

## 11. Credentials

The only credential source is the owner's local, git-ignored token file. Read it
per process, never print or commit it, never paste it into a chat, an issue, a PR
body or a log. CI publishing uses GitHub OIDC only. As of 2026-12-16 the local
`NPM_TOKEN` fails `npm whoami` with HTTP 401 when presented; do not retry it
blindly or substitute a long-lived token for OIDC publishing.

## 12. Related checks and docs

- `node scripts/check-docs.mjs [--self-test]` — current-version advertising,
  release-state wording (release-candidate/unpublished claims attributed to the
  current version; EN/ZH; package READMEs; CHANGELOG `Status:`), license/TOS.
- `node scripts/check-release.mjs --stable --require-tag` — package lockstep,
  pins, version constants, tag exists, tag is annotated, tag object → commit,
  tag == HEAD.
- `node scripts/check-provenance.mjs [--expected-ref ...]` — attestation
  subject/repository/commit and the SLSA build ref (defaults to
  `refs/tags/v<version>`; `--allow-non-tag-provenance` only for historical
  audits). `verify-release.mjs` supplies the checked-out tag automatically.
- `node scripts/verify-release.mjs` — the post-publish gate: registry,
  tarballs, dist-tags, gitHead, provenance, SBOM, clean-prefix install/import.
  It does not check the Windows portable ZIP.
- `node scripts/portable-zip.mjs --self-test` / `node scripts/pack-portable.mjs
  --self-test` — the dependency-free ZIP codec and portable-bundle builder
  (no publish; output is gitignored `artifacts/`).
- `CONTRIBUTING.md` Releases section, `docs/SECURITY.md` §3–§4,
  `docs/SBOM.md`, `docs/WINDOWS.md` §3.4/§8.

## 13. Release records

A short factual record per release; keep it terse and do not turn it into a
changelog copy.

### 0.8.0 (2026-12-25)

- **Published:** npm `latest` = 0.8.0 for all six published packages; annotated tag
  `v0.8.0` (object `d6c636816bc0e3a9793ece6016c0d07d363df468`) -> commit
  `4d034af6d6b07fb956cd17beef76a40709f5a4a5`; OIDC release-gate run 51704873520
  (gate + trusted-publish-draft success), dispatched from `refs/tags/v0.8.0`.
  Release shape: software relicensed to **Apache-2.0** and **TOS v2026.12.1**;
  documentation/data/design remain CC BY-NC-SA 4.0. No schema change (still
  **v23**), no new network path and no new runtime dependency; MCP 8 tools /
  5 resources, DSH 6 tools.
- **Post-publish verification:** `verify-release --version 0.8.0 --tag latest
  --skip-install` -> **212 checks PASS** (2 skipped: no SBOM supplied, install
  smoke skipped); all six packages expose `0.8.0` as `latest` with SLSA
  provenance and `refs/tags/v0.8.0` as the build ref. `check-deps --strict` PASS
  with five reviewed whitelist entries; `check-licenses` 94 third-party packages.
- **Gate fixes during publication:** normalized LICENSE files to LF and recorded
  the LF SHA-256; finished Apache-2.0 updates in pack/verify scripts, runtime TOS
  notices and tests; made THIRD-PARTY-NOTICES platform-independent; whitelisted
  two domutils high advisories reachable only through the private link-email
  package; refreshed the TOS v2026.12.1 packaged copy and manifest after the
  Apache-2.0 Section 3/4 citation correction.
- **Artifacts:** no GitHub Release assets were built in this automated publish;
  registry tarballs, SLSA provenance and npm attestations were verified above.

### 0.7.0 (2026-12-16)

- **Published:** npm `latest` = 0.7.0 for the six published packages; tag `v0.7.0`,
  annotated object `2534c3e6a1988781507efb13aac8a89a416449b3` -> commit
  `bf8a9c91479b4b938793212ced7b1b46387a6c04`, published from `refs/tags/v0.7.0`
  (release-gate run 49724118553: gate + trusted-publish-draft success; main CI run
  49723017836 success on the release commit — Linux test 22.16/24, windows-smoke,
  blocking windows-full 22.16/24). `next` still points at 0.5.1 and 0.5.1–0.5.3
  remain un-deprecated (0.3.0–0.5.0 already carry deprecation notices); the local
  `NPM_TOKEN` returns HTTP 401 when presented via npmrc. Release shape: additive
  feature release on 0.6.0 — operator-recorded delivery acceptance in receipt packs
  (`manifest.deliveries[].acceptance`, README/receipt display,
  `acceptanceCount`), full Chinese fallback error hints (238/238), `verify.html`
  parity strengthening, additional CSV combination tests and the owner decision
  brief. No schema change (still **v23**), no new network path, no new runtime
  dependency; MCP 8 tools / 5 resources, DSH 6 tools; legal texts **v2026.11.4**.
  Owner decisions D1/D8/D10b/D2/D9/D13 and npm next/deprecation remain open; see
  [OWNER-DECISIONS.md](OWNER-DECISIONS.md) and
  [OWNER-DECISIONS-BRIEF.md](OWNER-DECISIONS-BRIEF.md).
- **Contracts:** no new error codes and no contract artifact changes; 238 codes,
  `check-contracts` PASS (90 checks). No frozen v1 envelope or existing read-model
  bytes changed.
- **Tests/evidence:** full `pnpm -r test` **1,926 tests / 0 fail** (advisers 1,738;
  core 84; office 43; dsh-advisers 45; link-feishu 8; link-email 5; bridge 2;
  policy-strict 1). Frozen evidence on clean `bf8a9c9`:
  `eval/results/release-evidence-0.7.0` — det 49/49 (367 checks, 0 network);
  KB 44 queries P@5 .9773, MRR@10 .9682, 2-char hit@5 .9167, no-hit FPR 0; mail
  dev 90 P/R/F1 .9863, due .9701, author 1.0, negFP .0455; held-out 30
  P/R/F1/due 1.0, negFP 0 (small n); model-contract 12/12, 0 sockets,
  autoConfirmed 0; `check-eval-report --release` 5/5; `check-release
  --eval-evidence --eval-commit bf8a9c9` PASS; `humanGold`=null.
- **Local gates:** check-docs, check-release `--stable --require-tag`, check-contracts,
  check-licenses (95 third-party packages), check-tos `--release` (v2026.11.4),
  check-js (113 production files), check-sbom (26 checks), check-deps `--strict`,
  security-suite, pack-smoke, verify-office, fault-injection 9 PASS, bundle-drill 12
  steps PASS, restore-drill PASS, host-smoke 41 PASS / 4 SKIP; docs/provenance/
  portable-zip/pack-portable self-tests PASS; `eval:det` 49/49.
- **Artifacts:** SBOM `sbom-0.7.0.cdx.json`
  (`29a39f04a37ea2974694cb383427d4a052970129749cffd4209997cb67978ee2`, 185,196 B);
  six-tarball `SHA256SUMS-0.7.0.txt`
  (`18e3a67f53df45ed5c613c2b6723ca56f784018eadb7b3f5230816a1c35f15d7`, 554 B; every
  downloaded registry tarball sha256 matched); Windows portable
  `advisers-0.7.0-win-x64.zip`
  (`6b4537029282626b423d995acec8114f9324a5b466bfd3b4744f0296e54f7b56`, 51,737,427 B,
  8,848 entries; built on Windows from the published tarballs and passed
  `pack-portable --verify --smoke` printing 0.7.0);
  `SHA256SUMS-0.7.0-portable.txt`
  (`a4f1eb395dd477e54b3c8f0f9b0da1e077703a7f380d150faff6051444a0cb2d`, 93 B);
  release-quality `quality-evidence-0.7.0.tar.gz`
  (`a9943308935aacd69d86412c934b6857b15fac38726003db1fe7a94320d1261d`, 25,268 B).
- **Verification:** `verify-release --version 0.7.0 --tag latest --sbom
  artifacts/sbom.cdx.json --require-sbom` -> **228 checks PASS**;
  `check-provenance --version 0.7.0 --expected-ref refs/tags/v0.7.0` -> **114
  checks, 1 skipped, PASS**. Mirrors: main and tag pushed and verified on GitHub,
  Gitee and GitCode (main `bf8a9c9`, tag object `2534c3e…49b3`).
- **Release notes/assets:** <https://github.com/PerryLink/advisers/releases/tag/v0.7.0>
  (id 484316286, published 2026-12-16T05:37:52Z) with the five assets above; the
  Release was created as a draft, all five assets were uploaded and verified, then
  it was published. The `v0.7.0` tree links §13 (no §14 drift); this record is
  the post-tag main docs commit.
- **Post-release npm cleanup (2026-12-19):** with the rotated owner npm token
  (`npm whoami` = `perrylink`), `next` was moved to `0.7.0` on all six packages
  and **0.5.1–0.6.0** were deprecated with `Superseded by 0.7.0; use
  <pkg>@0.7.0.` (`advisers`, `advisers-core`, `advisers-office`,
  `advisers-policy-strict`, `advisers-bridge-hermes`, `dsh-advisers`; 0.3.0–0.5.0
  were already deprecated, 0.7.0 remains un-deprecated). `verify-release
  --version 0.7.0 --tag next --sbom artifacts/sbom.cdx.json --require-sbom` ->
  **228 checks PASS**. No unpublish; no workflow change was needed.
- **Release-hygiene correction (2026-12-19):** the root-workspace compat commit
  `7cecdef` (root `0.0.4`, nested packages still `0.7.0`) created GitHub Release
  `v0.0.4` without marking it prerelease, so `releases/latest` pointed at
  `v0.0.4`. `v0.0.4` is now `prerelease=true` with a body clarifying that it is a
  private workspace checkpoint; `releases/latest` is `v0.7.0` again. Workspace
  checkpoint tags `v0.0.x` must always be marked prerelease (as v0.0.1–v0.0.3
  are), never published as a non-prerelease product release.
- **Workspace checkpoint `v0.0.5` (2026-12-19):** root workspace version bumped to
  `0.0.5`; tag `v0.0.5` and GitHub Release `v0.0.5` are marked **prerelease**
  (`releases/latest` remains `v0.7.0`); includes `6736b22` (CSV fail-closed) and
  `7586cbf` (docs/npm cleanup); nested packages remain `0.7.0`, no npm publish.

### 0.6.0 (2026-12-15)

- **Published:** npm `latest` = 0.6.0 for the six published packages; tag `v0.6.0`,
  annotated object `882f172ba3f33a1eb55c368029d9c51fb0440298` -> commit
  `81cdcd62c7d4e6cc280fcd66dcf3e6a1e36a1132`, published from `refs/tags/v0.6.0`
  (release-gate run 49536952852: gate + trusted-publish-draft success). `next` still
  points at 0.5.1 and 0.5.1–0.5.3 remain un-deprecated (0.5.0 and earlier already
  carry deprecation notices): the local `NPM_TOKEN` is rejected (HTTP 401 when
  presented via npmrc); both remain owner credential actions. Release shape:
  feature + safety release on 0.5.3 — local handoff, delivery acceptance, CSV
  migration, disclosure listing, offline receipt `verify.html`, opt-in encrypted
  bundles, `mcp print-config`, `demo --quick`/`setup` quick demo, README/legal
  notice compaction, Chinese fallback error hints and `QUICKSTART-zh.md`; safety
  fixes for `kb purge`/`mail purge` rejecting conflicting `--dry-run --yes` and
  `mail account rm --purge-messages` taking a fail-closed safety backup; branding,
  package README/CLI banner and the SBOM root version were updated. Dependency overrides pin `ws@8.23.0` and
  `unzipper@0.12.5`; `check-deps --strict` is blocking in CI/publish. No schema
  change (still **v23**), no new network path, no new runtime dependency; MCP 8
  tools / 5 resources, DSH 6 tools; legal texts **v2026.11.4**. Owner decisions
  D1/D8/D10b/D2/D9/D13 and npm next/deprecation remain open; see
  [OWNER-DECISIONS.md](OWNER-DECISIONS.md).
- **Contracts:** 24 additive 0.6.0 error codes (handoff 6, delivery acceptance 2, CSV 16)
  and generated `contracts/errors/codes.v1.json` / [ERROR-CODES.md](ERROR-CODES.md);
  `check-contracts` PASS (90 checks; 238 codes total). No frozen v1 envelope or
  existing read-model bytes changed.
- **Tests/evidence:** full `pnpm -r test` **1,895 tests / 0 fail** (core 84,
  office 43, advisers 1,707, dsh-advisers 45, bridge 2, policy-strict 1,
  link-email 5, link-feishu 8). Frozen evidence on clean `81cdcd6`:
  det 49/49 (367 checks, 0 network); KB 44 queries P@5 .9773, MRR@10 .9682,
  2-char hit@5 .9167, no-hit FPR 0; mail dev 90 P/R/F1 .9863, due .9701, negFP
  .0455; held-out 30 P/R/F1/due 1.0, negFP 0 (small n); model-contract 12/12,
  0 sockets, autoConfirmed 0. `check-eval-report --release` 5/5;
  `check-release --eval-evidence --eval-commit 81cdcd6` PASS.
- **CI:** main run 49535734991 success on `81cdcd6` (Linux test 22.16/24,
  windows-smoke, blocking windows-full 22.16/24). Local gates: check-docs,
  check-release `--stable --require-tag`, check-contracts, check-licenses (95
  third-party packages), check-tos `--release` (v2026.11.4), check-js (112
  production files), check-sbom (26 checks), check-deps `--strict`, security-suite,
  pack-smoke, verify-office all PASS; fault-injection 9 PASS; bundle-drill 12 steps
  PASS; restore-drill PASS; host-smoke 41 PASS / 4 SKIP.
- **Artifacts:** SBOM `sbom-0.6.0.cdx.json`
  (`c0acf8e6a4f74cb5ecbb4c69b2dabd2274fbd08e21e6091a6a1c82c46281346e`, 185,196 B);
  six-tarball `SHA256SUMS-0.6.0.txt`
  (`71788363cb86d50b706a0b5dd2d10a9cb32dce73eb25a4576b646ddb7a97e325`, 554 B);
  Windows portable `advisers-0.6.0-win-x64.zip`
  (`0d56d0f9aa0f7803230bb2c864642ff900ff1d3f1c95a7850c1c29bd0847eba9`, 51,693,251 B,
  8,847 entries; built on Windows from the published tarballs and passed
  `pack-portable --verify --smoke` printing 0.6.0);
  `SHA256SUMS-0.6.0-portable.txt`
  (`16374f1a63efd1563e53ae6b1173246d52f85993c0b810715230aa64a4a7e216`, 93 B);
  release-quality `quality-evidence-0.6.0.tar.gz`
  (`603ce81c85c6ffd3d462b0c7af9280d79256d8603b9a060ce6e1b9b7f5d840d5`, 25,266 B).
- **Verification:** `verify-release --version 0.6.0 --tag latest --sbom
  artifacts/sbom.cdx.json --require-sbom` -> **228 checks PASS**;
  `check-provenance --version 0.6.0 --expected-ref refs/tags/v0.6.0` -> **114
  checks, 1 skipped, PASS**. Mirrors: main and tag pushed to GitHub, Gitee and
  GitCode.
- **Release notes/assets:** <https://github.com/PerryLink/advisers/releases/tag/v0.6.0>
  (id 483209948) with the five assets above. `next` remains 0.5.1 and 0.5.1–0.5.3
  remain un-deprecated (owner credential/decision action; 0.5.0 and earlier were
  already deprecated).
- **Known tag-tree doc drift (recorded 2026-12-16; tag not moved):** at the tag
  commit `81cdcd6`, README.md/README-zh.md/CHANGELOG.md link the release
  record as §14 while the records live in §13; main docs commit `a1c9efd`
  corrected those links to §13. `v0.6.0` stays on `81cdcd6`; no tag was
  moved or recreated.
- **Post-release corrections (2026-12-16):** the local `NPM_TOKEN` is rejected
  with HTTP 401 Unauthorized when presented via a temporary npmrc (the earlier
  `ENEEDAUTH` observation meant no credential was presented; both mean it
  cannot write). Registry read-back shows 0.3.0–0.5.0 are already deprecated;
  the open deprecation set is **0.5.1, 0.5.2 and 0.5.3** (not all old versions).

### 0.5.3 (2026-12-15)

- **Published:** npm `latest` = 0.5.3 for the six published packages; tag `v0.5.3`,
  annotated object `79f0c077a03eb502cdc37b7518738a33f558c880` -> commit
  `46e789fec5336a56fc9c67ee85a7e0ab5b28460f`, published from `refs/tags/v0.5.3`
  (release-gate run 49524354140). `next` still points at 0.5.1 and 0.5.1 is not
  deprecated: both remain owner credential actions; `latest` is 0.5.3.
- **Release shape:** release-metadata/documentation patch on 0.5.2 — the published
  tarballs carry current-version package READMEs, the full `dsh-advisers` six-tool
  description, `@deepseek-ai/dsh-tools` as a peer/dev-only dependency of `dsh-advisers`
  instead of a runtime dependency, no misleading cordis metadata, and truthful `next`
  documentation. No schema change (v23), no migration, no CLI/MCP/DSH/contract/legal
  change, no new network path, no new runtime dependency (the `dsh-advisers` runtime
  closure drops the host-provided `dsh-tools` entry); MCP 8 tools / 5 resources, DSH 6
  tools; legal texts v2026.11.4.
- **Contracts:** unchanged; `check-contracts` PASS (90 checks) on this tree. No new
  error codes.
- **Tests/evidence:** full `pnpm -r test` 1,837 tests / 0 fail; frozen evidence on
  clean `46e789f`: det 49/49 (367 checks, 0 network); KB 44 queries P@5 .9773,
  MRR@10 .9682, 2-char hit@5 .9167, no-hit FPR 0; mail dev 90 P/R/F1 .9863,
  due .9701, negFP .0455; held-out 30 P/R/F1/due 1.0, negFP 0 (small n);
  model-contract 12/12, 0 sockets, autoConfirmed 0. `check-eval-report --release`
  5/5; `check-release --eval-evidence --eval-commit 46e789f` PASS.
- **Artifacts:** SBOM `sbom-0.5.3.cdx.json`
  (`ddb0a44017fe6e25827de5e63d5ad6307fc13b57540b1ba658eb1ba0784d81e1`, 253,384 B);
  six-tarball `SHA256SUMS-0.5.3.txt`
  (`6b744d972bdf4c4621c471a670e545ac3ab40723bdfb924eae75465a7af3b2ce`, 554 B);
  Windows portable `advisers-0.5.3-win-x64.zip`
  (`36a7c5a5f46a5805e99d16b994d0221fd98ebbe5f36f92c1cad49d4148536d16`, 51,635,137 B);
  `SHA256SUMS-0.5.3-portable.txt`
  (`39367f681b4a33500caf48ead18d430d8e1968a9a13cec7765d84451e31d4072`, 93 B);
  release-quality `quality-evidence-0.5.3.tar.gz`
  (`d8fd8cf4cd04cd3b65f6c8938c8d64cde6079e87db7b77ce755fc9298b3f93b4`, 25,457 B).
- **Verification:** `verify-release --version 0.5.3 --tag latest --sbom
  artifacts/sbom.cdx.json --require-sbom` -> **228 checks PASS**;
  `check-provenance --version 0.5.3 --expected-ref refs/tags/v0.5.3` -> **114 checks,
  1 skipped, PASS**; CI 49523303537 success (Linux Node 22.16/24, `windows-smoke`,
  blocking `windows-full` 22.16/24). Local drills: fault-injection 9 PASS, pack-smoke
  PASS, bundle-drill 12 steps PASS, restore-drill PASS, host-smoke 30 PASS / 2 SKIP.
  The Windows portable ZIP was built from the published tarballs on Windows and
  verified with `pack-portable --verify --smoke` (CLI prints 0.5.3).
- **Release notes/assets:** <https://github.com/PerryLink/advisers/releases/tag/v0.5.3>
  (id 483127294, published 2026-12-15T11:36:54Z) with the five assets above.
  `next` remains 0.5.1 and 0.5.1 is not deprecated (owner credential action).

### 0.5.2 (2026-12-13)

- **Published:** npm `latest` = 0.5.2 for the six published packages; tag `v0.5.2`,
  annotated object `46dc057d6ca576521a4d572970ff26a3f01731f8` -> commit
  `cac1cb1d34b1c85545c040e276a8eeb4a29c2bde`, published from `refs/tags/v0.5.2`
  (release-gate run 49072233804). `next` still points at 0.5.1 and 0.5.1 is not
  deprecated: the npm token in the local credential file is rejected by the registry
  (401), so those two dist-tag steps remain credential/owner actions.
- **Release shape:** safety-claim patch — wires `ensureSafetyBackup()` into
  `purge`/`kb purge`/`mail purge`/`client merge` (checkpoint + WAL check + tagged
  managed backup before the first write; any failure aborts and leaves the data
  untouched), adds the real-pull `sync pull --json` document, and records the
  0.5.0/0.5.1 announced-but-unwired claim in [ERRATA-0.5.0.md](ERRATA-0.5.0.md) §6.
  No schema change (v23), no migration, no new network path, no new runtime
  dependency; MCP 8 tools / 5 resources, DSH 6 tools, legal texts v2026.11.4.
- **Contracts:** no new tool/command/error code; the real-pull `sync pull --json`
  success document is additive. `check-contracts` PASS (90 checks) on this tree.
- **Tests/evidence:** full `pnpm -r test` 1,837 tests / 0 fail; new
  `bin-safety-backup-wiring.test.js` (all four commands refuse on a broken backup
  directory and preserve data) plus a `sync pull --json` case. Frozen evidence on
  clean `cac1cb1`: det 49/49 (367 checks, 0 network); KB P@5 .9773, MRR@10 .9682,
  2-char hit@5 .9167, no-hit FPR 0; mail dev 90 P/R/F1 .9863, due .9701, negFP
  .0455; held-out 30 P/R/F1/due 1.0, negFP 0 (small n); model-contract 12/12,
  0 sockets, autoConfirmed 0. `check-eval-report --release` 5/5;
  `check-release --eval-evidence --eval-commit cac1cb1` PASS.
- **Artifacts:** SBOM `sbom-0.5.2.cdx.json`
  (`d364be6555480a5955f0f8be8ccce4146b1ecb002485bfe0575242f220fd127f`, 250,188 B);
  six-tarball `SHA256SUMS-0.5.2.txt`
  (`42e9a46e7c6a758ce503319093ca4a9c4299c9a06cc7487e0ab5f5f28e8a795e`, 554 B);
  Windows portable `advisers-0.5.2-win-x64.zip`
  (`8f7fcc4a3c01a0d8910f86b53f1f24a88ce5f842f4b287781699426930160ec1`, 51,851,755 B);
  `SHA256SUMS-0.5.2-portable.txt`
  (`8bd617dfa52a5bfdd57a601c4f8b70dd2563324e8cc1d2ec0e0ba8e58ae1fb48`, 93 B);
  release-quality `quality-evidence-0.5.2.tar.gz`
  (`e4813dc4ad56d64bb6ef46ba0ec55994e193189060a5aeb43fb4b20fc6faf52c`, 25,262 B).
- **Verification:** `verify-release --version 0.5.2 --tag latest --sbom
  artifacts/sbom.cdx.json --require-sbom` -> **228 checks PASS**; CI 49071739447
  success (Linux Node 22.16/24, `windows-smoke`, blocking `windows-full` 22.16/24).
  Local drills: fault-injection 9 PASS, pack-smoke PASS, bundle-drill 12 steps PASS,
  restore-drill PASS, host-smoke `ok`.
- **Release notes/assets:** <https://github.com/PerryLink/advisers/releases/tag/v0.5.2>
  (id 480134328, published 2026-12-13T05:57:16Z) with the five assets above.
  0.5.1 is **not** deprecated yet and `next` = 0.5.1 for the credential reason
  recorded above; `latest` is 0.5.2.

### 0.5.1 (2026-11-24)

- **Published:** npm `latest` = 0.5.1, `next` = 0.5.1; all eight workspace packages
  lockstep at 0.5.1 (six published). Tag: `v0.5.1`, annotated object
  `c5bcfc74ab15c9b696c81ecc87fe8cba82dd8ffe` -> commit
  `4f9e99a39920c17e867314df740ec77614755b89`; published from `refs/tags/v0.5.1`
  (publish run 45439065673).
- **Release shape:** follow-up patch on the 0.5.0 tree — **one** schema jump
  v22 -> v23 (migration `fact-claim-fields-and-handoffs`: facts claim/evidence
  columns, mail thread headers, `waiting_replies`, handoff/handoff-claim tables);
  read-only `mail followup` (header-only waiting-reply state, no send/network/MCP);
  `scripts/bundle-drill.mjs` + `import --bundle --verify --expect-dataDigest` +
  bundle `FORMAT.md`; `context_pack.create` audit + MCP `advisers_pack_verify`
  format dispatch (tool count unchanged); release-level quality evidence
  (`docs/QUALITY.md`, clean-checkout report, `check-release --eval-evidence`).
  MCP stays 8 tools / 5 resources and DSH 6 tools; no new network path and no new
  runtime dependency; legal texts stay v2026.11.4 (v2026.11.5 deferred, D10b).
- **Contracts:** additive CLI surfaces (`mail followup`, `--expect-dataDigest`,
  `audit` on `context-pack create`, `--eval-evidence`) and
  the new 0.5.1 error codes; MCP tool names/descriptions/schemas unchanged. Record
  the `check-contracts` check count on this release tree; do not reuse 0.5.0's 90.
- **Artifacts:** CycloneDX SBOM `sbom-0.5.1.cdx.json`
  (`8212fff2878b28850c18517524895a533a815551db3df9ee507b35b5f1e24ba6`, 248,838 B);
  six-tarball `SHA256SUMS-0.5.1.txt`
  (`e832320fac2ab02218f33d47f694049d0a0a094566018c5b563e9b1a85bcf438`, 554 B);
  Windows portable ZIP `advisers-0.5.1-win-x64.zip`
  (`21090a79f02089d8484edf255cfd47b853633a61542e8239830be7974fd31e65`, 51,966,899 B);
  `SHA256SUMS-0.5.1-portable.txt`
  (`d24088e89ff8e92f6a25b85dc667a45f9960ddfa899a2ed031f7ac078908d23f`, 93 B);
  release-quality report `quality-evidence-0.5.1.tar.gz`
  (`eda98aeeebfcc0f5c1b4e26d9da752d006340231bdb29ad8580524c9272a1d02`, 25,253 B).
- **Verification:** `verify-release --version 0.5.1 --tag latest --sbom
  artifacts/sbom.cdx.json --require-sbom` -> **228 checks PASS**; CI on the release
  commit 45437351974 (success; Linux Node 22.16/24, `windows-smoke` and blocking
  `windows-full`). `check-contracts` PASS (90 checks) on the release tree. Local
  pre-tag evidence on this
  release tree: `check-docs`/`check-release`/`check-licenses` pass,
  `check-tos --release` PASS, the targeted 0.5.1 test files and the v22 -> v23
  migration drills pass; full `pnpm -r test` exit 0; `eval:det` 49/49 (367
  checks), KB retrieval P@5 .9773/MRR .9682, mail dev 90 + held-out 30, model
  contract 12/12 (0 sockets), fault-injection 9 PASS, pack-smoke PASS, bundle
  drill PASS, restore drill PASS; `check-eval-report --release` and
  `check-release --eval-evidence --eval-commit 4f9e99a` pass on the clean release
  checkout; the report is attached to the Release. Replaying evidence from a post-tag tree needs
  `--eval-commit <tag-sha>` (and `--eval-version <version>` when the tree version
  is ahead), per [QUALITY.md](QUALITY.md). The quality report is a release asset
  and a CI artifact (`quality-reports-node-*`, 30 days); commands/slots/unknowns
  are in [QUALITY.md](QUALITY.md).
- **Release notes / assets:** <https://github.com/PerryLink/advisers/releases/tag/v0.5.1>
  (created 2026-11-24T17:05:02Z with the SBOM, six-tarball `SHA256SUMS`, portable ZIP
  and its checksums, and the release-quality report). 0.5.0 is deprecated on npm
  with a pointer to 0.5.1.

### 0.5.0 (2026-11-22)

- **Published:** npm `latest` = 0.5.0, `next` = 0.5.0; all eight workspace packages
  lockstep at 0.5.0 (six published). Tag: `v0.5.0`, annotated object
  `89c04ad03f7b94d7acfb8a1fc966cab8231e12d1` -> commit
  `a73c380b97451d67ba6079aedf88e0ce778da27a`; published from `refs/tags/v0.5.0`
  (publish run 45037693746).
- **Release shape:** "portable, disclosable, verifiable" feature release — portable
  home bundle v1 (`export --bundle` / `import --bundle --verify`), context pack v1 +
  CLI offline verify, additive MCP/DSH read disclosure, sync snapshot v2 with
  `sync.state.json`/conflict precheck and a real `sync push --dry-run`, setup/demo/
  help onboarding, fail-closed managed backups before destructive commands, and the
  report-v2 quality gate. Zero DB schema change (v22), zero new network path, zero
  new runtime dependency; MCP 8 tools / 5 resources and DSH 6 tools unchanged; legal
  texts stay v2026.11.4 (no legal revision in 0.5.0).
- **Contracts:** additive CLI/MCP shapes and vectors plus the 18 additive 0.5.0 error
  codes (211 registered CLI codes; 193 tracked source literals); `check-contracts`
  PASS (90 checks) on this release tree. The new commands are documented additively in
  `docs/CLI-JSON.md`; do not reuse the 0.4.3 count in release notes.
- **Artifacts:** CycloneDX SBOM `sbom-0.5.0.cdx.json`
  (`2d14f7efc35386f5929444d7c619e48f8b5cda724cdd9765220c9ea3c1ddca1a`, 248,793 B);
  six-tarball `SHA256SUMS-0.5.0.txt`
  (`fa9c22510acbdbdc4e67796c028f9bff3c99825c1ea40df29b7f8924bbbf3cb0`, 554 B);
  Windows portable ZIP `advisers-0.5.0-win-x64.zip`
  (`b50865568459b4ab6039eb99ba889bb66138a0a234556046743ba79372f37734`, 51,931,738 B)
  and `SHA256SUMS-0.5.0-portable.txt`
  (`808cc4020ac7e0f8b0191781ab08e88248f7f1292711d1a463787a38ec0da470`, 93 B).
- **Verification:** `verify-release --version 0.5.0 --tag latest --sbom
  artifacts/sbom.cdx.json --require-sbom` -> **228 checks PASS**; CI on the release
  commit 45037168095 (success; Linux Node 22.16/24, `windows-smoke` and blocking
  `windows-full`). Local pre-tag evidence on this release tree:
  `check-docs`/`check-release`/`check-licenses` pass and `check-contracts` 90 checks
  PASS (211 registered CLI codes); full `pnpm -r test` exit 0, `eval:det` 49/49
  (367 checks), `eval:kb-retrieval` PASS (25 docs/50 queries: P@5 .9773, MRR .9682),
  `eval:mail-local` dev 90 fixtures PASS, `eval:model-contract` 12/12 (0 sockets),
  `check-eval-report` 4/4, `fault-injection` 9 PASS, `restore-drill` PASS, and
  `pack-smoke` PASS on the release commit.
- **Release notes / assets:** <https://github.com/PerryLink/advisers/releases/tag/v0.5.0>
  (created 2026-11-22T15:44:48Z with the SBOM, six-tarball `SHA256SUMS`, portable ZIP
  and its checksums). 0.4.3 is deprecated on npm with a pointer to 0.5.0.

### 0.4.3 (2026-11-22)

- **Published:** npm `latest` = 0.4.3, `next` = 0.4.3; all eight workspace packages
  lockstep at 0.4.3 (six published). Tag: `v0.4.3`, annotated object
  `24174b0ce156ae431db95dd6453d40590fd50143` -> commit
  `6c4efbc64001b694c62c62c587d4761ead2c5525`; published from `refs/tags/v0.4.3`
  (publish run 45019145773).
- **Release shape:** patch on 0.4.2 — Chinese relative dates for `--due`, local-rule
  `capture` from stdin plus the read-only `inbox`, explicit-null `doctor --report` /
  `privacy --prove --brief` / `profile`, the enhanced `remind --ics` export with a
  per-commitment 24h notification cooldown, quote/proposal schema v2 payment channels,
  the receivable CSV export, the end-to-end restore drill (wired into Linux CI), the
  global `--help` short-circuit and the `mail sync --watch` JSON/exit contract. No schema
  migration, no new runtime dependency, no frozen-shape change and unchanged legal
  texts (v2026.11.4).
- **Contracts:** frozen shapes unchanged (90 checks PASS); five additive error codes
  (193 CLI codes total) regenerate `contracts/errors/codes.v1.json` and
  `docs/ERROR-CODES.md`; the new commands/flags are documented additively in
  `docs/CLI-JSON.md`.
- **Artifacts:** CycloneDX SBOM and `SHA256SUMS` attached to the GitHub Release; the
  Windows portable ZIP `advisers-0.4.3-win-x64.zip` is assembled after the npm publish
  from the published tarballs (offline channel; verify its hash and attestation, it is
  not npm-provenance-covered). Hashes: portable ZIP
  `2ea8b9db44f7d93373820384487a64a771561003835207782701f446d1837cc2`
  (51,810,311 B); SBOM asset
  `2ced0c88d9e59a7ade77c93df21eb4d93a378795995ca72f6290d1668c832d8a`
  (248,918 B); `SHA256SUMS-0.4.3.txt` asset
  `1d68067c9e7e75da8e47a48282c4bd1effca25b7a30c6a3ab6e18d8413251ae1`;
  `SHA256SUMS-0.4.3-portable.txt` asset
  `802efe857d7c38e52df55982b3faebef66adee0e4a52d95a4e6b51d778770f15`.
- **Verification:** `verify-release --version 0.4.3 --tag latest --sbom
  artifacts/sbom.cdx.json --require-sbom` -> **228 checks PASS**; CI on the release
  commit 45018727017 (success; Linux Node 22.16/24, `windows-smoke` and blocking
  `windows-full`). Local pre-tag evidence on this release tree:
  `check-docs`/`check-release`/`check-licenses` pass, `check-contracts` 90 checks PASS
  (193 registered CLI codes), the 14 targeted 0.4.3 test files pass (129 tests) and
  `node scripts/restore-drill.mjs` PASS on Linux (Node 24.22.1).
- **Release notes / assets:** <https://github.com/PerryLink/advisers/releases/tag/v0.4.3>
  (created 2026-11-22T12:09:08Z with the SBOM, six-tarball `SHA256SUMS`, portable ZIP
  and its checksums). 0.4.2 is deprecated on npm with a pointer to 0.4.3.

### 0.4.2 (2026-11-22)

- **Published:** npm `latest` = 0.4.2, `next` = 0.4.2; all eight workspace packages
  lockstep at 0.4.2 (six published). Tag: `v0.4.2`, annotated object
  `2595b60fa13b1b2df97edcd5b7bc8726a0a74603` -> commit
  `d953609d76ba217bcc8b910ddd70cc5f978deaef`; published from `refs/tags/v0.4.2`
  (publish run 44977333538).
- **Release shape:** patch on 0.4.1 — manual `fact add` (required evidence quote,
  idempotent dedupe, one-transaction supersede/KB-link/audit), the read-only IMAP probe
  (`mail account test`), the explicit foreground `mail sync --watch`, the `sync pull
  --dry-run` preview, the backup-age hint in `doctor --check-db`, the subcommand
  `--help` consistency pass, the local mail-extraction gold gate (`pnpm eval:mail-local`,
  30 synthetic fixtures, wired into Linux CI) and the audit-driven documentation
  corrections. No schema migration, no new runtime dependency, no frozen-contract change
  and unchanged legal texts (v2026.11.4).
- **Contracts:** unchanged (90 checks PASS); the new commands are documented additively
  in `docs/CLI-JSON.md`.
- **Artifacts:** CycloneDX SBOM and `SHA256SUMS` attached to the GitHub Release; the
  Windows portable ZIP `advisers-0.4.2-win-x64.zip` is assembled after the npm publish
  from the published tarballs (offline channel; verify its hash and attestation, it is
  not npm-provenance-covered). Hashes: portable ZIP
  `711819b56c3269627c58a256ae1906982318d5ba0056512d3e764e0a1c2b74a7`
  (51,749,119 B); SBOM asset
  `daf45a12205b54c507612913a63aced945a6b4b26ff1a7bf52a4b88ed66f5d1c`
  (248,924 B); `SHA256SUMS-0.4.2.txt` asset
  `598a4efd2b3dec1330919f4262ea2a30bcae52b8584c7e4a9b36e0c766231609`;
  `SHA256SUMS-0.4.2-portable.txt` asset
  `595059a027b5bb08125eb72a84f3d42ba63c11beba6d370f66d6a07e4073b05f`.
- **Verification:** `verify-release --version 0.4.2 --tag latest --sbom
  artifacts/sbom.cdx.json --require-sbom` -> **228 checks PASS**; CI on the release
  commit 44976978871 (success; Linux Node 22.16/24, `windows-smoke` and blocking
  `windows-full`). Local pre-tag evidence on the follow-up tree `0c9de72`:
  `check-docs`/`check-release`/`check-licenses` pass, `check-contracts` 90 checks PASS,
  `pnpm eval:det` 30 cases / 277 checks PASS and `pnpm eval:mail-local` PASS (precision
  95.2%, recall 95.2%, due 89.5%, author 100%).
- **Release notes / assets:** <https://github.com/PerryLink/advisers/releases/tag/v0.4.2>
  (created 2026-11-22T03:02:52Z with the SBOM, six-tarball `SHA256SUMS`, portable ZIP
  and its checksums). 0.4.1 is deprecated on npm with a pointer to 0.4.2.

### 0.4.1 (2026-11-21)

- **Published:** npm `latest` = 0.4.1, `next` = 0.4.1; all eight workspace
  packages lockstep at 0.4.1 (six published). Tag: `v0.4.1`, annotated object
  `100e616d00f0e74f8763e35db40b16a8578854b9` -> commit
  `1a05f7c9a0ec8ce3789c0aba41b45076c34fce3f`; published from
  `refs/tags/v0.4.1` (publish run 44895635180).
- **Release shape:** same-day follow-up patch on 0.4.0 — KB/mail review links
  (`kb link/unlink`, `mail link/dismiss`), reminder quiet hours + per-local-day
  dedupe + `--force-notify`, the kb/mail/policy deterministic eval groups (30
  cases / 277 checks), 38 documented-additive CLI commands (90-check contract
  gate) and the Windows 11 25H2 real-machine smoke (29/29). No schema migration,
  no new runtime dependency, legal texts unchanged (v2026.11.4).
- **Contracts:** additive only — `cli/commands-v1.json` +38 documented-additive
  commands, `read-models-v1.schema.json` +77 `$defs`, +76 vectors; the frozen v1
  entries are unchanged.
- **Artifacts:** CycloneDX SBOM and `SHA256SUMS` attached to the GitHub Release;
  the Windows portable ZIP `advisers-0.4.1-win-x64.zip` is assembled after the
  npm publish from the published tarballs (offline channel; verify its hash and
  attestation, it is not npm-provenance-covered). Hashes: portable ZIP
  `dd6a3d14de7488a9b775086b3171c6033563b36e19bcd1eaf32132821c629444`
  (51,728,685 B); SBOM asset
  `3444b6d6146acc653911cf8d6b7a596180db3d2ee6412ee275ca5c8e006e6ef6`
  (248,918 B); `SHA256SUMS-0.4.1.txt` asset
  `c6038284c8a184b63ee679956cbc31e2923b9c779d7f6a1192c728c663c14367`;
  `SHA256SUMS-0.4.1-portable.txt` asset
  `fd670bdf430f4a1a429da3fe7d53e4b13a67d837806870c47e23bb3ea0bb7240`.
- **Verification:** `verify-release --version 0.4.1 --tag latest --sbom
  artifacts/sbom.cdx.json --require-sbom` -> **228 checks PASS**; CI on the
  release commit 44895258934 (green on Linux and blocking Windows full). Local
  pre-tag evidence on the
  follow-up tree: `check-docs`/`check-release`/`check-licenses` pass,
  `check-contracts` 90 checks PASS, `pnpm eval:det` 30 cases / 277 checks PASS,
  real-machine Windows smoke 29/29 PASS.
- **Release notes / assets:**
  <https://github.com/PerryLink/advisers/releases/tag/v0.4.1> (created
  2026-11-21T11:07Z with SBOM, six-tarball `SHA256SUMS`, portable ZIP and its
  checksums). 0.4.0 is deprecated on npm with a pointer to 0.4.1.

### 0.4.0 (2026-11-21)

- **Published:** npm `latest` = 0.4.0, `next` = 0.4.0; all eight workspace
  packages lockstep at 0.4.0 (six published). Tag: `v0.4.0`, annotated object
  `9d055260cb832b9bda3e1e9413750a0c30477104` → commit
  `ca9c48181e7d12da829f4829895e5c0586ba630a`; published from
  `refs/tags/v0.4.0` (publish run 44881757121).
- **Release shape:** single 0.4 feature release — KB/schema v22, mail entry,
  interactive shell, proactive briefs, policy/evidence 2.0 subset (decision
  tokens, consent), receivables/payments + client status packs, MCP modern
  dual-era, Windows CI + portable ZIP, v2026.11.4 legal revision.
- **Schema:** v22, one `kb-mail-payment-entities` migration, one-way; a 0.3.2
  binary fails with `E_SCHEMA_NEWER`; rollback = restore
  `state.db.before-migrate-v21-*` or export → fresh import into a 0.3.x home.
- **Contracts:** additive — `contracts/mcp/versions-v2.json`,
  `responses-v2.schema.json`, `contracts/vectors/mcp/modern.vectors.json`, new
  CLI read models/commands and error codes; frozen v1 artifacts keep their
  meaning. Three new files, no renames.
- **Artifacts:** CycloneDX SBOM, `SHA256SUMS` for the six tarballs, and the
  Windows portable ZIP `advisers-0.4.0-win-x64.zip` +
  `SHA256SUMS-0.4.0-portable.txt` (offline channel; verify the hash/attestation,
  it is not npm-provenance-covered).
- **Verification:** `verify-release --version 0.4.0 --tag latest --sbom
  artifacts/sbom.cdx.json --require-sbom` → **228 checks PASS**; CI on the
  release commit 44881425639 was green on Linux (Node 22.16/24) and Windows
  (`windows-smoke`, `windows-full` on Node 22.16/24, both blocking). Portable ZIP
  sha256 `79e687ef8a1e19ac130453f2abb47b00ba5ee69d4ae058915cf91eaf9ef15527`
  (49.3 MiB); SBOM asset sha256
  `fba6777a0883d211adee31c05012152e9ad821e3e6f2a2a5200999adb439302e`.
- **Release notes / assets:**
  <https://github.com/PerryLink/advisers/releases/tag/v0.4.0>.

### 0.3.2 (2026-11-21, superseded)

- Customer loop + performance closeout; additive contracts, no schema migration;
  published from `refs/tags/v0.3.2`. Superseded by 0.4.0; its tarballs and
  Release assets stay in place.
