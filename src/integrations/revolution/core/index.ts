/** Public browser entry: upstream build artifact only. */
export * from '../vendor/revolution-core.mjs'
export type RevolutionCoreApi = typeof import('../vendor/revolution-core.mjs')
export type CoreEdgeView = import('../vendor/types/topology').EdgeResult
export function loadRevolutionCore(): Promise<RevolutionCoreApi> { return import('../vendor/revolution-core.mjs') }
