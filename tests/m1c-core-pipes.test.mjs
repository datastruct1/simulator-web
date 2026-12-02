import test from 'node:test'
import assert from 'node:assert/strict'
import { pipeEdgeEvidence as map } from '../src/integrations/revolution/evidence/pipe-edge-map.ts'
import { buildPipingGeometry } from '../src/components/scene/pipingGeometry.ts'
import { getScene } from '../src/components/scene/scenes.ts'
import { loadRevolutionCore } from '../src/integrations/revolution/core/index.ts'
import { corePipeStates, mappingCounts } from '../src/integrations/revolution/pipeAdapter.ts'

test('M1-c maps evidence-backed pipes only and keeps unmapped pipe empty',async()=>{
 const core=await loadRevolutionCore();
 for(const page of ['bunkering','bunkering-front']){
  const drawing=buildPipingGeometry(getScene(page).nodes),stats=mappingCounts(page,drawing)
  assert.deepEqual(stats, page === 'bunkering' ? {total:37,mapped:16,unmapped:21} : {total:26,mapped:10,unmapped:16})
  let runtime=core.initialRuntime();runtime=core.dispatch(runtime,{type:'start',processId:'bunkering',statePolicy:'reset'});const states=corePipeStates(page,drawing,runtime,core.deriveRuntime(runtime))
  for(const pipe of drawing.pipes){const entry=map.pages[page]?.[String(pipe.pipeId)];if(!entry){assert.equal(states[pipe.id]?.filled,false);assert.equal(states[pipe.id]?.flowing,false)}}
 }
})
test('M1-c stop clears core edge fill/flow',async()=>{
 const c=await loadRevolutionCore();let state=c.initialRuntime();state=c.dispatch(state,{type:'start',processId:'bunkering',statePolicy:'reset'});state=c.dispatch(state,{type:'device',businessId:'M1602',active:true,origin:'manual'});state=c.dispatch(state,{type:'stop'});assert.equal(state.activeProcess,null);const d=c.deriveRuntime(state);assert.ok(Object.values(d.edges).every((e)=>!e.filled&&!e.flowing))
})

test('M1 core pipe projection uses live edges, keeps gaps empty and clears both pages on stop', async()=>{
 const core=await loadRevolutionCore();let state=core.dispatch(core.initialRuntime(),{type:'start',processId:'bunkering',statePolicy:'reset'});
 state=core.dispatch(state,{type:'pressure',active:true});
 for(const businessId of ['V1002','M1004','M1003','M1002','Rg002','M1602','V1602','M1102']) state=core.dispatch(state,{type:'device',businessId,active:true,origin:'manual'});
 const frame=core.deriveRuntime(state);
 for(const page of ['bunkering','bunkering-front']){
  const drawing=buildPipingGeometry(getScene(page).nodes), states=corePipeStates(page,drawing,state,frame);
  assert.ok(Object.values(states).some(pipe=>pipe.flowing), page);
  for(const pipe of drawing.pipes){const v=states[pipe.id];if(v.flowing){assert.equal(frame.edges[v.pipeId].flowing,true);assert.ok(map.pages[page][pipe.pipeId]);}}
  assert.deepEqual(corePipeStates(page,drawing,state,frame),states);
  const stopped=core.dispatch(state,{type:'stop'});
  assert.ok(Object.values(corePipeStates(page,drawing,stopped,core.deriveRuntime(stopped))).every(v=>!v.filled&&!v.flowing));
 }
})

test('all 10 drawings render only matching core edges or empty bores for all 11 processes', async () => {
 const core = await loadRevolutionCore();
 for (const {id: processId} of core.processes) {
  let run = core.dispatch(core.initialRuntime(), {type:'start',processId,statePolicy:'reset'});
  run = core.dispatch(run, {type:'pressure',active:true});
  const frame = core.deriveRuntime(run);
  for (const [page, entries] of Object.entries(map.pages)) {
   const drawing = buildPipingGeometry(getScene(page).nodes);
   const states = corePipeStates(page,drawing,run,frame);
   assert.equal(Object.keys(states).length,drawing.pipes.length);
   for (const pipe of drawing.pipes) {
    const state = states[pipe.id], entry = entries[pipe.pipeId];
    const candidates = entry ? core.resolveFlowEdges(entry.pair,processId) : [];
    if (state.filled || state.flowing) {
     assert.ok(candidates.some(hit => hit.edgeId === state.pipeId && hit.forward === state.forward));
     assert.equal(state.flowing,frame.edges[state.pipeId].flowing);
     assert.equal(state.filled,frame.edges[state.pipeId].filled);
    }
    if (!candidates.length) assert.deepEqual([state.medium,state.filled,state.flowing],['empty',false,false]);
   }
  }
 }
});
