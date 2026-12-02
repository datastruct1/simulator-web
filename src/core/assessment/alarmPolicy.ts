/**
 * Lit101 alarm policy (user-confirmed range and handling rules).
 *
 * Range 0–2900 mm (user), not the legacy WPF 0–2000.
 * 95 % = 2755 mm is the high alarm, 98 % = 2842 mm is the high-high alarm.
 * Alarm handling means closing the flow's own handling valves *after* the alarm was raised.
 * Penalties are provisional, named constants that the user may change.
 *
 * Only manual frames are consumed; demo/preset/init frames cannot raise an alarm or clear it.
 */
import { processes } from '../processes'
import { branchEquipment } from '../auxiliaryBranches'
import type { Frame, Origin } from './executor'

export type AlarmLevel = 'none' | 'high' | 'highHigh'

export const LIT101_RANGE_MM = 2900
export const LIT101_HIGH_PERCENT = 95
export const LIT101_HIGH_HIGH_PERCENT = 98
export const LIT101_HIGH_ALARM_MM = 2755
export const LIT101_HIGH_HIGH_ALARM_MM = 2842
export const ALARM_PENALTY_PROVISIONAL = true
/** User decision: these thresholds are alarms only. No automatic trip, no automatic failure. */
export const ALARM_TRIGGERS_AUTOMATIC_INTERLOCK = false
export const ALARM_AFFECTS_COMPLETION = false
export const ALARM_PENALTY: Readonly<Record<'high' | 'highHigh', number>> = Object.freeze({ high: 10, highHigh: 20 })

export type AlarmConfig = Readonly<{
  flowId: string
  handlingValves: readonly string[]
  /** Where each valve came from: the flow stage group and/or a branch id. */
  valveSources: Readonly<Record<string, readonly string[]>>
  /** Valves that also appear in another flow's handling list and therefore need care. */
  sharedWithOtherFlows: Readonly<Record<string, readonly string[]>>
  configured: boolean
  notes: readonly string[]
}>
export type AlarmTracker = Readonly<{
  config: AlarmConfig
  level: AlarmLevel
  raisedAtLevel: AlarmLevel
  closedAfterAlarm: readonly string[]
  ignoredFrames: number
}>
export type AlarmSettlement = Readonly<{
  flowId: string
  level: AlarmLevel
  configured: boolean
  handlingValves: readonly string[]
  handledValves: readonly string[]
  unhandledValves: readonly string[]
  handled: boolean
  penalty: number
  penaltyProvisional: true
}>

/** Inclusive thresholds with a small tolerance so 2755.0 and 2842.0 trigger exactly. */
export function lit101AlarmLevel(value: number): AlarmLevel {
  if (!Number.isFinite(value) || value < 0) return 'none'
  if (value - LIT101_HIGH_HIGH_ALARM_MM >= -Number.EPSILON) return 'highHigh'
  if (value - LIT101_HIGH_ALARM_MM >= -Number.EPSILON) return 'high'
  return 'none'
}

const rank = (level: AlarmLevel) => level === 'highHigh' ? 2 : level === 'high' ? 1 : 0

/**
 * Handling valves = valves of this flow whose business id is not D/V-prefixed.
 * Only M/H/C families are valves; D/V are excluded by user decision, and pumps/hoses/sensors/tanks
 * are not valves at all.
 */
