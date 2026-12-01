import {shallowReactive} from 'vue'
import * as core from './core/index'
import type {Runtime,Command,DerivedState} from './core/index'
export class RevolutionSessionAdapter {

 private readonly api = core

 readonly state: {runtime?:Runtime;derived?:DerivedState}=shallowReactive<{runtime?:Runtime;derived?:DerivedState}>({})
 private subscribers=new Set<(runtime:Runtime,derived:DerivedState)=>void>()
 initialize():Runtime{if(!this.state.runtime){this.state.runtime=this.api.initialRuntime();this.state.derived=this.api.deriveRuntime(this.state.runtime);this.publish()}return this.state.runtime}
 get runtime(){return this.state.runtime}
 get derived(){return this.state.derived}
 subscribe(fn:(runtime:Runtime,derived:DerivedState)=>void){this.subscribers.add(fn);return()=>this.subscribers.delete(fn)}
 private publish(){if(this.runtime&&this.derived)for(const fn of this.subscribers)fn(this.runtime,this.derived)}
 dispatch(command:Command){if(!this.api||!this.runtime)throw Error('Revolution core is not initialized');this.state.runtime=this.api.dispatch(this.runtime,command);this.state.derived=this.api.deriveRuntime(this.runtime);this.publish();return this.runtime}
 start(id:string){this.initialize();return this.dispatch({type:'start',processId:id,statePolicy:'reset'})}
 reset(){this.state.runtime=this.api.initialRuntime();this.state.derived=this.api.deriveRuntime(this.state.runtime);this.publish()}
 stop(){return this.dispatch({type:'stop'})}
 isRegistered(id:string){return this.api.equipmentIds.has(id)}
 operate(id:string,active:boolean,origin:'manual'|'demo'|'free-manual'='manual'){this.initialize();return this.dispatch({type:'device',businessId:id,active,origin})}
 sceneDevice(target:Record<string,import('../../types/scene').SceneDevice>,id:string){if(!this.runtime||!this.derived||!this.isRegistered(id)||this.derived.processId!==this.runtime.activeProcess)return undefined;const value=this.runtime.devices[id],old=target[id];if(typeof value!=='boolean'||!old)return undefined;Object.assign(old,{value:value?100:0,working:value,mode:`Revolution core · ${this.runtime.activeProcess??'idle'}`});return old}
 derive():DerivedState{if(!this.api||!this.runtime)throw Error('core not initialized');return this.api.deriveRuntime(this.runtime)}
}
export const revolutionSession=new RevolutionSessionAdapter()
export function writeCoreDevice(target:Record<string,import('../../types/scene').SceneDevice>,id:string){return revolutionSession.sceneDevice(target,id)}
