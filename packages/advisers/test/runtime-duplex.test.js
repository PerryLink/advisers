import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import test from 'node:test'

import {
  DisposableStack,
  ReadScope,
  createGatePipeline,
  linkAbortSignals,
} from '../lib/runtime/scope.js'
import {
  BARGE_IN_INTENTS,
  DuplexCoordinator,
  classifyBargeInIntent,
  isValidVoiceConfirmation,
} from '../lib/runtime/duplex.js'
import { runShell } from '../lib/shell.js'

test('ReadScope isolates async context across concurrent coroutines', async () => {
  const [a, b] = await Promise.all([
    ReadScope.run({ requestId: 'req-A', clearance: 0 }, async () => {
      await new Promise((r) => setTimeout(r, 15))
      return ReadScope.current().requestId
    }),
    ReadScope.run({ requestId: 'req-B', clearance: 1 }, async () => {
      await new Promise((r) => setTimeout(r, 5))
      return ReadScope.current().requestId
    }),
  ])
  assert.equal(a, 'req-A')
  assert.equal(b, 'req-B')
  assert.equal(ReadScope.current(), null)
})

test('DisposableStack executes async disposers in strict serial LIFO order', async () => {
  const order = []
  const stack = new DisposableStack()
  stack.defer(async () => {
    order.push('outer-start')
    await new Promise((r) => setTimeout(r, 5))
    order.push('outer-end')
  })
  stack.defer(async () => {
    order.push('inner-start')
    await new Promise((r) => setTimeout(r, 20))
    order.push('inner-end')
  })
  await stack.dispose()
  assert.deepEqual(order, ['inner-start', 'inner-end', 'outer-start', 'outer-end'])
  // Idempotent second dispose
  await stack.dispose()
  assert.equal(stack.disposed, true)
})

test('GatePipeline fails closed when a gate returns undefined without calling next()', async () => {
  const pipe = createGatePipeline([
    async () => { /* buggy gate forgets to call next() */ },
  ])
  await assert.rejects(
    pipe.run({ action: 'send' }),
    (err) => err.code === 'E_GATE_SHORT_CIRCUIT',
  )
})

test('linkAbortSignals aborts when any input signal aborts', () => {
  const a = new AbortController()
  const b = new AbortController()
  const combined = linkAbortSignals([a.signal, b.signal])
  assert.equal(combined.aborted, false)
  b.abort('cancelled')
  assert.equal(combined.aborted, true)
})

test('classifyBargeInIntent separates all 4 full-duplex intents', () => {
  assert.equal(classifyBargeInIntent('嗯好的继续'), BARGE_IN_INTENTS.BACKCHANNEL)
  assert.equal(classifyBargeInIntent('ok'), BARGE_IN_INTENTS.BACKCHANNEL)
  assert.equal(classifyBargeInIntent('等下先看另一个客户'), BARGE_IN_INTENTS.SOFT_STEER)
  assert.equal(classifyBargeInIntent('停下，取消这个任务'), BARGE_IN_INTENTS.HARD_CANCEL)
  assert.equal(classifyBargeInIntent('顺便帮我查一下明天的日程'), BARGE_IN_INTENTS.NEW_PARALLEL_TASK)
})

test('isValidVoiceConfirmation bans bare single-syllable words for high-risk actions', () => {
  for (const word of ['好', '好的', '是', '对', '嗯', 'ok', 'yes', 'sure']) {
    assert.equal(isValidVoiceConfirmation(word, '确认发送'), false, `must reject "${word}"`)
  }
  assert.equal(isValidVoiceConfirmation('我确认发送这份报价给王工', '确认发送'), true)
})

