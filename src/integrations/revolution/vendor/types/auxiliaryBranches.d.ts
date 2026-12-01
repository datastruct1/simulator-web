import { type Node, type Edge } from './topology';
/**

 * One directed, candidate route. `valves` are ordered graph devices used for gating and display.

 * `inlets`/`outlets` mark parallel side-branch valves; `primary` is a precondition loop, not a downstream segment.

 * `mustClose` lists devices that must be closed for this route (absence of a requirement is not a claim about the device).

 * Pump placement follows user-confirmed logical sequences only; no physical port location is asserted.

 */
export type Branch = Readonly<{
    id: string;
    name: string;
    medium: string;
    sourceLabel: string;
    sinkLabel: string;
    valves: readonly string[];
    pump?: string;
    primary?: readonly string[];
    inlets?: readonly string[];
    outlets?: readonly string[];
    mustClose?: readonly string[];
    via?: readonly string[];
    mergeAt?: string;
    evidence: 'handbook' | 'wpf-gate' | 'old-web-candidate' | 'user-confirmed';
    physicalFlow: false;
}>;
export declare const branches: Readonly<Record<string, readonly Branch[]>>;
export declare function sceneEquipmentIds(processId: string): string[];
export declare function branchEquipment(processId: string): string[];
export type BranchState = Readonly<{
    id: string;
    name: string;
    source: string;
    destination: string;
    medium: string;
    evidence: Branch['evidence'];
    physicalFlow: false;
    pump?: string;
    mustClose?: readonly string[];
    mustCloseViolations: readonly string[];
    mergeAt?: string;
    segments: Readonly<Record<string, {
        media: readonly string[];
        filled: boolean;
        flowing: boolean;
        conflict: boolean;
    }>>;
    flowing: boolean;
    filled: boolean;
}>;
export declare function branchNodes(b: Branch, sourceAvailable: boolean): Node[];
export declare function branchEdges(b: Branch): Edge[];
/** 边的两端设备位号；source/boundary 侧为 undefined（虚拟端点，不属于设备对证据）。 */
export declare function branchSegmentPairs(b: Branch): readonly {
    edgeId: string;
    fromTag: string | undefined;
    toTag: string | undefined;
}[];
export declare function processBranches(processId: string, devices: Readonly<Record<string, boolean>>, sourceAvailable: boolean, options?: {
    running?: boolean;
    preserveFillOnStop?: boolean;
}): readonly BranchState[];
