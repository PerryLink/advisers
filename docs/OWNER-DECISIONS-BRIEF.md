# Owner decisions brief (0.6.0 evidence snapshot, carrying a 0.7.0 update)

Date: 2026-12-16 (Asia/Shanghai). Evidence snapshot: published **0.6.0** (`v0.6.0` tag -> commit `81cdcd6`; release docs commit `a1c9efd`) and a read-only check of `registry.npmjs.org` on 2026-12-16; **0.7.0 published 2026-12-16** (see the update block below and [RELEASING.md](RELEASING.md) §13). Line references in the body are to the 0.6.0 snapshot; verify them against the current tree.

Purpose: facts, realistic options and exact questions for the seven decisions indexed in [OWNER-DECISIONS.md](OWNER-DECISIONS.md). This brief makes **no decision** and is **not** an offer, quotation, commercial term, legal text or legal advice, human-gold data, e-signature, audit, certification or compliance claim. No price, legal wording or human label was invented. Until the owner records a decision, the safe default is **no change / keep blocked**.

Not covered here: D10 (AIGC labelling / reconciliation evidence pack), AIVS/Tracekit alignment, real-machine host verification, third-party audit/certification, and signature/e-signature services. Nothing in this brief claims them.

> **0.7.0 update (2026-12-16):** 0.7.0 ships additive receipt-pack delivery acceptance (`manifest.deliveries[].acceptance`, operator-recorded, shape-validated only, unverified warning) and full Chinese fallback error hints. D10b review scope now includes that pack-visible field; D9 stays denied (CLI/local only, no MCP/DSH tool). Evidence was regenerated on the 0.7.0 release commit (`eval/results/release-evidence-0.7.0/`, gitignored).
>
> **2026-12-19 update — npm cleanup completed:** the owner rotated the local npm token (`npm whoami` = `perrylink`). `next` was moved to `0.7.0` on all six packages and 0.5.1–0.6.0 were deprecated with `Superseded by 0.7.0; use <pkg>@0.7.0.` (0.3.0–0.5.0 were already deprecated; 0.7.0 is not). `verify-release --version 0.7.0 --tag next --sbom artifacts/sbom.cdx.json --require-sbom` -> 228 checks PASS. The `next`/deprecation options in §7 are now historical; pre-0.3 deprecation remains an optional owner decision. `v0.0.4` (private root workspace checkpoint) is marked prerelease so `releases/latest` is `v0.7.0` again.

## 0. Snapshot and decision map

- Release: at tag `v0.6.0` the product version was `0.6.0`; six published packages, all lockstep; npm `latest=0.6.0`, `next=0.5.1` (canonical registry, 2026-12-16; see §7). Release record: [RELEASING.md](RELEASING.md) §13 (0.6.0 section; lines 383-441 at the 0.6.0 snapshot). See [packages/advisers/package.json](../packages/advisers/package.json) at the tag.
- State relevant to decisions: schema **v23** (introduced in 0.5.1; no 0.6.0 schema change); legal texts **v2026.11.4** (effective 2026-11-21); MCP **8 tools / 5 resources**; DSH **6 tools**; 0.6.0 adds no new network path or runtime dependency ([CHANGELOG.md](../CHANGELOG.md) lines 7-12; RELEASING.md lines 385-402).
- Evidence: five frozen release-grade reports for `81cdcd6`; `node scripts/check-eval-report.mjs --release eval/results/release-evidence-0.6.0` -> 5 reports / 0 invalid on 2026-12-16. `humanGold` is `null` in all five; the gates are synthetic deterministic regression gates, not accuracy claims ([QUALITY.md](QUALITY.md) lines 140-156; `EVIDENCE.md` in gitignored `eval/results/release-evidence-0.6.0/`).
- Legal gate: `node scripts/check-tos.mjs --release` passed on 2026-12-16 (`v2026.11.4`, effective 2026-11-21). That confirms hash/consistency, not legal approval of newer surfaces.

| Ref | Decision | Current state (2026-12-16) | Safe default if undecided |
|---|---|---|---|
| D1 | Pricing and licence terms | Not decided. [PRICING.md](PRICING.md) is a skeleton with no price or offer; commercial use needs a separate written licence. | Keep PRICING pending; no price/offer; no licence change. |
| D8 | Commercial licensing, evaluation and ordering | Not decided. Evaluation is not open; inquiry-only; no purchase, invoicing or public trial. | Keep inquiry-only; no external sales pack. |
| D10b | Legal texts v2026.11.5 | Not adopted. Texts remain v2026.11.4; v23 tables and 0.6.0 surfaces are not described in TOS/PRIVACY; no v2026.11.5 draft exists. | Keep v2026.11.4; do not edit legal texts or hashes; make no legal-review claims. |
| D2 | Human gold / evaluation budget | `humanGold=null` in all five 0.6.0 reports; tooling exists; no human reviewers have labelled a packet. | Keep `humanGold=null`; no accuracy or human-gold claims. |
| D9 | MCP write surface / handoff claim | MCP 8/5 and DSH 6 unchanged; handoff and acceptance are CLI-only; a claim is a read receipt, not authority. | Keep CLI-only; no new MCP/DSH tools. |
| D13 | Encrypted handoff boundary | Handoffs are plaintext in local SQLite; opt-in encrypted bundle encrypts payload with plaintext outer metadata; opt-in whole-DB vault exists. | Keep current boundaries; no at-rest encryption claim. |
| npm | token / `next` / deprecation | **Completed 2026-12-19** (owner token rotated): all six `latest=0.7.0`, `next=0.7.0`; 0.5.1–0.6.0 deprecated (`Superseded by 0.7.0`); 0.3.0–0.5.0 were already deprecated; 0.7.0 not deprecated; `verify-release --tag next` 228 checks PASS. | Done; only optional pre-0.3 deprecation / `next` removal remain. |

## 1. D1 — Pricing and licence terms

**Current state (not decided)**

