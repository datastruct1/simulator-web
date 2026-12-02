import {evaluateProcedure} from './procedure'
import {processBranches} from './auxiliaryBranches'
import {resolveShore} from './shoreProcess'
import {resolveBunkering} from './bunkeringTopology'
import type {Runtime} from './runtime'
export type DerivedState=Readonly<{processId:string|null;devices:Runtime['devices'];evidence:'user-confirmed'|'handbook-text'|'wpf-gate'|'old-web-candidate'|'model-self-test';scoreEligible:false;physicalFlow:false;stages:ReturnType<typeof evaluateProcedure>|null;branches:readonly unknown[];edges:Readonly<Record<string,unknown>>;completion:'unconfirmed';preserveFillIsNotPhysicalResidue:true}>
/** Canonical derived view; recomputed from state after every reducer event and reproduced by replay. */
export function deriveRuntime(state:Runtime,options:{stopView:'clear'|'static-accessibility'}={stopView:'clear'}):DerivedState {
 const id=state.activeProcess;let edges:Record<string,unknown>={},branches:readonly unknown[]=[]
 if(id==='shore-inerting')edges=resolveShore(state.devices,state.pressure,!!id)
 else if(id==='bunkering'||id==='bunkering-purge')edges=resolveBunkering(id,state.devices,state.inventory,state.pressure,!!id)
 else if(id){branches=processBranches(id,state.devices,state.pressure,{running:!!id,preserveFillOnStop:options.stopView==='static-accessibility'});edges=Object.fromEntries(branches.flatMap(b=>Object.entries((b as {segments?:Record<string,unknown>}).segments??{})))}
 const evidence:DerivedState['evidence']=id==='shore-inerting'?'user-confirmed':id==='bunkering-purge'?'user-confirmed':id==='bunkering'?'handbook-text':id==='ship-inerting'?'wpf-gate':id==='shore-discharge'?'old-web-candidate':'wpf-gate';return Object.freeze({processId:id,devices:state.devices,evidence,scoreEligible:false,physicalFlow:false,stages:id?evaluateProcedure(id,id,state.devices,state.inventory,state.pressure):null,branches:Object.freeze(branches),edges:Object.freeze(edges),completion:'unconfirmed',preserveFillIsNotPhysicalResidue:true})
}