import test from 'node:test'
import assert from 'node:assert/strict'
import {operationConditions} from '../../src/integrations/revolution/core/bunkering'
import {processes} from '../../src/integrations/revolution/core/processes'
test('bunkering and purge condition projection follows explicit groups, not completion',()=>{for(const id of ['bunkering','bunkering-purge'] as const){const p=processes.find(x=>x.id===id)!;const state=Object.fromEntries(p.stages.flatMap(s=>s.equipment).map(id=>[id,true]));assert.equal(operationConditions(id,state,true).ready,true);assert.equal(operationConditions(id,state,false).ready,false);assert.equal(operationConditions(id,{...state,[p.stages[0]!.equipment[0]!]:false},true).ready,false);assert.equal(p.completion,'unconfirmed')}})