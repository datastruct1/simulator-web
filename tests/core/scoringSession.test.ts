import test from 'node:test'
import assert from 'node:assert/strict'
import { createScoringSession, applyEvent, applySensors, settleSession } from '../../src/integrations/revolution/core/assessment/session'
import { alarmHandlingConfig } from '../../src/integrations/revolution/core/assessment/alarmPolicy'
import { assessmentByFlow } from '../../src/integrations/revolution/core/assessment/contract'
import { dispatch, initialRuntime } from '../../src/integrations/revolution/core/runtime'

const HOSES = ['Rg001', 'Rg002', 'Rg003']
const VALVES = ['V1004', 'M1005', 'M1001', 'M1002', 'V1603', 'V1604']

/** Replays a runtime sequence into a scoring session, event by event. */
function runFlow(order: readonly string[], origin: 'manual' | 'demo' = 'manual') {
  let runtime = dispatch(initialRuntime(), { type: 'start', processId: 'shore-inerting', statePolicy: 'reset' })
  let session = createScoringSession('shore-inerting')
  session = applyEvent(session, runtime.events[runtime.events.length - 1]!)
  for (const id of order) {
    runtime = dispatch(runtime, { type: 'device', businessId: id, active: true, origin })
    session = applyEvent(session, runtime.events[runtime.events.length - 1]!)
  }
  return { runtime, session }
}

test('shore inerting closed loop: hoses first, valves, oxygen, verdict and detail', () => {
  const { session } = runFlow([...HOSES, ...VALVES])
  assert.equal(session.run.stageIndex, 0)
  assert.equal(session.run.score, 90)

  const finished = applySensors(session, { Do202: 2.9 })
  assert.equal(finished.run.stageIndex, 1)
  assert.equal(finished.run.finished, true)

  const settled = settleSession(finished)
  assert.equal(settled.assessment.score, 100)
  assert.equal(settled.maxScore, 100)
  assert.equal(settled.penalty, 0)
  assert.equal(settled.finalScore, 100)
  assert.equal(settled.assessment.details.filter(d => !d.passed).length, 0)
  const valveDetail = settled.assessment.details.find(d => d.names[0] === 'V1004')!
  assert.equal(valveDetail.passed, true)
  assert.equal(valveDetail.role, 'trigger')
  assert.equal(Math.round(valveDetail.scoreChange), 10)
  const oxygenDetail = settled.assessment.details.find(d => d.names[0] === 'Do202')!
  assert.equal(oxygenDetail.type, 'LessThan')
  assert.equal(oxygenDetail.target, 3)
})

test('hoses opened after the valves lose exactly their condition points', () => {
  const { session } = runFlow([...VALVES, ...HOSES])
  const settled = settleSession(applySensors(session, { Do202: 2.9 }))
  assert.equal(settled.assessment.score, 70)
  assert.deepEqual(settled.assessment.details.filter(d => d.role === 'condition' && !d.passed).map(d => d.names[0]).sort(), ['Rg001', 'Rg002', 'Rg003'])
})

test('unhandled high-high alarm deducts 20 from the earned score', () => {
  const { session } = runFlow([...HOSES, ...VALVES])
  let scoring = applySensors(session, { Do202: 2.9 })
  scoring = applySensors(scoring, { Lit101: 2842 })
  const settled = settleSession(scoring)
  assert.equal(settled.assessment.score, 100)
  assert.equal(settled.alarm.level, 'highHigh')
  assert.equal(settled.penalty, 20)
  assert.equal(settled.finalScore, 80)
  assert.equal(settled.alarm.handled, false)
})

test('closing all flow handling valves after the alarm removes the deduction', () => {
  const config = alarmHandlingConfig('shore-inerting')
  assert.deepEqual([...config.handlingValves], ['M1001', 'M1002', 'M1005'])
  let { runtime, session } = runFlow([...HOSES, ...VALVES])
  session = applySensors(session, { Do202: 2.9 })
  session = applySensors(session, { Lit101: 2755 })
  assert.equal(settleSession(session).penalty, 10)
  for (const valve of config.handlingValves) {
    runtime = dispatch(runtime, { type: 'device', businessId: valve, active: false, origin: 'manual' })
    session = applyEvent(session, runtime.events[runtime.events.length - 1]!)
  }
  const settled = settleSession(session)
  assert.equal(settled.alarm.handled, true)
  assert.equal(settled.penalty, 0)
  assert.equal(settled.finalScore, settled.assessment.score)
})

test('partially handled alarm keeps the penalty', () => {
  let { runtime, session } = runFlow([...HOSES, ...VALVES])
  session = applySensors(session, { Do202: 2.9 })
  session = applySensors(session, { Lit101: 2755 })
  runtime = dispatch(runtime, { type: 'device', businessId: 'M1001', active: false, origin: 'manual' })
  session = applyEvent(session, runtime.events[runtime.events.length - 1]!)
  const settled = settleSession(session)
  assert.equal(settled.alarm.unhandledValves.length, 2)
  assert.equal(settled.penalty, 10)
  assert.equal(settled.finalScore, 90)
})

test('demo and preset-origin activity never scores and never raises an alarm', () => {
  const { session } = runFlow([...HOSES, ...VALVES], 'demo')
  assert.equal(session.run.stageIndex, -1)
  assert.equal(session.run.score, 0)
  assert.equal(session.appliedEvents, 0, 'no demo device event becomes a manual frame')
  assert.ok(session.ignoredEvents >= 1)
  const withSensors = applySensors(session, { Do202: 2.9, Lit101: 2842 }, 'preset')
  const settled = settleSession(withSensors)
  assert.equal(settled.assessment.score, 0)
  assert.equal(settled.alarm.level, 'none')
  assert.equal(settled.finalScore, 0)
})

test('a replacement definition for the same flow uses the same executor and event contract', () => {
  const base = assessmentByFlow('shore-inerting')!
  const replaced = { ...base, id: 'provisional:shore-inerting:v2', maxScore: 50, provisional: true as const }
  const { runtime } = runFlow([...HOSES, ...VALVES])
  let session = createScoringSession('shore-inerting', { definition: replaced })
  for (const event of runtime.events) session = applyEvent(session, event)
  const settled = settleSession(session)
  assert.equal(settled.definitionId, 'provisional:shore-inerting:v2')
  assert.equal(settled.maxScore, 50)
  assert.equal(settled.assessment.score, 45)
})
