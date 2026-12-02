import test from 'node:test'
import assert from 'node:assert/strict'
import {useSimulator} from '../src/state/simulator.ts'
import {revolutionSession as core} from '../src/integrations/revolution/session.ts'
import {processes} from '../src/integrations/revolution/core/index.ts'
const sim=useSimulator()
test('demo uses only core step IDs, pauses after manual input, and confirms reset on switch',()=>{
 sim.login('teacher'); sim.reset(); assert.equal(sim.startFlow('ship-inerting'),true)
 const def=processes.find(p=>p.id==='ship-inerting')
 const ordered=def.stages.flatMap(s=>s.equipment)
 const actions=()=>core.runtime.events.filter(e=>e.type==='device-changed'&&e.origin==='demo').map(e=>e.businessId)
 assert.deepEqual(actions(),[ordered[0]])
 sim.tickSimulation(1); assert.equal(sim.state.stepIndex,1)
 assert.equal(sim.setDevice('V1701',{working:false}),true)
 assert.equal(core.runtime.devices.V1701,false); assert.equal(sim.state.paused,true);assert.equal(sim.state.demoPauseByDevice,'V1701')
 const before=core.runtime;sim.tickSimulation(10);assert.equal(core.runtime,before)
 sim.state.paused=false
 for(let i=0;i<40&&actions().length<ordered.length;i++) sim.tickSimulation(1)
 assert.deepEqual(actions(),ordered)
 assert.equal(sim.startFlow('cooling'),false);assert.equal(sim.state.modal.type,'confirm');assert.equal(core.runtime.activeProcess,'ship-inerting')
 const confirm=sim.state.modal.payload.action;sim.closeModal();assert.equal(confirm(),true)
 assert.equal(core.runtime.activeProcess,'cooling');assert.equal(core.runtime.devices.V1701,undefined)
 const [stop,start]=core.runtime.events.slice(core.runtime.events.findIndex(e=>e.type==='stopped'))
 assert.equal(stop.type,'stopped');assert.equal(start.statePolicy,'reset')
})
