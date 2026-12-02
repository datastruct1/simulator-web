import test from 'node:test'
import assert from 'node:assert/strict'
import {processBranches} from '../../src/integrations/revolution/core/auxiliaryBranches'
import {routePreviews} from '../../src/integrations/revolution/core/routePreview'
import {dispatch,initialRuntime,replay} from '../../src/integrations/revolution/core/runtime'
const shared=['V1102','M1201','V1203','V1206','V1207','V1231','M1301','V1232','M1302']
for(const pump of ['P101','P102'] as const)test(`${pump} delivers separately gated candidate paths to both engines, without numerical flow`,()=>{
 let state=dispatch(initialRuntime(),{type:'start',processId:'supply-main',statePolicy:'reset'});const trunk=pump==='P101'?['V1201','D1201']:['V1202','D1202'];for(const id of [...shared,...trunk,pump])state=dispatch(state,{type:'device',businessId:id,active:true,origin:'manual'});state=dispatch(state,{type:'pressure',active:true});
 const branch=(s:typeof state)=>processBranches('supply-main',s.devices,s.pressure).filter(b=>b.id.startsWith(`supply.${pump.toLowerCase()}.`));const both=branch(state);assert.equal(both.length,2);assert.ok(both.every(b=>b.flowing&&b.medium==='methanol'&&b.physicalFlow===false));assert.ok(both.every(b=>!('flowRate' in b)));
 for(const [valve,blocked,other] of [['M1301','engine01','engine02'],['M1302','engine02','engine01']] as const){const changed=dispatch(state,{type:'device',businessId:valve,active:false,origin:'manual'});const r=branch(changed);assert.equal(r.find(b=>b.id.endsWith(blocked))!.flowing,false);assert.equal(r.find(b=>b.id.endsWith(other))!.flowing,true);assert.deepEqual(replay(changed.events),changed)}
 const previews=routePreviews('supply-main',state).filter(x=>x.id.startsWith(`supply.${pump.toLowerCase()}.`));assert.equal(previews.length,2);for(const r of previews){assert.equal(r.confidence,'reference');assert.ok(r.requirements.some(x=>x.includes(pump)&&x.includes('位置未确认')));assert.equal(r.nodes.includes(pump),false)}
})
