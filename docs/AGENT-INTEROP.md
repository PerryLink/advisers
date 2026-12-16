# Agent interop — calling Advisers from another agent host

Status: **0.7.0.** Distribution stance (plan 125 §C8):
Advisers is **called by hosts** — it is a local ledger/verification backend, not an
agent, not a connector platform and not a plugin marketplace. This page lists the
supported channels, one config per host, and the read-only boundary every host gets.
0.7.0 adds no host, MCP or DSH surface: the receipt-pack delivery-acceptance field
and full Chinese error hints are CLI/local surfaces. The host/version table below
records where the 0.6.0 print-config work landed; no host was newly verified in
0.7.0.

Two channels exist:

1. **MCP over stdio** (`advisers mcp --stdio`): the same 8-tool / 5-resource server
   for MCP hosts. Local process, one JSON-RPC request per line, <= 1 MiB per line.
2. **CLI** (`advisers ... --json`): the full product. Any host that can run a shell
   command can use every read model; a host does not need MCP.

There is one more first-party adapter: the **DSH bundle** (`dsh-advisers`), which is
not an MCP server — it registers six tools inside the DSH host and reads the real
ledger through the read-only facade.

## 0. The boundary every host gets

- **Read-mostly.** Seven of the eight MCP tools are read-only. The only write-ish
  call creates a **pending** memory candidate; it never accepts it and never writes
  the ledger. `advisers_pack_verify` only reads a directory.
- **No business actions are exposed.** No send mail/IM, no calendar write, no
  rescheduling, no payment, no e-sign, no CRM write, no OAuth, no file-system
  export/import over MCP.
- **Clearance 0 (fail closed).** Protected rows are filtered per item before
  counting/paging and only counted in `protectedExcluded`; no id/title/quote leaks.
- **Not exposed:** KB text, mail bodies/subjects/attachments, money amounts,
  context packs, bundles, raw export. Those stay in the CLI/ledger.
- **No network / no model.** The MCP process makes no outbound connection and never
  calls a model; `research`/`mail sync`/model paths are separate explicit CLI commands.
- **TOS-gated.** The server reads a ledger only after consent; there is no MCP path
  that accepts or resets the terms.
- **Audit is explicit.** MCP read calls write one `mcp.call` row when an audit sink
  is wired (`disclosure.audited:true`); if the host wires no sink the payload says
  `audited:false` plus one fixed warning. The DSH adapter never writes the local
  audit chain, so DSH disclosures are **always `audited:false`**.
- **Additive disclosure.** Successful reads carry an additive
  `disclosure{surface,tool,basis,callId,fields,view,clearance,protectedExcluded,
  truncated,audited,digest}` and per-row `view`
  (`verified|pending|historical|derived`). The legacy 8-tool/5-resource and DSH
  6-tool payloads are otherwise unchanged: stripping the new fields reproduces the
  0.4.3 bytes.

`view` is a local label, not truth: `verified` means a local evidence pointer
resolved at read time; `pending` means no local pointer resolved; `historical`
means the row is closed/superseded/expired; `derived` is a projection (clients).

### Print a host config (0.6.0)

```sh
advisers mcp print-config --host claude-code|cursor|codex|goose|openclaw \
  [--bin <path>] [--json]
```

Prints a copy-paste config snippet (JSON for Claude Code/Cursor/OpenClaw, TOML
for Codex, YAML for Goose) without writing a file, reading `~/.advisers`, or
opening a connection; it is TOS/consent-exempt like `--help`. The snippets match
the config guidance on this page and are **configuration-level guidance, not a
real-host verification** — the host status column below still applies. `--bin`
overrides the command path for installs where `advisers` is not on `PATH`;
`--json` returns `{ok,command,host,format,config}` where `config` is the exact
snippet string. MCP itself remains 8 tools / 5 resources and has no handoff or
CSV migration tools.

## 1. Host matrix

