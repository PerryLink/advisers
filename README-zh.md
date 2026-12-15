# Advisers（幕僚）

**一个给技术型独立顾问的「可验证交付与承诺层」——本地账本、离线可验回执、可携带。**

> **AI 与合规提示** —— Advisers 是本地优先的工作助手，不是情感陪伴，也不提供法律、医疗、
> 金融等专业意见；AI 输出可能出错，使用前请自行核验。禁止用于违法、侵权、欺诈、骚扰、
> 伪造或未标识合成内容等用途；未成年人须经监护人同意。
> 使用前请阅读[服务条款](docs/TOS.md)（v2026.11.4）、[免责声明](docs/DISCLAIMER.md)、
> [安全与内容审核说明](docs/SAFETY.md) 与[隐私与数据流说明](docs/PRIVACY.md)；
> 许可拆分见 [LICENSING.md](LICENSING.md)。

> **非商业 source-available** —— Advisers **不是开源项目**。软件采用 PolyForm
> Noncommercial License 1.0.0（仅限非商业用途，且须“不预期产生商业应用”），文档/数据/设计
> 采用 CC BY-NC-SA 4.0。商业使用（包括为付费客户做交付）须另行取得书面商业授权（在
> <https://github.com/PerryLink/advisers/issues> 提出，标题前缀 `commercial-license`）。
> 本地数据库**默认不加密**；完整出网清单（默认模型服务商为 DeepSeek）与删除边界见
> [隐私与数据流说明](docs/PRIVACY.md)。

Advisers 不是聊天框，也不是情感陪伴。它是一个本地优先的顾问账本：确定性的
Office 交付、逐字证据与离线可验回执，围绕三本账：

- **用户账**：你是谁、偏好、边界、证据；
- **承诺账**：谁欠谁、何时到期、外部完成证据；
- **流程账**：这类事怎么做，以 draft/patch 形式可审阅。

核心独立运行（不依赖 cordis）；DSH 是薄的 cordis 兼容宿主适配器，提供六个工具（`advisers_brief`、`advisers_office`、`advisers_today`、`advisers_who`、`advisers_evidence`、`advisers_clients`），不是功能完整的第二产品。

**边界：本地账本与可验证交付层，不是常驻助手。** 旧文案里的「秘书」指上面的账本/Office/提醒闭环，不代表常驻录音或会议转写，不代表移动 App 或伴侣端，也不代表自动代发或自动改期——这些是明确的产品非目标，不是待补的按钮（见 [docs/POSITIONING.md](docs/POSITIONING.md)）。0.4.3–0.5.3 这条线没有后台常驻 daemon、没有收件箱 IDLE 监听；`mail sync --watch` 是你显式启动/停止的前台轮询，邮件是只读 IMAP，IM 只能经另装 Hermes 的 bridge 间接可达。0.5.3 **不新增任何出网路径**、不新增运行时依赖；0.5.1 做了一次 schema 跳变（**v22 -> v23**，用于邮件跟进状态），新增物都留在本地（bundle `FORMAT.md`、跟进行、发布证据）。

最近一次核验：DeepSeek Harness `dsh-v0.3.0-rc.1`（2026-12-12）。

## 状态

