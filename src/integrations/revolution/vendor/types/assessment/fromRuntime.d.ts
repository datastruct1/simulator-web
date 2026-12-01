/**
 * Adapters between the process runtime and the assessment executor.
 *
 * The runtime stores booleans per device; the WPF recorder fed valve degree/100 (1 for fully open)
 * and 0/1 for pumps and engines, so a boolean maps to 1/0. Sensors contribute their raw %V/V value;
 * unconfigured measurements (null) are omitted so the rule evaluates as unmet instead of a fake 0.
 */
import type { Frame, Origin } from './executor';
import type { Runtime, Event } from '../runtime';
/** Snapshot adapter: convert one runtime state into an assessment frame. */
export declare function frameFromRuntime(runtime: Runtime, origin?: Origin): Frame;
/**
 * Turns a replayed event log into manual frames.
 * Only `device-changed` events with origin `manual` count; demo events, start/stop, pressure,
 * inventory and tick events are skipped so demonstration or preset loading can never score.
 */
export declare function manualFramesFromEvents(events: readonly Event[]): readonly Frame[];
