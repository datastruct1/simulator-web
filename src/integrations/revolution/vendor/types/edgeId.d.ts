import type { PortName } from './portGraph';
export interface Endpoint {
    businessId: string;
    port: PortName;
}
/** 物理边不区分方向：同一对设备端口无论谁画成起点都是同一条边。 */
export declare function physicalEdgeKey(a: Endpoint, b: Endpoint): string;
/** 稳定物理边 ID：只由端点业务位号与语义端口决定，与流程、几何、名称无关。 */
export declare function physicalEdgeId(a: Endpoint, b: Endpoint): string;
export declare function revisionOf(text: string): string;
