import { BufferGeometry, Float32BufferAttribute, Plane, Vector3 } from 'three'

/** Clip a convex mechanical shell against the user's actual slash plane, then close its cut polygon. */
export function sliceConvex(source: BufferGeometry, plane: Plane, positive: boolean) {
  const geometry = source.index ? source.toNonIndexed() : source.clone()
  const positions = geometry.getAttribute('position')
  const skin: number[] = [], cap: number[] = [], intersections: Vector3[] = []
  const distance = (p: Vector3) => plane.distanceToPoint(p) * (positive ? 1 : -1)
  const emit = (out: number[], a: Vector3, b: Vector3, c: Vector3) => out.push(...a.toArray(), ...b.toArray(), ...c.toArray())
  for (let i = 0; i < positions.count; i += 3) {
    const triangle = [0, 1, 2].map(j => new Vector3().fromBufferAttribute(positions, i + j))
    const polygon: Vector3[] = []
    triangle.forEach((a, j) => {
      const b = triangle[(j + 1) % 3], da = distance(a), db = distance(b)
      if (da >= 0) polygon.push(a)
      if ((da >= 0) !== (db >= 0)) {
        const p = a.clone().lerp(b, da / (da - db))
        polygon.push(p)
        if (!intersections.some(q => q.distanceToSquared(p) < 1e-9)) intersections.push(p)
      }
    })
    for (let j = 1; j < polygon.length - 1; j++) emit(skin, polygon[0], polygon[j], polygon[j + 1])
  }
  geometry.dispose()
  if (intersections.length < 3 || skin.length === 0) return null
  const center = intersections.reduce((sum, p) => sum.add(p), new Vector3()).multiplyScalar(1 / intersections.length)
  const normal = plane.normal.clone().multiplyScalar(positive ? -1 : 1)
  const u = new Vector3().crossVectors(normal, Math.abs(normal.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize()
  const v = new Vector3().crossVectors(normal, u)
  intersections.sort((a, b) => Math.atan2(a.clone().sub(center).dot(v), a.clone().sub(center).dot(u)) - Math.atan2(b.clone().sub(center).dot(v), b.clone().sub(center).dot(u)))
  intersections.forEach((p, i) => emit(cap, center, p, intersections[(i + 1) % intersections.length]))
  const result = new BufferGeometry()
  result.setAttribute('position', new Float32BufferAttribute([...skin, ...cap], 3))
  // Planar cut UVs in the cut plane, not world XY (vertical cuts must keep visible folds).
  const uv: number[] = []
  const all = [...skin, ...cap]
  for (let i = 0; i < all.length; i += 3) {
    const p = new Vector3(all[i], all[i + 1], all[i + 2]).sub(center)
    uv.push(p.dot(u) * 2.8 + 0.5, p.dot(v) * 2.8 + 0.5)
  }
  result.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  result.addGroup(0, skin.length / 3, 0); result.addGroup(skin.length / 3, cap.length / 3, 1)
  result.computeVertexNormals(); result.computeBoundingSphere()
  return result
}
