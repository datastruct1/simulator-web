/**
 * Versioned assessment contract.
 *
 * Layer 1 (raw evidence): wpfPlaybooks.generated.ts keeps every WPF rule verbatim, including the
 * historical thresholds that the product no longer uses.
 * Layer 2 (effective rules): this file derives the rules that scoring actually uses, marking each rule
 * with its evidence level. WPF evidence is never rewritten in place: superseded rules keep a
 * `historical` note and the raw value stays in the generated data.
 * The executor (executor.ts) is independent from both layers.
 */
import { wpfPlaybooks, wpfProblems, type WpfRule, type WpfRuleType, type WpfStep } from './wpfPlaybooks.generated'
import { equipment } from '../equipment'
import { processes } from '../processes'
import { branchEquipment } from '../auxiliaryBranches'

export type AssessmentRuleType = WpfRuleType | 'LessThanOrEqual'
export type RuleEvidence = 'wpf-playbook' | 'user-confirmed' | 'provisional'

export type AssessmentRule = Readonly<{
  id: string
  type: AssessmentRuleType
  names: readonly string[]
  target: number | null
  /** Weight actually used, after any documented normalisation. */
  weight: number
  /** Weight declared by the source (WPF or provisional generator), kept for audit. */
  declaredWeight: number | null
  message: string | null
  evidence: RuleEvidence
  /** WPF rule identity this effective rule was derived from, when applicable. */
  derivedFrom?: string
}>

export type AssessmentStage = Readonly<{
  name: string
  conditions: readonly AssessmentRule[]
  triggers: readonly AssessmentRule[]
}>

export type AssessmentDefinition = Readonly<{
  id: string
  flowId: string | null
  wpfName: string
  file: string
  sourceVersion: string
  sha256: string
  maxScore: number
  defaultRuleWeight: number
  stages: readonly AssessmentStage[]
  weightSum: number
  unresolved: readonly string[]
  /** Values/targets that are recorded as history only and must not be scored. */
  historical: readonly string[]
  provisional: boolean
  weightNormalized: boolean
}>

/** Devices the new core models, plus WPF-only measurement/probe tags that have no core state yet. */
export const assessmentDeviceCategories: Readonly<Record<string, 'device' | 'sensor' | 'wpf-only'>> = Object.freeze({
  ...Object.fromEntries(equipment.map(e => [e.businessId, 'device' as const])),
  Lit101: 'sensor', Lit102: 'sensor', Tit42: 'sensor', Do101: 'sensor', Do201: 'sensor', Do202: 'sensor', Do203: 'sensor',
  C1401: 'wpf-only', V1205: 'wpf-only', DI41: 'wpf-only', DI41A: 'wpf-only',
})

/** Conflicts that remain open after the four product decisions of 2026-11-24. */
export const wpfUnresolved: Readonly<Record<string, readonly string[]>> = Object.freeze({
  '岸载惰化': ['Rg003 已按用户决定纳入评分；Do202 旧阈值 0.03 仅作历史证据', 'WPF 动画门控不含端口方向，不能当作真实管路依据'],
  '船载惰化': ['首阶段条件 LessThan Do101 未给比较值，WPF 原数据即无效；新评分改用 Do201', '旧判据 Do101 < 0.05 仅作历史证据'],
  '甲醇加注': ['WPF 条件含 Rg003，用户仅确认 Rg001/Rg002；本规则未绑定 Rg003', 'WPF 结束判据 Lit101 > 1750 仅作历史证据，已从有效规则中移除'],
  '加注扫气': ['同一阶段内 M1102 出现两次（0.08 与 0.03），WPF 原数据如此', 'Lit102/Lit101 < 95 与 D1604 相关阈值待用户确认；PPT “三小时”未映射'],
  '供应甲醇': ['显式权重合计 1.02，已按用户决定归一化至 100 分；原始权重保留在 declaredWeight', 'P102/Engine01/Engine02 以 ValveOpen 语义计分，依赖旧录制器的 0/1 状态'],
  '供应扫气': ['WPF 使用 H1710/H1243，手册正文列 H1701；用户已选定 H1710/H1243', 'WPF 条件 Lit101 > 1750 属旧量程遗留，已禁用（仅历史证据）'],
  '水乙二醇系统_加热': ['C1401 = 0.25 与 Tit42 区间来自旧评分定义，非现场温控设定'],
  '水乙二醇系统_降温': ['同一阶段内 H1403 出现两次（均为 0.1）', '步名仍为“完成甲醇加热操作”，与降温语义不符，保留原样'],
  '甲醇泄露': ['故障处置演练，新核心尚无对应流程 ID'],
  '甲醇流量泵失效': ['故障处置演练，新核心尚无对应流程 ID'],
})