**`0.5.3` 已于 2026-12-15 发布**，当前 npm **`latest`** 为 `0.5.3`，**`next`** 仍指向 `0.5.1`（推进该 dist-tag 与弃用 `0.5.1` 需 owner 凭据，见 [docs/RELEASING.md](docs/RELEASING.md) §13）。仓库版本锁步在 `0.5.3`。`0.5.3` 是 0.5.2 上的发布元数据/渠道文档补丁：让已发布 tarball 里的包 README 写明当前版本、`dsh-advisers` 的 npm 描述列出全部六个工具、把 `@deepseek-ai/dsh-tools` 从 `dsh-advisers` 的运行时依赖改为仅 peer/dev 依赖、去掉不实的 cordis 元数据，并在文档里如实写明 `next` 仍为 0.5.1；CLI 行为、schema（v23）、契约与法律文本均与 0.5.2 相同，无新增出网路径或运行时依赖，MCP 8/5、DSH 6 不变。`0.5.2`（2026-12-13）是 0.5.1 上的安全承诺补丁：把 0.5.0 宣称但未接线的 fail-closed 托管安全备份真正接到 `purge`/`kb purge`/`mail purge`/`client merge`（备份失败即中止、账本不动），并让真实 `sync pull --json` 输出机器可读文档；无 schema 变化（仍为 v23）、不新增出网路径与运行时依赖，MCP 8/5、DSH 6 不变。`0.5.1`（2026-11-24）是 0.5.0 树上的跟进补丁：做一次数据库 schema 跳变（**v22 -> v23**，单次迁移）以支持邮件线程元数据、`waiting_replies` 跟进状态、handoff 表结构与少量 0.6 预留列；新增**只读邮件跟进**（`mail followup add|ls|check|show|dismiss|mark-replied`：只读本地 header、不发信、不联网、不进 MCP/DSH/回执）、**可验证退出演练**（`scripts/bundle-drill.mjs`）与一条命令验收（`import --bundle --verify --expect-dataDigest <hex>`，新 bundle 内含 `FORMAT.md`）、**披露签发审计**（`context_pack.create`）与宿主侧 `advisers_pack_verify` 格式分派（工具数不变），以及**发布级质量证据**（`docs/QUALITY.md`、干净 checkout 报告、`check-release --eval-evidence`）。0.5.0 的功能面不变：可携带 home **bundle v1**、离线可验 **context pack v1**、additive **MCP/DSH 披露**、**sync 快照 v2** 与冲突预检、`setup`/`demo`/`help <topic>` 上手、破坏性命令前托管备份 fail-closed（该接线直到 0.5.2 才真正落地），以及报告 v2 质量门。0.4.0 的功能面同样不变：本地知识库、TLS-only IMAP 邮件入口、交互式壳、可解释的主动式晨报、Policy/Evidence 2.0 子集、回款/对账与客户状态包 v2、MCP modern dual-era、Windows CI 与便携 ZIP，以及 v2026.11.4 法务修订（v2026.11.5 属独立法务决策，不在 0.5.1）。控制面仍默认本地：没有后台常驻进程，`mail sync` 是唯一显式网络路径（TLS-only、只读、用户主动触发）。零新增出网、零新增运行时依赖；MCP 仍 8 tools / 5 resources，DSH 仍 6 tools。详见 [MAIL-FOLLOWUP.md](docs/MAIL-FOLLOWUP.md)、[QUALITY.md](docs/QUALITY.md)、[PORTABILITY.md](docs/PORTABILITY.md)、[CONTEXT-PACK.md](docs/CONTEXT-PACK.md)、[AGENT-INTEROP.md](docs/AGENT-INTEROP.md)、[SYNC.md](docs/SYNC.md)、[POSITIONING.md](docs/POSITIONING.md)、[REACH.md](docs/REACH.md) 与 [0.5.0 勘误](docs/ERRATA-0.5.0.md)。**schema v23 是单向迁移**：升级前 CLI 会写 `state.db.before-migrate-v22-*` 备份，0.5.0 打开 v23 数据库会报 `E_SCHEMA_NEWER`，降级需要恢复该备份。`0.5.2`/`0.5.1`/`0.5.0`/`0.4.3`/`0.4.2`/`0.4.1`/`0.4.0`/`0.3.2`/`0.3.1`/`0.3.0` 仍可按版本号安装但已被取代，请使用 `0.5.3`。更早的 `0.2.4` 是**未发布的 release candidate**，已被 0.3.0 线取代（`v0.2.4` tag 指向更早的 commit，npm 上没有 0.2.4 tarball，不要尝试安装它）。6 个发布包为 `advisers`、`advisers-core`、`advisers-office`、`advisers-policy-strict`、`advisers-bridge-hermes`、`dsh-advisers`；两个私有 `advisers-link-*` 包保持同版本但不发布。`0.5.3` tarball 由 GitHub Actions OIDC/Trusted Publishing 发布（不依赖长期 npm token），带 SLSA provenance（`https://slsa.dev/provenance/v1`），且 provenance 记录的是发布 tag ref 而不是分支。Release notes：<https://github.com/PerryLink/advisers/releases/tag/v0.5.3>（该 Release 同时附 CycloneDX SBOM、6 个 tarball 的 `SHA256SUMS` 与发布质量报告）。可自行验证：

