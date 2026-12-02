import type { PortName } from './portGraph'
import { physicalEdgeId, physicalEdgeKey, type Endpoint } from './edgeId'

export interface FlowEdgeRequirement {
  id: string
  coreEdgeId: string
  name: string
  from: Endpoint
  to: Endpoint
}

function requirement(name: string, fromBusiness: string, fromPort: PortName, toBusiness: string, toPort: PortName): FlowEdgeRequirement {
  const from = { businessId: fromBusiness, port: fromPort }
  const to = { businessId: toBusiness, port: toPort }
  return { id: `${fromBusiness}:${fromPort}>${toBusiness}:${toPort}`, coreEdgeId: physicalEdgeId(from, to), name, from, to }
}

/** 每个流程所需的物理边集合；同一物理边跨流程复用同一个 coreEdgeId。 */
export const FLOW_EDGES: Readonly<Record<string, readonly FlowEdgeRequirement[]>> = Object.freeze({
  'shore-inerting': [
    requirement('氮源至进气阀', 'NitrogenSupply', 'right', 'V1004', 'left'),
    requirement('进气阀至三通', 'V1004', 'right', 'M1005', 'left'),
    requirement('三通至分流点', 'M1005', 'right', 'SPLIT', 'left'),
    requirement('分流至气相阀', 'SPLIT', 'right', 'M1001', 'left'),
    requirement('气相阀至调节阀', 'M1001', 'right', 'Rg001', 'left'),
    requirement('调节阀至排放阀', 'Rg001', 'right', 'V1603', 'left'),
    requirement('气相排放边界', 'V1603', 'right', 'GAS', 'left'),
    requirement('分流至液相阀', 'SPLIT', 'right', 'M1002', 'left'),
    requirement('液相阀至调节阀', 'M1002', 'right', 'Rg002', 'left'),
    requirement('调节阀至排放阀', 'Rg002', 'right', 'V1604', 'left'),
    requirement('液相排放边界', 'V1604', 'right', 'LIQUID', 'left'),
  ],
  'bunkering-purge': [
    requirement('氮源至进气阀', 'NitrogenSupply', 'right', 'V1701', 'left'),
    requirement('进气阀至单向阀', 'V1701', 'right', 'C1701', 'left'),
    requirement('单向阀至扫气阀', 'C1701', 'right', 'V1702', 'left'),
    requirement('扫气阀至滤器', 'V1702', 'right', 'H1710', 'left'),
    requirement('滤器至滤器', 'H1710', 'right', 'H1242', 'left'),
    requirement('滤器至滤器', 'H1242', 'right', 'H1243', 'left'),
    requirement('滤器至阀', 'H1243', 'right', 'V1609', 'left'),
    requirement('阀至干燥器', 'V1609', 'right', 'D1604', 'left'),
    requirement('干燥器至阀', 'D1604', 'right', 'M1602', 'left'),
    requirement('阀至透气阀', 'M1602', 'right', 'V1602', 'left'),
    requirement('透气阀至加注阀', 'V1602', 'right', 'M1102', 'left'),
    requirement('加注阀至 T101', 'M1102', 'right', 'T101', 'left'),
    requirement('T101 至放空阀', 'T101', 'right', 'M1101', 'left'),
    requirement('放空阀至阀', 'M1101', 'right', 'V1601', 'left'),
    requirement('阀至调节阀', 'V1601', 'right', 'M1601', 'left'),
    requirement('调节阀至阻火器', 'M1601', 'right', 'Rg001', 'left'),
    requirement('阻火器至阀', 'Rg001', 'right', 'M1001', 'left'),
    requirement('阀至阀', 'M1001', 'right', 'M1006', 'left'),
    requirement('阀至排放阀', 'M1006', 'right', 'V1001', 'left'),
    requirement('气相排放边界', 'V1001', 'right', 'GASBOUND', 'left'),
  ],
})

export function flowEdgeRequirements(flowId: string): readonly FlowEdgeRequirement[] {
  return FLOW_EDGES[flowId] ?? []
}

export function matchRequirement(requirement: FlowEdgeRequirement, from: Endpoint, to: Endpoint): boolean {
  return physicalEdgeKey(requirement.from, requirement.to) === physicalEdgeKey(from, to)
}
