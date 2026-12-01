import { type StaticMeasurements } from './staticMeasurements';
import { type InertingSnapshot } from './simulationData';
import { type ManualProcedureState } from './manualProcedure';
/** Separate equipment registry: membership is not inferred from a currently selected stage. */
export declare const equipmentIds: ReadonlySet<string>;
export type Command = Readonly<{
    type: 'start';
    processId: string;
    statePolicy: 'preserve' | 'reset' | 'preset';
    preset?: Readonly<Record<string, boolean>>;
}> | Readonly<{
    type: 'device';
    businessId: string;
    active: boolean;
    origin: 'manual' | 'demo' | 'free-manual';
}> | Readonly<{
    type: 'pressure';
    active: boolean;
}> | Readonly<{
    type: 'inventory';
    businessId: string;
    present: boolean;
}> | Readonly<{
    type: 'tick';
    deltaSeconds: number;
}> | Readonly<{
    type: 'stop';
}>;
export type Event = Readonly<{
    seq: number;
    type: 'started';
    processId: string;
    statePolicy: 'preserve' | 'reset' | 'preset';
    preset?: Readonly<Record<string, boolean>>;
}> | Readonly<{
    seq: number;
    type: 'device-changed';
    businessId: string;
    active: boolean;
    origin: 'manual' | 'demo' | 'free-manual';
}> | Readonly<{
    seq: number;
    type: 'pressure-changed';
    active: boolean;
}> | Readonly<{
    seq: number;
    type: 'inventory-changed';
    businessId: string;
    present: boolean;
}> | Readonly<{
    seq: number;
    type: 'tick';
    deltaSeconds: number;
}> | Readonly<{
    seq: number;
    type: 'stopped';
}>;
export type Runtime = Readonly<{
    activeProcess: string | null;
    pressure: boolean;
    devices: Readonly<Record<string, boolean>>;
    inventory: Readonly<Record<string, boolean>>;
    sensors: InertingSnapshot;
    measurements: StaticMeasurements;
    procedureState: ManualProcedureState | null;
    events: readonly Event[];
}>;
export declare const initialRuntime: () => Runtime;
export declare function isDeviceAllowedForProcess(processId: string, businessId: string): boolean;
export declare function dispatch(state: Runtime, command: Command): Runtime;
export declare function replay(events: readonly Event[]): Runtime;
