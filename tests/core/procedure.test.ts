import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluateProcedure} from '../../src/integrations/revolution/core/procedure'
test('supply, purge, recovery and temperature processes expose distinct disabled branch states',()=>{for(const [id,count] of [['supply-aux',2],['supply-main',4],['supply-purge',2],['recovery-waste',1],['shore-discharge',2],['cooling',1],['heating',1]] as const){const r=evaluateProcedure(id,id,{}, {},false);assert.equal(r.stages.length,count);assert.ok(r.stages.every(s=>!s.ready));assert.equal(r.complete,false)}})