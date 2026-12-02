import test from 'node:test'
import assert from 'node:assert/strict'
import {processBranches,branchEquipment} from '../../src/integrations/revolution/core/auxiliaryBranches'
import {dispatch,initialRuntime,replay} from '../../src/integrations/revolution/core/runtime'
for(const id of ['heating','cooling','recovery-waste','shore-discharge'] as const)test(`${id} running flow, stop fill policy, closed-gate truncation, replay`,()=>{
 let s=dispatch(initialRuntime(),{type:'start',processId:id,statePolicy:'reset'});for(const tag of branchEquipment(id))s=dispatch(s,{type:'device',businessId:tag,active:true,origin:'manual'});s=dispatch(s,{type:'pressure',active:true});
 const run=processBranches(id,s.devices,s.pressure,{running:true});assert.ok(run.length&&run.every(b=>b.flowing&&b.segments&&Object.values(b.segments).every(p=>p.media[0]===b.medium)));
 const stop=processBranches(id,s.devices,s.pressure,{running:false,preserveFillOnStop:true});assert.ok(stop.every(b=>!b.flowing));assert.ok(stop.some(b=>b.filled));
 const restart=processBranches(id,s.devices,s.pressure,{running:true});assert.deepEqual(restart,run);
 const tag=branchEquipment(id)[0]!;const blocked=processBranches(id,{...s.devices,[tag]:false},true,{running:true});if(id==='shore-discharge'||id==='recovery-waste')assert.ok(blocked.some(b=>!b.flowing));else assert.ok(blocked.every(b=>!b.flowing));
 const again=replay(s.events);assert.deepEqual(processBranches(id,again.devices,again.pressure,{running:true}),run)
})