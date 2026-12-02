/**
 * 报警定义（版本化，逐条证据）。
 *
 * 语义以 WPF 为准：每个传感器四个阈值（低报触发 <= / 低报警 <= / 高报警 >= / 高报触发 >=），
 * 级别与优先级同 SystemAlertService：高报触发/低报触发 = Critical，高报警 = High，低报警 = Medium。
 * 唯一覆盖：Lit101 不用 WPF 的 0–2000 与 1960，而是按容量百分比的 95% / 98%，默认容量 2900 mm，可配置。
 * 报警本身不联锁：WPF 的自动动作单独列在 WPF_AUTO_ACTIONS，默认不启用。
 */

export const ALARM_RULESET_VERSION = '2026-02-2'
export const DEFAULT_LIT101_CAPACITY_MM = 2900

export type AlarmLevel = 'Info' | 'Caution' | 'Medium' | 'High' | 'Critical'
export type AlarmEvidence = 'user-confirmed' | 'wpf' | 'provisional'
export type AlarmMapping = 'mapped' | 'gap'

export interface AlarmRule {
  id: string
  kind: 'sensor-threshold' | 'device-fault' | 'fact'
  level: AlarmLevel
  groupKey: string
  message: string
  source: string
  evidence: AlarmEvidence
  /** WPF 只做显示；自动动作不在报警内。 */
  latching: boolean
  autoAction: false
  /** 是否已有对应新核心设备/传感器；gap 表示仅存档、尚无输入源。 */
  mapping: AlarmMapping
  sensorId?: string
  comparison?: 'gte' | 'lte'
  threshold?: number
  clearBelow?: number
  clearAbove?: number
  unit?: string
  businessId?: string
  expect?: 'error' | 'disabled'
  fact?: string
}

/** WPF 传感器阈值（ISensorManager.cs，逐字转录，不改量程/阈值）。 */
export interface WpfSensorDefinition {
  id: string
  unit: string
  range: readonly [number, number]
  lowTrigger?: number
  lowAlert?: number
  highAlert?: number
  highTrigger?: number
  source: string
  mapping: AlarmMapping
}

