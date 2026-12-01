export type ProcedureView = Readonly<{
    processId: string;
    active: boolean;
    stages: readonly Readonly<{
        name: string;
        ready: boolean;
        missing: readonly string[];
    }>[];
    activeStage: number | null;
    complete: false;
    medium: string;
    completion: 'unconfirmed';
}>;
export declare function evaluateProcedure(processId: string, activeProcess: string | null, devices: Readonly<Record<string, boolean>>, inventory: Readonly<Record<string, boolean>>, pressure: boolean): ProcedureView;
