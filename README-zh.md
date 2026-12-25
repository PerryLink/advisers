# Advisers（幕僚）

**一个给技术型独立顾问的「可验证交付与承诺层」——本地账本、离线可验回执、可携带。**

> **提示** —— Advisers 是本地优先的工作助手，不是情感陪伴，也不提供法律、医疗、金融等
> 专业意见；AI 输出可能出错，使用前请自行核验。禁止违法、侵权、欺诈、骚扰、伪造或未标识
> 合成内容等用途；未成年人须经监护人同意。软件自 0.8.0 起以 **Apache-2.0 开源许可**发布
> （商业使用、含为付费客户交付，无需另行取得授权），文档/数据/设计采用 CC BY-NC-SA 4.0。
> 使用前请阅读[服务条款](docs/TOS.md)（v2026.12.1）、
> [免责声明](docs/DISCLAIMER.md)、[安全与内容审核](docs/SAFETY.md)、
> [隐私与数据流](docs/PRIVACY.md) 与 [LICENSING.md](LICENSING.md)。本地数据库**默认不加密**
> （默认模型服务商为 DeepSeek，完整出网清单见隐私说明）。

Advisers 不是聊天框，也不是情感陪伴。它是一个本地优先的顾问账本：确定性的
Office 交付、逐字证据与离线可验回执，围绕三本账：

- **用户账**：你是谁、偏好、边界、证据；
- **承诺账**：谁欠谁、何时到期、外部完成证据；
- **流程账**：这类事怎么做，以 draft/patch 形式可审阅。

核心独立运行（不依赖 cordis）；DSH 是薄的 cordis 兼容宿主适配器，提供六个工具（`advisers_brief`、`advisers_office`、`advisers_today`、`advisers_who`、`advisers_evidence`、`advisers_clients`），不是功能完整的第二产品。

[中文快速上手](docs/QUICKSTART-zh.md) · **边界：本地账本与可验证交付层，不是常驻助手。** 旧文案里的「秘书」指上面的账本/Office/提醒闭环，不代表常驻录音或会议转写，不代表移动 App 或伴侣端，也不代表自动代发或自动改期——这些是明确的产品非目标，不是待补的按钮（见 [docs/POSITIONING.md](docs/POSITIONING.md)）。0.4.3–0.7.0 这条线没有后台常驻 daemon、没有收件箱 IDLE 监听；`mail sync --watch` 是你显式启动/停止的前台轮询，邮件是只读 IMAP，IM 只能经另装 Hermes 的 bridge 间接可达。0.7.0 **不新增任何出网路径**、不新增运行时依赖；0.5.1 做了一次 schema 跳变（**v22 -> v23**，用于邮件跟进状态），新增物都留在本地（bundle `FORMAT.md`、handoff/交付验收行、回执验收元数据、CSV 导入、回执校验器、发布证据）。

最近一次核验：DeepSeek Harness `dsh-v0.3.0-rc.4`（2026-12-18）。

## 状态

**`0.8.0` 是当前版本**（2026-12-25），也是六个已发布包在 npm **`latest`** 上的版本。npm **`next`** 现与 `latest` 同为 `0.8.0`；`0.5.1`–`0.6.0` 已 deprecate（`Superseded by 0.7.0`，`0.3.0`–`0.5.0` 此前已 deprecate；见 [docs/RELEASING.md](docs/RELEASING.md) §7/§13）。仓库版本锁步在 `0.8.0`。本版将全部软件包切换为 **Apache-2.0** 并发布 **TOS v2026.12.1**；文档/数据/设计仍为 CC BY-NC-SA 4.0。无 schema 迁移（仍为 **v23**）、无新增出网路径、无新增运行时依赖；MCP 仍 **8 tools / 5 resources**，DSH 仍 **6 tools**。

