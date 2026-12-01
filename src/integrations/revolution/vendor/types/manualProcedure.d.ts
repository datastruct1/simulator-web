export type ManualProcedureState = Readonly<{
    processId: string;
    step: number;
    lastBusinessId: string | null;
    violations: readonly string[];
    complete: false;
}>;
export declare function initialManualProcedure(processId: string): ManualProcedureState;
export declare function applyManualProcedureEvent(state: ManualProcedureState, businessId: string, active: boolean): ManualProcedureState;