export const WPF_SENSORS: readonly WpfSensorDefinition[] = Object.freeze([
  { id: 'Pit7A', unit: 'Pa', range: [-100, 50] as const, highAlert: -50, source: 'ISensorManager.cs:204-217', mapping: 'gap' },
  { id: 'Pit66', unit: 'MPa', range: [0, 25] as const, lowAlert: 1.5, highAlert: 15, source: 'ISensorManager.cs:219-232', mapping: 'gap' },
  { id: 'Pit67', unit: 'MPa', range: [0, 2.5] as const, lowAlert: 0.7, highAlert: 1.2, source: 'ISensorManager.cs:234-247', mapping: 'gap' },
  { id: 'Do71', unit: 'PercentageVv', range: [0, 30] as const, highAlert: 5, highTrigger: 5, source: 'ISensorManager.cs:249-262', mapping: 'gap' },
  { id: 'Do701', unit: 'PercentageVv', range: [0, 30] as const, source: 'ISensorManager.cs:264-277', mapping: 'gap' },
  { id: 'Do702', unit: 'PercentageVv', range: [0, 30] as const, source: 'ISensorManager.cs:279-292', mapping: 'gap' },
  { id: 'Pit101', unit: 'KPa', range: [-25, 25] as const, lowAlert: 3, highAlert: 18, source: 'ISensorManager.cs:295-308', mapping: 'gap' },
  { id: 'Tit101', unit: 'Temperature', range: [-20, 80] as const, lowAlert: 5, highAlert: 45, source: 'ISensorManager.cs:310-323', mapping: 'gap' },
  { id: 'Lit101', unit: 'Level', range: [0, 2000] as const, lowTrigger: 100, highAlert: 1960, highTrigger: 1960, source: 'ISensorManager.cs:325-338', mapping: 'mapped' },
  { id: 'Lit102', unit: 'Level', range: [0, 2000] as const, lowAlert: 400, highAlert: 1900, source: 'ISensorManager.cs:340-353', mapping: 'gap' },
  { id: 'Do101', unit: 'PercentageVv', range: [0, 30] as const, highAlert: 8, source: 'ISensorManager.cs:355-368', mapping: 'mapped' },
  { id: 'Tit21', unit: 'Temperature', range: [-20, 80] as const, source: 'ISensorManager.cs:370-383', mapping: 'gap' },
  { id: 'Fq101', unit: 'FlowSpeed', range: [0, 3000] as const, lowTrigger: 300, lowAlert: 300, source: 'ISensorManager.cs:385-398', mapping: 'gap' },
  { id: 'Pit1A', unit: 'Pa', range: [-100, 50] as const, highAlert: -50, source: 'ISensorManager.cs:401-413', mapping: 'gap' },
  { id: 'Di11', unit: 'PercentageLel', range: [0, 100] as const, highAlert: 20, highTrigger: 40, source: 'ISensorManager.cs:415-428', mapping: 'gap' },
  { id: 'Pit2A', unit: 'Pa', range: [-100, 50] as const, highAlert: -50, source: 'ISensorManager.cs:431-443', mapping: 'gap' },
  { id: 'Pit41', unit: 'KPa', range: [-1, 1] as const, lowTrigger: -50, lowAlert: -50, highAlert: 0, highTrigger: 0, source: 'ISensorManager.cs:445-458', mapping: 'gap' },
  { id: 'Di41', unit: 'PercentageLel', range: [0, 100] as const, highAlert: 20, highTrigger: 40, source: 'ISensorManager.cs:460-473', mapping: 'gap' },
  { id: 'Pit31', unit: 'Bar', range: [0, 10] as const, lowTrigger: -50, lowAlert: -50, highAlert: 0, highTrigger: 0, source: 'ISensorManager.cs:476-489', mapping: 'gap' },
  { id: 'Pit32', unit: 'Bar', range: [0, 10] as const, lowTrigger: -50, lowAlert: -50, highAlert: 0, highTrigger: 0, source: 'ISensorManager.cs:491-504', mapping: 'gap' },
  { id: 'Di31', unit: 'PercentageLel', range: [0, 100] as const, highAlert: 20, highTrigger: 40, source: 'ISensorManager.cs:506-519', mapping: 'gap' },
  { id: 'Di32', unit: 'PercentageLel', range: [0, 100] as const, highAlert: 20, highTrigger: 40, source: 'ISensorManager.cs:521-534', mapping: 'gap' },
  { id: 'Ef101', unit: 'FlowSpeed', range: [0, 2] as const, source: 'ISensorManager.cs:536-549', mapping: 'gap' },
  { id: 'Ef102', unit: 'FlowSpeed', range: [0, 2] as const, source: 'ISensorManager.cs:551-564', mapping: 'gap' },
  { id: 'Er101', unit: 'Revolution', range: [0, 500] as const, source: 'ISensorManager.cs:566-579', mapping: 'gap' },
  { id: 'Er102', unit: 'Revolution', range: [0, 500] as const, source: 'ISensorManager.cs:581-594', mapping: 'gap' },
  { id: 'Et101', unit: 'Temperature', range: [0, 500] as const, source: 'ISensorManager.cs:596-609', mapping: 'gap' },
  { id: 'Et102', unit: 'Temperature', range: [0, 500] as const, source: 'ISensorManager.cs:611-624', mapping: 'gap' },
  { id: 'Ep101', unit: 'Power', range: [0, 1000] as const, source: 'ISensorManager.cs:626-639', mapping: 'gap' },
  { id: 'Ep102', unit: 'Power', range: [0, 1000] as const, source: 'ISensorManager.cs:641-654', mapping: 'gap' },
  { id: 'Pit61', unit: 'Bar', range: [0, 10] as const, lowTrigger: 3, lowAlert: 3, highAlert: 10, source: 'ISensorManager.cs:657-670', mapping: 'gap' },
  { id: 'Pit62', unit: 'Bar', range: [0, 10] as const, lowTrigger: 3, lowAlert: 3, highAlert: 10, source: 'ISensorManager.cs:672-685', mapping: 'gap' },
  { id: 'Pit72', unit: 'Bar', range: [0, 10] as const, lowTrigger: 3.5, lowAlert: 4, highAlert: 8, source: 'ISensorManager.cs:687-700', mapping: 'gap' },
  { id: 'Di61', unit: 'PercentageLel', range: [0, 100] as const, highAlert: 20, highTrigger: 40, source: 'ISensorManager.cs:702-715', mapping: 'gap' },
  { id: 'Pit42', unit: 'Bar', range: [0, 10] as const, lowAlert: 3, source: 'ISensorManager.cs:718-731', mapping: 'gap' },
  { id: 'Tit41', unit: 'Temperature', range: [-20, 80] as const, lowAlert: 5, source: 'ISensorManager.cs:733-746', mapping: 'gap' },
  { id: 'Tit42', unit: 'Temperature', range: [-20, 80] as const, lowAlert: 15, highAlert: 45, source: 'ISensorManager.cs:748-761', mapping: 'gap' },
  { id: 'Pit75', unit: 'Bar', range: [0, 10] as const, lowTrigger: 3.5, lowAlert: 4, highAlert: 8, source: 'ISensorManager.cs:763-776', mapping: 'gap' },
  { id: 'Pit501', unit: 'KPa', range: [-25, 25] as const, lowAlert: 3, highAlert: 18, source: 'ISensorManager.cs:779-792', mapping: 'gap' },
  { id: 'Pit51', unit: 'Bar', range: [0, 10] as const, source: 'ISensorManager.cs:794-807', mapping: 'gap' },
  { id: 'Lit51', unit: 'Level', range: [0, 2000] as const, highAlert: 1900, source: 'ISensorManager.cs:809-822', mapping: 'gap' },
  { id: 'Di401', unit: 'PercentageLel', range: [0, 100] as const, highAlert: 20, highTrigger: 40, source: 'ISensorManager.cs:825-838', mapping: 'gap' },
  { id: 'Pit21', unit: 'Bar', range: [0, 10] as const, lowAlert: 3, highAlert: 9.5, source: 'ISensorManager.cs:841-854', mapping: 'gap' },
  { id: 'Pit22', unit: 'Bar', range: [0, 10] as const, source: 'ISensorManager.cs:856-869', mapping: 'gap' },
  { id: 'Pit23', unit: 'Bar', range: [0, 10] as const, highAlert: 10, source: 'ISensorManager.cs:871-884', mapping: 'gap' },
  { id: 'Pit71', unit: 'Bar', range: [0, 10] as const, lowTrigger: 3.5, lowAlert: 4, highAlert: 8, source: 'ISensorManager.cs:886-899', mapping: 'gap' },
  { id: 'Pit73', unit: 'Bar', range: [0, 10] as const, lowTrigger: 3.5, lowAlert: 4, highAlert: 8, source: 'ISensorManager.cs:901-914', mapping: 'gap' },
  { id: 'Pit74', unit: 'Bar', range: [0, 10] as const, lowTrigger: 3.5, lowAlert: 4, highAlert: 8, source: 'ISensorManager.cs:916-929', mapping: 'gap' },
  { id: 'Tit22', unit: 'Temperature', range: [-20, 80] as const, lowAlert: 15, highAlert: 45, source: 'ISensorManager.cs:931-944', mapping: 'gap' },
  { id: 'Tit23', unit: 'Temperature', range: [-20, 80] as const, lowAlert: 15, highAlert: 45, source: 'ISensorManager.cs:946-959', mapping: 'gap' },
  { id: 'Pit24', unit: 'KPa', range: [-1, 1] as const, lowAlert: -50, highAlert: 0, source: 'ISensorManager.cs:962-975', mapping: 'gap' },
  { id: 'Di13', unit: 'PercentageLel', range: [0, 100] as const, highAlert: 20, highTrigger: 40, source: 'ISensorManager.cs:977-990', mapping: 'gap' },
  { id: 'Di14', unit: 'PercentageLel', range: [0, 100] as const, highAlert: 20, highTrigger: 40, source: 'ISensorManager.cs:992-1005', mapping: 'gap' },
  { id: 'Di21', unit: 'PercentageLel', range: [0, 100] as const, highAlert: 20, highTrigger: 40, source: 'ISensorManager.cs:1007-1020', mapping: 'gap' },
  { id: 'Do21', unit: 'PercentageVv', range: [0, 30] as const, lowAlert: 19.5, source: 'ISensorManager.cs:1022-1035', mapping: 'gap' },
  { id: 'Pit0', unit: 'KPa', range: [-70, 10] as const, source: 'ISensorManager.cs:1037-1050', mapping: 'gap' },
  { id: 'Pm61', unit: 'Bar', range: [0, 16] as const, source: 'ISensorManager.cs:1051-1064', mapping: 'gap' },
  { id: 'Pm62', unit: 'Bar', range: [0, 16] as const, source: 'ISensorManager.cs:1066-1079', mapping: 'gap' },
  { id: 'Pm63', unit: 'Bar', range: [0, 16] as const, source: 'ISensorManager.cs:1081-1094', mapping: 'gap' },
  { id: 'Pm64', unit: 'Bar', range: [0, 16] as const, source: 'ISensorManager.cs:1096-1109', mapping: 'gap' },
  { id: 'Do201', unit: 'PercentageVv', range: [0, 100] as const, source: 'ISensorManager.cs:1110-1123', mapping: 'mapped' },
  { id: 'Do202', unit: 'PercentageVv', range: [0, 100] as const, source: 'ISensorManager.cs:1124-1137', mapping: 'mapped' },
  { id: 'Do203', unit: 'PercentageVv', range: [0, 100] as const, source: 'ISensorManager.cs:1138-1151', mapping: 'mapped' },
])

