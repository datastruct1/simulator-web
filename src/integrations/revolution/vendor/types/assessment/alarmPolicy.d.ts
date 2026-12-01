import type { Frame, Origin } from './executor';
export type AlarmLevel = 'none' | 'high' | 'highHigh';
export declare const LIT101_RANGE_MM = 2900;
export declare const LIT101_HIGH_PERCENT = 95;
export declare const LIT101_HIGH_HIGH_PERCENT = 98;
export declare const LIT101_HIGH_ALARM_MM = 2755;
export declare const LIT101_HIGH_HIGH_ALARM_MM = 2842;
export declare const ALARM_PENALTY_PROVISIONAL = true;
/** User decision: these thresholds are alarms only. No automatic trip, no automatic failure. */
export declare const ALARM_TRIGGERS_AUTOMATIC_INTERLOCK = false;
export declare const ALARM_AFFECTS_COMPLETION = false;
export declare const ALARM_PENALTY: Readonly<Record<'high' | 'highHigh', number>>;
export type AlarmConfig = Readonly<{
    flowId: string;
    handlingValves: readonly string[];
    /** Where each valve came from: the flow stage group and/or a branch id. */
    valveSources: Readonly<Record<string, readonly string[]>>;
    /** Valves that also appear in another flow's handling list and therefore need care. */
    sharedWithOtherFlows: Readonly<Record<string, readonly string[]>>;
    configured: boolean;
    notes: readonly string[];
}>;
export type AlarmTracker = Readonly<{
    config: AlarmConfig;
    level: AlarmLevel;
    raisedAtLevel: AlarmLevel;
    closedAfterAlarm: readonly string[];
    ignoredFrames: number;
}>;
export type AlarmSettlement = Readonly<{
    flowId: string;
    level: AlarmLevel;
    configured: boolean;
    handlingValves: readonly string[];
    handledValves: readonly string[];
    unhandledValves: readonly string[];
    handled: boolean;
    penalty: number;
    penaltyProvisional: true;
}>;
/** Inclusive thresholds with a small tolerance so 2755.0 and 2842.0 trigger exactly. */
export declare function lit101AlarmLevel(value: number): AlarmLevel;
/**
 * Handling valves = valves of this flow whose business id is not D/V-prefixed.
 * Only M/H/C families are valves; D/V are excluded by user decision, and pumps/hoses/sensors/tanks
 * are not valves at all.
 */
export declare function alarmHandlingConfig(flowId: string): AlarmConfig;
export declare function createAlarmTracker(flowId: string): AlarmTracker;
export declare function feedAlarm(tracker: AlarmTracker, frame: Frame): AlarmTracker;
export declare function settleAlarm(tracker: AlarmTracker): AlarmSettlement;
export type { Frame, Origin };
