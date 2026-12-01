import type { PortName } from './portGraph';
import { type FlowEdgeRequirement } from './flowEdges';
export interface PublishEndpoint {
    businessId: string;
    port: PortName;
}
export interface PublishPipeDraft {
    pipeId: string;
    from: PublishEndpoint;
    to: PublishEndpoint;
}
export interface PublishedEdge {
    pipeId: string;
    coreEdgeId: string;
    from: PublishEndpoint;
    to: PublishEndpoint;
}
export interface PublishIssue {
    code: string;
    detail: string;
    pipeId?: string;
}
export interface PublishResult {
    schemaVersion: 1;
    flowId: string;
    revision: string;
    edges: PublishedEdge[];
    issues: PublishIssue[];
}
export interface FlowPublishResult extends PublishResult {
    required: readonly FlowEdgeRequirement[];
    matched: readonly {
        requirement: FlowEdgeRequirement;
        edge: PublishedEdge;
    }[];
    missing: readonly FlowEdgeRequirement[];
    extra: readonly PublishedEdge[];
}
/** 为场景里的每根管道生成/确认物理边 ID；不校验流程完整性（由 publishFlowEdges 负责）。 */
export declare function publishSceneEdges(input: {
    flowId: string;
    pipes: readonly PublishPipeDraft[];
}): PublishResult;
/** 流程发布：必须覆盖该流程声明的全部物理边；多余边不报错但单独返回。 */
export declare function publishFlowEdges(input: {
    flowId: string;
    pipes: readonly PublishPipeDraft[];
}): FlowPublishResult;
