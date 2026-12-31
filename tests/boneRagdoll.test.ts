import { describe, expect, test } from 'bun:test'
import { Bone, Group, Vector3 } from 'three'
import { BoneRagdoll } from '@/lib/boneRagdoll'

/** Something about as tall as one of them, with the bones they all have */
function figure() {
  const root = new Group(), add = (name: string, to: Group | Bone, x: number, y: number, z = 0) => { const b = new Bone(); b.name = name; b.position.set(x, y, z); to.add(b); return b }
  const hips = add('hips', root, 0, 1), spine = add('spine', hips, 0, 0.2), chest = add('chest', spine, 0, 0.25); add('head', chest, 0, 0.35)
  for (const [n, s] of [['L', 1], ['R', -1]] as const) { const u = add(`upperArm${n}`, chest, s * 0.28, 0.2), f = add(`foreArm${n}`, u, s * 0.3, 0); add(`hand${n}`, f, s * 0.3, 0); const t = add(`thigh${n}`, hips, s * 0.13, -0.05), k = add(`shin${n}`, t, 0, -0.45); add(`foot${n}`, k, 0, -0.45) }
  root.updateMatrixWorld(true); return root
}
const deck = { floor: () => 0, contact: () => null }, place = (root: Group, name: string) => root.getObjectByName(name)!.getWorldPosition(new Vector3()), quiet = () => 0.5
describe('one of the cargo hold’s, falling down', () => {
  test('starts exactly as it was standing', () => { const root = figure(), before = ['handL', 'footR', 'head'].map(n => place(root, n)), rag = new BoneRagdoll(root, new Vector3(), null, quiet); rag.pose(); root.updateMatrixWorld(true); ['handL', 'footR', 'head'].forEach((n, i) => expect(place(root, n).distanceTo(before[i])).toBeLessThan(0.02)) })
  test('ends up on the floor, not through it, and in one piece', () => {
    const root = figure(), long = place(root, 'upperArmL').distanceTo(place(root, 'handL')), rag = new BoneRagdoll(root, new Vector3(0, 1, 4), new Vector3(0, 1.4, 0), quiet)
    for (let i = 0; i < 360; i++) rag.step(1 / 60, deck); rag.pose(); root.updateMatrixWorld(true)
    for (const n of ['hips', 'chest', 'head', 'handL', 'handR', 'footL', 'footR']) { const y = place(root, n).y; expect(y).toBeGreaterThan(-0.12); expect(y).toBeLessThan(0.75) }
    expect(place(root, 'upperArmL').distanceTo(place(root, 'handL'))).toBeLessThan(long + 0.03); expect(place(root, 'hips').z).toBeGreaterThan(0.2); expect(rag.thud).toBeGreaterThan(1)
    for (let i = 0; i < 900 && !rag.still; i++) rag.step(1 / 60, deck); expect(rag.still).toBe(true)
  })
  test('gets up again the way it was', () => { const root = figure(), before = place(root, 'footL'), rag = new BoneRagdoll(root, new Vector3(3, 1, 0)); for (let i = 0; i < 90; i++) rag.step(1 / 60, deck); rag.pose(); rag.restore(); root.updateMatrixWorld(true); expect(place(root, 'footL').distanceTo(before)).toBeLessThan(1e-6) })
})
