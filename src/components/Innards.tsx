import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CapsuleGeometry, CatmullRomCurve3, Color, Group, MeshStandardMaterial, Object3D, SphereGeometry, TubeGeometry, Vector3 } from 'three'
import type { BufferGeometry, InstancedBufferAttribute, InstancedMesh, Mesh, WebGLProgramParametersWithUniforms } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { blood, ORGAN_KINDS, type Chunk } from '@/lib/blood'
import { dryness } from '@/lib/gore'
import { LITTER, litterShape, MANNERS } from '@/lib/goreShapes'
import { fringe, noodles, sway } from '@/lib/noodle'
import { Noodles } from './Gore'
import { WetTissue } from './Rope'
import { FleshMaterial } from './SyntheticInterior'
import { either, gore } from '@/lib/fleshTone'
import { fleshy } from '@/lib/fleshShader'

const ignoreRaycast = () => {}

/** Pushes a round shape's surface in and out, which is what makes it read as flesh. */
function sculpt(geometry: BufferGeometry, shape: (p: Vector3) => void) {
  const at = geometry.getAttribute('position'), p = new Vector3()
  for (let i = 0; i < at.count; i++) { shape(p.fromBufferAttribute(at, i)); at.setXYZ(i, p.x, p.y, p.z) }
  geometry.computeVertexNormals()
  return geometry
}

/** All modelled at life size for the dummy, in metres. */
function buildOrgans() {
  const heart = mergeGeometries([
    sculpt(new SphereGeometry(0.052, 24, 18), p => { const taper = 1 + p.y * 7; p.x *= taper; p.z *= taper * 0.85; p.y *= 1.25; p.x += p.y * 0.25 }),
    // Cut-off great vessels
    ...[[-0.012, 0.012], [0.02, 0.009], [0.004, 0.008]].map(([x, r], i) => new TubeGeometry(new CatmullRomCurve3([new Vector3(x, 0.04, 0), new Vector3(x * 1.4, 0.075, i * 0.012 - 0.01), new Vector3(x * 2.6, 0.092, i * 0.02 - 0.02)]), 8, r, 8)),
  ].map(g => g.toNonIndexed()))!
  const liver = sculpt(new SphereGeometry(0.085, 26, 16), p => { p.y *= 0.42 * (1 - p.x * 3.4); p.z *= 0.72; p.y += Math.sin(p.x * 40) * 0.004 })
  const lung = sculpt(new SphereGeometry(0.075, 24, 18), p => { p.y *= 1.35; p.x *= 0.62 * (1 - p.y * 3); p.z *= 0.8; const lobes = Math.sin(p.y * 62) * 0.004; p.x += Math.sign(p.x) * lobes; p.z += Math.sign(p.z) * lobes })
  // Folds of a brain: ridges wandering over two halves
  const brain = sculpt(new SphereGeometry(0.09, 72, 54), p => {
    const n = p.clone().normalize(), fold = Math.sin(n.x * 17 + Math.sin(n.y * 13) * 2.2) * Math.sin(n.z * 15 + Math.sin(n.x * 11) * 2.4)
    p.multiplyScalar(1 + 0.075 * (Math.abs(fold) ** 0.5 - 0.5) - 0.2 * Math.exp(-((n.x * 14) ** 2)))
    p.z *= 1.18; p.y *= 0.82
  })
  return { heart, liver, lung, brain, peek: gutCoil(5, 0.062, 0.03), snapped: new CapsuleGeometry(0.0074, 0.1, 5, 9), flaps: noodles(fringe({ seed: 31, count: 24, radius: 0.09, deep: 1.52, long: [0.03, 0.11], r: [0.007, 0.0135], lean: 0.75 })), rags: noodles(fringe({ seed: 47, count: 22, radius: 0.6, long: [0.18, 0.75], r: [0.045, 0.085], lean: 0.6, limp: 0.85 })), plates: noodles(fringe({ seed: 53, count: 11, radius: 0.58, long: [0.12, 0.3], r: [0.09, 0.13], lean: 0.3, limp: 0.05, thin: 0.15, drop: 0, colours: ['#dfe3dc', '#cfd6d6', '#e9ebe4'] }), 8), socket: noodles(fringe({ seed: 61, count: 15, radius: 0.27, long: [0.08, 0.4], r: [0.022, 0.05], lean: 0.75 })) }
}
/** Gut the way it is packed: back and forth on itself, pouched all the way along. `long` is how far it winds, about `wide` across. */
function gutCoil(folds: number, wide: number, deep: number) {
  const points = Array.from({ length: folds * 6 + 1 }, (_, i) => { const t = i / 6, side = Math.sin(t * Math.PI); return new Vector3(side * wide * (0.62 + 0.2 * Math.sin(t * 2.7)), (0.5 - i / (folds * 6)) * wide * 1.9 + Math.cos(t * Math.PI * 2) * wide * 0.13, deep * (0.5 + 0.45 * Math.sin(t * 2.1 + 1))) })
  const tube = new TubeGeometry(new CatmullRomCurve3(points), folds * 26, 1, 10), at = tube.getAttribute('position'), n = tube.getAttribute('normal')
  for (let i = 0; i < at.count; i++) { const ring = Math.floor(i / 11), end = Math.min(ring, folds * 26 - ring), r = wide * 0.19 * (0.84 + 0.3 * Math.abs(Math.sin(ring * 0.7)) + 0.07 * Math.sin(ring * 2.3)) * Math.sqrt(Math.min(1, (end + 0.15) / 3)); at.setXYZ(i, at.getX(i) + n.getX(i) * (r - 1), at.getY(i) + n.getY(i) * (r - 1), at.getZ(i) + n.getZ(i) * (r - 1)) }
  tube.computeVertexNormals()
  return tube
}
let shared: ReturnType<typeof buildOrgans> | null = null
const organShapes = () => shared ??= buildOrgans()