/** Product decisions that replace WPF content; kept as a separate, auditable table. */
export const productDecisions: readonly Readonly<{ id: string; decision: string; appliesTo: readonly string[] }>[] = Object.freeze([
  { id: 'inerting-probe-rule', decision: '惰化类评分改用用户氧规则：船载看 Do201、岸载看 Do202，判定为 ≤ 3 %V/V；WPF 的 Do101<0.05、Do202<0.03 仅作历史证据', appliesTo: ['ship-inerting', 'shore-inerting'] },
  { id: 'shore-rg003', decision: '岸载惰化评分纳入 Rg003', appliesTo: ['shore-inerting'] },
  { id: 'supply-normalize', decision: '供应甲醇 1.02 权重归一化到 100 分，保留原始权重', appliesTo: ['supply-main'] },
  { id: 'provisional-flows', decision: '备机、回收、排岸无 WPF 规则，按现有门控生成 provisional 评分', appliesTo: ['supply-aux', 'recovery-waste', 'shore-discharge'] },
])

export const FLOW_WITHOUT_WPF_PLAYBOOK: readonly string[] = Object.freeze(['supply-aux', 'recovery-waste', 'shore-discharge'])

const collectRules = (step: WpfStep): WpfRule[] => [...step.conditions, ...step.triggers]

const defaultWeight = (steps: readonly WpfStep[]): number => {
  const rules = steps.flatMap(collectRules)
  const missing = rules.filter(r => r.weight === null).length
  const explicit = rules.reduce((sum, r) => sum + (r.weight ?? 0), 0)
  return rules.length > 0 && missing > 0 ? (1 - explicit) / missing : 1
}

const toRules = (stageIndex: number, role: 'condition' | 'trigger', rules: readonly WpfRule[], fallback: number, scale: number, evidence: RuleEvidence): AssessmentRule[] =>
  rules.map((r, index) => Object.freeze({
    id: `${stageIndex}:${role}:${index}`,
    type: r.type,
    names: Object.freeze([...r.names]),
    target: r.target,
    weight: (r.weight ?? fallback) * scale,
    declaredWeight: r.weight,
    message: r.message,
    evidence,
  }))

/** WPF rule whose sensor threshold is replaced by a user-confirmed target. */
const replaceSensorRule = (rule: AssessmentRule, replacement: Readonly<{ names: readonly string[]; type: AssessmentRuleType; target: number; message: string; note: string }>): AssessmentRule =>
  Object.freeze({
    ...rule,
    type: replacement.type,
    names: Object.freeze([...replacement.names]),
    target: replacement.target,
    message: replacement.message,
    evidence: 'user-confirmed' as const,
    derivedFrom: `${rule.type} ${rule.names.join(' ')} ${rule.target ?? 'null'}；${replacement.note}`,
  })

