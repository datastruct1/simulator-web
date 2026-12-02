import {resolveTopology,type Node,type Edge} from './topology'

/**

 * One directed, candidate route. `valves` are ordered graph devices used for gating and display.

 * `inlets`/`outlets` mark parallel side-branch valves; `primary` is a precondition loop, not a downstream segment.

 * `mustClose` lists devices that must be closed for this route (absence of a requirement is not a claim about the device).

 * Pump placement follows user-confirmed logical sequences only; no physical port location is asserted.

 */

export type Branch = Readonly<{

 id:string;name:string;medium:string;sourceLabel:string;sinkLabel:string

 valves:readonly string[];pump?:string

 primary?:readonly string[];inlets?:readonly string[];outlets?:readonly string[]

 mustClose?:readonly string[];via?:readonly string[];mergeAt?:string

 evidence:'handbook'|'wpf-gate'|'old-web-candidate'|'user-confirmed';physicalFlow:false

}>

// Device order here means logical sequence given by the user/handbook, not a measured pipe route.

const nitrogen=['V1701','C1701','V1702','H1710','H1242','H1243'] as const

export const branches:Readonly<Record<string,readonly Branch[]>>={

 'ship-inerting':[{id:'ship.inlet',name:'船载惰化进罐支路',medium:'nitrogen',sourceLabel:'氮气供应',sinkLabel:'T101',valves:[...nitrogen,'V1609','D1604','M1602','V1602','M1102'],evidence:'wpf-gate',physicalFlow:false}],

 'supply-aux':[

  {id:'supply.auxiliary.p101',name:'备机 P101 支路',medium:'methanol',sourceLabel:'T101',sinkLabel:'供应管路（参考边界）',valves:['V1102','M1201','V1201','D1201','V1203','V1206','V1207','C1201'],pump:'P101',mustClose:['M1301','M1302'],evidence:'user-confirmed',physicalFlow:false},

  {id:'supply.auxiliary.p102',name:'备机 P102 支路',medium:'methanol',sourceLabel:'T101',sinkLabel:'供应管路（参考边界）',valves:['V1102','M1201','V1202','D1202','V1203','V1206','V1207','C1201'],pump:'P102',mustClose:['M1301','M1302'],evidence:'user-confirmed',physicalFlow:false}

 ],

 'supply-main':[

  {id:'supply.p101.engine01',name:'P101 → Engine01',medium:'methanol',sourceLabel:'T101',sinkLabel:'Engine01（参考边界）',valves:['V1102','M1201','V1201','D1201','V1203','V1206','V1207','V1231','M1301'],pump:'P101',evidence:'user-confirmed',physicalFlow:false},

  {id:'supply.p101.engine02',name:'P101 → Engine02',medium:'methanol',sourceLabel:'T101',sinkLabel:'Engine02（参考边界）',valves:['V1102','M1201','V1201','D1201','V1203','V1206','V1207','V1232','M1302'],pump:'P101',evidence:'user-confirmed',physicalFlow:false},

  {id:'supply.p102.engine01',name:'P102 → Engine01',medium:'methanol',sourceLabel:'T101',sinkLabel:'Engine01（参考边界）',valves:['V1102','M1201','V1202','D1202','V1203','V1206','V1207','V1231','M1301'],pump:'P102',evidence:'user-confirmed',physicalFlow:false},

  {id:'supply.p102.engine02',name:'P102 → Engine02',medium:'methanol',sourceLabel:'T101',sinkLabel:'Engine02（参考边界）',valves:['V1102','M1201','V1202','D1202','V1203','V1206','V1207','V1232','M1302'],pump:'P102',evidence:'user-confirmed',physicalFlow:false}

 ],

 'supply-purge':[

  {id:'supply-purge.engine01',name:'Engine01 扫气支路',medium:'nitrogen',sourceLabel:'氮气供应',sinkLabel:'T101（参考边界，端口待核）',valves:[...nitrogen,'H1412','D1411','H1301'],via:['Engine01'],evidence:'user-confirmed',physicalFlow:false},

  {id:'supply-purge.engine02',name:'Engine02 扫气支路',medium:'nitrogen',sourceLabel:'氮气供应',sinkLabel:'T101（参考边界，端口待核）',valves:[...nitrogen,'H1422','D1421','H1302'],via:['Engine02'],evidence:'user-confirmed',physicalFlow:false}

 ],

 'recovery-waste':[{id:'recovery.waste.wpf-state',name:'废液回收（WPF 工况设备组）',medium:'waste-liquid',sourceLabel:'WPF 废液回收.json',sinkLabel:'T102',valves:['V1501','D1501','H1503','V1403','C1701','V1701','V1402','H1710','V1605','V1702','V1404','H1242','V1502','D1502','P201','P202'],evidence:'wpf-gate',physicalFlow:false}],
 'shore-discharge':[

  {id:'discharge.p201',name:'P201 排岸支路',medium:'waste-liquid',sourceLabel:'T102',sinkLabel:'岸端',valves:['H1501','V1501','D1501','V1608','Rg003'],pump:'P201',evidence:'old-web-candidate',physicalFlow:false},

  {id:'discharge.p202',name:'P202 排岸支路',medium:'waste-liquid',sourceLabel:'T102',sinkLabel:'岸端',valves:['H1502','V1502','D1502','V1608','Rg003'],pump:'P202',evidence:'old-web-candidate',physicalFlow:false}

 ],

 cooling:[{id:'cooling.secondary',name:'冷水支路',medium:'cold-water',sourceLabel:'冷水供应',sinkLabel:'冷水支路末端',valves:['H1401','H1402'],inlets:['H1401'],outlets:['H1402'],pump:'P402',primary:['V1401','V1402','V1403','P401'],evidence:'user-confirmed',physicalFlow:false}],

 heating:[{id:'heating.secondary',name:'热水支路',medium:'hot-water',sourceLabel:'热水供应',sinkLabel:'热水支路末端',valves:['H1403','H1404','H1405','H1406'],inlets:['H1403','H1404'],outlets:['H1405','H1406'],pump:'P402',primary:['V1401','V1402','V1403','P401'],evidence:'user-confirmed',physicalFlow:false}]

}

