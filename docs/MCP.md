# MCP 接入（stdio；legacy 协商 2024-11-05 / 2025-06-18 / 2025-11-25 + modern 2026-07-28 dual-era）

状态（2026-12-16，**0.7.0 已发布**；npm `latest` 与 `next` 均为 `0.7.0`；0.5.1–0.6.0 已 deprecate）：0.6.0/0.7.0 均未改变 MCP 工具面（仍 **8 工具 / 5 resources**）或 DSH 工具数（6）；0.7.0 的回执验收字段与全量中文错误 hint 属于 CLI/本地能力，不新增 MCP/DSH tool。回顾 0.5.0 状态：0.4.0 把 MCP 从“仅 legacy”升级为 **dual-era** 服务器——同一进程既服务 legacy `initialize` 生命周期，也服务无状态的 modern `2026-07-28` 请求（`server/discover` + 每请求 `_meta` + `resultType` envelope）；**工具面不变**（8 工具 / 5 resources），KB 与邮件仍**不暴露**给 MCP/DSH。legacy 面的名字、参数、payload 形状与 0.3.2 逐字节一致；`ADVISERS_MCP_MODERN=off` 可一键退回 0.3.2 行为。

0.5.0 只加**披露元数据**、不改工具/资源数量：五个只读工具与五个 resources 的成功结果多一个 additive `disclosure` 块和逐行 `view` 标签（§3.5），MCP 写入的审计行 `mcp.call` 的 reason 带上 callId/计数/字段名/digest；DSH 适配器不写本地审计链，因此 DSH 的 `audited` 恒为 `false`。剥掉 `disclosure` 与 `view` 后，0.4.3 的 payload 逐字节复现（测试断言）。

- **0.2.0 库**：MCP server 已从 `bin/advisers.js` 抽成可测试库 `packages/advisers/lib/mcp-server.js`（工厂 `createMcpServer({store, ledger | loadLedger, version, audit, clearance})`）。0.3.2 起库提供 **6 个只读工具 + 2 个白名单工具 + 5 个只读 resources**（客户只读投影见 §3.4）。
- **CLI 入口（已接线，2026-11-17）**：`advisers mcp --stdio` 与库是同一实现——`bin/advisers.js` 只负责注入 home/store/ledger/version/audit，然后调用 `createMcpServer(...).serve()`；8 工具 + 5 resources 均从 CLI 可用，并自 `0.2.0` 起随 npm 包发布（2026-11-17 已上 `latest`）。仓库内的 `node scripts/mcp-dev.mjs` 保留为开发/双进程冒烟入口，不再是试用新接口的前提。
- **0.2.3 变化（性能/健壮性，协议面不变）**：`initialize` 只做协议初始化，不再预加载整个账本——可写 store 与逐工具的部分加载推迟到首次 `tools/call`（200k 行账本上 init 从 1.85s 降到 91ms）；只读调用走无锁只读快照，可在 `ui` 等长期写者持锁时工作；协议面当时仍是 7 工具 + 4 resources（0.3.2 起为 8 工具 + 5 resources）。
- **0.3.0 变化（见 §3.1/§5.1）**：
  1. **legacy 协议协商**：`initialize` 回显客户端请求的受支持版本（2024-11-05 / 2025-06-18 / 2025-11-25）；缺失或未知版本回退 **2024-11-05**。
  2. **列表输出上限**：每个列表型工具**先做 per-item clearance 过滤、再截断、再计数**，返回 additive 的 `total`/`truncated`（`who` 用 `mineTotal`/`waitingTotal`）与 `clearance`/`protectedExcluded`；大账本上 today/commit_ls/remind 不再因内容分类器 100k 字符上限返回 `CONTENT_BLOCKED`，小账本行为逐字段不变。
- **0.4.0 变化（dual-era，见 §5.1）**：新增 modern 无状态 `2026-07-28` 服务路径（`server/discover`、每请求 `_meta`、`resultType`/`ttlMs`/`cacheScope` envelope、`-32022` 版本错误），与 legacy 同进程并存；modern 只由显式方法 allowlist 服务，payload 与 legacy 同源、逐字节一致。契约新增 `contracts/mcp/versions-v2.json` + `responses-v2.schema.json` + `vectors/mcp/modern.vectors.json`（additive，v1 冻结件不动）。
- **0.4.0 边界：KB/邮件不暴露**：MCP/DSH 工具与 resources **没有**新增 KB 或邮件面；KB 内容与邮件正文只在本地 CLI/账本中存在（见 [KB.md](KB.md)、[CLI-JSON.md](CLI-JSON.md)）。
- **性质**：stdio、本地、只读为主；不联网、不调模型、不读 API key，也不含 MCP client（不做通用 ingest/编排）。

