/**
 * Scoring session: one flow, one assessment run, one alarm tracker.
 *
 * The session only consumes manual-origin input. Runtime events with origin `demo` and any
 * preset/init loading are counted as ignored, never scored. Rule definitions are injected, so a
 * provisional rule set can be replaced per flow without touching the executor or the event contract.
 */
import { type AssessmentDefinition } from './contract';
import { type AssessmentRun, type CollectedAssessment, type Origin } from './executor';
import { type AlarmTracker, type AlarmSettlement } from './alarmPolicy';
import type { Event, Runtime } from '../runtime';
export type ScoringSession = Readonly<{
    flowId: string;
    definition: AssessmentDefinition;
    run: AssessmentRun;
    alarm: AlarmTracker;
    ignoredEvents: number;
    appliedEvents: number;
}>;
export type ScoringSettlement = Readonly<{
    flowId: string;
    definitionId: string;
    assessment: CollectedAssessment;
    alarm: AlarmSettlement;
    penalty: number;
    finalScore: number;
    maxScore: number;
}>;
export declare function createScoringSession(flowId: string, options?: {
    definition?: AssessmentDefinition;
    acceptOrigins?: readonly Origin[];
}): ScoringSession;
/** Manual device events only; anything else is counted as ignored. */
export declare function applyEvent(session: ScoringSession, event: Event): ScoringSession;
/** Sensor/measurement values (e.g. Do202, Lit101) supplied by the host at a known time. */
export declare function applySensors(session: ScoringSession, values: Readonly<Record<string, number>>, origin?: Origin): ScoringSession;
/** Convenience adapter for tests/preview: one runtime state becomes one manual frame. */
export declare function applyRuntimeSnapshot(session: ScoringSession, runtime: Runtime, origin?: Origin): ScoringSession;
export declare function settleSession(session: ScoringSession): ScoringSettlement;
