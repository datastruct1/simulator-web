import sceneEquipment from './sceneEquipmentIds.json'
import legacy from './legacyNames.json'
import {processes} from './processes'
import {branchEquipment,sceneEquipmentIds} from './auxiliaryBranches'
export type Equipment=Readonly<{id:string;businessId:string;legacyName:string|null;kind:'pump'|'hose'|'valve'|'unknown';identityStatus:'provisional'}>
const names=legacy as Record<string,string>
/** Stable mechanical namespace; functional naming is not guessed where source evidence is incomplete. */
export const equipment:readonly Equipment[]=Object.freeze([...new Set([...processes.flatMap(p=>p.stages.flatMap(s=>s.equipment)),...processes.flatMap(p=>branchEquipment(p.id)),...processes.flatMap(p=>sceneEquipmentIds(p.id)),...sceneEquipment,'Rg001','Rg002','Rg003','T101','Engine01','Engine02'])].sort().map(businessId=>Object.freeze({id:`device.tag.${businessId.toLowerCase()}`,businessId,legacyName:names[businessId]??null,kind:(businessId==='T101'||businessId==='FuelStation'||businessId==='ShoreTank'||/^Pm|^Do/.test(businessId)?'unknown':/^P\d+$/.test(businessId)?'pump':/^Rg\d+$/.test(businessId)?'hose':/^[VMDHCR]\d+$/.test(businessId)?'valve':'unknown') as Equipment['kind'],identityStatus:'provisional' as const})))