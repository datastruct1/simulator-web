import {processBranches} from './auxiliaryBranches'
import {resolveBunkering,inletEnd,ventEnd,type FlowId as BunkeringFlow} from './bunkeringTopology'
import {resolveShore} from './shoreProcess'
import {evaluateProcedure} from './procedure'
import {tickInertingReadings,type InertingReadings,initialInertingReadings} from './inertingRuntime'
import type {Runtime} from './runtime'
export type SimulationFrame=Readonly<{processId:string|null;procedure:ReturnType<typeof evaluateProcedure>|null;edges:Readonly<Record<string,unknown>>;oxygen:InertingReadings;inventory:Runtime['inventory'];pressure:boolean}>
/** Pure event-snapshot projection: does not mutate runtime or infer process completion. */
export function projectRuntime(state:Runtime,previous:InertingReadings=initialInertingReadings(),deltaSeconds=0,completed=false):SimulationFrame {
 const id=state.activeProcess;const oxygen=tickInertingReadings(previous,id,deltaSeconds,.03,completed);let edges:Record<string,unknown>={}
 if(id==='shore-inerting')edges=resolveShore(state.devices,state.pressure,true)
 else if(id==='bunkering'||id==='bunkering-purge')edges=resolveBunkering(id as BunkeringFlow,state.devices,state.inventory,state.pressure,true)
 else if(id)edges=Object.fromEntries(processBranches(id,state.devices,state.pressure).flatMap(b=>Object.entries(b.segments??{})))
 return Object.freeze({processId:id,procedure:id?evaluateProcedure(id,id,state.devices,state.inventory,state.pressure):null,edges:Object.freeze(edges),oxygen,inventory:state.inventory,pressure:state.pressure})
}
export function segmentStatus(frame:SimulationFrame,edgeId:string):'flowing'|'filled'|'blocked'{const edge=frame.edges[edgeId] as {flowing?:boolean;filled?:boolean}|undefined;return edge?.flowing?'flowing':edge?.filled?'filled':'blocked'}