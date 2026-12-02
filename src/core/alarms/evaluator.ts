import type { AlarmLevel, AlarmMapping, AlarmRule } from './definitions'

export interface AlarmInput {
  at: number
  sensors?: Readonly<Record<string, number | undefined>>
  devices?: Readonly<Record<string, { error?: boolean; enabled?: boolean } | undefined>>
  facts?: Readonly<Record<string, boolean>>
}

export interface ActiveAlarm {
  ruleId: string
  level: AlarmLevel
  message: string
  value?: number
  since: number
  acknowledged: boolean
  source: string
  evidence: 'user-confirmed' | 'wpf' | 'provisional'
  mapping: AlarmMapping
  threshold?: number
}

export interface AlarmState {
  rulesetVersion: string
  active: Readonly<Record<string, ActiveAlarm>>
}

export type AlarmEventType = 'triggered' | 'escalated' | 'cleared' | 'acknowledged'

export interface AlarmEvent {
  seq: number
  at: number
  type: AlarmEventType
  ruleId: string
  groupKey: string
  level?: AlarmLevel
  value?: number
  message?: string
  source?: string
  evidence?: 'user-confirmed' | 'wpf' | 'provisional'
  mapping?: AlarmMapping
  threshold?: number
}


export interface AlarmSnapshotEntry {
  code: string
  level: AlarmLevel
  message: string
  since: number
  value?: number
  acknowledged: boolean
  source: string
  evidence: 'user-confirmed' | 'wpf' | 'provisional'
  mapping: AlarmMapping
  threshold?: number
}

const severityRank: Readonly<Record<AlarmLevel, number>> = { Info: 0, Caution: 1, Medium: 2, High: 3, Critical: 4 }

function format(rule: AlarmRule, value?: number): string {
  return rule.message.replace('{value}', value === undefined ? '—' : String(Number(value.toFixed(2))))
}

/** 返回 true 表示“当前应报警”；wasActive 为真时按回差边界判断，避免临界抖动。 */
function isActive(rule: AlarmRule, value: number, wasActive: boolean): boolean {
  if (rule.comparison === 'gte') return wasActive ? value >= (rule.clearBelow ?? rule.threshold ?? 0) : value >= (rule.threshold ?? 0)
  return wasActive ? value <= (rule.clearAbove ?? rule.threshold ?? 0) : value <= (rule.threshold ?? 0)
}

function groupOf(rule: AlarmRule): string {
  if (rule.kind === 'sensor-threshold') return `sensor:${rule.sensorId}`
  if (rule.kind === 'device-fault') return `device:${rule.businessId}`
  return `fact:${rule.fact ?? rule.id}`
}

/**
 * 纯求值：不修改传入状态，事件按 seq 递增追加。
 * 同一分组只保留最高级别的一条报警（WPF：同一传感器只显示一条）。
 */
