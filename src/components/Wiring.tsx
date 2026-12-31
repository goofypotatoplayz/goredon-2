import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, CatmullRomCurve3, Color, Group, InstancedMesh, Matrix4, Quaternion, TubeGeometry, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Backbone, BONES } from '@/lib/backbone'
import { sparks } from '@/lib/burstsOf'
import { from, playBuzzSound, playZapSound } from '@/lib/gameSounds'
import { noodles, tuft } from '@/lib/noodle'
import { BoneMaterial, Noodles } from './Gore'

/**
 * WHAT ELSE IS IN AN ARM. There is meat, and there is bone, and running through the middle of both of them is the loom: six
 * colours of wire, and the stuff they are packed in, which glows, and which nobody has got off a carpet yet.
 */
const nothing = () => {}
export const WIRES = ['#e0382b', '#f0c02c', '#2fb35c', '#e9e6dc', '#ff7f2a', '#3a3f48'] as const, GOO = '#a6ff2b'
const ends = new Map<number, { wires: BufferGeometry; goo: BufferGeometry }>()
const looseEnds = (which: number) => { let made = ends.get(which); if (!made) ends.set(which, made = {
  wires: noodles(tuft({ seed: 31 + which * 7, count: 10, spread: 0.55, long: [1.8, 5.4], r: [0.045, 0.075], colours: WIRES, thin: 0.95, limp: 0.8, base: 0.3 }), 14),
  goo: noodles(tuft({ seed: 47 + which * 5, count: 7, spread: 0.6, long: [0.9, 4.2], r: [0.07, 0.17], colours: ['#ffffff', '#e9ffc4'], thin: 0.3, limp: 1, pinched: 1, base: 0.25 }), 12),
}); return made }
let hummed = 0
/** Spits, now and then, and says so if anybody is near enough */
export function spit(at: Vector3, eyes: Vector3, many = 7) {
  const metres = at.distanceTo(eyes); if (metres > 16) return
  sparks(at, UP, many, 2.2); const now = performance.now(); if (now - hummed < 260) return
  hummed = now; from({ x: at.x, y: at.y, z: at.z }, () => many > 12 ? playZapSound(0.5 * (1 - metres / 17)) : playBuzzSound(0.4 * (1 - metres / 17)))
}
const UP = new Vector3(0, 1, 0)
let turns = 0
/** The torn end of the loom, for a limb that thick. Points up its own Y axis, like the stump it comes out of. */
export function LiveEnds({ radius }: { radius: number }) {
  const [parts] = [useMemo(() => looseEnds(turns++ % 3), [])], root = useRef<Group>(null), s = useRef({ next: 0.1, age: 0 }), v = useMemo(() => ({ at: new Vector3(), eyes: new Vector3() }), [])
  useFrame(({ camera }, delta) => {
    const x = s.current; x.age += delta; if (!root.current || (x.next -= delta) > 0) return
    // It never quite stops
    x.next = (0.12 + Math.random() * 1.1) * (1 + Math.min(6, x.age * 0.35)); let node: Group['parent'] = root.current; while (node) { if (!node.visible) return; node = node.parent }
    spit(root.current.getWorldPosition(v.at), camera.getWorldPosition(v.eyes), x.age < 0.4 ? 16 : 6)
  })
  return <group ref={root} scale={radius} name="live-ends"><Noodles shape={parts.wires} wet={false} /><Noodles shape={parts.goo} glow={GOO} /></group>
}

/** The same loom while it is still in one piece at both ends: one long, one thick, and meant to be stretched */
let loom: { wires: BufferGeometry; goo: BufferGeometry } | null = null
function strung(count: number, r: number, far: number, seed: number, colours: readonly string[]) {
  return mergeGeometries(Array.from({ length: count }, (_, i) => {
    const a = i * 2.4 + seed, d = far * (0.55 + (i * 0.37 % 1) * 0.6), shape = new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 8 }, (_, k) => { const t = k / 7, w = d * (0.75 + 0.5 * Math.sin(t * Math.PI)); return new Vector3(Math.sin(a + t * 2.6) * w + Math.sin(k * 2.1 + i) * 0.1, t, Math.cos(a + t * 2.6) * w + Math.cos(k * 1.7 + i) * 0.1) })), 26, 1, 6)
    const at = shape.getAttribute('position'), n = shape.getAttribute('normal'), paint = new Float32Array(at.count * 3), c = new Color(colours[i % colours.length])
    // As round as it would be if it were as wide as it is long, which it is not
    for (let k = 0; k < at.count; k++) { const t = Math.floor(k / 7) / 26, thick = r * (seed ? 1 : 0.5 + 1.6 * Math.abs(t - 0.5) ** 1.3 * 2); at.setXYZ(k, at.getX(k) + n.getX(k) * (thick - 1), t, at.getZ(k) + n.getZ(k) * (thick - 1)); c.toArray(paint, k * 3) }
    shape.setAttribute('color', new BufferAttribute(paint, 3)); shape.computeVertexNormals(); return shape
  }))!
}
export function Loom() {
  const parts = loom ??= { wires: strung(6, 0.075, 0.62, 1, WIRES), goo: strung(5, 0.17, 0.8, 0, ['#ffffff']) }
  return <><mesh geometry={parts.wires} raycast={nothing}><meshStandardMaterial vertexColors roughness={0.38} metalness={0.05} /></mesh><mesh geometry={parts.goo} raycast={nothing}><meshStandardMaterial color={GOO} emissive={GOO} emissiveIntensity={0.8} roughness={0.06} transparent opacity={0.82} depthWrite={false} /></mesh></>
}

const ONE = () => 1
/** A backbone, hanging out of a head. `neck` fills in where, and which way it came out, and says whether there is one to see. Drawn in the world. */
export function SpineTail({ neck, floor, joint, big = ONE }: { /** How many times as big as it was made it looks from here */ big?: () => number; neck: (at: Vector3, down: Vector3) => boolean; floor: (at: Vector3) => number; /** What each piece of it looks like */ joint: BufferGeometry }) {
  const mesh = useRef<InstancedMesh>(null), bones = useMemo(() => new Backbone(), []), v = useMemo(() => ({ at: new Vector3(), down: new Vector3(), turn: new Quaternion(), roll: new Quaternion(), size: new Vector3(), world: new Vector3(), place: new Matrix4() }), [])
  useFrame((_, delta) => {
    const node = mesh.current; if (!node) return
    node.visible = neck(v.at, v.down); if (!node.visible) return
    // It hangs in metres of its own, whoever is looking
    const k = big(); node.scale.setScalar(k); bones.step(Math.min(delta, 0.05), v.at.divideScalar(k), v.down, k === 1 ? floor : at => floor(v.world.copy(at).multiplyScalar(k)) / k)
    // Smaller towards the bottom, the way they are
    for (let i = 0; i < BONES; i++) node.setMatrixAt(i, v.place.compose(bones.at[i], bones.lie(i, v.turn).multiply(v.roll.setFromAxisAngle(UP, i * 0.13)), v.size.setScalar(1.25 - i * 0.045)))
    node.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} name="spine" args={[joint, undefined, BONES]} frustumCulled={false} castShadow raycast={nothing}><BoneMaterial /></instancedMesh>
}
