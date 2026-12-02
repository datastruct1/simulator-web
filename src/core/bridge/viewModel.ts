import type { Runtime, DerivedState } from '../index'
import type { SceneDevice } from '../../types/scene'
import { isRevolutionDeviceId } from './deviceIds'

/** Apply only core-owned booleans; preserve WPF presentation metadata. */
export function applyCoreDeviceFrame(target: Record<string, SceneDevice>, runtime: Runtime, _derived: DerivedState, pageDeviceIds: readonly string[]): void {
  for (const id of pageDeviceIds) {
    if (!isRevolutionDeviceId(id)) continue
    const active = runtime.devices[id]
    const current = target[id]
    if (typeof active !== 'boolean' || !current) continue
    Object.assign(current, { value: active ? 100 : 0, working: active, mode: 'Revolution core' })
    if (/^Rg00[123]$/.test(id)) Object.assign(current, { connected: active })
  }
}
/** Return only an authoritative measurement; absent values remain absent. */
export function readCoreMeasurement(runtime: Runtime, id: string): number | undefined {
  const sensors = runtime.sensors as Record<string, { valuePercentVv?: unknown } | number | undefined>
  const sensor = sensors[id]
  const value = typeof sensor === 'number' ? sensor : sensor?.valuePercentVv
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

export function coreSwitch(frame: DerivedState | undefined, id: string) {
  const working = frame?.devices[id] === true
  return { working, value: working ? 100 : 0, connected: working }
}
