import type { DerivedState, Runtime } from './core'
import type { PipeDrawing } from '../../components/scene/pipingGeometry'
import type { PipeVisualState, MediumId } from '../../types/piping'
import { pipeEdgeEvidence } from './evidence/pipe-edge-map'
import { processes, resolveFlowEdges } from './core/index'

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

