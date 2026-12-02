import test from 'node:test'
import assert from 'node:assert/strict'
import { dispatch, initialRuntime, replay, deriveRuntime } from '../../src/integrations/revolution/core/embed'

test('idle device actions are replayable without starting a process or driving edges', () => {
  const initial = initialRuntime()
  const operate = (state: typeof initial, businessId: string, active: boolean) => dispatch(state, {type:'device', businessId, active, origin:'free-manual'})
  const opened = operate(initial, 'V1002', true)
  assert.equal(opened.devices.V1002, true)
  const closed = operate(opened, 'V1002', false)
  assert.equal(closed.devices.V1002, false)
  assert.equal(closed.activeProcess, null)
  assert.equal(closed.procedureState, null)
  assert.equal(closed.pressure, false)
  assert.deepEqual(closed.sensors, initial.sensors)
  assert.deepEqual(deriveRuntime(closed).edges, {})
  assert.deepEqual(closed.events.map(e => e.type), ['device-changed', 'device-changed'])
  assert.deepEqual(replay(closed.events), closed)
  assert.throws(() => operate(initial, 'v1002', true), /Invalid device command/)
  const running = dispatch(initial, {type:'start', processId:'shore-inerting', statePolicy:'reset'})
  const extra = operate(running, 'V1002', true)
  assert.equal(extra.activeProcess, 'shore-inerting')
  assert.equal(extra.devices.V1002, true)
  assert.equal(extra.events.at(-1)?.origin, 'free-manual')
})
