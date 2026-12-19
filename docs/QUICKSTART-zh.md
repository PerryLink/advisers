# 快速上手（中文，0.7.0）

> 当前版本 **0.7.0**（2026-12-16）；npm `latest` 与 `next` 均为 0.7.0；0.5.1–0.6.0 已 deprecate（0.3.0–0.5.0 此前已 deprecate）。无 schema 变化（仍为 v23）、无新增出网路径、无新增运行时依赖；MCP 8/5、DSH 6；法务文本 v2026.11.4。英文完整版见 [QUICKSTART.md](QUICKSTART.md)。

## 1. 安装与首次运行

要求 **Node >= 22.16**（推荐 Node 24）。

```powershell
npm i -g --registry=https://registry.npmjs.org advisers@latest advisers-office@latest
advisers --version    # 应显示 0.7.0
advisers setup --yes --accept-tos   # 快速演示；加 --no-demo 可跳过
advisers status
```

首次运行受门控命令前需接受使用条款（可加 `--accept-tos` 或设置 `ADVISERS_ACCEPT_TOS=1`）；也可先 `advisers tos show`。模型出网是另一项单独同意，不会因为接受 TOS 自动开启。

如果需要完整演示（8 步），运行 `advisers demo --json`；快速版 `advisers demo --quick`。

## 2. 0.7.0 与 0.6.0 新增命令速查

**0.7.0 回执验收闭环**：`deliveries accept` 的验收记录会进入回执包 additive
`manifest.deliveries[].acceptance`，并在 README.txt / receipt.docx 展示；CLI JSON 增加
`acceptanceCount`。Node 校验器与 `verify.html` 校验其结构并提示“操作者填写、
未经验证”，不是电子签名/送达证明；`acceptedBy`/`evidenceRef` 为包内明文元数据。
中文 fallback hint 已覆盖全部已注册 CLI 错误码（显式 hint 优先）。旧校验器会忽略该
additive 字段但仍核对校验和；需要校验验收字段时请用 0.7.0+。

```powershell
# 交接：创建七段接续对象；claim 是阅读回执，不是执行授权
advisers handoff create --summary "接续摘要" --completed "已完成" --open "待办" --next "下一步" --json
advisers handoff ls --json
advisers handoff show <hd_id> --json
advisers handoff claim <hd_id> --claimant "下一位" --request-id req-1 --json
advisers handoff cancel <hd_id> --json

# 交付验收：操作者记录（写一次；不是电子签名/公证/可信时间戳）
advisers deliveries accept <delivery-id> --by "王工" --method email --evidence-ref "<reply@example.com>" --json

# 回执包：`deliveries --receipt` 现在包含 verify.html（离线浏览器校验器）
advisers deliveries --receipt --out .\receipt --json
advisers evidence verify .\receipt --json

# CSV 迁移：先 dry-run（零写），再导入（单事务 + 一条 import.csv 审计）
advisers csv import .\csv --dry-run --json
advisers csv import .\csv --conflict skip --json

# 已签发披露包：只读（读 context_pack.create 审计，不检查包目录）
advisers disclosures ls --json

# 加密便携 bundle：口令只从环境变量读取，不写入磁盘
$env:ADVISERS_BUNDLE_PASSPHRASE = "correct horse battery staple"
advisers export --bundle .\bundle-enc --encrypted --json
advisers import --bundle .\bundle-enc --verify --dry-run --json

# MCP 客户端配置片段（不写文件、不读 HOME、不连网；TOS 豁免）
advisers mcp print-config --host claude-code --json
```

手交限制：summary ≤2000 字符；每段数组 ≤20 项、每项 ≤500 字符；默认 24h 过期（5m–7d）；同一 `--request-id` 重试返回同一回执。CSV 仅 UTF-8，文件为 `clients.csv`/`projects.csv`/`commitments.csv`/`receivables.csv`；不导入付款与历史状态。详见 [HANDOFF.md](HANDOFF.md)、[CSV-MIGRATION.md](CSV-MIGRATION.md)、[DELIVERY-RECEIPT.md](DELIVERY-RECEIPT.md)、[PORTABILITY.md](PORTABILITY.md)。

## 3. 安全与边界（0.7.0）

- `kb purge`/`mail purge` 同时传 `--dry-run --yes` 会直接报 `E_USAGE`，不会删除；`mail account rm --purge-messages` 先做 fail-closed 安全备份。
- 交付验收只是记录操作者输入的事实，不验证收件人身份/证据真实性，也不授予执行权限。
- 0.7.0 起验收字段进入回执包 manifest/README/receipt.docx；它仅做结构校验，不是电子签名、可信时间戳或送达证明，`acceptedBy`/`evidenceRef` 明文可见。
- 回执包 `verify.html` 纯离线（CSP `default-src 'none'`、无外链/无网络），仍需客户选择整个包目录；它能校验包内自洽，不能发现“重写整包并重算校验和”。
- 加密 bundle 的 manifest/文件名等外层元数据仍为明文；口令丢失不可恢复。数据库默认不加密。
- 依赖门禁 `check-deps --strict` 已在 CI/发布流程阻断；`ws@8.23.0`、`unzipper@0.12.5` 通过根 `pnpm.overrides` 固定。

## 4. 明确不在 0.7.0（owner 决策/阻塞）

- D1/D8 定价与商业许可、D10b 法务文本 v2026.11.5、D2 人工金标、D9 MCP 写面/handoff claim、D13 加密 handoff 边界仍待 owner 决定。
- npm `next` 与 0.5.1–0.6.0 deprecation 清理已于 2026-12-19 完成（`latest=next=0.7.0`，0.7.0 未 deprecate）。
- 不做云 SaaS、自动发信、CRM、发票、电子签名服务、法律意见或自动 AIGC 标注。

## 5. 更多文档

[README](../README-zh.md) · [CLI-JSON](CLI-JSON.md) · [AGENT-INTEROP](AGENT-INTEROP.md) · [SECURITY](SECURITY.md) · [QUALITY](QUALITY.md) · [RELEASING](RELEASING.md) · [TOS](TOS.md)（v2026.11.4） · [PRIVACY](PRIVACY.md) · [DISCLAIMER](DISCLAIMER.md) · [SAFETY](SAFETY.md)
