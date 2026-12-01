/**
 * Neutral port-binding contract consumed by the core.
 *
 * The host (e.g. FlowForge) sends business ids, explicit device-internal port routes and edge
 * endpoints as plain JSON. The core builds its own topology from that JSON; it never imports the
 * host framework, and connectivity is never inferred from geometry.
 */
import { type Topology } from './topology';
export type PortName = 'left' | 'right' | 'top' | 'bottom';
export type PortRoute = Readonly<{
    from: PortName;
    to: PortName;
}>;
export type PortBinding = Readonly<{
    schemaVersion: 1;
    flowId: string;
    source: Readonly<{
        node: string;
        medium: string;
        active: boolean;
    }>;
    sinks: readonly string[];
    devices: readonly Readonly<{
        businessId: string;
        routes: readonly PortRoute[];
        active: boolean;
    }>[];
    edges: readonly Readonly<{
        id: string;
        from: Readonly<{
            node: string;
            port: PortName;
        }>;
        to: Readonly<{
            node: string;
            port: PortName;
        }>;
    }>[];
}>;
export type PortBindingIssue = Readonly<{
    code: string;
    detail: string;
}>;
export type PortBindingResult = Readonly<{
    issues: readonly PortBindingIssue[];
    edges: Readonly<Record<string, {
        filled: boolean;
        flowing: boolean;
    }>>;
}>;
export declare function buildPortTopology(binding: PortBinding): Readonly<{
    topology: Topology;
    states: Record<string, boolean>;
    issues: readonly PortBindingIssue[];
}>;
/** Resolves every declared edge from the neutral binding; unknown endpoints never transport. */
export declare function resolvePortBinding(binding: PortBinding): PortBindingResult;
