/** Qualitative exponential approach, not a calibrated physical model. */
export type OxygenReading = Readonly<{ sensorId:'Do201'|'Do202'|'Do203'; valuePercentVv:number; updateCutOff:boolean }>
export const AMBIENT_OXYGEN_PERCENT_VV=21.5
export const INERTED_OXYGEN_MAX_PERCENT_VV=3
export function initialOxygen(sensorId:OxygenReading['sensorId']):OxygenReading { if(!['Do201','Do202','Do203'].includes(sensorId))throw new RangeError('Unknown sensor');return Object.freeze({sensorId,valuePercentVv:AMBIENT_OXYGEN_PERCENT_VV,updateCutOff:false}) }
/** Completion is an external explicit assertion, not inferred from this trend. Freeze always wins. */
export function nextOxygen(reading:OxygenReading,inertingActive:boolean,inertingComplete:boolean,elapsedSeconds:number,ratePerSecond=0.03):OxygenReading {
 if (!['Do201','Do202','Do203'].includes(reading.sensorId)||!Number.isFinite(reading.valuePercentVv)||reading.valuePercentVv<0||reading.valuePercentVv>100||typeof reading.updateCutOff!=='boolean'||!Number.isFinite(elapsedSeconds)||elapsedSeconds<0||!Number.isFinite(ratePerSecond)||ratePerSecond<0||typeof inertingActive!=='boolean'||typeof inertingComplete!=='boolean') throw new RangeError('Invalid oxygen state, phase, or rate')
 if(reading.updateCutOff)return Object.freeze({...reading})
 if(inertingComplete)return Object.freeze({...reading,valuePercentVv:INERTED_OXYGEN_MAX_PERCENT_VV})
 if(!inertingActive||elapsedSeconds===0)return Object.freeze({...reading})
 const value=3+(reading.valuePercentVv-3)*Math.exp(-ratePerSecond*elapsedSeconds)
 return Object.freeze({...reading,valuePercentVv:value})
}