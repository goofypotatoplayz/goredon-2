import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Group, LatheGeometry, MathUtils, Mesh, Quaternion, SphereGeometry, TubeGeometry, Vector2, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { boneEnd, fringe, noodles, toothShape } from '@/lib/noodle'
import { BoneMaterial, Noodles, Stump } from './Gore'
import { Eyeball } from './Innards'
import { Rope, WetTissue } from './Rope'
import { Loom, spit } from './Wiring'
import { either, gore } from '@/lib/fleshTone'
import { fleshy } from '@/lib/fleshShader'
import type { WebGLProgramParametersWithUniforms } from 'three'

const meaty = (shader: WebGLProgramParametersWithUniforms) => fleshy(shader, { grain: 0.4, fat: 0.3 })

const nothing = () => {}
const UP = new Vector3(0, 1, 0)
/** Fills in both ends, in the world, and says how close it is to coming off: 0 to 1, or null when nobody is pulling */
export type Pulled = (from: Vector3, to: Vector3) => number | null
/** Skin gives before the rest does */
const SPLITS = 0.34

function buildStretch() {
  // Skin drawn out between two ends: narrow in the middle, and creased
  const skin = new LatheGeometry(Array.from({ length: 21 }, (_, i) => { const t = i / 20; return new Vector2(1 - 0.38 * Math.sin(t * Math.PI) ** 1.4 + 0.02 * Math.sin(t * 60), t) }), 18)
  const cords = mergeGeometries(Array.from({ length: 7 }, (_, i) => { const a = i * 2.4, far = 0.25 + (i * 0.37 % 1) * 0.5, tube = new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 6 }, (_, k) => { const t = k / 5; return new Vector3(Math.sin(a + t * 1.4) * far * (1 - 0.45 * Math.sin(t * Math.PI)) + Math.sin(k * 2.3 + i) * 0.07, t, Math.cos(a + t * 1.4) * far * (1 - 0.45 * Math.sin(t * Math.PI)) + Math.cos(k * 1.9 + i) * 0.07) })), 20, 1, 6), at = tube.getAttribute('position'), n = tube.getAttribute('normal'); for (let k = 0; k < at.count; k++) { const t = Math.floor(k / 7) / 20, r = (0.055 + (i % 3) * 0.028) * (1 + 1.1 * Math.abs(t - 0.5) ** 1.5 * 2); at.setXYZ(k, at.getX(k) + n.getX(k) * (r - 1), t, at.getZ(k) + n.getZ(k) * (r - 1)) } tube.computeVertexNormals(); return tube }))!
  // One joint of a backbone: a drum with a wing each side and one behind
  const knuckle = mergeGeometries([new SphereGeometry(1, 14, 10).scale(0.03, 0.021, 0.027), ...[[1, 0], [-1, 0], [0, 1]].map(([x, z]) => new SphereGeometry(1, 9, 7).scale(x ? 0.026 : 0.0085, 0.009, z ? 0.03 : 0.0085).translate(x * 0.036, -0.004, z * 0.036))])!
  return { skin, cords, knuckle, bone: boneEnd(0.23), thin: boneEnd(0.15, 1.6) }
}
let made: ReturnType<typeof buildStretch> | null = null
const shapes = () => made ??= buildStretch()
/** One joint of a backbone */
export const knuckle = () => shapes().knuckle

