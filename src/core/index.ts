/** Public browser entry: local core source is the only implementation (no build artifact to sync). */
export * from './embed'
export type RevolutionCoreApi = typeof import('./embed')
export type CoreEdgeView = import('./topology').EdgeResult
export async function loadRevolutionCore(): Promise<RevolutionCoreApi> { return import('./embed') }