- **Licence model in force:** software is source-available under PolyForm Noncommercial 1.0.0; docs, data and design are CC BY-NC-SA 4.0; not OSI open source; paid client work and for-profit internal trials require a separate written commercial licence ([LICENSING.md](../LICENSING.md) lines 3-10, 139-146; [NOTICE](../NOTICE) lines 7-14, 30-32; [TOS.md](TOS.md) §3.1 lines 83-97). Changing this model is itself a licence decision, not a docs edit.
- **[PRICING.md](PRICING.md) is a skeleton, not a price list:** D1 has not fixed prices, the selling entity or invoicing; the page deliberately contains no price numbers (lines 3-13). The three candidate tiers (Evaluation, Individual consultant, Studio) are `待开放 / pending` and `not open` (lines 29-39); evaluation is not open (lines 55-62); purchase, quotation, invoice and receipts are not open (lines 64-70); there is no effective date (lines 104-107).
- **[COMMERCIAL.md](COMMERCIAL.md) records D1 (due 2026-11-29) and D8 (due 2026-12-06) as undecided** (lines 3-8, 153-160). Five items are marked `owner` or `owner + lawyer`: selling entity and invoicing capability; 30-day evaluation licence text/scope; private inquiry channel and sales PII; contributor rights and trademark; refund, discount and renewal policy (lines 36-48).
- [FAQ.md](FAQ.md) answers 12 commercial questions at `pending`/`not available` (lines 3-9, 42-50, 62-71). [PRICING-CHANNEL.md](PRICING-CHANNEL.md) is historical 2026-11-14 research only (lines 1-8); its numbers are not offers and are not repeated here. No price, offer or effective date exists in the repository as of 2026-12-16.

**What only the owner can decide or provide**

- Commercial strategy: keep PolyForm NC + separate commercial licence, or change the public licence model.
- Price levels, tier scope/capacity/term and effective date; once decided, prices belong only in PRICING.md (PRICING.md lines 7-9).
- Selling entity and invoicing capability; lawyer-approved evaluation/commercial licence texts; private inquiry channel and PII handling; contributor-rights/trademark position; refund, discount and renewal policy (COMMERCIAL.md lines 42-48).

**Options**

| Option | Pros | Cons |
|---|---|---|
| **A. Keep the current no-offer state (safe default)** | No unapproved price/terms; no entity, invoicing or refund obligations; legal texts/hashes unchanged; honest under the current licence. | Independent consultants cannot legally use Advisers in paid client work; no purchase or evaluation path; sales pack cannot be sent; adoption bottleneck remains. |
| **B. Open the commercial-licensing path** (decide D1 items; lawyer-reviewed evaluation and commercial texts; publish price/ordering only after decisions) | Target users can legally evaluate and buy; unblocks D8 and the sales-pack gate; real commercial shelf. | Requires owner decisions + lawyer + entity/invoicing/tax + refund/support policy; public pricing commitment; TOS changes trigger legal version/hash/re-acceptance mechanics (D10b). |
| **C. Change the public licence to permit commercial use and drop separate commercial licensing** | Removes the paid-client-work blocker without sales/evaluation machinery; simpler adoption. | Major strategy/revenue change; needs owner + lawyer; affects contributor relicensing/trademark analysis; existing releases not retroactive; NOTICE/LICENSING/TOS changes; D8 becomes moot or changes. |

**Impact on next work**

- **Blocked:** completing the price page; purchase/invoicing claims; opening evaluation/ordering; external sales pack (also needs D8 and D10b). Agents must keep `pending` wording and invent no numbers or terms.
- **Not blocked:** internal engineering, tests, portability/security hardening and docs hygiene. External commercial messaging stays blocked.

**Safe default:** keep D1 blocked; PRICING.md remains a skeleton; no price, offer, purchase/invoice claim; no licence or legal-text change.

**Questions for the owner (D1)**

1. Keep the current source-available PolyForm-NC + separate commercial licence model, or switch to a public licence that permits commercial use?
2. If keeping it, which D1 items do you approve now: selling entity/invoicing; evaluation licence; private channel; contributor rights/trademark; refund/discount/renewal?
3. What is the selling entity and invoicing capability (who issues invoices)?
4. Who drafts and approves the evaluation and commercial licence texts, and by when? Should prices appear only in PRICING.md after approval?
5. What exact price/tier scope/term/effective date (if any) do you approve? Do not leave this for an agent to guess.

## 2. D8 — Commercial licensing, 30-day evaluation and ordering

**Current state (not decided)**

- D8 is the 30-day evaluation decision, due 2026-12-06, undecided (COMMERCIAL.md lines 3-8, 157-158; PRICING.md lines 55-62). Evaluation is a **legal mechanism, not a marketing trial**: it cannot open before a lawyer-approved evaluation licence text exists; there is no public trial and no runnable commercial evaluation build (PRICING.md lines 55-62; FAQ.md lines 62-71; COMMERCIAL.md lines 137-151).
- Ordering, purchase and invoicing are not open (PRICING.md lines 64-70; COMMERCIAL.md lines 153-160). The only public channel today is GitHub Issues triage with title prefix `[commercial-license]`; do not collect PII in public issues; a private channel is a target only after D1 item 3 is decided (COMMERCIAL.md lines 54-74; TOS.md §15.3 line 369).
- The sales-pack inventory uses synthetic demo data only and has an external-use gate: (a) release evidence green; (b) D1/D8 decided; (c) legal gate cleared (COMMERCIAL.md lines 76-91). As of 2026-12-16, **(a) is met** for 0.6.0 (`check-eval-report --release` 5/5; RELEASING.md line 413); **(b) and (c) are not**. COMMERCIAL.md lines 153-160 are dated 2026-11-24 and still say `not yet green` for release evidence; that row is stale.
- FAQ.md lines 62-71 still answer that there is no public trial and that purchase/invoicing are unavailable.

**What only the owner can decide or provide**

- Whether to open the 30-day evaluation, and its approved scope, eligibility, term, conversion/close rules and reminders. The outline in COMMERCIAL.md §5 is a proposed outline, not terms.
- The private inquiry channel and off-repo PII ledger, and who operates it.
- Whether ordering/purchasing opens after D1, who may sell, how orders are accepted, and who invoices.
- Refund, discount, renewal and support policy (PRICING.md lines 72-77 currently promises no support target). Approval to send any external sales pack once gates (a)-(c) are met.

**Options**

| Option | Pros | Cons |
|---|---|---|
| **A. Keep inquiry-only: no evaluation, no ordering (safe default)** | No unapproved terms; no new PII channel; no legal/ops exposure; sales pack stays internal. | Paid client work stays unlicensed; no evaluation path; sales pack cannot be sent; commercial pipeline stays at expression-of-interest stage. |
| **B. Open the 30-day evaluation only** (after a lawyer-approved evaluation licence text and private channel exist) | Lets for-profit prospects evaluate legally; a concrete step short of a price/ordering commitment; can precede D1 pricing. | Needs lawyer text, eligibility/reminders, off-repo PII handling and operations; no revenue until ordering; still cannot quote price/trial terms; TOS/legal texts may need revision (D10b). |
| **C. Open evaluation plus ordering/purchase/invoicing** (requires D1) | End-to-end commercial path: evaluate, convert, pay/invoice; unblocks sales pack and revenue. | Requires all D1 decisions plus lawyer texts, entity/invoicing/tax, refund/support policy and operations; largest legal/operational lift; wrong before D1 item 1 is settled. |
| **D. Keep evaluation/ordering closed and reconsider the public licence** (see D1 option C) | Avoids sales machinery entirely. | Same trade-offs as D1 option C; owner/lawyer decision. |

