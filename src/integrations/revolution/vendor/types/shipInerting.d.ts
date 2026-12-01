/** Qualitative operating condition, not topology or a completion/assessment rule. */
export declare const shipInertingValves: readonly string[];
export declare function shipInertingStatus(devices: Readonly<Record<string, boolean>>, pressure: boolean, running: boolean): Readonly<{
    nitrogenPathEnabled: boolean;
    missing: readonly string[];
}>;