export function evaluateAlarms(state: AlarmState, rules: readonly AlarmRule[], input: AlarmInput): { state: AlarmState; events: AlarmEvent[] } {
  const groups = new Map<string, AlarmRule[]>()
  for (const rule of rules) {
    const key = groupOf(rule)
    groups.set(key, [...(groups.get(key) ?? []), rule])
  }

  const active: Record<string, ActiveAlarm> = { ...state.active }
  const events: AlarmEvent[] = []

  for (const [groupKey, groupRules] of groups) {
    const previous = active[groupKey]
    const satisfied: { rule: AlarmRule; value?: number }[] = []
    let unknown = false

    for (const rule of groupRules) {
      if (rule.kind === 'sensor-threshold') {
        const value = input.sensors?.[rule.sensorId ?? '']
        if (value === undefined) { unknown = true; continue }
        if (isActive(rule, value, previous?.ruleId === rule.id)) satisfied.push({ rule, value })
        continue
      }
      if (rule.kind === 'device-fault') {
        const device = input.devices?.[rule.businessId ?? '']
        if (!device) { unknown = true; continue }
        if (rule.expect === 'disabled' ? device.enabled === false : device.error === true) satisfied.push({ rule })
        continue
      }
      if (input.facts?.[rule.fact ?? ''] === true) satisfied.push({ rule })
    }

    if (unknown && satisfied.length === 0) continue

    const chosen = [...satisfied].sort((left, right) => severityRank[right.rule.level] - severityRank[left.rule.level])[0]
    if (!chosen) {
      if (previous) {
        events.push({ seq: events.length + 1, at: input.at, type: 'cleared', ruleId: previous.ruleId, groupKey, level: previous.level })
        delete active[groupKey]
      }
      continue
    }

    const message = format(chosen.rule, chosen.value)
    if (previous && previous.ruleId === chosen.rule.id) {
      if (previous.message !== message) active[groupKey] = { ...previous, message, value: chosen.value }
      continue
    }
    events.push({
      seq: events.length + 1,
      at: input.at,
      type: previous ? (severityRank[chosen.rule.level] > severityRank[previous.level] ? 'escalated' : 'triggered') : 'triggered',
      ruleId: chosen.rule.id,
      groupKey,
      level: chosen.rule.level,
      value: chosen.value,
      message,
      source: chosen.rule.source,
      evidence: chosen.rule.evidence,
      mapping: chosen.rule.mapping,
      threshold: chosen.rule.threshold,
    })
    active[groupKey] = {
      ruleId: chosen.rule.id,
      level: chosen.rule.level,
      message,
      value: chosen.value,
      since: input.at,
      acknowledged: false,
      source: chosen.rule.source,
      evidence: chosen.rule.evidence,
      mapping: chosen.rule.mapping,
      threshold: chosen.rule.threshold,
    }
  }

  return { state: Object.freeze({ rulesetVersion: state.rulesetVersion, active: Object.freeze(active) }), events }
}

export function applyAlarmEvent(state: AlarmState, event: AlarmEvent): AlarmState {
  const active: Record<string, ActiveAlarm> = { ...state.active }
  if (event.type === 'cleared') delete active[event.groupKey]
  else if (event.type === 'triggered' || event.type === 'escalated') {
    active[event.groupKey] = {
      ruleId: event.ruleId,
      level: event.level ?? 'High',
      message: event.message ?? '',
      value: event.value,
      since: event.at,
      acknowledged: false,
      source: event.source ?? '',
      evidence: event.evidence ?? 'wpf',
      mapping: event.mapping ?? 'gap',
      threshold: event.threshold,
    }
  } else {
    const current = active[event.groupKey]
    if (current) active[event.groupKey] = { ...current, acknowledged: true }
  }
  return Object.freeze({ rulesetVersion: state.rulesetVersion, active: Object.freeze(active) })
}

export function acknowledgeAlarmEvents(state: AlarmState, ruleId: string, at: number): { state: AlarmState; events: AlarmEvent[] } {
  const entry = Object.entries(state.active).find(([, alarm]) => alarm.ruleId === ruleId && !alarm.acknowledged)
  if (!entry) return { state, events: [] }
  const [groupKey, alarm] = entry
  const event: AlarmEvent = { seq: 1, at, type: 'acknowledged', ruleId: alarm.ruleId, groupKey, level: alarm.level }
  return { state: applyAlarmEvent(state, event), events: [event] }
}

export function alarmSnapshot(state: AlarmState): readonly AlarmSnapshotEntry[] {
  return Object.freeze(Object.values(state.active).map(alarm => ({
    code: alarm.ruleId,
    level: alarm.level,
    message: alarm.message,
    since: alarm.since,
    value: alarm.value,
    acknowledged: alarm.acknowledged,
    source: alarm.source,
    evidence: alarm.evidence,
    mapping: alarm.mapping,
    threshold: alarm.threshold,
  })))
}
