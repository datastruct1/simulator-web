import test from 'node:test'
import assert from 'node:assert/strict'
import { publishFlowEdges, publishSceneEdges } from '../../src/integrations/revolution/core/publish'

const draft = (pipeId: string, from: [string, 'left'], to: [string, 'left']) => ({ pipeId, from: { businessId: from[0], port: from[1] }, to: { businessId: to[0], port: to[1] } })

test('publish generates stable deterministic edge ids from business ports', () => {
  const result = publishSceneEdges({ flowId: 'shore', pipes: [draft('p1', ['V1', 'left'], ['V2', 'left'])] })
  assert.deepEqual(result.issues, [])
  assert.equal(result.edges.length, 1)
  assert.match(result.edges[0]!.coreEdgeId, /^edge\.[0-9a-f]{8}$/)
  const again = publishSceneEdges({ flowId: 'shore', pipes: [draft('p1', ['V1', 'left'], ['V2', 'left'])] })
  assert.equal(again.edges[0]!.coreEdgeId, result.edges[0]!.coreEdgeId)
  assert.equal(again.revision, result.revision)
})

test('duplicate endpoints, invalid ports and missing ids are rejected', () => {
  const result = publishSceneEdges({ flowId: 'shore', pipes: [draft('p1', ['V1', 'left'], ['V2', 'left']), draft('p2', ['V2', 'left'], ['V1', 'left']), { pipeId: '', from: { businessId: '', port: 'up' as never }, to: { businessId: 'V2', port: 'left' } }] })
  const codes = result.issues.map(issue => issue.code)
  assert.ok(codes.includes('duplicate-endpoints'))
  assert.ok(codes.includes('invalid-port'))
  assert.ok(codes.includes('missing-business-id'))
  assert.ok(codes.includes('missing-pipe-id'))
  assert.equal(result.edges.length, 1, '只有合法且唯一的边会被发布')
})

test('ids do not depend on geometry or pipe id, only on endpoint identity', () => {
  const a = publishSceneEdges({ flowId: 'shore', pipes: [draft('p1', ['V1', 'right'], ['V2', 'top'])] }).edges[0]!.coreEdgeId
  const b = publishSceneEdges({ flowId: 'shore', pipes: [draft('p2', ['V1', 'right'], ['V2', 'top'])] }).edges[0]!.coreEdgeId
  assert.equal(a, b)
})

test('flow publish requires every declared physical edge and reports extras', () => {
  const pipes = [
    draft('p1', ['NitrogenSupply', 'right'], ['V1004', 'left']),
    draft('p2', ['V1004', 'right'], ['M1005', 'left']),
  ]
  const result = publishFlowEdges({ flowId: 'shore-inerting', pipes })
  assert.equal(result.required.length, 11)
  assert.equal(result.matched.length, 2)
  assert.equal(result.missing.length, 9)
  assert.ok(result.issues.some(issue => issue.code === 'missing-flow-edge'))
})

test('extra scene edges are returned but not treated as publish errors', () => {
  const pipes = [
    draft('p1', ['NitrogenSupply', 'right'], ['V1004', 'left']),
    draft('p2', ['V1004', 'right'], ['M1005', 'left']),
    draft('x1', ['V1603', 'right'], ['LIQUID', 'left']),
  ]
  const result = publishFlowEdges({ flowId: 'shore-inerting', pipes })
  assert.ok(result.extra.length === 1)
  assert.ok(result.missing.every(item => item.name !== '氮源至进气阀'))
})

test('the same physical edge keeps one id across flows', () => {
  const shore = publishFlowEdges({ flowId: 'shore-inerting', pipes: [draft('p1', ['NitrogenSupply', 'right'], ['V1004', 'left'])] })
  const other = publishSceneEdges({ flowId: 'some-other-flow', pipes: [draft('q1', ['V1004', 'left'], ['NitrogenSupply', 'right'])] })
  assert.equal(shore.matched[0]!.edge.coreEdgeId, other.edges[0]!.coreEdgeId)
})

test('unknown flow is rejected', () => {
  const result = publishFlowEdges({ flowId: 'nope', pipes: [] })
  assert.ok(result.issues.some(issue => issue.code === 'unknown-flow'))
})
