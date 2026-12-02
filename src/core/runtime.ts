import sceneSwitchIds from './sceneSwitchIds.json'
import {INITIAL_STATIC_MEASUREMENTS,keepMeasurements,type StaticMeasurements} from './staticMeasurements'


import {branchEquipment,sceneEquipmentIds} from './auxiliaryBranches'

import {advanceSensors,initialSensors,type InertingSnapshot} from './simulationData'

import {applyManualProcedureEvent,initialManualProcedure,type ManualProcedureState} from './manualProcedure'

import {shipInertingStatus} from './shipInerting'

import {resolveShore} from './shoreProcess'

import { processes } from './processes'

/** Separate equipment registry: membership is not inferred from a currently selected stage. */

export const equipmentIds:ReadonlySet<string>=new Set([...sceneSwitchIds,...processes.flatMap(p=>p.stages.flatMap(s=>s.equipment)),...processes.flatMap(p=>branchEquipment(p.id)), 'Rg001','Rg002','Rg003','T101','Engine01','Engine02','C1201','D1202','P102','V1232','M1302','V1202','C1201','H1423','H1231','H1230','V1605'])

export type Command = Readonly<{type:'start';processId:string;statePolicy:'preserve'|'reset'|'preset';preset?:Readonly<Record<string,boolean>>}> | Readonly<{type:'device';businessId:string;active:boolean;origin:'manual'|'demo'|'free-manual'}> | Readonly<{type:'pressure';active:boolean}> | Readonly<{type:'inventory';businessId:string;present:boolean}> | Readonly<{type:'tick';deltaSeconds:number}> | Readonly<{type:'stop'}>

export type Event = Readonly<{seq:number;type:'started';processId:string;statePolicy:'preserve'|'reset'|'preset';preset?:Readonly<Record<string,boolean>>}> | Readonly<{seq:number;type:'device-changed';businessId:string;active:boolean;origin:'manual'|'demo'|'free-manual'}> | Readonly<{seq:number;type:'pressure-changed';active:boolean}> | Readonly<{seq:number;type:'inventory-changed';businessId:string;present:boolean}> | Readonly<{seq:number;type:'tick';deltaSeconds:number}> | Readonly<{seq:number;type:'stopped'}>

export type Runtime = Readonly<{activeProcess:string|null;pressure:boolean;devices:Readonly<Record<string,boolean>>;inventory:Readonly<Record<string,boolean>>;sensors:InertingSnapshot;measurements:StaticMeasurements;procedureState:ManualProcedureState|null;events:readonly Event[]}>

const freeze=(activeProcess:string|null,pressure:boolean,devices:Record<string,boolean>,inventory:Record<string,boolean>,sensors:InertingSnapshot,measurements:StaticMeasurements,procedureState:ManualProcedureState|null,events:Event[]):Runtime=>Object.freeze({activeProcess,pressure,devices:Object.freeze(devices),inventory:Object.freeze(inventory),sensors,measurements,procedureState,events:Object.freeze(events.map(e=>Object.freeze(e.type==='started'&&e.preset?{...e,preset:Object.freeze({...e.preset})}:{...e})))})

export const initialRuntime=():Runtime=>freeze(null,false,{}, {},initialSensors(),INITIAL_STATIC_MEASUREMENTS,null,[])

export function isDeviceAllowedForProcess(processId:string,businessId:string):boolean {
 const flow=processes.find(p=>p.id===processId)
 return Boolean(flow?.stages.some(stage=>stage.equipment.includes(businessId))||branchEquipment(processId).includes(businessId)||sceneEquipmentIds(processId).includes(businessId)||['Rg001','Rg002','Rg003','T101','Engine01','Engine02','P101','P102','C1201'].includes(businessId))
}

