import test from 'node:test'
import assert from 'node:assert/strict'
import {useSimulator} from '../src/state/simulator.ts'
import {revolutionSession as core} from '../src/core/bridge/session.ts'
import {demoStepsForProcess,processes} from '../src/core/index.ts'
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

test('all 11 document flows expose exact demo ticks, including lockstep parallel branches',()=>{
 const expected={
  'ship-inerting':['V1701','C1701','V1702','H1710','H1242','H1243','V1609','D1604','M1602','V1602','M1102'],
  'shore-inerting':['V1004','M1005','M1001+M1002','Rg001+Rg002','V1603+V1604'],
  'bunkering':['V1002','M1004','M1003','M1002','Rg002','M1602','V1602','M1102','M1101','V1601','M1601','Rg001','M1001','M1006','V1001'],
  'bunkering-purge':['V1701','C1701','V1702','H1710','H1242','H1243','V1609','D1604','M1602','V1602','M1102','M1101','V1601','M1601','Rg001','M1001','M1006','V1001'],
  'supply-aux':['V1102','M1201','FL100','V1201+V1202','P101+P102','D1201+D1202','V1203','V1206','V1207','C1201'],
  'supply-main':['V1102','M1201','V1201+V1202','P101+P102','D1201+D1202','V1203','V1206','V1207','V1231+V1232','M1301+M1302','Engine01+Engine02'],
  'supply-purge':['V1701','C1701','V1702','H1710','H1242','H1243','H1422+H1412','D1421+D1411','H1302+H1301'],
  'recovery-waste':['V1605','H1230','H1231','H1423','V1501+V1502','P201+P202','D1501+D1502','H1503'],
  'shore-discharge':['H1501+H1502','V1501+V1502','P201+P202','D1501+D1502','V1608','Rg003'],
  heating:['V1404','V1403','P401','V1401','V1402','C1401','P402','H1403','H1404','H1405','H1406'],
  cooling:['V1404','V1403','P401','V1401','V1402','C1401','P402','H1401','H1402']
 }
 assert.equal(processes.length,11)
 for(const process of processes) assert.deepEqual(demoStepsForProcess(process).map(step=>step.equipment.join('+')),expected[process.id],process.id)
})