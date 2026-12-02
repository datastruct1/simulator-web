import {initialOxygen,nextOxygen,type OxygenReading} from './oxygen'
export type InertingReadings=Readonly<Record<'Do201'|'Do202'|'Do203',OxygenReading>>
export function initialInertingReadings():InertingReadings{return Object.freeze({Do201:initialOxygen('Do201'),Do202:initialOxygen('Do202'),Do203:initialOxygen('Do203')})}
/** This updates only qualitative sensor trends; it does not infer valve flow or process completion. */
export function tickInertingReadings(readings:InertingReadings,flowId:string|null,deltaSeconds:number,ratePerSecond=.03,completed=false):InertingReadings{
 const inerting=flowId==='ship-inerting'||flowId==='shore-inerting'
 return Object.freeze(Object.fromEntries((['Do201','Do202','Do203'] as const).map(id=>[id,nextOxygen(readings[id],inerting,completed,deltaSeconds,ratePerSecond)])) as unknown as InertingReadings)
}