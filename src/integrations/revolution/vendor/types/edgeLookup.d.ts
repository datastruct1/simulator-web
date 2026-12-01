/**
 * 设备对 → 核心边 id 的唯一查找入口（审计、前端适配层、测试共用）。
 *
 * 输入只允许设备对证据（旧路由表 PipeCombineRule/VertexToVertexRule 得到的 from/to），
 * 不根据设备名称或坐标猜测拓扑。一个设备对可能属于多条并行支路（共享干管），
 * 此时返回多条命中，由调用方判断是否一致，不一致则不显示流动。
 */
import { type FlowId } from './bunkeringTopology';
export type FlowEdgeHit = Readonly<{
    edgeId: string;
    forward: boolean;
    branchId?: string;
    /** 经三通/汇合点直通的近似对应（旧路由表不区分汇合点两侧边）。 */
    approximate?: 'junction-passthrough';
}>;
export type DevicePair = readonly [string, string];
export declare function isBunkeringFlow(processId: string): processId is FlowId;
/** 返回一个设备对在某流程下的全部候选边；空数组 = 未映射。 */
export declare function resolveFlowEdges(pair: DevicePair, processId: string): readonly FlowEdgeHit[];
/** 便捷封装：只取第一条命中（用于审计计数）。 */
export declare function resolveFlowEdge(pair: DevicePair, processId: string): FlowEdgeHit | undefined;
/** 某流程是否有可运行的核心拓扑（支路链 / 加注链 / 岸载链）。 */
export declare function hasCoreTopology(processId: string): boolean;
