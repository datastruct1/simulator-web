/**
 * Adapters between the process runtime and the assessment executor.
 *
 * The runtime stores booleans per device; the WPF recorder fed valve degree/100 (1 for fully open)
 * and 0/1 for pumps and engines, so a boolean maps to 1/0. Sensors contribute their raw %V/V value;
 * unconfigured measurements (null) are omitted so the rule evaluates as unmet instead of a fake 0.
 */
import type { Frame, Origin } from './executor'
import type { Runtime, Event } from '../runtime'

/** Snapshot adapter: convert one runtime state into an assessment frame. */
export function frameFromRuntime(runtime: Runtime, origin: Origin = 'manual'): Frame {
  const changes: Record<string, number> = {}
  for (const [id, active] of Object.entries(runtime.devices)) if (typeof active === 'boolean') changes[id] = active ? 1 : 0
  for (const [id, reading] of Object.entries(runtime.sensors)) {
    if (reading && typeof reading.valuePercentVv === 'number' && Number.isFinite(reading.valuePercentVv)) changes[id] = reading.valuePercentVv
  }
  for (const [id, value] of Object.entries(runtime.measurements)) if (typeof value === 'number' && Number.isFinite(value)) changes[id] = value
  return Object.freeze({ origin, changes: Object.freeze(changes) })
}

/**
 * Turns a replayed event log into manual frames.
 * Only `device-changed` events with origin `manual` count; demo events, start/stop, pressure,
 * inventory and tick events are skipped so demonstration or preset loading can never score.
 */
export function manualFramesFromEvents(events: readonly Event[]): readonly Frame[] {
  if (!Array.isArray(events)) throw new TypeError('Invalid event list')
  const frames: Frame[] = []
  for (const event of events) {
    if (event.type !== 'device-changed') continue
    if (event.origin !== 'manual') continue
    frames.push(Object.freeze({ origin: 'manual' as const, changes: Object.freeze({ [event.businessId]: event.active ? 1 : 0 }) }))
  }
  return Object.freeze(frames)
}