## 0. 一句话

把承诺账、到期、证据与今日要事以 MCP 暴露给 Claude Code / Cursor / Copilot Studio 等主 agent；写入口只有“产生待确认候选/校验回执”两种，账本只由本地人工命令修改。

## 1. 入口

### 1.1 CLI（8 工具 + 5 resources，已接线）

```sh
advisers mcp --stdio
```

stdin 一行一个 JSON-RPC 请求，stdout 一行一个响应，stderr 只放进程诊断。使用 `ADVISERS_HOME`（默认 `~/.advisers`）下的 SQLite/审计链；每次 `tools/call` 会写一条审计行，写调用在审计失败时 fail-closed（候选回滚、返回 `isError`）。

### 1.2 仓库内库入口（开发/双进程冒烟）

```sh
# 在仓库 checkout 根目录运行；scripts/ 不在 npm 包内，所以这只是开发入口
ADVISERS_HOME=/tmp/advisers-mcp node scripts/mcp-dev.mjs
```

`scripts/mcp-dev.mjs` 和 CLI 接线到同一个 `createMcpServer` 工厂、协议面相同；它用于在不经过 bin 时验证库，或做真实双进程 stdio 冒烟。

首次运行会在 `ADVISERS_HOME` 下创建 `state.db` 与 `audit.key`；若已有旧版 `state.json`，会像 CLI 一样一次性迁移进 SQLite。

### 1.3 DSH 适配器：读真实账本（只读），不是 MCP 端

`packages/dsh-advisers` 是 **DSH 宿主内的工具适配器**（0.3.2 起 **6 个工具**），不是 MCP server，也不经过本文件的 JSON-RPC 协议。0.3.0 起它的三个账本读工具（`advisers_today`/`advisers_who`/`advisers_evidence`）通过受控只读门面 `advisers/lib/ledger-read.js` 读 **真实本地账本**（`docs/LEDGER-READ-API.md`）：只读连接、不取 HOME 写锁、不迁移、不建 HOME、不写库、TOS 已接受记录门禁、clearance=0；`advisers_today`/`advisers_who` 用窄承诺索引投影，`advisers_evidence` 用主键点查，不装载整账本。0.3.2 的 `advisers_clients`（list/show）经同一门面的 `readClientList`/`readClientById` 读客户只读投影（SQLite 客户表；JSON store 返回空列表并标 `customerEntities:false`，不造假数据）；无库/门面不可用仍回退 marked preview，show 在 preview 下返回结构化 `CLIENT_NOT_FOUND`，绝不用空 client 冒充真实存在。

**preview 只是回退标记**：无库（首次运行）、门面不可用（旧 `advisers` 包 / 宿主无 `node:sqlite`）或 `config.mode: "preview"` 时，才回退到 0.2.x 的 marked preview（`preview: true`、`source: "preview-no-ledger"`、`note`，渲染以 `[preview: no ledger]` 开头）；TOS/vault/schema/损坏/忙等其它门禁失败必须返回结构化 `LEDGER_*` 错误，**不得**用空数据冒充“没有”。

要读**逐字段同源视图**，仍可用 CLI（`advisers today --json` / `who --json` / `evidence show <id> --json`）或本文件的 `advisers mcp --stdio`（真实 SQLite 账本，只读视图）。DSH 的 `advisers_office` 仍只写 `config.workspace` 内的文件。

## 2. 客户端配置片段

以下三种客户端都用同一份 stdio 配置。仓库 checkout 里也可把命令换成 `node /path/to/advisers/scripts/mcp-dev.mjs`（开发入口，`scripts/` 不在 npm 包内）。

### 2.1 Claude Code

```sh
claude mcp add advisers -- advisers mcp --stdio
```

等价的项目级 `.mcp.json`：

```json
{
  "mcpServers": {
    "advisers": {
      "command": "advisers",
      "args": ["mcp", "--stdio"]
    }
  }
}
```

### 2.2 Cursor（`.cursor/mcp.json`）

```json
{
  "mcpServers": {
    "advisers": {
      "command": "advisers",
      "args": ["mcp", "--stdio"]
    }
  }
}
```

### 2.3 Copilot Studio（本地 MCP 工具）

在“工具 → 添加工具 → MCP”里填：

| 字段 | 值 |
|---|---|
| 名称 | `advisers` |
| 传输 | `stdio` |
| 命令 | `advisers` |
| 参数 | `mcp --stdio` |

> 三个客户端都只需要本机可执行的 `advisers`（或 `node` + 脚本路径）；不需要 URL、端口、token 或出网。Windows 下若 `advisers` 不在 `PATH`，在命令里写 `node`、参数里写 `C:\path\to\advisers\packages\advisers\bin\advisers.js mcp --stdio`。

