import test from 'node:test'
import assert from 'node:assert/strict'
import {
  LIT101_RANGE_MM, LIT101_HIGH_ALARM_MM, LIT101_HIGH_HIGH_ALARM_MM, ALARM_PENALTY, ALARM_PENALTY_PROVISIONAL,
  lit101AlarmLevel, alarmHandlingConfig, createAlarmTracker, feedAlarm, settleAlarm,
  ALARM_TRIGGERS_AUTOMATIC_INTERLOCK, ALARM_AFFECTS_COMPLETION,
} from '../../src/integrations/revolution/core/assessment/alarmPolicy'

const frame = (changes: Record<string, number>, origin: 'manual' | 'demo' | 'preset' | 'init' = 'manual') => ({ origin, changes })
const close = (id: string) => ({ [id]: 0 })

// Range and boundaries --------------------------------------------------------------
test('Lit101 range is 0-2900 mm with 95%=2755 and 98%=2842 thresholds', () => {
  assert.equal(LIT101_RANGE_MM, 2900)
  assert.equal(LIT101_HIGH_ALARM_MM, 2755)
  assert.equal(LIT101_HIGH_HIGH_ALARM_MM, 2842)
  assert.equal(LIT101_HIGH_ALARM_MM, LIT101_RANGE_MM * 0.95)
  assert.equal(LIT101_HIGH_HIGH_ALARM_MM, LIT101_RANGE_MM * 0.98)
})

test('alarm boundaries are inclusive at 2755 and 2842', () => {
  assert.equal(lit101AlarmLevel(2754), 'none')
  assert.equal(lit101AlarmLevel(2755), 'high')
  assert.equal(lit101AlarmLevel(2841), 'high')
  assert.equal(lit101AlarmLevel(2842), 'highHigh')
  assert.equal(lit101AlarmLevel(2900), 'highHigh')
  assert.equal(lit101AlarmLevel(0), 'none')
  assert.equal(lit101AlarmLevel(Number.NaN), 'none')
  assert.equal(lit101AlarmLevel(-1), 'none')
})

// Handling valve lists ---------------------------------------------------------------
test('handling valves are the flow valves without D/V prefixes', () => {
  const bunkering = alarmHandlingConfig('bunkering')
  assert.equal(bunkering.configured, true)
  assert.ok(bunkering.handlingValves.length > 0)
  assert.ok(bunkering.handlingValves.every(id => !/^[DV]/i.test(id)), 'D/V valves are excluded by user rule')
  assert.ok(bunkering.handlingValves.includes('M1001'))
  assert.ok(bunkering.handlingValves.includes('M1006'))
  assert.equal(bunkering.handlingValves.includes('V1602'), false)
  assert.equal(bunkering.handlingValves.includes('Rg001'), false, 'hoses are not valves')
  assert.equal(bunkering.handlingValves.includes('T101'), false)
  for (const flow of ['ship-inerting', 'shore-inerting', 'supply-main', 'heating']) {
    const config = alarmHandlingConfig(flow)
    assert.ok(config.handlingValves.every(id => !/^[DV]/i.test(id)), flow)
    assert.ok(config.handlingValves.every(id => /^[MHC]\d+/i.test(id)), flow)
  }
})

// Penalties -------------------------------------------------------------------------
test('unhandled 95 alarm costs 10 and unhandled 98 alarm costs 20', () => {
  assert.equal(ALARM_PENALTY_PROVISIONAL, true)
  assert.deepEqual({ ...ALARM_PENALTY }, { high: 10, highHigh: 20 })
  const high = feedAlarm(createAlarmTracker('bunkering'), frame({ Lit101: 2755 }))
  assert.equal(settleAlarm(high).penalty, 10)
  const highHigh = feedAlarm(createAlarmTracker('bunkering'), frame({ Lit101: 2842 }))
  assert.equal(settleAlarm(highHigh).penalty, 20)
})

test('no alarm means no penalty even when valves stay open', () => {
  const settled = settleAlarm(feedAlarm(createAlarmTracker('bunkering'), frame({ Lit101: 2754 })))
  assert.equal(settled.level, 'none')
  assert.equal(settled.penalty, 0)
  assert.equal(settled.handled, true)
})

// Handling semantics ---------------------------------------------------------------
test('closing every handling valve after the alarm removes the penalty', () => {
  const config = alarmHandlingConfig('bunkering')
  let tracker = feedAlarm(createAlarmTracker('bunkering'), frame({ Lit101: 2755 }))
  for (const valve of config.handlingValves) tracker = feedAlarm(tracker, frame(close(valve)))
  const settled = settleAlarm(tracker)
  assert.equal(settled.handled, true)
  assert.equal(settled.penalty, 0)
  assert.deepEqual(settled.unhandledValves, [])
})

