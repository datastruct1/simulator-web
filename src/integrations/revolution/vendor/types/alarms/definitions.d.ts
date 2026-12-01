/**
 * 报警定义（版本化，逐条证据）。
 *
 * 语义以 WPF 为准：每个传感器四个阈值（低报触发 <= / 低报警 <= / 高报警 >= / 高报触发 >=），
 * 级别与优先级同 SystemAlertService：高报触发/低报触发 = Critical，高报警 = High，低报警 = Medium。
 * 唯一覆盖：Lit101 不用 WPF 的 0–2000 与 1960，而是按容量百分比的 95% / 98%，默认容量 2900 mm，可配置。
 * 报警本身不联锁：WPF 的自动动作单独列在 WPF_AUTO_ACTIONS，默认不启用。
 */
export declare const ALARM_RULESET_VERSION = "2026-02-2";
export declare const DEFAULT_LIT101_CAPACITY_MM = 2900;
export type AlarmLevel = 'Info' | 'Caution' | 'Medium' | 'High' | 'Critical';
export type AlarmEvidence = 'user-confirmed' | 'wpf' | 'provisional';
export type AlarmMapping = 'mapped' | 'gap';
export interface AlarmRule {
    id: string;
    kind: 'sensor-threshold' | 'device-fault' | 'fact';
    level: AlarmLevel;
    groupKey: string;
    message: string;
    source: string;
    evidence: AlarmEvidence;
    /** WPF 只做显示；自动动作不在报警内。 */
    latching: boolean;
    autoAction: false;
    /** 是否已有对应新核心设备/传感器；gap 表示仅存档、尚无输入源。 */
    mapping: AlarmMapping;
    sensorId?: string;
    comparison?: 'gte' | 'lte';
    threshold?: number;
    clearBelow?: number;
    clearAbove?: number;
    unit?: string;
    businessId?: string;
    expect?: 'error' | 'disabled';
    fact?: string;
}
/** WPF 传感器阈值（ISensorManager.cs，逐字转录，不改量程/阈值）。 */
export interface WpfSensorDefinition {
    id: string;
    unit: string;
    range: readonly [number, number];
    lowTrigger?: number;
    lowAlert?: number;
    highAlert?: number;
    highTrigger?: number;
    source: string;
    mapping: AlarmMapping;
}
export declare const WPF_SENSORS: readonly WpfSensorDefinition[];
/** 生成规则：除 Lit101 外逐字采用 WPF 阈值；Lit101 用容量百分比。 */
export declare function buildAlarmRules(options?: {
    lit101CapacityMm?: number;
}): readonly AlarmRule[];
export declare const ALARM_RULES: readonly AlarmRule[];
export declare function alarmRuleset(version?: string, options?: {
    lit101CapacityMm?: number;
}): readonly AlarmRule[];
/** WPF 自动联锁/联锁动作：与报警分开，默认不启用，需单独配置。 */
export interface WpfAutoAction {
    id: string;
    trigger: string;
    action: string;
    source: string;
    enabled: false;
}
export declare const WPF_AUTO_ACTIONS: readonly WpfAutoAction[];