## 3. 工具

| 工具 | 读写 | 说明 |
|---|---|---|
| `advisers_today` | 只读 | 未结承诺计数 + 未结承诺列表 |
| `advisers_commit_ls` | 只读 | 承诺列表；`{all:true}` 含已完成/已搁置 |
| `advisers_who` | 只读 | 谁欠谁：`mine`（我/agent）vs `waiting`（第三方） |
| `advisers_evidence` | 只读 | `cm_*`/`fact_*`/`pref_*` 的回溯来源（session#turn + 引文） |
| `advisers_remind` | 只读 | 当前到期提醒（不投递、不联网） |
| `advisers_clients` | 只读 | 客户只读投影：`{action:"list"}` 客户行 / `{action:"show", id}` 单个客户（项目、计数、未完成、时间线）；无备注正文、无对话原文 |
| `advisers_capture_candidate` | 白名单写 | **只产生 pending 记忆候选**，绝不自动 accept、绝不写账本 |
| `advisers_pack_verify` | 只读校验 | 校验证据包/回执目录（`manifest.json`/`README.txt`/`SHA256SUMS`[+`receipt.docx`]）；0.5.1 起按 `manifest.format` 追加分派 context pack（`advisers-context-pack`）离线校验 |

### 3.1 输出上限、截断与 clearance 字段（0.3.0）

列表型工具的返回都带显式上限，避免大账本把正常查询变成内容分类器的 fail-closed 错误：

| 工具 | 上限 | 附加字段（additive） |
|---|---|---|
| `advisers_today` | 最多 20 行承诺 | `open`/`total` = 过滤后真数；`truncated`；`clearance`、`protectedExcluded` |
| `advisers_commit_ls` | 默认 50 行；`limit` 可设 1..200 | `total`、`truncated`、`limit`、`clearance`、`protectedExcluded` |
| `advisers_who` | `mine`/`waiting` 各 20 行 | `mineTotal`、`waitingTotal`、`truncated`、`clearance`、`protectedExcluded` |
| `advisers_remind` | 20 条提醒 | `total`、`truncated`、`clearance`、`protectedExcluded` |
| `advisers_evidence` | `sources`/`missing` 各 20 条 | `sourcesTotal`、`missingTotal`、`truncated`、`clearance`；保护记录返回 `protectedExcluded: 1` 且内容全空 |
| `advisers_clients` | list 默认 20 行（`limit` 1..50）；show 的 `timeline` 默认 20 行（`timelineLimit` 1..50），`open.mine`/`open.waiting` 各 20 | list：`total`、`truncated`、`limit`、`clearance`、`protectedExcluded`；show：`timelineTotal`、`timelineTruncated`、`clearance`、`protectedExcluded`；客户行/项目行各带 `counts` 与 `nextDueAt` |

语义（0.3.0 契约，实现 `packages/advisers/lib/mcp-server.js` 的 `MCP_OUTPUT_LIMITS` 与 `boundPayload`）：

- **先过滤后计数**：`total` 是 per-item clearance 过滤后的真数；截断不改变它，`truncated: true` 只表示"还有行没发"，不要把截断结果当成全部账本。
- **clearance 默认 0（fail closed）**：是 server 进程的配置，不是工具参数（CLI `advisers mcp --stdio` 固定 0；嵌入方可传 `createMcpServer({clearance})`，非法/负值回落 0）。`secrecy` 高于 clearance 的记录只计入 `protectedExcluded`，不返回 id/标题/引文任何字段。
- **最后一道字节保护**：序列化后仍超过 64 KiB 时，最长的列表继续对半截断并置 `truncated: true`（仍先于内容分类器），避免单个超长证据数组把结果变成 `CONTENT_BLOCKED`。
- **客户投影（0.3.2）**：`advisers_clients` 的每个客户先按 `effectiveSecrecy = max(client.secrecyDefault, matter.secrecy)` 过滤其 matter（及客户端备注），再计数/分页；被过滤对象只计入 `protectedExcluded`，不返回 id/标题/备注。list 行只含身份、标签、精确计数、`nextDueAt`、`clearance`、`protectedExcluded`；show 额外返回项目摘要、`open.mine/waiting` 和仅由 delivery/commitment 构成的派生时间线（`at DESC → delivery > commitment → id ASC`）。**不返回任何备注正文或对话原文**；未解析 matter 的 delivery 视为 protected。客户数据仅存于 SQLite：`ADVISERS_STORE=json` 时工具返回结构化 `isError`（`customer data requires the SQLite ledger (ADVISERS_STORE=sqlite)`），不崩溃、不返回空假数据。
- **小账本不变**：未超上限时，除上述 additive 字段外，旧工具的名字/参数/返回形状逐字段一致；旧客户端忽略新字段即可。