const sceneEquipment:Readonly<Record<string,readonly string[]>>={
 'bunkering':['V1609','V1601','V1602','V1603','V1604','V1608','M1601','M1602','D1603','D1604','V1605','V1606','Pm61','Pm62','Do201','Do202','Do203','P1001','P1002'],
 'bunkering-purge':['V1609','V1601','V1602','V1603','V1604','V1608','M1601','M1602','D1603','D1604','V1605','V1606','Pm61','Pm62','Do201','Do202','Do203','P1001','P1002','FuelStation','ShoreTank','Pm63','Pm64','Rg001','Rg002','Rg003']
}
export function sceneEquipmentIds(processId:string){return [...(sceneEquipment[processId]??[])]}
export function branchEquipment(processId:string){return [...new Set((branches[processId]??[]).flatMap(b=>[...(b.pump?[b.pump]:[]),...b.valves,...(b.primary??[])]))]}

export type BranchState=Readonly<{id:string;name:string;source:string;destination:string;medium:string;evidence:Branch['evidence'];physicalFlow:false;pump?:string;mustClose?:readonly string[];mustCloseViolations:readonly string[];mergeAt?:string;segments:Readonly<Record<string,{media:readonly string[];filled:boolean;flowing:boolean;conflict:boolean}>>;flowing:boolean;filled:boolean}>


/** 支路节点/边构造（processBranches 与设备对查找共用，避免重复命名逻辑）。 */
const branchNodeId=(b:Branch,businessId:string)=>`${b.id}.${businessId}.${businessId==='M1301'?'engine01':businessId==='M1302'?'engine02':''}`
export function branchNodes(b:Branch,sourceAvailable:boolean):Node[] {
 return [{id:`${b.id}.source`,kind:'source',ports:['out'],medium:b.medium,driven:sourceAvailable},...b.valves.map((businessId):Node=>({id:branchNodeId(b,businessId),businessId,kind:businessId==='Rg003'?'hose':/^P\d+$/.test(businessId)?'pump':'valve',ports:['in','out'],routes:[{from:'in',to:'out'}]})),{id:`${b.id}.boundary`,kind:'sink',ports:['in']}]
}
export function branchEdges(b:Branch):Edge[] {
 const nodes=branchNodes(b,false)
 return nodes.slice(0,-1).map((n,i)=>({id:`${n.id}.downstream`,from:{node:n.id,port:'out'},to:{node:nodes[i+1]!.id,port:'in'},medium:b.medium}))
}
/** 边的两端设备位号；source/boundary 侧为 undefined（虚拟端点，不属于设备对证据）。 */
export function branchSegmentPairs(b:Branch):readonly {edgeId:string;fromTag:string|undefined;toTag:string|undefined}[] {
 const edges=branchEdges(b)
 const tags:(string|undefined)[]=[undefined,...b.valves,undefined]
 return edges.map((edge,index)=>Object.freeze({edgeId:edge.id,fromTag:tags[index],toTag:tags[index+1]}))
}

export function processBranches(processId:string,devices:Readonly<Record<string,boolean>>,sourceAvailable:boolean,options:{running?:boolean;preserveFillOnStop?:boolean}={}):readonly BranchState[]{

 return (branches[processId]??[]).map(b=>{

  const mustCloseViolations=(b.mustClose??[]).filter(tag=>devices[tag]===true)

  const drive=(b.pump?devices[b.pump]===true:true)&&(b.primary?.every(t=>devices[t]===true)??true)&&mustCloseViolations.length===0

  const gatesOpen=b.valves.every(tag=>devices[tag]===true)

  const nodes=branchNodes(b,sourceAvailable)

  const edges=branchEdges(b)

  const stopped=options.running===false;const closed=stopped?Object.fromEntries(b.valves.map(tag=>[tag,false])):devices;const resolved=resolveTopology({schemaVersion:1,nodes,edges},closed);const preserve=stopped&&options.preserveFillOnStop===true;const segments=sourceAvailable&&((gatesOpen&&drive&&!stopped)||preserve)?Object.fromEntries(Object.entries(resolved).map(([id,v])=>[id,Object.freeze({...v,flowing:!stopped&&v.flowing})])):Object.fromEntries(edges.map(e=>[e.id,Object.freeze({media:Object.freeze([] as string[]),filled:false,flowing:false,conflict:false})]))

  const end=segments[edges.at(-1)!.id]

  return {id:b.id,name:b.name,source:b.sourceLabel,destination:b.sinkLabel,medium:b.medium,evidence:b.evidence,physicalFlow:false as const,pump:b.pump,mustClose:b.mustClose,mustCloseViolations:Object.freeze(mustCloseViolations),mergeAt:b.mergeAt,segments,flowing:end?.flowing===true,filled:Object.values(segments).some(v=>v.filled)}

 })

}