test('DuplexCoordinator decouples Playback Plane from Task Fiber Plane and enforces 4-tuple fencing tokens', () => {
  const coord = new DuplexCoordinator({ sessionEpoch: 1, ledgerRev: 10 })
  const steers = []
  const task = coord.spawnTask('research-1', { label: 'Q4 research', onSteer: (s) => steers.push(s) })
  const pb = coord.beginPlayback('这是一段很长的播报内容，包含三个要点。')

  // 1. Backchannel -> neither playback nor task is interrupted
  const r1 = coord.handleBargeIn('嗯', { playedChars: 5 })
  assert.equal(r1.intent, BARGE_IN_INTENTS.BACKCHANNEL)
  assert.equal(pb.signal.aborted, false)
  assert.equal(task.signal.aborted, false)

  // 2. Soft steer -> playback truncated accurately, task stays alive & receives steer hint
  const r2 = coord.handleBargeIn('等下重点说第三个', { playedChars: 8 })
  assert.equal(r2.intent, BARGE_IN_INTENTS.SOFT_STEER)
  assert.equal(pb.signal.aborted, true)
  assert.equal(r2.playbackTruncated.heardText, '这是一段很长的播')
  assert.equal(r2.playbackTruncated.truncated, true)
  assert.equal(task.signal.aborted, false)
  assert.deepEqual(steers, ['等下重点说第三个'])
  assert.equal(coord.validateToken(task.token).ok, true)

  // 3. New parallel task -> background task stays running
  coord.beginPlayback('好的，重点讲第三个要点。')
  const r3 = coord.handleBargeIn('顺便查一下明天日程', { playedChars: 4 })
  assert.equal(r3.intent, BARGE_IN_INTENTS.NEW_PARALLEL_TASK)
  assert.equal(task.signal.aborted, false)
  assert.equal(coord.validateToken(task.token).ok, true)

  // 4. Ledger revision advances -> fencing token becomes stale
  coord.setLedgerRevision(11)
  assert.deepEqual(coord.validateToken(task.token), { ok: false, reason: 'stale_ledger_revision' })

  // 5. Hard cancel -> task aborted and taskGen bumped
  coord.setLedgerRevision(10)
  const r4 = coord.handleBargeIn('取消', { playedChars: 0 })
  assert.equal(r4.intent, BARGE_IN_INTENTS.HARD_CANCEL)
  assert.equal(task.signal.aborted, true)
  assert.deepEqual(coord.validateToken(task.token), { ok: false, reason: 'stale_task_generation' })
})

test('runShell duplex mode routes backchannel, soft_steer, and hard_cancel during WORKING turn', async () => {
  const stdin = new PassThrough()
  const stdout = new PassThrough()
  const stderr = new PassThrough()
  stdin.isTTY = true
  stdout.isTTY = false
  stderr.isTTY = false

  const steers = []
  let turnAborted = false
  let turnStarted
  const startedPromise = new Promise((r) => { turnStarted = r })

  const shellPromise = runShell({
    argv: ['--plain'],
    env: {},
    stdin,
    stdout,
    stderr,
    duplex: true,
    handlers: {
      status: () => ({ headline: 'ok' }),
      onSteer: (line) => { steers.push(line) },
      turn: (payload) => new Promise((resolve) => {
        turnStarted()
        payload.signal.addEventListener('abort', () => {
          turnAborted = true
          resolve({ interrupted: true, summary: 'cancelled by barge-in' })
        }, { once: true })
      }),
    },
  })

  stdin.write('帮我深度分析一下Q4报价\n')
  await startedPromise
  // 1. Backchannel during WORKING -> ignored, does not abort or queue
  stdin.write('嗯好的继续\n')
  // 2. Soft steer during WORKING -> delivered to onSteer without aborting
  stdin.write('等下重点说第三个\n')
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(turnAborted, false)
  assert.deepEqual(steers, ['等下重点说第三个'])
  // 3. Hard cancel during WORKING -> aborts active turn immediately
  stdin.write('取消\n')
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(turnAborted, true)

  stdin.write('/quit\n')
  const res = await shellPromise
  assert.equal(res.entered, true)
  assert.equal(res.exitCode, 0)
})
