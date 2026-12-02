/**
 * Neutral port-binding contract consumed by the core.
 *
 * The host (e.g. FlowForge) sends business ids, explicit device-internal port routes and edge
 * endpoints as plain JSON. The core builds its own topology from that JSON; it never imports the
 * host framework, and connectivity is never inferred from geometry.
 */
import { resolveTopology, type Topology, type Node, type Edge } from './topology'

export type PortName = 'left' | 'right' | 'top' | 'bottom'
export type PortRoute = Readonly<{ from: PortName; to: PortName }>
export type PortBinding = Readonly<{
  schemaVersion: 1
  flowId: string
  source: Readonly<{ node: string; medium: string; active: boolean }>
  sinks: readonly string[]
  devices: readonly Readonly<{ businessId: string; routes: readonly PortRoute[]; active: boolean }>[]
  edges: readonly Readonly<{
    id: string
    from: Readonly<{ node: string; port: PortName }>
    to: Readonly<{ node: string; port: PortName }>
  }>[]
}>

export type PortBindingIssue = Readonly<{ code: string; detail: string }>
export type PortBindingResult = Readonly<{
  issues: readonly PortBindingIssue[]
  edges: Readonly<Record<string, { filled: boolean; flowing: boolean }>>
}>

const PORTS: readonly PortName[] = Object.freeze(['left', 'right', 'top', 'bottom'])
const deviceNode = (businessId: string) => `dev:${businessId}`
const endNode = (node: string) => node

export function buildPortTopology(binding: PortBinding): Readonly<{ topology: Topology; states: Record<string, boolean>; issues: readonly PortBindingIssue[] }> {
  const issues: PortBindingIssue[] = []
  if (!binding || binding.schemaVersion !== 1) throw new TypeError('Unsupported port binding')
  if (!binding.flowId) issues.push({ code: 'missing-flow', detail: '绑定缺少 flowId' })
  if (!binding.source?.node || !binding.source.medium) issues.push({ code: 'missing-source', detail: '绑定缺少 source' })

  const states: Record<string, boolean> = {}
  for (const device of binding.devices) {
    if (!device.businessId) issues.push({ code: 'missing-device-id', detail: '存在无 businessId 的设备' })
    states[device.businessId] = device.active === true
    for (const route of device.routes) {
      if (!PORTS.includes(route.from) || !PORTS.includes(route.to)) issues.push({ code: 'invalid-route-port', detail: `${device.businessId} 路由端口非法 ${route.from}→${route.to}` })
      if (route.from === route.to) issues.push({ code: 'self-route', detail: `${device.businessId} 路由两端相同` })
    }
  }

  const nodes: Node[] = []
  const known = new Set<string>(binding.devices.map(d => d.businessId))
  nodes.push({ id: binding.source.node, kind: 'source', ports: ['out'], medium: binding.source.medium, driven: binding.source.active === true })
  for (const sink of binding.sinks) {
    const ports = new Set<string>()
    for (const edge of binding.edges) {
      if (edge.from.node === sink) ports.add(edge.from.port)
      if (edge.to.node === sink) ports.add(edge.to.port)
    }
    nodes.push({ id: sink, kind: 'sink', ports: [...ports] })
  }
  for (const device of binding.devices) {
    const ports = new Set<string>()
    for (const route of device.routes) { ports.add(route.from); ports.add(route.to) }
    for (const edge of binding.edges) {
      if (edge.from.node === deviceNode(device.businessId)) ports.add(edge.from.port)
      if (edge.to.node === deviceNode(device.businessId)) ports.add(edge.to.port)
    }
    nodes.push({
      id: deviceNode(device.businessId), kind: 'valve', businessId: device.businessId,
      ports: [...ports],
      routes: device.routes.map(route => ({ from: route.from, to: route.to })),
    })
  }

  const edgeIds = new Set<string>()
  const edges: Edge[] = []
  for (const edge of binding.edges) {
    if (!edge.id) issues.push({ code: 'missing-edge-id', detail: '存在无 id 的边' })
    else if (edgeIds.has(edge.id)) issues.push({ code: 'duplicate-edge-id', detail: `边 id 重复：${edge.id}` })
    edgeIds.add(edge.id)
    for (const end of [edge.from, edge.to]) {
      if (end.node !== binding.source.node && !binding.sinks.includes(end.node) && !known.has(end.node.replace(/^dev:/, ''))) {
        issues.push({ code: 'dangling-edge-end', detail: `${edge.id} 指向未知节点 ${end.node}` })
        continue
      }
      if (!PORTS.includes(end.port) && end.node !== binding.source.node && !binding.sinks.includes(end.node)) {
        issues.push({ code: 'invalid-edge-port', detail: `${edge.id} 使用非法端口 ${end.port}` })
      }
    }
    edges.push({ id: edge.id, from: { node: endNode(edge.from.node), port: edge.from.port }, to: { node: endNode(edge.to.node), port: edge.to.port }, medium: '*' })
  }
  return Object.freeze({ topology: { schemaVersion: 1 as const, nodes, edges }, states, issues: Object.freeze(issues) })
}

/** Resolves every declared edge from the neutral binding; unknown endpoints never transport. */
export function resolvePortBinding(binding: PortBinding): PortBindingResult {
  const { topology, states, issues } = buildPortTopology(binding)
  if (issues.length) return Object.freeze({ issues, edges: Object.freeze({}) })
  const resolved = resolveTopology(topology, states)
  const edges: Record<string, { filled: boolean; flowing: boolean }> = {}
  for (const edge of binding.edges) {
    const state = resolved[edge.id]
    edges[edge.id] = Object.freeze({ filled: state?.filled === true, flowing: state?.flowing === true })
  }
  return Object.freeze({ issues: Object.freeze([]), edges: Object.freeze(edges) })
}