**Impact on next work**

- External sales pack and any customer-facing offer/evaluation/ordering stay blocked by gates (b) and (c); public wording stays inquiry-only.
- Internal engineering and release hygiene can continue. If evaluation/ordering opens, coordinate docs/README/TOS/legal texts (D10b), the sales-pack gate and the private-channel SOP; no terms or PII collection before the owner decides the channel.

**Safe default:** keep inquiry-only; no evaluation, purchase, invoicing or public-trial claims; sales pack internal.

**Questions for the owner (D8)**

1. Should the 30-day evaluation open? If yes, who provides the lawyer-approved evaluation licence text, and what are the approved scope, eligibility, term and conversion rules? (The §5 outline is not terms.)
2. Should ordering/purchasing open after D1, or only evaluation first? Who sells, how are orders accepted, and who invoices?
3. What private inquiry channel and off-repo PII ledger are approved, and who operates them? Keep public-issue triage only until then?
4. What refund, discount, renewal and support policy is approved (or explicitly none)?
5. May the synthetic-data sales pack be sent externally once D1/D8 and the legal gate clear? Who approves the final material?

## 3. D10b — Legal texts v2026.11.5 and post-v2026.11.4 data surfaces

**Current state**

- Legal texts remain **v2026.11.4**, effective **2026-11-21** ([packages/advisers/lib/tos/manifest.json](../packages/advisers/lib/tos/manifest.json) lines 2-5; TOS.md lines 5-10; PRIVACY.md line 5; SAFETY.md line 6; DISCLAIMER.md line 1). TOS.md line 10 describes the 2026-11-21 review as an **internal review, not an external lawyer opinion**.
- `node scripts/check-tos.mjs --release` passed on 2026-12-16 (`v2026.11.4`, effective 2026-11-21). [scripts/check-tos.mjs](../scripts/check-tos.mjs) enforces header version/effective dates, byte-identical packaged copies and manifest hashes (lines 91-157), release-mode finalization, fixed `FINAL_EFFECTIVE = '2026-11-21'` (line 37) and the operator/contact/venue checks (lines 542-569).
- **No v2026.11.5 exists yet.** A search on 2026-12-16 found no v2026.11.5 legal text, manifest entry or effective date; the version appears only as deferred/pending (CHANGELOG.md lines 88-89 and 203-204; [README.md](../README.md) line 87; [packages/advisers/README.md](../packages/advisers/README.md) line 62; RELEASING.md line 549; [README-zh.md](../README-zh.md) line 33; [QUICKSTART-zh.md](QUICKSTART-zh.md) line 65).
- **v2026.11.4 predates several data surfaces now in the code:** schema v23 (0.5.1, 2026-11-24) added `waiting_replies`, `handoffs`, `handoff_claims` and reserved delivery/payment columns (`deliveries.accepted_at/accepted_by/accept_method/accept_evidence_ref`, `payments.proof_sha256`) ([sqlite.js](../packages/advisers/lib/sqlite.js) lines 47-56, 563-614, 1092-1098); the 0.5.1 record explicitly kept legal texts at v2026.11.4 and deferred v2026.11.5 (CHANGELOG.md lines 198-204; RELEASING.md line 549). 0.6.0 adds/exposes local handoff, delivery acceptance, CSV import, opt-in encrypted bundles, `verify.html`, `disclosures ls` and `mcp print-config` (CHANGELOG.md lines 44-79; [HANDOFF.md](HANDOFF.md), [CSV-MIGRATION.md](CSV-MIGRATION.md), [PORTABILITY.md](PORTABILITY.md), [ENCRYPTED-HANDOFF.md](ENCRYPTED-HANDOFF.md)).
- PRIVACY's v2026.11.4 inventory lists tables only through v2026.11.4 (PRIVACY.md lines 29, 31-56); it does not list `waiting_replies`, `handoffs`, `handoff_claims`, acceptance columns, CSV import, portable bundles, context packs, `verify.html` or the `disclosures ls` view. TOS §9.1 (line 245) and §9.10 (line 283) list mail, KB, money, shell, briefs, credentials, `vault`, `export --encrypted` and `sync`, but not handoffs, CSV import, delivery acceptance, `export --bundle --encrypted` or `ADVISERS_BUNDLE_PASSPHRASE`. A targeted search of the v2026.11.4 TOS/PRIVACY found none of those newer terms (2026-12-16).
- TOS §2.2 says substantive changes bump the version and require re-confirmation for gated features (TOS.md line 59); the CLI consent gate likewise re-requires on version/text change (bin/advisers.js L1/L2 gate comment; 0.6.0 snapshot lines 14207-14213). A legal revision therefore has real release mechanics, not a docs-only edit.
- No legal-review, compliance, e-signature, notarization or trusted-timestamp claim is made for these surfaces: delivery acceptance is an operator-entered record, not an e-signature (CHANGELOG.md lines 50-53; [DELIVERY-RECEIPT.md](DELIVERY-RECEIPT.md) §Delivery acceptance); `verify.html` is an offline checksum verifier that checks internal consistency and does not validate external anchors (DELIVERY-RECEIPT.md §Verify offline and §Legal wording: what this pack is and is not); handoff expiry is a local-clock policy (HANDOFF.md line 82).

Current manifest hashes (manifest.json lines 10-30):

| Packaged file | Source | SHA-256 |
|---|---|---|
| `terms.zh-CN.md` | `docs/TOS.md` | `c5c3ba338e31858fad891d7730fb5b21226438307b4ef4980023773c656bf6eb` |
| `summary.zh-CN.md` | `docs/DISCLAIMER.md` | `35a7ef4386df1997f03993c21a44c18a9d4ca003d5bbc3ee1ac3de84a184b2f5` |
| `privacy.zh-CN.md` | `docs/PRIVACY.md` | `ec94ef7d6afcb50f7320304aba3b96f8c3b2de0775946bbd8b57e0003f2a535f` |
| `safety.zh-CN.md` | `docs/SAFETY.md` | `d349722de12ef28c5216e85fdeccdf1bf71568e3abf956487e74d48c477e9c30` |

**What only the owner/lawyer can decide or provide**