const buildFromWpf = (): AssessmentDefinition[] => wpfPlaybooks.filter(p => p.flowId).map(p => {
  const fallback = defaultWeight(p.steps)
  const scale = Math.abs(p.weightSum - 1) > 1e-9 ? 1 / p.weightSum : 1
  const stages = p.steps.map((s, i) => Object.freeze({
    name: s.name,
    conditions: Object.freeze(toRules(i, 'condition', s.conditions, fallback, scale, 'wpf-playbook')),
    triggers: Object.freeze(toRules(i, 'trigger', s.triggers, fallback, scale, 'wpf-playbook')),
  }))
  return { p, stages, fallback, scale }
}).map(({ p, stages, fallback, scale }) => {
  const historical: string[] = []
  let finalStages = stages
  if (p.flowId === 'ship-inerting') {
    historical.push('WPF 结束判据 LessThan Do101 < 0.05（仅历史证据）')
    finalStages = stages.map((stage, index) => index === 0 ? stage : Object.freeze({
      ...stage,
      triggers: Object.freeze(stage.triggers.map(rule => rule.names[0] === 'Do101'
        ? replaceSensorRule(rule, { names: ['Do201'], type: 'LessThan', target: 3, message: '惰化未完成（Do201 应≤ 3 %V/V）', note: '产品决定：船载用 Do201 ≤ 3' })
        : rule)),
    }))
  }
  if (p.flowId === 'shore-inerting') {
    historical.push('WPF 结束判据 LessThan Do202 < 0.03（仅历史证据）')
    finalStages = stages.map((stage, index) => index === 0 ? stage : Object.freeze({
      ...stage,
      triggers: Object.freeze(stage.triggers.map(rule => rule.names[0] === 'Do202'
        ? replaceSensorRule(rule, { names: ['Do202'], type: 'LessThan', target: 3, message: '惰化未完成（Do202 应≤ 3 %V/V）', note: '产品决定：岸载用 Do202 ≤ 3' })
        : rule)),
    }))
    finalStages = finalStages.map((stage, index) => index !== 0 ? stage : Object.freeze({
      ...stage,
      conditions: Object.freeze(stage.conditions.map(rule => rule.names[0] === 'Rg003' ? Object.freeze({ ...rule, evidence: 'user-confirmed' as const }) : rule)),
    }))
  }
  if (p.flowId === 'supply-purge') {
    historical.push('WPF 供应扫气条件 GreaterThan Lit101 > 1750 属旧量程遗留，已禁用（仅历史证据）')
    const kept = finalStages.map(stage => Object.freeze({
      ...stage,
      conditions: Object.freeze(stage.conditions.filter(rule => !(rule.names.join() === 'Lit101' && rule.type === 'GreaterThan' && rule.target === 1750))),
    }))
    const total = kept.flatMap(st => [...st.conditions, ...st.triggers]).reduce((sum, rule) => sum + rule.weight, 0)
    finalStages = total > 0 && Math.abs(total - 1) > 1e-12
      ? kept.map(stage => Object.freeze({
          ...stage,
          conditions: Object.freeze(stage.conditions.map(rule => Object.freeze({ ...rule, weight: rule.weight / total }))),
          triggers: Object.freeze(stage.triggers.map(rule => Object.freeze({ ...rule, weight: rule.weight / total }))),
        }))
      : kept
  }
  if (p.flowId === 'bunkering') {
    historical.push('WPF 加注结束 GreaterThan Lit101 > 1750 仅历史证据，不再作为停止/完成条件')
    const kept = finalStages.map(stage => Object.freeze({
      ...stage,
      triggers: Object.freeze(stage.triggers.filter(rule => !(rule.names.join() === 'Lit101' && rule.type === 'GreaterThan' && rule.target === 1750))),
    }))
    const total = kept.flatMap(st => [...st.conditions, ...st.triggers]).reduce((sum, rule) => sum + rule.weight, 0)
    finalStages = total > 0 && Math.abs(total - 1) > 1e-12
      ? kept.map(stage => Object.freeze({
          ...stage,
          conditions: Object.freeze(stage.conditions.map(rule => Object.freeze({ ...rule, weight: rule.weight / total }))),
          triggers: Object.freeze(stage.triggers.map(rule => Object.freeze({ ...rule, weight: rule.weight / total }))),
        }))
      : kept
  }
  return Object.freeze({
    id: `wpf:${p.key}`,
    flowId: p.flowId,
    wpfName: p.wpfName,
    file: p.file,
    sourceVersion: 'wpf-playbooks@2026-11-24',
    sha256: p.sha256,
    maxScore: p.score,
    defaultRuleWeight: fallback,
    stages: Object.freeze(finalStages),
    weightSum: 1,
    unresolved: Object.freeze([...(wpfUnresolved[p.wpfName] ?? [])]),
    historical: Object.freeze(historical),
    provisional: false,
    weightNormalized: scale !== 1,
  })
})

/** Provisional rules for flows without any WPF playbook: one gateway stage built from existing gates. */
const buildProvisional = (flowId: string): AssessmentDefinition => {
  const definition = processes.find(p => p.id === flowId)
  if (!definition) throw new Error(`Unknown flow: ${flowId}`)
  const closeDevices = flowId === 'supply-aux' ? ['M1301', 'M1302'] : []
  const devices = [...new Set([...definition.stages.flatMap(s => s.equipment), ...branchEquipment(flowId)])].filter(id => !closeDevices.includes(id))
  const rules: AssessmentRule[] = [
    ...devices.map((name, index) => Object.freeze({
      id: `0:trigger:${index}`,
      type: /^P\d+$/i.test(name) ? 'DeviceOpen' as const : 'ValveOpen' as const,
      names: Object.freeze([name]),
      target: null,
      weight: 1 / (devices.length + closeDevices.length),
      declaredWeight: null,
      message: null,
      evidence: 'provisional' as const,
    })),
    ...closeDevices.map((name, index) => Object.freeze({
      id: `0:trigger:${devices.length + index}`,
      type: 'ValveClose' as const,
      names: Object.freeze([name]),
      target: null,
      weight: 1 / (devices.length + closeDevices.length),
      declaredWeight: null,
      message: null,
      evidence: 'provisional' as const,
    })),
  ]
  return Object.freeze({
    id: `provisional:${flowId}`,
    flowId,
    wpfName: `${definition.name}（临时）`,
    file: '（无 WPF Playbook）',
    sourceVersion: 'provisional@2026-11-24',
    sha256: '',
    maxScore: 100,
    defaultRuleWeight: 1 / rules.length,
    stages: Object.freeze([Object.freeze({ name: '流程门控（临时）', conditions: Object.freeze([]), triggers: Object.freeze(rules) })]),
    weightSum: 1,
    unresolved: Object.freeze([
      '无 WPF 评分依据；当前按流程门控设备生成 provisional 规则',
      '门控全部成立即得满分，不代表工艺完成；待正式规则替换',
    ]),
    historical: Object.freeze([]),
    provisional: true,
    weightNormalized: false,
  })
}

