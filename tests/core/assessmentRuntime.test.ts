import test from 'node:test'
import assert from 'node:assert/strict'
import { assessmentByFlow } from '../../src/integrations/revolution/core/assessment/contract'
import { createRun, feed, replayRun, collect } from '../../src/integrations/revolution/core/assessment/executor'
import { frameFromRuntime, manualFramesFromEvents } from '../../src/integrations/revolution/core/assessment/fromRuntime'
import { dispatch, initialRuntime, replay } from '../../src/integrations/revolution/core/runtime'

const shore = () => {
  const def = assessmentByFlow('shore-inerting')
  assert.ok(def)
  return def!
}

const openShore = (state = initialRuntime(), origin: 'manual' | 'demo' = 'manual') => {
  let s = dispatch(state, { type: 'start', processId: 'shore-inerting', statePolicy: 'reset' })
  for (const id of ['V1004', 'M1005', 'M1001', 'M1002', 'V1603', 'V1604', 'Rg001', 'Rg002', 'Rg003'])
    s = dispatch(s, { type: 'device', businessId: id, active: true, origin })
  return s
}

test('runtime snapshot maps booleans to 1/0 and forwards real sensor readings', () => {
  const s = openShore()
  const frame = frameFromRuntime(s)
  assert.equal(frame.origin, 'manual')
  assert.equal(frame.changes['V1004'], 1)
  assert.equal(frame.changes['V1002'], undefined)
  assert.equal(frame.changes['Do202'], 21.5)
  const withNulls = frameFromRuntime(initialRuntime())
  assert.equal(withNulls.changes['T101.level'], undefined, 'null measurement must not become 0')
  assert.equal(withNulls.changes['glycol.temperature'], undefined)
})

test('replayed event log drives a deterministic manual assessment and ignores demo events', () => {
  const def = shore()
  const s = openShore()
  const frames = manualFramesFromEvents(s.events)
  assert.equal(frames.length, 9)
  assert.ok(frames.every(f => f.origin === 'manual'))
  // WPF settles a stage on the frame that closes the last trigger: hoses opened after that frame score 0.
  const hoseLast = replayRun(def, frames)
  assert.equal(hoseLast.stageIndex, 0)
  assert.equal(hoseLast.score, 60)
  assert.equal(hoseLast.details.filter(d => d.role === 'condition' && !d.passed).length, 3)

  let ordered = dispatch(initialRuntime(), { type: 'start', processId: 'shore-inerting', statePolicy: 'reset' })
  for (const id of ['Rg001', 'Rg002', 'Rg003', 'V1004', 'M1005', 'M1001', 'M1002', 'V1603', 'V1604'])
    ordered = dispatch(ordered, { type: 'device', businessId: id, active: true, origin: 'manual' })
  const run = replayRun(def, manualFramesFromEvents(ordered.events))
  assert.equal(run.stageIndex, 0)
  assert.equal(run.score, 90)
  assert.deepEqual(replayRun(def, manualFramesFromEvents(replay(s.events).events)), hoseLast)

  const demoRun = openShore(initialRuntime(), 'demo')
  const demoFrames = manualFramesFromEvents(demoRun.events)
  assert.equal(demoFrames.length, 0, 'demo device events never become manual frames')
  assert.equal(replayRun(def, demoFrames).score, 0)
})

test('start, stop, pressure, inventory and tick events do not create manual frames', () => {
  let s = dispatch(initialRuntime(), { type: 'start', processId: 'bunkering-purge', statePolicy: 'reset' })
  s = dispatch(s, { type: 'pressure', active: true })
  s = dispatch(s, { type: 'inventory', businessId: 'T101', present: true })
  s = dispatch(s, { type: 'tick', deltaSeconds: 5 })
  s = dispatch(s, { type: 'device', businessId: 'V1701', active: true, origin: 'demo' })
  s = dispatch(s, { type: 'device', businessId: 'V1701', active: false, origin: 'manual' })
  s = dispatch(s, { type: 'stop' })
  const frames = manualFramesFromEvents(s.events)
  assert.equal(frames.length, 1)
  assert.deepEqual(frames[0]!.changes, { V1701: 0 })
})

test('feeding a demo frame into a manual-only run changes nothing', () => {
  const def = shore()
  const s = openShore()
  const run = feed(def, createRun(def), { origin: 'demo', changes: frameFromRuntime(s).changes })
  assert.equal(run.stageIndex, -1)
  assert.equal(run.score, 0)
  assert.equal(run.ignoredFrames, 1)
  assert.equal(collect(def, run).details.every(d => !d.passed), true)
})
