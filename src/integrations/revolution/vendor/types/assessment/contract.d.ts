/**
 * Versioned assessment contract.
 *
 * Layer 1 (raw evidence): wpfPlaybooks.generated.ts keeps every WPF rule verbatim, including the
 * historical thresholds that the product no longer uses.
 * Layer 2 (effective rules): this file derives the rules that scoring actually uses, marking each rule
 * with its evidence level. WPF evidence is never rewritten in place: superseded rules keep a
 * `historical` note and the raw value stays in the generated data.
 * The executor (executor.ts) is independent from both layers.
 */
import { type WpfRuleType } from './wpfPlaybooks.generated';
export type AssessmentRuleType = WpfRuleType | 'LessThanOrEqual';
export type RuleEvidence = 'wpf-playbook' | 'user-confirmed' | 'provisional';
export type AssessmentRule = Readonly<{
    id: string;
    type: AssessmentRuleType;
    names: readonly string[];
    target: number | null;
    /** Weight actually used, after any documented normalisation. */
    weight: number;
    /** Weight declared by the source (WPF or provisional generator), kept for audit. */
    declaredWeight: number | null;
    message: string | null;
    evidence: RuleEvidence;
    /** WPF rule identity this effective rule was derived from, when applicable. */
    derivedFrom?: string;
}>;
export type AssessmentStage = Readonly<{
    name: string;
    conditions: readonly AssessmentRule[];
    triggers: readonly AssessmentRule[];
}>;
export type AssessmentDefinition = Readonly<{
    id: string;
    flowId: string | null;
    wpfName: string;
    file: string;
    sourceVersion: string;
    sha256: string;
    maxScore: number;
    defaultRuleWeight: number;
    stages: readonly AssessmentStage[];
    weightSum: number;
    unresolved: readonly string[];
    /** Values/targets that are recorded as history only and must not be scored. */
    historical: readonly string[];
    provisional: boolean;
    weightNormalized: boolean;
}>;
/** Devices the new core models, plus WPF-only measurement/probe tags that have no core state yet. */
export declare const assessmentDeviceCategories: Readonly<Record<string, 'device' | 'sensor' | 'wpf-only'>>;
/** Conflicts that remain open after the four product decisions of 2026-11-24. */
export declare const wpfUnresolved: Readonly<Record<string, readonly string[]>>;
/** Product decisions that replace WPF content; kept as a separate, auditable table. */
export declare const productDecisions: readonly Readonly<{
    id: string;
    decision: string;
    appliesTo: readonly string[];
}>[];
export declare const FLOW_WITHOUT_WPF_PLAYBOOK: readonly string[];
export declare function buildAssessmentDefinitions(): readonly AssessmentDefinition[];
export declare const assessmentDefinitions: readonly Readonly<{
    id: string;
    flowId: string | null;
    wpfName: string;
    file: string;
    sourceVersion: string;
    sha256: string;
    maxScore: number;
    defaultRuleWeight: number;
    stages: readonly AssessmentStage[];
    weightSum: number;
    unresolved: readonly string[];
    /** Values/targets that are recorded as history only and must not be scored. */
    historical: readonly string[];
    provisional: boolean;
    weightNormalized: boolean;
}>[];
export declare const assessmentByFlow: (flowId: string) => Readonly<{
    id: string;
    flowId: string | null;
    wpfName: string;
    file: string;
    sourceVersion: string;
    sha256: string;
    maxScore: number;
    defaultRuleWeight: number;
    stages: readonly AssessmentStage[];
    weightSum: number;
    unresolved: readonly string[];
    /** Values/targets that are recorded as history only and must not be scored. */
    historical: readonly string[];
    provisional: boolean;
    weightNormalized: boolean;
}> | null;
export type AssessmentIssue = Readonly<{
    code: string;
    definitionId: string;
    path: string;
    detail: string;
}>;
/** Structural validation. It never rewrites rule values; it only reports what a caller must review. */
export declare function validateAssessmentDefinition(def: AssessmentDefinition): AssessmentIssue[];
