#!/usr/bin/env node
/**
 * Benchmark for Phase 1/2 cache & full-duplex hot paths:
 *   1. `createCachedLedgerReader` (cold vs warm PRAGMA data_version hit vs external write invalidation)
 *   2. MCP `createMcpNarrowProjection` (cold vs warm dual-stamp hit vs invalidation)
 *   3. `classifyBargeInIntent` + `DuplexCoordinator` 10,000-op L0 throughput
 *
 * Usage:
 *   node scripts/bench-cache-duplex.mjs [--rows 20000] [--json]
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'

import { createCachedLedgerReader } from '../packages/advisers/lib/ledger-read.js'
import { createMcpNarrowProjection } from '../packages/advisers/lib/commands/mcp.js'
import { DuplexCoordinator, classifyBargeInIntent } from '../packages/advisers/lib/runtime/duplex.js'
import { SqliteStore } from '../packages/advisers/lib/sqlite.js'
import { seedAcceptedTos } from '../packages/advisers/test/tos-fixture.js'

const argv = process.argv.slice(2)
const jsonMode = argv.includes('--json')
const rowsIdx = argv.indexOf('--rows')
const rowCount = rowsIdx >= 0 && Number.isInteger(Number(argv[rowsIdx + 1])) && Number(argv[rowsIdx + 1]) > 0
  ? Number(argv[rowsIdx + 1])
  : 20000

const root = mkdtempSync(join(tmpdir(), 'adv-bench-cache-'))
const home = join(root, 'home')
const dbPath = join(home, 'state.db')

function round(n, digits = 3) {
  const f = 10 ** digits
  return Math.round(n * f) / f
}

try {
  seedAcceptedTos(home)
  const tSeed0 = performance.now()
  const store = new SqliteStore(dbPath)
  const nowIso = new Date().toISOString()
  store.mutate(() => {
    store.insertMatter({
      id: 'm_bench', title: 'Bench Matter', status: 'active', domain: 'work', secrecy: 0,
      participants: [], deadlines: [], openQuestions: [], createdAt: nowIso, updatedAt: nowIso,
    })
    for (let i = 0; i < rowCount; i += 1) {
      store.insertCommitment({
        id: `cm_bench_${i}`,
        matterId: 'm_bench',
        debtor: i % 5 === 0 ? 'third:client' : 'user',
        creditor: 'boss',
        action: `Benchmark commitment #${i}`,
        timezone: 'Asia/Shanghai',
        status: i % 3 === 0 ? 'done' : 'open',
        dueAt: i % 4 === 0 ? nowIso : undefined,
        evidence: [],
        capability: 'none',
      })
    }
  }, { actor: 'bench', action: 'seed', allowed: true, reason: `rows=${rowCount}` })
  const seedMs = performance.now() - tSeed0

  // 1. MCP dual-stamp narrow projection benchmark
  const narrow = createMcpNarrowProjection(store)
  const tMcpCold0 = performance.now()
  narrow.loadCommitmentView({ clearance: 0 })
  const mcpColdMs = performance.now() - tMcpCold0

  const tMcpWarm0 = performance.now()
  for (let i = 0; i < 100; i += 1) narrow.loadCommitmentView({ clearance: 0 })
  const mcpWarmAvgMs = (performance.now() - tMcpWarm0) / 100
  store.close()

  // 2. createCachedLedgerReader benchmark
  const reader = createCachedLedgerReader({ home, idleTtlMs: 800 })
  try {
    const tReadCold0 = performance.now()
    await reader.readOpenCommitmentIndex({ clearance: 0 })
    const readColdMs = performance.now() - tReadCold0

    const tReadWarm0 = performance.now()
    for (let i = 0; i < 50; i += 1) await reader.readOpenCommitmentIndex({ clearance: 0 })
    const readWarmAvgMs = (performance.now() - tReadWarm0) / 50

    // External write invalidation
    const ext = new SqliteStore(dbPath)
    ext.mutate(() => {
      ext.insertCommitment({
        id: 'cm_bench_ext', matterId: 'm_bench', debtor: 'user', creditor: 'boss',
        action: 'external bump', timezone: 'Asia/Shanghai', status: 'open', evidence: [], capability: 'none',
      })
    }, { actor: 'bench', action: 'ext', allowed: true, reason: 'invalidate' })
    ext.close()

    const tInv0 = performance.now()
    const afterExt = await reader.readOpenCommitmentIndex({ clearance: 0 })
    const readInvalidatedMs = performance.now() - tInv0

    // 3. Full-Duplex L0 classifier + coordinator throughput (10k ops)
    const samples = ['嗯好的继续', '等下重点说第三个', '取消', '顺便查一下明天日程']
    const tCls0 = performance.now()
    for (let i = 0; i < 10000; i += 1) classifyBargeInIntent(samples[i & 3])
    const classify10kMs = performance.now() - tCls0

    const coord = new DuplexCoordinator({ sessionEpoch: 1, ledgerRev: 1 })
    const tCoord0 = performance.now()
    for (let i = 0; i < 2000; i += 1) {
      coord.beginPlayback('这是一段播报测试文本')
      coord.handleBargeIn('嗯', { playedChars: 3 })
      coord.handleBargeIn('等下重点说第三个', { playedChars: 5 })
    }
    const coord2kMs = performance.now() - tCoord0

    const report = {
      rows: rowCount,
      openRowsAfterExt: afterExt.rows.length,
      seedMs: round(seedMs, 2),
      mcpNarrowProjection: {
        coldMs: round(mcpColdMs, 3),
        warmAvgMs: round(mcpWarmAvgMs, 4),
        speedup: round(mcpColdMs / Math.max(mcpWarmAvgMs, 0.0001), 1),
      },
      cachedLedgerReader: {
        coldMs: round(readColdMs, 3),
        warmAvgMs: round(readWarmAvgMs, 4),
        afterExternalWriteMs: round(readInvalidatedMs, 3),
        speedup: round(readColdMs / Math.max(readWarmAvgMs, 0.0001), 1),
        stats: reader.getStats(),
      },
      duplexL0: {
        classify10kMs: round(classify10kMs, 3),
        classifyUsPerOp: round((classify10kMs * 1000) / 10000, 3),
        coord2kCyclesMs: round(coord2kMs, 3),
      },
    }

    if (jsonMode) {
      console.log(JSON.stringify(report, null, 2))
    } else {
      console.log(`Advisers Cache & Full-Duplex Benchmark (${rowCount} rows, seed=${report.seedMs}ms)`)
      console.log(`  MCP Dual-Stamp Cache : cold=${report.mcpNarrowProjection.coldMs}ms | warm=${report.mcpNarrowProjection.warmAvgMs}ms (${report.mcpNarrowProjection.speedup}x)`)
      console.log(`  Cached Ledger Reader : cold=${report.cachedLedgerReader.coldMs}ms | warm=${report.cachedLedgerReader.warmAvgMs}ms (${report.cachedLedgerReader.speedup}x) | ext-invalidate=${report.cachedLedgerReader.afterExternalWriteMs}ms`)
      console.log(`  Full-Duplex L0       : classify=${report.duplexL0.classifyUsPerOp}µs/op (10k in ${report.duplexL0.classify10kMs}ms) | 2k coord cycles=${report.duplexL0.coord2kCyclesMs}ms`)
    }
  } finally {
    reader.release()
  }
} finally {
  try { rmSync(root, { recursive: true, force: true }) } catch {}
}
