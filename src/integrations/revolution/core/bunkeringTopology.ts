import {resolveTopology,type Node,type Edge,type Topology,type EdgeResult} from './topology'
export type FlowId='bunkering'|'bunkering-purge'
export const inletTags={bunkering:['V1002','M1004','M1003','M1002','Rg002','M1602','V1602','M1102'],'bunkering-purge':['V1701','C1701','V1702','H1710','H1242','H1243','V1609','D1604','M1602','V1602','M1102']} as const
export const ventTags=['M1101','V1601','M1601','Rg001','M1001','M1006','V1001'] as const
export const inletEnd=(id:FlowId)=>`${id}.pipe.tank-in`
export const ventEnd=(id:FlowId)=>`${id}.pipe.gas-boundary`
function branch(id:FlowId,side:'inlet'|'vent',source:string,sink:string,tags:readonly string[],medium:string,driven:boolean):Topology {
 const nodes:Node[]=[{id:source,kind:'source',ports:['out'],medium,driven},...tags.map((tag):Node=>({id:`${id}.${side}.${tag.toLowerCase()}`,kind:tag.startsWith('Rg')?'hose':'valve',businessId:tag,ports:['in','out'],routes:[{from:'in',to:'out'}]})),{id:sink,kind:'sink',ports:['in']}]
 const edges:Edge[]=nodes.slice(0,-1).map((n,i)=>({id:i===nodes.length-2?(side==='inlet'?inletEnd(id):ventEnd(id)):`${id}.pipe.${side}.${i+1}`,from:{node:n.id,port:'out'},to:{node:nodes[i+1]!.id,port:'in'},medium}))
 return {schemaVersion:1,nodes,edges}
}
// These are dedicated simulation boundaries, not a claim about a physical discharge outlet.
export function inlet(id:FlowId,drive:boolean){return branch(id,'inlet',`${id}.${id==='bunkering'?'methanol':'nitrogen'}-source`,`${id}.t101-in`,inletTags[id],id==='bunkering'?'methanol':'nitrogen',drive)}
export function vent(id:FlowId,drive:boolean){return branch(id,'vent',`${id}.t101-vent-source`,`${id}.vent-visual-boundary`,ventTags,'nitrogen',drive)}
const empty:EdgeResult=Object.freeze({media:Object.freeze([]),filled:false,flowing:false,conflict:false})
function unfilled(t:Topology){return Object.fromEntries(t.edges.map(e=>[e.id,empty]))}
export function resolveBunkering(id:FlowId,devices:Readonly<Record<string,boolean>>,inventory:Readonly<Record<string,boolean>>,sourceOn:boolean,running:boolean){
 const feed=inlet(id,sourceOn)
 const rawIncoming=resolveTopology(feed,devices);const incoming=sourceOn?(running?rawIncoming:Object.fromEntries(Object.entries(rawIncoming).map(([id,v])=>[id,Object.freeze({...v,flowing:false})]))):unfilled(feed)
 // Explicit inventory alone is insufficient: both processes also need live arrival at the tank inlet.
 const gasAvailable=inventory.T101===true
 const gas=vent(id,gasAvailable&&incoming[inletEnd(id)]?.filled===true)
 const rawOutgoing=gasAvailable?resolveTopology(gas,devices):unfilled(gas);const outgoing=running?rawOutgoing:Object.fromEntries(Object.entries(rawOutgoing).map(([id,v])=>[id,Object.freeze({...v,flowing:false})]))
 return Object.freeze({...incoming,...outgoing})
}
