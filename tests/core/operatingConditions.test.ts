import test from 'node:test'
import assert from 'node:assert/strict'
import { applyCondition, conditionForProcess, getOperatingCondition, importOperatingCondition, inertingComplete, inertingCompletion, listOperatingConditions, RECOVERY_TOPOLOGY_EVIDENCE } from '../../src/integrations/revolution/core/operatingConditions'
import { equipmentIds, dispatch, initialRuntime, replay } from '../../src/integrations/revolution/core/runtime'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

test('source files match imported manifest hashes',()=>{
 const m=JSON.parse(readFileSync('evidence/operating-conditions/manifest.json','utf8'))
 assert.equal(m.files.length,20)
 for(const f of m.files){const bytes=readFileSync(`evidence/operating-conditions/wpf-json/${f.name}`);assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);assert.equal(JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, '')).Zeros.length,f.records)}
})
test('conflicts are diagnostic; raw oxygen unit is never guessed',()=>{
 const c=importOperatingCondition({Zeros:[{Name:'V1',Doubles:{ValveDegree:50}},{Name:'V2',Doubles:{ValveDegree:1,SystemOperateValveDegree:0}},{Name:'Do101',Doubles:{SystemOperateValue:0.0196}}]},{name:'test',role:'process',file:'x',sha256:'x',equipmentIds:new Set(['V1','V2']),oxygenUnits:{Do101:'fraction'}})
 assert.equal(c.devices.V1,true);assert.equal(c.valveDegrees.V1,50);assert.equal(c.devices.V2,undefined);assert.equal(c.sensors.Do101!.normalizedPercent,1.96);assert.equal(c.sensors.Do101!.unit,'fraction');assert.ok(c.diagnostics.some(x=>x.code==='conflicting-valve-degree'))
})
test('independent probe and strictly less than three percent',()=>{
 assert.equal(inertingCompletion('ship-inerting',{Do201:2.99,Do202:9}).completed,true)
 assert.equal(inertingCompletion('shore-inerting',{Do201:2,Do202:3}).completed,false)
 assert.equal(inertingCompletion('ship-inerting',{Do201:3}).completed,false)
 assert.equal(inertingCompletion('ship-inerting',{}).completed,false)
})

test('built-in conditions have roles, details and untouched source hashes',()=>{
 const items=listOperatingConditions();assert.equal(items.length,20);assert.ok(items.some(x=>x.id==='init'&&x.role==='initial'));assert.ok(items.some(x=>x.id==='jiazhu'&&x.role==='post-inerting'&&x.approximate));assert.equal(getOperatingCondition('init')?.sha256.length,64);assert.equal(getOperatingCondition('init')?.data&&typeof getOperatingCondition('init')?.data,'object');assert.equal(getOperatingCondition('备机.json')?.sourceName,'负载均衡.json')
})

test('applyCondition creates explicit preset start and replay reconstructs it',()=>{
 const c=importOperatingCondition({Zeros:[{Name:'V1004',Doubles:{ValveDegree:100}},{Name:'P101',Booleans:{IsPowerOn:true}}]},{name:'x',role:'pre-inerting',file:'x',sha256:'x',equipmentIds:new Set(['V1004','P101'])})
 const applied=applyCondition(initialRuntime(),'shore-inerting',c)
 assert.equal(applied.state.activeProcess,'shore-inerting');assert.equal(applied.state.devices.V1004,true);assert.equal(applied.state.devices.P101,true);assert.equal(applied.state.events[0]!.statePolicy,'preset');assert.deepEqual(replay(applied.state.events),applied.state)
})

test('process starts remain independent and cannot overlap',()=>{
 const a=dispatch(initialRuntime(),{type:'start',processId:'ship-inerting',statePolicy:'preset',preset:{V1701:true}})
 assert.equal(a.activeProcess,'ship-inerting');assert.throws(()=>dispatch(a,{type:'start',processId:'shore-inerting',statePolicy:'reset'}),/Stop active process/)
})

test('inerting completion is strict and labels Do101 reference separately',()=>{
 assert.equal(inertingComplete('ship-inerting',{Do201:2.99,Do101:1.96}).completed,true)
 assert.equal(inertingComplete('ship-inerting',{Do201:3,Do101:1}).completed,false)
 assert.equal(inertingComplete('shore-inerting',{Do202:3,Do201:1}).completed,false)
 assert.equal(inertingComplete('shore-inerting',{Do202:2.99,Do101:4}).referenceDo101,4)
 assert.equal(inertingComplete('shore-inerting',{}).completed,false)
})

test('supply presets are two separate branches, not ordered stages',async()=>{const {methanolSupplyBranches}=await import('../../src/integrations/revolution/core/operatingConditions');assert.deepEqual(methanolSupplyBranches().map(x=>x.pump),['P101','P102'])})

test('recovery-waste uses the WPF liquid-waste state with both pumps checked, full recovery stays separate',async()=>{
 const {BUILTIN_CONDITIONS}=await import('../../src/integrations/revolution/core/builtinConditions')
 const waste=BUILTIN_CONDITIONS.find(c=>c.id==='废液回收')!;const full=BUILTIN_CONDITIONS.find(c=>c.id==='全回收')!
 assert.equal(conditionForProcess('recovery-waste')?.id,'废液回收')
 const parsed=importOperatingCondition(waste.data,{name:waste.name,role:'process',file:waste.sourceName,sha256:waste.sha256,equipmentIds})
 assert.equal(parsed.devices.P201,true);assert.equal(parsed.devices.P202,true)
 assert.equal(parsed.valveDegrees.H1503,100);assert.equal(parsed.valveDegrees.C1401,75);assert.equal(parsed.valveDegrees.H1501,0);assert.equal(parsed.valveDegrees.V1608,0)
 assert.notEqual(full.id,waste.id);assert.equal(conditionForProcess('recovery-waste')?.id, '废液回收')
 assert.match(RECOVERY_TOPOLOGY_EVIDENCE,/does not define pipe topology/)
})

test('canonical standby preserves original load-balance source identity',async()=>{
 const {BUILTIN_CONDITIONS}=await import('../../src/integrations/revolution/core/builtinConditions');const standby=BUILTIN_CONDITIONS.find(c=>c.id==='备机.json')!
 assert.equal(standby.processId,'supply-aux');assert.equal(standby.sourceName,'负载均衡.json');assert.equal(standby.legacyMapping.source,'load-balance/负载均衡.json')
})
