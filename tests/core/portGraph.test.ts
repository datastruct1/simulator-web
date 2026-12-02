import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const fixtureBytes = readFileSync(new URL('../fixtures/port-binding.json', import.meta.url))
const fixture = JSON.parse(fixtureBytes.toString('utf8'))
import { buildPortTopology, resolvePortBinding, type PortBinding } from '../../src/integrations/revolution/core/portGraph'

const binding = (firstRoutes: PortBinding['devices'][number]['routes']): PortBinding => ({
  schemaVersion: 1, flowId: 'demo',
  source: { node: 'SRC', medium: 'nitrogen', active: true },
  sinks: ['SINK'],
  devices: [
    { businessId: 'V1', routes: firstRoutes, active: true },
    { businessId: 'V2', routes: [{ from: 'left', to: 'right' }, { from: 'top', to: 'bottom' }], active: true },
  ],
  edges: [
    { id: 'e1', from: { node: 'SRC', port: 'out' }, to: { node: 'dev:V1', port: 'left' } },
    { id: 'e2', from: { node: 'dev:V1', port: 'right' }, to: { node: 'dev:V2', port: 'left' } },
    { id: 'e3', from: { node: 'dev:V2', port: 'right' }, to: { node: 'SINK', port: 'in' } },
  ],
})
const straight: PortBinding['devices'][number]['routes'] = [{ from: 'left', to: 'right' }, { from: 'top', to: 'bottom' }]
const threeWay: PortBinding['devices'][number]['routes'] = [{ from: 'left', to: 'top' }, { from: 'top', to: 'bottom' }]

test('device internal route changes the actual edge flow', () => {
  const through = resolvePortBinding(binding(straight))
  assert.deepEqual(through.issues, [])
  assert.equal(through.edges.e2!.flowing, true)
  assert.equal(through.edges.e3!.flowing, true)

  const diverted = resolvePortBinding(binding(threeWay))
  assert.equal(diverted.edges.e1!.filled, true, 'upstream still filled')
  assert.equal(diverted.edges.e2!.flowing, false, 'left↔right removed: downstream stops')
  assert.equal(diverted.edges.e3!.flowing, false)
})

test('closed device and inactive source stop transport without invalidating the binding', () => {
  const off = binding(straight)
  const closed = resolvePortBinding({ ...off, devices: off.devices.map(d => ({ ...d, active: d.businessId !== 'V1' })) })
  assert.equal(closed.edges.e1!.filled, true, '静态可达仍在源侧')
  assert.equal(closed.edges.e2!.flowing, false)
  const noSource = resolvePortBinding({ ...off, source: { ...off.source, active: false } })
  assert.equal(noSource.edges.e1!.flowing, false, '无驱动不输运')
})

test('invalid ports and dangling edges are rejected instead of transported', () => {
  const bad = binding(straight)
  const invalidPort = resolvePortBinding({ ...bad, edges: [{ id: 'x', from: { node: 'SRC', port: 'out' }, to: { node: 'dev:V1', port: 'side' as never } }] })
  assert.ok(invalidPort.issues.some(i => i.code === 'invalid-edge-port'))
  assert.deepEqual(invalidPort.edges, {})
  const dangling = resolvePortBinding({ ...bad, edges: [{ id: 'y', from: { node: 'SRC', port: 'out' }, to: { node: 'dev:NOPE', port: 'left' } }] })
  assert.ok(dangling.issues.some(i => i.code === 'dangling-edge-end'))
  const badRoute = resolvePortBinding({ ...bad, devices: [{ businessId: 'V1', routes: [{ from: 'left', to: 'left' }], active: true }] })
  assert.ok(badRoute.issues.some(i => i.code === 'self-route'))
  assert.equal(buildPortTopology(bad).topology.nodes.length >= 3, true)
})

test('shared fixture: default passthrough transports every edge', () => {
  assert.equal(createHash('sha256').update(fixtureBytes).digest('hex').toUpperCase(), '02AC3CB434A949DDEFC306F643A011EA0030495DC91BC6DFD2BDCA29F512F8B2')
  const result = resolvePortBinding(fixture)
  assert.deepEqual(result.issues, [])
  for (const id of ['e1', 'e2', 'e3']) assert.equal(result.edges[id]!.flowing, true, id)
})

test('shared fixture: left↔top on the same JSON stops the downstream edges', () => {
  const diverted = { ...fixture, devices: fixture.devices.map((device: { businessId: string }) => device.businessId === 'V1' ? { ...device, routes: [{ from: 'left', to: 'top' }, { from: 'top', to: 'bottom' }] } : device) }
  const result = resolvePortBinding(diverted)
  assert.equal(result.edges.e1!.filled, true)
  assert.equal(result.edges.e2!.flowing, false)
  assert.equal(result.edges.e3!.flowing, false)
})
