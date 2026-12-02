export type ProcedureView=Readonly<{processId:string;active:boolean;stages:readonly Readonly<{name:string;ready:boolean;missing:readonly string[]}>[];activeStage:number|null;complete:false;medium:string;completion:'unconfirmed'}>
import {processes,type Stage} from './processes'
import {processBranches} from './auxiliaryBranches'
import {resolveShore} from './shoreProcess'
import {resolveBunkering,inletTags,ventTags} from './bunkeringTopology'
import {shipInertingStatus,shipInertingValves} from './shipInerting'
function stageReady(stage:Stage,devices:Readonly<Record<string,boolean>>){return stage.equipment.filter(id=>devices[id]!==true)}
export function evaluateProcedure(processId:string,activeProcess:string|null,devices:Readonly<Record<string,boolean>>,inventory:Readonly<Record<string,boolean>>,pressure:boolean):ProcedureView{
 const def=processes.find(p=>p.id===processId);if(!def)throw Error('Unknown process')
 const active=activeProcess===processId
 let stages:{name:string;missing:readonly string[]}[]=def.stages.map(stage=>({name:stage.name,missing:stageReady(stage,devices)}))
 if(processId==='ship-inerting'){
  stages=[{name:'氮气通路',missing:shipInertingStatus(devices,pressure,active).missing}]
 }
 if(processId==='shore-inerting'){
  const r=resolveShore(devices,pressure,active)
  stages=[{name:'共用上游',missing:['V1004','M1005'].filter(x=>devices[x]!==true)},{name:'气相支路',missing:['V1004','M1005','M1001','Rg001','V1603'].filter(x=>devices[x]!==true||!pressure||!active)},{name:'液相支路',missing:['V1004','M1005','M1002','Rg002','V1604'].filter(x=>devices[x]!==true||!pressure||!active)}]
  void r
 }
 if(processId==='bunkering'||processId==='bunkering-purge'){
  const required=inletTags[processId];const inletMissing=required.filter(x=>devices[x]!==true||!pressure||!active)
  const ventMissing=processId==='bunkering-purge'?ventTags.filter(x=>devices[x]!==true||!pressure||!active||!inventory.T101):[]
  stages=[{name:processId==='bunkering'?'甲醇进罐路径':'介质入口路径',missing:inletMissing},{name:'气相回路',missing:ventMissing}]
 }
 if(['supply-aux','supply-main','supply-purge','recovery-waste','shore-discharge','heating','cooling'].includes(processId)){
  if(processId==='recovery-waste'){
   const required=['V1501','D1501','H1503','V1403','C1701','V1701','V1402','H1710','V1605','V1702','V1404','H1242','V1502','D1502','P201','P202']
   stages=[{name:'WPF 废液回收设备组',missing:[...required.filter(id=>devices[id]!==true),...(pressure&&active?[]:['压力/流程未激活'])]}]
  } else {
   const branches=processBranches(processId,devices,pressure&&active)
   stages=branches.map(b=>({name:b.name,missing:b.flowing?[]:['路径阀门/驱动/介质源']}))
  }
 }
 let activeStage:number|null=null
 if(active&&def.stages.some(s=>s.order==='sequence')){activeStage=stages.findIndex(s=>s.missing.length>0);if(activeStage<0)activeStage=null}
 return Object.freeze({processId,active,stages:Object.freeze(stages.map(s=>Object.freeze({name:s.name,ready:s.missing.length===0,missing:Object.freeze(s.missing)}))),activeStage,complete:false,medium:def.medium,completion:'unconfirmed'})
}