```sh
npm view advisers@0.5.3 dist.attestations --json --registry=https://registry.npmjs.org/
corepack pnpm install && corepack pnpm run sbom   # 生成 artifacts/sbom.cdx.json（gitignored）
node scripts/verify-release.mjs --version 0.5.3 --tag latest \
  --sbom artifacts/sbom.cdx.json --require-sbom
```

0.5.3 建立在「可信交付」线（0.3.0：证据可核或诚实标注 missing/unverifiable、数据能救、200k 行账本可用、provenance 可验）与 0.3.2 客户/性能收尾之上。0.4/0.5 的新增内容按主题记录在文档中：[Windows 支持矩阵](docs/WINDOWS.md)、[MCP 输出上限与协议协商](docs/MCP.md)、[200k 读 A/B 与写放大修复](docs/PERFORMANCE.md)、[只读账本门面](docs/LEDGER-READ-API.md)、[接口契约](docs/CONTRACTS.md)、[TUI 输出内核](docs/TUI.md)、[只读邮件跟进](docs/MAIL-FOLLOWUP.md)、[质量证据](docs/QUALITY.md)、[可达性](docs/REACH.md) 与 [发布清单](docs/RELEASING.md)。每个版本记录自己的 `verify-release` check 数，不沿用旧版本数字。

> 需要 **Node >= 22.16**；Windows/PowerShell/BOM 说明见 [docs/QUICKSTART.md](docs/QUICKSTART.md)。