const meaty = (shader: WebGLProgramParametersWithUniforms) => fleshy(shader), meatKey = () => 'meaty'
const bone = <meshStandardMaterial color={either('#e6d9bd', '#d3e1ee')} roughness={0.36} metalness={0.02} />
const wet = (color: string, emissive = either('#1c0302', '#04124a')) => <meshPhysicalMaterial onBeforeCompile={meaty} customProgramCacheKey={meatKey} color={color} roughness={0.2} clearcoat={1} clearcoatRoughness={0.08} emissive={emissive} emissiveIntensity={0.22} />

/** An eyeball with the nerve still on it, looking along +Z */
export function Eyeball({ radius = 0.036, nerve = true }: { radius?: number; nerve?: boolean }) {
  const cord = useMemo(() => new TubeGeometry(new CatmullRomCurve3([[0, 0, -0.9], [0.15, 0.25, -1.7], [-0.2, 0.1, -2.5], [0.1, 0.4, -3.2]].map(([x, y, z]) => new Vector3(x, y, z))), 18, 0.16, 7), [])
  return <group scale={radius}>
    <mesh raycast={ignoreRaycast} castShadow><sphereGeometry args={[1, 22, 16]} /><meshPhysicalMaterial color={either('#f4ece2', '#eef4ff')} roughness={0.12} clearcoat={1} /></mesh>
    <mesh position={[0, 0, 0.93]} raycast={ignoreRaycast}><circleGeometry args={[0.36, 20]} /><meshStandardMaterial color="#090909" roughness={0.08} /></mesh>
    {[0.4, 1.7, 2.9, 4.1, 5.3].map(angle => <mesh key={angle} rotation={[0, 0, angle]} raycast={ignoreRaycast}><torusGeometry args={[1.005, 0.018, 4, 12, 1.1]} /><meshStandardMaterial color={gore('#2c5bd0')} roughness={0.3} /></mesh>)}
    {nerve && <mesh geometry={cord} raycast={ignoreRaycast}>{wet(gore('#2a5fc4'))}</mesh>}
  </group>
}