export function alarmHandlingConfig(flowId: string): AlarmConfig {
  const definition = processes.find(p => p.id === flowId)
  const sources: Record<string, Set<string>> = {}
  const add = (id: string, source: string) => {
    if (!/^[MHC]\d+/i.test(id)) return
    ;(sources[id] ??= new Set()).add(source)
  }
  for (const stage of definition?.stages ?? []) for (const id of stage.equipment) add(id, `stage:${stage.name}`)
  for (const id of branchEquipment(flowId)) add(id, 'branch')
  const handlingValves = Object.keys(sources).sort()
  const valveSources: Record<string, readonly string[]> = {}
  for (const [id, set] of Object.entries(sources)) valveSources[id] = Object.freeze([...set].sort())

  const others = processes.map(p => p.id).filter(id => id !== flowId)
  const sharedWithOtherFlows: Record<string, readonly string[]> = {}
  for (const valve of handlingValves) {
    const owners = others.filter(other => alarmHandlingValvesRaw(other).includes(valve))
    if (owners.length) sharedWithOtherFlows[valve] = Object.freeze(owners.sort())
  }
  const notes: string[] = []
  if (flowId === 'recovery-waste') {
    notes.push('D1501 按“D 开头不是气阀”排除；若 H1502 属于 P202 流程则保留，本清单仅标来自流程设备组，不将其归为排岸支路')
  }
  for (const [valve, owners] of Object.entries(sharedWithOtherFlows)) notes.push(`${valve} 也出现在：${owners.join('、')}（同名不代表同一条支路）`)
  return Object.freeze({ flowId, handlingValves: Object.freeze(handlingValves), valveSources: Object.freeze(valveSources), sharedWithOtherFlows: Object.freeze(sharedWithOtherFlows), configured: handlingValves.length > 0, notes: Object.freeze(notes) })
}

function alarmHandlingValvesRaw(flowId: string): readonly string[] {
  const definition = processes.find(p => p.id === flowId)
  const devices = new Set([...(definition?.stages.flatMap(s => s.equipment) ?? []), ...branchEquipment(flowId)])
  return [...devices].filter(id => /^[MHC]\d+/i.test(id)).sort()
}

export function createAlarmTracker(flowId: string): AlarmTracker {
  return Object.freeze({ config: alarmHandlingConfig(flowId), level: 'none', raisedAtLevel: 'none', closedAfterAlarm: Object.freeze([]), ignoredFrames: 0 })
}

export function feedAlarm(tracker: AlarmTracker, frame: Frame): AlarmTracker {
  if (frame.origin !== 'manual') return Object.freeze({ ...tracker, ignoredFrames: tracker.ignoredFrames + 1 })
  const reading = frame.changes['Lit101']
  const observed = lit101AlarmLevel(typeof reading === 'number' ? reading : Number.NaN)
  const level = rank(observed) > rank(tracker.level) ? observed : tracker.level
  const raisedAtLevel = rank(observed) > rank(tracker.raisedAtLevel) ? observed : tracker.raisedAtLevel
  const escalated = rank(observed) > rank(tracker.raisedAtLevel) && observed !== 'none'
  // A new, more severe alarm needs its own response: earlier closures are pre-alarm for it.
  const closed = new Set(escalated ? [] : tracker.closedAfterAlarm)
  // A valve only counts as handled when it transitions to closed while an alarm is active.
  if (level !== 'none') for (const valve of tracker.config.handlingValves) {
    const value = frame.changes[valve]
    if (typeof value === 'number' && value < 0.01) closed.add(valve)
  }
  return Object.freeze({ ...tracker, level, raisedAtLevel, closedAfterAlarm: Object.freeze([...closed].sort()) })
}

export function settleAlarm(tracker: AlarmTracker): AlarmSettlement {
  const valves = tracker.config.handlingValves
  if (tracker.raisedAtLevel === 'none') {
    return Object.freeze({ flowId: tracker.config.flowId, level: 'none', configured: tracker.config.configured, handlingValves: valves, handledValves: Object.freeze([]), unhandledValves: Object.freeze([...valves]), handled: true, penalty: 0, penaltyProvisional: true })
  }
  if (!tracker.config.configured) {
    return Object.freeze({ flowId: tracker.config.flowId, level: tracker.raisedAtLevel, configured: false, handlingValves: valves, handledValves: Object.freeze([]), unhandledValves: Object.freeze([]), handled: false, penalty: 0, penaltyProvisional: true })
  }
  const unhandled = valves.filter(v => !tracker.closedAfterAlarm.includes(v))
  const handled = unhandled.length === 0
  return Object.freeze({
    flowId: tracker.config.flowId,
    level: tracker.raisedAtLevel,
    configured: true,
    handlingValves: valves,
    handledValves: Object.freeze(valves.filter(v => tracker.closedAfterAlarm.includes(v))),
    unhandledValves: Object.freeze(unhandled),
    handled,
    penalty: handled ? 0 : ALARM_PENALTY[tracker.raisedAtLevel === 'highHigh' ? 'highHigh' : 'high'],
    penaltyProvisional: true,
  })
}

export type { Frame, Origin }
