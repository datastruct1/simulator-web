import type { DerivedState, Runtime } from '../index'
import type { PipeDrawing } from '../../components/scene/pipingGeometry'
import type { PipeVisualState, MediumId } from '../../types/piping'
import { pipeEdgeEvidence } from './evidence/pipe-edge-map'
import { pathVariants, processPath, processes, resolveFlowEdges } from '../index'

interface PageEntry { readonly pair: readonly [string, string] }
interface EvidenceMap { pages: Record<string, Record<string, PageEntry>> }
interface CoreEdge { media: readonly string[]; filled: boolean; flowing: boolean; conflict?: boolean }
interface CoreHit { edgeId: string; forward: boolean }
const evidence: EvidenceMap = pipeEdgeEvidence

/** Evidence-only mapping: WPF pipeId -> authored device pair -> core edge state. */
export function corePipeStates(sceneId: string, drawing: PipeDrawing, runtime: Runtime | undefined, derived: DerivedState | undefined): Record<string, PipeVisualState> {
  const result: Record<string, PipeVisualState> = Object.create(null)
  const processId = runtime?.activeProcess
  for (const pipe of drawing.pipes) {
    if (!derived || !processId || !pipe.pipeId) { result[pipe.id] = empty(pipe.pipeId ?? pipe.id); continue }
    if (derived.processId !== processId) { result[pipe.id] = empty(pipe.pipeId); continue }
    const declared = processPath(processId)
    if (declared) {
      // Every device in a recorded branch gates its own fill; parallel branches are merged with OR.
      const pressure = !!runtime?.pressure
      const devices = (runtime?.devices ?? {}) as Record<string, boolean | undefined>
      const variants = pathVariants(declared)
      const deviceUse = new Map<string, number>()
      for (const branch of variants) for (const step of branch.steps) if (step.kind === 'device') deviceUse.set(step.device, (deviceUse.get(step.device) ?? 0) + 1)
      const branches = variants.map(branch => {
        const own = branch.steps.filter(step => step.kind === 'device' && deviceUse.get(step.device) === 1).map(step => step.kind === 'device' ? step.device : '')
        const engaged = own.length === 0 || own.some(id => devices[id] === true)
        const allOpen = branch.steps.every(step => step.kind !== 'device' || devices[step.device] === true)
        let prefixOpen = true
        const states = new Map<string, PipeVisualState>()
        for (const step of branch.steps) {
          if (step.kind === 'device') {
            if (devices[step.device] !== true) prefixOpen = false
            continue
          }
          const filled = pressure && prefixOpen
          states.set(step.pipe, { pipeId: `${processId}.path.${step.pipe}`, medium: (filled ? branch.medium : 'empty') as MediumId, filled, flowing: filled && allOpen && step.flow !== false, forward: step.forward })
        }
        return { allOpen: allOpen && engaged, engaged, states }
      })
      // A branch that is actually running owns the shared pipes it declares; otherwise declaration order wins.
      const shown = new Map<string, PipeVisualState>()
      for (const branch of [...branches].sort((a, b) => Number(b.allOpen) - Number(a.allOpen))) {
        for (const [pipe, state] of branch.states) {
          const previous = shown.get(pipe)
          if (!previous || (state.filled && !previous.filled) || (state.flowing && !previous.flowing)) shown.set(pipe, state)
        }
      }
      // The chain was recorded on one drawing; other pages are matched by their device pair.
      const sameScene = declared.scene === sceneId
      const pairKey = (pair: readonly string[]) => [...pair].slice(0, 2).sort().join('>')
      const chainByPair = new Map<string, string>()
      const sceneEntries = evidence.pages[sceneId] ?? {}
      if (!sameScene) {
        const sourceEntries = evidence.pages[declared.scene] ?? {}
        for (const pipeId of shown.keys()) {
          const pair = sourceEntries[pipeId]?.pair
          if (pair) chainByPair.set(pairKey(pair), pipeId)
        }
      }
      for (const shape of drawing.pipes) {
        const pipeId = String(shape.pipeId)
        // When this page already carries overview pipe ids, only the exact id may match; pairing is ambiguous there.
        const sharesOverviewIds = pipeId in (evidence.pages[declared.scene] ?? {})
        const chainPipe = shown.has(pipeId) ? pipeId : (sharesOverviewIds ? undefined : (() => { const pair = sceneEntries[pipeId]?.pair; return pair ? chainByPair.get(pairKey(pair)) : undefined })())
        const state = chainPipe ? shown.get(chainPipe) : undefined
        result[shape.id] = state ? { ...state, pipeId: `${processId}.path.${chainPipe}` } : empty(shape.pipeId ?? shape.id)
      }
      return result
    }
    const entry = evidence.pages[sceneId]?.[String(pipe.pipeId)]
    if (!entry) { result[pipe.id] = empty(pipe.pipeId); continue }
    const hits = resolveFlowEdges(entry.pair, processId)
    const edgeResults = hits.map(hit => ({ hit, edge: derived.edges[hit.edgeId] as CoreEdge | undefined })).filter((item): item is {hit: CoreHit; edge: CoreEdge} => !!item.edge)
    if (!edgeResults.length || edgeResults.length !== hits.length || edgeResults.some(item => item.edge.conflict || item.hit.forward !== hits[0]?.forward)) { result[pipe.id] = empty(pipe.pipeId); continue }
    const states = edgeResults.map(x => x.edge)
    const first = states[0]!
    if (!states.every(x => x.filled === first.filled && x.flowing === first.flowing && x.media.join('|') === first.media.join('|'))) { result[pipe.id] = empty(pipe.pipeId); continue }
    const hit = edgeResults[0]!.hit
    result[pipe.id] = { pipeId: hit.edgeId, medium: (first.media[0] ?? 'empty') as MediumId, filled: first.filled, flowing: first.filled && first.flowing, forward: hit.forward }
  }
  return result
}

function empty(pipeId: string): PipeVisualState { return { pipeId, medium: 'empty', filled: false, flowing: false, forward: true } }
export function mappingCounts(sceneId: string, drawing: PipeDrawing): { total: number; mapped: number; unmapped: number } {
  const entries = evidence.pages[sceneId] ?? {}
  const mapped = drawing.pipes.filter(pipe => !!pipe.pipeId && !!entries[String(pipe.pipeId)] && (sceneId === 'bunkering' || sceneId === 'bunkering-front' ? ['bunkering','bunkering-purge'] : processes.map(p => p.id)).some(id => resolveFlowEdges(entries[String(pipe.pipeId)]!.pair, id).length > 0)).length
  return { total: drawing.pipes.length, mapped, unmapped: drawing.pipes.length - mapped }
}

