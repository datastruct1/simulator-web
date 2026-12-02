import type { PortName } from './portGraph'
import { physicalEdgeId, physicalEdgeKey, revisionOf } from './edgeId'
import { flowEdgeRequirements, type FlowEdgeRequirement } from './flowEdges'

export interface PublishEndpoint { businessId: string; port: PortName }
export interface PublishPipeDraft { pipeId: string; from: PublishEndpoint; to: PublishEndpoint }
export interface PublishedEdge { pipeId: string; coreEdgeId: string; from: PublishEndpoint; to: PublishEndpoint }
export interface PublishIssue { code: string; detail: string; pipeId?: string }
export interface PublishResult {
  schemaVersion: 1
  flowId: string
  revision: string
  edges: PublishedEdge[]
  issues: PublishIssue[]
}
export interface FlowPublishResult extends PublishResult {
  required: readonly FlowEdgeRequirement[]
  matched: readonly { requirement: FlowEdgeRequirement; edge: PublishedEdge }[]
  missing: readonly FlowEdgeRequirement[]
  extra: readonly PublishedEdge[]
}

const PORTS: readonly PortName[] = ['left', 'right', 'top', 'bottom']

/** 为场景里的每根管道生成/确认物理边 ID；不校验流程完整性（由 publishFlowEdges 负责）。 */
export function publishSceneEdges(input: { flowId: string; pipes: readonly PublishPipeDraft[] }): PublishResult {
  const issues: PublishIssue[] = []
  const edges: PublishedEdge[] = []
  const seenPipe = new Set<string>()
  const seenEndpoint = new Map<string, string>()

  if (!input.flowId.trim()) issues.push({ code: 'missing-flow-id', detail: '流程缺少 flowId' })

  for (const pipe of input.pipes) {
    const label = pipe.pipeId || '(未命名管道)'
    if (!pipe.pipeId) issues.push({ code: 'missing-pipe-id', detail: '管道缺少场景内 pipeId' })
    else if (seenPipe.has(pipe.pipeId)) issues.push({ code: 'duplicate-pipe-id', detail: `管道重复：${pipe.pipeId}`, pipeId: pipe.pipeId })
    seenPipe.add(pipe.pipeId)

    for (const endpoint of [pipe.from, pipe.to]) {
      if (!endpoint.businessId) issues.push({ code: 'missing-business-id', detail: `${label} 的端点没有业务位号`, pipeId: pipe.pipeId })
      if (!PORTS.includes(endpoint.port)) issues.push({ code: 'invalid-port', detail: `${label} 使用了非法端口 ${String(endpoint.port)}`, pipeId: pipe.pipeId })
    }

    const key = physicalEdgeKey(pipe.from, pipe.to)
    const existing = seenEndpoint.get(key)
    const valid = pipe.from.businessId && pipe.to.businessId && PORTS.includes(pipe.from.port) && PORTS.includes(pipe.to.port)
    if (existing) issues.push({ code: 'duplicate-endpoints', detail: `${label} 与 ${existing} 对应同一条物理边，无法重复映射`, pipeId: pipe.pipeId })
    else if (valid) seenEndpoint.set(key, label)

    if (valid && !existing) {
      edges.push({
        pipeId: pipe.pipeId,
        coreEdgeId: physicalEdgeId(pipe.from, pipe.to),
        from: { ...pipe.from },
        to: { ...pipe.to },
      })
    }
  }

  const revision = revisionOf(edges.map(edge => `${edge.pipeId}=${edge.coreEdgeId}`).sort().join('|'))
  return { schemaVersion: 1, flowId: input.flowId, revision, edges, issues }
}

/** 流程发布：必须覆盖该流程声明的全部物理边；多余边不报错但单独返回。 */
export function publishFlowEdges(input: { flowId: string; pipes: readonly PublishPipeDraft[] }): FlowPublishResult {
  const base = publishSceneEdges(input)
  const required = flowEdgeRequirements(input.flowId)
  const issues = [...base.issues]
  if (!required.length) issues.push({ code: 'unknown-flow', detail: `核心没有流程 ${input.flowId} 的物理边清单` })

  const matched: { requirement: FlowEdgeRequirement; edge: PublishedEdge }[] = []
  const missing: FlowEdgeRequirement[] = []
  const usedPipes = new Set<string>()
  for (const requirement of required) {
    const edge = base.edges.find(candidate => physicalEdgeKey(candidate.from, candidate.to) === physicalEdgeKey(requirement.from, requirement.to))
    if (!edge) missing.push(requirement)
    else {
      matched.push({ requirement, edge })
      usedPipes.add(edge.pipeId)
    }
  }
  for (const requirement of missing) {
    issues.push({ code: 'missing-flow-edge', detail: `流程缺少必需边：${requirement.name}（${requirement.id}）` })
  }
  const extra = base.edges.filter(edge => !usedPipes.has(edge.pipeId))
  const revision = revisionOf([...required.map(item => item.coreEdgeId)].sort().join('|'))
  return { ...base, revision, required, matched, missing, extra, issues }
}
