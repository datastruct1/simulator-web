import test from 'node:test'
import assert from 'node:assert/strict'
import {resolveBunkering,inletTags,ventTags,inletEnd,ventEnd} from '../../src/integrations/revolution/core/bunkeringTopology'
for(const id of ['bunkering','bunkering-purge'] as const)test(`${id}: separate live inlet and vent, tank state is necessary but insufficient`,()=>{
 const d=Object.fromEntries([...inletTags[id],...ventTags].map(x=>[x,true]));const pick=(devices=d,inventory={},pressure=true,running=true)=>resolveBunkering(id,devices,inventory,pressure,running);
 assert.equal(pick()[inletEnd(id)]!.flowing,true);assert.equal(pick()[ventEnd(id)]!.flowing,false)
 const tank={T101:true},both=pick(d,tank);assert.deepEqual(both[inletEnd(id)]!.media,[id==='bunkering'?'methanol':'nitrogen']);assert.deepEqual(both[ventEnd(id)]!.media,['nitrogen']);assert.equal(both[ventEnd(id)]!.flowing,true)
 for(const r of [pick({...d,[id==='bunkering'?'Rg002':'D1604']:false},tank),pick(d,tank,false),pick(d,tank,true,false)]){assert.equal(r[inletEnd(id)]!.flowing,false);assert.equal(r[ventEnd(id)]!.flowing,false);assert.equal(r[ventEnd(id)]!.filled,true)}
 for(const tag of ['Rg001','M1001']){const r=pick({...d,[tag]:false},tank);assert.equal(r[inletEnd(id)]!.flowing,true);assert.equal(r[ventEnd(id)]!.flowing,false)}
 assert.ok(Object.values(pick(d,{},false)).every(x=>!x.filled&&!x.flowing));const off=pick(d,tank,false,false);assert.equal(off[inletEnd(id)]!.flowing,false);if(id==='bunkering-purge')assert.equal(off[ventEnd(id)]!.flowing,false)
})
