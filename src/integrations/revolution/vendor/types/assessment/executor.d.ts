/**
 * WPF-faithful assessment executor (pure state machine; rule data lives in contract.ts).
 *
 * Semantics taken from Simulator.Infrastructure/RuleEngine.cs:
 * - a stage advances only when *all* of its triggers hold; stage conditions never block advancement;
 * - entering a stage scores its passing conditions; failing conditions score 0 but stay in the record;
 * - triggers are scored in full when their stage is reached;
 * - values come from one flat state map (WPF: valve degree/100, pump/engine 0|1, sensor raw value);
 * - a missing or non-finite state makes the rule false (WPF swallows the lookup exception);
 * - EqualsTo / LessThan / GreaterThan are strict comparisons with a double-epsilon tolerance;
 * - ValveOpen / DeviceOpen is > 0.01, ValveClose / DeviceClose is < 0.01;
 * - stages never reached are recorded by collect() as not passed with zero score.
 */
import type { AssessmentDefinition, AssessmentRule, AssessmentRuleType } from './contract';
export type Origin = 'manual' | 'demo' | 'preset' | 'init';
export type Frame = Readonly<{
    origin: Origin;
    changes: Readonly<Record<string, number>>;
}>;
export type RuleDetail = Readonly<{
    stageIndex: number;
    stageName: string;
    role: 'condition' | 'trigger';
    ruleId: string;
    names: readonly string[];
    type: AssessmentRuleType;
    target: number | null;
    passed: boolean;
    scoreChange: number;
    maxScore: number;
    message: string;
    recordedAtCollection: boolean;
}>;
export type AssessmentRun = Readonly<{
    definitionId: string;
    stageIndex: number;
    score: number;
    maxScore: number;
    details: readonly RuleDetail[];
    states: Readonly<Record<string, number>>;
    ignoredFrames: number;
    finished: boolean;
    acceptedOrigins: readonly Origin[];
}>;
export type CollectedAssessment = Readonly<{
    definitionId: string;
    score: number;
    maxScore: number;
    details: readonly RuleDetail[];
    reachedStages: number;
    stageCount: number;
    finished: boolean;
}>;
/** Strict WPF comparison. Multi-name rules require every listed device to hold. */
export declare function evaluateRule(rule: AssessmentRule, states: Readonly<Record<string, number>>): boolean;
export declare function createRun(def: AssessmentDefinition, options?: {
    acceptOrigins?: readonly Origin[];
}): AssessmentRun;
export declare function feed(def: AssessmentDefinition, run: AssessmentRun, frame: Frame): AssessmentRun;
/** Final record: unreached stages are listed as not passed with zero score, matching WPF Collect(). */
export declare function collect(def: AssessmentDefinition, run: AssessmentRun): CollectedAssessment;
export declare function replayRun(def: AssessmentDefinition, frames: readonly Frame[], options?: {
    acceptOrigins?: readonly Origin[];
}): AssessmentRun;
