/** User decision: no automatic temperature or liquid-level movement until supported parameters exist. */
export type StaticMeasurementId = 'T101.level' | 'T102.level' | 'glycol.temperature';
export type StaticMeasurements = Readonly<Record<StaticMeasurementId, number | null>>;
export declare const INITIAL_STATIC_MEASUREMENTS: StaticMeasurements;
/** A tick never invents an initial value or updates these measurements. */
export declare function keepMeasurements(values: StaticMeasurements): StaticMeasurements;
