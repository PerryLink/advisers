import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import test, { after } from 'node:test'

import { runAgent } from '../lib/agent.js'
import { chatCompletion } from '../lib/model.js'
import { DuplexCoordinator } from '../lib/runtime/duplex.js'
import { createLoopQueue, partitionToolBatch, scheduleToolBatch } from '../lib/runtime/loop-queue.js'
import { runShell } from '../lib/shell.js'

const tempRoots = []
function makeRoot(prefix) {
  const root = mkdtempSync(join(tmpdir(), prefix))
  tempRoots.push(root)
  return root
}

after(() => {
  for (const root of tempRoots) {
    try { rmSync(root, { recursive: true, force: true }) } catch {}
  }
})

function makeSseResponse(chunks) {
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk))
      }
      controller.close()
    },
  })
  return new Response(stream, {
    status: 200,
    headers: { 'content-type': 'text/event-stream; charset=utf-8' },
  })
}

function makeJsonResponse(payload) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

test('P0: createLoopQueue enforces steering > followUp priority, source metadata, and delivery modes', () => {
  const q = createLoopQueue({ steeringMode: 'one-at-a-time' })
  const f1 = q.followUp('顺便整理周报')
  const f2 = q.followUp('再发给我看')
  const s1 = q.steer('先看应收款')
  const s2 = q.steer('只保留前三项', { source: { kind: 'voice', channel: 'dsh-talk' } })

  assert.equal(f1.source.kind, 'user')
  assert.equal(s2.source.kind, 'voice')
  assert.equal(s2.source.channel, 'dsh-talk')

  // one-at-a-time steering drains FIFO one message per call
  const firstSteer = q.drainSteering()
  assert.equal(firstSteer.length, 1)
  assert.equal(firstSteer[0].content, s1.content)
  assert.equal(q.hasSteering(), true)

  // explicit mode:'all' drains remaining steering
  const restSteer = q.drainSteering({ mode: 'all' })
  assert.equal(restSteer.length, 1)
  assert.equal(restSteer[0].content, s2.content)
  assert.equal(q.hasSteering(), false)

  // followUp drains FIFO
  assert.equal(q.drainFollowUp()[0].content, f1.content)
  assert.equal(q.drainFollowUp()[0].content, f2.content)
  assert.equal(q.hasFollowUp(), false)
})

test('P0 + P2: scheduleToolBatch runs read-only calls concurrently in model order and serializes write barriers', async () => {
  const calls = [
    { id: 'c1', function: { name: 'file_read', arguments: '{}' } },
    { id: 'c2', function: { name: 'search_memory', arguments: '{}' } },
    { id: 'c3', function: { name: 'file_write', arguments: '{}' } },
    { id: 'c4', function: { name: 'file_list', arguments: '{}' } },
  ]
  const segments = partitionToolBatch(calls)
  assert.equal(segments.length, 3)
  assert.equal(segments[0].mode, 'parallel')
  assert.equal(segments[0].items.length, 2)
  assert.equal(segments[1].mode, 'exclusive')
  assert.equal(segments[2].mode, 'parallel')

  const trace = []
  const results = await scheduleToolBatch(calls, async (call) => {
    const id = call.id
    trace.push(`start:${id}`)
    const delay = id === 'c1' ? 40 : id === 'c2' ? 10 : 15
    await new Promise((r) => setTimeout(r, delay))
    trace.push(`end:${id}`)
    return { ok: true, id }
  }, { maxParallel: 4 })

  // Model declaration order preserved despite c2 finishing before c1
  assert.deepEqual(results.map((r) => r.payload.id), ['c1', 'c2', 'c3', 'c4'])
  // Both read-only calls started before either finished
  assert.equal(trace[0], 'start:c1')
  assert.equal(trace[1], 'start:c2')
  // Exclusive write barrier c3 started only after both c1 & c2 ended, and ended before c4 started
  assert.ok(trace.indexOf('start:c3') > trace.indexOf('end:c1'))
  assert.ok(trace.indexOf('start:c3') > trace.indexOf('end:c2'))
  assert.ok(trace.indexOf('start:c4') > trace.indexOf('end:c3'))
})

test('P0: scheduleToolBatch interrupts slow tools after grace period with TOOL_INTERRUPTED_BY_STEERING', async () => {
  const q = createLoopQueue()
  const calls = [{ id: 'slow1', function: { name: 'file_read', arguments: '{}' } }]

  const runPromise = scheduleToolBatch(calls, async (_call, { signal }) => {
    await new Promise((resolve, reject) => {
      const t = setTimeout(resolve, 500)
      signal.addEventListener('abort', () => {
        clearTimeout(t)
        reject(new Error('aborted'))
      }, { once: true })
    })
    return { ok: true }
  }, { loopQueue: q, steerGraceMs: 25 })

  setTimeout(() => q.steer('先别读了，换个方向'), 10)
  const [res] = await runPromise
  assert.equal(res.payload.ok, false)
  assert.equal(res.payload.interrupted, true)
  assert.equal(res.payload.code, 'TOOL_INTERRUPTED_BY_STEERING')
})