- matter（客户/项目）最小闭环：`matter add|ls|show|rename|archive|use`；7 天议程 `agenda` 与确定性晨报 `morning`（本地、不调模型）；确定性 `template quote|proposal`；
- SQLite 账本 `~/.advisers/state.db`（schema v23 —— 0.4.0 一次迁移加入 KB/邮件/回款对象，0.5.1 一次迁移加入邮件线程/跟进与 handoff 表；只读命令走无锁只读快照，热点写命令走增量写）；
- turns + 会话摘要 + 中文可用 FTS 检索（FTS5 trigram 索引，schema v23 起；不足 3 字仍走 LIKE 回退）；开场协议；
- 承诺账 + `commit add/ls/done`、`tick`、`snooze`、nudge outcome；
- `/memory`、`/week`、`/digest`、`/diff`、`/undo`、`/learn review`；
- routine draft/approve/patch/curator + active routine index；
- DOCX/XLSX/PPTX/Mermaid/draw.io/XMind builder + 7 个通用模板 + 确定性 `template quote|proposal` + `office-read`/`office-edit`/`verify`；
- 附件 txt/md/docx/xlsx/pptx/pdf；图片/扫描件暂不支持；
- DSH bundle（6 工具，含 `advisers_clients`）在 0.3.0 中让三个账本读工具读取**真实本地账本（只读、TOS 门禁、clearance 0、不取 HOME 锁、不迁移、不写库）**，仅在无账本或门面不可用时回退到带标记的 preview（见 [docs/LEDGER-READ-API.md](docs/LEDGER-READ-API.md)）。Email IMAP/draft、Feishu webhook、Hermes bridge 为可选适配器（目前 CLI 尚未把 email/Feishu 接成端到端入口；0.4.0 的内置 `mail sync` 是独立的只读邮件入口，不依赖该 link 包）；
- 真实 IM/Windows Office 打开验证仍未完成。
- **0.4.0 知识库**：`kb add|ls|show|rm|purge|reindex|link` 把本地文件抽成文本 + chunks（不复制原文件）写入 schema v22；`search --scope turns|kb|pages|facts|all` 默认仍为 turns；确定性编译页（`kb page ls|show|rebuild|diff`：客户/项目 dossier、matter 时间线、事实页）带 source refs 与 stale 检测；`fact show|history|as-of` 只读时间旅行。无模型、无 embedding、无网络；1–2 字中文查询走降级 LIKE 兜底而不是静默 0 命中；
- **0.4.0 邮件入口**：`mail account add|ls|show|test|remove`、`mail sync`（TLS-only、只读 IMAP、UIDVALIDITY/UID 游标）、`mail ls|show`、`mail extract`（本地规则、仅 pending 候选）、`mail link|dismiss|purge` 与 `.eml` 导入；凭据存 `0600` 文件（不进 DB/argv/日志），正文默认保留 30 天，`mail sync` 是唯一新增网络路径；
- **0.4.0 交互壳**：`advisers` REPL 增加补全、确认、有限队列、内存历史、粘贴保护、Ctrl+C/Esc 处理与整行净化；非 TTY 仍是 plain/一次性行为，`tui --once/--json` 逐字节不变；
- **0.4.0 主动式**：确定性 `urgency` v1（`terms`/`whyNow`/`modelVersion`）、`morning` 晨报归档、跨版本可读的 v2 scheduler plan/status、可选提醒 webhook 的 Standard Webhooks HMAC 签名（payload 字节不变；quiet hours 默认关、可覆盖）；
- **0.4.0 Policy/Evidence 子集**：纯策略决策引擎、一次性 decision token（digest 校验执行）、egress 注册表、独立的 TOS/模型出网同意存储（`consent.json`，0600 原子写），以及四态 evidence resolver + `mail`/`kb_chunk`/`kb_page` 来源（邮件/KB 引用不再误报 missing）；回执包 v2 记录 `verificationBasis`；
- **0.4.0 回款**：`receivable add|ls|show|edit|void` + `payment add|ls|void`（整数分、CNY/USD/EUR/HKD、部分/多笔/超额/void、同事务自动完成承诺）、逐币种合计（open/overdue/paid）与账龄桶；`client export --pack` 输出 manifest + `SHA256SUMS` 客户状态包并附离线校验器。金额不进回执包、客户状态包、MCP、DSH 与 Pet Brief；
- **0.4.0 MCP modern dual-era**：`server/discover`、显式 modern 方法 allowlist、`resultType`/`ttlMs`/`cacheScope` envelope；legacy 响应逐字节不变，`ADVISERS_MCP_MODERN=off` 可一键回退；工具面仍 8 tools / 5 resources，DSH 仍 6 tools；
- **0.4.0 Windows**：blocking 的 `windows-full` CI（Node 24/22.16 矩阵）与便携 ZIP 构建/校验脚本；npm 仍是正式渠道，`docs/WINDOWS.md` 把支持范围限定为 Win11 25H2/26H2 x64；真机记录（首跑 36 个已知失败/跳过）仍属发布清单项，CI 运行在 Windows Server 2025 而非 Win11 客户端；
- **0.4.0 法务**：TOS/PRIVACY/SAFETY/DISCLAIMER 升级到 **v2026.11.4**，新增数据面（邮件正文/凭据、KB 文本与页、回款记录、壳与晨报归档）与独立的模型出网同意均已披露，门控命令会重新确认修订后的条款；
- **0.4.1 收尾**：`kb link/unlink` 与 `mail link/dismiss` 把 KB/邮件引用变成显式、可审计的审查决定（未知 id 失败关闭）；`remind --deliver --notify` 增加运行时 `--quiet-hours HH:MM-HH:MM`（跨午夜；只抑制通知通道，本地日志行始终写入）、按本地日去重（通知去重元数据本地保留 30 天）与 `--force-notify`；确定性评测新增 `kb`/`mail`/`policy` 三组（30 cases / 277 checks），CLI 契约新增 38 个 documented-additive 命令 / 76 个向量（90 checks 门禁）；
- **0.4.2 收尾**：`fact add <subject> <predicate> <object> --quote "..."` 录入手工事实（`authority=user`、`status=confirmed`、`confidence=1`，支持 `--matter`/`--valid-from`/`--source`/`--doc`/`--relation`/`--supersedes`；重复活动身份幂等，事实 + supersede 链 + KB 链接 + 一条 `fact.add` 审计同事务提交，失败全回滚；缺 quote 直接 `E_USAGE`）；`mail account test` 只读探测（TLS/STARTTLS + LOGIN + CAPABILITY + EXAMINE，30s 上限，不抓正文、不写邮件表）；`mail sync --watch` 是显式前台轮询（每轮开/关账本、失败 5s→5min 退避、Ctrl+C 在当前轮结束后停止；不是 daemon、没有 IDLE）；`sync pull --dry-run` 只预测 bootstrap/强制/普通拉取/无变化，不换库、不写备份/临时文件/审计；`doctor --check-db` 附最新托管备份年龄（>7 天提示 `advisers backup`）；子命令 `--help` 打印自身 usage 且可在 TOS 接受前运行。纯增量：无 schema 迁移、无新增运行时依赖、不改冻结契约。
- **0.4.3 收尾**：`commit`/`receivable --due` 支持中文相对日期（今天/明天/后天/周X/下周X/月底/季度末/N 天后；`YYYY-MM-DD` 视为当日 18:00 Asia/Shanghai），无法解析报 `E_DUE_UNRESOLVED`、多日期冲突报 `E_DUE_CONFLICT`，原始字符串不再入库；无 key 时 `capture` 默认走本地规则（`--file -` 读 stdin，`--rules`/`--local` 强制离线，stderr 提示 `[local]`，仅产 pending），新增只读 `inbox ls|show`（clearance 先过滤后计数）；`doctor --report` 对未测量维度显式输出 `null` + 理由，`privacy --prove --brief` 输出四行数据流摘要，`profile show|export` 只读投影偏好（`dataSha256`、导出 0600）；`remind --ics` 输出 `VTIMEZONE`/`TZID`/承诺 id，`remind --deliver --notify` 增加逐承诺 24h 冷却（`--force-notify` 可绕过，本地日志始终写入）；quote/proposal `schemaVersion: 2` 增加校验过的 `payment.channels[]`，`receivable export --csv` 输出 16 列 RFC 4180（显式 `--out`、0600、`--bom`、`--json` 仅元数据）；`--help`/`-h` 全局无副作用短路；`mail sync --watch` 增加 `--json`/`--json-lines` 与 0/1/130/143 退出码。纯增量：无 schema 迁移、无新增运行时依赖、无冻结形状变化（新增 5 个错误码进 additive 注册表）。
- **0.5.0** —— 可携带、可披露、可验收：**bundle v1**（`export --bundle <dir>` 写出明文目录：manifest.json + ledger.json + facts.md + kb/ + pages/ + IMPORT.md + SHA256SUMS；`import --bundle <dir> --verify` 可引导干净 home 或替换已有库并先写 pre-import 托管备份；验收指标是 `dataDigest`/counts 相等；凭据/`audit.key`/scheduler/logs/soul/workspace 不入包，**bundle v1 为明文**，加密是后续 opt-in）；**context pack v1**（`context-pack create --subject client:<id>|matter:<id>` 先只读列候选并按 secrecy 先过滤后计数、输出排除计数；写入需显式 `--ids` 或 `--yes` + recipient/purpose/expiry；`context-pack verify` 离线 0/1，无回灌路径，`confersReadAuthority/confersExecutionAuthority` 恒 false；金额/邮件正文/KB 全文/文件路径不进包）；**披露**（五个 MCP 只读工具与五个 resources 增加 additive `disclosure` 块与逐行 `view`，8/5 与 DSH 6 工具不变，剥掉新字段逐字节回到 0.4.3；DSH 因不写本地审计链而恒为 `audited:false`）；**sync v2**（快照记录 `dbMtimeMs/dbSha256/sourceSchemaVersion`、v1 仍可读；`sync.state.json` 基线；`sync push --dry-run` 真正零写；push/pull 对已证实的过期覆盖拒绝（`E_SYNC_CONFLICT`）除非 `--force`；`sync status --check` 报告 conflict/localChanged/remoteAdvanced；LWW 仍是传输语义，没有 merge）；**上手与安全**（`setup` 7 步幂等、非 TTY 矩阵、TOS 拒绝时 HOME 零字节；`demo` 在隔离临时 home 跑全合成「顾问一单」，零模型零网络（demo 步骤只写隔离 home；CLI 的 TOS 门禁仍适用）；`help <topic>` 10 个主题 + 中文别名逐字节相同；purge/merge/import 前托管备份 fail-closed；`doctor --check-db --json` 附备份新鲜度）。无后台 daemon、无新增出网路径。
- **0.5.3** —— 发布元数据补丁：包 README 写明当前版本、`dsh-advisers` 描述列出六个工具、`@deepseek-ai/dsh-tools` 改为仅 peer/dev 依赖、移除不实 cordis 元数据、文档如实写明 `next` 仍为 0.5.1；无 CLI/schema/契约/法务变化。
- **0.5.2** —— 安全承诺补丁：把 `purge`/`kb purge`/`mail purge`/`client merge` 接上 fail-closed 托管安全备份（备份写不出即中止，账本不动），真实 `sync pull --json` 输出机器可读文档，并在 `docs/ERRATA-0.5.0.md` §6 记录 0.5.0/0.5.1 的宣称缺口；无 schema 变化、无新增出网路径。
- **0.5.1** —— 跟进工作流与发布证据：**只读邮件跟进**（`mail followup add|ls|check|show|dismiss|mark-replied`：把等待回复存成普通承诺 + `waiting_replies`，只按本地 `In-Reply-To`/`References`/`thread_root` 精确判定；不发信、不联网、不抓正文、不加出网路径；自动回复/异域发件人/模糊匹配只进 ignored/`possibleReplies[]`，永不自动翻转状态；不进 MCP/DSH/回执。见 [docs/MAIL-FOLLOWUP.md](docs/MAIL-FOLLOWUP.md)）；**schema v23 单次跳变**（facts 声明/证据列、邮件线程列、`waiting_replies`、handoff 表结构及少量 0.6 预留列（DDL-only）；一次幂等迁移 + 迁移前托管备份；旧邮件不回溯、报告 `unknown`；0.5.0 打开 v23 报 `E_SCHEMA_NEWER`）；**可验证退出演练**（`scripts/bundle-drill.mjs` 源 home -> bundle -> 干净 home -> verify -> 再导出 dataDigest/counts 相等 + 篡改/额外文件/非空 home/零网络负例；`import --bundle --verify --expect-dataDigest <hex>` 一条命令 pass/fail；新 bundle 含 `FORMAT.md`，0.5.0 CLI 不能读 0.5.1 新 bundle，旧 bundle 可被 0.5.1 读取）；**披露签发审计 + 宿主校验**（`context-pack create` 写 `context_pack.create` 审计行（ids-only + recipientHash），MCP `advisers_pack_verify` 按 `manifest.format` 分派，工具数仍 8/5，evidence-pack 输出逐字节不变）；**发布级质量证据**（[docs/QUALITY.md](docs/QUALITY.md) 记录每门命令/指标/n/unknowns；`check-eval-report --release` 与 `check-release --eval-evidence` 进发布门；报告上传为 `quality-reports-node-*` CI artifact，并由发布操作者附到 release；`unknowns.humanGold` 仍为 `null`）。
- `research --web/--url` 是唯一内置的**网页**出网路径；设置 key 后 `chat`/`capture`/`review`/`brief --deep`/`learn review` 会把输入发给配置的模型 API；`status`/`office`/`template`/`verify`/`commit` 等纯本地命令不联网。research 对 `secrecy > 0` 的 matter 拒绝（fail closed）。
- 提醒：`remind` + `.ics`/VALARM 导出 + 可选的本地调度脚本；`.ics` 日历只读导入；
- 只读入口：`capture --from-mail` / `--from-transcript`（去重、全部候选需人工 accept、secret matter 拒绝）；
- 证据/交付：`evidence show`、`deliveries --pack`（manifest + SHA256SUMS + DOCX 回执）、`deliver --type ...`（DOCX/XLSX）；操作者手工录入的证据（`--quote`/`--evidence`）标记为**不可外部核验（unverifiable）而不是缺失**，回执包单独统计；
- **交付回执包 v2（0.3.2：可 --client/--project 限定单个客户/项目）**：`deliveries --receipt [--out dir] [--ids ...] [--all] [--recipient ...]` 复制交付文件并记录每个文件的 SHA-256、生成环境、校验结果与收件人；`evidence verify <dir>` 离线校验（JSON，exit 0/1，不读 `~/.advisers`）。证据条目默认上限 2000（用 `--ids`/`--all` 控制）；旧 `deliveries --pack` 证据包保持兼容。见 `docs/DELIVERY-RECEIPT.md`。
- **提醒/日历接线（0.2.0）**：`commit add/edit --remind-offsets "-1d,-2h,+0d09:00"` 写入逐承诺 VALARM；`remind --deliver --notify` 增加可选 webhook 并把上次运行写入 `~/.advisers/scheduler/status.json`；`remind install|uninstall|status [--apply]` 默认只打印 dry-run 计划，加 `--apply` 才注册/移除 cron/schtasks；`today --calendar` 本地展开 RRULE（全天 / （循环）标注）。`today`、`capture`、`memory candidates`、`verify` 均有稳定 `--json`（`docs/CLI-JSON.md`）。
- 隐私/MCP/JSON：`privacy --prove`、`mcp --stdio`（8 工具 + 5 个只读 resources，单行 JSON-RPC 上限 1 MiB；候选写入仅 pending，审计行写失败即 fail-closed）、`ui`（本地只读视图）、`status/commit/who/deliveries/remind/evidence --json`。
- Pet Brief（只读脱敏投影，契约 v0.2：`schemaVersion: 2` + `displayPolicy`，默认 `private`；v0.1 brief 按 legacy 可读）：`pet-brief --json|--out|--check [--strict]|--print-schema|--display-policy public|private|none`；`secrecy >= 2` 全排除、confidence < 0.7 丢弃、5 分钟 TTL、每节 10 项上限；不调模型、不联网、不改账本；桌宠 UI/传输尚未接通。见 `docs/PET-BRIEF-PRODUCER.md`。

