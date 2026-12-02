import test from 'node:test'
import assert from 'node:assert/strict'
import {processBranches} from '../../src/integrations/revolution/core/auxiliaryBranches'
import {processes} from '../../src/integrations/revolution/core/processes'
import {routePreviews} from '../../src/integrations/revolution/core/routePreview'
import {dispatch,initialRuntime} from '../../src/integrations/revolution/core/runtime'
const ready=(xs:string[])=>Object.fromEntries(xs.map(x=>[x,true]))
const aux=['V1102','M1201','V1203','V1201','D1201','V1206','V1207','C1201','P101']
test('backup requires M1201 and C1201 open, and M1301/M1302 closed',()=>{
 const base=processBranches('supply-aux',ready(aux),true).find(b=>b.id==='supply.auxiliary.p101')!
 assert.equal(base.flowing,true)
 for(const closed of ['M1301','M1302']){const blocked=processBranches('supply-aux',ready([...aux,closed]),true).find(b=>b.id==='supply.auxiliary.p101')!;assert.equal(blocked.flowing,false);assert.deepEqual(blocked.mustCloseViolations,[closed])}
 const both=processBranches('supply-aux',ready([...aux,'M1301','M1302']),true).find(b=>b.id==='supply.auxiliary.p101')!;assert.deepEqual(both.mustCloseViolations,['M1301','M1302'])
 for(const required of ['M1201','C1201']){const missing=processBranches('supply-aux',{...ready(aux),[required]:false},true).find(b=>b.id==='supply.auxiliary.p101')!;assert.equal(missing.flowing,false)}
 const r=routePreviews('supply-aux',initialRuntime()).find(x=>x.id==='supply.auxiliary.p101')!;assert.ok(r.requirements.some(x=>x.includes('必须关闭：M1301、M1302')))})
test('supply purge continues through engine to T101 and keeps the terminal unverified',()=>{
 for(const [id,engine] of [['supply-purge.engine01','Engine01'],['supply-purge.engine02','Engine02']] as const){const r=routePreviews('supply-purge',initialRuntime()).find(x=>x.id===id)!;assert.equal(r.nodes[0],'氮气供应');assert.equal(r.nodes.at(-1),'T101（参考边界，端口待核）');assert.ok(r.nodes.includes(engine));assert.ok(r.nodes.indexOf(engine)<r.nodes.length-1);assert.ok(r.requirements.some(x=>x.includes(engine)&&x.includes('端口待核')))}})
test('heating and cooling show parallel inlet/outlet with P401 loop as persistent precondition',()=>{
 const heat=routePreviews('heating',initialRuntime())[0]!,cool=routePreviews('cooling',initialRuntime())[0]!
 assert.deepEqual(heat.nodes,['热水供应','H1403 ∥ H1404（进主路）','主路','H1405 ∥ H1406（出主路）','热水支路末端'])
 assert.deepEqual(cool.nodes,['冷水供应','H1401（进主路）','主路','H1402（出主路）','冷水支路末端'])
 for(const r of [heat,cool]){assert.ok(r.requirements.some(x=>x.includes('V1401 → V1402 → V1403')&&x.includes('P401')));assert.ok(r.requirements.some(x=>x.includes('副路泵：P402')))}
 const primary=['V1401','V1402','V1403','P401']
 assert.equal(processBranches('heating',ready([...primary,'P402','H1403','H1404','H1405','H1406']),true)[0]!.flowing,true)
 assert.equal(processBranches('heating',ready([...primary,'H1403','H1404','H1405','H1406']),true)[0]!.flowing,false,'P402 required')
 assert.equal(processBranches('heating',ready([...primary,'P402','H1403','H1404']),true)[0]!.flowing,false,'outlets required')
 assert.equal(processBranches('cooling',ready([...primary,'P402','H1401','H1402']),true)[0]!.flowing,true)
 assert.equal(processBranches('cooling',ready(['P402','H1401','H1402']),true)[0]!.flowing,false,'P401 loop required')
 const stopped=processBranches('heating',ready([...primary,'P402','H1403','H1404','H1405','H1406']),true,{running:false})
 assert.equal(stopped[0]!.flowing,false,'stopping heating stops the secondary pump route')
 assert.equal(primary.includes('P402'),false,'P401 loop is distinct from the P402 secondary pump')})
test('main supply uses V1102 and no longer lists the V1002 typo',()=>{
 const main=processes.find(p=>p.id==='supply-main')!;const manual=main.stages.flatMap(s=>s.equipment)
 assert.ok(manual.includes('V1102'));assert.equal(manual.includes('V1002'),false)
 const s=dispatch(initialRuntime(),{type:'start',processId:'supply-main',statePolicy:'reset'})
 assert.ok(routePreviews('supply-main',s).every(r=>r.nodes.includes('V1102')))
 assert.ok(routePreviews('supply-main',s).every(r=>!r.nodes.includes('V1002')))})
