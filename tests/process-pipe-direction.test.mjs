import test from 'node:test'
import assert from 'node:assert/strict'
import {loadRevolutionCore} from '../src/core/index.ts'

test('each implemented process path has its documented source edge with forward direction',async()=>{
 const c=await loadRevolutionCore()
 const cases=[
  ['ship-inerting','NitSource','V1701'],['shore-inerting','NitSource','V1004'],
  ['bunkering','MethanolSource','V1002'],['bunkering','T101','M1101'],
  ['bunkering-purge','NitSource','V1701'],['supply-aux','T101','V1102'],
  ['supply-main','T101','V1102'],['supply-purge','NitSource','V1701'],
  ['recovery-waste','MethanolSource','V1501'],['shore-discharge','T102','H1501']
 ]
 for(const [flow,from,to] of cases){const hits=c.resolveFlowEdges([from,to],flow);assert.ok(hits.length,`${flow}: ${from}->${to}`);assert.ok(hits.every(h=>h.forward),`${flow}: direction ${from}->${to}`)}
})

test('cooling/heating exposed source paths are not falsely inferred until explicit topology is defined',async()=>{
 const c=await loadRevolutionCore()
 assert.equal(c.resolveFlowEdges(['T401','V1404'],'heating').length,0)
 assert.equal(c.resolveFlowEdges(['CoolingWater','FL401'],'cooling').length,0)
})
