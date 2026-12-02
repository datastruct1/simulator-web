import test from 'node:test'
import assert from 'node:assert/strict'
import { assessmentDefinitions, assessmentByFlow, validateAssessmentDefinition, FLOW_WITHOUT_WPF_PLAYBOOK, assessmentDeviceCategories } from '../../src/integrations/revolution/core/assessment/contract'
import { createRun, feed, collect, replayRun, evaluateRule } from '../../src/integrations/revolution/core/assessment/executor'
import { wpfPlaybooks, wpfProblems } from '../../src/integrations/revolution/core/assessment/wpfPlaybooks.generated'

const def = (flow: string) => {
  const found = assessmentByFlow(flow)
  assert.ok(found, `missing definition for ${flow}`)
  return found!
}
const frame = (changes: Record<string, number>, origin: 'manual' | 'demo' | 'preset' | 'init' = 'manual') => ({ origin, changes })

// 1. Data fidelity -----------------------------------------------------------------
test('all ten WPF playbooks load and only the eight workflow playbooks map to a new flow id', () => {
  assert.equal(wpfPlaybooks.length, 10)
  const mapped = wpfPlaybooks.filter(p => p.flowId)
  assert.equal(mapped.length, 8)
  assert.deepEqual(mapped.map(p => p.flowId).sort(), ['bunkering', 'bunkering-purge', 'cooling', 'heating', 'ship-inerting', 'shore-inerting', 'supply-main', 'supply-purge'])
  assert.deepEqual(wpfPlaybooks.filter(p => !p.flowId).map(p => p.wpfName).sort(), ['甲醇泄露', '甲醇流量泵失效'])
  assert.deepEqual([...FLOW_WITHOUT_WPF_PLAYBOOK].sort(), ['recovery-waste', 'shore-discharge', 'supply-aux'])
})

test('stage and rule counts, weights and messages are preserved verbatim', () => {
  const shore = def('shore-inerting')
  assert.equal(shore.stages.length, 2)
  assert.equal(shore.stages[0]!.conditions.length, 3)
  assert.equal(shore.stages[0]!.triggers.length, 6)
  assert.deepEqual(shore.stages[0]!.conditions.map(r => r.names[0]), ['Rg001', 'Rg002', 'Rg003'])
  assert.equal(shore.stages[0]!.conditions[0]!.message, '软管未连接')
  assert.equal(shore.stages[1]!.triggers[0]!.target, 3)
  assert.equal(shore.stages[1]!.triggers[0]!.message, '惰化未完成（Do202 应≤ 3 %V/V）')
  assert.equal(shore.stages[1]!.triggers[0]!.evidence, 'user-confirmed')
  assert.equal(shore.sourceVersion, 'wpf-playbooks@2026-11-24')
  assert.match(shore.sha256, /^[0-9a-f]{64}$/)
  for (const definition of assessmentDefinitions) {
    assert.ok(definition.stages.length > 0)
    for (const stage of definition.stages) for (const rule of [...stage.conditions, ...stage.triggers]) {
      assert.ok(rule.names.length > 0)
      assert.ok(Number.isFinite(rule.weight))
    }
  }
})

// 2. Validation --------------------------------------------------------------------
test('validation reports the real WPF problems without silently fixing them', () => {
  const codes = (flow: string) => validateAssessmentDefinition(def(flow)).map(i => i.code)
  assert.ok(codes('ship-inerting').includes('missing-target'), 'stage 0 condition LessThan Do101 still has no target in WPF')
  assert.ok(codes('bunkering-purge').includes('duplicate-rule'), 'M1102 appears twice')
  assert.ok(codes('cooling').includes('duplicate-rule'), 'H1403 appears twice')
  assert.equal(codes('supply-main').includes('weight-sum-not-one'), false, 'normalized to 1 on purpose')
  assert.ok(codes('bunkering-purge').includes('wpf-source-problem'))
  assert.equal(def('shore-inerting').weightSum, 1)
  const supply = def('supply-main')
  assert.equal(supply.weightSum, 1)
  assert.equal(supply.weightNormalized, true)
  const declared = supply.stages.flatMap(st => [...st.conditions, ...st.triggers]).reduce((sum, r) => sum + (r.declaredWeight ?? 0), 0)
  assert.ok(Math.abs(declared - 1.02) < 1e-9, 'raw WPF weights preserved on each rule')
  const used = supply.stages.flatMap(st => [...st.conditions, ...st.triggers]).reduce((sum, r) => sum + r.weight, 0)
  assert.ok(Math.abs(used - 1) < 1e-12, 'effective weights sum to 1')
})

