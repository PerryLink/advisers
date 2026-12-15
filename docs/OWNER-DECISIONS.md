# Owner decisions open after 0.6.0

Date: 2026-12-15. This page is an honest index of decisions that 0.6.0 does
**not** make for the owner. Nothing here is a price, legal text, quotation,
commercial offer, signature service or compliance claim.

| ID | Decision | Status in 0.6.0 | What is still needed |
|---|---|---|---|
| D1 | Pricing and licence terms | Not decided. [PRICING.md](PRICING.md) remains a skeleton; no price or offer is stated. | Owner decision on pricing/licence; update PRICING/COMMERCIAL and legal review. |
| D8 | Commercial licensing / ordering | Not decided. [COMMERCIAL.md](COMMERCIAL.md) describes only the process/inquiry channel. | Owner decision on terms, ordering and who may sell; no invented commercial terms. |
| D10b | Legal texts v2026.11.5 | Not adopted. Legal texts remain **v2026.11.4** (TOS/PRIVACY/SAFETY/DISCLAIMER). 0.6.0 adds local handoff, delivery-acceptance, CSV import, encrypted bundles and a browser receipt verifier; legal review of those surfaces is still an owner decision. | Owner/legal review and versioned legal files; do not silently edit the hashed legal texts. |
| D2 | Human gold / evaluation budget | `humanGold` remains `null` in quality evidence; no synthetic labels are presented as human accuracy. | Owner budget/reviewers if a human gold set is wanted. |
| D9 | MCP write surface / handoff claim | No new MCP/DSH tools: MCP stays 8 tools / 5 resources, DSH 6. The CLI has local `handoff` commands and `deliveries accept`; a claim is a read receipt, not authority. | Owner decision if any MCP claim/write tool is allowed later (must remain clearance 0 and `confersExecutionAuthority:false`). |
| D13 | Encrypted handoff boundary | 0.6.0 ships opt-in **encrypted portable bundles** (AES-256-GCM payload, plaintext outer manifest metadata) and the older encrypted whole-home export. Handoffs themselves remain plaintext in the local SQLite ledger; this is not at-rest secret-matter encryption. | Owner decision on stronger at-rest encryption/secret-matter handoff claims. |
| npm token | `next` dist-tag / deprecating old versions | Not changed. npm `next` still points at 0.5.1; the local npm token has returned 401. Publishing goes through GitHub OIDC. | Owner npm credential action (or enable the opt-in npm OIDC dist-tag permission for the publish workflow) and deprecation decision. |

Also out of scope unless the owner asks: cloud/SaaS, automatic sending, CRM,
invoicing, e-signature services, legal advice and automatic AIGC labels. The
current legal texts and disclaimers remain the source of truth. See
[RELEASING.md](RELEASING.md), [SECURITY.md](SECURITY.md) and
[QUALITY.md](QUALITY.md).