```sh
# 0.5.3 已于 2026-12-15 发布（npm `latest` = 0.5.3；`next` 仍指向 0.5.1，待 owner 凭据操作）。
# 从 checkout 运行（开发用途；同为 0.5.3 版本）：
#   corepack pnpm install && corepack pnpm -r build
#   ADVISERS_OFFICE_LOCAL=1 node packages/advisers/bin/advisers.js status
# 从 npm 安装（稳定渠道 = 默认 `latest`，当前为 0.5.3）：
#   npm i -g --registry=https://registry.npmjs.org advisers@latest advisers-office@latest
# 建议固定当前版本，而不是依赖 `next`：
#   npm i -g --registry=https://registry.npmjs.org advisers@0.5.3 advisers-office@0.5.3
advisers soul init
advisers commit add "周五前发报价给王工" --quote "周五前发报价给王工" --due 2026-11-13T18:00:00+08:00
advisers tick
advisers memory
advisers digest day
advisers office docx spec.json out.docx
advisers verify out.docx
```

npm 标签：**`latest`** 是稳定渠道（当前为 **`0.5.3`**，2026-12-15 已发布）；**`next`** 是预发布渠道，**仍指向 `0.5.1`**（推进它并弃用 0.5.1 需 owner 凭据）。`0.2.4` 是已被 0.3.0 线取代的**从未发布的 candidate**，不能从 npm 安装。`0.5.3` 取代 `0.5.2`/`0.5.1`/`0.5.0`/`0.4.3`/`0.4.2`/`0.4.1`/`0.4.0`/`0.3.2`/`0.3.1`/`0.3.0`：旧 tarball 仍可按版本号安装，但其文档是旧版本且无法原地修复（npm unpublish 需要 owner 2FA）。`0.5.3` 是当前功能发布。需要可复现安装时请固定版本（当前 `advisers@0.5.3`），并直接查询官方 registry（`npm view advisers dist-tags --registry=https://registry.npmjs.org/`）——镜像可能滞后。