/** Not flat, and not all the same: how wet it still is, in the only number an instance has room for */
const FRESH = new Color(1, 1, 1), STALE = new Color(0.36, 0.34, 0.4), tint = new Color(), pose = new Object3D()
/** Bits of somebody shiver for as long as anybody is looking at them */
function squirm(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.sway = sway
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float sway;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING_COLOR\n{ float self = float(gl_InstanceID) * 1.7, alive = max(0.0, instanceColor.r * 1.6 - 0.6) * squirms; transformed += objectNormal * sin(sway * 4.1 + self + dot(position, vec3(1.3, 2.1, 1.7)) * lumpy) * alive; }\n#endif')
    .replace('uniform float sway;', 'uniform float sway; uniform float squirms; uniform float lumpy;')
}
const stirs = (bit: Chunk) => bit.alive && (!bit.resting || bit.age < 1 || bit.kind === 'heart' && bit.age < 12)
/** Sends only the front of a list, since the rest of it is not being drawn */
export const upTo = (attribute: InstancedBufferAttribute, items: number) => { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, items * attribute.itemSize); attribute.needsUpdate = true }
/** Everything that has been let out and is lying about: one draw for each sort of thing, and none for the sorts there are none of */
export function Organs() {
  const nodes = useRef<(InstancedMesh | null)[]>([]), most = blood.organs.length + blood.chunks.length
  const made = useMemo(() => LITTER.map(kind => {
    // An organ is life size already. A bit is a unit across, and gets made as big as it is.
    const soft = MANNERS[kind].wet > 0.65, whole = (ORGAN_KINDS as readonly string[]).includes(kind), material = new MeshStandardMaterial({ vertexColors: true, roughness: soft ? 0.16 : 0.34, metalness: 0.02, emissive: soft ? either('#1c0302', '#04124a') : either('#140604', '#0a1230'), emissiveIntensity: 0.22 })
    if (soft) { material.onBeforeCompile = shader => { shader.uniforms.squirms = { value: whole ? 0.0022 : 0.09 }; shader.uniforms.lumpy = { value: whole ? 42 : 2 }; squirm(shader); fleshy(shader, { grain: whole ? 0.45 : 1, fat: kind === 'brain' ? 0 : 0.8 }) }; material.customProgramCacheKey = () => `squirming-${whole}-${kind === 'brain'}` }
    return { kind, shape: litterShape(kind), material, whole }
  }), [])
  useEffect(() => () => { for (const { shape, material } of made) { shape.dispose(); material.dispose() } }, [made])
  const counts = useMemo(() => LITTER.map(() => 0), [])
  const since = useRef(1)
  useFrame((_, delta) => {
    // Once it is all lying still there is only the colour of it to keep up with
    since.current += delta
    if (since.current < 0.3 && !blood.organs.some(stirs) && !blood.chunks.some(stirs)) return
    since.current = 0; counts.fill(0)
    const put = (bit: Chunk, organ: boolean) => {
      if (!bit.alive) return
      const at = LITTER.indexOf(bit.kind), node = nodes.current[at]; if (!node) return
      pose.position.copy(bit.position); pose.quaternion.copy(bit.turn)
      // The heart has not noticed yet
      const k = made[at].whole ? organ || bit.kind !== 'tooth' ? 1 : 1.15 : bit.size
      pose.scale.setScalar(k * (bit.kind === 'heart' && bit.age < 12 ? 1 + Math.max(0, Math.sin(bit.age * (9 - bit.age * 0.55))) ** 6 * 0.16 : 1))
      // Flat against whatever it hit
      if (bit.stuck > 0 && MANNERS[bit.kind].wet > 0.65) pose.scale.multiplyScalar(1.12)
      pose.updateMatrix(); const n = counts[at]++; node.setMatrixAt(n, pose.matrix); node.setColorAt(n, tint.copy(FRESH).lerp(STALE, dryness(bit.age, 0.3)).multiplyScalar(0.8 + bit.shade * 0.35))
    }
    for (const organ of blood.organs) put(organ, true)
    for (const chunk of blood.chunks) put(chunk, false)
    nodes.current.forEach((node, i) => { if (!node) return; node.count = counts[i]; node.visible = counts[i] > 0; if (!counts[i]) return; upTo(node.instanceMatrix, counts[i]); if (node.instanceColor) upTo(node.instanceColor, counts[i]) })
  })
  return <group name="organs">{made.map(({ kind, shape, material }, i) => <instancedMesh key={kind} ref={node => { nodes.current[i] = node }} name={kind} args={[shape, material, most]} frustumCulled={false} raycast={ignoreRaycast} castShadow visible={false} />)}</group>
}