const units: Readonly<Record<string, string>> = Object.freeze({
  Level: 'mm', Temperature: '℃', Bar: 'Bar', KPa: 'KPa', MPa: 'MPa', Pa: 'Pa',
  PercentageLel: '%LEL', PercentageVv: '%V/V', FlowSpeed: 'kg/h', Revolution: 'RPM', Power: 'KW',
})

const thresholdRules: readonly { key: 'lowTrigger' | 'lowAlert' | 'highAlert' | 'highTrigger'; comparison: 'gte' | 'lte'; level: AlarmLevel; label: string }[] = [
  { key: 'lowTrigger', comparison: 'lte', level: 'Critical', label: '低报触发' },
  { key: 'lowAlert', comparison: 'lte', level: 'Medium', label: '低报警' },
  { key: 'highAlert', comparison: 'gte', level: 'High', label: '高报警' },
  { key: 'highTrigger', comparison: 'gte', level: 'Critical', label: '高报触发' },
]

/** 生成规则：除 Lit101 外逐字采用 WPF 阈值；Lit101 用容量百分比。 */
export function buildAlarmRules(options: { lit101CapacityMm?: number } = {}): readonly AlarmRule[] {
  const capacity = options.lit101CapacityMm ?? DEFAULT_LIT101_CAPACITY_MM
  if (!Number.isFinite(capacity) || capacity <= 0) throw new RangeError(`Invalid Lit101 capacity: ${String(capacity)}`)
  const rules: AlarmRule[] = []

  for (const sensor of WPF_SENSORS) {
    if (sensor.id === 'Lit101') continue
    const unit = units[sensor.unit] ?? ''
    for (const definition of thresholdRules) {
      const threshold = sensor[definition.key]
      if (threshold === undefined) continue
      rules.push({
        id: `${sensor.id}.${definition.key}`,
        kind: 'sensor-threshold',
        level: definition.level,
        groupKey: `sensor:${sensor.id}`,
        sensorId: sensor.id,
        comparison: definition.comparison,
        threshold,
        clearBelow: definition.comparison === 'gte' ? threshold : undefined,
        clearAbove: definition.comparison === 'lte' ? threshold : undefined,
        unit,
        message: `${sensor.id} ${definition.label}：{value} ${unit}（阈值 ${threshold} ${unit}）`,
        source: `${sensor.source} · WPF ${definition.label}`,
        evidence: 'wpf',
        latching: false,
        autoAction: false,
        mapping: sensor.mapping,
      })
    }
  }

  for (const definition of [{ percent: 95, level: 'High' as AlarmLevel, label: '高报' }, { percent: 98, level: 'Critical' as AlarmLevel, label: '高高报' }]) {
    const threshold = (capacity * definition.percent) / 100
    rules.push({
      id: `Lit101.${definition.percent}`,
      kind: 'sensor-threshold',
      level: definition.level,
      groupKey: 'sensor:Lit101',
      sensorId: 'Lit101',
      comparison: 'gte',
      threshold,
      clearBelow: threshold,
      unit: 'mm',
      message: `Lit101 液位${definition.label}：{value} mm（${definition.percent}% × ${capacity} mm = ${threshold} mm）`,
      source: `用户确认：Lit101 容量 ${capacity} mm，${definition.percent}% 报警（WPF 原为 2000 mm / 1960 mm，不采用）`,
      evidence: 'user-confirmed',
      latching: false,
      autoAction: false,
      mapping: 'mapped',
    })
  }

  return Object.freeze(rules)
}

