import {processes} from './processes'
/** Handbook device groups only: checks readiness, never infers topology or completion. */
export function operationConditions(processId:'bunkering'|'bunkering-purge',devices:Readonly<Record<string,boolean>>,running:boolean){
 const process=processes.find(p=>p.id===processId)!;const missing=process.stages.flatMap(s=>s.equipment).filter(id=>devices[id]!==true)
 return Object.freeze({ready:running&&missing.length===0,missing:Object.freeze(missing),medium:process.medium})
}