test('unresolved conflicts are attached to the definition instead of being corrected', () => {
  const shore = def('shore-inerting')
  assert.ok(shore.unresolved.some(note => note.includes('Rg003')))
  assert.ok(shore.unresolved.some(note => note.includes('0.03')))
  assert.ok(def('bunkering').unresolved.some(note => note.includes('Rg003')))
  assert.ok(def('supply-purge').unresolved.some(note => note.includes('H1701')))
  assert.equal(def('bunkering').stages[0]!.conditions.find(r => r.names[0] === 'Rg003') !== undefined, true)
})

test('device references outside the new registry are reported, known probes are not', () => {
  assert.equal(assessmentDeviceCategories['V1004'], 'device')
  assert.equal(assessmentDeviceCategories['Do202'], 'sensor')
  assert.equal(assessmentDeviceCategories['C1401'], 'wpf-only')
  for (const definition of assessmentDefinitions) {
    const unknown = validateAssessmentDefinition(definition).filter(i => i.code === 'unknown-device')
    assert.deepEqual(unknown.map(i => i.detail), [])
  }
  const fake = { ...def('shore-inerting'), id: 'wpf:fake', stages: [{ name: 'x', conditions: [], triggers: [{ id: '0:trigger:0', type: 'ValveOpen' as const, names: ['NOT_A_DEVICE'], target: null, weight: 1, declaredWeight: 1, message: null, source: 'wpf-playbook' as const }] }], weightSum: 1 }
  assert.deepEqual(validateAssessmentDefinition(fake).filter(i => i.code === 'unknown-device').map(i => i.detail), ['NOT_A_DEVICE'])
})

// 3. Executor semantics -------------------------------------------------------------
test('triggers alone gate stage advancement; failing conditions only lose their own points', () => {
  const d = def('shore-inerting')
  const valves = { V1004: 1, M1005: 1, M1001: 1, M1002: 1, V1603: 1, V1604: 1 }
  let run = createRun(d)
  run = feed(d, run, frame({ ...valves, Rg001: 1, Rg002: 1, Rg003: 1 }))
  assert.equal(run.stageIndex, 0)
  assert.equal(run.score, 90)
  const partial = feed(d, createRun(d), frame({ ...valves, Rg001: 1, Rg002: 1, Rg003: 0 }))
  assert.equal(partial.stageIndex, 0, 'a failed condition does not block the stage')
  assert.equal(partial.score, 80)
  assert.equal(partial.details.find(x => x.names[0] === 'Rg003')!.passed, false)
  assert.equal(partial.details.find(x => x.names[0] === 'Rg003')!.message, '软管未连接')
  assert.equal(partial.details.every(x => x.role === 'condition' || x.passed), true)
})

test('unreached stages are collected as not passed with zero score', () => {
  const d = def('shore-inerting')
  const run = feed(d, createRun(d), frame({ V1004: 1, M1005: 1, M1001: 1, M1002: 1, V1603: 1, V1604: 1, Rg001: 1, Rg002: 1, Rg003: 1 }))
  const result = collect(d, run)
  assert.equal(result.score, 90)
  assert.equal(result.maxScore, 100)
  assert.equal(result.reachedStages, 1)
  assert.equal(result.stageCount, 2)
  const late = result.details.filter(x => x.recordedAtCollection)
  assert.equal(late.length, 1)
  assert.equal(late[0]!.passed, false)
  assert.equal(late[0]!.scoreChange, 0)
})

