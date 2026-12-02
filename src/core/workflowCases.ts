import {processes} from '../core/processes'
import {inletTags,ventTags} from '../core/bunkeringTopology'
import {shipInertingValves} from '../core/shipInerting'
import {branchEquipment} from '../core/auxiliaryBranches'
export const workflowCases=Object.freeze(processes.map(p=>({id:p.id,medium:p.medium,ordered:p.stages.some(s=>s.order==='sequence'),sequence:Object.freeze([...new Set(p.stages.filter(s=>s.order==='sequence').flatMap(s=>s.equipment))]),devices:Object.freeze([...new Set([...p.stages.flatMap(s=>s.equipment),...branchEquipment(p.id),...(p.id==='shore-inerting'?['Rg001','Rg002']:[]),...(p.id==='bunkering-purge'?['T101']:[])])])})))