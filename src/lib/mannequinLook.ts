import { Bone, BufferAttribute, MathUtils, Mesh, SkinnedMesh, Vector3 } from 'three'
import type { Object3D } from 'three'

/**
 * A shop dummy, and nothing but: bald, blank and bare plastic, the way it stood in the window. The model came out rather square,
 * so this gives it the figure dresses are hung on. It works on the model at rest, arms held out to the sides.
 */
const bell = (at: number, middle: number, wide: number) => Math.exp(-(((at - middle) / wide) ** 2))

/** Where one point of the skin goes. Narrow in the waist and wrists, round in the hip and chest. */
export function figure(x: number, y: number, z: number, armHeight: number): [number, number, number] {
  const arm = MathUtils.smoothstep(Math.abs(x), 0.15, 0.24) * (y > 1.2 ? 1 : 0), body = 1 - arm, side = Math.sign(x)
  // Each leg thins about its own middle, not the body's: a slim knee and a fine ankle
  const middle = side * 0.1, leg = 1 - bell(y, 0.47, 0.1) * 0.08 - bell(y, 0.12, 0.13) * 0.12 - 0.04, above = MathUtils.smoothstep(y, 0.74, 0.88)
  const waist = bell(y, 1.17, 0.085), hip = bell(y, 0.94, 0.11), neck = bell(y, 1.5, 0.05), shoulder = bell(y, 1.4, 0.05)
  const wide = 1 + body * (hip * 0.07 - waist * 0.15 - neck * 0.14 - shoulder * 0.04), deep = 1 + body * (hip * 0.06 - waist * 0.09 - neck * 0.14), slim = 1 - arm * 0.24
  // The chest is moulded into the plastic, one shallow curve either side, with no detail at all
  const chest = z > 0 ? bell(y, 1.305, 0.062) * bell(Math.abs(x), 0.072, 0.052) * MathUtils.smoothstep(z, 0, 0.06) * body * 0.014 : 0
  return [MathUtils.lerp(middle + (x - middle) * leg, x * wide, above), arm ? armHeight + (y - armHeight) * slim : y, z * MathUtils.lerp(leg, deep, above) * slim + chest]
}

/** Shapes the model once. It is kept between visits, and so is this. */
export function shapeMannequin(model: Object3D) {
  if (model.userData.shaped) return
  let body: SkinnedMesh | null = null
  model.traverse(node => { if (node instanceof Mesh) { node.raycast = () => {}; node.frustumCulled = false } if (node instanceof SkinnedMesh) body ??= node })
  const mesh = body as SkinnedMesh | null
  if (!mesh) return
  const geometry = mesh.geometry = mesh.geometry.clone(), position = geometry.getAttribute('position') as BufferAttribute, at: Record<string, Vector3> = {}
  // Where each joint is with nobody posing it, worked out from the bones themselves
  const joint = (bone: Object3D, base: Vector3) => { const here = base.clone().add(bone.userData.start ??= bone.position.clone()); at[bone.name] = here; bone.children.forEach(child => { if (child instanceof Bone) joint(child, here) }) }
  joint(mesh.skeleton.bones.find(b => !(b.parent instanceof Bone))!, new Vector3())
  for (let i = 0; i < position.count; i++) position.setXYZ(i, ...figure(position.getX(i), position.getY(i), position.getZ(i), at.upperArmL.y))
  geometry.computeVertexNormals()
  model.userData.shaped = true
}
