import { useSimulator } from '../../state/simulator'
import { faultKinds } from '../../data/tools'

export type FaultType = typeof faultKinds[number]['id']
export function injectConfiguredFault(_id: string, _type: FaultType, _value = 0, _message = '') {
  useSimulator().notify('核心尚不支持故障注入。', 'info')
}
export function resetConfiguredFault(_id: string) {
  useSimulator().notify('核心尚不支持故障复位。', 'info')
}
