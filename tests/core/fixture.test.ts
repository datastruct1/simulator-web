import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {replay} from '../../src/integrations/revolution/core/runtime'
test('shared TS/C# fixture projects reset/preserve, device, pressure, inventory and deterministic ticks',()=>{const f=JSON.parse(readFileSync('tests/fixtures/session-v2.json','utf8'));const s=replay(f.state.events);assert.equal(s.activeProcess,'shore-inerting');assert.equal(s.pressure,true);assert.equal(s.inventory.T101,true);assert.equal(s.devices.V1002,undefined);assert.equal(s.devices.V1004,true);assert.ok(s.sensors.Do201.valuePercentVv<21.5);assert.deepEqual(replay(f.state.events),s)})