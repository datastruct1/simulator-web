import { ALARM_RULES, acknowledgeAlarm, alarmsOf, createAlarmSession, feedAlarms, type Runtime } from './core/index'
import type { Alarm } from '../../types/simulator'

export function createAlarmProjection() {
  let session = createAlarmSession()
  const rows = (): Alarm[] => alarmsOf(session).map(alarm => {
    const rule = ALARM_RULES.find(candidate => candidate.id === alarm.code)
    return { id: alarm.code, deviceId: rule?.sensorId ?? rule?.businessId ?? '', time: new Date(alarm.since).toLocaleString('zh-CN'), level: alarm.level === 'Critical' ? '严重' : ['High','Medium'].includes(alarm.level) ? '警告' : '提示', message: alarm.message, acknowledged: alarm.acknowledged }
  })
  return {
    update(runtime: Runtime, at = Date.now()) {
      const sensors: Record<string,number> = {}
      for (const value of Object.values(runtime.sensors)) if (Number.isFinite(value.valuePercentVv)) sensors[value.sensorId] = value.valuePercentVv
      session = feedAlarms(session, { at, sensors })
      return rows()
    },
    acknowledge(id: string, at = Date.now()) { session = acknowledgeAlarm(session, id, at); return rows() },
    reset() { session = createAlarmSession(); return rows() },
  }
}