- Appoint/consult a lawyer; choose scope: v23 tables, 0.6.0 surfaces and any later pack-visible field that adds another data surface.
- Approve final text, version label and effective date; decide re-acceptance behavior; decide which external claims are allowed before and after the revision.
- Provide the legal wording. Agents must not draft binding legal text, edit hashed legal files or change hashes without an approved revision.

**Options**

| Option | Pros | Cons |
|---|---|---|
| **A. Full v2026.11.5 revision** covering all post-v2026.11.4 data surfaces, then bump manifest, packaged copies, references and gates | Closes the disclosure gap; supports external/commercial claims and the sales-pack legal gate; one coherent revision. | Lawyer cost/time; re-acceptance/consent churn; coordinated release; all v2026.11.4 references in docs/READMEs/templates must change; cannot ship before approval. |
| **B. Narrower scoped revision** (for example PRIVACY inventory plus TOS data/security paragraphs) | Smaller legal review; possibly faster. | Same version/hash/package/re-acceptance mechanics; may omit TOS boundaries (acceptance, encryption, liability) the lawyer wants; may require another bump later. |
| **C. Keep v2026.11.4 unchanged and restrict claims (safe default)** | No legal-text/hash churn; no re-acceptance change; no lawyer dependency. | Disclosure gap remains (starting with v23 tables in 0.5.1); external/commercial claims stay limited; sales-pack legal gate stays blocked. |

**Impact on next work**

- D10b is the legal gate (c) for the sales pack and stronger external claims; it does not block internal engineering or local CLI use.
- If activated, it is a release step: manifest.json, four packaged copies, `FINAL_EFFECTIVE`, release checks, TOS/PRIVACY/SAFETY/DISCLAIMER references in docs/READMEs/templates, and re-acceptance behavior. Pre-existing drift (Appendix A) belongs in the same approved change.
- Any later change that adds a pack-visible field or new data surface extends this review scope. 0.7.0 now carries operator-recorded delivery acceptance into receipt-pack manifests (`manifest.deliveries[].acceptance`, additive on manifest v2, shape-validated only, plaintext `acceptedBy`/`evidenceRef`) — that field is part of the D10b review scope.

**Safe default:** do not edit legal texts or hashes; keep v2026.11.4; make no legal-review, compliance, e-signature, notarization, trusted-timestamp or audit claim; keep operator-record/internal-consistency wording.

**Questions for the owner (D10b)**

1. Will you engage a lawyer for the post-v2026.11.4 surfaces? If yes, who and by when?
2. What is the approved scope: v23 tables, 0.6.0 features, 0.7.0 receipt-pack acceptance, and any later pack-visible field? Should context packs/bundles be included?
3. Is `v2026.11.5` the intended next version label, and what effective date and re-acceptance behavior do you want?
4. Which external claims (if any) may be made before the revision, and may the sales pack be sent once the legal gate clears?
5. Who signs off on the final legal texts and version/hash update?

## 4. D2 — Human gold / evaluation budget

**Current state**

- `humanGold` is explicit `null` with reason `pending-independent-review` in all five frozen 0.6.0 reports: `det.json:85-87`, `kb-retrieval.json:146-148`, `mail-local-gold-dev.json:187-189`, `mail-local-gold-heldout.json:179-181`, `model-contract.json:87-89` (under `eval/results/release-evidence-0.6.0/`). The evidence summary records that no independent human gold, live-model run, real mail account or real Windows client was measured; these are synthetic deterministic regression gates, not accuracy claims (`EVIDENCE.md` lines 26-35; QUALITY.md lines 140-156). `check-eval-report --release` passing 5/5 does not measure human gold.
- **The existing 150-case corpus is not independent human gold:** all 150 rows are synthetic with `review_mode: user_authorized_agent_double_review`; the two reviewer agents shared a model family; the repo forbids citing it as human gold ([eval/corpus/gold/README.md](../eval/corpus/gold/README.md) lines 10-12, 21, 109-118; `commitments.zh.gold.schema.json` lines 5, 63). Its checklist still leaves independent human double review unchecked (gold README lines 124-130). No `commitments.zh.gold.human.*` file exists (checked 2026-12-16).
- **Tooling exists** ([eval/human-gold/README.md](../eval/human-gold/README.md)): `make-review-packet.mjs` builds a blind packet outside the repo (default all 150 cases; `--limit N` selects a deterministic subset ranked by lowest `sha256(id)`; lines 8-11, 61-74); `compute-agreement.mjs` computes per-field and overall Cohen's kappa; `adjudicate.mjs` requires a third-person adjudication sheet and freezes `commitments.zh.gold.human.v1.jsonl` + manifest only when overall kappa is at least 0.70, otherwise records `frozen:false`; it never invents labels (adjudicate.mjs lines 1-33; README lines 25-70).
- No real reviewers have labelled a packet; no budget, reviewer identities or schedule is recorded. The workflow README says the set measures the deterministic local extractor (`capture`) until a separate live-model evaluation exists (lines 93-94); `modelQuality`/`liveModelQuality` stay null separately (QUALITY.md lines 146-148).
- **Reporting gap:** the quality schema supports `mode:"human-gold"` with numeric `metrics.kappa` and a corpus block ([quality-report.mjs](../eval/lib/quality-report.mjs) lines 51-58, 340-342), but the release evidence gate requires exactly five slots (`det`, `kb-retrieval`, `mail-local-gold:dev`, `mail-local-gold:heldout`, `model-contract`) and treats any other suite/split as unexpected ([scripts/check-release.mjs](../scripts/check-release.mjs) lines 56-62, 127-138). No script currently produces a `mode:"human-gold"` report (search of `eval/` and `scripts/`, 2026-12-16). A passed pilot that should appear in release evidence would therefore need an explicit reporting/release-gate design.
- No accuracy, human-gold or quality-superiority claim is allowed while `humanGold` is null (QUALITY.md lines 154-156, 221-237; [POSITIONING.md](POSITIONING.md) lines 58, 144).

**What only the owner can decide or provide**

- Whether to fund and run a pilot, and the budget.
- Two independent **non-implementer** human reviewers and a third adjudicator (the existing agent double review does not qualify).
- Scope: default 150-case synthetic corpus; a deterministic subset (for example `--limit 60`); or a real anonymized corpus. Real material is an owner-machine activity: packets stay off-repo, consent/privacy review is required, and only hashes/aggregates may be published (eval/human-gold/README.md lines 82-94; QUALITY.md lines 228-230).
- Whether to publish a passed or failed pilot, and what claims (if any) follow; whether live-model quality is also in scope.

**Options**

