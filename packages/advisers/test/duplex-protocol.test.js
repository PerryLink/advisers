import assert from 'node:assert/strict'
import test from 'node:test'

import {
  DUPLEX_FRAME_TYPES,
  DuplexSessionBridge,
  decodeDuplexFrame,
  detectAmbiguousEntityMatch,
  encodeDuplexFrame,
} from '../lib/runtime/duplex-protocol.js'

test('NDJSON duplex frame codec round-trips valid frames and rejects invalid/oversized frames', () => {
  const encoded = encodeDuplexFrame(DUPLEX_FRAME_TYPES.BARGE_IN_DETECTED, { text: '等下先看另一个', playedChars: 6 })
  const decoded = decodeDuplexFrame(encoded)
  assert.equal(decoded.ok, true)
  assert.equal(decoded.frame.type, DUPLEX_FRAME_TYPES.BARGE_IN_DETECTED)
  assert.equal(decoded.frame.payload.playedChars, 6)

  assert.deepEqual(decodeDuplexFrame(''), { ok: false, reason: 'empty_frame' })
  assert.deepEqual(decodeDuplexFrame('{bad json'), { ok: false, reason: 'invalid_json' })
  assert.deepEqual(decodeDuplexFrame(JSON.stringify({ v: 99, type: 'audio.input', payload: {} })), { ok: false, reason: 'unsupported_version' })
  assert.deepEqual(decodeDuplexFrame(JSON.stringify({ v: 1, type: 'unknown.type', payload: {} })), { ok: false, reason: 'unknown_frame_type' })
})

test('detectAmbiguousEntityMatch catches CJK surname/prefix collisions before irreversible voice actions', () => {
  const clients = [
    { id: 'cl_1', name: '王建国（星河科技）', aliases: ['王总', '星河'] },
    { id: 'cl_2', name: '王明远（星海资本）', aliases: ['王总', '星海'] },
    { id: 'cl_3', name: '陈思琪（蓝鲸咨询）', aliases: ['陈总', '蓝鲸'] },
  ]
  const ambiguous = detectAmbiguousEntityMatch('王总', clients)
  assert.equal(ambiguous.status, 'ambiguous')
  assert.equal(ambiguous.matches.length, 2)

  const unique = detectAmbiguousEntityMatch('星河', clients)
  assert.equal(unique.status, 'unique')
  assert.equal(unique.match.id, 'cl_1')

  const missing = detectAmbiguousEntityMatch('不存在的客户', clients)
  assert.equal(missing.status, 'none')
})

test('DuplexSessionBridge enforces entity disambiguation, voice confirmation safety, and fencing tokens over NDJSON', () => {
  const emitted = []
  const bridge = new DuplexSessionBridge({ onFrame: (_line, obj) => emitted.push(obj) })

  const task = bridge.coordinator.spawnTask('t-send', { label: 'send quote' })
  bridge.coordinator.beginPlayback('正在为您准备星河科技的报价单，预计需要十秒钟。')

  // 1. Ambiguous spoken entity blocks confirmation challenge
  const amb = bridge.requestConfirmation({
    actionId: 'act-1',
    expectedPhrase: '确认发送给星河',
    spokenEntity: '王总',
    candidates: [
      { id: 'cl_1', name: '王总（星河）' },
      { id: 'cl_2', name: '王总（星海）' },
    ],
  })
  assert.equal(amb.ok, false)
  assert.equal(amb.reason, 'ambiguous_entity')

  // 2. Unambiguous spoken entity issues challenge; bare "好的" is rejected, explicit phrase accepted
  const ch = bridge.requestConfirmation({
    actionId: 'act-1',
    expectedPhrase: '确认发送给星河',
    spokenEntity: '星河',
    candidates: [
      { id: 'cl_1', name: '王总（星河）' },
      { id: 'cl_2', name: '王总（星海）' },
    ],
  })
  assert.equal(ch.ok, true)

  const badConfirm = bridge.handleLine(encodeDuplexFrame(DUPLEX_FRAME_TYPES.CONFIRM_RESPONSE, { actionId: 'act-1', text: '好的' }))
  assert.deepEqual(badConfirm, { ok: false, reason: 'invalid_voice_confirmation' })

  const goodConfirm = bridge.handleLine(encodeDuplexFrame(DUPLEX_FRAME_TYPES.CONFIRM_RESPONSE, { actionId: 'act-1', text: '我确认发送给星河' }))
  assert.deepEqual(goodConfirm, { ok: true, confirmedActionId: 'act-1' })

  // 3. Soft-steer barge-in emits playback.truncated + task.steered
  const steerRes = bridge.handleLine(encodeDuplexFrame(DUPLEX_FRAME_TYPES.BARGE_IN_DETECTED, { text: '等下先看另一个报价', playedChars: 9 }))
  assert.equal(steerRes.ok, true)
  assert.ok(emitted.some((e) => e.type === DUPLEX_FRAME_TYPES.PLAYBACK_TRUNCATED && e.payload.playedChars === 9))
  assert.ok(emitted.some((e) => e.type === DUPLEX_FRAME_TYPES.TASK_STEERED && e.payload.taskId === 't-send'))

  // 4. Hard-cancel invalidates fencing token for subsequent task.committed
  bridge.handleLine(encodeDuplexFrame(DUPLEX_FRAME_TYPES.BARGE_IN_DETECTED, { text: '取消' }))
  const staleCommit = bridge.handleLine(encodeDuplexFrame(DUPLEX_FRAME_TYPES.TASK_COMMITTED, { fencingToken: task.token }))
  assert.deepEqual(staleCommit, { ok: false, reason: 'stale_task_generation' })
})