/** An arm somebody has the other end of. It gets longer; then the skin lets go, and there are the bones; then it comes off. Drawn in the world. */
export function StretchedArm({ color, r = 0.08, rest = 0.62, ends }: { color: string; r?: number; /** How long it is when nobody is pulling it */ rest?: number; ends: Pulled }) {
  const parts = shapes(), root = useRef<Group>(null), whole = useRef<Group>(null), split = useRef<Group>(null), near = useRef<Group>(null), far = useRef<Group>(null), cords = useRef<Mesh>(null)
  const v = useMemo(() => ({ a: new Vector3(), b: new Vector3(), way: new Vector3(), at: new Vector3(), eyes: new Vector3(), turn: new Quaternion() }), [])
  useFrame(({ clock, camera }, delta) => {
    if (!root.current || !whole.current || !split.current || !near.current || !far.current || !cords.current) return
    const pull = ends(v.a, v.b)
    root.current.visible = pull !== null
    if (pull === null) return
    const long = Math.max(0.05, v.way.copy(v.b).sub(v.a).length()), t = clock.elapsedTime, open = pull > SPLITS
    v.way.divideScalar(long); v.turn.setFromUnitVectors(UP, v.way)
    root.current.position.copy(v.a); root.current.quaternion.copy(v.turn)
    whole.current.visible = !open; split.current.visible = open
    if (!open) { const k = 1 - 0.55 * pull; whole.current.scale.set(k, long, k * (1 + Math.sin(t * 34) * 0.04 * pull)); return }
    // As much skin on each end as there ever was, a bit drawn out, then bone, then nothing but cords
    const more = (pull - SPLITS) / (1 - SPLITS), skin = rest * (0.36 + 0.1 * more), bare = 0.12 + 0.16 * more, fit = Math.min(1, long / (2 * (skin + bare) + 0.02)), s = skin * fit, b = bare * fit
    far.current.position.y = long
    for (const end of [near.current, far.current]) {
      const [sleeve, edge, bones] = end.children
      sleeve.position.y = s / 2; sleeve.scale.y = s; edge.position.y = s; bones.position.y = s * 0.55; bones.scale.y = s * 0.45 + b
    }
    const gap = Math.max(0.02, long - 2 * (s + b * 0.4)), thin = 1 - 0.5 * more
    cords.current.position.y = s + b * 0.4; cords.current.scale.set(r * thin * (1 + Math.sin(t * 19) * 0.12), gap, r * thin * (1 + Math.cos(t * 23) * 0.12)); cords.current.rotation.y = Math.sin(t * 2.7) * 0.25
    // They were never meant to be under any strain
    if (Math.random() < delta * (2 + more * 9)) spit(v.at.copy(v.a).addScaledVector(v.way, long * (0.35 + Math.random() * 0.3)), camera.getWorldPosition(v.eyes), 5 + Math.round(more * 9))
  })
  const end = (two: boolean) => <>
    <mesh raycast={nothing} castShadow><cylinderGeometry args={[r * 0.86, r, 1, 16]} /><meshStandardMaterial color={color} roughness={0.42} /></mesh>
    <group><Stump radius={r * 0.9} skinColor={color} bone={0} shake={() => 1.8} /></group>
    <group>{two ? [-1, 1].map(side => <mesh key={side} geometry={parts.thin} position={[side * r * 0.3, 0, side * r * 0.1]} scale={[r, 1, r]} castShadow raycast={nothing}><BoneMaterial /></mesh>) : <mesh geometry={parts.bone} scale={[r, 1, r]} castShadow raycast={nothing}><BoneMaterial /></mesh>}</group>
  </>
  return <group ref={root} visible={false} name="stretched-arm">
    <group ref={whole}><mesh geometry={parts.skin} scale={[r, 1, r]} raycast={nothing} castShadow><meshStandardMaterial color={color} roughness={0.4} /></mesh></group>
    <group ref={split} visible={false}>
      <group ref={near}>{end(false)}</group><group ref={far} rotation={[Math.PI, 0, 0]}>{end(true)}</group>
      <mesh ref={cords} geometry={parts.cords} raycast={nothing}><WetTissue kind="nerve" repeat={2} /><Loom /></mesh>
    </group>
  </group>
}

const JOINTS = 11
/** A neck with somebody pulling on the head. Skin first, then the backbone, one joint at a time, with everything that runs up beside it. */
export function StretchedNeck({ color, r = 0.105, ends }: { color: string; r?: number; ends: Pulled }) {
  const parts = shapes(), root = useRef<Group>(null), whole = useRef<Group>(null), split = useRef<Group>(null), top = useRef<Group>(null), cords = useRef<Mesh>(null), joints = useRef<Array<Mesh | null>>([])
  const v = useMemo(() => ({ a: new Vector3(), b: new Vector3(), way: new Vector3() }), [])
  useFrame(({ clock }) => {
    if (!root.current || !whole.current || !split.current || !top.current || !cords.current) return
    const pull = ends(v.a, v.b)
    root.current.visible = pull !== null
    if (pull === null) return
    const long = Math.max(0.03, v.way.copy(v.b).sub(v.a).length()), t = clock.elapsedTime, open = pull > SPLITS
    root.current.position.copy(v.a); root.current.quaternion.setFromUnitVectors(UP, v.way.divideScalar(long))
    whole.current.visible = !open; split.current.visible = open
    if (!open) { const k = 1 - 0.5 * pull; whole.current.scale.set(k, long, k); return }
    const more = (pull - SPLITS) / (1 - SPLITS), bow = (at: number) => Math.sin(at * Math.PI) * 0.03 * Math.sin(t * 5.1)
    top.current.position.y = long
    joints.current.forEach((joint, i) => { if (!joint) return; const at = (i + 0.5) / JOINTS; joint.position.set(bow(at), at * long, Math.cos(at * 5 + t * 3) * 0.006); joint.rotation.set(Math.sin(i * 1.7 + t * 6) * 0.09 * more, i * 0.12, Math.sin(i * 2.3 + t * 5) * 0.12 * more) })
    cords.current.scale.set(r * (0.95 - 0.4 * more), long, r * (0.95 - 0.4 * more)); cords.current.rotation.y = Math.sin(t * 2.1) * 0.3
  })
  return <group ref={root} visible={false} name="stretched-neck">
    <group ref={whole}><mesh geometry={parts.skin} scale={[r, 1, r]} raycast={nothing} castShadow><meshStandardMaterial color={color} roughness={0.42} /></mesh></group>
    <group ref={split} visible={false}>
      <Stump radius={r} skinColor={color} bone={0} shake={() => 1.6} /><group ref={top} rotation={[Math.PI, 0, 0]}><Stump radius={r * 0.95} skinColor={color} bone={0} shake={() => 1.6} /></group>
      {Array.from({ length: JOINTS }, (_, i) => <mesh key={i} ref={node => { joints.current[i] = node }} geometry={parts.knuckle} raycast={nothing} castShadow><BoneMaterial /></mesh>)}
      <mesh ref={cords} geometry={parts.cords} raycast={nothing}><WetTissue kind="nerve" repeat={2} /></mesh>
    </group>
  </group>
}

