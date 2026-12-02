import {initialOxygen,nextOxygen,type OxygenReading} from './oxygen'
export type InertingSnapshot=Readonly<Record<'Do201'|'Do202'|'Do203',OxygenReading>>
export function initialSensors():InertingSnapshot{return Object.freeze({Do201:initialOxygen('Do201'),Do202:initialOxygen('Do202'),Do203:initialOxygen('Do203')})}
export function advanceSensors(s:InertingSnapshot,processId:string|null,devices:Readonly<Record<string,boolean>>,inventory:Readonly<Record<string,boolean>>,pressure:boolean,dt:number):InertingSnapshot {
 if(!Number.isFinite(dt)||dt<0||dt>3600)throw new RangeError('Invalid tick duration')
 const shipPath=processId==='ship-inerting'&&pressure&&['V1701','V1702','C1701','H1710','H1242','H1243','V1609','D1604','M1602','V1602','M1102'].every(x=>devices[x]===true)
 const shoreShared=processId==='shore-inerting'&&pressure&&['V1004','M1005'].every(x=>devices[x]===true)
 const shoreGas=shoreShared&&['M1001','Rg001','V1603'].every(x=>devices[x]===true)
 const active={Do201:shipPath,Do202:shoreGas,Do203:false}
 return Object.freeze(Object.fromEntries((['Do201','Do202','Do203'] as const).map(id=>[id,nextOxygen(s[id],active[id],false,dt,.03)])) as unknown as InertingSnapshot)
}import {processes} from './processes'
export function procedureReadiness(processId:string,devices:Readonly<Record<string,boolean>>):Readonly<{ready:boolean;missing:readonly string[];ordered:boolean}>{const definition=processes.find(p=>p.id===processId);if(!definition)throw Error('Unknown process');const missing=[...new Set(definition.stages.flatMap(s=>s.equipment).filter(x=>devices[x]!==true))];return Object.freeze({ready:missing.length===0,missing:Object.freeze(missing),ordered:definition.stages.some(s=>s.order==='sequence')})}
