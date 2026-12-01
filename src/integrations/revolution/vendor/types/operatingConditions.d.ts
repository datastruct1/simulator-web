import { type BuiltinCondition } from './builtinConditions';
import { type Runtime } from './runtime';
/** Evidence-preserving import. Raw files remain the authoritative source. */
export type ConditionRole = 'initial' | 'pre-inerting' | 'post-inerting' | 'process';
export type OxygenUnit = 'fraction' | 'percent' | 'unknown';
export type ConditionDiagnostic = Readonly<{
    code: string;
    name?: string;
    detail: string;
}>;
export type OperatingCondition = Readonly<{
    schemaVersion: 1;
    name: string;
    role: ConditionRole;
    source: Readonly<{
        file: string;
        sha256: string;
    }>;
    devices: Readonly<Record<string, boolean>>;
    valveDegrees: Readonly<Record<string, number>>;
    sensors: Readonly<Record<string, Readonly<{
        rawValue: number;
        rawUnit: 'unknown';
        normalizedPercent: number | null;
        unit: OxygenUnit;
    }>>>;
    diagnostics: readonly ConditionDiagnostic[];
}>;
export declare function importOperatingCondition(input: unknown, options: {
    name: string;
    role: ConditionRole;
    file: string;
    sha256: string;
    equipmentIds: ReadonlySet<string>;
    oxygenUnits?: Readonly<Record<string, OxygenUnit>>;
}): OperatingCondition;
/** Input readings must be normalized percent V/V. Missing values are never success. */
export declare function inertingComplete(flowId: string, readings: Readonly<Record<string, number | null | undefined>>): Readonly<{
    probe: string;
    value: number | null;
    completed: boolean;
    referenceDo101: number | null;
}>;
export declare const inertingCompletion: typeof inertingComplete;
/** Backend-equivalent in-process directory; raw source is retained in each condition data. */
export declare function listOperatingConditions(): {
    id: string;
    name: string;
    role: string;
    approximate: boolean;
    sha256: string;
    sourceName: string;
    processId?: string;
    branch?: string;
    legacyMapping?: unknown;
}[];
export declare function methanolSupplyBranches(): readonly [{
    readonly id: "supply-branch-1";
    readonly source: "甲醇供应1.json";
    readonly pump: "P101";
}, {
    readonly id: "supply-branch-2";
    readonly source: "甲醇供应2.json";
    readonly pump: "P102";
}];
/** Explicit condition selection; snapshots do not define pipe topology. */
export declare const PROCESS_CONDITION_IDS: Readonly<Record<string, string>>;
export declare function conditionForProcess(processId: string): BuiltinCondition | null;
export declare const RECOVERY_TOPOLOGY_EVIDENCE = "WPF \u5E9F\u6DB2\u56DE\u6536.json contains device state only; it does not define pipe topology. Existing recovery topology is retained with separate evidence status.";
export declare function getOperatingCondition(id: string): BuiltinCondition | null;
/** Apply one explicit condition as a preset start. Unknown/missing devices are diagnostics, never inferred. */
export declare function applyCondition(state: Runtime, processId: string, condition: OperatingCondition): Readonly<{
    state: Runtime;
    diagnostics: readonly ConditionDiagnostic[];
}>;
