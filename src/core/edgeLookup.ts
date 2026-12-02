/**
 * 设备对 → 核心边 id 的唯一查找入口（审计、前端适配层、测试共用）。
 *
 * 输入只允许设备对证据（旧路由表 PipeCombineRule/VertexToVertexRule 得到的 from/to），
 * 不根据设备名称或坐标猜测拓扑。一个设备对可能属于多条并行支路（共享干管），
 * 此时返回多条命中，由调用方判断是否一致，不一致则不显示流动。
 */
import { inletTags, ventTags, type FlowId } from './bunkeringTopology'
import { branches, branchSegmentPairs } from './auxiliaryBranches'
import { FLOW_EDGES } from './flowEdges'

export type FlowEdgeHit = Readonly<{
  edgeId: string
  forward: boolean
  branchId?: string
  /** 经三通/汇合点直通的近似对应（旧路由表不区分汇合点两侧边）。 */
  approximate?: 'junction-passthrough'
}>

export type DevicePair = readonly [string, string]

const BUNKERING_FLOWS: readonly FlowId[] = ['bunkering', 'bunkering-purge']

export function isBunkeringFlow(processId: string): processId is FlowId {
  return processId === 'bunkering' || processId === 'bunkering-purge'
}

function chainHits(pair: DevicePair, chain: readonly string[], edgeIdOf: (index: number) => string): FlowEdgeHit[] {
  const [from, to] = pair
  const hits: FlowEdgeHit[] = []
  for (let index = 0; index < chain.length - 1; index += 1) {
    if (chain[index] === from && chain[index + 1] === to) hits.push({ edgeId: edgeIdOf(index), forward: true })
    else if (chain[index] === to && chain[index + 1] === from) hits.push({ edgeId: edgeIdOf(index), forward: false })
  }
  return hits
}

function bunkeringHits(pair: DevicePair, flowId: FlowId): FlowEdgeHit[] {
  const [from, to] = pair
  const hits: FlowEdgeHit[] = [
    ...chainHits(pair, inletTags[flowId], index => `${flowId}.pipe.inlet.${index + 2}`),
    ...chainHits(pair, ventTags, index => `${flowId}.pipe.vent.${index + 2}`),
  ]
  const sourceTag = inletTags[flowId][0]
  const sourceNames = flowId === 'bunkering' ? ['MethanolSource', 'Outdoor@V1002'] : ['NitSource', 'NitrogenSupply', 'Outdoor@V1701']
  if (sourceNames.includes(from) && to === sourceTag) hits.push({ edgeId: `${flowId}.pipe.inlet.1`, forward: true })
  else if (sourceNames.includes(to) && from === sourceTag) hits.push({ edgeId: `${flowId}.pipe.inlet.1`, forward: false })
  const inletLast = inletTags[flowId][inletTags[flowId].length - 1]
  const ventFirst = ventTags[0]
  if (from === 'T101' && to === ventFirst) hits.push({ edgeId: `${flowId}.pipe.vent.1`, forward: true })
  else if (to === 'T101' && from === ventFirst) hits.push({ edgeId: `${flowId}.pipe.vent.1`, forward: false })
  const ventLast = ventTags[ventTags.length - 1]
  if ((inletLast === from && to === 'T101') || (inletLast === to && from === 'T101')) hits.push({ edgeId: `${flowId}.pipe.tank-in`, forward: inletLast === from })
  const isVentBoundary = (tag: string) => tag === 'GASBOUND' || tag === `Outdoor@${ventLast}`
  if ((ventLast === from && isVentBoundary(to)) || (ventLast === to && isVentBoundary(from))) hits.push({ edgeId: `${flowId}.pipe.gas-boundary`, forward: ventLast === from })
  return hits
}

