import { type Node, type Edge } from './topology';
export type FlowId = 'bunkering' | 'bunkering-purge';
export declare const inletTags: {
    readonly bunkering: readonly ["V1002", "M1004", "M1003", "M1002", "Rg002", "M1602", "V1602", "M1102"];
    readonly 'bunkering-purge': readonly ["V1701", "C1701", "V1702", "H1710", "H1242", "H1243", "V1609", "D1604", "M1602", "V1602", "M1102"];
};
export declare const ventTags: readonly ["M1101", "V1601", "M1601", "Rg001", "M1001", "M1006", "V1001"];
export declare const inletEnd: (id: FlowId) => string;
export declare const ventEnd: (id: FlowId) => string;
export declare function inlet(id: FlowId, drive: boolean): Readonly<{
    schemaVersion: 1;
    nodes: readonly Node[];
    edges: readonly Edge[];
}>;
export declare function vent(id: FlowId, drive: boolean): Readonly<{
    schemaVersion: 1;
    nodes: readonly Node[];
    edges: readonly Edge[];
}>;
export declare function resolveBunkering(id: FlowId, devices: Readonly<Record<string, boolean>>, inventory: Readonly<Record<string, boolean>>, sourceOn: boolean, running: boolean): Readonly<{
    [x: string]: Readonly<{
        media: readonly string[];
        filled: boolean;
        flowing: boolean;
        conflict: boolean;
    }>;
}>;
