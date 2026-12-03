import { createAlarmProjection } from '../core/bridge/alarmProjection'
import { computed, reactive, watch } from 'vue'
import { initialDevices, pageAliases, pages, presets, workflows } from '../data/catalog'
import { sensorDefinitions } from '../data/tools'
import type { Alarm, DeviceChanges, DeviceState, ModalState, OperationLog } from '../types/simulator'
import { createDevice, inferDeviceKind, isDeviceId, validateSnapshot } from './deviceMetadata'
import { revolutionSession, writeCoreDevice } from '../core/bridge/session'
import { demoStepsForProcess, processes as coreProcesses } from '../core/index'

const STORAGE = 'simulator_web.settings.v1'
const defaultSettings = {
  bunkerFlow: 600, serverAddress: 'http://127.0.0.1:25565', localCoach: true, imageQuality: '高',
  autoNitrogenFan: true, autoFuelCutoff: true, autoFuelPump: true, autoPreparationFan: true, autoCofferdamFan: true, autoWater: true,
  successAutoClose: true, successCloseMs: 3500, informationAutoClose: true, informationCloseMs: 3500,
  warningAutoClose: false, warningCloseMs: 3500, errorAutoClose: false, errorCloseMs: 3500, criticalAutoClose: false, criticalCloseMs: 3500,
  highlightMs: 5000, showDeviceLabels: true, sound: true,
}
function readSettings(): Record<string, any> {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) || '{}')
    return { ...defaultSettings, ...(saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}) }
  } catch { return { ...defaultSettings } }
}

function makeInitialDevices(): Record<string, DeviceState> {
  const devices = structuredClone(initialDevices) as Record<string, DeviceState>
  // XAML DisplayIds are often uppercase while ISensorManager/Playbooks use
  // mixed case. They are aliases of one device, not independent instruments.
  const preferred = new Map(sensorDefinitions.map(sensor => [sensor.id.toLowerCase(), sensor.id]))
  for (const hose of ['Rg001', 'Rg002', 'Rg003']) preferred.set(hose.toLowerCase(), hose)
  const aliases = new Map<string, string[]>()
  for (const key of Object.keys(devices)) { const ids = aliases.get(key.toLowerCase()) || []; ids.push(key); aliases.set(key.toLowerCase(), ids) }
  for (const [folded, ids] of aliases) {
    const configuredId = preferred.get(folded)
    const canonicalId = configuredId && devices[configuredId] ? configuredId : ids.find(key => Object.keys(devices[key]?.sourceValues as object || {}).length) || ids[0]!
    const device = devices[canonicalId]!
    const sourcePages = [...new Set(ids.flatMap(key => Array.isArray(devices[key]?.sourcePages) ? devices[key]!.sourcePages as string[] : []))]
    if (sourcePages.length) device.sourcePages = sourcePages
    for (const key of ids) devices[key] = device
  }
  const links: Record<string, string> = { Pipe1756445628569: 'Rg001', Pipe34: 'Rg002', Pipe1705854637: 'Rg003' }
  for (const [source, target] of Object.entries(links)) {
    devices[target] ||= createDevice(target, 'hose')
    devices[target]!.kind = 'hose'
    devices[source] = devices[target]!
  }
  return devices
}

const state = reactive({
  loggedIn: false,
  role: 'teacher' as 'teacher' | 'student' | 'offline',
  userName: '演示教师',
  page: 'overview',
  previousPage: 'overview',
  devices: makeInitialDevices(),
  modal: null as ModalState | null,
  alarms: [] as Alarm[],
  logs: [] as OperationLog[],
  checklist: {} as Record<string, boolean>,
  requiredSafetyKeys: [] as string[],
  safetyComplete: false,
  settings: readSettings(),
  speed: 1,
  paused: false,
  elapsed: 0,
  flowId: '',
  stepIndex: 0,
  flowRunning: false,
  coreOwned: false,
  autoDemo: false,
  demoPauseByDevice: '',
  demoStepName: '',
  highlightId: '',
  muted: false,
  flashOff: false,
  toasts: [] as { id: string; message: string; tone: string }[],
  snapshots: [] as any[],
  workspaces: {} as Record<string, any>,
  manualWarnings: [] as { id: string; title: string; message: string }[],
  manualAutoStart: true,
  manualFlowId: 'bunkering',
  manualFlowExplicit: false,
})

