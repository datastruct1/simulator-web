/** DEV-ONLY path recorder / pipe mapper. Guarded by import.meta.env.DEV. */
import { reactive, watch } from 'vue'

export type DebugPick = Readonly<{
  kind: 'device' | 'pipe'
  id: string
  label: string
  pipeId?: string
  forward?: boolean
}>

export type MapPair = Readonly<{ scene: string; from: string; to: string }>

type Mode = 'idle' | 'pick' | 'delete' | 'map'

type PathDebugState = {
  open: boolean
  mode: Mode
  picks: DebugPick[]
  hidden: string[]
  hiddenPipes: string[]
  direction: boolean
  pending: Readonly<{ scene: string; pipe: string }> | null
  mapPairs: MapPair[]
  focus: string | null
  unmapped: ReadonlyArray<Readonly<{ id: string; pipeId: string }>>
}

const STORAGE_KEY = 'simulator_web.pathDebug.state.v1'

type Persisted = Pick<PathDebugState, 'picks' | 'hidden' | 'hiddenPipes' | 'direction' | 'mapPairs'>

function readPersisted(): Partial<Persisted> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Partial<Persisted>
    return {
      picks: Array.isArray(parsed.picks) ? parsed.picks : [],
      hidden: Array.isArray(parsed.hidden) ? parsed.hidden : [],
      hiddenPipes: Array.isArray(parsed.hiddenPipes) ? parsed.hiddenPipes : [],
      direction: typeof parsed.direction === 'boolean' ? parsed.direction : true,
      mapPairs: Array.isArray(parsed.mapPairs) ? parsed.mapPairs : [],
    }
  } catch { return {} }
}

const persisted = readPersisted()

export const pathDebug = reactive<PathDebugState>({
  open: false, mode: 'idle', picks: persisted.picks ?? [], hidden: persisted.hidden ?? [], hiddenPipes: persisted.hiddenPipes ?? [], direction: persisted.direction ?? true, pending: null, mapPairs: persisted.mapPairs ?? [], focus: null, unmapped: [],
})

// A page refresh must not throw away recorded picks or pipe mappings.
watch(pathDebug, state => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ picks: state.picks, hidden: state.hidden, hiddenPipes: state.hiddenPipes, direction: state.direction, mapPairs: state.mapPairs }))
  } catch { /* storage may be unavailable */ }
}, { deep: true })

// Backwards-compatible flags used by the scene component.
Object.defineProperty(pathDebug, 'picking', {
  get: () => pathDebug.mode === 'pick',
  set: value => { pathDebug.mode = value ? 'pick' : 'idle' },
})
Object.defineProperty(pathDebug, 'deleting', {
  get: () => pathDebug.mode === 'delete',
  set: value => { pathDebug.mode = value ? 'delete' : 'idle' },
})

export function toggleDebug() {
  pathDebug.open = !pathDebug.open
  if (!pathDebug.open) { pathDebug.mode = 'idle'; pathDebug.pending = null }
}

export function setMode(mode: Mode) {
  pathDebug.mode = pathDebug.mode === mode ? 'idle' : mode
  pathDebug.pending = null
  pathDebug.focus = null
}

export function setUnmapped(rows: ReadonlyArray<Readonly<{ id: string; pipeId: string }>>) {
  pathDebug.unmapped = rows
  if (pathDebug.focus && !rows.some(row => row.id === pathDebug.focus)) pathDebug.focus = null
}

export function focusUnmapped(id: string) {
  pathDebug.focus = pathDebug.focus === id ? null : id
}

export function clearDebug() {
  pathDebug.picks = []
  pathDebug.hidden = []
  pathDebug.hiddenPipes = []
  pathDebug.mapPairs = []
  pathDebug.pending = null
  pathDebug.focus = null
}

export function undoPick() {
  const last = pathDebug.picks.pop()
  if (last && last.kind === 'device') pathDebug.hidden = pathDebug.hidden.filter(id => id !== last.id)
  if (last && last.kind === 'pipe') pathDebug.hiddenPipes = pathDebug.hiddenPipes.filter(id => id !== last.id)
}

export function deleteDeviceByDebug(id: string) {
  if (!pathDebug.hidden.includes(id)) pathDebug.hidden.push(id)
}

export function deletePipeByDebug(id: string) {
  if (!pathDebug.hiddenPipes.includes(id)) pathDebug.hiddenPipes.push(id)
}

const PIPE_LIKE = /^(pipe|hose)/i

export function pickDevice(id: string, label: string) {
  if (pathDebug.mode !== 'pick') return
  if (PIPE_LIKE.test(id) || PIPE_LIKE.test(label)) return
  pathDebug.picks.push({ kind: 'device', id, label })
  if (!pathDebug.hidden.includes(id)) pathDebug.hidden.push(id)
}

export function setDirection(forward: boolean) {
  pathDebug.direction = forward
}

export function flipPipePick(index: number) {
  const pick = pathDebug.picks[index]
  if (!pick || pick.kind !== 'pipe') return
  pathDebug.picks[index] = { ...pick, forward: pick.forward === false }
}

export function pickPipe(id: string, label: string, pipeId: string | undefined, forward: boolean | undefined) {
  if (pathDebug.mode !== 'pick') return
  pathDebug.picks.push({ kind: 'pipe', id, label, pipeId, forward: forward ?? pathDebug.direction })
  if (!pathDebug.hiddenPipes.includes(id)) pathDebug.hiddenPipes.push(id)
}

/** Pipe mapping: first click on a sub-page pipe, second on the matching overview pipe. */
export function mapPipe(scene: string, pipe: string) {
  if (pathDebug.mode !== 'map') return
  if (!pathDebug.pending) { pathDebug.pending = { scene, pipe }; return }
  if (pathDebug.pending.scene === scene && pathDebug.pending.pipe === pipe) { pathDebug.pending = null; return }
  pathDebug.mapPairs.push({ scene: pathDebug.pending.scene, from: pathDebug.pending.pipe, to: pipe })
  pathDebug.pending = null
}

export function isHiddenByDebug(id: string | undefined): boolean {
  return !!id && pathDebug.hidden.includes(id)
}

export function isHiddenPipeByDebug(id: string | undefined): boolean {
  return !!id && pathDebug.hiddenPipes.includes(id)
}

const arrow = (forward: boolean | undefined) => forward === false ? '\u2190' : '\u2192'

export function debugMappingOutput(): string {
  return pathDebug.mapPairs.map(pair => `${pair.scene}: ${pair.from} -> ${pair.to}`).join('\n')
}

export function debugOutput(): string {
  const devices = pathDebug.picks.filter(pick => pick.kind === 'device')
  const pipes = pathDebug.picks.filter(pick => pick.kind === 'pipe')
  const chain = pathDebug.picks.map(pick => pick.kind === 'device' ? pick.id : `${pick.pipeId ?? pick.id}${arrow(pick.forward)}`).join(' \u2016 ')
  const deviceChain = devices.map(pick => pick.id).join(' \u2192 ')
  const pipeChain = pipes.map(pick => `${pick.pipeId ?? pick.id}${arrow(pick.forward)}`).join(' ')
  return [
    `交替链（点击顺序，设备与管道交替）：${chain || '(空)'}`,
    `设备顺序：${deviceChain || '(空)'}`,
    `覆盖管道（点击顺序，箭头为声明方向）：${pipeChain || '(空)'}`,
    `设备数：${devices.length}；管道数：${pipes.length}`,
    `管道映射：\n${debugMappingOutput() || '(空)'}`,
  ].join('\n')
}
