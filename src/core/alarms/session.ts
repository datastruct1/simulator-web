import { ALARM_RULES, ALARM_RULESET_VERSION, type AlarmRule } from './definitions'
import {
  acknowledgeAlarmEvents,
  alarmSnapshot,
  applyAlarmEvent,
  evaluateAlarms,
  type AlarmEvent,
  type AlarmInput,
  type AlarmSnapshotEntry,
  type AlarmState,
} from './evaluator'

export interface AlarmSession {
  runtimeVersion: number
  rulesetVersion: string
  rules: readonly AlarmRule[]
  state: AlarmState
  events: readonly AlarmEvent[]
}

export const ALARM_RUNTIME_VERSION = 1

export function createAlarmSession(rules: readonly AlarmRule[] = ALARM_RULES, rulesetVersion: string = ALARM_RULESET_VERSION): AlarmSession {
  return Object.freeze({
    runtimeVersion: ALARM_RUNTIME_VERSION,
    rulesetVersion,
    rules,
    state: Object.freeze({ rulesetVersion, active: Object.freeze({}) }),
    events: Object.freeze([]),
  })
}

function append(session: AlarmSession, events: readonly AlarmEvent[], state: AlarmState): AlarmSession {
  if (events.length === 0 && state === session.state) return session
  const offset = session.events.length
  const renumbered = events.map((event, index) => ({ ...event, seq: offset + index + 1 }))
  return Object.freeze({ ...session, state, events: Object.freeze([...session.events, ...renumbered]) })
}

/** 输入一次读数/事件，返回新会话（事件化，可重放）。 */
export function feedAlarms(session: AlarmSession, input: AlarmInput): AlarmSession {
  const result = evaluateAlarms(session.state, session.rules, input)
  return append(session, result.events, result.state)
}

/** 确认只在报警活动期间生效；已确认/不存在的报警不会产生事件。 */
export function acknowledgeAlarm(session: AlarmSession, ruleId: string, at: number): AlarmSession {
  const result = acknowledgeAlarmEvents(session.state, ruleId, at)
  return append(session, result.events, result.state)
}

export function alarmsOf(session: AlarmSession): readonly AlarmSnapshotEntry[] {
  return alarmSnapshot(session.state)
}

/** 由事件日志重建会话；用于持久化/回放校验。 */
export function replayAlarmEvents(events: readonly AlarmEvent[], options: { rules?: readonly AlarmRule[]; rulesetVersion?: string } = {}): AlarmSession {
  const rulesetVersion = options.rulesetVersion ?? ALARM_RULESET_VERSION
  let session = createAlarmSession(options.rules ?? ALARM_RULES, rulesetVersion)
  const ordered = [...events].sort((left, right) => left.seq - right.seq)
  let state = session.state
  for (const event of ordered) state = applyAlarmEvent(state, event)
  return Object.freeze({ ...session, state, events: Object.freeze(ordered.map(event => ({ ...event }))) })
}

/** 确定性重放：相同输入序列必然得到相同事件与快照。 */
export function replayAlarmInputs(
  inputs: readonly AlarmInput[],
  options: { rules?: readonly AlarmRule[]; rulesetVersion?: string; acknowledgements?: readonly { ruleId: string; at: number }[] } = {},
): AlarmSession {
  let session = createAlarmSession(options.rules ?? ALARM_RULES, options.rulesetVersion ?? ALARM_RULESET_VERSION)
  const acknowledgements = [...(options.acknowledgements ?? [])].sort((left, right) => left.at - right.at)
  let cursor = 0
  for (const input of [...inputs].sort((left, right) => left.at - right.at)) {
    while (cursor < acknowledgements.length && acknowledgements[cursor]!.at <= input.at) {
      const ack = acknowledgements[cursor]!
      session = acknowledgeAlarm(session, ack.ruleId, ack.at)
      cursor += 1
    }
    session = feedAlarms(session, input)
  }
  while (cursor < acknowledgements.length) {
    const ack = acknowledgements[cursor]!
    session = acknowledgeAlarm(session, ack.ruleId, ack.at)
    cursor += 1
  }
  return session
}
