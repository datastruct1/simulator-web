import type { PortName } from './portGraph'

export interface Endpoint { businessId: string; port: PortName }

function fnv1a(text: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

/** 物理边不区分方向：同一对设备端口无论谁画成起点都是同一条边。 */
export function physicalEdgeKey(a: Endpoint, b: Endpoint): string {
  return [`${a.businessId}:${a.port}`, `${b.businessId}:${b.port}`].sort().join('>')
}

/** 稳定物理边 ID：只由端点业务位号与语义端口决定，与流程、几何、名称无关。 */
export function physicalEdgeId(a: Endpoint, b: Endpoint): string {
  return `edge.${fnv1a(physicalEdgeKey(a, b))}`
}

export function revisionOf(text: string): string {
  return fnv1a(text)
}