| Host | Channel | Local stdio? | 0.6.0 status |
|---|---|---|---|
| Claude Code | MCP stdio; modern 2026-07-28 or legacy auto-negotiated | yes | config documented and exercised by the CLI tests |
| Claude Cowork (Claude desktop) | plugin / local connector inside Claude | connector must run on the user's machine | **not shipped**: no Claude plugin bundle in 0.6.0; use Claude Code or the CLI on the same machine |
| OpenAI Codex | MCP stdio (Codex CLI/desktop MCP config) | yes | config guidance only; **not verified in 0.6.0**; `mcp print-config --host codex` prints the TOML |
| Cursor | MCP stdio (`.cursor/mcp.json`) | yes | config documented; Cursor uses legacy negotiation (falls back from modern) |
| Goose | MCP stdio extension (`config.yaml` `extensions`) | yes | config guidance only; **not verified in 0.6.0** |
| OpenClaw | MCP client (`mcp.servers`, stdio) | yes | config guidance only; **not verified in 0.6.0**, no ClawHub skill shipped |
| DSH (DeepSeek Harness) | first-party bundle `dsh-advisers` (six tools, not MCP) | n/a | ships with the 0.6.0 packages; `audited:false` |

Not supported (do not claim): ChatGPT/Claude.ai **cloud** MCP directories require a
remote URL/service; Advisers is local stdio and makes no service. Copilot Studio,
Dify, n8n and similar can only be reached through their own local bridge; none of
those bridges ship here. No plugin marketplaces, cloud relay, OAuth connector or
paid MCP listing.

The Claude Code and Cursor snippets are the ones also documented in
[MCP.md](MCP.md) and covered by the repo's stdio tests. Codex/Goose/OpenClaw
entries describe the same stdio server; their config file/UI names change between
host versions — re-check the host docs on install (facts re-checked 2026-11-22).

The repo ships `scripts/host-smoke.mjs`: an offline static check of the Claude
Code / DSH / Goose configuration and the DSH bundle manifest (§12). It installs
nothing and needs no host binary; a PASS there is configuration-level evidence,
not a real-host verification.

## 2. Claude Code

```sh
claude mcp add advisers -- advisers mcp --stdio
```

Project-level `.mcp.json` (same bytes as any stdio client):

```json
{
  "mcpServers": {
    "advisers": { "command": "advisers", "args": ["mcp", "--stdio"] }
  }
}
```

Claude Code negotiates modern MCP (`server/discover`); if it probes before you
upgrade, reconnect or set `MCP_PROTOCOL_NEGOTIATION=auto` (Claude Code caches a
failed probe for up to 7 days). `ADVISERS_MCP_MODERN=off` reverts the server to
legacy only. Windows: if `advisers` is not on `PATH`, use
`node C:\path\to\advisers\packages\advisers\bin\advisers.js mcp --stdio`.

## 3. Claude Cowork (planned, not shipped)

Cowork runs the assistant in a cloud environment and supports plugins whose
connectors run on the user's machine ("runs in each session"). A local stdio MCP
connector is therefore the only compatible shape. **0.5.1 does not ship a Claude
plugin bundle**, so do not advertise Cowork support: run Claude Code or the CLI on
the machine that holds the ledger. A future plugin package would wrap the same
`advisers mcp --stdio` command plus a skill; it would not add new tools or
privileges.

## 4. OpenAI Codex

Codex CLI/desktop has an MCP section (`mcp_servers`) in its config. Register the
same stdio command; the exact file path and field names follow the Codex version
in use:

```toml
[mcp_servers.advisers]
command = "advisers"
args = ["mcp", "--stdio"]
```

0.5.1 has **not** been exercised on a real Codex install; the command is the same
verified stdio server. `codex mcp add` (where available) is equivalent to the
snippet.

## 5. Cursor

`.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "advisers": { "command": "advisers", "args": ["mcp", "--stdio"] }
  }
}
```

Cursor still uses legacy negotiation; the server answers `initialize` exactly like
0.3.2 and the modern path stays unused. No Cursor plugin is shipped.

## 6. Goose

Goose reads stdio extensions from its `config.yaml` (`~/.config/goose/config.yaml`
on Linux/macOS; see the host docs on Windows):

```yaml
extensions:
  advisers:
    name: advisers
    type: stdio
    cmd: advisers
    args: ["mcp", "--stdio"]
    enabled: true
    timeout: 300
```

