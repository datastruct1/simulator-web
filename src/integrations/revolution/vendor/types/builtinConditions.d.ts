export interface BuiltinCondition {
    id: string;
    name: string;
    role: string;
    approximate: boolean;
    sha256: string;
    sourceName: string;
    processId?: string;
    branch?: string;
    legacyMapping?: unknown;
    data: unknown;
}
export declare const BUILTIN_CONDITIONS: readonly BuiltinCondition[];