/** Pulled open below the ribs, with what is still packed in there bulging out of it. Faces +Z. */
export function BellyHole() {
  const shapes = organShapes(), coil = useRef<Mesh>(null)
  // It has not stopped digesting
  useFrame(({ clock }) => { const t = clock.elapsedTime; coil.current?.scale.set(1 + Math.sin(t * 1.9) * 0.03, 1 + Math.sin(t * 1.3 + 1) * 0.03, 1 + Math.sin(t * 2.3) * 0.12) })
  return <group>
    <mesh position={[0, 0, -0.01]} scale={[0.092, 0.082, 1]} raycast={ignoreRaycast}><circleGeometry args={[1, 28]} /><FleshMaterial wet /></mesh>
    <mesh position={[0, 0, -0.004]} scale={[0.074, 0.064, 1]} raycast={ignoreRaycast}><circleGeometry args={[1, 26]} /><meshStandardMaterial color={gore('#020714')} roughness={0.15} /></mesh>
    <mesh ref={coil} geometry={shapes.peek} position={[0, 0.004, -0.006]} raycast={ignoreRaycast} castShadow><WetTissue repeat={4} /></mesh>
    <group rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.62]}><Noodles shape={shapes.flaps} /></group>
  </group>
}

/** His chest torn open: ribs bent outwards around what is left inside. Faces +Z. */
export function OpenChest({ emptied }: { /** The organs have already fallen out */ emptied: boolean }) {
  const shapes = organShapes(), heart = useRef<Group>(null), lungs = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (heart.current) heart.current.scale.setScalar(1 + Math.max(0, Math.sin(t * 7.5)) ** 6 * 0.17 + Math.max(0, Math.sin(t * 7.5 - 0.9)) ** 8 * 0.09)
    if (lungs.current) lungs.current.scale.set(1, 1, 1 + Math.sin(t * 2.4) * 0.09)
  })
  return <group>
    {/* The hollow, seen from outside */}
    <mesh position={[0, 0, -0.012]} scale={[0.09, 0.137, 1]} raycast={ignoreRaycast}><circleGeometry args={[1, 32]} /><FleshMaterial wet /></mesh>
    <mesh position={[0, 0, -0.006]} scale={[0.072, 0.115, 1]} raycast={ignoreRaycast}><circleGeometry args={[1, 28]} /><meshStandardMaterial color={gore('#020714')} roughness={0.15} /></mesh>
    {/* What was holding the hole shut, hanging out all round it */}
    <group rotation={[Math.PI / 2, 0, 0]}><Noodles shape={shapes.flaps} /></group>
    {/* Ribs come away from the breastbone and bent out */}
    {[-1, 1].map(side => [0, 1, 2, 3].map(i => <group key={`${side}${i}`} position={[side * 0.078, 0.092 - i * 0.052, -0.02]} rotation={[0.12 - i * 0.09, side * (0.35 + (i * 3 % 4) * 0.16), side * (0.16 - i * 0.07)]}>
      <mesh geometry={shapes.snapped} position={[side * -0.008, 0, 0.052 - (i % 2) * 0.012]} rotation={[Math.PI / 2, 0, side * -0.35]} raycast={ignoreRaycast} castShadow>{bone}</mesh>
    </group>))}
    {!emptied && <mesh geometry={shapes.peek} position={[0.004, -0.088, 0.012]} raycast={ignoreRaycast} castShadow><WetTissue repeat={4} /></mesh>}
    {!emptied && <>
      <group ref={lungs}>{[-1, 1].map(side => <mesh key={side} geometry={shapes.lung} position={[side * 0.036, 0.036, 0.004]} scale={[side * 0.62, 0.68, 0.62]} raycast={ignoreRaycast}>{wet(gore('#4d79c4'))}</mesh>)}</group>
      <group ref={heart} position={[0.008, 0.026, 0.05]} rotation={[0.1, 0, -0.35]}><mesh geometry={shapes.heart} scale={0.72} raycast={ignoreRaycast} castShadow>{wet(gore('#12329e'))}</mesh></group>
      <mesh geometry={shapes.liver} position={[-0.012, -0.03, 0.022]} scale={0.66} raycast={ignoreRaycast} castShadow>{wet(gore('#0a1a5e'))}</mesh>
    </>}
  </group>
}