### 3.2 候选写入（必须人工 accept）

```json
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/call",
  "params": {
    "name": "advisers_capture_candidate",
    "arguments": {
      "action": "把修订报价单发给王工",
      "quote": "周一前把修订报价单发给王工，抄送李总",
      "creditor": "王工",
      "dueAt": "2026-11-24T10:00:00+08:00"
    }
  }
}
```

- 必填 `action`、`quote`（引文是证据，不允许空）；可选 `debtor`（`user`/`agent`/`third`）、`creditor`、`dueAt`（ISO 8601）、`matterId`（必须是已有 matter）。
- 返回的 `candidate.status` 永远是 `pending`；账本不变。人工执行 `advisers memory candidates` 查看、`advisers memory accept <id>` 后才入账。
- 每次调用写审计行 `mcp.capture.candidate`（`allowed` 反映成功/拒绝）；审计链写失败时调用失败并回滚该候选。

### 3.3 回执目录校验

```json
{ "jsonrpc": "2.0", "id": 8, "method": "tools/call",
  "params": { "name": "advisers_pack_verify", "arguments": { "dir": "/path/to/evidence-pack" } } }
```

只读：不修改目录，只读 `SHA256SUMS`、`manifest.json`、`README.txt` 及 `SHA256SUMS` 列出的安全文件名；`receipt.docx` 只报告存在性，不解析。返回 `{ok, errors[], files[], fileCount, receiptPresent, extraFileCount, verifiedAt}`。目录/文件错误只返回通用文案，不回显绝对路径。审计行：`mcp.pack.verify`。

**0.5.1 格式分派（additive）**：先读 `manifest.json` 的 `format`。`advisers-context-pack` 表示一个 context pack v1 披露目录，由 context-pack 的离线 verifier 校验，返回追加字段 `format/version/manifestDigest/fileCount/checksumCount/verificationBasis/expiresAt/expired/warnings`（仍以 `verified` + `errors[]` 表达 0/1）；其余/缺失 format（evidence-pack/回执）走原逻辑，**名字、参数、schema、输出字节不变**。工具数仍 8、resources 仍 5，无新增数据面。

### 3.4 客户只读投影（0.3.2）

`advisers_clients` 是 0.3.2 新增的**只读客户工具**（`list`/`show`），读 SQLite 账本里的 v21 客户表（`clients`/`projects`/`client_notes`），与 `advisers://clients` 同源：

```json
{ "jsonrpc": "2.0", "id": 10, "method": "tools/call",
  "params": { "name": "advisers_clients", "arguments": { "action": "list", "limit": 20 } } }
```

- `action:"list"`：`{clients[], total, truncated, limit, clearance, protectedExcluded}`；每个活跃客户行含 `id/name/status/aliases/tags/secrecyDefault/counts{...}/nextDueAt/clearance/protectedExcluded`。`all:true` 含归档客户；`limit` 1..50，默认 20。
- `action:"show"`：必须带 `id`（`cl_…`）；返回客户身份（不含备注正文）、`projects[]`、`counts`、`open{mine,waiting,mineTotal,waitingTotal}`、`nextDueAt`、`timeline[]`、`timelineTotal`、`timelineTruncated`。`timelineLimit` 1..50（默认 20）。
- **只读投影边界**：先按 `max(client.secrecyDefault, matter.secrecy)` 过滤再计数/分页；备注（client notes）只计数、不返回正文；`timeline` 只含 delivery/commitment（不含 note/对话原文），未解析 matter 的 delivery 视为 protected。未知 id 返回 `isError: true` 的 `unknown client id`（不回显具体 id）。
- `ADVISERS_STORE=json`（旧 JSON store 没有客户表）时返回结构化 `isError`，文案提示需要 SQLite 账本（`customer data requires the SQLite ledger (ADVISERS_STORE=sqlite)`）；不崩溃、不返回空假数据。审计 action 仍为 `mcp.call`，resource 读取审计 `resource:advisers://clients`。

### 3.5 披露块与 `view` 标签（0.5.0，additive）

五个只读工具（`advisers_today` / `advisers_commit_ls` / `advisers_who` / `advisers_evidence` / `advisers_clients`）与五个 resources 的**成功结果**额外带：

```json
{
  "disclosure": {
    "surface": "mcp",
    "tool": "advisers_today",
    "basis": "local-resolution",
    "callId": "dc_0123456789abcdef",
    "fields": ["action", "dueAt", "id", "status", "view"],
    "view": {"verified": 2, "pending": 1, "historical": 0, "derived": 0},
    "clearance": 0,
    "protectedExcluded": 0,
    "truncated": false,
    "audited": true,
    "digest": "sha256:…"
  }
}
```

