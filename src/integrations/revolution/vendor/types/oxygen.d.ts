/** Qualitative exponential approach, not a calibrated physical model. */
export type OxygenReading = Readonly<{
    sensorId: 'Do201' | 'Do202' | 'Do203';
    valuePercentVv: number;
    updateCutOff: boolean;
}>;
export declare const AMBIENT_OXYGEN_PERCENT_VV = 21.5;
export declare const INERTED_OXYGEN_MAX_PERCENT_VV = 3;
export declare function initialOxygen(sensorId: OxygenReading['sensorId']): OxygenReading;
/** Completion is an external explicit assertion, not inferred from this trend. Freeze always wins. */
export declare function nextOxygen(reading: OxygenReading, inertingActive: boolean, inertingComplete: boolean, elapsedSeconds: number, ratePerSecond?: number): OxygenReading;
