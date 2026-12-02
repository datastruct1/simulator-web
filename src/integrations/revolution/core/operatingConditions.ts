import { BUILTIN_CONDITIONS, type BuiltinCondition } from './builtinConditions'
import { dispatch, equipmentIds, type Runtime } from './runtime'
import { processes } from './processes'
/** Evidence-preserving import. Raw files remain the authoritative source. */
export type ConditionRole = 'initial' | 'pre-inerting' | 'post-inerting' | 'process'
export type OxygenUnit = 'fraction' | 'percent' | 'unknown'
export type ConditionDiagnostic = Readonly<{code:string; name?:string; detail:string}>
export type OperatingCondition = Readonly<{
  schemaVersion:1; name:string; role:ConditionRole; source:Readonly<{file:string;sha256:string}>;
  devices:Readonly<Record<string,boolean>>;
  valveDegrees:Readonly<Record<string,number>>;
  sensors:Readonly<Record<string,Readonly<{rawValue:number;rawUnit:'unknown';normalizedPercent:number|null;unit:OxygenUnit}>>>;
  diagnostics:readonly ConditionDiagnostic[]
}>
type RecordItem = {Name?:unknown; Doubles?:Record<string,unknown>; Booleans?:Record<string,unknown>}
export function importOperatingCondition(input:unknown, options:{name:string;role:ConditionRole;file:string;sha256:string; equipmentIds:ReadonlySet<string>;oxygenUnits?:Readonly<Record<string,OxygenUnit>>}):OperatingCondition {
 const records=(input as {Zeros?:unknown})?.Zeros
 if (!Array.isArray(records)) throw Error('Invalid condition: Zeros must be an array')
 const devices:Record<string,boolean>={}, valveDegrees:Record<string,number>={}, sensors:Record<string,{rawValue:number;rawUnit:'unknown';normalizedPercent:number|null;unit:OxygenUnit}>={}, diagnostics:ConditionDiagnostic[]=[]
 const seen=new Set<string>()
 for (const raw of records as RecordItem[]) {
  if (!raw||typeof raw.Name!=='string'||!raw.Name) {diagnostics.push({code:'missing-name',detail:'记录缺少 Name'});continue}
  const name=raw.Name
  if(seen.has(name)){diagnostics.push({code:'duplicate-name',name,detail:'同名记录重复，不能静默覆盖'});continue} seen.add(name)
  const d=raw.Doubles??{}, b=raw.Booleans??{}
  if(typeof d.SystemOperateValue==='number' && Number.isFinite(d.SystemOperateValue)) {
   const oxygen=/^Do(101|201|202|203)$/.test(name)
   const unit:OxygenUnit=oxygen?(options.oxygenUnits?.[name]??'unknown'):'unknown'
   const normalizedPercent=oxygen?(unit==='fraction'?d.SystemOperateValue*100:unit==='percent'?d.SystemOperateValue:null):null
   sensors[name]={rawValue:d.SystemOperateValue,rawUnit:'unknown',normalizedPercent,unit}
   if(oxygen&&unit==='unknown') diagnostics.push({code:'unknown-oxygen-unit',name,detail:'原始氧浓度单位未确认；配置 fraction 或 percent 后才可归一化'})
   continue
  }
  if(!options.equipmentIds.has(name)) diagnostics.push({code:'unmapped-device',name,detail:'core equipment catalog missing this id'})
  const a=d.ValveDegree, c=d.SystemOperateValveDegree
  if(typeof a==='number'&&typeof c==='number'&&a!==c){diagnostics.push({code:'conflicting-valve-degree',name,detail:'ValveDegree 与 SystemOperateValveDegree 不一致'});continue}
  const degree=typeof c==='number'?c:a
  if(typeof degree==='number'&&Number.isFinite(degree)&&degree>=0&&degree<=100){valveDegrees[name]=degree;devices[name]=degree>0;continue}
  const candidates=[b.IsPowerOn,b.SystemOperateIsPowerOn,b.IsStart,b.SystemOperateIsStart].filter((v):v is boolean=>typeof v==='boolean')
  if(candidates.length&&candidates.some(x=>x!==candidates[0])) {diagnostics.push({code:'conflicting-device-state',name,detail:'设备运行字段互相冲突'});continue}
  if(candidates.length){devices[name]=candidates[0]!;continue}
  diagnostics.push({code:'missing-device-state',name,detail:'没有可确认的开关或开度字段'})
 }
 return {schemaVersion:1,name:options.name,role:options.role,source:{file:options.file,sha256:options.sha256},devices,valveDegrees,sensors,diagnostics}
}
/** Input readings must be normalized percent V/V. Missing values are never success. */
export function inertingComplete(flowId:string, readings:Readonly<Record<string,number|null|undefined>>):Readonly<{probe:string;value:number|null;completed:boolean;referenceDo101:number|null}> {
 if(flowId!=='ship-inerting'&&flowId!=='shore-inerting') throw Error('Not an inerting flow')
 const probe=flowId==='ship-inerting'?'Do201':'Do202';const v=readings[probe];const ref=readings.Do101
 return {probe,value:typeof v==='number'&&Number.isFinite(v)?v:null,completed:typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<3,referenceDo101:typeof ref==='number'&&Number.isFinite(ref)?ref:null}
}

export const inertingCompletion=inertingComplete

/** Backend-equivalent in-process directory; raw source is retained in each condition data. */
export function listOperatingConditions() { return BUILTIN_CONDITIONS.map(({data,...meta})=>meta) }
export function methanolSupplyBranches() { return Object.freeze([{id:'supply-branch-1', source:'甲醇供应1.json', pump:'P101'}, {id:'supply-branch-2',source:'甲醇供应2.json',pump:'P102'}] as const) }
/** Explicit condition selection; snapshots do not define pipe topology. */
export const PROCESS_CONDITION_IDS:Readonly<Record<string,string>>=Object.freeze({'recovery-waste':'废液回收','supply-aux':'备机.json'})
export function conditionForProcess(processId:string):BuiltinCondition|null {const id=PROCESS_CONDITION_IDS[processId];return id?getOperatingCondition(id):null}
export const RECOVERY_TOPOLOGY_EVIDENCE='WPF 废液回收.json contains device state only; it does not define pipe topology. Existing recovery topology is retained with separate evidence status.'

export function getOperatingCondition(id:string) { return BUILTIN_CONDITIONS.find(x=>x.id===id) ?? null }

/** Apply one explicit condition as a preset start. Unknown/missing devices are diagnostics, never inferred. */
export function applyCondition(state:Runtime, processId:string, condition:OperatingCondition):Readonly<{state:Runtime;diagnostics:readonly ConditionDiagnostic[]}> {
 if(state.activeProcess) throw Error('Stop active process before applying a condition')
 const process=processes.find(x=>x.id===processId)
 if(!process) throw Error(`Unknown process: ${processId}`)
 const diagnostics=[...condition.diagnostics]
 const required=new Set(process.stages.flatMap(stage=>stage.equipment))
 for(const id of required) if(condition.devices[id]===undefined) diagnostics.push({code:'missing-device-state',name:id,detail:`工况 ${condition.name} 未提供流程设备状态`})
 const preset:Record<string,boolean>={}
 for(const [id,value] of Object.entries(condition.devices)) {
  if(!equipmentIds.has(id)){diagnostics.push({code:'unmapped-core-device',name:id,detail:'位号不在核心设备注册表，未应用'});continue}
  preset[id]=value
 }
 const next=dispatch(state,{type:'start',processId,statePolicy:'preset',preset})
 return {state:next,diagnostics:Object.freeze(diagnostics)}
}
