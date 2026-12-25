/**
 * Extracted `advisers mcp --stdio` command module (Phase 2).
 *
 * Keeps `bin/advisers.js` slim by owning the MCP narrow-projection dual-stamp
 * cache (`PRAGMA data_version` + `SELECT total_changes()`), lazy ledger loader,
 * and `EPIPE` stdout lifecycle without importing any bin-level globals.
 */
import { EXIT_CODES } from './exit-codes.js'

/**
 * Build a dual-stamp cached commitment-view loader for SQLite stores.
 * Invalidates immediately on either external commits (`PRAGMA data_version`)
 * or same-connection writes (`SELECT total_changes()`).
 *
 * @param {object | null | undefined} store
 */
export function createMcpNarrowProjection(store) {
  if (typeof store?.projectCommitmentReadModel !== 'function') return {}

  const readStamp = () => {
    try {
      const dv = store?.db?.prepare('PRAGMA data_version').get()?.data_version
      const tc = store?.db?.prepare('SELECT total_changes() AS c').get()?.c
      if (dv !== undefined && tc !== undefined) return `${dv}:${tc}`
    } catch {}
    return null
  }

  let cachedStamp = null
  const commitmentViewCache = new Map()
  const stats = { hits: 0, misses: 0, invalidations: 0 }

  return {
    loadCommitmentView(options) {
      const stamp = readStamp()
      const key = JSON.stringify(options ?? {})
      if (stamp !== null && stamp === cachedStamp && commitmentViewCache.has(key)) {
        stats.hits += 1
        return commitmentViewCache.get(key)
      }
      if (stamp !== cachedStamp) {
        if (cachedStamp !== null) stats.invalidations += 1
        commitmentViewCache.clear()
        cachedStamp = stamp
      }
      stats.misses += 1
      const view = store.read(() => store.projectCommitmentReadModel(options))
      if (stamp !== null) commitmentViewCache.set(key, view)
      return view
    },
    loadCommitmentRecords(ids) {
      return store.read(() => {
        const byId = new Map()
        for (const id of ids) {
          const record = store.getCommitment(id)
          if (record) byId.set(id, record)
        }
        return byId
      })
    },
    getCacheStats() {
      return { ...stats, cachedEntries: commitmentViewCache.size, stamp: cachedStamp }
    },
  }
}

/**
 * Run the stdio MCP server with injected process/store dependencies.
 */
export async function runMcpCommand({
  ensureHome,
  dbStore,
  mode,
  loadJson,
  Ledger,
  localPorts,
  loadMcpServer,
  version,
  friendlyError,
  stdin = process.stdin,
  stdout = process.stdout,
  stderr = console.error,
  exit = (code) => process.exit(code),
}) {
  ensureHome()
  const store = dbStore()
  const loadLedgerFor = (kind) => {
    if (mode === 'json') return loadJson()
    if (!store) return new Ledger(localPorts)
    if (kind === 'matters') return Ledger.fromParts({ version: 1, matters: store.loadMatters() }, localPorts)
    if (kind === 'commitments') {
      return Ledger.fromParts({ version: 1, matters: store.loadMatters(), commitments: store.loadCommitments() }, localPorts)
    }
    return Ledger.fromJSON(store.load(), localPorts)
  }
  const { createMcpServer } = await loadMcpServer()
  const narrow = createMcpNarrowProjection(store)
  const server = createMcpServer({
    store,
    loadLedger: loadLedgerFor,
    ...(narrow.loadCommitmentView ? {
      loadCommitmentView: narrow.loadCommitmentView,
      loadCommitmentRecords: narrow.loadCommitmentRecords,
    } : {}),
    version,
    audit: (entry) => store?.appendAudit(entry),
  })

  const onStdoutError = (error) => {
    if (error?.code === 'EPIPE') {
      try { stdin.pause() } catch {}
      exit(EXIT_CODES.OK)
      return
    }
    stderr(`advisers: ${friendlyError(error)}`)
    exit(EXIT_CODES.ERROR)
  }
  stdout.on('error', onStdoutError)
  try {
    await server.serve(stdin, stdout)
  } finally {
    stdout.removeListener('error', onStdoutError)
  }
  return EXIT_CODES.OK
}
