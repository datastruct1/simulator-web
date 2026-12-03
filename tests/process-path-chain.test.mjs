import test from 'node:test'
import assert from 'node:assert/strict'
import { demoStepsForProcess, deriveRuntime, dispatch, initialRuntime, pathPipes, processPath } from '../src/core/index.ts'
import { corePipeStates } from '../src/core/bridge/pipeAdapter.ts'
import { buildPipingGeometry } from '../src/components/scene/pipingGeometry.ts'
import { getScene } from '../src/components/scene/scenes.ts'

const overview = () => buildPipingGeometry(getScene('overview').nodes)
const visible = state => Object.values(corePipeStates('overview', overview(), state, deriveRuntime(state))).filter(pipe => pipe.pipeId.startsWith('ship-inerting.path.'))

function start() {
  let state = dispatch(initialRuntime(), { type: 'start', processId: 'ship-inerting', statePolicy: 'reset' })
  return dispatch(state, { type: 'pressure', active: true })
}
function open(state, id) {
  return dispatch(state, { type: 'device', businessId: id, active: true, origin: 'demo' })
}

test('ship-inerting path declares 30 pipes with directions', () => {
  const declared = processPath('ship-inerting')
  assert.ok(declared)
  const pipes = pathPipes(declared)
  assert.equal(pipes.length, 30)
  assert.deepEqual(pipes.slice(0, 3).map(item => item.pipe), ['23', '41', '26'])
  assert.deepEqual(pipes.filter(item => !item.forward).map(item => item.pipe), ['23', '41', '26', '27', '28', '42', '43', '44', '33', '187', '58', '60', '66', '61'])
})

test('path fills progressively and only flows when the whole chain is open', () => {
  const cold = visible(start())
  assert.deepEqual(cold.filter(pipe => pipe.filled).map(pipe => pipe.pipeId.split('.').at(-1)).sort(), ['23', '41'], 'only the source side up to the first closed valve is filled')
  assert.equal(cold.filter(pipe => pipe.flowing).length, 0, 'no motion before the chain is complete')

  const partial = visible(open(start(), 'V1701'))
  const filledPartial = partial.filter(pipe => pipe.filled)
  assert.deepEqual(filledPartial.map(pipe => pipe.pipeId.split('.').at(-1)).sort(), ['23', '26', '41'], 'fill stops at the next closed valve')
  assert.equal(partial.filter(pipe => pipe.flowing).length, 0, 'no motion before the chain is complete')

  // H/D valves gate the fill too, not only operated valves.
  let h = start()
  for (const id of ['V1701', 'C1701', 'V1702']) h = open(h, id)
  assert.equal(visible(h).filter(pipe => pipe.filled).length, 8, 'fill stops at H1710 while it is closed')
  h = open(h, 'H1710')
  assert.equal(visible(h).filter(pipe => pipe.filled).length, 10, 'H1710 releases its own segment')

  let full = start()
  for (const id of demoStepsForProcess('ship-inerting').flatMap(step => step.equipment)) full = open(full, id)
  const running = visible(full)
  assert.equal(running.length, 30)
  assert.ok(running.every(pipe => pipe.filled && pipe.flowing && pipe.medium === 'nitrogen'))
})

test('shore-inerting path declares 26 pipes and fills step by step', () => {
  const declared = processPath('shore-inerting')
  assert.ok(declared)
  assert.equal(pathPipes(declared).length, 26)
  let state = dispatch(initialRuntime(), { type: 'start', processId: 'shore-inerting', statePolicy: 'reset' })
  state = dispatch(state, { type: 'pressure', active: true })
  const lit = () => Object.values(corePipeStates('overview', overview(), state, deriveRuntime(state))).filter(pipe => pipe.pipeId.startsWith('shore-inerting.path.'))
  assert.equal(lit().filter(pipe => pipe.filled).length, 1)
  state = dispatch(state, { type: 'device', businessId: 'V1004', active: true, origin: 'demo' })
  assert.equal(lit().filter(pipe => pipe.filled).length, 2)
  // Opening the M1002 branch directly must fill it without waiting for M1001.
  let branch2 = dispatch(dispatch(initialRuntime(), { type: 'start', processId: 'shore-inerting', statePolicy: 'reset' }), { type: 'pressure', active: true })
  for (const id of ['V1004', 'M1005', 'M1002']) branch2 = open(branch2, id)
  const b2 = Object.values(corePipeStates('overview', overview(), branch2, deriveRuntime(branch2))).filter(pipe => pipe.pipeId.startsWith('shore-inerting.path.'))
  assert.ok(b2.filter(pipe => pipe.filled).length >= 16, 'M1002 branch fills on its own')
  assert.equal(b2.filter(pipe => pipe.flowing).length, 0)

  for (const step of demoStepsForProcess('shore-inerting')) for (const id of step.equipment) state = dispatch(state, { type: 'device', businessId: id, active: true, origin: 'demo' })
  const running = lit()
  assert.equal(running.length, 26)
  assert.ok(running.every(pipe => pipe.filled && pipe.flowing && pipe.medium === 'nitrogen'))
})