/** What is left when an eye has gone: a wet hole with the ends of things in it. A head of radius 1, looking along +Z. */
function Pit() {
  const shapes = organShapes()
  return <group>
    <mesh raycast={ignoreRaycast}><circleGeometry args={[0.285, 26]} /><FleshMaterial wet /></mesh>
    <mesh position={[0, 0, 0.006]} raycast={ignoreRaycast}><circleGeometry args={[0.215, 24]} /><meshStandardMaterial color={gore('#01040f')} roughness={0.1} /></mesh>
    <group rotation={[Math.PI / 2, 0, 0]}><Noodles shape={shapes.socket} /></group>
  </group>
}
/** An empty socket on a head of the given radius that looks along +Z. `side` is 1 for the eye on its left. */
export function Socket({ radius, side }: { radius: number; side: -1 | 1 }) {
  return <group scale={radius}>
    <group position={[side * 0.28, 0.12, 0.972]} rotation={[-0.1, side * 0.28, 0]} scale={1.14}><Pit /></group>
    {[-0.05, 0.05, 0.13].map((off, i) => <mesh key={off} rotation={[0, side * (0.28 + off), 0]} raycast={ignoreRaycast}><sphereGeometry args={[1.012, 4, 20, Math.PI / 2 - 0.025, 0.045 + i * 0.012, 1.62, 0.5 + (i * 7 % 3) * 0.24]} />{wet(gore('#0a2a9a'))}</mesh>)}
  </group>
}

/** His skull caved in, brain showing, one eye out on its nerve. Sits on a head of the given radius that looks along +Z. */
export function BrokenSkull({ radius }: { radius: number }) {
  const shapes = organShapes(), hanging = useRef<Group>(null)
  const runs = useMemo(() => [[0.35, 0.95], [0.8, 0.8], [-0.1, 1.15], [-0.5, 0.7], [1.3, 1], [1.8, 0.75], [2.5, 1.1], [-1.2, 0.6]], [])
  const pull = useMemo(() => new Vector3(), []), cords = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (!hanging.current) return
    // Dangles straight down however his head lies
    const parent = hanging.current.parent!
    parent.worldToLocal(pull.setFromMatrixPosition(parent.matrixWorld).add(DOWN)).normalize()
    // On his back, straight down would be into his skull: it slides round to his temple instead
    if (pull.z < 0) pull.lerp(TEMPLE, Math.min(1, -pull.z * 2)).normalize()
    hanging.current.quaternion.setFromUnitVectors(DOWN, pull)
    hanging.current.rotateX(Math.sin(clock.elapsedTime * 2.7) * 0.17)
    hanging.current.rotateZ(Math.cos(clock.elapsedTime * 2.1) * 0.14)
  })
  return <group scale={radius}>
    <group rotation={[-0.12, 0, -0.42]}>
      {/* Raw rim, then the brain bulging out of it */}
      <mesh position={[0, 0.79, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={ignoreRaycast}><torusGeometry args={[0.6, 0.085, 10, 34]} /><FleshMaterial wet /></mesh>
      <mesh geometry={shapes.brain} position={[0, 0.83, 0]} scale={5.6} raycast={ignoreRaycast} castShadow>{wet(gore('#7ea6dc'), gore('#0a2370'))}</mesh>
      <group position={[0, 0.8, 0]}><Noodles shape={shapes.plates} wet={false} /><Noodles shape={shapes.rags} /></group>
    </group>
    {/* Blood running down the face */}
    {runs.map(([angle, long], i) => <mesh key={i} rotation={[0, angle, 0]} raycast={ignoreRaycast}><sphereGeometry args={[1.018, 5, 26, Math.PI / 2 - 0.04, 0.06 + (i % 3) * 0.035, 0.5, long * 1.5]} />{wet(gore('#0a2a9a'))}</mesh>)}
    {/* Empty socket and the eye that was in it */}
    <group position={[0.28, 0.12, 0.965]} rotation={[0, 0.28, 0]}>
      <Pit />
      <group position={[0, -0.05, 0.05]}><group ref={hanging}>
        <mesh ref={cords} position={[0, -0.26, 0]} raycast={ignoreRaycast}><cylinderGeometry args={[0.032, 0.045, 0.52, 7]} />{wet(gore('#2a5fc4'))}</mesh>
        <mesh position={[0.05, -0.2, 0.01]} rotation={[0, 0, 0.12]} raycast={ignoreRaycast}><cylinderGeometry args={[0.013, 0.017, 0.42, 5]} />{wet(gore('#89b2ea'))}</mesh>
        <group position={[0, -0.7, 0.06]} rotation={[0.35, 0.2, 0]}><Eyeball radius={0.24} nerve={false} /></group>
      </group></group>
    </group>
  </group>
}
const DOWN = new Vector3(0, -1, 0), TEMPLE = new Vector3(0.9, -0.3, -0.3).normalize()
