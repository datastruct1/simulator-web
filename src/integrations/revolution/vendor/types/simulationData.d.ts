import { type OxygenReading } from './oxygen';
export type InertingSnapshot = Readonly<Record<'Do201' | 'Do202' | 'Do203', OxygenReading>>;
export declare function initialSensors(): InertingSnapshot;
export declare function advanceSensors(s: InertingSnapshot, processId: string | null, devices: Readonly<Record<string, boolean>>, inventory: Readonly<Record<string, boolean>>, pressure: boolean, dt: number): InertingSnapshot;
export declare function procedureReadiness(processId: string, devices: Readonly<Record<string, boolean>>): Readonly<{
    ready: boolean;
    missing: readonly string[];
    ordered: boolean;
}>;
