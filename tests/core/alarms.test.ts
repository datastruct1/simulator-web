import test from 'node:test'
import assert from 'node:assert/strict'
import { ALARM_RULES, ALARM_RULESET_VERSION, DEFAULT_LIT101_CAPACITY_MM, WPF_AUTO_ACTIONS, WPF_SENSORS, alarmRuleset, buildAlarmRules } from '../../src/integrations/revolution/core/alarms/definitions'
import { evaluateAlarms } from '../../src/integrations/revolution/core/alarms/evaluator'
import { acknowledgeAlarm, alarmsOf, createAlarmSession, feedAlarms, replayAlarmEvents, replayAlarmInputs } from '../../src/integrations/revolution/core/alarms/session'

const lit = (at: number, litres: number) => ({ at, sensors: { Lit101: litres } })
const rule = (rules: ReturnType<typeof buildAlarmRules>, id: string) => rules.find(item => item.id === id)!

test('Lit101 uses 95 percent and 98 percent of the configurable capacity', () => {
  assert.equal(ALARM_RULESET_VERSION, '2026-02-2')
  assert.equal(DEFAULT_LIT101_CAPACITY_MM, 2900)
  const rules = buildAlarmRules()
  assert.deepEqual([rule(rules, 'Lit101.95').threshold, rule(rules, 'Lit101.95').level], [2755, 'High'])
  assert.deepEqual([rule(rules, 'Lit101.98').threshold, rule(rules, 'Lit101.98').level], [2842, 'Critical'])
  const small = buildAlarmRules({ lit101CapacityMm: 2000 })
  assert.deepEqual([rule(small, 'Lit101.95').threshold, rule(small, 'Lit101.98').threshold], [1900, 1960])
  const odd = buildAlarmRules({ lit101CapacityMm: 1234 })
  assert.equal(rule(odd, 'Lit101.95').threshold, 1234 * 95 / 100)
  assert.equal(rule(odd, 'Lit101.98').threshold, 1234 * 98 / 100)
  assert.throws(() => buildAlarmRules({ lit101CapacityMm: 0 }), /Invalid Lit101 capacity/)
  assert.equal(JSON.stringify(rules).includes('1750'), false, '旧值 1750 不出现')
})

test('every other sensor rule is verbatim WPF with source and gap flags', () => {
  const rules = ALARM_RULES.filter(item => item.sensorId && item.sensorId !== 'Lit101')
  const pit61 = rules.filter(item => item.sensorId === 'Pit61')
  assert.deepEqual(pit61.map(item => [item.comparison, item.threshold, item.level]), [['lte', 3, 'Critical'], ['lte', 3, 'Medium'], ['gte', 10, 'High']])
  assert.ok(pit61.every(item => item.source.includes('ISensorManager.cs')))
  assert.ok(pit61.every(item => item.mapping === 'gap'))
  const pit24 = rules.find(item => item.id === 'Pit24.lowAlert')!
  assert.equal(pit24.threshold, -50, 'WPF 原值逐字保留')
  assert.ok(WPF_SENSORS.length >= 60)
  assert.ok(WPF_SENSORS.every(item => item.source.startsWith('ISensorManager.cs:')))
  assert.deepEqual(WPF_SENSORS.filter(item => item.mapping === 'mapped').map(item => item.id).sort(), ['Do101', 'Do201', 'Do202', 'Do203', 'Lit101'])
})

test('WPF priority and inclusive thresholds are preserved per sensor', () => {
  let session = feedAlarms(createAlarmSession(), { at: 1, sensors: { Pit61: 10 } })
  assert.equal(alarmsOf(session)[0]!.code, 'Pit61.highAlert')
  session = feedAlarms(session, { at: 2, sensors: { Pit61: 2.9 } })
  assert.equal(alarmsOf(session)[0]!.code, 'Pit61.lowTrigger', '低报触发优先于低报警')
  assert.equal(alarmsOf(session)[0]!.level, 'Critical')
  session = feedAlarms(session, { at: 3, sensors: { Pit61: 3 } })
  assert.equal(alarmsOf(session)[0]!.code, 'Pit61.lowTrigger')
  session = feedAlarms(session, { at: 4, sensors: { Pit61: 5 } })
  assert.deepEqual(alarmsOf(session), [])
})