- `fields` 是返回行自身 key 的**排序并集（只有字段名，从不含值/引文/路径）**；`view` 是闭集计数（`verified`/`pending`/`historical`/`derived`）；`clearance`/`protectedExcluded`/`truncated` 与既有读模型同口径。
- 行级 `view` 也是 additive：`verified` 只表示该行的本地证据指针**在读取时**解析成功（不是“记录为真”）；`pending` 表示当前记录没有解析成功的本地证据指针；`historical` 表示已关闭/已被取代/已过期；`derived` 表示派生投影（客户行）。
- `callId`/`digest` 由披露元数据内容寻址（同一读形状 → 同一 id/digest；时间上的唯一性由审计序号提供，不用 nonce）。
- `audited`：有可写审计链的 MCP CLI 进程（正常的 SQLite 账本 `advisers mcp --stdio`）为 `true`，且 `mcp.call` 审计行的 reason 扩展为 `callId=… view=verified:2,pending:1,historical:0,derived:0 clearance=0 fields=… digest=…`（仍不含值）。若进程没有审计 sink（JSON store、嵌入方未注入 `audit`、或审计写入失败），结果为 `audited:false` 并附固定 `warning`（审计链不可用，本次读取未入本地防篡改日志）——绝不谎报 `true`。
- **DSH 适配器**不是 MCP 端、也不写本地审计链：DSH 的披露块 `surface:"dsh"`、`audited:false`，且因为没有 turn store，行 `view` 最多到 `historical`/`pending`/`derived`，**从不声称 `verified`**。
- 旧字节兼容：`advisers_remind`、`advisers_capture_candidate`、`advisers_pack_verify` 的 payload 不变；对同一请求剥掉 `disclosure` 与全部 `view` 字段后与 0.4.3 逐字节一致（`test/mcp-disclosure.test.js`、`test/disclosure.test.js` 断言）。
- 边界：披露块是**元数据**，不读 KB/邮件正文、不含金额；它不改变任何读模型的可见性、clearance 或截断口径。

## 4. Resources（只读 JSON）

| URI | 内容 |
|---|---|
| `advisers://today` | 未结承诺计数 + 列表（与 `advisers_today` 同形） |
| `advisers://commitments` | 全部承诺的紧凑行（含状态） |
| `advisers://who` | `{mine[], waiting[]}` |
| `advisers://evidence` | 承诺/事实/偏好的证据回溯索引（只含计数，不含引文正文） |
| `advisers://clients` | 活跃客户行只读投影（默认 20 行；精确计数、`nextDueAt`、`total/truncated/limit`、`clearance/protectedExcluded`；无备注正文） |

```json
{ "jsonrpc": "2.0", "id": 9, "method": "resources/read",
  "params": { "uri": "advisers://today" } }
```

响应：`{contents:[{uri, mimeType:"application/json", text:"<JSON 字符串>"}]}`。未知 URI 返回 `-32002`。

resources 与对应工具读同一份**已做 clearance 过滤 + 上限截断**的读模型：`advisers://today`/`://commitments`/`://who` 与 today/commit_ls/who 同形（同样带 `total`/`truncated` 等字段），`advisers://evidence` 与 `advisers_evidence` 同源（`limits.perKind` + 计数），`advisers://clients` 与 `advisers_clients` 的 `action:"list"` 同源（默认 active、20 行）。因此 resources 与 tools 对同一账本给出一致的可见性与截断口径。

## 5. 协议与错误码

### 5.1 协议版本：legacy 协商 + modern dual-era（0.4.0）

服务器对每个请求**按请求形态**选择 era，不依赖连接状态：

| 请求形态 | era | 处理 |
|---|---|---|
| `method="initialize"`（即使带杂散 modern `_meta`） | legacy | 走 0.3.2 的 `initializeResult` 回显/回退矩阵，字节不变 |
| `params._meta` 含 `io.modelcontextprotocol/protocolVersion` 或 `.../clientCapabilities`，且方法不是 `initialize` | modern | 无状态服务；缺必填 `_meta`/类型错 → `-32602` |
| 其它（含只有 `progressToken` 等无关 `_meta`） | legacy | 保守走 0.3.2 路径，不猜 era |

legacy 协商（不变，`contracts/mcp/versions-v1.json`）：

| 客户端请求 | 服务端回显 | 说明 |
|---|---|---|
| `2024-11-05` | `2024-11-05` | 0.2.x 默认，行为不变 |
| `2025-06-18` | `2025-06-18` | 同一 initialize/tools/resources 生命周期 |
| `2025-11-25` | `2025-11-25` | 本 server 支持的最新 legacy 修订 |
| 缺失 / 未知 | `2024-11-05` | active-fallback；旧客户端不受影响 |

