# advisers（顾问团）

**Advisers** 的独立 CLI 发行：一个连续对话 + 用户账 + 承诺账 + 可审阅的流程账。

## 安装

```sh
# 0.5.3 已于 2026-12-15 发布；npm @latest 现为 0.5.3（稳定渠道 = 默认 `latest`）：
#   npm i -g --registry=https://registry.npmjs.org advisers@latest advisers-office@latest
# 从 checkout 运行：
#   corepack pnpm install && corepack pnpm -r build
#   ADVISERS_OFFICE_LOCAL=1 node packages/advisers/bin/advisers.js status
# `next` dist-tag 仍指向 0.5.1（需 owner 凭据）；建议固定版本：
#   npm i -g --registry=https://registry.npmjs.org advisers@0.5.3 advisers-office@0.5.3
advisers soul init
advisers brief "做一份 Q4 预算 Excel，周五前给老板"
advisers chat "周五前把报价发给王工"
advisers office xlsx spec.json out.xlsx
advisers ls
advisers export
```

> **AI 与法律提示** —— Advisers 是本地优先的工作助手，不是情感陪伴，也不提供法律、医疗、
> 金融等专业意见；AI 输出可能出错，使用前请自行核验。禁止用于违法、侵权、欺诈、骚扰、
> 伪造或未标识合成内容等用途；未成年人须经监护人同意。
> 软件许可：PolyForm Noncommercial 1.0.0（源码可见、非 OSI 开源；商业使用须另行取得许可）。
> 使用前请阅读[服务条款](https://github.com/PerryLink/advisers/blob/main/docs/TOS.md)（v2026.11.4）、
> [免责声明](https://github.com/PerryLink/advisers/blob/main/docs/DISCLAIMER.md)、
> [安全与内容审核说明](https://github.com/PerryLink/advisers/blob/main/docs/SAFETY.md) 与
> [隐私与数据流说明](https://github.com/PerryLink/advisers/blob/main/docs/PRIVACY.md)。
> 本地数据库默认不加密；设置 API Key 后默认模型服务商为 DeepSeek（api.deepseek.com）。
> 离线副本随包分发于 `lib/tos/`（`terms.zh-CN.md`、`summary.zh-CN.md`、
> `privacy.zh-CN.md`、`safety.zh-CN.md`）。

CLI 是**本地秘书运行时**：一个 REPL、用户账/承诺账/流程账、Office 产物，以及可选的模型回路。没有 API key 也能记录、检索、计划、生成文件，并运行承诺/摘要命令。

## 状态

`0.5.3` 已于 2026-12-15 发布（npm `latest` = `0.5.3`；`next` 仍指向 `0.5.1`）。0.5.3 是 0.5.2 上的发布元数据/渠道文档补丁：包 README 写明当前版本、`dsh-advisers` 描述列出六个工具、`@deepseek-ai/dsh-tools` 改为 `dsh-advisers` 的 peer/dev 依赖而非运行时依赖、去掉不实的 cordis 元数据，文档如实写明 `next` 仍为 0.5.1；CLI 行为、schema（v23）、契约与法律文本与 0.5.2 相同。`0.5.2`（2026-12-13）是 0.5.1 上的安全承诺补丁：把 0.5.0 宣称但未接线的 fail-closed 托管安全备份接到 `purge`/`kb purge`/`mail purge`/`client merge`（备份失败即中止、账本不动），并让真实 `sync pull --json` 输出机器可读文档；无 schema 变化（仍为 v23），无新增出网路径或运行时依赖。`0.5.1`（2026-11-24）是 0.5.0 树上的跟进补丁：一次数据库 schema 跳变（**v22 -> v23**，单次迁移）用于邮件线程元数据、`waiting_replies` 与 handoff 表结构；新增只读**邮件跟进**（`mail followup add|ls|check|show|dismiss|mark-replied`：只读本地 header、不发信、不联网、不进 MCP/DSH/回执）、**可验证退出演练**（`scripts/bundle-drill.mjs`）与一条命令验收（`import --bundle --verify --expect-dataDigest <hex>`，新 bundle 内含 `FORMAT.md`）、**披露签发审计**（`context_pack.create`）与宿主侧 `advisers_pack_verify` 格式分派（工具数不变），以及**发布级质量证据**（`docs/QUALITY.md`、干净 checkout 报告、`check-release --eval-evidence`）。0.5.0 的功能面不变：可携带 home **bundle v1**、离线可验 **context pack v1**、additive **MCP/DSH 披露**、**sync 快照 v2** 与冲突预检、`setup`/`demo`/`help <topic>` 上手、破坏性命令前托管备份 fail-closed，以及报告 v2 质量门。0.4.0 的功能面同样不变：本地知识库、TLS-only IMAP 邮件入口、交互式壳、可解释的主动式晨报、Policy/Evidence 2.0 子集、回款/对账与客户状态包 v2、MCP modern dual-era、Windows CI 与便携 ZIP，以及 v2026.11.4 法务修订（v2026.11.5 属独立法务决策）。所有新命令都不需要模型调用，也没有后台常驻进程，`mail sync` 仍是唯一显式网络路径（TLS-only、只读、用户主动触发）。零新增出网、零新增运行时依赖；MCP 仍 8 tools / 5 resources，DSH 仍 6 tools。**schema v23 是单向迁移**：升级前 CLI 会写 `state.db.before-migrate-v22-*` 备份，0.5.0 打开 v23 数据库会报 `E_SCHEMA_NEWER`，降级需要恢复该备份。`0.5.2`/`0.5.1`/`0.5.0`/`0.4.3`/`0.4.2`/`0.4.1`/`0.4.0`/`0.3.2`/`0.3.1`/`0.3.0` 仍可按版本号安装但已被取代。运行时基线仍是「可信交付」feature line：所有出网面逐 item secrecy clearance、本地审计尾锚、备份轮换/可验证恢复与 `doctor --repair`、200k 读路径、MCP 输出上限 + legacy 协议协商、DSH 只读账本门面、机器可读契约、无 key 的确定性评测套件与 SBOM 门禁。`0.5.3` tarball 由 GitHub Actions OIDC/Trusted Publishing 发布，带 SLSA provenance；可用 `scripts/verify-release.mjs --version 0.5.3 --tag latest --sbom artifacts/sbom.cdx.json --require-sbom` 校验（SBOM 由 `pnpm run sbom` 生成）。Release notes：<https://github.com/PerryLink/advisers/releases/tag/v0.5.3>。模型化 `kb compile`/`kb ask`、embedding、完整 PolicyGrant/exit 4–6 与 DSH 写账本仍属后续版本；未交付清单见仓库 CHANGELOG 与 [0.5.0 勘误](docs/ERRATA-0.5.0.md)。

- SQLite 账本 `~/.advisers/state.db`（JSON fallback；schema v23 —— 0.4.0 一次迁移加入 KB/邮件/回款对象，0.5.1 一次迁移加入邮件线程/跟进与 handoff 表；无锁只读快照、增量写）；
- soul 位于 `~/.advisers/soul.md`，人类独占；
- turns + 摘要 + FTS 检索；开场协议；`/resume`；
- 承诺账 + `commit add/ls/done`、`tick`、`snooze`、nudge outcome；
- `/memory`、`/week`、`/digest`、`/diff`、`/undo`；CLI：`learn ls`、`learn review <id>`；
- routine draft/approve/patch/curator + active routine index + `routine_view`；
- `advisers-office` 提供 DOCX/XLSX/PPTX/Mermaid/draw.io/XMind builder 与 7 个模板；
- `advisers pet-brief`：只读脱敏 Pet Brief 投影（契约 v0.2：`schemaVersion: 2` + `displayPolicy`，默认 `private`；`--json`/`--out`/`--check [--strict]`/`--print-schema`/`--display-policy`；`secrecy >= 2` 全排除；5 分钟 TTL；v0.1 brief 按 legacy 可读；未接桌宠 UI）；
- `matter add|ls|show|rename|archive|use`（客户/项目最小闭环，`--matter` 校验）；`agenda --days 1..31 --json` + 确定性 `morning` 晨报；确定性 `template quote|proposal`（DOCX/XLSX，`verify --content --template` 可复核）；操作者手工证据标记为不可外部核验而非缺失；
- 真实 IM/Office 打开验证仍未完成。
- **0.4.0 知识库**：`kb add|ls|show|rm|purge|reindex|link`、`search --scope turns|kb|pages|facts|all`（默认仍为 turns）、确定性编译页（`kb page ls|show|rebuild|diff`，带 stale 检测）与 `fact show|history|as-of`；无模型、无 embedding、无网络；
- **0.4.0 邮件入口**：`mail account add|ls|show|test|remove`、TLS-only 只读 `mail sync`（`UIDVALIDITY`/UID 游标）、`mail ls|show|extract|link|dismiss|purge`、`.eml` 导入、`0600` 凭据文件、正文默认保留 30 天；
- **0.4.0 交互壳**：补全、确认、有限队列、粘贴保护、Ctrl+C/Esc 处理与整行净化；非 TTY 仍是 plain/一次性行为，`tui --once/--json` 逐字节不变；
- **0.4.0 主动式**：确定性 `urgency` v1（`terms`/`whyNow`/`modelVersion`）、`morning` 晨报归档、v2 scheduler plan/status、可选提醒 webhook 的 Standard Webhooks HMAC 签名（payload 字节不变）；
- **0.4.0 Policy/Evidence**：决策引擎、一次性 decision token、egress 注册表、独立 TOS/模型同意存储（`consent.json`，0600 原子写）、四态 evidence resolver + `mail`/`kb_chunk`/`kb_page` 来源与回执包 v2 `verificationBasis`；
- **0.4.0 回款**：`receivable add|ls|show|edit|void` + `payment add|ls|void`（整数分、四币种、部分/多笔/超额/void、同事务自动完成承诺）、逐币种合计与账龄、`client export --pack`（manifest + `SHA256SUMS` + 离线校验器）；金额不进回执、MCP、DSH 与 Pet Brief；
- **0.4.0 MCP modern dual-era**：`server/discover`、modern 方法 allowlist 与 `resultType`/`ttlMs`/`cacheScope` envelope；legacy 响应逐字节不变，`ADVISERS_MCP_MODERN=off` 可回退；8 tools / 5 resources，DSH 6 tools；
- **0.4.0 Windows/法务**：`windows-full` CI 与便携 ZIP 构建/校验（npm 仍是正式渠道，`docs/WINDOWS.md` 限定支持范围）；TOS/PRIVACY/SAFETY/DISCLAIMER 升级到 v2026.11.4。
- **0.5.3 元数据补丁**：包 README 写明当前版本、`dsh-advisers` 描述列出六个工具、`@deepseek-ai/dsh-tools` 改为 `dsh-advisers` 的 peer/dev 依赖、移除不实 cordis 元数据、文档写明 `next` 仍为 0.5.1；无 CLI/schema/契约/法务变化。
- **0.5.2 安全补丁**：`purge`/`kb purge`/`mail purge`/`client merge` 在第一次写入前创建 fail-closed 托管安全备份（备份失败则非零退出、账本不动），真实 `sync pull --json` 输出机器可读文档；无 schema 变化。0.5.0/0.5.1 的宣称缺口记录在 `docs/ERRATA-0.5.0.md` §6。
- **0.5.1 收尾**：只读 `mail followup`（只读本地 header 的等待回复状态，不发信/不联网/不进 MCP）、schema v23 单次跳变、`scripts/bundle-drill.mjs` + `import --bundle --verify --expect-dataDigest` + bundle `FORMAT.md`、`context_pack.create` 审计 + 宿主侧 `advisers_pack_verify` 格式分派，以及发布级质量证据（`docs/QUALITY.md`、`check-release --eval-evidence`）。0.5.0 发布说明的更正见 `docs/ERRATA-0.5.0.md`。

核心与架构：

https://github.com/PerryLink/advisers

## 许可

软件采用 [PolyForm Noncommercial License 1.0.0](LICENSE)（SPDX
`PolyForm-Noncommercial-1.0.0`），见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)。这是
**源码可见、非开源**的许可，不是 OSI 认证的开源许可；商业使用需另行取得商业授权
（在 <https://github.com/PerryLink/advisers/issues> 提出申请）。

仓库的文档、评测数据与设计材料采用
[CC BY-NC-SA 4.0](https://github.com/PerryLink/advisers/blob/main/LICENSE-DOCS)；
本包 README 随软件分发，适用 PolyForm NC。第三方组件保留各自许可，见
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。

0.2.0 之前发布的版本保留原许可（MIT；至 2026-11-17 的 preview 版本为
Apache-2.0），不追溯。详见仓库 LICENSING.md、LICENSE-DOCS 与 NOTICE。