| Option | Pros | Cons |
|---|---|---|
| **A. No pilot; keep `humanGold=null` (safe default)** | No cost or reviewer time; honest; no privacy/independence disputes. | No human-gold or accuracy claim; sales/positioning cannot claim human-verified quality; every report keeps explicit null. |
| **B. Default synthetic 150-case pilot** with two independent non-implementer reviewers plus adjudicator; kappa >= 0.70 | Uses existing packet/agreement/adjudication scripts; covers the planned corpus; if passed, freezes a human-gold set for the deterministic path. | Reviewer/adjudicator time; synthetic only; can fail (a failed pilot must be reported, not hidden); does not establish live-model quality; release-evidence integration needs design. |
| **C. Scoped subset pilot** (for example `--limit 60` on the reviewed corpus; deterministic `sha256-lowest-id` selection) | Lower reviewer burden; faster signal; mechanically supported. | Departs from the default full-corpus scope; smaller n; still synthetic; subset/scope must be fixed and recorded; cannot be called full-corpus human gold. |
| **D. Real anonymized corpus pilot** (owner-supplied, off-repo, consent/privacy review) | Real-world relevance; more credible for buyers. | Privacy/consent/curation burden; cannot be committed or run in CI; needs owner material and likely extra legal/privacy review (D10b/D10a); separate from the synthetic default. |

**Impact on next work**

- Until D2 is decided and a pilot passes, `humanGold` stays null and no human-gold/accuracy wording is allowed; the five-slot release evidence should stay null by design.
- If approved, schedule depends on the owner recruiting two non-implementers plus an adjudicator. A passed freeze would need report/release-gate integration if included in release evidence; a failed gate must be recorded as a failed pilot, not relabelled or hidden.
- D2 does not block internal engineering, but blocks quality/accuracy claims in commercial materials.

**Safe default:** keep `humanGold=null`; fabricate no labels; make no accuracy or human-gold claim.

**Questions for the owner (D2)**

1. Do you want to fund a human-gold pilot? What budget and timeline?
2. What scope: full 150-case synthetic corpus, a deterministic subset (which size?), or a real anonymized corpus?
3. Who are the two independent non-implementer reviewers and the third adjudicator?
4. May a passed or failed pilot be published, and what claims may follow a pass?
5. Is live-model quality also in scope, or should a deterministic-path human-gold set be reported separately from `modelQuality`/`liveModelQuality`?
6. If real data is involved: who provides it and consent, where is it processed, and what privacy review is required?

## 5. D9 — MCP write surface and handoff claim

**Current state**

- **MCP stays 8 tools / 5 resources** ([MCP.md](MCP.md) lines 3, 19, 23, 99-110; [AGENT-INTEROP.md](AGENT-INTEROP.md) lines 10-11, 64-65; [mcp-server.js](../packages/advisers/lib/mcp-server.js) lines 1306-1387). Seven of the eight tools are read-only; the only write-ish tool, `advisers_capture_candidate`, creates a pending memory candidate only; `advisers_pack_verify` reads a directory (MCP.md lines 101-110; AGENT-INTEROP.md lines 21-26). No handoff, delivery-acceptance or CSV tool exists in MCP or DSH (search 2026-12-16; AGENT-INTEROP.md lines 64-65).
- **DSH stays 6 tools** (`advisers_brief`, `advisers_office`, `advisers_today`, `advisers_who`, `advisers_evidence`, `advisers_clients`), reading the real ledger through the read-only facade; `audited:false` ([packages/dsh-advisers/index.js](../packages/dsh-advisers/index.js) lines 663, 732, 785, 798, 811, 826; AGENT-INTEROP.md lines 15-17, 33-38, 77; MCP.md line 44).
- **Handoff is CLI/local-library only** (`handoff create|ls|show|claim|cancel`). The local CLI calls the library with clearance 3 (bin/advisers.js lines 13327, 13341, 13357, 13380, 13396; [HANDOFF.md](HANDOFF.md) line 81). A claim is a one-time **read receipt**: it writes only `handoff_claims`, the handoff status and one audit row; it changes no commitments/facts/preferences/schedules/clearance and never triggers an action ([handoff.js](../packages/advisers/lib/handoff.js) lines 18-24, 86; [sqlite.js](../packages/advisers/lib/sqlite.js) lines 592-614; HANDOFF.md lines 9-12, 39-45). `confersExecutionAuthority:false` is a code constant that cannot be passed in (handoff.js lines 22-24, 418-419).
- Secrecy is inherited as `min(3, max(explicit 0..3, matter.secrecy, client.secrecyDefault))`; rows above clearance are filtered before counting, and show/claim/cancel fail closed as not found (handoff.js lines 30-34, 67-68, 339-342; HANDOFF.md lines 32-38). Future MCP/DSH callers would have to pass clearance 0 explicitly (handoff.js lines 32-33, 67-68). No remote/agent HTTP surface exists; expiry is a local-clock policy, not external attestation/trusted timestamp (HANDOFF.md lines 81-82). `handoff` and `csv` are known commands subject to the L1 TOS gate (bin/advisers.js: they are in `KNOWN_COMMANDS` and not in `TOS_EXEMPT_COMMANDS`; 0.6.0 snapshot lines 14227-14253).
- `deliveries accept` is also CLI-only and operator-entered; it is explicitly not an e-signature, notarization, trusted timestamp or proof of receipt. Since 0.7.0 its record is carried into receipt packs as additive `manifest.deliveries[].acceptance`, shape-validated by both offline verifiers with an unverified warning. That remains a CLI/local pack-format change and D10b review item, not an MCP/DSH tool.
- Standing boundary (OWNER-DECISIONS.md; HANDOFF.md lines 78-80; CHANGELOG.md lines 90-91; README.md lines 88-89): no MCP claim tool was added; any future MCP claim must remain clearance 0 and `confersExecutionAuthority:false`.

**What only the owner can decide or provide**

- Whether any handoff surface is exposed over MCP/DSH: read-only views only, or a one-time claim receipt too; whether delivery acceptance or CSV import may also be exposed.
- If exposed: clearance policy (callers must pass 0; is that acceptable?), audit-sink policy, TOS/legal review (D10b), tool/resource names, contracts and docs.
- Whether handoff remains CLI-only by design, and sequencing against D13 and D10b.

**Options**

