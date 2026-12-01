/** Generated from WPF Playbooks (D:/OXY/Simulator/src/Simulator.Desktop/Assets/Playbooks). Do not edit by hand. */
export type WpfRuleType = 'GreaterThan' | 'LessThan' | 'EqualsTo' | 'ValveOpen' | 'ValveClose' | 'DeviceOpen' | 'DeviceClose';
export type WpfRule = Readonly<{
    type: WpfRuleType;
    names: readonly string[];
    target: number | null;
    weight: number | null;
    message: string | null;
}>;
export type WpfStep = Readonly<{
    name: string;
    conditions: readonly WpfRule[];
    triggers: readonly WpfRule[];
}>;
export type WpfPlaybook = Readonly<{
    key: string;
    file: string;
    wpfName: string;
    flowId: string | null;
    score: number;
    sha256: string;
    weightSum: number;
    missingWeightCount: number;
    steps: readonly WpfStep[];
}>;
export declare const WPF_PLAYBOOK_SOURCE: Readonly<{
    readonly root: "D:/OXY/Simulator/src/Simulator.Desktop/Assets/Playbooks";
    readonly version: "wpf-playbooks@2026-11-24";
}>;
export declare const wpfPlaybooks: readonly WpfPlaybook[];
export declare const wpfProblems: Readonly<Record<string, readonly string[]>>;
