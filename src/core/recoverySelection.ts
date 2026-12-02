import type { Branch } from './auxiliaryBranches'
/** Deprecated: recovery-waste is a single WPF snapshot-backed flow; there are no selectable source branches. */
export const recoveryModes:readonly Readonly<{id:string;label:string}>[]=Object.freeze([])
export const allRecoveryIds:readonly string[]=Object.freeze([])
export function recoveryBranches(_selected:readonly string[]):readonly Branch[]{if(_selected.length)throw Error('Recovery source selection was removed');return Object.freeze([])}
export type RecoveryMode='all'
export function selectedRecoveryIds(mode:RecoveryMode):readonly string[]{if(mode!=='all')throw Error('Recovery source selection was removed');return Object.freeze([])}