test('closing only some valves keeps the penalty and reports the rest', () => {
  const config = alarmHandlingConfig('bunkering')
  let tracker = feedAlarm(createAlarmTracker('bunkering'), frame({ Lit101: 2841 }))
  tracker = feedAlarm(tracker, frame(close(config.handlingValves[0]!)))
  const settled = settleAlarm(tracker)
  assert.equal(settled.handled, false)
  assert.equal(settled.penalty, 10)
  assert.equal(settled.handledValves.length, 1)
  assert.equal(settled.unhandledValves.length, config.handlingValves.length - 1)
})

test('valves closed before the alarm do not count as handling', () => {
  const config = alarmHandlingConfig('bunkering')
  let tracker = createAlarmTracker('bunkering')
  for (const valve of config.handlingValves) tracker = feedAlarm(tracker, frame(close(valve)))
  tracker = feedAlarm(tracker, frame({ Lit101: 2842 }))
  const settled = settleAlarm(tracker)
  assert.equal(settled.handled, false)
  assert.equal(settled.penalty, 20)
  assert.equal(settled.handledValves.length, 0, 'pre-alarm closures are not treatment')
})

test('a later high-high alarm raises the penalty even after the high alarm was handled', () => {
  const config = alarmHandlingConfig('bunkering')
  let tracker = feedAlarm(createAlarmTracker('bunkering'), frame({ Lit101: 2755 }))
  for (const valve of config.handlingValves) tracker = feedAlarm(tracker, frame(close(valve)))
  tracker = feedAlarm(tracker, frame({ Lit101: 2842 }))
  const settled = settleAlarm(tracker)
  assert.equal(settled.level, 'highHigh')
  assert.equal(settled.penalty, 20)
})

// Isolation and configuration ---------------------------------------------------------
test('demo, preset and init frames neither raise nor clear an alarm', () => {
  for (const origin of ['demo', 'preset', 'init'] as const) {
    const tracker = feedAlarm(createAlarmTracker('bunkering'), frame({ Lit101: 2842 }, origin))
    assert.equal(tracker.level, 'none')
    assert.equal(tracker.ignoredFrames, 1)
    assert.equal(settleAlarm(tracker).penalty, 0)
  }
  const config = alarmHandlingConfig('bunkering')
  let tracker = feedAlarm(createAlarmTracker('bunkering'), frame({ Lit101: 2842 }))
  for (const valve of config.handlingValves) tracker = feedAlarm(tracker, frame(close(valve), 'demo'))
  assert.equal(settleAlarm(tracker).handled, false)
})

test('a flow without handling valves stays unconfigured instead of inventing valves', () => {
  const config = alarmHandlingConfig('unknown-flow')
  assert.equal(config.configured, false)
  assert.deepEqual(config.handlingValves, [])
  const tracker = feedAlarm(createAlarmTracker('unknown-flow'), frame({ Lit101: 2842 }))
  const settled = settleAlarm(tracker)
  assert.equal(settled.configured, false)
  assert.equal(settled.penalty, 0)
  assert.equal(settled.level, 'highHigh')
})


test('alarms never trip equipment automatically and never fail the assessment by themselves', () => {
  assert.equal(ALARM_TRIGGERS_AUTOMATIC_INTERLOCK, false)
  assert.equal(ALARM_AFFECTS_COMPLETION, false)
  const settled = settleAlarm(feedAlarm(createAlarmTracker('bunkering'), frame({ Lit101: 2842 })))
  assert.equal('passed' in settled, false)
  assert.equal('failed' in settled, false)
  assert.equal(settled.penalty, 20)
})

test('recovery handling list records provenance and keeps the shore-discharge namesake apart', () => {
  const config = alarmHandlingConfig('recovery-waste')
  assert.equal(config.handlingValves.includes('D1501'), false, 'D-prefixed valve is not a gas valve')
  assert.ok(config.handlingValves.includes('H1503'), 'handout 2.6.1 common path keeps H1503')
  assert.deepEqual(config.valveSources['H1503'], ['branch'])
  assert.equal(config.handlingValves.includes('H1502'), false, 'H1502 belongs to the shore-discharge inlet only')
  assert.ok(config.notes.some(note => note.includes('D1501')))
  const discharge = alarmHandlingConfig('shore-discharge')
  assert.ok(discharge.handlingValves.includes('H1502'), 'H1502 stays on the discharge branch list')
  assert.equal(discharge.sharedWithOtherFlows['H1502'], undefined, 'the namesake is no longer shared with recovery-waste')
  const shore = alarmHandlingConfig('shore-inerting')
  assert.deepEqual(shore.sharedWithOtherFlows['M1001'], ['bunkering', 'bunkering-purge'])
  assert.ok(shore.notes.some(note => note.includes('M1001') && note.includes('同名')))
  for (const valve of config.handlingValves) assert.ok(config.valveSources[valve]!.length > 0)
})
