import type { AlarmLevel, AlarmMapping, AlarmRule } from './definitions';
export interface AlarmInput {
    at: number;
    sensors?: Readonly<Record<string, number | undefined>>;
    devices?: Readonly<Record<string, {
        error?: boolean;
        enabled?: boolean;
    } | undefined>>;
    facts?: Readonly<Record<string, boolean>>;
}
export interface ActiveAlarm {
    ruleId: string;
    level: AlarmLevel;
    message: string;
    value?: number;
    since: number;
    acknowledged: boolean;
    source: string;
    evidence: 'user-confirmed' | 'wpf' | 'provisional';
    mapping: AlarmMapping;
    threshold?: number;
}
export interface AlarmState {
    rulesetVersion: string;
    active: Readonly<Record<string, ActiveAlarm>>;
}
export type AlarmEventType = 'triggered' | 'escalated' | 'cleared' | 'acknowledged';
export interface AlarmEvent {
    seq: number;
    at: number;
    type: AlarmEventType;
    ruleId: string;
    groupKey: string;
    level?: AlarmLevel;
    value?: number;
    message?: string;
    source?: string;
    evidence?: 'user-confirmed' | 'wpf' | 'provisional';
    mapping?: AlarmMapping;
    threshold?: number;
}
export interface AlarmSnapshotEntry {
    code: string;
    level: AlarmLevel;
    message: string;
    since: number;
    value?: number;
    acknowledged: boolean;
    source: string;
    evidence: 'user-confirmed' | 'wpf' | 'provisional';
    mapping: AlarmMapping;
    threshold?: number;
}
/**
 * 纯求值：不修改传入状态，事件按 seq 递增追加。
 * 同一分组只保留最高级别的一条报警（WPF：同一传感器只显示一条）。
 */
export declare function evaluateAlarms(state: AlarmState, rules: readonly AlarmRule[], input: AlarmInput): {
    state: AlarmState;
    events: AlarmEvent[];
};
export declare function applyAlarmEvent(state: AlarmState, event: AlarmEvent): AlarmState;
export declare function acknowledgeAlarmEvents(state: AlarmState, ruleId: string, at: number): {
    state: AlarmState;
    events: AlarmEvent[];
};
export declare function alarmSnapshot(state: AlarmState): readonly AlarmSnapshotEntry[];