export function buildAssessmentDefinitions(): readonly AssessmentDefinition[] {
  return Object.freeze([...buildFromWpf(), ...FLOW_WITHOUT_WPF_PLAYBOOK.map(buildProvisional)])
}
export const assessmentDefinitions = buildAssessmentDefinitions()
export const assessmentByFlow = (flowId: string) => assessmentDefinitions.find(d => d.flowId === flowId) ?? null

export type AssessmentIssue = Readonly<{ code: string; definitionId: string; path: string; detail: string }>
const KNOWN_TYPES = new Set<string>(['GreaterThan', 'LessThan', 'EqualsTo', 'ValveOpen', 'ValveClose', 'DeviceOpen', 'DeviceClose', 'LessThanOrEqual'])

/** Structural validation. It never rewrites rule values; it only reports what a caller must review. */
export function validateAssessmentDefinition(def: AssessmentDefinition): AssessmentIssue[] {
  const issues: AssessmentIssue[] = []
  const add = (code: string, path: string, detail: string) => issues.push({ code, definitionId: def.id, path, detail })
  if (!def.stages.length) add('empty-playbook', 'stages', '流程没有任何阶段')
  if (new Set(def.stages.map(s => s.name)).size !== def.stages.length) add('duplicate-stage-name', 'stages', '存在重名阶段')
  const ids = new Set<string>()
  def.stages.forEach((stage, si) => {
    // A ruleless final stage is a WPF pattern (end-of-playbook marker); anything else is suspicious.
    if (!stage.conditions.length && !stage.triggers.length && si !== def.stages.length - 1) add('empty-step', `stages[${si}]`, '阶段没有条件也没有触发器')
    for (const role of ['conditions', 'triggers'] as const) for (const rule of stage[role]) {
      const path = `stages[${si}].${role}[${rule.id}]`
      if (ids.has(rule.id)) add('duplicate-rule-id', path, rule.id)
      ids.add(rule.id)
      if (!KNOWN_TYPES.has(rule.type)) add('unknown-type', path, String(rule.type))
      if (!rule.names.length) add('empty-rule-names', path, '规则没有设备位号')
      for (const name of rule.names) if (!assessmentDeviceCategories[name]) add('unknown-device', path, name)
      if ((rule.type === 'GreaterThan' || rule.type === 'LessThan' || rule.type === 'EqualsTo' || rule.type === 'LessThanOrEqual') && rule.target === null) add('missing-target', path, `${rule.type} 缺少比较值`)
      if (rule.declaredWeight === null && rule.evidence === 'wpf-playbook') add('missing-weight', path, '未声明权重，按 WPF 默认公式补足')
      if (!Number.isFinite(rule.weight) || rule.weight < 0) add('invalid-weight', path, String(rule.declaredWeight))
    }
  })
  const seen = new Set<string>()
  def.stages.forEach((stage, si) => {
    for (const role of ['conditions', 'triggers'] as const) for (const rule of stage[role]) {
      const key = `${si}|${role}|${rule.type}|${rule.names.join(' ')}`
      if (seen.has(key)) add('duplicate-rule', `stages[${si}].${role}`, `${rule.type} ${rule.names.join(' ')}`)
      seen.add(key)
    }
  })
  if (Math.abs(def.weightSum - 1) > 1e-9) add('weight-sum-not-one', 'weightSum', String(def.weightSum))
  for (const note of wpfProblems[def.file.replace(/\.json$/, '')] ?? []) add('wpf-source-problem', 'source', note)
  return issues
}