export function dispatch(state:Runtime,command:Command):Runtime {

 const seq=state.events.length+1; let event:Event

 if(command.type==='start'){if(state.activeProcess)throw Error('Stop active process before starting another');if(!processes.some(p=>p.id===command.processId))throw Error('Unknown process');if(command.processId==='manual')throw Error('Manual mode has no process topology');if(command.statePolicy!=='preserve'&&command.statePolicy!=='reset'&&command.statePolicy!=='preset')throw Error('Explicit state policy required');if(command.statePolicy==='preset'&&(!command.preset||Object.entries(command.preset).some(([k,v])=>!equipmentIds.has(k)||typeof v!=='boolean')))throw Error('Invalid preset');if(command.statePolicy!=='preset'&&command.preset!==undefined)throw Error('Unexpected preset');event=command.statePolicy==='preset'?{seq,type:'started',processId:command.processId,statePolicy:'preset',preset:Object.freeze({...command.preset})}:{seq,type:'started',processId:command.processId,statePolicy:command.statePolicy}}

 else if(command.type==='device'){const allowed=command.origin==='free-manual'||(state.activeProcess!==null&&(command.origin==='manual'||command.origin==='demo'&&isDeviceAllowedForProcess(state.activeProcess,command.businessId)));if(typeof command.active!=='boolean'||!['manual','demo','free-manual'].includes(command.origin)||!equipmentIds.has(command.businessId)||!allowed)throw Error('Invalid device command for process');event={seq,type:'device-changed',businessId:command.businessId,active:command.active,origin:command.origin}}

 else if(command.type==='pressure'){if(!state.activeProcess||typeof command.active!=='boolean')throw Error('Invalid pressure command');event={seq,type:'pressure-changed',active:command.active}}

 else if(command.type==='inventory'){if(!state.activeProcess||command.businessId!=='T101'||typeof command.present!=='boolean')throw Error('Invalid inventory command');event={seq,type:'inventory-changed',businessId:command.businessId,present:command.present}}

 else if(command.type==='tick'){if(!state.activeProcess||typeof command.deltaSeconds!=='number'||!Number.isFinite(command.deltaSeconds)||command.deltaSeconds<0||command.deltaSeconds>3600)throw Error('Invalid tick');event={seq,type:'tick',deltaSeconds:command.deltaSeconds}}

 else if(command.type==='stop'){if(!state.activeProcess)throw Error('No active process');event={seq,type:'stopped'}}

 else throw Error('Invalid command')

 return apply(state,event)

}

function apply(state:Runtime,event:Event):Runtime {if(event.seq!==state.events.length+1)throw Error('Invalid sequence');return freeze(event.type==='started'?event.processId:event.type==='stopped'?null:state.activeProcess,event.type==='pressure-changed'?event.active:event.type==='stopped'?false:state.pressure,event.type==='device-changed'?{...state.devices,[event.businessId]:event.active}:event.type==='started'&&event.statePolicy==='reset'?{}:event.type==='started'&&event.statePolicy==='preset'?{...event.preset}:{...state.devices},event.type==='inventory-changed'?{...state.inventory,[event.businessId]:event.present}:event.type==='started'&&event.statePolicy!=='preserve'?{}:{...state.inventory},event.type==='tick'?advanceSensors(state.sensors,state.activeProcess,state.devices,state.inventory,state.pressure,event.deltaSeconds):event.type==='started'&&event.statePolicy!=='preserve'?initialSensors():state.sensors,event.type==='started'&&event.statePolicy!=='preserve'?INITIAL_STATIC_MEASUREMENTS:keepMeasurements(state.measurements),event.type==='started'?initialManualProcedure(event.processId):event.type==='device-changed'&&event.origin==='manual'&&state.procedureState?applyManualProcedureEvent(state.procedureState,event.businessId,event.active):event.type==='stopped'?null:state.procedureState,[...state.events,event])}

export function replay(events:readonly Event[]):Runtime {if(!Array.isArray(events))throw Error('Invalid event list');let state=initialRuntime();for(const raw of events as readonly unknown[]){if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid event');const e=raw as Record<string,unknown>;if(e.seq!==state.events.length+1)throw Error('Invalid sequence');let command:Command;if(e.type==='started'&&typeof e.processId==='string'&&(e.statePolicy==='preserve'||e.statePolicy==='reset'||e.statePolicy==='preset')&&(Object.keys(e).length===4||e.statePolicy==='preset'&&Object.keys(e).length===5))command={type:'start',processId:e.processId,statePolicy:e.statePolicy,preset:e.statePolicy==='preset'?e.preset as Readonly<Record<string,boolean>>:undefined};else if(e.type==='inventory-changed'&&e.businessId==='T101'&&typeof e.present==='boolean'&&Object.keys(e).length===4)command={type:'inventory',businessId:e.businessId,present:e.present};else if(e.type==='pressure-changed'&&typeof e.active==='boolean'&&Object.keys(e).length===3)command={type:'pressure',active:e.active};else if(e.type==='tick'&&typeof e.deltaSeconds==='number'&&Number.isFinite(e.deltaSeconds)&&Object.keys(e).length===3)command={type:'tick',deltaSeconds:e.deltaSeconds};else if(e.type==='stopped'&&Object.keys(e).length===2)command={type:'stop'};else if(e.type==='device-changed'&&typeof e.businessId==='string'&&typeof e.active==='boolean'&&(e.origin==='manual'||e.origin==='demo'||e.origin==='free-manual')&&Object.keys(e).length===5)command={type:'device',businessId:e.businessId,active:e.active,origin:e.origin};else throw Error('Invalid event');state=dispatch(state,command)}return state}