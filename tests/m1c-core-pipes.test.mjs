import test from 'node:test'
import assert from 'node:assert/strict'
import { pipeEdgeEvidence as map } from '../src/core/bridge/evidence/pipe-edge-map.ts'
import { buildPipingGeometry } from '../src/components/scene/pipingGeometry.ts'
import { getScene } from '../src/components/scene/scenes.ts'
import { loadRevolutionCore } from '../src/core/index.ts'
import { corePipeStates, mappingCounts } from '../src/core/bridge/pipeAdapter.ts'

test('M1-c maps evidence-backed pipes only and keeps unmapped pipe empty',async()=>{
 const core=await loadRevolutionCore();
 for(const page of ['bunkering','bunkering-front']){
  const drawing=buildPipingGeometry(getScene(page).nodes),stats=mappingCounts(page,drawing)
  assert.deepEqual(stats, page === 'bunkering' ? {total:37,mapped:15,unmapped:22} : {total:26,mapped:11,unmapped:15})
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
  // 加注站整页还没映射，必须保持空管；加注撬块只亮已映射的段，不得出现未映射的流动
  if (page === 'bunkering-front') assert.ok(Object.values(states).some(pipe=>pipe.flowing), page);
  for (const pipe of drawing.pipes) if (!map.pages[page]?.[String(pipe.pipeId)]) assert.deepEqual([states[pipe.id].filled, states[pipe.id].flowing], [false, false]);
  for(const pipe of drawing.pipes){const v=states[pipe.id];if(v.flowing){if(v.pipeId.startsWith('bunkering.path.'))continue;assert.equal(frame.edges[v.pipeId].flowing,true);assert.ok(map.pages[page][pipe.pipeId]);}}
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
     if (state.pipeId.startsWith(`${processId}.path.`)) continue
     assert.ok(candidates.some(hit => hit.edgeId === state.pipeId && hit.forward === state.forward));
     assert.equal(state.flowing,frame.edges[state.pipeId].flowing);
     assert.equal(state.filled,frame.edges[state.pipeId].filled);
    }
    if (state.pipeId.startsWith(`${processId}.path.`)) {
     assert.ok(state.filled===false||state.medium!=='empty','declared path pipes carry their process medium when filled')
     continue
    }
    if (!candidates.length) assert.deepEqual([state.medium,state.filled,state.flowing],['empty',false,false]);
   }
  }
 }
});

test('flow-specific pipe mapping preserves source-to-end direction and never borrows another process edge',async()=>{
 const c=await loadRevolutionCore()
 const sourceHit=c.resolveFlowEdges(['NitSource','V1004'],'shore-inerting')
 assert.deepEqual(sourceHit.map(x=>[x.edgeId,x.forward]),[['shore.pipe.source-v1004',true]])
 assert.deepEqual(c.resolveFlowEdges(['V1004','NitSource'],'shore-inerting').map(x=>x.forward),[false])
 assert.equal(c.resolveFlowEdges(['M1002','Rg002'],'shore-inerting')[0]?.forward,true)
 assert.equal(c.resolveFlowEdges(['M1002','Rg002'],'bunkering')[0]?.forward,true)
 assert.equal(c.resolveFlowEdges(['M1002','Rg002'],'bunkering-purge').length,0)
 let state=c.dispatch(c.initialRuntime(),{type:'start',processId:'shore-inerting',statePolicy:'reset'})
 state=c.dispatch(state,{type:'pressure',active:true})
 for(const id of ['V1004','M1005','M1001','M1002','Rg001','Rg002','V1603','V1604']) state=c.dispatch(state,{type:'device',businessId:id,active:true,origin:'demo'})
 const frame=c.deriveRuntime(state)
 const source=frame.edges['shore.pipe.source-v1004']
 assert.equal(source.flowing,true)
 const overview=buildPipingGeometry(getScene('overview').nodes)
 const pipes=corePipeStates('overview',overview,state,frame)
 const sourcePipe=overview.pipes.find(p=>String(p.pipeId)==='12')
 assert.ok(sourcePipe,'overview drawing contains NitSource→V1004 pipe')
 assert.deepEqual([pipes[sourcePipe.id].medium,pipes[sourcePipe.id].flowing,pipes[sourcePipe.id].forward],['nitrogen',true,false])
 let methanol=c.dispatch(c.initialRuntime(),{type:'start',processId:'bunkering',statePolicy:'reset'})
 methanol=c.dispatch(methanol,{type:'pressure',active:true})
 for(const id of ['V1002','M1004','M1003','M1002','Rg002','M1602','V1602','M1102']) methanol=c.dispatch(methanol,{type:'device',businessId:id,active:true,origin:'manual'})
 const methanolFrame=c.deriveRuntime(methanol)
 assert.equal(methanolFrame.edges['bunkering.pipe.inlet.1'].flowing,true)
 assert.equal(c.resolveFlowEdges(['M1002','M1005'],'shore-inerting')[0]?.forward,false)
})
test('overview double-wall nitrogen jackets stay unnamed while inner pipes use contiguous IDs',()=>{
 const scene=getScene('overview')
 const pipeNodes=scene.nodes.filter(node=>node.kind==='pipe'||node.kind==='hose')
 const jackets=pipeNodes.filter(node=>node.attributes?.doubleWallNitrogenJacket===true)
 const inner=pipeNodes.filter(node=>node.attributes?.doubleWallNitrogenJacket!==true)
 assert.equal(jackets.length,8)
 assert.ok(jackets.every(node=>node.attributes?.pipeId===undefined&&node.deviceId===undefined),'outer nitrogen jackets have no IDs or labels')
 const ids=inner.map(node=>Number(node.attributes?.pipeId)).sort((a,b)=>a-b)
 assert.equal(ids.length,357)
 const expected=Array.from({length:358},(_,i)=>i+1).filter(id=>id!==51)
 assert.deepEqual(ids,expected,'pipeId 51 stays reserved as a deliberate gap')
})