test('bunkering splits liquid methanol from tank nitrogen', () => {
  const declared = processPath('bunkering')
  assert.ok(declared)
  assert.equal(pathPipes(declared).length, 28)
  let state = dispatch(initialRuntime(), { type: 'start', processId: 'bunkering', statePolicy: 'reset' })
  state = dispatch(state, { type: 'pressure', active: true })
  for (const step of demoStepsForProcess('bunkering')) for (const id of step.equipment) state = dispatch(state, { type: 'device', businessId: id, active: true, origin: 'demo' })
  const running = Object.values(corePipeStates('overview', overview(), state, deriveRuntime(state))).filter(pipe => pipe.pipeId.startsWith('bunkering.path.'))
  const methanol = running.filter(pipe => pipe.medium === 'methanol').map(pipe => pipe.pipeId.split('.').at(-1))
  const nitrogen = running.filter(pipe => pipe.medium === 'nitrogen').map(pipe => pipe.pipeId.split('.').at(-1))
  assert.equal(methanol.length, 15, 'methanol runs from the shore station into the tank')
  assert.equal(nitrogen.length, 13, 'the tank outlet line is nitrogen, not wasted methanol')
  assert.ok(methanol.includes('5') && nitrogen.includes('1'))
  assert.ok(methanol.includes('70') && methanol.includes('71'), '70/71 carry methanol into the tank')
  assert.equal(running.filter(pipe => pipe.flowing).length, 28)
})

test('supply-purge declares the 44-pipe nitrogen routes through Engine02 and Engine01', () => {
  const declared = processPath('supply-purge')
  assert.ok(declared)
  assert.equal(pathPipes(declared).length, 49)
  let state = dispatch(initialRuntime(), { type: 'start', processId: 'supply-purge', statePolicy: 'reset' })
  state = dispatch(state, { type: 'pressure', active: true })
  for (const step of demoStepsForProcess('supply-purge')) for (const id of step.equipment) state = dispatch(state, { type: 'device', businessId: id, active: true, origin: 'demo' })
  const running = Object.values(corePipeStates('overview', overview(), state, deriveRuntime(state))).filter(pipe => pipe.pipeId.startsWith('supply-purge.path.'))
  assert.equal(running.length, 49)
  assert.ok(running.every(pipe => pipe.medium === 'nitrogen' && pipe.filled))
  assert.equal(running.filter(pipe => pipe.flowing).length, 45, 'D1421/D1411 adjacent monitor pipes are filled but stationary')
  for (const id of ['143', '144', '134', '135']) assert.equal(running.find(pipe => pipe.pipeId.endsWith(`.${id}`))?.flowing, false, `pipe ${id} stays stationary at its D valve`)
  for (const [id,forward] of [['182',true],['180',false],['185',false],['197',false]]) assert.equal(running.find(pipe => pipe.pipeId.endsWith(`.${id}`))?.forward,forward,`pipe ${id} direction`)
})


test('waste recovery follows its two-branch recorded chain and fills only after each device', () => {
  const declared = processPath('recovery-waste')
  assert.ok(declared)
  assert.equal(pathPipes(declared).length, 31)
  let state = dispatch(initialRuntime(), { type: 'start', processId: 'recovery-waste', statePolicy: 'reset' })
  state = dispatch(state, { type: 'pressure', active: true })
  for (const step of demoStepsForProcess('recovery-waste')) for (const id of step.equipment) state = dispatch(state, { type: 'device', businessId: id, active: true, origin: 'demo' })
  const running = Object.values(corePipeStates('overview', overview(), state, deriveRuntime(state))).filter(pipe => pipe.pipeId.startsWith('recovery-waste.path.'))
  assert.equal(running.length, 31)
  assert.ok(running.every(pipe => pipe.medium === 'methanol' && pipe.filled && pipe.flowing))
})

test('recovery-waste keeps the other pump branch running when P202 branch is closed', () => {
  let state = dispatch(initialRuntime(), { type: 'start', processId: 'recovery-waste', statePolicy: 'reset' })
  state = dispatch(state, { type: 'pressure', active: true })
  for (const id of ['V1605','H1230','H1231','H1423','V1501','P201','D1501','H1503']) state = dispatch(state, { type: 'device', businessId: id, active: true, origin: 'manual' })
  const states = Object.values(corePipeStates('overview', overview(), state, deriveRuntime(state))).filter(pipe => pipe.pipeId.startsWith('recovery-waste.path.'))
  assert.ok(states.some(pipe => pipe.flowing), 'P201 branch flows with P202 closed')
  assert.ok(states.filter(pipe => ['264','265','255','253'].some(id => pipe.pipeId.endsWith('.' + id))).every(pipe => !pipe.filled && !pipe.flowing), 'closed P202 branch stays empty')
  assert.ok(states.filter(pipe => ['264','265'].some(id => pipe.pipeId.endsWith(`.${id}`))).every(pipe => !pipe.filled && !pipe.flowing), 'P202 downstream branch remains empty')
})

test('shore-discharge declares both pump branches and fills them step by step', () => {
  const declared = processPath('shore-discharge')
  assert.ok(declared)
  assert.equal(pathPipes(declared).length, 18)
  let state = dispatch(initialRuntime(), { type: 'start', processId: 'shore-discharge', statePolicy: 'reset' })
  state = dispatch(state, { type: 'pressure', active: true })
  const lit = () => Object.values(corePipeStates('overview', overview(), state, deriveRuntime(state))).filter(pipe => pipe.pipeId.startsWith('shore-discharge.path.'))
  assert.equal(lit().filter(pipe => pipe.filled).length, 2, 'only the source-side pipes ahead of H1501/H1502 fill before any device opens')
  for (const step of demoStepsForProcess('shore-discharge')) for (const id of step.equipment) state = dispatch(state, { type: 'device', businessId: id, active: true, origin: 'demo' })
  const running = lit()
  assert.equal(running.length, 18)
  assert.ok(running.every(pipe => pipe.filled && pipe.flowing))
})
test('another process never lights the ship-inerting path pipes', () => {
  const state = dispatch(initialRuntime(), { type: 'start', processId: 'bunkering', statePolicy: 'reset' })
  assert.equal(visible(state).length, 0)
})