test('comparison semantics are strict and missing states count as unmet', () => {
  const d = def('shore-inerting')
  const rule = d.stages[1]!.triggers[0]!
  assert.equal(rule.type, 'LessThan')
  assert.equal(evaluateRule(rule, { Do202: 2.99 }), true)
  assert.equal(evaluateRule(rule, { Do202: 3 }), false, 'strictly less than 3')
  assert.equal(evaluateRule(rule, { Do202: 3.01 }), false)
  assert.equal(evaluateRule(rule, {}), false, 'missing device state is unmet')
  assert.equal(evaluateRule(rule, { Do202: Number.NaN }), false)
  const open = d.stages[0]!.triggers[0]!
  assert.equal(evaluateRule(open, { [open.names[0]!]: 0.0101 }), true)
  assert.equal(evaluateRule(open, { [open.names[0]!]: 0.01 }), false)
  const heat = def('heating').stages[0]!.triggers.find(r => r.type === 'EqualsTo')!
  assert.equal(evaluateRule(heat, { [heat.names[0]!]: 0.25 }), true)
  assert.equal(evaluateRule(heat, { [heat.names[0]!]: 0.2500001 }), false)
})

test('only manual frames score by default; demo, preset and init are ignored', () => {
  const d = def('shore-inerting')
  const all = { V1004: 1, M1005: 1, M1001: 1, M1002: 1, V1603: 1, V1604: 1, Rg001: 1, Rg002: 1, Rg003: 1 }
  for (const origin of ['demo', 'preset', 'init'] as const) {
    const run = feed(d, createRun(d), frame(all, origin))
    assert.equal(run.stageIndex, -1)
    assert.equal(run.score, 0)
    assert.equal(run.ignoredFrames, 1)
    assert.deepEqual(run.states, {})
  }
  const allowed = feed(d, createRun(d, { acceptOrigins: ['manual', 'demo'] }), frame(all, 'demo'))
  assert.equal(allowed.stageIndex, 0)
  assert.equal(allowed.score, 90)
})

test('replay is deterministic and independent from frame grouping', () => {
  const d = def('shore-inerting')
  const a = frame({ V1004: 1, M1005: 1, M1001: 1, M1002: 1, V1603: 1, V1604: 1, Rg001: 1, Rg002: 1, Rg003: 1 })
  const b = frame({ Do202: 0.02 })
  const once = replayRun(d, [a, b])
  const twice = replayRun(d, [a, b])
  assert.deepEqual(once, twice)
  assert.equal(once.score, 100)
  assert.equal(once.finished, true)
  assert.equal(collect(d, once).details.filter(x => !x.passed).length, 0)
  assert.notDeepEqual(replayRun(d, [b, a]), once)
})

test('inerting scoring uses the product <=3 %V/V rule and keeps the WPF thresholds as history', () => {
  const shore = def('shore-inerting')
  const rule = shore.stages[1]!.triggers[0]!
  assert.equal(rule.type, 'LessThan')
  assert.deepEqual(rule.names, ['Do202'])
  assert.equal(rule.target, 3)
  assert.equal(rule.evidence, 'user-confirmed')
  assert.match(rule.derivedFrom ?? '', /0\.03/)
  assert.ok(shore.historical.some(note => note.includes('0.03')))
  assert.equal(evaluateRule(rule, { Do202: 3 }), false, 'exactly 3 is not allowed')
  assert.equal(evaluateRule(rule, { Do202: 3.0001 }), false)
  assert.equal(evaluateRule(rule, { Do202: 2.9 }), true)

  const ship = def('ship-inerting')
  const shipRule = ship.stages[1]!.triggers[0]!
  assert.deepEqual(shipRule.names, ['Do201'])
  assert.equal(shipRule.target, 3)
  assert.equal(evaluateRule(shipRule, { Do201: 3, Do202: 0, Do203: 0 }), false)
  assert.ok(ship.historical.some(note => note.includes('Do101')))

  const used = assessmentDefinitions.flatMap(d => d.stages.flatMap(st => [...st.conditions, ...st.triggers])).flatMap(r => r.names)
  assert.equal(used.includes('Do203'), false, 'Do203 has no confirmed gas-path binding and is not scored')
})

