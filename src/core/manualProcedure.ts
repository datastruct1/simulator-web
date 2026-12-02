import {processes} from './processes'
export type ManualProcedureState=Readonly<{processId:string;step:number;lastBusinessId:string|null;violations:readonly string[];complete:false}>
export function initialManualProcedure(processId:string):ManualProcedureState{if(!processes.some(p=>p.id===processId))throw Error('Unknown process');return Object.freeze({processId,step:0,lastBusinessId:null,violations:Object.freeze([]),complete:false})}
export function applyManualProcedureEvent(state:ManualProcedureState,businessId:string,active:boolean):ManualProcedureState {
 const def=processes.find(p=>p.id===state.processId)!;const sequential=def.stages.filter(s=>s.order==='sequence').flatMap(s=>s.equipment);const violations=[...state.violations];if(active&&sequential.includes(businessId)){const expected=sequential[state.step];if(businessId!==expected)violations.push(`expected ${expected??'none'}, got ${businessId}`)}
 const step=active&&sequential[state.step]===businessId?state.step+1:state.step
 return Object.freeze({processId:state.processId,step,lastBusinessId:businessId,violations:Object.freeze(violations),complete:false})
}