`0.7.0` 补上了交付验收在回执包中的闭环：`deliveries accept` 写入的操作者验收记录现在由 `deliveries --receipt` 以 additive `manifest.deliveries[].acceptance` 写入回执包，并在 README.txt 与 receipt.docx 展示（CLI JSON 增加 `acceptanceCount`）。Node 校验器与 `verify.html` 都会校验该字段的结构并提示其为“操作者填写、未经验证”；v1 包沿用旧规则，旧版校验器会忽略该 additive 字段但仍核对校验和。验收记录仍**不是**电子签名、可信时间戳或送达证明；`acceptedBy`/`evidenceRef` 是包内明文元数据。中文错误 fallback hint 现已覆盖全部已注册 CLI 错误码（显式 hint 仍然优先）。本版无新 schema、无新出网路径、无新运行时依赖、无新 MCP/DSH 工具、无法律文本变化。详见 [CHANGELOG](CHANGELOG.md)、[docs/DELIVERY-RECEIPT.md](docs/DELIVERY-RECEIPT.md)、[docs/OWNER-DECISIONS-BRIEF.md](docs/OWNER-DECISIONS-BRIEF.md)、[docs/CLI-JSON.md](docs/CLI-JSON.md) 与 [docs/OWNER-DECISIONS.md](docs/OWNER-DECISIONS.md)。

`0.6.0` 引入了本地接续、交付验收与可携带能力：`handoff create|ls|show|claim|cancel`（schema v23 的接续对象；claim 是阅读回执，**不是**执行授权）、`deliveries accept`（操作者验收记录，**不是**电子签名）、交付回执包内的零安装离线 `verify.html`（附 additive `manifest.verifier`）、可选的加密便携 bundle（`--encrypted` + `ADVISERS_BUNDLE_PASSPHRASE`）、`csv import`（clients/projects/commitments/receivables）、`disclosures ls`（只读已签发披露视图）、`mcp print-config`（Claude Code/Cursor/Codex/Goose/OpenClaw）以及更快上手（`demo --quick`，`setup` 默认使用），并包含安全修复（`kb purge`/`mail purge` 拒绝同时传 `--dry-run --yes`，`mail account rm --purge-messages` 接入 fail-closed 安全备份，`ws`/`unzipper` 高危通过 `pnpm.overrides` 修复且 `check-deps --strict` 已设为 CI/发布阻断门）。详见 [docs/HANDOFF.md](docs/HANDOFF.md)、[docs/CSV-MIGRATION.md](docs/CSV-MIGRATION.md)、[docs/PORTABILITY.md](docs/PORTABILITY.md)、[docs/AGENT-INTEROP.md](docs/AGENT-INTEROP.md)。

以下 owner 决策仍未落地、也未编造：**D1/D8** 可选价格与服务（软件许可已确定：**自 2026-12-24 起为 Apache-2.0**）、**D10b** 其余法务文本/数据面更新、**D2** 人工金标预算、**D9** MCP 写面/handoff claim（未新增 MCP claim 工具）、**D13** 加密 handoff 边界（0.6.0/0.7.0 只做 opt-in bundle 传输加密，不宣称静态 handoff 加密）。npm `next` 与 0.5.1–0.6.0 deprecation 清理已于 2026-12-19 完成（见 RELEASING §13）。索引见 [docs/OWNER-DECISIONS.md](docs/OWNER-DECISIONS.md) 与新增的 [docs/OWNER-DECISIONS-BRIEF.md](docs/OWNER-DECISIONS-BRIEF.md)（列出事实、选项与影响，不替 owner 作决定）。

**schema v23 是单向迁移**（0.5.1 引入）：升级前 CLI 写 `state.db.before-migrate-v22-*` 备份，0.5.0 打开 v23 数据库报 `E_SCHEMA_NEWER`，降级需要恢复该备份；0.6.0、0.7.0 与 0.8.0 均无 schema 变化。`0.6.0`/`0.5.3`/`0.5.2`/`0.5.1` 及更早版本仍可按版本号安装但已被取代，请使用 `0.8.0`。六个发布包为 `advisers`、`advisers-core`、`advisers-office`、`advisers-policy-strict`、`advisers-bridge-hermes`、`dsh-advisers`；两个私有 `advisers-link-*` 包保持同版本但不发布。`0.8.0` tarball 由 GitHub Actions OIDC/Trusted Publishing 发布，带 SLSA provenance；Release notes（含 CycloneDX SBOM、六个 tarball 的 `SHA256SUMS` 与发布质量报告）：<https://github.com/PerryLink/advisers/releases/tag/v0.8.0>。可自行验证：

```sh
npm view advisers@0.8.0 dist.attestations --json --registry=https://registry.npmjs.org/
corepack pnpm install && corepack pnpm run sbom   # writes artifacts/sbom.cdx.json (gitignored)
node scripts/verify-release.mjs --version 0.8.0 --tag latest \
  --sbom artifacts/sbom.cdx.json --require-sbom
```

