import { type Endpoint } from './edgeId';
export interface FlowEdgeRequirement {
    id: string;
    coreEdgeId: string;
    name: string;
    from: Endpoint;
    to: Endpoint;
}
/** 每个流程所需的物理边集合；同一物理边跨流程复用同一个 coreEdgeId。 */
export declare const FLOW_EDGES: Readonly<Record<string, readonly FlowEdgeRequirement[]>>;
export declare function flowEdgeRequirements(flowId: string): readonly FlowEdgeRequirement[];
export declare function matchRequirement(requirement: FlowEdgeRequirement, from: Endpoint, to: Endpoint): boolean;
