# advisers（顾问团）

**Advisers** 的独立 CLI 发行：面向独立顾问的本地优先「可验证交付与承诺层」，一个连续对话 + 用户账 + 承诺账 + 可审阅的流程账。

## 安装

```sh
# 0.8.0 是当前版本（2026-12-25）；npm @latest 现为 0.8.0（稳定渠道 = 默认 `latest`）：
#   npm i -g --registry=https://registry.npmjs.org advisers@latest advisers-office@latest
# 从 checkout 运行：
#   corepack pnpm install && corepack pnpm -r build
#   ADVISERS_OFFICE_LOCAL=1 node packages/advisers/bin/advisers.js status
# `next` dist-tag 也指向 0.8.0；建议固定版本：
#   npm i -g --registry=https://registry.npmjs.org advisers@0.8.0 advisers-office@0.8.0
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
> 软件许可：Apache License 2.0（开源；商业使用无需另行取得许可）。
> 使用前请阅读[服务条款](https://github.com/PerryLink/advisers/blob/main/docs/TOS.md)（v2026.12.1）、
> [免责声明](https://github.com/PerryLink/advisers/blob/main/docs/DISCLAIMER.md)、
> [安全与内容审核说明](https://github.com/PerryLink/advisers/blob/main/docs/SAFETY.md) 与
> [隐私与数据流说明](https://github.com/PerryLink/advisers/blob/main/docs/PRIVACY.md)。
> 本地数据库默认不加密；设置 API Key 后默认模型服务商为 DeepSeek（api.deepseek.com）。
> 离线副本随包分发于 `lib/tos/`（`terms.zh-CN.md`、`summary.zh-CN.md`、
> `privacy.zh-CN.md`、`safety.zh-CN.md`）。

CLI 是**本地优先的可验证交付与承诺账本**：一个 REPL、用户账/承诺账/流程账、Office 产物、回执与可选的模型回路。没有 API key 也能记录、检索、计划、生成文件，并运行承诺/摘要命令。

## 状态

`0.8.0` 是当前版本（2026-12-25）：全部软件包切换为 **Apache-2.0**，并发布与之对齐的 **TOS v2026.12.1**；文档/数据/设计仍为 CC BY-NC-SA 4.0。无 schema 变化（仍为 v23）、无新增出网路径、无新增运行时依赖；MCP 8/5、DSH 6 不变。0.7.0 把 `deliveries accept` 写入的操作者验收记录带入交付回执包：由 `deliveries --receipt` 写入 additive `manifest.deliveries[].acceptance`，在 README.txt 与 receipt.docx 展示（CLI JSON 增加 `acceptanceCount`）；Node 校验器与 `verify.html` 校验其结构并提示“操作者填写、未经验证”，仍不是电子签名、可信时间戳或送达证明。中文错误 fallback hint 现覆盖全部已注册 CLI 错误码（显式 hint 仍优先）。无 schema 变化（仍为 v23）、无新增出网路径、无新增运行时依赖；MCP 8/5、DSH 6 不变，法务文本仍为 v2026.12.1。npm `next` 也指向 `0.7.0`；0.5.1–0.6.0 已 deprecate（0.3.0–0.5.0 此前已 deprecate）。D1/D8 可选价格与服务（软件许可已确定：Apache-2.0）、D10b 其余法务/数据面更新、D2 人工金标、D9 MCP 写面/handoff claim（未新增）与 D13 加密 handoff 边界（只做 opt-in bundle 传输加密）仍未落地。`0.7.0` 及更早版本可按版本号安装但已被取代，请使用 `0.8.0`。schema v23（0.5.1 引入）是单向迁移，0.6.0/0.7.0/0.8.0 均无 schema 变化。六个发布包由 GitHub Actions OIDC/Trusted Publishing 发布，带 SLSA provenance；Release notes（SBOM、`SHA256SUMS`、发布质量报告）：<https://github.com/PerryLink/advisers/releases/tag/v0.8.0>。

- **0.7.0 新增**：交付验收进入回执 manifest/README/receipt.docx（additive `deliveries[].acceptance`；结构校验+未验证警告；旧校验器忽略但校验和仍核对）；中文错误 fallback hint 覆盖全部已注册 CLI 错误码。
- **0.6.0 新功能**：handoff（schema v23 接续对象；claim 是阅读回执，不是授权）、deliveries accept（不是电子签名）、回执包 `verify.html`（manifest.verifier additive；旧 v1/v2 包仍可验）、加密 bundle（opt-in，外 metadata 仍明文）、CSV 迁移（dry-run 零写、冲突策略、单事务+审计）、disclosures ls（只读披露签发视图）、mcp print-config、demo --quick。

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
- **0.4.0 Windows/法务**：`windows-full` CI 与便携 ZIP 构建/校验（npm 仍是正式渠道，`docs/WINDOWS.md` 限定支持范围）；TOS/PRIVACY/SAFETY/DISCLAIMER 升级到 v2026.12.1。
- **0.5.3 元数据补丁**：包 README 写明当前版本、`dsh-advisers` 描述列出六个工具、`@deepseek-ai/dsh-tools` 改为 `dsh-advisers` 的 peer/dev 依赖、移除不实 cordis 元数据、文档写明 `next` 仍为 0.5.1；无 CLI/schema/契约/法务变化。
- **0.5.2 安全补丁**：`purge`/`kb purge`/`mail purge`/`client merge` 在第一次写入前创建 fail-closed 托管安全备份（备份失败则非零退出、账本不动），真实 `sync pull --json` 输出机器可读文档；无 schema 变化。0.5.0/0.5.1 的宣称缺口记录在 `docs/ERRATA-0.5.0.md` §6。
- **0.5.1 收尾**：只读 `mail followup`（只读本地 header 的等待回复状态，不发信/不联网/不进 MCP）、schema v23 单次跳变、`scripts/bundle-drill.mjs` + `import --bundle --verify --expect-dataDigest` + bundle `FORMAT.md`、`context_pack.create` 审计 + 宿主侧 `advisers_pack_verify` 格式分派，以及发布级质量证据（`docs/QUALITY.md`、`check-release --eval-evidence`）。0.5.0 发布说明的更正见 `docs/ERRATA-0.5.0.md`。

核心与架构：

https://github.com/PerryLink/advisers

## 文档

npm 包内随附 CLI、`lib/tos/` 下的法律文本和本 README；完整文档在仓库中：

- [快速上手（中文）](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/QUICKSTART-zh.md) · [Quickstart (English)](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/QUICKSTART.md)
- [FAQ](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/FAQ.md) · [错误码](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/ERROR-CODES.md) · [CLI JSON](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/CLI-JSON.md)
- [交付回执与 verify.html](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/DELIVERY-RECEIPT.md) · [交接](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/HANDOFF.md) · [CSV 迁移](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/CSV-MIGRATION.md) · [可携带 bundle](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/PORTABILITY.md)
- [安全边界](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/SECURITY.md) · [质量证据](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/QUALITY.md) · [Windows](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/WINDOWS.md) · [Owner 决策](https://github.com/PerryLink/advisers/blob/v0.8.0/docs/OWNER-DECISIONS.md)

## 许可

软件采用 [Apache License 2.0](LICENSE)（SPDX `Apache-2.0`），见 [LICENSE](LICENSE) 与
[NOTICE](NOTICE)。这是 OSI 认证的开源许可；商业使用（含为付费客户交付）无需另行取得
商业授权。

仓库的文档、评测数据与设计材料采用
[CC BY-NC-SA 4.0](https://github.com/PerryLink/advisers/blob/main/LICENSE-DOCS)；
本包 README 随软件分发，适用 Apache-2.0。第三方组件保留各自许可，见
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。

0.8.0 之前发布的版本保留原许可（MIT；至 2026-11-17 的 preview 版本为
Apache-2.0；0.2.0 至 0.7.x 为 PolyForm Noncommercial 1.0.0），不追溯。详见仓库
LICENSING.md、LICENSE-DOCS 与 NOTICE。