modern（`2026-07-28`，无状态；`contracts/mcp/versions-v2.json` 是唯一权威规则表）：

- 每个 modern 请求必须在 `params._meta` 自带 `io.modelcontextprotocol/protocolVersion`（字符串）与 `io.modelcontextprotocol/clientCapabilities`（对象）；缺失/类型错 → `-32602`。
- **`server/discover`** 返回 `DiscoverResult`：`resultType:"complete"`、`supportedVersions:["2026-07-28"]`、`capabilities:{tools:{listChanged:false},resources:{listChanged:false}}`、`_meta["io.modelcontextprotocol/serverInfo"]`、`ttlMs:300000`、`cacheScope:"public"`；**不发送** `instructions`。
- 方法 allowlist 只含 `server/discover`、`tools/list`、`tools/call`、`resources/list`、`resources/read`；modern 的 `initialize`/`ping`/`notifications/*`/`resources/subscribe`/`logging/*`/`prompts/*`/`resources/templates/list` 一律 `-32601`（通知不响应）。**不会**把 modern 请求 fall-through 给 legacy 分发。
- 所有成功结果必带 `resultType:"complete"`（包括 `isError:true` 的工具结果）；每个 modern 成功结果带 `_meta["io.modelcontextprotocol/serverInfo"]={name:"advisers",version}`。
- 缓存：`server/discover`/`tools/list`/`resources/list` 为 `ttlMs:300000` + `cacheScope:"public"`；`resources/read` 为 `ttlMs:0` + `cacheScope:"private"`；`tools/call` 不可缓存（无 ttl 字段）。
- 版本不符：well-formed 但 `protocolVersion` 不是 `2026-07-28` → `-32022`（`Unsupported protocol version`），`data:{supported:["2026-07-28"],requested}`；modern 未知 resource → `-32602`（legacy 同请求仍是 `-32002`）；`tools/list`/`resources/list` 带 `cursor` → `-32602`（单页实现，不发 `nextCursor`）。
- **payload 同源**：modern `tools/list`/`tools/call`/`resources/list`/`resources/read` 调用与 legacy 完全相同的读模型与审计函数，envelope 之外逐字节一致（`tools/call` 的 `content[0].text`、`resources/read` 的 `contents[0].text` 有测试断言）；clearance 过滤、`protectedExcluded`、8 工具/5 resources 目录、64 KiB 字节预算与 1 MiB 行上限全部沿用。
- **回退开关**：`ADVISERS_MCP_MODERN=off|0|false|no|disabled` → 所有请求走 legacy（`server/discover` 回到 `-32601`，modern `_meta` 被忽略），一次进程重启即可回到 0.3.2 行为。

客户端矩阵（2026-11-21 时点）：Claude Code v2 runtime 探测到 `DiscoverResult` 后走 modern；Cursor 仍只支持 legacy（会回退 `initialize`，不受影响）；MCP Inspector 可切换 `legacy|auto|modern`。Claude Code 对探测失败有最多 7 天的缓存，升级后若仍走 legacy，重连/重启客户端或设置 `MCP_PROTOCOL_NEGOTIATION=auto`。

### 5.2 方法与错误码

支持方法：

- legacy：`initialize`、`notifications/initialized`、`ping`、`tools/list`、`tools/call`、`resources/list`、`resources/read`。
- modern：`server/discover`、`tools/list`、`tools/call`、`resources/list`、`resources/read`（显式 allowlist；其余方法 `-32601`）。

| 码 | 含义 |
|---|---|
| `-32600` | 非法请求；stdio 单行超过 1 MiB 也用它 |
| `-32601` | 未知方法（modern 下的 `initialize`/`ping` 等也走这里） |
| `-32602` | 参数类型/取值错误、未知工具、modern 缺必填 `_meta`、modern 未知 resource/cursor（不回显原始参数） |
| `-32022` | modern：不支持的协议版本（`data.supported`/`data.requested`） |
| `-32700` | 非法 JSON |
| `-32603` | 未预期内部错误（固定文案，不带堆栈） |
| `-32002` | legacy：未知 resource URI（modern 同请求为 `-32602`） |

工具执行失败（如证据 id 前缀未知、目录不存在）走 MCP 约定：`result.isError = true`，`content[0].text` 是固定/净化后的文案。实现强制“一行一个请求、UTF-8、≤1 MiB”，超限的行被丢弃并返回 `-32600`。

## 6. 安全与审计边界