/** 岸载惰化：旧路由表把三通（SPLIT）当成直通，这里取“下游设备所在的那条边”，标记为近似。 */
const SHORE_PAIRS: Readonly<Record<string, FlowEdgeHit>> = Object.freeze({
  'NitSource>V1004': { edgeId: 'shore.pipe.source-v1004', forward: true },
  'NitrogenSupply>V1004': { edgeId: 'shore.pipe.source-v1004', forward: true },
  'V1603>Outdoor@V1603': { edgeId: 'shore.pipe.v1603-boundary', forward: true },
  'V1604>Outdoor@V1604': { edgeId: 'shore.pipe.v1604-boundary', forward: true },
  'V1004>M1005': { edgeId: 'shore.pipe.v1004-m1005', forward: true },
  'M1005>M1001': { edgeId: 'shore.pipe.m1005-split', forward: true, approximate: 'junction-passthrough' },
  'M1001>Rg001': { edgeId: 'shore.pipe.m1001-rg001', forward: true },
  'Rg001>V1603': { edgeId: 'shore.pipe.rg001-v1603', forward: true },
  'M1005>M1002': { edgeId: 'shore.pipe.m1005-split', forward: true, approximate: 'junction-passthrough' },
  'M1002>Rg002': { edgeId: 'shore.pipe.m1002-rg002', forward: true },
  'Rg002>V1604': { edgeId: 'shore.pipe.rg002-v1604', forward: true },
})

function shoreHits(pair: DevicePair): FlowEdgeHit[] {
  const [from, to] = pair
  const direct = SHORE_PAIRS[`${from}>${to}`]
  if (direct) return [direct]
  const reversed = SHORE_PAIRS[`${to}>${from}`]
  if (reversed) return [{ ...reversed, forward: false }]
  return []
}

function branchHits(pair: DevicePair, processId: string): FlowEdgeHit[] {
  const hits: FlowEdgeHit[] = []
  for (const branch of branches[processId] ?? []) {
    for (const segment of branchSegmentPairs(branch)) {
      if (segment.fromTag === undefined || segment.toTag === undefined) continue
      const forward = segment.fromTag === pair[0] && segment.toTag === pair[1]
      const reverse = segment.fromTag === pair[1] && segment.toTag === pair[0]
      if (!forward && !reverse) continue
      hits.push({ edgeId: segment.edgeId, forward, branchId: branch.id })
    }
    const segments=branchSegmentPairs(branch),first=segments[0],last=segments.at(-1)
    const sourceAliases=branch.id==='recovery.waste.wpf-state'?['MethanolSource']:branch.medium==='nitrogen'?['NitSource','NitSource02','NitrogenSupply']:branch.medium==='methanol'?['MethanolSource','T101','FuelTank']:['T102','WasteSource']
    const sinkAliases=[branch.sinkLabel,`Outdoor@${branch.valves.at(-1)??''}`,'MethanolTank','T101','T102'].filter(Boolean)
    if(first?.toTag && sourceAliases.includes(pair[0]) && pair[1]===first.toTag) hits.push({edgeId:first.edgeId,forward:true,branchId:branch.id})
    else if(first?.toTag && sourceAliases.includes(pair[1]) && pair[0]===first.toTag) hits.push({edgeId:first.edgeId,forward:false,branchId:branch.id})
    if(last?.fromTag && sinkAliases.includes(pair[1]) && pair[0]===last.fromTag) hits.push({edgeId:last.edgeId,forward:true,branchId:branch.id})
    else if(last?.fromTag && sinkAliases.includes(pair[0]) && pair[1]===last.fromTag) hits.push({edgeId:last.edgeId,forward:false,branchId:branch.id})
  }
  const exact=FLOW_EDGES[processId]??[]
  for(const edge of exact){
    const forward=edge.from.businessId===pair[0]&&edge.to.businessId===pair[1]
    const reverse=edge.from.businessId===pair[1]&&edge.to.businessId===pair[0]
    if(forward||reverse)hits.push({edgeId:edge.coreEdgeId,forward})
  }
  return [...new Map(hits.map(hit=>[hit.edgeId,hit])).values()]
}

/** 返回一个设备对在某流程下的全部候选边；空数组 = 未映射。 */
export function resolveFlowEdges(pair: DevicePair, processId: string): readonly FlowEdgeHit[] {
  if (isBunkeringFlow(processId)) return bunkeringHits(pair, processId)
  if (processId === 'shore-inerting') return shoreHits(pair)
  return branchHits(pair, processId)
}

/** 便捷封装：只取第一条命中（用于审计计数）。 */
export function resolveFlowEdge(pair: DevicePair, processId: string): FlowEdgeHit | undefined {
  return resolveFlowEdges(pair, processId)[0]
}

/** 某流程是否有可运行的核心拓扑（支路链 / 加注链 / 岸载链）。 */
export function hasCoreTopology(processId: string): boolean {
  if (isBunkeringFlow(processId)) return true
  if (processId === 'shore-inerting') return true
  return (branches[processId] ?? []).length > 0
}