## 安全边界（0.5.0–0.5.2 新增项）

- 可携带 bundle 是**明文**（`verificationBasis: local-checksums-only`），包含源 home 的
  客户/邮件/金额等个人数据；请放在加密盘、不要外发。0.5.1 的 bundle v1 仍未加密，
  加密是后续 opt-in；0.5.1 写出的新 bundle 不能被 0.5.0 CLI 读取（旧 0.5.0 bundle 仍可被 0.5.1 读取/导入）。
- 快照同步是另一件事：快照用你提供的口令做 AES-256-GCM 加密
  （`ADVISERS_SYNC_PASSPHRASE`），同步目录由你已有的存储工具复制；整库传输仍为
  last-writer-wins。
- bundle / context pack 的校验和只证明包内自洽，**不是签名、不是可信时间戳、
  不是来源真实性、不是合规认证**；`verified` 只表示本地证据指针解析成功，不表示
  “记录为真”。
- 邮件跟进状态只是**本地 header 证据**：「本地未发现回复」只代表这台 home 已同步的邮件里没有可证明的回复，不代表对方没有回复，也不代表邮件已发出（未同步 Sent 邮箱会给出 warning）。

## 许可

Advisers 是**源码可见、非开源（source-available）**项目。自 `0.2.0` 起采用双许可模型（均不追溯）：

