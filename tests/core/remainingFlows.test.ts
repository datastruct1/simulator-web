import test from 'node:test'
import assert from 'node:assert/strict'
import {processes} from '../../src/integrations/revolution/core/processes'
import {dispatch,initialRuntime,replay} from '../../src/integrations/revolution/core/runtime'
test('remaining processes accept a listed equipment operation and replay a stop independently',()=>{for(const p of processes.filter(p=>!['shore-inerting','bunkering','bunkering-purge','ship-inerting'].includes(p.id))){const tag=p.stages.flatMap(s=>s.equipment)[0]!;const started=dispatch(initialRuntime(),{type:'start',processId:p.id,statePolicy:'reset'});const changed=dispatch(started,{type:'device',businessId:tag,active:true,origin:'manual'});const stopped=dispatch(changed,{type:'stop'});assert.equal(changed.devices[tag],true);assert.equal(stopped.activeProcess,null);assert.deepEqual(replay(stopped.events),stopped);assert.equal(p.completion,'unconfirmed')}})
