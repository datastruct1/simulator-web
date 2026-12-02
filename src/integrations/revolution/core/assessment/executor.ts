/**
 * WPF-faithful assessment executor (pure state machine; rule data lives in contract.ts).
 *
 * Semantics taken from Simulator.Infrastructure/RuleEngine.cs:
 * - a stage advances only when *all* of its triggers hold; stage conditions never block advancement;
 * - entering a stage scores its passing conditions; failing conditions score 0 but stay in the record;
 * - triggers are scored in full when their stage is reached;
 * - values come from one flat state map (WPF: valve degree/100, pump/engine 0|1, sensor raw value);
 * - a missing or non-finite state makes the rule false (WPF swallows the lookup exception);
 * - EqualsTo / LessThan / GreaterThan are strict comparisons with a double-epsilon tolerance;
 * - ValveOpen / DeviceOpen is > 0.01, ValveClose / DeviceClose is < 0.01;
 * - stages never reached are recorded by collect() as not passed with zero score.
 */
import type { AssessmentDefinition, AssessmentRule, AssessmentRuleType, AssessmentStage } from './contract'

export type Origin = 'manual' | 'demo' | 'preset' | 'init'
export type Frame = Readonly<{ origin: Origin; changes: Readonly<Record<string, number>> }>

export type RuleDetail = Readonly<{
  stageIndex: number
  stageName: string
  role: 'condition' | 'trigger'
  ruleId: string
  names: readonly string[]
  type: AssessmentRuleType
  target: number | null
  passed: boolean
  scoreChange: number
  maxScore: number
  message: string
  recordedAtCollection: boolean
}>

export type AssessmentRun = Readonly<{
  definitionId: string
  stageIndex: number
  score: number
  maxScore: number
  details: readonly RuleDetail[]
  states: Readonly<Record<string, number>>
  ignoredFrames: number
  finished: boolean
  acceptedOrigins: readonly Origin[]
}>

export type CollectedAssessment = Readonly<{
  definitionId: string
  score: number
  maxScore: number
  details: readonly RuleDetail[]
  reachedStages: number
  stageCount: number
  finished: boolean
}>

const EPS = Number.EPSILON
const OPEN_THRESHOLD = 0.01

/** Strict WPF comparison. Multi-name rules require every listed device to hold. */
export function evaluateRule(rule: AssessmentRule, states: Readonly<Record<string, number>>): boolean {
  for (const name of rule.names) {
    const value = states[name]
    if (typeof value !== 'number' || !Number.isFinite(value)) return false
    const passed =
      rule.type === 'EqualsTo' ? rule.target !== null && Math.abs(rule.target - value) < EPS
      : rule.type === 'LessThan' ? rule.target !== null && rule.target - value > EPS
      : rule.type === 'GreaterThan' ? rule.target !== null && value - rule.target > EPS
      : rule.type === 'LessThanOrEqual' ? rule.target !== null && value - rule.target <= EPS
      : rule.type === 'ValveOpen' || rule.type === 'DeviceOpen' ? value > OPEN_THRESHOLD
      : rule.type === 'ValveClose' || rule.type === 'DeviceClose' ? value < OPEN_THRESHOLD
      : false
    if (!passed) return false
  }
  return true
}

export function createRun(def: AssessmentDefinition, options: { acceptOrigins?: readonly Origin[] } = {}): AssessmentRun {
  const acceptedOrigins = Object.freeze([...(options.acceptOrigins ?? ['manual'])])
  return Object.freeze({
    definitionId: def.id,
    stageIndex: -1,
    score: 0,
    maxScore: def.maxScore,
    details: Object.freeze([]),
    states: Object.freeze({}),
    ignoredFrames: 0,
    finished: def.stages.length === 0,
    acceptedOrigins,
  })
}

const detail = (
  stage: AssessmentStage,
  stageIndex: number,
  rule: AssessmentRule,
  role: 'condition' | 'trigger',
  passed: boolean,
  maxScore: number,
  recordedAtCollection: boolean,
): RuleDetail => Object.freeze({
  stageIndex,
  stageName: stage.name,
  role,
  ruleId: rule.id,
  names: rule.names,
  type: rule.type,
  target: rule.target,
  passed,
  scoreChange: passed ? rule.weight * maxScore : 0,
  maxScore: rule.weight * maxScore,
  message: passed ? 'OK' : rule.message ?? `${rule.type} ${rule.names.join(' ')} 未满足`,
  recordedAtCollection,
})

/** Scores the stage that has just been reached. Failing conditions do not stop the stage. */
function settleStage(def: AssessmentDefinition, stageIndex: number, states: Readonly<Record<string, number>>): RuleDetail[] {
  const stage = def.stages[stageIndex]!
  const out: RuleDetail[] = []
  for (const rule of stage.conditions) out.push(detail(stage, stageIndex, rule, 'condition', evaluateRule(rule, states), def.maxScore, false))
  for (const rule of stage.triggers) out.push(detail(stage, stageIndex, rule, 'trigger', true, def.maxScore, false))
  return out
}

export function feed(def: AssessmentDefinition, run: AssessmentRun, frame: Frame): AssessmentRun {
  if (!run.acceptedOrigins.includes(frame.origin)) return Object.freeze({ ...run, ignoredFrames: run.ignoredFrames + 1 })
  const merged: Record<string, number> = { ...run.states }
  for (const [name, value] of Object.entries(frame.changes)) if (typeof value === 'number' && Number.isFinite(value)) merged[name] = value
  const states = Object.freeze({ ...merged })
  const next = run.stageIndex + 1
  if (next >= def.stages.length) return Object.freeze({ ...run, states, finished: true })
  const stage = def.stages[next]!
  if (!stage.triggers.every(rule => evaluateRule(rule, states))) return Object.freeze({ ...run, states })
  const details = Object.freeze([...run.details, ...settleStage(def, next, states)])
  return Object.freeze({
    ...run,
    stageIndex: next,
    states,
    details,
    score: details.reduce((sum, item) => sum + item.scoreChange, 0),
    finished: next === def.stages.length - 1,
  })
}

/** Final record: unreached stages are listed as not passed with zero score, matching WPF Collect(). */
export function collect(def: AssessmentDefinition, run: AssessmentRun): CollectedAssessment {
  const details: RuleDetail[] = [...run.details]
  for (let index = run.stageIndex + 1; index < def.stages.length; index++) {
    const stage = def.stages[index]!
    for (const rule of stage.conditions) details.push(detail(stage, index, rule, 'condition', false, def.maxScore, true))
    for (const rule of stage.triggers) details.push(detail(stage, index, rule, 'trigger', false, def.maxScore, true))
  }
  return Object.freeze({
    definitionId: def.id,
    score: run.score,
    maxScore: def.maxScore,
    details: Object.freeze(details),
    reachedStages: run.stageIndex + 1,
    stageCount: def.stages.length,
    finished: run.finished,
  })
}

export function replayRun(def: AssessmentDefinition, frames: readonly Frame[], options: { acceptOrigins?: readonly Origin[] } = {}): AssessmentRun {
  if (!Array.isArray(frames)) throw new TypeError('Invalid frame list')
  return frames.reduce((run, frame) => feed(def, run, frame), createRun(def, options))
}