/** An eye on its way out, still joined to the hole it came from by everything that joined it before. Looks back at whoever it belonged to. */
export function PulledEye({ ends, floor }: { ends: Pulled; floor?: (at: Vector3) => number }) {
  const eye = useRef<Group>(null), v = useMemo(() => ({ a: new Vector3(), b: new Vector3() }), [])
  useFrame(() => { if (!eye.current) return; const pull = ends(v.a, v.b); eye.current.visible = pull !== null; if (pull !== null) { eye.current.position.copy(v.b); eye.current.lookAt(v.a) } })
  const cord = (off: number) => (from: Vector3, to: Vector3) => { const on = ends(from, to) !== null; from.x += off; to.x += off * 0.3; return on ? 'both' as const : 'gone' as const }
  return <><group ref={eye} visible={false}><group rotation={[0, Math.PI, 0]}><Eyeball radius={0.062} nerve={false} /></group></group><Rope kind="nerve" links={10} link={0.035} r={0.011} floor={floor} tie={cord(0)} /><Rope kind="nerve" links={10} link={0.042} r={0.005} floor={floor} tie={cord(0.018)} /></>
}

// ---- Mouths ------------------------------------------------------------------------------------
const TEETH = 7
/** Never once been brushed */
const YELLOWED = ['#c7a23a', '#b48a28', '#d2b655', '#9a731f', '#c39c31', '#5e4216', '#bd9430'] as const
/** Where the gums run, across a head of radius 1: `t` from -1 to 1 */
const jawline = (t: number, up: 1 | -1) => new Vector3(t * 0.27, up * -0.075 * t * t, 0.05 - 0.075 * t * t)
function buildMouth() {
  const gum = (up: 1 | -1) => {
    const tube = new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => jawline(-1.08 + i * 0.27, up))), 44, 1, 10), at = tube.getAttribute('position'), n = tube.getAttribute('normal')
    // Swollen up between one tooth and the next
    for (let i = 0; i < at.count; i++) { const t = Math.floor(i / 11) / 44, r = 0.046 * (0.88 + 0.22 * Math.abs(Math.sin(t * Math.PI * TEETH))) * Math.sqrt(Math.min(1, (Math.min(t, 1 - t) + 0.004) * 11)); at.setXYZ(i, at.getX(i) + n.getX(i) * (r - 1), at.getY(i) + n.getY(i) * (r * 1.25 - 1), at.getZ(i) + n.getZ(i) * (r - 1)) }
    tube.computeVertexNormals(); return tube
  }
  const tongue = new SphereGeometry(1, 22, 14), at = tongue.getAttribute('position')
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i); at.setXYZ(i, x * 0.15, y * 0.045 - Math.exp(-((x * 5) ** 2)) * 0.014 * Math.max(0, y) + 0.01 * Math.sin(z * 14 + x * 9) * Math.max(0, y), z * 0.075) }
  tongue.computeVertexNormals()
  return {
    upper: gum(1), lower: gum(-1), tooth: toothShape(), tongue,
    lips: noodles(fringe({ seed: 73, count: 26, radius: 0.31, deep: 0.62, long: [0.04, 0.2], r: [0.022, 0.044], lean: 0.95, limp: 0.7, colours: [gore('#6f97d6'), gore('#2c5ec6'), gore('#123a9c')] })),
    skin: noodles(fringe({ seed: 79, count: 20, radius: 0.335, deep: 0.66, long: [0.05, 0.16], r: [0.03, 0.055], lean: 1, limp: 0.6, drop: 0.05, thin: 0.2, colours: ['#ffffff', '#e4e9f5'] }), 8),
    drool: noodles(Array.from({ length: 7 }, (_, i) => ({ root: jawline(-0.8 + i * 0.27, 1).add(new Vector3(0, -0.05, 0.01)), way: new Vector3((i % 3 - 1) * 0.2, -1, 0.2), long: 0.12 + (i * 0.43 % 1) * 0.26, r: 0.007 + (i % 3) * 0.003, thin: 0.3, drop: 0.9, limp: 1, colour: i % 2 ? '#dfe8fa' : gore('#7fa2dd') }))),
  }
}
let mouth: ReturnType<typeof buildMouth> | null = null
const gums = (shape: BufferGeometry) => <mesh geometry={shape} raycast={nothing} castShadow><meshPhysicalMaterial color={gore('#2350b4')} roughness={0.18} clearcoat={0.8} clearcoatRoughness={0.12} emissive={either('#2a0403', '#061c66')} emissiveIntensity={0.3} onBeforeCompile={meaty} customProgramCacheKey={() => 'gums'} /></mesh>
const Tooth = ({ i, up, shape }: { i: number; up: 1 | -1; shape: BufferGeometry }) => {
  const t = (i / (TEETH - 1) * 2 - 1) * 0.9, at = jawline(t, up), k = (i * 5 + (up > 0 ? 0 : 3)) % TEETH, long = 0.105 + (k * 0.37 % 1) * 0.045
  // One gone from each row, and not the same one
  return i === (up > 0 ? 5 : 1) ? null : <mesh geometry={shape} position={[at.x, at.y - up * 0.022, at.z + 0.006]} rotation={[0, t * 0.5, (up > 0 ? Math.PI : 0) + Math.sin(k * 2.7) * 0.17]} scale={[0.092 + (k % 3) * 0.008, long, 0.085]} raycast={nothing} castShadow><meshStandardMaterial color={YELLOWED[k]} roughness={0.3} emissive="#2a1c04" emissiveIntensity={0.25} /></mesh>
}
/** What a mouth is like with the lips punched off it. Goes on a head of the given radius that faces +Z, and moves with whatever they are saying. */
export function GrossMouth({ radius, color, loud }: { radius: number; color: string; /** 0 to 1 */ loud: () => number }) {
  const parts = mouth ??= buildMouth(), jaw = useRef<Group>(null), hole = useRef<Mesh>(null), ring = useRef<Group>(null), tongue = useRef<Mesh>(null), open = useRef(0.1)
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime, level = MathUtils.clamp(loud(), 0, 1), want = level > 0.015 ? 0.3 + level * 0.7 + Math.sin(t * 27) * 0.05 : 0.1 + Math.sin(t * 1.6) * 0.045
    const o = open.current = MathUtils.damp(open.current, want, level > 0.015 ? 30 : 11, Math.min(delta, 0.05)), drop = o * 0.3
    if (jaw.current) { jaw.current.position.y = -0.1 - drop; jaw.current.rotation.x = o * 0.22; jaw.current.rotation.z = Math.sin(t * 2.1) * 0.03 + o * 0.05 }
    if (hole.current) { hole.current.position.y = -0.02 - drop / 2; hole.current.scale.y = 0.13 + drop * 0.56 }
    if (ring.current) { ring.current.position.y = -0.02 - drop / 2; ring.current.scale.y = 0.72 + drop * 1.5 }
    if (tongue.current) { tongue.current.position.y = 0.035 + Math.sin(t * 3.3) * 0.006 + level * 0.02; tongue.current.rotation.set(-0.15 + Math.sin(t * 9) * 0.12 * level, Math.sin(t * 2.4) * 0.14, 0) }
  })
  return <group scale={radius} name="gross-mouth"><group position={[0, -0.34, 0.945]} rotation={[0.35, 0, 0]}>
    <mesh ref={hole} scale={[0.31, 0.2, 1]} raycast={nothing}><circleGeometry args={[1, 30]} /><meshStandardMaterial color={gore('#02040e')} roughness={0.12} polygonOffset polygonOffsetFactor={-8} polygonOffsetUnits={-8} /></mesh>
    <group ref={ring}><group rotation={[Math.PI / 2, 0, 0]}><Noodles shape={parts.skin} color={color} wet={false} /><Noodles shape={parts.lips} /></group></group>
    <group position={[0, 0.085, 0]}>{gums(parts.upper)}{Array.from({ length: TEETH }, (_, i) => <Tooth key={i} i={i} up={1} shape={parts.tooth} />)}<Noodles shape={parts.drool} /></group>
    <group ref={jaw}>{gums(parts.lower)}{Array.from({ length: TEETH }, (_, i) => <Tooth key={i} i={i} up={-1} shape={parts.tooth} />)}<mesh ref={tongue} geometry={parts.tongue} position={[0, 0.03, 0.02]} raycast={nothing}><WetTissue kind="gut" repeat={1} /></mesh></group>
  </group></group>
}