0.5.1 has **not** been exercised on a real Goose install. Goose is also a natural
host for the CLI channel if its MCP config changes.

## 7. OpenClaw

OpenClaw is an MCP client: register the same stdio server in its `mcp.servers`
config and point command/args at `advisers mcp --stdio`. Advisers is the
ledger/evidence backend, not a channel: OpenClaw keeps its own agent loop and
channels. 0.5.1 ships no ClawHub skill and has **not** been exercised on a real
OpenClaw install; do not claim a verified integration.

## 8. DSH (DeepSeek Harness)

`packages/dsh-advisers` is a first-party bundle, not an MCP server. Enable it in
the DSH profile; it registers:

| Tool | Kind |
|---|---|
| `advisers_brief` | in-memory intent brief, no ledger |
| `advisers_office` | writes DOCX/XLSX/PPTX/XMind/Mermaid/draw.io inside `config.workspace` |
| `advisers_today` | read-only real ledger |
| `advisers_who` | read-only real ledger |
| `advisers_evidence` | read-only real ledger |
| `advisers_clients` | read-only real ledger |

Configuration (`apply(ctx, config)`): `home` (absolute path; default
`ADVISERS_HOME` or `~/.advisers`), `mode` (`auto|preview`; `preview` is the exact
0.2.x kill switch), `workspace` (confines `advisers_office` writes). Reads are
TOS-gated, at clearance 0, over a read-only connection (no HOME write lock, no
migration, no HOME creation, no ledger writes). If no ledger/facade is available
the adapter returns the marked `preview` with `source:"preview-no-ledger"` instead
of fake data; gate failures are structured errors, never empty data. DSH
disclosures are `surface:"dsh"` and `audited:false`.

Install, upgrade and rollback (non-official bundle):

```sh
dsh plugin --profile main add dsh-advisers advisers-core
dsh --profile main --dump-config | grep -A4 dsh-advisers   # expect the dsh-advisers layer
# upgrade / rollback (non-official entries have no host-side Update):
dsh plugin --profile main remove dsh-advisers
dsh plugin --profile main add dsh-advisers@<exact-version> advisers-core@<exact-version>
```

