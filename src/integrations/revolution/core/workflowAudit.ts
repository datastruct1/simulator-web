import {processes} from './processes'
import {branchEquipment} from './auxiliaryBranches'
import {inletTags,ventTags} from './bunkeringTopology'
export type EvidenceLevel='user-confirmed'|'handbook-text'|'wpf-gate-only'|'old-web-candidate'|'model-self-test'
export type AuditRow=Readonly<{id:string;name:string;medium:string;userOrHandbook:readonly string[];wpfEvidence:readonly string[];deriveCoverage:readonly string[];tests:readonly string[];evidence:EvidenceLevel;completion:'unconfirmed'}>
const row=(id:string,user:string[],wpf:string[],derive:string[],tests:string[],evidence:EvidenceLevel):AuditRow=>({id,name:processes.find(p=>p.id===id)?.name??id,medium:processes.find(p=>p.id===id)?.medium??'',userOrHandbook:user,wpfEvidence:wpf,deriveCoverage:derive,tests,evidence,completion:'unconfirmed'})
export const workflowAudit:readonly AuditRow[]=Object.freeze([
 row('ship-inerting',['手册：V1701/V1702/V1609/V1602及C1701/H1710/H1242/H1243/D1604/M1602/M1102；氮气惰化'],['FlowConditionTicktock门控同设备组；GQFTick更新Do201'],['ship-inerting branch pressure+valve readiness；Do201-203定性tick'],['shipInerting、procedure、simulationFrame、allWorkflowBehavior'],'wpf-gate-only'),
 row('shore-inerting',['用户确认两独立支路：M1001-Rg001-V1603、M1002-Rg002-V1604；PPT正文V1004→V1603→V1604'],['FlowConditionTicktock要求V1004/M1005/M1001/M1002/V1603/V1604/Rg001/Rg002；Playbook还有Rg003/Do202评分'],['shore双支路独立pressure+阀/软管门控；PPT顺序违规记录'],['shoreProcess、procedure、simulationFrame、allWorkflowBehavior、runtimeProcedure'],'user-confirmed'),
 row('bunkering',['手册/PPT正文：甲醇加注端→燃料舱；手动阀与软管连接'],['WPF FlowConditionTicktock加注动画阀组及Rg001/Rg002'],['methanol inlet定性路径；T101 inventory事件可显式标记；不自动液位'],['bunkeringTopology、simulationFrame、runtimeSimulation、allWorkflowBehavior'],'handbook-text'),
 row('bunkering-purge',['用户确认氮气站经V1609→D1604入罐；T101置换气经M1101/V1601/M1601/Rg001/M1001/M1006/V1001'],['WPF动画组加注后扫气；旧Web路径辅助'],['NitSource inlet与T101 vent分源；库存/入口/阀门门控'],['bunkeringTopology、simulationFrame、runtimeSimulation、allWorkflowBehavior'],'user-confirmed'),
 row('supply-aux',['手册列备机热准备阀组；支路配对/前置冲突'],['WPF FlowCondition门控备机P101/P102候选'],['supply-aux branch candidate；仅门控'],['auxiliaryBranches、supplyProcesses、allWorkflowBehavior'],'wpf-gate-only'),
 row('supply-main',['手册主机阀组、泵/发动机；发动机位号/泵位号资料有差异'],['WPF P101/P102+Engine01/02分支门控'],['主机01/02独立候选branch，泵/发动机门控'],['auxiliaryBranches、supplyProcesses、allWorkflowBehavior'],'wpf-gate-only'),
 row('supply-purge',['手册供应后扫气分组；H1701/H1710/H1243差异未决'],['WPF主机01/02扫气组门控'],['01/02氮气候选branch，阀组门控，无残留量'],['auxiliaryBranches、supplyProcesses、allWorkflowBehavior'],'wpf-gate-only'),
 row('recovery-waste',['手册污水井/集液盘→T102，P201/P202；支路选择未完全确认'],['WPF多个P201/P202分支门控'],['四个定性分支→T102候选，泵/阀门控'],['auxiliaryBranches、auxiliaryBranches.test、allWorkflowBehavior'],'wpf-gate-only'),
 row('shore-discharge',['手册T102→岸端；P201/P202；红色残留不等于流动'],['WPF P201/P202门控及V1608/Rg003候选'],['两条定性支路→可视岸端，停流/静态策略'],['auxiliaryBranches、auxiliaryBranches.test、allWorkflowBehavior'],'wpf-gate-only'),
 row('cooling',['手册先主路循环；降温H1401/H1402/P402'],['WPF H1401/H1402/P402及P401/C1401主路门控'],['冷水branch与主路前置设备门控；无温度'],['auxiliaryBranches、auxiliaryBranches.test、allWorkflowBehavior'],'wpf-gate-only'),
 row('heating',['手册先主路循环；升温H1403-H1406/P402'],['WPF H1403-H1406/P402、C1401三通状态门控'],['热水branch及主路门控；无温度'],['auxiliaryBranches、auxiliaryBranches.test、allWorkflowBehavior'],'wpf-gate-only')
])