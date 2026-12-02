/** User decision: no automatic temperature or liquid-level movement until supported parameters exist. */
export type StaticMeasurementId='T101.level'|'T102.level'|'glycol.temperature'
export type StaticMeasurements=Readonly<Record<StaticMeasurementId,number|null>>
export const INITIAL_STATIC_MEASUREMENTS:StaticMeasurements=Object.freeze({'T101.level':null,'T102.level':null,'glycol.temperature':null})
/** A tick never invents an initial value or updates these measurements. */
export function keepMeasurements(values:StaticMeasurements):StaticMeasurements{return values}