The bundle is a normal npm package; pin the same version for the bundled
`advisers`/`advisers-core`/`advisers-office` dependencies when reproducing a host
install. DSH 0.2.3-alpha.2 has **no official third-party marketplace** (only
experimental custom plugin indexes), so an "official listing" must not be claimed.
See [section 13](#13-dsh-discovery-and-catalog-2026-11-24) for the community
catalog facts and the submission entry draft.

## 9. Tool catalogue (MCP, unchanged from 0.4.3)

| Tool | Read/write | Note |
|---|---|---|
| `advisers_today` | read | open-commitment counts + capped list |
| `advisers_commit_ls` | read | commitments; `{all:true}` includes done/dropped |
| `advisers_who` | read | `mine` vs `waiting` |
| `advisers_evidence` | read | evidence traceback for `cm_*`/`fact_*`/`pref_*` |
| `advisers_remind` | read | current due reminders; no delivery, no network |
| `advisers_clients` | read | client projection (`list`/`show`); no note bodies |
| `advisers_capture_candidate` | whitelisted write | creates a **pending** candidate only |
| `advisers_pack_verify` | read-only verify | evidence-pack/receipt directory checks (not context packs) |

Resources: `advisers://today`, `advisers://commitments`, `advisers://who`,
`advisers://evidence`, `advisers://clients`. Always 8 tools / 5 resources; DSH
always 6 tools. A host must not be told the catalogue changed in 0.5.0 — the
additive `view`/`disclosure` fields are not new tools.

## 10. CLI channel (smallest integration)

Any host that can run a local command gets the same read models as JSON, and the
commands a host must never auto-run are exactly the destructive/egress ones:

```sh
advisers status --json
advisers today --json
advisers who --json
advisers evidence show cm_123 --json
advisers deliveries --receipt --client cl_123 --json
advisers evidence verify <dir> --json       # offline, exit 0/1
advisers context-pack verify <dir> --json   # offline, exit 0/1 (read-only)
```

Do not wire a host to `import --replace`, `purge`, `restore`, `mail sync`,
`research --web`, `context-pack create`, or model commands. Those are operator
decisions with their own consent/backup surfaces.

## 11. Compatibility and verification

- MCP legacy names/parameters/payloads are frozen; 0.5.0 only adds fields. Strip
  `disclosure` and row `view` and the 0.4.3 bytes are reproduced (tests assert it).
- `ADVISERS_MCP_MODERN=off` returns the server to legacy-only in one restart.
- Repo verification: `test/mcp-server.test.js`, `test/mcp-clients.test.js`,
  `test/cli-mcp-json.test.js`, `test/mcp-modern*.test.js` for the MCP surface;
  `packages/dsh-advisers/test/` for the DSH adapter; `scripts/mcp-dev.mjs` for a
  two-process stdio smoke. No real third-party host integration test ships in
  0.5.1; host-specific claims above are configuration guidance, not CI evidence.

## 12. Static host smoke (no host install)

`scripts/host-smoke.mjs` is the offline contract check for the three
first-wave hosts. It reads this repo only — no host binary, no network, no
`~/.advisers` read/write — so it can run in CI and on a clean checkout.

```sh
node scripts/host-smoke.mjs --json                 # all checks, machine-readable
node scripts/host-smoke.mjs --host claude          # one host: claude|goose|dsh
node scripts/host-smoke.mjs --print-config goose   # paste-ready snippet
node scripts/host-smoke.mjs --claude-config ~/.claude/.mcp.json   # optional live file
node scripts/host-smoke.mjs --goose-config "$HOME/.config/goose/config.yaml"
node scripts/host-smoke.mjs --dsh-version 0.2.3-alpha.2
node scripts/host-smoke.mjs --self-test            # detector fixtures (offline)
```

What it checks: the `advisers` bin entry and `advisers mcp --stdio` dispatch; the
documented Claude Code `.mcp.json`, Goose `config.yaml` and DSH install snippets
(optionally against a real user file passed with `--claude-config` or
`--goose-config`); the `dsh-advisers` manifest (`dsh.bundle.patch`, engines,
lockstep version and dependency pins, tarball allowlist) and its six registered
tools; the corrected DSH catalog facts and submission draft (§13). Exit codes:
0 pass/skip, 1 fail, 2 usage.

What it does **not** verify: a real installation, a real host version, an actual
ledger read through a host, or any host-side permission prompt. Do not turn a
PASS into "verified on Claude Code/Goose/DSH"; the only honest wording is
"configuration-level static check passed on <date>", plus the host version if a
real-machine run is actually attached.

Host-smoke evidence record (one row per attempt; keep usernames/paths out of the
repo):

| Field | Value |
|---|---|
| host / host version | e.g. Claude Code <version>, DSH 0.2.3-alpha.2, Goose <version> |
| OS / Node | e.g. Windows 11 24H2 / Node 22.16.0 |
| date (Asia/Shanghai) | YYYY-MM-DD |
| command | `node scripts/host-smoke.mjs --json` plus the host install command |
| repo/version | git tag or `advisers --version` |
| result | PASS/FAIL + failing check ids |
| output digest | optional SHA-256 of the `--json` output |
| evidence boundary | static only / real install (say which) |

As of 2026-11-24 no real-machine install of the three first-wave hosts is
recorded for this line: the hosts are configuration-level only until an owner
clean-machine run is attached to release evidence. "The repo ships the config we
document" and "a human installed it on a clean machine" are different claims and
must be written as such.

## 13. DSH discovery and catalog (2026-11-24)

Facts re-checked 2026-11-24 against npm `dsh-plugin-catalog@2026.1124.26844`
(CC0 community list, <https://github.com/awesome-dsh-plugin/awesome-dsh-plugin>):

- The catalog's `index.json` — the file a DSH custom index source reads — contains
  **6,808 plugins**; **159 entries** have a `PerryLink/*` title. (The npm package
  description still advertises the larger raw `plugins.json` entry count; that is
  not the index hit count.)
- The publisher is already present: `dsh-famling` (PerryLink) is listed and its
  description already references the read-only Advisers brief.
- **`dsh-advisers` has no catalog entry yet** (0 matches in both files in the
  2026-11-24 snapshot). The gap is one submission, not a new publisher.
- DSH 0.2.3-alpha.2 does not ship an official third-party marketplace; it has
  experimental custom plugin indexes only. "Submit to the official market" is not
  an available action today; the community catalog is the actionable listing.

Submission entry draft — the catalog takes one YAML file per plugin,
`data/plugins/<owner>__<repo>.yml` (monorepo subpackage:
`data/plugins/PerryLink__advisers--packages-dsh-advisers.yml`, `url` points at the
subdirectory and `name` is `owner/repo#subname`):

```yaml
url: https://github.com/PerryLink/advisers/tree/main/packages/dsh-advisers
name: PerryLink/advisers#dsh-advisers
category: workflow
description:
  en: Local commitment, delivery and evidence ledger for independent consultants, exposed as six DSH tools (read-only today/who/evidence/clients views plus brief and workspace-confined Office file builders).
  zh: 本地承诺、交付与证据账本，以六个 DSH 工具提供只读 today/who/evidence/clients 视图，以及 brief 与限定在工作区内的 Office 文件生成。
```

Category: `workflow` (the bundle is a commitment/delivery/evidence workflow, not a
chat or memory UI; maintainers fix a near-miss category, they do not reject it).
The description must stay code-accurate: six tools, read-only ledger views,
`advisers_office` writes only inside `config.workspace`, no network and no model
call. Do not add superlatives.

PR draft (one file only; the generated READMEs are regenerated on merge):

```text
Title: Add PerryLink/advisers#dsh-advisers

Body:
This adds one catalog entry for dsh-advisers, the first-party DeepSeek Harness
bundle in the Advisers monorepo (packages/dsh-advisers).

- What it is: six DSH tools on a local ledger — advisers_brief, advisers_office,
  and read-only advisers_today / advisers_who / advisers_evidence /
  advisers_clients. advisers_office writes only inside the configured workspace;
  the ledger views make no network call and never write the ledger.
- Install: dsh plugin --profile main add dsh-advisers advisers-core
  (Node >=22.16; bundle engines.dsh >=0.2.1-rc.5 <0.3.0).
- Manifest: packages/dsh-advisers/package.json declares
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } }; the patch is in the repo.
- Evidence: node scripts/host-smoke.mjs --host dsh --json passes in the repo
  (configuration-level static check only — not a real-host verification).
- License: software is PolyForm Noncommercial 1.0.0 (source-available; commercial
  use requires a separate written licence), docs are CC BY-NC-SA 4.0.
- Related: dsh-famling already references the read-only Advisers brief.

Entry file: data/plugins/PerryLink__advisers--packages-dsh-advisers.yml.
```

Submission checklist (from the catalog's contributing guide, 2026-11-24):

- [ ] `dsh.bundle` manifest declared in the package (yes:
  `packages/dsh-advisers/package.json`).
- [ ] `cordis.patch.yml` present (yes).
- [ ] repo at least one day old and actively maintained (yes).
- [ ] GitHub topic `dsh-plugin` added to the repo (owner action; not verifiable
  from the catalog snapshot).
- [ ] description states only what the code does (draft above).
- [ ] one entry file; no hand-edited README.

Do not say: "official marketplace listing", "verified on DSH", "catalog 0 hits",
"publisher starting from zero", or "the raw-entry count is the index count".

## Related

- [MCP.md](MCP.md) — protocol, tools, resources, error codes, audit rules.
- [LEDGER-READ-API.md](LEDGER-READ-API.md) — the DSH read-only facade.
- [POSITIONING.md](POSITIONING.md) — why distribution is "called by hosts".
- [CONTEXT-PACK.md](CONTEXT-PACK.md) — the hand-off artifact for a human/agent recipient.
- [PRICING.md](PRICING.md) — price-page skeleton; D1 has not decided prices (not an offer).
- [COMMERCIAL.md](COMMERCIAL.md) — commercial-licensing process, private inquiry, evaluation summary, sales-pack inventory.
- [FAQ.md](FAQ.md) — commercial-licensing FAQ (12 answers, pending items marked).