0.8.0 延续 0.7.0 与 0.6.0 与「可信交付」线（0.3.0：证据可核或诚实标注 missing/unverifiable、数据能救、200k 行账本可用、provenance 可验）与 0.3.2 客户/性能收尾之上。0.4/0.5/0.6/0.7 的新增内容按主题记录在文档中：[Windows 支持矩阵](docs/WINDOWS.md)、[MCP 输出上限与协议协商](docs/MCP.md)、[200k 读 A/B 与写放大修复](docs/PERFORMANCE.md)、[只读账本门面](docs/LEDGER-READ-API.md)、[接口契约](docs/CONTRACTS.md)、[TUI 输出内核](docs/TUI.md)、[只读邮件跟进](docs/MAIL-FOLLOWUP.md)、[质量证据](docs/QUALITY.md)、[可达性](docs/REACH.md)、[交接](docs/HANDOFF.md)、[CSV 迁移](docs/CSV-MIGRATION.md) 与 [发布清单](docs/RELEASING.md)。每个版本记录自己的 `verify-release` check 数，不沿用旧版本数字。

## 安全边界（0.5.0–0.7.0 关键项）

- 可携带 bundle **默认是明文**（`verificationBasis: local-checksums-only`），包含源 home 的
  客户/邮件/金额等个人数据；请放在加密盘、不要外发。0.6.0 起可用 `--encrypted` +
  `ADVISERS_BUNDLE_PASSPHRASE` 对 payload 做 opt-in 加密，但外层 manifest/文件名仍明文，
  不是静态库加密；0.5.1 写出的明文 bundle 仍可被后续 CLI 读取。
- 快照同步是另一件事：快照用你提供的口令做 AES-256-GCM 加密
  （`ADVISERS_SYNC_PASSPHRASE`），同步目录由你已有的存储工具复制；整库传输仍为
  last-writer-wins。
- bundle / context pack 的校验和只证明包内自洽，**不是签名、不是可信时间戳、
  不是来源真实性、不是合规认证**；`verified` 只表示本地证据指针解析成功，不表示
  “记录为真”。
- 邮件跟进状态只是**本地 header 证据**：「本地未发现回复」只代表这台 home 已同步的邮件里没有可证明的回复，不代表对方没有回复，也不代表邮件已发出（未同步 Sent 邮箱会给出 warning）。
- 回执包中的交付验收字段（`deliveries[].acceptance`）只是操作者填写的记录，仅做结构校验，
  **不是**电子签名、可信时间戳或送达证明；`acceptedBy`/`evidenceRef` 会以明文出现在
  manifest/README/receipt.docx 中；旧版校验器会忽略该字段（校验和仍会核对）。

## 许可

Advisers 软件自 `0.8.0` 起采用 **Apache-2.0 开源许可**；文档、数据与设计材料继续采用
CC BY-NC-SA 4.0（两项变更均不追溯）：

- **软件**（`packages/**`、`scripts/**`、`.github/**`、各包 manifest，以及 npm tarball 内的
  README/NOTICE/THIRD-PARTY-NOTICES）：
  [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)（SPDX：`Apache-2.0`）。
  商业使用（含为付费客户交付）无需另行取得商业授权。
- **文档 / 数据 / 设计**（根文档、`docs/**`、`eval/**`、`examples/**`、`templates/**`）：
  [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)（SPDX：`CC-BY-NC-SA-4.0`），
  须署名、非商业使用、相同方式共享。

历史版本保留原许可：MIT 版本仍为 MIT，0.2.0 之前以 Apache-2.0 发布的版本（至 2026-11-17 的 preview）仍为 Apache-2.0，0.2.0 至 0.7.x 为 PolyForm Noncommercial 1.0.0（软件）与 CC BY-NC-SA 4.0（文档）。完整策略见 [LICENSE](LICENSE)、[LICENSE-DOCS](LICENSE-DOCS)、[NOTICE](NOTICE) 与 [LICENSING.md](LICENSING.md)。

**商业使用与价格：** 软件商业使用无需另行取得授权。[docs/PRICING.md](docs/PRICING.md) 仍是可选服务的**骨架**——价格、评估条款与购买渠道**尚未开放**（相关定价/评估决策待定），其中任何内容都不构成报价或要约。流程与询价渠道见 [docs/COMMERCIAL.md](docs/COMMERCIAL.md)，相关问答见 [docs/FAQ.md](docs/FAQ.md)；法律文本仍以 [LICENSING.md](LICENSING.md) 与 [TOS.md](docs/TOS.md) 为准。