| Option | Pros | Cons |
|---|---|---|
| **A. Keep CLI-only; no new MCP/DSH tools (safe default)** | No new read/write surface; continuation notes stay out of host/model context; no tool-contract or TOS change; audit boundary unchanged. | Host agents cannot see or claim handoffs; D9 stays open; host workflows remain CLI-dependent. |
| **B. Add read-only handoff views over MCP/DSH only** (for example list/show; no claim) | Hosts can surface state under clearance 0; no write action; additive. | Exposes continuation content to host/model context (protected rows excluded at clearance 0); needs TOS/legal review, new tool/resource contract, audit/disclosure fields, tests and docs; does not serve the claim use case; changes tool counts. |
| **C. Add read-only views plus a one-time claim receipt over MCP/DSH** | Host can read and acknowledge; receipt/dedupe still available; `confersExecutionAuthority:false` remains false. | Adds a write-ish surface; needs fail-closed audit sink, request-id/dedupe, clearance/secrecy policy, contracts/tests/docs and TOS/legal review (D10b); tool counts change; scope-creep risk. Must be additive and owner-approved. |
| **D. Expose delivery acceptance or CSV import over MCP/DSH** | More host automation. | Conflicts with the documented read-mostly / no-business-actions boundary (AGENT-INTEROP.md lines 21-30); much broader write and audit/legal surface; needs its own owner decision and D10b; not recommended without explicit scope. |

**Impact on next work**

- Keeping D9 denied freezes MCP/DSH counts, contracts and docs; no engineering change is needed.
- Any approved change is an additive contract change: tool/resource counts, `contracts/**`, MCP/DSH docs, disclosure/audit behavior, tests/vectors and TOS/legal review; preserve clearance 0 and `confersExecutionAuthority:false`; a claim must never become execution authority.
- Coordinate with D13 (host exposure of plaintext handoffs) and D10b (legal review).

**Safe default:** keep D9 denied; no MCP/DSH handoff, acceptance or CSV tools; MCP 8/5 and DSH 6 unchanged; claim stays a CLI read receipt.

**Questions for the owner (D9)**

1. Should any handoff surface be exposed over MCP/DSH, or should handoff stay CLI-only?
2. If exposed: read-only views only, or a claim receipt too? Should claim remain a read receipt only (`confersExecutionAuthority:false`)?
3. Is clearance 0 for MCP/DSH callers acceptable, and what audit sink and disclosure fields are required?
4. Should delivery acceptance or CSV import also be considered, or remain CLI-only?
5. Who provides TOS/legal review and approval for any new surface, and what tool-count/contract change is approved?

## 6. D13 — Encrypted handoff boundary

**Current state**

- **Handoffs are plaintext in local SQLite** (schema v23 tables `handoffs`/`handoff_claims`; sqlite.js lines 595-614; HANDOFF.md lines 3-12, 75-77). Secrecy is an inherited local access filter, not encryption (handoff.js lines 30-34; HANDOFF.md lines 32-33). The default database is plaintext (PRIVACY.md line 58; TOS.md lines 245, 283).
- **Optional whole-DB vault:** explicit, non-transparent, file-level AES-256-GCM + scrypt encryption; normal commands need `vault unseal` first; it does not protect a running process, already-open DB or memory; not SQLCipher; not automatic ([AT-REST-VAULT.md](AT-REST-VAULT.md) lines 11-29; TOS.md lines 245, 283; PRIVACY.md line 58).
- **0.6.0 opt-in encrypted portable bundle:** `export --bundle <dir> --encrypted` / `import --bundle` use `ADVISERS_BUNDLE_PASSPHRASE` (at least 8 chars, env only, never stored). The payload is encrypted into `payload.enc.json` with AES-256-GCM/scrypt; `manifest.json` outer metadata (counts, tables, dataDigest, timestamps, encryption descriptor) and file names stay plaintext. `keyCheck` separates a wrong passphrase (`E_BUNDLE_PASSPHRASE`) from tampering (`E_BUNDLE_TAMPERED`); missing/wrong passphrase fails closed with zero writes. One passphrase; no recovery, rotation or multiple recipients; in-memory processing; plaintext bundle remains default; not DB at-rest encryption ([PORTABILITY.md](PORTABILITY.md) lines 72-98, 233-236, 302-304; bundle.js lines 19-27, 100, 139, 305-336, 988-1019; CHANGELOG.md lines 59-63).
- **Older whole-home encrypted export stays separate:** `advisers export --all --encrypted` (`ADVISERS_EXPORT_PASSPHRASE`; AES-256-GCM + scrypt N=16384, r=8, p=1) is an encrypted handoff/backup file, not automatic at-rest DB encryption ([ENCRYPTED-HANDOFF.md](ENCRYPTED-HANDOFF.md) lines 3-9, 19-30).
- **Legal texts do not describe bundle encryption:** TOS.md lines 245/283 and PRIVACY.md line 58 mention `vault`/`export --encrypted`/`sync` but not `export --bundle --encrypted`, `ADVISERS_BUNDLE_PASSPHRASE` or plaintext outer metadata (search 2026-12-16). This is part of D10b.
- No at-rest encryption claim is made for handoffs, and no fully encrypted bundle claim (metadata included). Current docs state the limits and that neither feature is a signature, notarization or trusted timestamp (ENCRYPTED-HANDOFF.md lines 25-30; HANDOFF.md lines 75-82; AT-REST-VAULT.md lines 27-29).

**What only the owner can decide or provide**

- Threat model for secret matters/handoffs: lost/stolen laptop, shared machine, sync folder, host/model exposure, backups/undo, cloud sync, key-recovery expectations.
- Whether plaintext local SQLite plus optional vault is acceptable, or whether handoff/secret-matter data must be encrypted at rest; if so, what level (field-level vs encrypted database store) and what key management, recovery, rotation and multi-recipient policy.
- Whether plaintext outer bundle metadata/file names are acceptable; whether vault use should be required/recommended for secret handoffs; what claims the product may make (any new claim needs D10b).

**Options**

| Option | Pros | Cons |
|---|---|---|
| **A. Keep the current boundary (safe default): plaintext local SQLite; explicit opt-in whole-DB vault; opt-in payload-encrypted bundle with plaintext outer metadata; document limits** | No new crypto/schema/format work; boundaries are honest; avoids key-recovery/support hazards. | Secret-matter handoffs stay plaintext at rest unless the user seals the vault; encrypted-bundle metadata is visible; may be insufficient if selective secret-matter at-rest protection is required. |
| **B. Add at-rest encryption for handoff/secret-matter content** (field-level or encrypted DB store) | Stronger at-rest boundary; could support a clearer encrypted-handoff statement without overstating. | Substantial crypto/design work (key derivation, schema/format, migration, backup/export/sync compatibility, read paths, performance, fail-closed); key management/recovery/rotation; cross-platform; D10b; risk of data loss; likely schema/format changes. |
| **C. Reduce encrypted-bundle metadata leakage** (encrypt/hide manifest metadata/file names or use an opaque container) | Smaller metadata leak than today. | Format compatibility, discovery/verification changes, tooling/docs/tests; still transport encryption, not at-rest; D10b. |
| **D. Policy-only: require/recommend vault sealing for secret matters; no code change** | Low effort; can be documented now. | Vault is non-transparent, does not protect a running process or backups, and may be inconvenient; cannot be described as transparent at-rest encryption. |

