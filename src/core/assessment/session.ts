/**
 * Scoring session: one flow, one assessment run, one alarm tracker.
 *
 * The session only consumes manual-origin input. Runtime events with origin `demo` and any
 * preset/init loading are counted as ignored, never scored. Rule definitions are injected, so a
 * provisional rule set can be replaced per flow without touching the executor or the event contract.
 */
import { assessmentByFlow, type AssessmentDefinition } from './contract'
import { collect, createRun, feed, type AssessmentRun, type CollectedAssessment, type Frame, type Origin } from './executor'
import { createAlarmTracker, feedAlarm, settleAlarm, type AlarmTracker, type AlarmSettlement } from './alarmPolicy'
import { frameFromRuntime } from './fromRuntime'
import type { Event, Runtime } from '../runtime'

export type ScoringSession = Readonly<{
  flowId: string
  definition: AssessmentDefinition
  run: AssessmentRun
  alarm: AlarmTracker
  ignoredEvents: number
  appliedEvents: number
}>

export type ScoringSettlement = Readonly<{
  flowId: string
  definitionId: string
  assessment: CollectedAssessment
  alarm: AlarmSettlement
  penalty: number
  finalScore: number
  maxScore: number
}>

export function createScoringSession(flowId: string, options: {
  definition?: AssessmentDefinition
  acceptOrigins?: readonly Origin[]
} = {}): ScoringSession {
  const definition = options.definition ?? assessmentByFlow(flowId)
  if (!definition) throw new Error(`No assessment definition for flow: ${flowId}`)
  return Object.freeze({
    flowId,
    definition,
    run: createRun(definition, { acceptOrigins: options.acceptOrigins }),
    alarm: createAlarmTracker(flowId),
    ignoredEvents: 0,
    appliedEvents: 0,
  })
}

/** Manual device events only; anything else is counted as ignored. */
export function applyEvent(session: ScoringSession, event: Event): ScoringSession {
  if (event.type !== 'device-changed' || event.origin !== 'manual') {
    return Object.freeze({ ...session, ignoredEvents: session.ignoredEvents + 1 })
  }
  const frame: Frame = Object.freeze({ origin: 'manual', changes: Object.freeze({ [event.businessId]: event.active ? 1 : 0 }) })
  return Object.freeze({
    ...session,
    run: feed(session.definition, session.run, frame),
    alarm: feedAlarm(session.alarm, frame),
    appliedEvents: session.appliedEvents + 1,
  })
}

/** Sensor/measurement values (e.g. Do202, Lit101) supplied by the host at a known time. */
export function applySensors(session: ScoringSession, values: Readonly<Record<string, number>>, origin: Origin = 'manual'): ScoringSession {
  const changes: Record<string, number> = {}
  for (const [name, value] of Object.entries(values)) if (typeof value === 'number' && Number.isFinite(value)) changes[name] = value
  const frame: Frame = Object.freeze({ origin, changes: Object.freeze(changes) })
  return Object.freeze({
    ...session,
    run: feed(session.definition, session.run, frame),
    alarm: feedAlarm(session.alarm, frame),
    appliedEvents: origin === 'manual' ? session.appliedEvents + 1 : session.appliedEvents,
    ignoredEvents: origin === 'manual' ? session.ignoredEvents : session.ignoredEvents + 1,
  })
}

/** Convenience adapter for tests/preview: one runtime state becomes one manual frame. */
export function applyRuntimeSnapshot(session: ScoringSession, runtime: Runtime, origin: Origin = 'manual'): ScoringSession {
  const frame = frameFromRuntime(runtime, origin)
  return Object.freeze({
    ...session,
    run: feed(session.definition, session.run, frame),
    alarm: feedAlarm(session.alarm, frame),
    appliedEvents: origin === 'manual' ? session.appliedEvents + 1 : session.appliedEvents,
    ignoredEvents: origin === 'manual' ? session.ignoredEvents : session.ignoredEvents + 1,
  })
}

export function settleSession(session: ScoringSession): ScoringSettlement {
  const assessment = collect(session.definition, session.run)
  const alarm = settleAlarm(session.alarm)
  return Object.freeze({
    flowId: session.flowId,
    definitionId: session.definition.id,
    assessment,
    alarm,
    penalty: alarm.penalty,
    finalScore: Math.max(0, assessment.score - alarm.penalty),
    maxScore: assessment.maxScore,
  })
}
