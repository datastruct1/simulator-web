import test from 'node:test'
import assert from 'node:assert/strict'
import {equipment} from '../../src/integrations/revolution/core/equipment'
import {processes} from '../../src/integrations/revolution/core/processes'
import {shoreCandidate,requireApprovedTopology} from '../../src/integrations/revolution/core/shoreCandidate'
test('all listed process equipment has stable unique mapping, including hoses',()=>{assert.equal(new Set(equipment.map(x=>x.id)).size,equipment.length);for(const id of [...processes.flatMap(p=>p.stages.flatMap(s=>s.equipment)),'Rg001','Rg002','Rg003'])assert.ok(equipment.some(e=>e.businessId===id));assert.equal(equipment.find(e=>e.businessId==='V1004')?.legacyName,'氮气加注止回阀')})
test('unverified shore candidate is explicitly blocked',()=>{assert.equal(shoreCandidate.status,'unconfirmed');assert.throws(()=>requireApprovedTopology(shoreCandidate))})