test('normalized supply playbook reaches exactly its 100-point maximum', () => {
  const d = def('supply-main')
  const valves: Record<string, number> = {}
  for (const stage of d.stages) for (const rule of [...stage.conditions, ...stage.triggers]) {
    if (rule.type === 'ValveOpen' || rule.type === 'DeviceOpen') for (const name of rule.names) valves[name] = 1
  }
  const run = replayRun(d, [frame({ Lit101: 2000 }), frame(valves), frame({ Lit101: 500 })])
  const result = collect(d, run)
  assert.ok(Math.abs(result.score - 100) < 1e-9)
  assert.equal(result.maxScore, 100)
  assert.equal(result.details.filter(x => !x.passed).length, 0)
})

// 4. Product decisions on top of the WPF evidence ----------------------------------
test('shore inerting now scores Rg003 as a user-confirmed condition', () => {
  const d = def('shore-inerting')
  const rg003 = d.stages[0]!.conditions.find(r => r.names[0] === 'Rg003')!
  assert.ok(rg003)
  assert.equal(rg003.evidence, 'user-confirmed')
  const valves = { V1004: 1, M1005: 1, M1001: 1, M1002: 1, V1603: 1, V1604: 1, Rg001: 1, Rg002: 1 }
  const without = feed(d, createRun(d), frame(valves))
  const withHose = feed(d, createRun(d), frame({ ...valves, Rg003: 1 }))
  assert.equal(withHose.score - without.score, 10)
  assert.equal(without.details.find(x => x.names[0] === 'Rg003')!.passed, false)
})

test('flows without a WPF playbook get provisional gate rules that can be replaced later', () => {
  for (const flow of FLOW_WITHOUT_WPF_PLAYBOOK) {
    const d = def(flow)
    assert.equal(d.provisional, true)
    assert.equal(d.weightSum, 1)
    assert.ok(d.stages.length >= 1)
    const rules = d.stages.flatMap(st => [...st.conditions, ...st.triggers])
    assert.ok(rules.every(r => r.evidence === 'provisional'))
    assert.ok(Math.abs(rules.reduce((sum, r) => sum + r.weight, 0) - 1) < 1e-12)
    assert.deepEqual(validateAssessmentDefinition(d).filter(i => i.code === 'unknown-device'), [])
    const changes: Record<string, number> = {}
    for (const rule of rules) for (const name of rule.names) changes[name] = rule.type === 'ValveClose' ? 0 : 1
    const run = replayRun(d, [frame(changes)])
    assert.ok(Math.abs(collect(d, run).score - 100) < 1e-9, flow)
  }
  const aux = def('supply-aux')
  const closeRules = aux.stages.flatMap(st => st.triggers).filter(r => r.type === 'ValveClose')
  assert.deepEqual(closeRules.flatMap(r => r.names).sort(), ['M1301', 'M1302'], 'backup requires both engine valves closed')
  assert.ok(aux.unresolved.some(note => note.includes('provisional') || note.includes('无 WPF')))
})


test('legacy Lit101 > 1750 in supply purge is disabled and kept only as history', () => {
  const d = def('supply-purge')
  const residual = d.stages.flatMap(st => [...st.conditions, ...st.triggers])
    .filter(r => r.names.join() === 'Lit101')
  assert.deepEqual(residual, [], 'no effective Lit101 threshold remains')
  assert.ok(d.historical.some(note => note.includes('1750')))
  assert.ok(d.unresolved.some(note => note.includes('1750')))
  const sum = d.stages.flatMap(st => [...st.conditions, ...st.triggers]).reduce((acc, r) => acc + r.weight, 0)
  assert.ok(Math.abs(sum - 1) < 1e-12)
  const rawWith1750 = d.stages.flatMap(st => [...st.conditions, ...st.triggers]).some(r => r.target === 1750)
  assert.equal(rawWith1750, false)
})