test('Lit101 thresholds follow capacity and dedupe like WPF', () => {
  const rules = buildAlarmRules({ lit101CapacityMm: 1000 })
  let session = feedAlarms(createAlarmSession(rules), { at: 1, sensors: { Lit101: 949 } })
  assert.deepEqual(alarmsOf(session), [])
  session = feedAlarms(session, { at: 2, sensors: { Lit101: 950 } })
  assert.equal(alarmsOf(session)[0]!.code, 'Lit101.95')
  session = feedAlarms(session, { at: 3, sensors: { Lit101: 950 } })
  assert.equal(session.events.length, 1)
  session = feedAlarms(session, { at: 4, sensors: { Lit101: 980 } })
  assert.deepEqual(session.events.map(event => event.type), ['triggered', 'escalated'])
})

test('alert lifecycle: clear, re-trigger, unknown values, acknowledgement', () => {
  let session = feedAlarms(createAlarmSession(), lit(1, 2760))
  session = feedAlarms(session, { at: 2 })
  assert.equal(alarmsOf(session).length, 1, '缺失读数不清警')
  session = feedAlarms(session, lit(3, 2700))
  assert.deepEqual(session.events.map(event => event.type), ['triggered', 'cleared'])
  session = feedAlarms(session, lit(4, 2755))
  assert.equal(session.events.at(-1)!.type, 'triggered')
  session = acknowledgeAlarm(session, 'Lit101.95', 5)
  assert.equal(session.events.at(-1)!.type, 'acknowledged')
  assert.equal(alarmsOf(session)[0]!.acknowledged, true)
  assert.equal(acknowledgeAlarm(session, 'Lit101.95', 6).events.length, session.events.length)
})

test('device faults and facts are evaluable but no instance rules are invented', () => {
  const rules = [
    { id: 'pump.fault', kind: 'device-fault', level: 'Critical', groupKey: 'device:P101', message: 'P101 故障', source: 'test', evidence: 'provisional', latching: false, autoAction: false, mapping: 'gap', businessId: 'P101', expect: 'error' },
    { id: 'pressure.low', kind: 'fact', level: 'Medium', groupKey: 'fact:pressure-low', message: '压力低', source: 'test', evidence: 'provisional', latching: false, autoAction: false, mapping: 'gap', fact: 'pressure-low' },
  ]
  let session = feedAlarms(createAlarmSession(rules), { at: 1, devices: { P101: { error: true } } })
  assert.equal(session.events[0]!.ruleId, 'pump.fault')
  session = feedAlarms(session, { at: 2, facts: { 'pressure-low': true } })
  assert.equal(session.events[1]!.ruleId, 'pressure.low')
  assert.deepEqual(ALARM_RULES.filter(item => item.kind !== 'sensor-threshold'), [])
})

test('alarms never perform WPF auto actions', () => {
  assert.ok(ALARM_RULES.every(item => item.autoAction === false))
  assert.ok(WPF_AUTO_ACTIONS.length >= 7)
  assert.ok(WPF_AUTO_ACTIONS.every(item => item.enabled === false))
  assert.ok(WPF_AUTO_ACTIONS.every(item => item.source.includes('/')))
  const { events } = evaluateAlarms(createAlarmSession().state, ALARM_RULES, lit(1, 2900))
  assert.ok(events.every(event => event.type === 'triggered' || event.type === 'escalated'))
})

test('replay is deterministic, including custom capacity', () => {
  const inputs = [lit(1, 2760), lit(2, 2842), { at: 3 }, lit(4, 2800), lit(5, 2700)]
  const first = replayAlarmInputs(inputs, { acknowledgements: [{ ruleId: 'Lit101.98', at: 3 }] })
  const second = replayAlarmInputs(inputs, { acknowledgements: [{ ruleId: 'Lit101.98', at: 3 }] })
  assert.deepEqual(first.events, second.events)
  assert.deepEqual(alarmsOf(first), alarmsOf(second))
  const rebuilt = replayAlarmEvents(first.events)
  assert.deepEqual(alarmsOf(rebuilt), alarmsOf(first))
  const custom = buildAlarmRules({ lit101CapacityMm: 2000 })
  const small = replayAlarmInputs([{ at: 1, sensors: { Lit101: 1900 } }], { rules: custom })
  assert.equal(alarmsOf(small)[0]!.code, 'Lit101.95')
  assert.equal(alarmsOf(small)[0]!.threshold, 1900)
})

test('unknown ruleset version is rejected and snapshot exposes evidence', () => {
  assert.throws(() => alarmRuleset('2000-01-1'), /Unknown alarm ruleset/)
  const session = feedAlarms(createAlarmSession(), { at: 1, sensors: { Pit61: 2 } })
  const entry = alarmsOf(session)[0]!
  assert.equal(entry.mapping, 'gap')
  assert.equal(entry.evidence, 'wpf')
  assert.equal(entry.source.includes('ISensorManager.cs'), true)
  assert.equal(entry.acknowledged, false)
})
