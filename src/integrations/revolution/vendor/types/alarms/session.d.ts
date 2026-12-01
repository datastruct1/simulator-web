import { type AlarmRule } from './definitions';
import { type AlarmEvent, type AlarmInput, type AlarmSnapshotEntry, type AlarmState } from './evaluator';
export interface AlarmSession {
    runtimeVersion: number;
    rulesetVersion: string;
    rules: readonly AlarmRule[];
    state: AlarmState;
    events: readonly AlarmEvent[];
}
export declare const ALARM_RUNTIME_VERSION = 1;
export declare function createAlarmSession(rules?: readonly AlarmRule[], rulesetVersion?: string): AlarmSession;
/** 输入一次读数/事件，返回新会话（事件化，可重放）。 */
export declare function feedAlarms(session: AlarmSession, input: AlarmInput): AlarmSession;
/** 确认只在报警活动期间生效；已确认/不存在的报警不会产生事件。 */
export declare function acknowledgeAlarm(session: AlarmSession, ruleId: string, at: number): AlarmSession;
export declare function alarmsOf(session: AlarmSession): readonly AlarmSnapshotEntry[];
/** 由事件日志重建会话；用于持久化/回放校验。 */
export declare function replayAlarmEvents(events: readonly AlarmEvent[], options?: {
    rules?: readonly AlarmRule[];
    rulesetVersion?: string;
}): AlarmSession;
/** 确定性重放：相同输入序列必然得到相同事件与快照。 */
export declare function replayAlarmInputs(inputs: readonly AlarmInput[], options?: {
    rules?: readonly AlarmRule[];
    rulesetVersion?: string;
    acknowledgements?: readonly {
        ruleId: string;
        at: number;
    }[];
}): AlarmSession;
