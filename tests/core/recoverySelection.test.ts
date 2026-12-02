import test from 'node:test'
import assert from 'node:assert/strict'
import {dispatch,initialRuntime,replay} from '../../src/integrations/revolution/core/runtime'
import {processBranches} from '../../src/integrations/revolution/core/auxiliaryBranches'
import {evaluateProcedure} from '../../src/integrations/revolution/core/procedure'

test('recovery-waste is one WPF-backed process with P201 and P202 as ordinary devices',()=>{
 let s=dispatch(initialRuntime(),{type:'start',processId:'recovery-waste',statePolicy:'preset',preset:{P201:true,P202:true,H1503:true,V1501:true,D1501:true,H1231:true,H1230:true,V1403:true,C1701:true,V1701:true,V1402:true,H1710:true,V1605:true,V1702:true,V1404:true,H1242:true,V1502:true,D1502:true}})
 assert.equal(s.activeProcess,'recovery-waste');assert.equal(s.devices.P201,true);assert.equal(s.devices.P202,true);assert.equal((evaluateProcedure('recovery-waste',s.activeProcess,s.devices,s.inventory,true)).stages.length,1)
 assert.equal(processBranches('recovery-waste',s.devices,true,{running:true}).length,1);assert.deepEqual(replay(s.events),s);assert.ok(!('recoverySelection' in s))
 assert.throws(()=>dispatch(s,{type:'recovery-select',branchIds:[]} as never), /Invalid command/)
})

test('stopping the single recovery process clears active process without source-selection state',()=>{
 let s=dispatch(initialRuntime(),{type:'start',processId:'recovery-waste',statePolicy:'reset'});s=dispatch(s,{type:'stop'});assert.equal(s.activeProcess,null);assert.deepEqual(replay(s.events),s)
})
