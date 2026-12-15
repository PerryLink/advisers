import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const bin = fileURLToPath(new URL('../bin/advisers.js', import.meta.url))

function run(args) {
  const home = mkdtempSync(join(tmpdir(), 'advisers-mcp-config-'))
  try {
    return spawnSync(process.execPath, [bin, ...args], {
      env: {
        ...process.env,
        ADVISERS_HOME: home,
        ADVISERS_CORE_LOCAL: '1',
        ADVISERS_OFFICE_LOCAL: '1',
        ADVISERS_NO_MODEL: '1',
      },
      encoding: 'utf8',
      timeout: 60000,
    })
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

test('mcp print-config emits copy-paste configs for the documented hosts', () => {
  const claude = run(['mcp', 'print-config', '--host', 'claude-code', '--json'])
  assert.equal(claude.status, 0, claude.stderr)
  const c = JSON.parse(claude.stdout)
  assert.equal(c.command, 'mcp print-config')
  assert.equal(c.format, 'json')
  assert.deepEqual(JSON.parse(c.config).mcpServers.advisers.args, ['mcp', '--stdio'])

  const codex = run(['mcp', 'print-config', '--host', 'codex', '--bin', '/opt/advisers/bin/advisers'])
  assert.equal(codex.status, 0, codex.stderr)
  assert.match(codex.stdout, /\[mcp_servers\.advisers\]/)
  assert.match(codex.stdout, /command = "\/opt\/advisers\/bin\/advisers"/)

  const goose = run(['mcp', 'print-config', '--host', 'goose', '--json'])
  assert.equal(goose.status, 0)
  const g = JSON.parse(goose.stdout)
  assert.equal(g.format, 'yaml')
  assert.match(g.config, /extensions:/)
  assert.match(g.config, /type: stdio/)

  const openclaw = run(['mcp', 'print-config', '--host', 'openclaw', '--json'])
  assert.equal(openclaw.status, 0)
  const o = JSON.parse(openclaw.stdout)
  assert.equal(JSON.parse(o.config).mcp.servers.advisers.command, 'advisers')
})

test('mcp print-config rejects unknown hosts and missing --host', () => {
  const unknown = run(['mcp', 'print-config', '--host', 'nope'])
  assert.equal(unknown.status, 1)
  assert.match(unknown.stderr, /E_USAGE/)
  assert.match(unknown.stderr, /unknown host/)
  const missing = run(['mcp', 'print-config'])
  assert.equal(missing.status, 1)
  assert.match(missing.stderr, /missing --host/)
})