- **软件**（`packages/**`、`scripts/**`、`.github/**`、各包 manifest，以及 npm tarball 内的
  README/NOTICE/THIRD-PARTY-NOTICES）：
  [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0)
  （SPDX：`PolyForm-Noncommercial-1.0.0`），仅限非商业用途；营利机构的使用需另行取得商业授权。
- **文档 / 数据 / 设计**（根文档、`docs/**`、`eval/**`、`examples/**`、`templates/**`）：
  [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)（SPDX：`CC-BY-NC-SA-4.0`），
  须署名、非商业使用、相同方式共享。

历史版本保留原许可：MIT 版本仍为 MIT，0.2.0 之前以 Apache-2.0 发布的版本（至 2026-11-17 的 preview）仍为 Apache-2.0。
完整策略、Required Notice 与商业授权渠道见 [LICENSE](LICENSE)、[LICENSE-DOCS](LICENSE-DOCS)、
[NOTICE](NOTICE) 与 [LICENSING.md](LICENSING.md)。

**商业授权与价格：** [docs/PRICING.md](docs/PRICING.md) 是未来唯一价格源，当前只是**骨架**——价格、评估条款与购买渠道**尚未开放**（owner 决策 D1/D8 未拍），其中任何内容都不构成报价或要约。流程与私密询价渠道见 [docs/COMMERCIAL.md](docs/COMMERCIAL.md)，12 条商业许可问答见 [docs/FAQ.md](docs/FAQ.md)；法律文本仍以 [LICENSING.md](LICENSING.md) 与 [TOS.md](docs/TOS.md) 为准。