export const ALARM_RULES: readonly AlarmRule[] = buildAlarmRules()

export function alarmRuleset(version: string = ALARM_RULESET_VERSION, options: { lit101CapacityMm?: number } = {}): readonly AlarmRule[] {
  if (version !== ALARM_RULESET_VERSION) throw new Error(`Unknown alarm ruleset: ${version}`)
  return buildAlarmRules(options)
}

/** WPF 自动联锁/联锁动作：与报警分开，默认不启用，需单独配置。 */
export interface WpfAutoAction {
  id: string
  trigger: string
  action: string
  source: string
  enabled: false
}

export const WPF_AUTO_ACTIONS: readonly WpfAutoAction[] = Object.freeze([
  { id: 'auto.b11.open', trigger: 'Pit101 > 16 Bar 且 B11 关闭', action: '打开 B11', source: 'Rulesets/自动控制Ruleset.cs', enabled: false },
  { id: 'auto.b11.close', trigger: 'Pit101 < 14 Bar 且 B11 打开', action: '关闭 B11', source: 'Rulesets/自动控制Ruleset.cs', enabled: false },
  { id: 'auto.lit101.close-valves', trigger: 'Lit101 HighTrigger', action: '关闭 M1102、M1602', source: 'Rulesets/自动控制Ruleset.cs', enabled: false },
  { id: 'auto.t101.slowdown', trigger: 'T101 > 95%', action: '加注速率 0.1 并提示', source: 'Ticktocks/TriggerTicktock.cs', enabled: false },
  { id: 'auto.t101.stop', trigger: 'T101 > 98%', action: '关闭 M1102', source: 'Ticktocks/TriggerTicktock.cs', enabled: false },
  { id: 'auto.pump.standby', trigger: 'P101/P102 IsError', action: '备用泵切换', source: 'Services/IErrorAutoTriggerService.cs', enabled: false },
  { id: 'auto.pump.both-fault', trigger: 'P101 且 P102 IsError', action: '关闭 M1201', source: 'Services/IErrorAutoTriggerService.cs', enabled: false },
  { id: 'auto.fan.standby', trigger: '风机 IsError', action: '主备风机切换', source: 'Services/IErrorAutoTriggerService.cs', enabled: false },
])
