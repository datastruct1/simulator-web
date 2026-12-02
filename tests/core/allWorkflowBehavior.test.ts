import test from 'node:test'
import assert from 'node:assert/strict'
import {resolveShore} from '../../src/integrations/revolution/core/shoreProcess'
import {deriveRuntime} from '../../src/integrations/revolution/core/derivedRuntime'
import {dispatch,initialRuntime,replay} from '../../src/integrations/revolution/core/runtime'
import {resolveBunkering,inletTags,ventTags,inletEnd,ventEnd} from '../../src/integrations/revolution/core/bunkeringTopology'
import {processBranches,branchEquipment} from '../../src/integrations/revolution/core/auxiliaryBranches'
const fixtures=[
 {id:'ship-inerting',tags:['V1701','V1702','C1701','H1710','H1242','H1243','V1609','D1604','M1602','V1602','M1102']},
 {id:'shore-inerting',tags:['V1004','M1005','V1603','V1604','M1001','Rg001','M1002','Rg002']},
 {id:'bunkering',tags:inletTags.bunkering},
 {id:'bunkering-purge',tags:[...inletTags['bunkering-purge'],...ventTags],inventory:'T101'},
 ...['supply-aux','supply-main','supply-purge','recovery-waste','shore-discharge','cooling','heating'].map(id=>({id,tags:branchEquipment(id)}))
]
test('process-specific normal/blocked/stop/restart and reducer-derived outputs replay identically',()=>{for(const f of fixtures){let s=dispatch(initialRuntime(),{type:'start',processId:f.id,statePolicy:'reset'});for(const tag of f.tags)s=dispatch(s,{type:'device',businessId:tag,active:true,origin:'manual'});if(f.inventory)s=dispatch(s,{type:'inventory',businessId:f.inventory,present:true});s=dispatch(s,{type:'pressure',active:true});const normal=deriveRuntime(s);assert.deepEqual(deriveRuntime(replay(s.events)),normal);assert.equal(normal.completion,'unconfirmed');if(f.id==='shore-inerting'){assert.ok(Object.values(resolveShore(s.devices,true,true)).some(x=>x.flowing))}else if(f.id==='bunkering'||f.id==='bunkering-purge'){const r=resolveBunkering(f.id,s.devices,s.inventory,true,true);assert.equal(r[inletEnd(f.id)]!.flowing,true);if(f.id==='bunkering-purge')assert.equal(r[ventEnd(f.id)]!.flowing,true)}else{const b=processBranches(f.id,s.devices,true,{running:true});assert.ok(b.length&&b.some(x=>x.flowing),f.id)}
 const gate=f.tags[0]!;const blocked=dispatch(s,{type:'device',businessId:gate,active:false,origin:'manual'});assert.notDeepEqual(deriveRuntime(blocked),normal);assert.deepEqual(deriveRuntime(replay(blocked.events)),deriveRuntime(blocked));const stopped=dispatch(blocked,{type:'stop'});assert.equal(deriveRuntime(stopped).processId,null);const restarted=dispatch(stopped,{type:'start',processId:f.id,statePolicy:'reset'});assert.equal(deriveRuntime(restarted).completion,'unconfirmed')}})
test('shore ordered explicit group remains distinct and other process stage groups remain unordered',()=>{let s=dispatch(initialRuntime(),{type:'start',processId:'shore-inerting',statePolicy:'reset'});s=dispatch(s,{type:'device',businessId:'V1603',active:true,origin:'manual'});assert.equal(s.procedureState!.violations.length,1);let b=dispatch(initialRuntime(),{type:'start',processId:'bunkering',statePolicy:'reset'});for(const id of ['M1006','V1001','V1002'])b=dispatch(b,{type:'device',businessId:id,active:true,origin:'manual'});assert.equal(b.procedureState!.violations.length,2)})