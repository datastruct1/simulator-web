import test from 'node:test'
import assert from 'node:assert/strict'
import {workflowAudit} from '../../src/integrations/revolution/core/workflowAudit'
test('audit has one explicit evidence row for all 11 workflows and never claims completion',()=>{assert.equal(workflowAudit.length,11);assert.equal(new Set(workflowAudit.map(x=>x.id)).size,11);for(const row of workflowAudit){assert.ok(row.userOrHandbook.length);assert.ok(row.deriveCoverage.length);assert.ok(row.tests.length);assert.equal(row.completion,'unconfirmed')}})