test('P1: chatCompletion streams SSE deltas and assembles tool calls cleanly', async () => {
  const deltas = []
  const result = await chatCompletion({
    messages: [{ role: 'user', content: 'hi' }],
    apiKey: 'test-key',
    stream: true,
    onDelta: (ev) => deltas.push(ev),
    fetchImpl: async () => makeSseResponse([
      'data: {"choices":[{"delta":{"reasoning_content":"先想"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"你好"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"世界","tool_calls":[{"index":0,"id":"tc_1","type":"function","function":{"name":"file_","arguments":"{\\"path\\":"}}]}}]}\n\n',
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"name":"list","arguments":"\\".\\"}"}}]},"finish_reason":"tool_calls"}],"usage":{"prompt_tokens":10,"completion_tokens":5,"total_tokens":15}}\n\n',
      'data: [DONE]\n\n',
    ]),
  })

  assert.equal(result.reasoningContent, '先想')
  assert.equal(result.content, '你好世界')
  assert.equal(result.toolCalls.length, 1)
  assert.equal(result.toolCalls[0].function.name, 'file_list')
  assert.equal(result.toolCalls[0].function.arguments, '{"path":"."}')
  assert.equal(deltas.filter((d) => d.type === 'text_delta').map((d) => d.delta).join(''), '你好世界')
})

test('P0 + P1 + P2: runAgent consumes steering & followUp queues, emits lifecycle events, and enforces fencing tokens', async () => {
  const root = makeRoot('adv-loop-')
  writeFileSync(join(root, 'a.txt'), 'alpha', 'utf8')
  const q = createLoopQueue()
  const coord = new DuplexCoordinator({ sessionEpoch: 1, ledgerRev: 5 })
  const task = coord.spawnTask('job-1')
  const events = []
  let callNum = 0

  const fetchImpl = async (_url, init) => {
    callNum += 1
    const body = JSON.parse(init.body)
    if (callNum === 1) {
      // Trigger a steering message while tool is executing, and a followUp for after final reply
      q.followUp('完成后补一句总结')
      return makeJsonResponse({
        choices: [{
          finish_reason: 'tool_calls',
          message: {
            role: 'assistant',
            content: '',
            tool_calls: [
              { id: 'c1', type: 'function', function: { name: 'file_read', arguments: JSON.stringify({ path: 'a.txt' }) } },
              { id: 'c2', type: 'function', function: { name: 'file_write', arguments: JSON.stringify({ path: 'b.txt', content: 'blocked' }) } },
            ],
          },
        }],
      })
    }
    if (callNum === 2) {
      // Verify steering/tool results were fed back; return first answer -> followUp should trigger call 3
      const lastRole = body.messages[body.messages.length - 1].role
      assert.equal(lastRole, 'tool')
      return makeJsonResponse({
        choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: '第一阶段完成' } }],
      })
    }
    // Call 3: followUp message must be the last user message
    assert.equal(body.messages[body.messages.length - 1].content, '完成后补一句总结')
    return makeJsonResponse({
      choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: '最终总结完成' } }],
    })
  }

  // Advance ledger revision so the write tool (c2) is blocked by stale fencing token, while read tool (c1) still succeeds
  coord.setLedgerRevision(6)

  const res = await runAgent({
    text: '读取并处理',
    context: { prompt: 'ctx' },
    apiKey: 'test-key',
    cwd: root,
    workspaceRoot: root,
    fetchImpl,
    loopQueue: q,
    coordinator: coord,
    fencingToken: task.token,
    onEvent: (ev) => events.push(ev.type),
  })

  assert.equal(res.reply, '最终总结完成')
  assert.equal(res.steps, 3)
  assert.equal(res.toolLog[0].ok, true)
  assert.equal(res.toolLog[1].ok, false)
  assert.equal(res.toolLog[1].payload.code, 'FENCING_STALE')
  assert.ok(events.includes('turn_start'))
  assert.ok(events.includes('tool_start'))
  assert.ok(events.includes('followup_injected'))
  assert.ok(events.includes('turn_end'))
})

test('P3: runShell duplex parallelTasks detaches slow turn to background while starting new foreground turn', async () => {
  const stdin = new PassThrough()
  const stdout = new PassThrough()
  const stderr = new PassThrough()
  stdin.isTTY = true
  stdout.isTTY = false
  stderr.isTTY = false

  const seenTurns = []
  let releaseFirstTurn
  const firstTurnStarted = new Promise((resolve) => {
    seenTurns.onFirst = resolve
  })
  let firstTurnAborted = false
  const secondTurnDone = new Promise((resolve) => {
    seenTurns.onSecond = resolve
  })

  const shellPromise = runShell({
    argv: ['--plain'],
    env: {},
    stdin,
    stdout,
    stderr,
    duplex: true,
    parallelTasks: true,
    handlers: {
      status: () => ({ headline: 'ok' }),
      turn: (payload) => {
        seenTurns.push({ text: payload.text, hasQueue: Boolean(payload.loopQueue), hasToken: Boolean(payload.fencingToken) })
        if (seenTurns.length === 1) {
          seenTurns.onFirst()
          payload.signal.addEventListener('abort', () => { firstTurnAborted = true }, { once: true })
          return new Promise((resolve) => {
            releaseFirstTurn = () => resolve({ summary: 'slow background done' })
          })
        }
        seenTurns.onSecond()
        return Promise.resolve({ summary: 'fast foreground done' })
      },
    },
  })

  stdin.write('帮我深度研究一下行业报告\n')
  await firstTurnStarted
  // Send a NEW_PARALLEL_TASK while first turn is still running
  stdin.write('顺便查一下明天的日程\n')
  await secondTurnDone

  assert.equal(seenTurns.length, 2)
  assert.equal(seenTurns[0].hasQueue, true)
  assert.equal(seenTurns[0].hasToken, true)
  assert.equal(firstTurnAborted, false, 'background turn must stay alive when NEW_PARALLEL_TASK detaches it')

  releaseFirstTurn()
  stdin.write('/quit\n')
  const res = await shellPromise
  assert.equal(res.entered, true)
  assert.equal(res.exitCode, 0)
})