- 无网络、无模型调用、无 token；与 `advisers research`/IMAP 等出网路径完全独立。
- 每个 `tools/call` 经注入的 `audit` 回调写 `{actor:"mcp", action, allowed, reason}`；只读为 `mcp.call`，写候选为 `mcp.capture.candidate`，校验为 `mcp.pack.verify`。0.5.0 起只读 `mcp.call` 的 reason 追加 `callId/view 计数/clearance/fields/digest`（只有元数据，无记录值/引文/路径）；resource 读取仍审计为 `resource:<uri>` 并同样带披露元数据。
- 违规/失败路径不伪造 `audited:true`：没有审计 sink 时只读结果带 `audited:false` + 固定 warning；写调用在审计失败时仍 fail-closed（候选回滚）。
- 候选写入永不自动 accept；没有直接写账本的 MCP 路径。
- 错误信息不回显原始参数、引文或绝对路径。
- 回执校验拒绝符号链接、超大文件与 `SHA256SUMS` 中不安全的路径。

## 7. 未做 / 明确不暴露（避免误解）

- 不做 MCP client / 上游会议或邮件 ingest / OAuth / 订阅（`resources/subscribe`、`subscriptions/listen`）。
- 不提供 HTTP/SSE 传输，不做多租户或远程暴露；只有 stdio。
- modern 面只做 §5.1 的 5 个方法：不做 `prompts/*`、`resources/templates/list`、分页（不发 `nextCursor`，带 cursor 即 `-32602`）、多轮请求（`resultType` 只有 `complete`，没有 `input_required`）、sampling/elicitation/roots、logging。
- **0.5.1 仍不向 MCP/DSH 暴露 KB、邮件、金额、bundle 与 context-pack 内容**：工具仍是 8 个、resources 仍是 5 个（DSH 仍 6 个）；0.5.0 只给五个读工具/五个 resources 加了 disclosure 元数据（§3.5），0.5.1 只加了 `advisers_pack_verify` 的 context-pack 目录校验分派（§3.3），没有新增读取数据面。KB 正文、邮件正文/标题、邮件跟进（`mail followup`）与金额只存在于本地账本/CLI；context pack 与 bundle 只在 CLI 文件系统路径上。暴露 KB/邮件需要 opt-in + clearance 0 + untrusted 边界 + 法务文本，不在 0.5.1。
- 不新增 MCP 写工具、不做 `handoff`/`handoff_claim`、不做自动 accept/自动发送/日历写回；MCP 没有业务动作面。
- 不捆绑 `--tools=readonly|standard` profile：那不是 MCP 协议特性（规范只有 `annotations.readOnlyHint`），是 Advisers 自订信任边界，另立项。

## 8. bin 接线（已完成 2026-11-17）

`packages/advisers/bin/advisers.js` 已切到本库：旧的 `mcpReply/mcpError/mcpTools/mcpServer`（5 只读工具、无 resources、无审计失败回滚）已删除，dispatch 的 `else if (command === 'mcp')` 仍只接受 `--stdio`。接线代码（`lib/mcp-server.js` 经 `lazyModule` 懒加载，`--version` 等命令不付 MCP 依赖的启动成本）：

```js
async function mcpServer() {
  ensureHome()
  // 0.2.3: initialize is protocol-only; the ledger loads lazily per tool call.
  const store = dbStore()
  const loadLedgerFor = (kind) => {
    /* json mode -> loadJson(); 'commitments' -> matters+commitments parts; else full */
  }
  const { createMcpServer } = await loadMcpServer()
  const server = createMcpServer({
    store,
    loadLedger: loadLedgerFor,      // lazy per table subset
    version: VERSION,
    audit: (entry) => store?.appendAudit(entry),
    // clearance is a process decision, never a tool argument; 0 is the default
    // 0.4.0: modern defaults on; ADVISERS_MCP_MODERN=off reverts to legacy-only
  })
  process.stdout.on('error', (e) => { if (e?.code === 'EPIPE') process.exit(0) })
  await server.serve(process.stdin, process.stdout)
}
```

验收命令（`tools/list` = 8、`resources/list` = 5、legacy 版本回显/回退）：

```sh
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25"}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
  '{"jsonrpc":"2.0","id":3,"method":"resources/list"}' \
  | advisers mcp --stdio
# 期望：id=1 的 result.protocolVersion == "2025-11-25"；缺失/未知版本回显 "2024-11-05"
```

兼容性（旧 5 工具保持可用）：