**Impact on next work**

- Determines what confidentiality the product can honestly claim and whether a larger encryption project is approved.
- D9 host exposure should not proceed without D13 clarity: exposing plaintext handoffs to host/model context changes the risk profile, especially for clearance-0 callers.
- D10b must cover any new encryption claim or data-surface description; current docs must stay honest (opt-in, payload-only, plaintext outer metadata, explicit vault, no SQLCipher, no automatic at-rest encryption).

**Safe default:** keep the current boundary; opt-in payload-encrypted bundle and explicit whole-DB vault; no at-rest handoff claim; no new encryption feature or claim without an owner decision.

**Questions for the owner (D13)**

1. What threat model should the handoff boundary address, and is plaintext local SQLite plus optional vault acceptable for secret matters?
2. Must handoff/secret-matter content be encrypted at rest? If yes, field-level or encrypted database store, and what key management, recovery, rotation and multi-recipient policy applies?
3. Is plaintext outer bundle metadata/file names acceptable, or should that be reduced/encrypted?
4. Should vault use be required/recommended for secret handoffs, or purely optional?
5. What may the product claim before and after any stronger encryption work, and who provides the D10b legal review?

## 7. npm credential, `next` dist-tag and deprecation

**Status: `next` and 0.5.1–0.6.0 deprecation completed 2026-12-19; the options and questions below are kept as the historical decision record.**

**Current state (2026-12-19 final; 0.6.0 snapshot in the body)**

- **Canonical npm state:** all six published packages (`advisers`, `advisers-core`, `advisers-office`, `advisers-policy-strict`, `advisers-bridge-hermes`, `dsh-advisers`) had `latest=0.6.0` and `next=0.5.1` at the 0.6.0 snapshot. **Final (checked 2026-12-19):** `latest=0.7.0` and `next=0.7.0` on all six; 0.5.1–0.6.0 deprecated (`Superseded by 0.7.0; use <pkg>@0.7.0.`); 0.3.0–0.5.0 were already deprecated; 0.7.0 is not. OIDC `Allow npm dist-tag` remains un-wired; OIDC does not cover `npm deprecate`.
- **Deprecation (final 2026-12-19):** 0.5.1–0.6.0 are now deprecated with `Superseded by 0.7.0; use <pkg>@0.7.0.`; 0.3.0–0.5.0 were already deprecated (and `dsh-advisers@0.2.0` has a broken-package message); 0.7.0 is current and not deprecated; pre-0.3 versions remain un-deprecated by owner choice. This matches the README statement that 0.6.0 and earlier are superseded.
- **Mirror caveat:** this environment's default registry is `https://registry.npmmirror.com`; on 2026-12-16 it returned stale `latest` for `advisers-core` (0.5.2) and `advisers-office` (0.5.3). Use `registry.npmjs.org` as the release source of truth ([RELEASING.md](RELEASING.md) §6 lines 214-231); mirror lag is not a publish defect.
- **Owner credential state:** on 2026-12-16 the local npm token returned HTTP 401. On 2026-12-19 the owner rotated the token; `npm whoami --registry=https://registry.npmjs.org/` returns `perrylink`, and the dist-tag/deprecate writes completed. The token is read from the credential file per process and was never printed.
- **Repo tooling does not manage dist-tags/deprecation:** [.github/workflows/publish.yml](../.github/workflows/publish.yml) exposes `release_tag=latest|next` for publish/stage; the OIDC trusted-publishing job only stages or publishes with provenance (lines 28-55, 119-232, 240-252); no dist-tag or deprecate step exists. [scripts/release.mjs](../scripts/release.mjs) accepts `RELEASE_TAG=next|latest` only for publish/stage (lines 5-9, 55-64, 267-268). [RELEASING.md](RELEASING.md) §7 says `dist-tag`/`deprecate` use owner npm credentials (lines 298-309); §10 marks them owner-only (lines 334-349); §0 forbids agents from deprecating or moving a tag without explicit owner approval (lines 32-34).
- **OIDC dist-tag is an opt-in npm capability, not wired in 0.6.0/0.7.0:** npm Trusted Publishing has an opt-in `Allow npm dist-tag` permission, default off and independent of direct publishing (GitHub Changelog, 2026-09-30). npm docs state CI/CD workflows can manage dist-tags with OIDC when enabled, requiring npm CLI 11.21.0+ (and 12.2.0+ on the 12.x line). The current publish workflow comment targets npm CLI >= 11.15.0 for staged publishing (publish.yml lines 240-246), so the runner version must be checked. This check found **no primary npm source** saying the OIDC dist-tag permission covers `npm deprecate`; treat deprecation as owner-credential or npm-web work unless npm confirms otherwise.
  - <https://github.blog/changelog/2026-09-30-opt-in-dist-tag-permissions-for-npm-trusted-publishing/>
  - <https://docs.npmjs.com/adding-dist-tags-to-packages>
  - <https://docs.npmjs.com/trusted-publishers>
- [scripts/verify-release.mjs](../scripts/verify-release.mjs) checks one requested `--tag` per run (default `latest`; lines 84, 342); after any `next` change, re-run with `--tag next`.

**What only the owner can decide or provide**

- A working npm credential: rotate/update the token, run commands in the owner's terminal/npm web UI, or explicitly authorize an agent to run them (never echoed or written to docs/logs).
- Or enable `Allow npm dist-tag` on the six packages' Trusted Publisher configurations and authorize a repo change adding an OIDC dist-tag workflow step (code/workflow/docs/tests; not in 0.6.0; CLI version must be verified). Deprecation may still need a token or npm web action.
- Whether to move `next` to `0.6.0` or leave it at `0.5.1`; whether and which versions to deprecate and the exact message (must point to a replacement, must not claim removal; RELEASING.md lines 307-309; deprecated versions remain installable; scope could be 0.5.1-0.5.3 or broader).
- Who executes, when, and whether the agent may execute with explicit approval; 2FA/OTP for owner-run actions.

**Options — `next` dist-tag**

