import test from 'node:test'
import assert from 'node:assert/strict'
import { devices, initialState, setDevice, evaluate, validateState } from '../../src/integrations/revolution/core/shoreInerting'
test('WPF gate requires every independently identified valve and hose',()=>{let s=initialState();assert.equal(evaluate(s).animationEnabled,false); for(const d of devices)s=setDevice(s,d.id,true);assert.equal(evaluate(s).animationEnabled,true);for(const d of devices)assert.equal(evaluate(setDevice(s,d.id,false)).animationEnabled,false)})
test('identity, immutable commands and snapshot validation',()=>{assert.equal(new Set(devices.map(d=>d.id)).size,8);assert.equal(new Set(devices.map(d=>d.businessId)).size,8);const s=initialState();const t=setDevice(s,devices[0]!.id,true);assert.notDeepEqual(s,t);assert.throws(()=>setDevice(s,'unknown',true));assert.deepEqual(validateState(JSON.parse(JSON.stringify(t))),t);assert.throws(()=>validateState({active:{}}))})

test('snapshots are frozen at both levels',()=>{const s=initialState();assert.ok(Object.isFrozen(s));assert.ok(Object.isFrozen(s.active));const n=setDevice(s,devices[0]!.id,true);assert.ok(Object.isFrozen(n.active));assert.ok(Object.isFrozen(validateState(n).active))})
