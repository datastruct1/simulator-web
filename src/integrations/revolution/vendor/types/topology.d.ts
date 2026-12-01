/** Explicit directed port graph. This qualitative model is not a hydraulic solver. */
export type Node = Readonly<{
    id: string;
    kind: 'source' | 'sink' | 'junction' | 'valve' | 'hose' | 'pump';
    ports: readonly string[];
    routes?: readonly Readonly<{
        from: string;
        to: string;
    }>[];
    businessId?: string;
    medium?: string;
    driven?: boolean;
}>;
export type Edge = Readonly<{
    id: string;
    from: Readonly<{
        node: string;
        port: string;
    }>;
    to: Readonly<{
        node: string;
        port: string;
    }>;
    medium: string;
}>;
export type Topology = Readonly<{
    schemaVersion: 1;
    nodes: readonly Node[];
    edges: readonly Edge[];
}>;
export declare function validateTopology(input: unknown): string[];
export type EdgeResult = Readonly<{
    media: readonly string[];
    filled: boolean;
    flowing: boolean;
    conflict: boolean;
}>;
/** Fill is source reachability. Transport requires a directed sink path, at least one working pump route, and no medium conflict. */
export declare function resolveTopology(input: unknown, devices: Readonly<Record<string, boolean>>): Readonly<Record<string, EdgeResult>>;