| Option | Pros | Cons |
|---|---|---|
| **N1. Owner provides a working token; set `next` to 0.6.0 for all six** (owner-run or agent on explicit instruction) | Simple; no workflow/code change; fast once a valid credential exists. | Depends on owner credential recovery; token must never be echoed or written to docs/logs; requires a docs sweep and release-record update. |
| **N2. Owner enables `Allow npm dist-tag` on all six Trusted Publishers; add an OIDC dist-tag workflow step** | Tokenless and auditable; fits the OIDC publishing direction. | New workflow/code + tests + docs; six package settings; npm CLI 11.21.0+/12.2.0+; not in 0.6.0; deprecation may still need token/web; new CI write path needs review. |
| **N3. Leave `next=0.5.1` (safe default)** | No credential/workflow change; current docs truthful; no breakage for `latest` users. | `@next` users remain on 0.5.1; channel mismatch persists. |

**Options — deprecation**

| Option | Pros | Cons |
|---|---|---|
| **P1. Deprecate 0.5.1, 0.5.2 and 0.5.3 with a `Superseded by 0.6.0; use advisers@0.6.0.`-style message per package** (owner-approved wording) | Installers see a warning; aligns with the docs' superseded statement; does not remove installability. | Needs credential or npm web; sequence with the `next` move (0.5.1 is currently `next`); package-specific messages; owner must approve wording. |
| **P2. Leave old versions un-deprecated (safe default)** | No action; docs already say superseded; the deprecation chain currently ends at 0.5.0. | Users can install 0.5.x without an npm warning; documented-superseded mismatch remains. |
| **P3. Broader deprecation including pre-0.3 versions** | Cleaner signal. | Many old versions across six packages; historical artifacts; no user benefit established; bulk action needs explicit owner decision. |

**Safe sequencing if the owner proceeds:** decide credential path (N1 vs N2) -> move `next` to `0.6.0` -> verify both `latest` and `next` -> decide/deprecate 0.5.1-0.5.3 (after `next` no longer points at 0.5.1, or accepting that `@next` resolves to a deprecated version) -> sweep docs and update RELEASING §13 and OWNER-DECISIONS.

**Impact on next work**

- Both actions are owner credential/approval items; agents must not retry the 401 token blindly, publish, move tags or deprecate without explicit owner approval.
- Leaving `next=0.5.1` is not a security defect; `latest` = current release (0.6.0 at the snapshot; 0.7.0 after publish) is correct. It is a channel-truthfulness and release-hygiene item.
- Moving `next` makes current truthful statements (`next` still 0.5.1) stale across README.md, README-zh.md, QUICKSTART files, PERFORMANCE.md, package READMEs, RELEASING §13 and this page (search `next` + `0.5.1` on 2026-12-16); plan a docs sweep and `verify-release --tag next`.
- Deprecation messages must stay accurate (pointer to replacement; no removal claim). `npm unpublish` needs owner 2FA and is not a substitute.

**Safe default:** no npm change; `next` stays 0.5.1; 0.5.1-0.5.3 stay un-deprecated; docs state this honestly; do not echo or write the token anywhere.

**Questions for the owner (npm)**

1. How should we obtain npm write access: rotated/valid token, owner-run commands, npm web UI, or `Allow npm dist-tag` on six Trusted Publishers (plus an authorized workflow change)?
2. Should `next` move to `0.6.0`? If yes, who executes and when? May the agent execute with explicit approval?
3. Which versions should be deprecated, and what exact message per package? (At least 0.5.1-0.5.3, or broader?)
4. Should the `next` move happen before deprecating 0.5.1, and should the docs sweep follow immediately?
5. Is deprecation via OIDC out of scope (owner token/web only) unless npm confirms OIDC covers it?

## 8. Cross-cutting dependencies and sequencing

- **D1 -> D8:** ordering/purchase and evaluation depend on D1's entity, invoicing, licence texts and channel decisions; D8 is not independently answerable for ordering.
- **D1/D8 + D10b -> external sales pack:** COMMERCIAL.md lines 76-91 require both commercial decisions and the legal gate; 0.6.0 and 0.7.0 release evidence are green.
- **D2 -> quality claims:** no accuracy/human-gold wording until a pilot passes; a passed pilot still does not measure live-model quality.
- **D10b <-> D9/D13:** any new MCP/DSH surface, at-rest handoff claim or encryption claim needs legal review and a data-surface update; D10b still needs v23 tables and 0.6.0 features reviewed even if D9/D13 stay closed.
- **D13 <-> D9:** do not expose handoffs to host/model context before deciding the confidentiality boundary.
- **npm is independent of the decision items** but couples to docs/release records: when `next` or deprecation changes, update RELEASING §13, OWNER-DECISIONS, this brief and all current-state docs mentioning `next`.
- **Suggested owner order:** (1) D1/D8 commercial direction; (2) D10b legal scope; (3) D13 confidentiality boundary; (4) D9 exposure choice; (5) D2 pilot budget; (6) npm credential/OIDC and deprecation (mechanical once access and approval exist). Items can move in parallel where owner time allows.
- **What can proceed without the owner:** internal engineering, bug fixes, tests, docs hygiene and release-record corrections that create no prices, terms, legal text, human-gold labels or external claims; keep every safe default intact.

## Appendix A — Evidence hygiene notes (2026-12-16)

Observations while preparing the brief; not owner decisions and not reasons to edit legal texts/hashes. Re-check before the next release; fix in a normal docs pass.

- `CONTRIBUTING.md:13` cited `docs/TOS.md` as v2026.11.3 while the current legal texts are v2026.11.4; fixed to v2026.11.4 in the 0.7.0 docs pass.
- `docs/COMMERCIAL.md:153-160` was a 2026-11-24 status table; its release-evidence row was superseded by the 0.6.0/0.7.0 frozen evidence (updated in the 0.7.0 docs pass). Only owner-decision and legal-gate items remain blocking.
- Some 0.6.0-era status stamps and line numbers are being refreshed in the release-prep docs pass; re-check status stamps and line references against the final release tree before citing them. This does not change the decisions or the safe defaults above.
- The npm credential check used `registry.npmjs.org` directly; the default `npmmirror` mirror was stale for two packages on 2026-12-16 (see §7). External OIDC dist-tag facts were checked on 2026-12-16 and should be re-checked before implementing a workflow step.

Evidence paths are relative to the repository root; line numbers refer to the 0.6.0 snapshot (`v0.6.0` = `81cdcd6`, docs commit `a1c9efd`) unless noted. Frozen release evidence lives in gitignored `eval/results/release-evidence-0.6.0/` (0.6.0) and `eval/results/release-evidence-0.7.0/` (0.7.0); it is not committed.
