import {loadRevolutionCore} from './core'
/** Calls the bundled core's explicit endpoint-pair lookup; no duplicate topology algorithm. */
export async function lookupPipeEdges(pair: readonly [string,string], processId: string) {
 const core=await loadRevolutionCore()
 return core.resolveFlowEdges(pair,processId)
}
