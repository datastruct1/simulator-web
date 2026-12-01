import { equipment } from './core/index'

// Exact published business IDs; the reducer still owns per-flow command authorization.
const ids = new Set(equipment.map(item => item.businessId))
export function isRevolutionDeviceId(value: string): boolean { return ids.has(value) }
