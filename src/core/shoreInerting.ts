/** Qualitative reproduction of the WPF animation gate, not a physical or safety model. */
export type Device = { id:string; businessId:string; legacyName:string; kind:'valve'|'hose' }
export const devices: readonly Device[] = [
 {id:'device.valve.nitrogen-bunkering-check',businessId:'V1004',legacyName:'氮气加注止回阀',kind:'valve'},
 {id:'device.valve.nitrogen-bunkering-emergency',businessId:'M1005',legacyName:'氮气加注紧急切断阀',kind:'valve'},
 {id:'device.valve.vapor-return-breakaway',businessId:'M1001',legacyName:'气相回收拉断保护阀',kind:'valve'},
 {id:'device.valve.liquid-bunkering-breakaway',businessId:'M1002',legacyName:'液相加注拉断保护阀',kind:'valve'},
 {id:'device.valve.vapor-inlet-vent',businessId:'V1603',legacyName:'气相管路入口气体排放阀',kind:'valve'},
 {id:'device.valve.liquid-inlet-vent',businessId:'V1604',legacyName:'液相管路入口气体排放阀',kind:'valve'},
 {id:'device.hose.fuel-tank-vapor-return',businessId:'Rg001',legacyName:'甲醇燃料仓返回气口软管',kind:'hose'},
 {id:'device.hose.methanol-bunkering-inlet',businessId:'Rg002',legacyName:'甲醇加注进口软管',kind:'hose'},
]
export type State = Readonly<{ active:Readonly<Record<string,boolean>> }>
export function initialState():State { return Object.freeze({active:Object.freeze(Object.fromEntries(devices.map(d=>[d.id,false])))}) }
export function setDevice(state:State,id:string,active:boolean):State {
 if (!devices.some(d=>d.id===id) || typeof active!=='boolean') throw new Error('Invalid device command')
 return Object.freeze({active:Object.freeze({...state.active,[id]:active})})
}
export function validateState(input:unknown):State {
 if (!input || typeof input!=='object' || Array.isArray(input)) throw new Error('Invalid state')
 const active=(input as State).active
 if (!active || typeof active!=='object' || Array.isArray(active) || Object.keys(active).length!==devices.length || devices.some(d=>typeof active[d.id]!=='boolean')) throw new Error('Invalid device states')
 return Object.freeze({active:Object.freeze(Object.fromEntries(devices.map(d=>[d.id,active[d.id]])))})
}
export function evaluate(state:State) { const missing=devices.filter(d=>!state.active[d.id]); return { animationEnabled:missing.length===0, missing:missing.map(d=>d.businessId) } }
