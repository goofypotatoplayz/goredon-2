import { BufferAttribute, SphereGeometry } from 'three'
import { FACE_REACH } from './facePaint'

let cap: SphereGeometry | null = null
/** The front of a head of radius 1, facing +Z, laid out so that seen from straight ahead it looks exactly like the picture */
export function faceCap() {
  if (cap) return cap
  const shape = new SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, FACE_REACH).rotateX(Math.PI / 2), at = shape.getAttribute('position'), wide = 2 * Math.sin(FACE_REACH), uv = new Float32Array(at.count * 2)
  for (let i = 0; i < at.count; i++) uv.set([0.5 + at.getX(i) / wide, 0.5 + at.getY(i) / wide], i * 2)
  shape.setAttribute('uv', new BufferAttribute(uv, 2))
  return cap = shape
}
