import { type Topology } from './topology';
/** User-confirmed independent visual boundaries, not claims of physical discharge. */
export declare function shoreTopology(pressureAvailable: boolean): Topology;
export declare function resolveShore(devices: Readonly<Record<string, boolean>>, pressureAvailable: boolean, running: boolean): Readonly<Record<string, Readonly<{
    media: readonly string[];
    filled: boolean;
    flowing: boolean;
    conflict: boolean;
}>>>;
