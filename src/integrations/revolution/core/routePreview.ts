import {shoreTopology,resolveShore} from './shoreProcess'
import {inlet,vent,resolveBunkering,inletEnd,ventEnd,type FlowId} from './bunkeringTopology'
import {branches,processBranches} from './auxiliaryBranches'
import type {Runtime} from './runtime'
import {validateTopology,type Topology} from './topology'
export type RoutePreview=Readonly<{id:string;name:string;nodes:readonly string[];medium:string;confidence:'confirmed'|'reference';status:'not-running'|'blocked'|'flowing';requirements:readonly string[];confirmedSegment?:readonly string[];logicalDevices?:readonly string[];pumpState?:'running'|'stopped'}>
const label=(id:string):string=>{
 const node=id.split('.').at(-1)??id
 const map:Record<string,string>={'pressure-source':'氮气压力源','split':'分流节点','gas':'气相可视边界','liquid':'液相可视边界','methanol-source':'甲醇供应源','nitrogen-source':'氮气供应源','t101-in':'T101','t101-vent-source':'T101','vent-visual-boundary':'气相可视边界'}
 return map[node]??(/^(v|m|rg|h|d|c|p)\d+$/i.test(node)?node.replace(/^rg/i,'Rg').replace(/^[v m h d c p]/i,x=>x.toUpperCase()):id)
}
/** A route must use existing, directed, port-compatible graph edges; no dropped edges or invented joins. */
export function chain(t:Topology,edgeIds:readonly string[],extraNodes:readonly string[]=[]):string[]{
 if(!edgeIds.length||new Set(edgeIds).size!==edgeIds.length||validateTopology(t).length) return []
 const byId=new Map(t.nodes.map(n=>[n.id,n]));const byEdge=new Map(t.edges.map(e=>[e.id,e]));const edges=edgeIds.map(id=>byEdge.get(id))
 if(edges.some(e=>!e))return []
 for(let i=1;i<edges.length;i++){
  const left=edges[i-1]!,right=edges[i]!;if(left.to.node!==right.from.node)return []
  const node=byId.get(left.to.node);if(!node)return []
  if(left.to.port!==right.from.port&&!node.routes?.some(r=>r.from===left.to.port&&r.to===right.from.port))return []
 }
 return [edges[0]!.from.node,...extraNodes.map(tag=>`auxiliary.${tag}`),...edges.map(e=>e!.to.node)].map(id=>{const n=byId.get(id)!;return n.businessId??label(id)})
}
const mk=(id:string,name:string,nodes:string[],medium:string,confidence:RoutePreview['confidence'],flow:boolean,active:boolean,requirements:readonly string[]=[]):RoutePreview=>({id,name,nodes,medium,confidence,status:!active?'not-running':flow?'flowing':'blocked',requirements})
export function routePreviews(id:string,state:Runtime):readonly RoutePreview[]{
 const active=state.activeProcess===id
 if(id==='shore-inerting'){
  const t=shoreTopology(state.pressure),r=resolveShore(state.devices,state.pressure,active);const common=['source-v1004','v1004-m1005','m1005-split']
  return ([['gas','气相支路',['split-m1001','m1001-rg001','rg001-v1603','v1603-boundary']],['liquid','液相支路',['split-m1002','m1002-rg002','rg002-v1604','v1604-boundary']]] as const).map(([key,name,part])=>{const edges=[...common,...part].map(x=>`shore.pipe.${x}`);const nodes=chain(t,edges);const confirmed=chain(t,part.slice(1,3).map(x=>`shore.pipe.${x}`));return nodes.length&&confirmed.length?{...mk(key,name,nodes,'氮气','reference',r[edges.at(-1)!]?.flowing===true,active),confirmedSegment:confirmed}:null}).filter((x):x is NonNullable<typeof x>=>x!==null)
 }
 if(id==='bunkering'||id==='bunkering-purge'){
  const flow=id as FlowId;const inletGraph=inlet(flow,state.pressure),ventGraph=vent(flow,state.pressure),r=resolveBunkering(flow,state.devices,state.inventory,state.pressure,active)
  return [mk('inlet',id==='bunkering'?'甲醇进罐':'氮气进罐',chain(inletGraph,inletGraph.edges.map(e=>e.id)),id==='bunkering'?'甲醇':'氮气','reference',r[inletEnd(flow)]?.flowing===true,active),mk('vent','T101 气相回路',chain(ventGraph,ventGraph.edges.map(e=>e.id)),'氮气','reference',r[ventEnd(flow)]?.flowing===true,active,['T101 甲醇库存','进罐通路'])].filter(route=>route.nodes.length>0)
 }
 if(id==='recovery-waste'){
  const active=state.activeProcess===id
  const required=['V1501','D1501','H1503','V1403','C1701','V1701','V1402','H1710','V1605','V1702','V1404','H1242','V1502','D1502','P201','P202']
  const missing=required.filter(tag=>state.devices[tag]!==true)
  return [mk('recovery.waste.all','废液回收（WPF 废液回收设备组）',[],'waste-liquid','reference',false,active,[
   '初始设备状态：WPF 废液回收.json',
   '管线拓扑无 WPF 证据；当前拓扑为候选，不根据开阀推断管路',
   ...missing.map(tag=>`未就绪：${tag}`),
  ])]
 }
 const selected=branches[id]??[]
 return selected.map(b=>{
  const r=processBranches(id,state.devices,state.pressure,{running:active}).find(x=>x.id===b.id)
  const nodes=b.inlets?.length&&b.outlets?.length
   ?[b.sourceLabel,`${b.inlets.join(' ∥ ')}（进主路）`,'主路',`${b.outlets.join(' ∥ ')}（出主路）`,b.sinkLabel]
   :[b.sourceLabel,...b.valves,...(b.via??[]),b.sinkLabel]
  const requirements: string[]=[
   ...(b.primary?.length?[`主路前置：${b.primary.join(' → ')}（持续保持）`]:[]),
   ...(b.pump&&!b.valves.includes(b.pump)&&b.primary?.length?[`副路泵：${b.pump}（必需；停止副路即停止）`]:[]),
   ...(b.pump&&!b.valves.includes(b.pump)&&!b.primary?.length?[`驱动设备：${b.pump}（位置未确认）`]:[]),
   ...(b.pump&&b.valves.includes(b.pump)?[`驱动设备：${b.pump}（已列入用户确认序列；管口位置未确认）`]:[]),
   ...(b.mustClose?.length?[`必须关闭：${b.mustClose.join('、')}`]:[]),
   ...(b.mergeAt?[`汇合点：${b.mergeAt}（两泵支路共用至 T102）`]:[]),
   ...(b.via?.length?[`经 ${b.via.join('、')}（端口待核）`]:[])
  ]
  const route=mk(b.id,b.name,nodes,b.medium,'reference',r?.flowing===true,active,requirements,)
  return id==='recovery-waste'?{...route,logicalDevices:b.valves}:route
 })
}