let sequence = 0
let clock: ReturnType<typeof setInterval> | undefined
const id = () => `${Date.now()}-${++sequence}`
const time = () => new Date().toLocaleString('zh-CN', { hour12: false })
const currentFlow = computed(() => workflows.find(flow => flow.id === state.flowId))
const currentStep = computed(() => currentFlow.value?.steps[state.stepIndex])
const coreAlarms = createAlarmProjection()
revolutionSession.subscribe(runtime => {
  const last = runtime.events.at(-1)
  if (last?.type === 'started' || last?.type === 'stopped') state.alarms = coreAlarms.reset()
  state.alarms = coreAlarms.update(runtime)
})
const activeAlarms = computed(() => state.alarms.filter(alarm => !alarm.acknowledged))
const manualFlow = computed(() => workflows.find(flow => flow.id === state.manualFlowId))
const manualActivity = computed(() => isFreeManual() ? `${manualFlow.value?.name || '自由管路操作'}试验` : '')

function record(action: string, deviceId = '', level = '信息', changes?: DeviceChanges, before?: DeviceChanges) {
  state.logs.unshift({ id: id(), time: time(), at: Date.now(), user: state.userName, action, deviceId, level, ...(changes ? { changes: { ...changes } } : {}), ...(before ? { before: { ...before } } : {}) })
  if (state.logs.length > 5000) state.logs.length = 5000
}
function notify(message: string, tone = 'info') {
  const toastId = id()
  state.toasts.push({ id: toastId, message, tone })
  const category = ({ info: 'information', success: 'success', warning: 'warning', error: 'error' } as Record<string, string>)[tone] || 'information'
  if (state.settings[`${category}AutoClose`] !== false) setTimeout(() => { state.toasts = state.toasts.filter(item => item.id !== toastId) }, Number(state.settings[`${category}CloseMs`]) || 3500)
}
function navigate(page: string) {
  const destination = pageAliases[page] || page
  if (['teacher', 'editor'].includes(destination) && state.workspaces.activeAssessment?.mode === 'exam') { notify('考评期间不能进入教师题库或场景编辑器；请先交卷 / 结束本次。', 'warning'); return }
  if (![...pages.map(item => item.id), 'teacher', 'student', 'exam', 'editor', 'safety'].includes(destination as any)) {
    notify(`未识别的页面：${page}`, 'warning')
    return
  }
  state.previousPage = state.page
  state.page = destination
}
function openModal(type: string, title: string, payload: any = {}) {
  const active = state.workspaces.activeAssessment
  if (active?.kind === 'operation' && active.mode === 'exam' && ['hint', 'debug'].includes(type)) { notify('操作考评期间不提供操作答案或仿真调试，请使用实际工艺画面作答。', 'warning'); return }
  state.modal = { type, title, payload }
}
function closeModal() { state.modal = null }
function isFreeManual() {
  return state.loggedIn && state.flowRunning && !state.autoDemo && !state.flowId && !state.workspaces.activeAssessment
}
function setManualFlow(flowId: string): boolean {
  if (state.workspaces.activeAssessment) { notify('考核 / 录制期间不能切换自由手动工艺。', 'warning'); return false }
  const flow = workflows.find(flow => flow.id === flowId)
  if (!flow) { notify('未找到对应的演示流程定义，没有切换介质或方向。', 'warning'); return false }
  state.manualFlowId = flow.id
  state.manualFlowExplicit = true
  record(`手动工艺切换为 ${flow.name}：沿用演示方向和介质，不载入工况、不自动开阀`)
  return true
}
function simulationLocked() {
  const active = state.workspaces.activeAssessment
  if (active?.kind !== 'recording' && !(active?.kind === 'operation' && !active.pending)) return false
  notify('当前正在操作考核或录制，请先提交 / 结束本次，再载入工况或重置系统。', 'warning')
  return true
}
function ensureDevice(deviceId: string, kind = inferDeviceKind(deviceId), name?: string): DeviceState {
  if (!isDeviceId(deviceId)) throw new Error('设备编号无效。')
  const existing = (Object.hasOwn(state.devices, deviceId) ? state.devices[deviceId] : undefined) ?? Object.values(state.devices).find(item => item.id.toLowerCase() === deviceId.toLowerCase())
  if (existing) return existing
  state.devices[deviceId] = createDevice(deviceId, kind, name)
  return state.devices[deviceId]!
}
function setDevice(deviceId: string, patch: Partial<DeviceState>, log = true): boolean {
  // In a core-owned run, route actions through the core on every scene.
  {
    if (!deviceId) return false
    const hasOperation = patch.working !== undefined || patch.value !== undefined
    if (!hasOperation || Object.keys(patch).some(key => !['working', 'value', 'connected', 'id', 'name', 'kind', 'mode', 'unit', 'direction', 'valveType'].includes(key))) {
      notify(`${deviceId} 当前仅支持核心开关操作；其它属性只读。`, 'warning')
      return false
    }
    const requested = typeof patch.working === 'boolean' ? patch.working : Number(patch.value) > 0
    try {
      revolutionSession.operate(deviceId, requested, !log && revolutionSession.runtime?.activeProcess ? 'demo' : state.workspaces.activeAssessment?.kind === 'operation' && revolutionSession.runtime?.activeProcess ? 'manual' : 'free-manual')
      if (log && state.autoDemo) {
        state.paused = true
        state.demoPauseByDevice = deviceId
      }
      ensureDevice(deviceId)
      if (!writeCoreDevice(state.devices as any, deviceId)) { notify(`${deviceId} 核心状态不可用，未应用操作。`, 'error'); return false }
      if (log) {
        record(`核心设备操作：${deviceId}`, deviceId, '信息', { working: requested, value: requested ? 100 : 0 })
        if (!revolutionSession.runtime?.activeProcess) notify('自由操作，不计分。', 'info')
      }
      return true
    } catch (error) {
      notify(`${deviceId} 核心拒绝操作：${error instanceof Error ? error.message : String(error)}`, 'error')
      return false
    }
  }
}
function toggleDevice(deviceId: string) {
  return setDevice(deviceId, { working: revolutionSession.runtime?.devices[deviceId] !== true })
}
function setSpeed(speed: number) {
  state.speed = Math.min(100, Math.max(0, Number.isFinite(speed) ? speed : 1))
  state.paused = state.speed === 0
  record(`设置仿真倍速为 ${state.speed}x`)
}
function completeSafety(requiredKeys?: string[]): boolean {
  if (requiredKeys) state.requiredSafetyKeys = [...new Set(requiredKeys)]
  const valid = state.requiredSafetyKeys.length > 0 && state.requiredSafetyKeys.every(key => state.checklist[key] === true)
  if (!valid) { state.safetyComplete = false; notify('请完成所有安全检查、数据填写及双方签收。', 'warning'); return false }
  state.safetyComplete = true
  record('加注作业前安全检查表已完成，双方确认通过')
  notify('安全检查通过，可以开始惰化和加注操作。', 'success')
  return true
}
function mergeDevices(values: Record<string, Partial<DeviceState>>, preserveMetadata = true) {
  for (const [deviceId, patch] of Object.entries(values)) {
    if (['__proto__', 'constructor', 'prototype'].includes(deviceId)) continue
    const device = ensureDevice(deviceId, patch.kind)
    const { id: originalId, name, kind, unit, min, max } = device
    Object.assign(device, patch, preserveMetadata ? { id: originalId, name, kind, unit, min, max } : { id: originalId })
    if (device.kind === 'hose' && patch.connected === undefined && (patch.value !== undefined || patch.working !== undefined)) device.connected = device.value > 0 && device.working
  }
}
export const safetyGateEnabled: boolean = false
function startManual(flowId = state.manualFlowId) {
  return startFlow(flowId, true)
}
let demoElapsed = 0
let demoSteps: {name:string; equipment:readonly string[]}[] = []
const demoHoldSeconds = 2
function advanceDemo() {
  const step = demoSteps[state.stepIndex]
  if (!step) return
  for (const businessId of step.equipment) revolutionSession.operate(businessId, true, 'demo')
  state.demoStepName = step.name
  state.stepIndex++
}
function startFlow(flowId: string, auto = true, confirmed = false): boolean {
  const flow = workflows.find(item => item.id === flowId)
  if (!flow) { notify('未找到所选仿真流程。', 'error'); return false }
  const assessment = state.workspaces.activeAssessment
  if (assessment?.kind === 'recording' || (assessment?.kind === 'operation' && (auto || assessment.flowId !== flowId))) {
    notify('当前有未结束的操作训练，请先交卷 / 结束，不能用其他流程或自动演示替换本次考核。', 'warning')
    return false
  }
  if (safetyGateEnabled && flow.requiresSafety && !state.safetyComplete) {
    notify('开始该流程前，请先完成加注作业安全检查。', 'warning')
    navigate('safety')
    return false
  }
  // Host explicit start, without local device presets. Existing assessment launch is migrated separately.
  if (flowId === 'stop') { stopFlow(); state.flowId=''; state.stepIndex=0; state.coreOwned=false; return true }
  if (coreProcesses.some(process => process.id === flowId)) {
    try {
      if (auto && !confirmed && revolutionSession.runtime?.activeProcess) {
        openModal('confirm', '切换流程演示', {message: `结束当前流程并重置设备，再启动「${flow.name}」？`, confirmLabel: '切换流程', action: () => startFlow(flowId, auto, true)})
        return false
      }
      if (revolutionSession.runtime?.activeProcess) revolutionSession.stop()
      revolutionSession.start(flowId)
      state.coreOwned = true
      state.flowId = flowId; state.stepIndex = 0; state.flowRunning = true; state.autoDemo = auto && !assessment?.customScene; state.paused = false; state.highlightId = ''; state.manualAutoStart = false
      state.elapsed = 0
      state.demoPauseByDevice = ''
      state.demoStepName = ''
      demoElapsed = 0
      demoSteps = [...demoStepsForProcess(flowId)]
      // 废液回收：两条泵支路随机启动一条或两条（文档要求）
      if (flowId === 'recovery-waste') {
        const roll = Math.random()
        const dropped = roll < 1 / 3 ? 'P202' : roll < 2 / 3 ? 'P201' : ''
        if (dropped) demoSteps = demoSteps.filter(step => !(step.equipment.length === 1 && (dropped === 'P201' ? ['V1501', 'P201', 'D1501'] : ['V1502', 'P202', 'D1502']).includes(step.equipment[0]!)))
      }
      if (state.autoDemo) { revolutionSession.dispatch({type:'pressure', active:true}); advanceDemo() }
      if (state.speed <= 0) state.speed = 1
      navigate(flow.page); closeModal(); record(`Revolution core start: ${flow.name}`); notify(`${flow.name} 已由 Revolution 核心启动。`, 'success')
      return true
    } catch (error) { notify(`${flow.name} 核心拒绝启动：${error instanceof Error ? error.message : String(error)}`, 'error'); return false }
  }
  notify('未评估：此流程或自编场景没有核心执行定义。', 'info')
  return false
}
function stopFlow() {
  if (revolutionSession.runtime?.activeProcess) {
    try { revolutionSession.stop() } catch (error) { notify(`Revolution 核心拒绝停止：${error instanceof Error ? error.message : String(error)}`, 'error'); return }
  }
  // Explicit exit must stay stopped until the user re-enters or resets.
  if (isFreeManual()) state.manualAutoStart = false
  if (state.flowId) record(`结束操作：${currentFlow.value?.name || state.flowId}`)
  state.flowRunning = false; state.flowId=''; state.stepIndex=0
  state.autoDemo = false
  state.demoPauseByDevice = ''
  state.demoStepName = ''
  state.highlightId = ''
}
function injectFault(_deviceId: string, _message?: string) { notify('核心尚不支持故障注入。', 'info') }
function clearFault(_deviceId: string) { notify('核心尚不支持故障复位。', 'info') }
function acknowledgeAlarm(alarmId: string) {
  const alarm = state.alarms.find(item => item.id === alarmId && !item.acknowledged)
  if (!alarm) return false
  state.alarms = coreAlarms.acknowledge(alarmId)
  if (!state.alarms.some(row => row.id === alarmId && row.acknowledged)) return false
  record(`确认告警：${alarm.message}`, alarm.deviceId)
  return true
}
function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename.endsWith('.json') ? filename : `${filename}.json`
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 500)
}
function saveSnapshot(name = '手动保存') {
  const snapshot = { schemaVersion: 1, name, time: time(), elapsed: state.elapsed, devices: JSON.parse(JSON.stringify(state.devices)) }
  state.snapshots.unshift(snapshot)
  if (state.snapshots.length > 20) state.snapshots.length = 20
  try { localStorage.setItem('simulator_web.snapshots.v1', JSON.stringify(state.snapshots)) } catch { notify('本地存储空间不足，请导出工况文件。', 'warning') }
  record(`保存工况：${name}`)
  return snapshot
}
function loadSnapshot(data: unknown): boolean {
  if (simulationLocked()) return false
  try {
    const snapshot = validateSnapshot(data)
    stopFlow()
    mergeDevices(snapshot.devices, false)
    state.elapsed = snapshot.elapsed
    record(`载入工况：${snapshot.name}`)
    notify(`工况“${snapshot.name}”已载入。`, 'success')
    return true
  } catch (error) { notify(error instanceof Error ? error.message : '工况文件无效。', 'error'); return false }
}
function applyPreset(name: string) {
  if (simulationLocked()) return
  const key = ({ '初始': 'init', '开始加注': 'jiazhu', '开始供应': '甲醇供应1' } as Record<string, string>)[name] || name
  const preset = (presets as Record<string, Record<string, Partial<DeviceState>>>)[key]
  if (!preset) { notify('未找到所选 WPF 工况。', 'error'); return }
  stopFlow()
  mergeDevices(preset)
  state.elapsed = 0
  record(`载入原 WPF 工况：${name}`)
  notify(`已加载${name}工况。`, 'success')
}
function reset() {
  if (simulationLocked()) return
  state.flowRunning=false; state.flowId=''; state.stepIndex=0; state.autoDemo=false; state.demoPauseByDevice=''; state.demoStepName=''; state.coreOwned=false
  stopFlow()
  state.coreOwned = false
  revolutionSession.reset()
  state.devices = makeInitialDevices()
  state.elapsed = 0
  state.flowId = ''
  state.stepIndex = 0
  state.safetyComplete = false
  state.checklist = {}
  state.alarms = coreAlarms.reset()
  state.manualAutoStart = true
  state.manualFlowId = 'bunkering'
  state.manualFlowExplicit = false
  record('系统恢复初始工况')
  notify('已恢复初始工况。', 'success')
}
function login(role: 'teacher' | 'student' | 'offline', userName = '') {
  state.role = role
  state.userName = userName.trim() || (role === 'teacher' ? '演示教师' : role === 'offline' ? '离线学员' : '演示学员')
  state.loggedIn = true
  state.manualAutoStart = true
  navigate(role === 'student' ? 'student' : 'overview')
  record(`${role === 'teacher' ? '教师' : role === 'student' ? '学生' : '离线演示'}进入 Web 仿真平台（本地模式）`)
}
function logout() { stopFlow(); closeModal(); state.loggedIn = false; state.role = 'teacher' }
function tickSimulation(delta = 1) {
  if (!state.loggedIn || state.paused || state.speed <= 0) return
  if (!revolutionSession.runtime?.activeProcess) return
  if (state.workspaces.activeAssessment?.kind === 'operation' && state.autoDemo) { state.paused = true; notify('检测到自动演示切换，已暂停；自动操作不计入手动考核。', 'warning'); return }
  if (!Number.isFinite(delta) || delta < 0) return
  const deltaSeconds = Math.min(3600, delta * state.speed)
  state.elapsed += deltaSeconds
  revolutionSession.dispatch({ type: 'tick', deltaSeconds })
  if (state.autoDemo && state.stepIndex < demoSteps.length) {
    demoElapsed += deltaSeconds
    if (demoElapsed >= demoHoldSeconds) {
      demoElapsed = 0
      try { advanceDemo() } catch (error) { state.paused = true; notify(String(error), 'error') }
    }
  }
}
function startClock() {
  if (!clock) clock = setInterval(() => tickSimulation(1), 1000)
  return () => { if (clock) clearInterval(clock); clock = undefined }
}

watch(() => state.settings, value => {
  try { localStorage.setItem(STORAGE, JSON.stringify(value)) } catch { /* Configuration stays in memory when storage is unavailable. */ }
}, { deep: true })
watch(() => state.checklist, () => {
  if (state.safetyComplete && !state.requiredSafetyKeys.every(key => state.checklist[key])) state.safetyComplete = false
}, { deep: true })
try {
  const saved = JSON.parse(localStorage.getItem('simulator_web.snapshots.v1') || '[]')
  if (Array.isArray(saved)) state.snapshots = saved.slice(0, 20).filter(item => { try { validateSnapshot(item); return true } catch { return false } })
} catch { /* Ignore damaged or unavailable browser storage. */ }

export function useSimulator() {
  return { state, currentFlow, currentStep, activeAlarms, manualActivity, manualFlow, setManualFlow, ensureDevice, setDevice, toggleDevice, record, notify, navigate,
    openModal, closeModal, startFlow, startManual, stopFlow, setSpeed, completeSafety, injectFault, clearFault, acknowledgeAlarm,
    saveSnapshot, loadSnapshot, downloadJson, reset, login, logout, applyPreset, startClock, tickSimulation, isFreeManual }
}
