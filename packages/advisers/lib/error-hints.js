/**
 * Short Chinese fallback hints for high-frequency error codes (0.6.0).
 *
 * Pure presentation data: the error-code registry and the v1 error envelope are
 * unchanged. Callers use a hint only when the error itself carries none, and
 * JSON output still uses the standard envelope's optional `hint` field. Never
 * include customer data, secrets or file contents here.
 */
export const ERROR_HINTS_ZH = Object.freeze({
  E_USAGE: '检查命令用法：advisers help <命令>，或加 --help；脚本可加 --json 读取错误码。',
  E_TOS_REQUIRED: '先阅读使用条款：advisers tos show；非交互环境加 --accept-tos 或 ADVISERS_ACCEPT_TOS=1。',
  E_STORE: '检查 ADVISERS_HOME 与 ADVISERS_STORE；运行 advisers doctor --check-db。',
  E_STORE_REQUIRED: '该命令需要 SQLite 账本：不要设置 ADVISERS_STORE=json，并确认已运行 advisers init。',
  E_SCHEMA_STALE: '旧账本缺少所需表/列：运行 advisers doctor 或升级 CLI 以迁移；勿手工改 schema。',
  E_SCHEMA_NEWER: '数据库由更新版本的 CLI 创建：恢复旧备份或升级 CLI，不要用旧版打开。',
  E_MATTER_NOT_FOUND: '用 advisers matter ls --json 确认事项 id，或先创建事项。',
  E_FACT_NOT_FOUND: '用 advisers ls/evidence show 确认事实 id。',
  E_SECRECY_BLOCKED: '当前客户/事项保密级别不允许此操作；检查保密设置，或改用本地不导出路径。',
  E_DUE_UNRESOLVED: '日期无法解析：使用 YYYY-MM-DD、ISO 时间或明确的相对日期（如 明天）。',
  E_AMOUNT: '金额需为十进制字符串（如 1200.00），不要加千分位或货币符号。',
  E_MAIL_CONFIG: '检查 IMAP 账号配置与凭据；密码不要写在命令行，用 --pass-stdin 或交互输入。',
  E_VAULT_SEALED: '数据库已加封（vault seal）；先运行 advisers vault unseal。',
  E_READ_ONLY: '当前是只读打开/只读账本；写入请以正常写权限运行。',
  E_DELIVERY_NOT_FOUND: '用 advisers deliveries --json 查找存在的交付 id。',
  E_DELIVERY_ALREADY_ACCEPTED: '交付验收只能记录一次；如需更正，请新建交付记录。',
  E_HANDOFF_NOT_FOUND: '用 advisers handoff ls --all --json 查找存在的 hd_ id（或检查保密级别）。',
  E_HANDOFF_EXPIRED: '该 handoff 已过期；用新的 --expires 重新创建。',
  E_HANDOFF_CLAIMED: '该 handoff 已被领取；同一 --request-id 重试返回原回执，否则请新建。',
  E_HANDOFF_CANCELLED: '该 handoff 已取消；如仍需接续请新建。',
  E_HANDOFF_INVALID: '检查 handoff 参数与状态迁移；不要试图在输入中设置执行授权。',
  E_HANDOFF_LIMIT: '缩短内容或调整过期时间（5m–7d）；每段数组最多 20 项、每项最多 500 字。',
  E_BUNDLE_PASSPHRASE: '设置 ADVISERS_BUNDLE_PASSPHRASE（至少 8 个字符）；加密 bundle 必须使用同一口令。',
  E_BUNDLE_TAMPERED: 'bundle 校验失败，请勿导入；从源机重新导出/传输并先做离线校验。',
  E_CSV_CONFLICT: '选择 --conflict skip|error|update，并检查是否有多条同自然键的旧数据。',
  E_CSV_STORE: 'CSV 导入需要可用的 SQLite 账本；检查 ADVISERS_STORE 与 ADVISERS_HOME。',
  E_IO: '检查本地路径、权限与磁盘空间后重试；以命令输出为准确认操作是否完成。',
})

/** Return a Chinese fallback hint for a code, or undefined when none exists. */
export function errorHintZh(code) {
  return typeof code === 'string' && Object.hasOwn(ERROR_HINTS_ZH, code) ? ERROR_HINTS_ZH[code] : undefined
}

export default ERROR_HINTS_ZH