- 5 个旧工具的**名字、参数与原字段一致**：`advisers_today` `{open, commitments[{id,debtor,creditor,action,dueAt}]}`；`advisers_commit_ls` `{commitments[{id,status,action,dueAt,creditor}]}`；`advisers_who` `{mine,waiting}`；`advisers_evidence` 直通 `lib/evidence.js`；`advisers_remind` 仍返回 `buildReminders` 结果；只读调用的审计 action 仍是 `mcp.call`。0.3.0 只**新增** §3.1 的 `total`/`truncated`/`limit`/`clearance`/`protectedExcluded` 等字段。
- `tools/list` 只增不减（5 → 7 → 8）；旧客户端按工具名调用不受影响。`serverInfo.name` 与默认 `protocolVersion`（2024-11-05）不变，`capabilities` 含 tools + resources。
- 有意的行为差异：未知方法/参数的错误文案不再回显原始值；未知工具仍为 `-32602`；单行上限 1 MiB；未知 resource 返回 `-32002`。
- 写调用审计失败即 fail-closed：`audit` 绑定 `store.appendAudit`；回调抛错时候选被回滚，调用返回 `isError`，账本不变。
- 自动化验收：`test/cli-mcp-json.test.js` 在真实 CLI 上覆盖 8 工具、5 resources、`-32601/-32602/-32002/-32700/-32600`、候选 pending-only、审计行与 1 MiB 行上限；`test/mcp-clients.test.js` 覆盖 `advisers_clients` 的 list/show、secrecy/`protectedExcluded`、未知客户、JSON store 结构化错误、输出上限、`advisers://clients` 与审计条目。

集成说明（2026-11-17 起，2026-11-20 更新）：本库 `advisers_pack_verify` 仍只校验 **evidence-pack v1 目录**（`manifest.json`/`README.txt`/`SHA256SUMS` + `receipt.docx` 存在性），这是 MCP 侧冻结的只读目录协议。0.3.2 的 **delivery receipt pack v2**（manifest v2：subject/scope/lineage；实现 `lib/evidence.js` 的 receipt-pack 构建 + `lib/receipt-verify.js` 的 `verifyReceiptPackDir`）由 CLI 侧 `advisers deliveries --pack/--verify` 路径使用；MCP 工具接线 v2 需要单独冻结响应形状，尚未包含在本契约内。若后续把 `verifyReceipt(args)` 改为优先调用 `verifyReceiptPackDir`，必须先剥离其 errors 中的绝对路径，保持“错误不回显路径”的约定。

## 9. 测试与验收

```sh
cd packages/advisers
node --experimental-strip-types --test test/mcp-server.test.js       # 库协议面（legacy）
node --experimental-strip-types --test test/mcp-clearance.test.js    # 0.2.5 per-item clearance（A-2）
node --experimental-strip-types --test test/mcp-output-caps.test.js  # 0.3.0 上限/截断/协商
node --experimental-strip-types --test test/mcp-clients.test.js      # 0.3.2 客户只读投影
node --experimental-strip-types --test test/mcp-modern.test.js       # 0.4.0 dual-era 全矩阵
node --experimental-strip-types --test test/mcp-modern-cli.test.js   # modern 的真实 stdio 会话
node --experimental-strip-types --test test/mcp-modern-contract.test.js # v2 契约/向量
node --experimental-strip-types --test test/cli-mcp-json.test.js     # 真实 CLI stdio 接线
node --experimental-strip-types --test test/mcp-disclosure.test.js   # 0.5.0 disclosure 块/行 view/旧字节兼容
node --experimental-strip-types --test test/disclosure.test.js       # view/verification/callId/digest 纯函数
cd ../..
node scripts/check-contracts.mjs --mcp   # legacy 目录/响应 + modern envelope 与契约对齐
node scripts/check-contracts.mjs --status  # status --json 的 contracts 发现字段
```

modern 手工验收（无需客户端）：

```sh
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}' \
  | advisers mcp --stdio
# 期望：discover resultType=complete + supportedVersions 2026-07-28 + ttlMs/cacheScope；tools/list 仍 8 工具
# ADVISERS_MCP_MODERN=off 时同一 discover 请求应得到 -32601（0.3.2 行为）
```

覆盖：initialize/tools/list（8）/resources/list（5）/resources/read、三个 legacy 协议版本回显与未知版本回退、capture 只产生 pending 候选且不动账本、审计回调与 fail-closed 回滚、参数错误码、回执目录校验与篡改检测、1 MiB 行上限、`scripts/mcp-dev.mjs` 的真实 stdio 双进程冒烟；`mcp-output-caps` 覆盖大账本（1,200 open）下三读工具不 `CONTENT_BLOCKED`、`total/truncated/limit` 语义、resources 与 tools 同口径、64 KiB 最后一道字节预算；`cli-mcp-json` 另在真实 `advisers mcp --stdio` 上覆盖同一协议面（8 工具/5 resources/错误码/审计行/行上限）；`mcp-clients` 覆盖客户只读投影（list/show、secrecy、未知客户、JSON store 错误、上限、resource、审计）。
