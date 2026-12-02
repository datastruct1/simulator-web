import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import * as core from '../src/integrations/revolution/core/index.ts'

test('Revolution public entry: all exports, single local source and 11 flows', async () => {
 const loaded=await core.loadRevolutionCore()
 for(const key of Object.keys(loaded)) assert.equal(core[key],loaded[key],key)
 assert.equal(core.processes.length,11)
 const vendor=new URL('../src/integrations/revolution/vendor/',import.meta.url)
 assert.equal(existsSync(vendor),false,'vendor build artifact must not exist; the core source is the only implementation')
 assert.equal(existsSync(new URL('../src/integrations/revolution/core/embed.ts',import.meta.url)),true,'local core entry must be present')
 const entry=readFileSync(new URL('../src/integrations/revolution/core/index.ts',import.meta.url),'utf8')
 assert.ok(entry.includes("./embed"),'public entry must forward the local core source')
 assert.ok(!entry.includes('vendor'),'public entry must not reference any vendor artifact')
})

test('Revolution public entry: start, devices, drive, tick, stop and replay', () => {
 let s=core.initialRuntime()
 const send=command=>{s=core.dispatch(s,command)}
 send({type:'start',processId:'bunkering',statePolicy:'reset'})
 send({type:'inventory',businessId:'T101',present:true})
 send({type:'pressure',active:true})
 for(const businessId of ['V1002','M1004','M1003','M1002','Rg002','M1602','V1602','M1102']) send({type:'device',businessId,active:true,origin:'manual'})
 send({type:'tick',deltaSeconds:1})
 const [edge]=core.resolveFlowEdges(['M1602','V1602'],'bunkering')
 assert.equal(core.deriveRuntime(s).edges[edge.edgeId].flowing,true)
 send({type:'stop'})
 assert.equal(s.activeProcess,null)
 assert.ok(Object.values(core.deriveRuntime(s).edges).every(e=>!e.flowing&&!e.filled))
 assert.deepEqual(core.replay(s.events),s)
})

test('Revolution public entry: manual scoring settlement', () => {
 let runtime=core.dispatch(core.initialRuntime(),{type:'start',processId:'bunkering',statePolicy:'reset'})
 runtime=core.dispatch(runtime,{type:'device',businessId:'V1002',active:true,origin:'manual'})
 let score=core.applyEvent(core.createScoringSession('bunkering'),runtime.events.at(-1))
 assert.equal(score.appliedEvents,1)
 score=core.applySensors(score,{Lit101:1000},'manual')
 score=core.applyRuntimeSnapshot(score,runtime,'manual')
 const result=core.settleSession(score)
 assert.equal(result.maxScore,100)
 assert.ok(result.finalScore>=0&&result.finalScore<=result.maxScore)
})

test('Revolution public entry: alarm feed, acknowledge and replay', () => {
 let alarms=core.feedAlarms(core.createAlarmSession(),{at:1,sensors:{Lit101:2760}})
 assert.equal(core.alarmsOf(alarms)[0].code,'Lit101.95')
 alarms=core.acknowledgeAlarm(alarms,'Lit101.95',2)
 assert.equal(core.alarmsOf(alarms)[0].acknowledged,true)
 assert.deepEqual(core.alarmsOf(core.replayAlarmEvents(alarms.events)),core.alarmsOf(alarms))
})

test('Revolution public entry: every catalog process can start, derive and stop', () => {
 for (const {id} of core.processes) {
  const run=core.dispatch(core.initialRuntime(),{type:'start',processId:id,statePolicy:'reset'});
  assert.equal(core.deriveRuntime(run).processId,id);
  assert.equal(core.deriveRuntime(core.dispatch(run,{type:'stop'})).processId,null);
 }
})
