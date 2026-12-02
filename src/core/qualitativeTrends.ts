/** Explicitly configured teaching trends. Values and rates are NOT calibrated and are not completion thresholds. */
export type TrendKind='tank-level'|'temperature'
export type TrendUnit='mm'|'percent'|'celsius'
export type TrendSpec=Readonly<{id:string;kind:TrendKind;unit:TrendUnit;initial:number;minimum:number;maximum:number;ratePerSecond:number;source:'user-supplied'|'unconfigured'}>
export type TrendState=Readonly<{spec:TrendSpec;value:number;elapsedActiveSeconds:number}>
export type TrendEvent=Readonly<{type:'advance';seconds:number;transportEnabled:boolean}>|Readonly<{type:'reset'}>
export function createTrend(input:TrendSpec):TrendState{
 if(!input||typeof input!=='object'||typeof input.id!=='string'||!input.id.trim()||!['tank-level','temperature'].includes(input.kind)||!['mm','percent','celsius'].includes(input.unit)||!['user-supplied','unconfigured'].includes(input.source))throw new TypeError('Invalid trend definition')
 if((input.kind==='temperature')!==(input.unit==='celsius'))throw new TypeError('Incompatible unit')
 if(![input.initial,input.minimum,input.maximum,input.ratePerSecond].every(Number.isFinite)||input.minimum>=input.maximum||input.initial<input.minimum||input.initial>input.maximum)throw new RangeError('Invalid trend bounds')
 if(input.source==='unconfigured'&&input.ratePerSecond!==0)throw new RangeError('Unconfigured trend cannot advance')
 return Object.freeze({spec:Object.freeze({...input}),value:input.initial,elapsedActiveSeconds:0})
}
export function advanceTrend(state:TrendState,event:TrendEvent):TrendState{
 if(event?.type==='reset')return createTrend(state.spec)
 if(event?.type!=='advance'||typeof event.transportEnabled!=='boolean'||!Number.isFinite(event.seconds)||event.seconds<0||event.seconds>3600)throw new RangeError('Invalid trend event')
 if(!event.transportEnabled||state.spec.source==='unconfigured')return state
 const value=Math.min(state.spec.maximum,Math.max(state.spec.minimum,state.value+state.spec.ratePerSecond*event.seconds))
 return Object.freeze({...state,value,elapsedActiveSeconds:state.elapsedActiveSeconds+event.seconds})
}
/** Replay deterministic inputs only; transport eligibility must come from separately verified topology state. */
export function replayTrend(spec:TrendSpec,events:readonly TrendEvent[]):TrendState{if(!Array.isArray(events))throw new TypeError('Invalid events');return events.reduce(advanceTrend,createTrend(spec))}
