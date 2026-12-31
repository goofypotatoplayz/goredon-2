import { useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute, LatheGeometry, MathUtils, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three'
import type { Group, Mesh, MeshBasicMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cloth, shape } from '@/lib/cloth'
import { Text } from './GameText'

/** Everything that came in with the top deck: five things to wear, or to hold, or to have sat on you. */
const nothing = () => {}, SIDES = [-1, 1] as const
type Three = [number, number, number]
/** One lump of painted metal out of several. The colours are in the corners. */
function lump(parts: Array<[BufferGeometry, string | ((p: Vector3) => Color), Three?, Three?, Three?]>) {
  const p = new Vector3()
  return mergeGeometries(parts.map(([made, paint, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]]) => {
    const g = made.index ? made.toNonIndexed() : made, plain = typeof paint === 'string' ? new Color(paint) : null; for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
    const colour = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < g.attributes.position.count; i++) (plain ?? (paint as (p: Vector3) => Color)(p.fromBufferAttribute(g.attributes.position, i))).toArray(colour, i * 3)
    g.setAttribute('color', new Float32BufferAttribute(colour, 3))
    return g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size)))
  }))
}
const Lump = ({ of, build, metalness = 0.3, roughness = 0.55, double = false }: { of: string; build: () => BufferGeometry; metalness?: number; roughness?: number; double?: boolean }) =>
  <mesh geometry={shape(of, build)} dispose={null} castShadow raycast={nothing}><meshStandardMaterial vertexColors metalness={metalness} roughness={roughness} side={double ? DoubleSide : undefined} /></mesh>
const wobble = (a: number, b: number) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n) }

// ---- Fallen Angel -----------------------------------------------------------------------------------------
/** One feather, lying along +X, bent back at the end, with bits out of its trailing edge */
function feather(long: number, wide: number, seed: number) {
  const n = 9, at: number[] = [], index: number[] = [], colour: number[] = [], ash = new Color('#2b2730').lerp(new Color('#8d8790'), wobble(seed, 1) * 0.75), tip = new Color('#120e12'), quill = new Color('#d9d0c4'), c = new Color()
  for (let i = 0; i <= n; i++) {
    const t = i / n, fat = wide * Math.min(1, t * 5 + 0.25) * (1 - t ** 3.2), torn = i > 2 && wobble(seed, i) > 0.62 ? 0.42 + wobble(i, seed) * 0.3 : 1
    at.push(t * long, fat * 0.42, -t * t * long * 0.08, t * long, 0, 0.012 - t * t * long * 0.08, t * long, -fat * torn, -t * t * long * 0.1)
    c.copy(ash).lerp(tip, t * t); c.toArray(colour, colour.length); c.lerp(quill, 0.4 * (1 - t)).toArray(colour, colour.length); c.copy(ash).lerp(tip, 0.25 + t * 0.7).toArray(colour, colour.length)
    if (i < n) { const a = i * 3; index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5) }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(at, 3)); g.setAttribute('color', new Float32BufferAttribute(colour, 3)); g.setIndex(index); g.computeVertexNormals(); return g
}
/** Out from the shoulder and up to the wrist, and everything hangs off that. Whatever used to be in the gaps is on the floor somewhere. */
function wing() {
  const parts: BufferGeometry[] = [], lay = (g: BufferGeometry, x: number, y: number, z: number, turn: number, lean = 0) => { parts.push(g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(lean, 0, turn)), new Vector3(1, 1, 1)))) }
  const arm = (t: number): [number, number] => t < 0.5 ? [t * 0.92, t * 0.86] : [0.46 + (t - 0.5) * 0.7, 0.43 - (t - 0.5) * 0.12]
  for (let i = 0; i < 12; i++) { if (i === 4 || i === 9) continue; const t = i / 11, [x, y] = arm(0.1 + t * 0.9); lay(feather(0.56 + t * 0.44 - (i % 3) * 0.05, 0.085, i + 3), x, y, -i * 0.004, MathUtils.lerp(-1.75, -0.42, t ** 1.2) + (wobble(i, 9) - 0.5) * 0.2, wobble(i, 7) * 0.24) }
  for (let i = 0; i < 11; i++) { if (i === 6) continue; const t = i / 10, [x, y] = arm(0.05 + t * 0.9); lay(feather(0.32 + t * 0.14, 0.075, i + 40), x, y + 0.01, 0.02 - i * 0.002, MathUtils.lerp(-1.65, -0.5, t) + (wobble(i, 19) - 0.5) * 0.3) }
  for (let i = 0; i < 12; i++) { const t = i / 11, [x, y] = arm(t * 0.97); lay(feather(0.17 + wobble(i, 3) * 0.05, 0.065, i + 80), x, y + 0.02, 0.036, MathUtils.lerp(-1.4, -0.35, t) + (wobble(i, 29) - 0.5) * 0.4) }
  return mergeGeometries(parts)
}
const wingBone = () => lump([[new CapsuleGeometry(0.032, 0.58, 5, 10), '#3a2f33', [0.23, 0.225, 0], [0, 0, -0.82]], [new CapsuleGeometry(0.024, 0.3, 5, 10), '#4a3c3e', [0.64, 0.405, 0], [0, 0, -1.4]], [new ConeGeometry(0.018, 0.12, 6), '#d9d0c4', [0.47, 0.5, 0.005], [0, 0, -0.2]]])
export function AngelWings() {
  const wings = useRef<Array<Group | null>>([])
  // One of them does not quite work any more
  useFrame(({ clock }) => { const t = clock.elapsedTime; wings.current.forEach((n, i) => { if (!n) return; const twitch = i ? Math.max(0, Math.sin(t * 0.9)) ** 24 * Math.sin(t * 38) * 0.09 : 0; n.rotation.y = (i ? -1 : 1) * (0.44 + Math.sin(t * 1.5 - i * 0.5) * (i ? 0.07 : 0.15)) + twitch; n.rotation.z = (i ? -0.16 : 0.03) + twitch }) })
  return <group position={[0, 1.0, -0.33]}>
    {/* Straps, because they came off somebody else */}
    {SIDES.map(s => <mesh key={s} position={[s * 0.17, 0, 0.05]} rotation={[0, 0, s * 0.2]} raycast={nothing}><boxGeometry args={[0.055, 0.42, 0.03]} /><meshStandardMaterial color="#2a1c18" roughness={0.9} /></mesh>)}
    {SIDES.map((s, i) => <group key={s} ref={n => { wings.current[i] = n }} position={[s * 0.09, -0.02, -0.03]}><group scale={[s, 1, 1]}>
      <mesh geometry={shape('angel-wing', wing)} dispose={null} castShadow raycast={nothing}><meshStandardMaterial vertexColors roughness={0.92} side={DoubleSide} /></mesh>
      <Lump of="angel-bone" build={wingBone} roughness={0.8} metalness={0} />
      {/* Where it still hurts */}
      <mesh position={[0.03, 0.03, 0.01]} raycast={nothing}><sphereGeometry args={[0.05, 12, 8]} /><meshStandardMaterial color="#1c3f9e" emissive="#123a9a" emissiveIntensity={0.5} roughness={0.25} /></mesh>
    </group></group>)}
  </group>
}
/** Iron, heavier than it looks, and it has been dropped from a long way up. Goes on a head, whose top is the origin. */
export function CrackedHalo() {
  const root = useRef<Group>(null), hot = useRef<Array<MeshBasicMaterial | null>>([]), red = useMemo(() => new Color('#ff7a2c'), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime; if (root.current) { root.current.position.y = 0.2 + Math.sin(t * 1.3) * 0.018; root.current.rotation.y = Math.sin(t * 0.4) * 0.2 }
    hot.current.forEach((m, i) => { m?.color.copy(red).multiplyScalar(1.5 + Math.sin(t * 5 + i * 2.1) * 0.35 + (Math.sin(t * 23 + i) > 0.93 ? -0.9 : 0)) })
  })
  // Three lengths of it and a gap, and nothing quite in line with anything else
  return <group ref={root}><group rotation={[0.16, 0, -0.27]}>
    <Lump of="halo-iron" metalness={0.85} roughness={0.42} build={() => lump(([[0.0, 2.05, 0], [2.17, 1.72, 0.014], [4.02, 1.75, -0.02]] as const).flatMap(([from, long, up]) => {
      const bits: Parameters<typeof lump>[0] = [[new TorusGeometry(0.37, 0.036, 8, 26, long), p => new Color('#4b4a50').lerp(new Color('#7a4a30'), wobble(Math.round(p.x * 14), Math.round(p.y * 14)) * 0.6), [0, up, 0], [Math.PI / 2, 0, from]]]
      return bits
    }))} />
    {([[2.11, 0.007], [3.955, -0.003], [5.77, -0.02], [6.27, 0]] as const).map(([a, y], i) => <mesh key={a} position={[Math.cos(a) * 0.37, y, Math.sin(a) * 0.37]} rotation={[0, -a, 0]} raycast={nothing}><sphereGeometry args={[0.036, 10, 8]} /><meshBasicMaterial ref={m => { hot.current[i] = m }} color="#ff9a3c" toneMapped={false} /></mesh>)}
    <mesh rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><torusGeometry args={[0.37, 0.013, 6, 60, 5.75]} /><meshBasicMaterial ref={m => { hot.current[4] = m }} color="#ff9a3c" toneMapped={false} transparent opacity={0.95} depthTest /></mesh>
    <mesh position={[0, 0.034, 0]} rotation={[Math.PI / 2, 0, 0.2]} raycast={nothing}><torusGeometry args={[0.37, 0.009, 5, 60, 5.3]} /><meshBasicMaterial ref={m => { hot.current[5] = m }} color="#ff9a3c" toneMapped={false} /></mesh>
  </group></group>
}

// ---- Royal Guard ------------------------------------------------------------------------------------------
const GOLD = { color: '#e2ae3e', metalness: 0.85, roughness: 0.26 } as const, WHITE = { color: '#f1efe8', metalness: 0.25, roughness: 0.28 } as const
/** Goes on over the whole head: the top of it is the origin, and the face is along +Z */
export function GuardHelm() {
  return <group position={[0, -0.46, 0]}>
    {/* The back and top, and then the visor in front of that, shut */}
    <mesh castShadow raycast={nothing}><sphereGeometry args={[0.525, 40, 26, 0, Math.PI * 2, 0, 1.9]} /><meshStandardMaterial {...WHITE} side={DoubleSide} /></mesh>
    <mesh castShadow raycast={nothing} geometry={shape('guard-visor', () => { const g = new SphereGeometry(0.57, 34, 20, Math.PI * 1.5 - 1.02, 2.04, 1.0, 1.32), at = g.attributes.position; for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i); at.setXYZ(i, x, y, z) } g.rotateY(Math.PI); g.computeVertexNormals(); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const keel = Math.max(0, 1 - Math.abs(p.getX(i)) / 0.3); p.setZ(i, p.getZ(i) + keel * 0.07) } g.computeVertexNormals(); return g })} dispose={null}><meshStandardMaterial {...WHITE} side={DoubleSide} /></mesh>
    {/* Eyes, or where he keeps them */}
    {SIDES.map(s => <group key={s} rotation={[0, s * 0.33, 0]}>
      <mesh position={[0, 0.075, 0.588]} rotation={[-0.1, 0, s * 0.13]} raycast={nothing}><boxGeometry args={[0.27, 0.105, 0.03]} /><meshStandardMaterial color="#0d1017" roughness={0.4} /></mesh>
      <mesh position={[0, 0.075, 0.606]} rotation={[-0.1, 0, s * 0.13]} raycast={nothing}><boxGeometry args={[0.2, 0.034, 0.012]} /><meshBasicMaterial color="#9fe9ff" toneMapped={false} /></mesh>
      <mesh position={[0, 0.142, 0.592]} rotation={[-0.2, 0, s * 0.13]} raycast={nothing}><boxGeometry args={[0.31, 0.034, 0.045]} /><meshStandardMaterial {...GOLD} /></mesh>
      {[0, 1, 2, 3].map(i => <mesh key={i} position={[s * 0.0 + (i - 1.5) * 0.055 * s, -0.13 - i % 2 * 0.012, 0.572]} rotation={[0.24, 0, 0]} raycast={nothing}><boxGeometry args={[0.018, 0.1, 0.02]} /><meshStandardMaterial color="#1a1c22" roughness={0.6} /></mesh>)}
    </group>)}
    {/* Gold everywhere two bits of white meet */}
    <Lump of="guard-gold" metalness={0.85} roughness={0.26} build={() => lump([
      [new BoxGeometry(0.05, 0.42, 0.05), '#e2ae3e', [0, -0.09, 0.63], [0.12, 0, 0]],
      [new TorusGeometry(0.535, 0.026, 8, 48), '#e2ae3e', [0, -0.17, 0], [Math.PI / 2, 0, 0]],
      [new TorusGeometry(0.532, 0.026, 8, 48, Math.PI), '#e2ae3e', [0, 0, 0], [0, 0, 0]],
      // A sun on the forehead
      [new CylinderGeometry(0.075, 0.075, 0.04, 20), '#f0c65a', [0, 0.3, 0.485], [Math.PI / 2 - 0.55, 0, 0]],
      ...Array.from({ length: 8 }, (_, i): [BufferGeometry, string, Three, Three] => [new ConeGeometry(0.02, 0.09, 5), '#f0c65a', [Math.sin(i * Math.PI / 4) * 0.115, 0.3 + Math.cos(i * Math.PI / 4) * 0.1, 0.485 - Math.cos(i * Math.PI / 4) * 0.06], [-0.55, 0, -i * Math.PI / 4]]),
      ...SIDES.map((s): [BufferGeometry, string, Three, Three] => [new CylinderGeometry(0.085, 0.085, 0.06, 18), '#e2ae3e', [s * 0.555, 0.03, 0.05], [0, 0, Math.PI / 2]]),
    ])} />
    {/* Three feathers each side, all of them metal */}
    {SIDES.map(s => [0, 1, 2].map(i => <mesh key={`${s}${i}`} position={[s * (0.6 + i * 0.018), 0.16 + i * 0.035, -0.08 - i * 0.1]} rotation={[-0.5 - i * 0.34, 0, s * -0.16]} scale={[0.2, 1, 0.42]} castShadow raycast={nothing}><coneGeometry args={[0.12, 0.44 - i * 0.07, 4]} /><meshStandardMaterial {...(i === 1 ? GOLD : WHITE)} /></mesh>))}
    {/* The plume */}
    <Lump of="guard-plume" metalness={0} roughness={0.9} build={() => lump(Array.from({ length: 13 }, (_, i): [BufferGeometry, string, Three, Three] => { const a = 0.75 - i * 0.19, r = 0.6 + Math.sin(i / 12 * Math.PI) * 0.06; return [new BoxGeometry(0.075, 0.16 + Math.sin(i / 12 * Math.PI) * 0.09, 0.12), i % 2 ? '#a3142a' : '#c81e36', [0, Math.cos(a) * r, Math.sin(a) * r], [a + 0.2, 0, 0]] }))} />
  </group>
}
/** Everything below the neck, in the avatar's own space with its feet at the origin */
export function GuardCape() {
  const cape = useRef<Group>(null)
  useFrame(({ clock }) => { if (cape.current) cape.current.rotation.x = 0.05 + Math.sin(clock.elapsedTime * 1.25) * 0.03 })
  const loose = (angle: number, y: number, more = 0) => { const drop = Math.max(0, 1.27 - y); return 0.065 + more + drop * 0.24 + Math.max(0, 0.41 - y) * 0.55 + Math.sin(angle * 9) * 0.045 * drop }
  return <group>
    <group ref={cape} position={[0, 1.24, 0]}><group position={[0, -1.24, 0]}>
      <mesh castShadow raycast={nothing} geometry={shape('guard-cape', () => cloth(Math.PI - 1.5, Math.PI + 1.5, 0.04, 1.27, (a, y) => loose(a, y), 72, 18))} dispose={null}><meshStandardMaterial color="#9c1226" roughness={0.58} side={DoubleSide} /></mesh>
      {([[0.04, 0.12], [0.16, 0.185]] as const).map(([y0, y1]) => <mesh key={y0} raycast={nothing} geometry={shape(`guard-hem${y0}`, () => cloth(Math.PI - 1.5, Math.PI + 1.5, y0, y1, (a, y) => loose(a, y, 0.012), 72, 2))} dispose={null}><meshStandardMaterial {...GOLD} side={DoubleSide} /></mesh>)}
      {SIDES.map(s => <mesh key={s} raycast={nothing} geometry={shape(`guard-edge${s}`, () => cloth(Math.PI + s * 1.5 - (s > 0 ? 0.07 : 0), Math.PI + s * 1.5 + (s < 0 ? 0.07 : 0), 0.04, 1.25, (a, y) => loose(a, y, 0.012), 3, 18))} dispose={null}><meshStandardMaterial {...GOLD} side={DoubleSide} /></mesh>)}
      {/* The same sun, down the back */}
      <group position={[0, 0.78, -0.55]} rotation={[0.24, Math.PI, 0]}>
        <mesh raycast={nothing}><circleGeometry args={[0.1, 24]} /><meshStandardMaterial {...GOLD} side={DoubleSide} /></mesh>
        {Array.from({ length: 8 }, (_, i) => <mesh key={i} rotation={[0, 0, i * Math.PI / 4]} raycast={nothing}><planeGeometry args={[0.022, 0.4]} /><meshStandardMaterial {...GOLD} side={DoubleSide} /></mesh>)}
      </group>
    </group></group>
    {/* A breastplate, and something on each shoulder to hang the rest off */}
    <mesh castShadow raycast={nothing} geometry={shape('guard-plate', () => cloth(-1.15, 1.15, 0.56, 1.2, 0.07, 40, 14))} dispose={null}><meshStandardMaterial {...WHITE} side={DoubleSide} /></mesh>
    {([[0.56, 0.61], [1.14, 1.2]] as const).map(([a, b]) => <mesh key={a} raycast={nothing} geometry={shape(`guard-trim${a}`, () => cloth(-1.15, 1.15, a, b, 0.08, 40, 2))} dispose={null}><meshStandardMaterial {...GOLD} side={DoubleSide} /></mesh>)}
    <mesh raycast={nothing} geometry={shape('guard-ridge', () => cloth(-0.05, 0.05, 0.6, 1.16, 0.085, 3, 12))} dispose={null}><meshStandardMaterial {...GOLD} side={DoubleSide} /></mesh>
    <mesh position={[0, 1.29, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><torusGeometry args={[0.29, 0.05, 10, 40]} /><meshStandardMaterial {...GOLD} /></mesh>
    {SIDES.map(s => <group key={s} position={[s * 0.46, 1.13, 0]} rotation={[0, 0, s * -0.42]}>
      {[0, 1].map(i => <mesh key={i} position={[s * i * 0.05, -i * 0.085, 0]} scale={[1, 0.72, 1.05]} castShadow raycast={nothing}><sphereGeometry args={[0.19 + i * 0.015, 22, 10, 0, Math.PI * 2, 0, 1.35]} /><meshStandardMaterial {...WHITE} side={DoubleSide} /></mesh>)}
      {[0, 1].map(i => <mesh key={i} position={[s * i * 0.05, 0.03 - i * 0.085, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.05, 1]} raycast={nothing}><torusGeometry args={[0.186 + i * 0.015, 0.014, 6, 32]} /><meshStandardMaterial {...GOLD} /></mesh>)}
    </group>)}
  </group>
}

// ---- Shadow Demon -------------------------------------------------------------------------------------------
const SKIN = '#17121f', DEEP = '#0b0810', CLAW = '#cfc4e6'
const petBody = () => lump([
  [new SphereGeometry(0.05, 18, 12), p => new Color(SKIN).lerp(new Color('#3b2a5c'), MathUtils.clamp(p.y * 12, 0, 0.6)), [0, 0.062, 0.03], [0.35, 0, 0], [0.92, 0.82, 1.35]],
  // A spine it is not trying to hide
  ...Array.from({ length: 6 }, (_, i): [BufferGeometry, string, Three, Three] => [new ConeGeometry(0.0075, 0.032 - Math.abs(i - 2) * 0.004, 5), '#5a3f8c', [0, 0.104 - Math.abs(i - 1.8) * 0.009, -0.022 + i * 0.022], [0.5 + i * 0.09, 0, 0]]),
  ...SIDES.flatMap((s): Array<[BufferGeometry, string, Three, Three]> => [
    // Folded up like something that was in a jar
    [new CapsuleGeometry(0.011, 0.05, 4, 8), SKIN, [s * 0.05, 0.065, -0.005], [0.5, 0, s * 0.9]], [new CapsuleGeometry(0.009, 0.052, 4, 8), SKIN, [s * 0.071, 0.035, -0.03], [0.55, 0, s * -0.12]],
    [new CapsuleGeometry(0.013, 0.048, 4, 8), SKIN, [s * 0.05, 0.06, 0.07], [-0.5, 0, s * 0.8]], [new CapsuleGeometry(0.009, 0.056, 4, 8), SKIN, [s * 0.07, 0.032, 0.072], [0.45, 0, s * -0.1]],
    ...[-1, 0, 1].flatMap((n): Array<[BufferGeometry, string, Three, Three]> => [[new ConeGeometry(0.0042, 0.024, 5), CLAW, [s * 0.074 + n * 0.0085, 0.004, -0.053], [-1.9, 0, n * -0.3]], [new ConeGeometry(0.0042, 0.02, 5), CLAW, [s * 0.072 + n * 0.0085, 0.003, 0.053], [-1.9, 0, n * -0.3]]]),
  ]),
])
const petHead = () => lump([
  [new SphereGeometry(0.043, 20, 14), p => new Color(SKIN).lerp(new Color('#33244f'), MathUtils.clamp(p.y * 14, 0, 0.6)), [0, 0.008, -0.008], [0, 0, 0], [1, 0.84, 1.06]],
  ...SIDES.flatMap((s): Array<[BufferGeometry, string, Three, Three, Three?]> => [
    [new ConeGeometry(0.011, 0.062, 7), '#2a1d3e', [s * 0.03, 0.05, 0.012], [0.55, 0, s * -0.42]], [new ConeGeometry(0.017, 0.052, 4), SKIN, [s * 0.052, 0.014, 0.004], [0.3, 0, s * -1.25], [1, 1, 0.35]],
  ]),
  ...[-2, -1, 0, 1, 2].map((n): [BufferGeometry, string, Three, Three] => [new ConeGeometry(0.0036, n % 2 ? 0.017 : 0.012, 4), '#f0eadc', [n * 0.0095, -0.018, -0.046 + Math.abs(n) * 0.0035], [Math.PI, 0, 0]]),
])
const petJaw = () => lump([
  [new SphereGeometry(0.031, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), DEEP, [0, 0, -0.012], [0, 0, 0], [1, 0.62, 1.15]],
  ...[-1.5, -0.5, 0.5, 1.5].map((n): [BufferGeometry, string, Three] => [new ConeGeometry(0.0034, 0.013, 4), '#f0eadc', [n * 0.0095, 0.004, -0.041 + Math.abs(n) * 0.0035]]),
])
/** Sits on the origin and looks along -Z. `mood` is 0 for asleep and 1 for hissing; `look` is how far round to somebody it does not like. */
export function ShadowDemon({ mood, look }: { mood?: RefObject<number>; look?: RefObject<number> }) {
  const root = useRef<Group>(null), head = useRef<Group>(null), jaw = useRef<Group>(null), eyes = useRef<Array<MeshBasicMaterial | null>>([]), tail = useRef<Array<Group | null>>([]), smoke = useRef<Array<Mesh | null>>([]), hot = useMemo(() => new Color('#c05cff'), [])
  useFrame(({ clock }, delta) => {
    // In a shop or a mirror there is nobody to be cross with, so it does it to itself
    const t = clock.elapsedTime, m = mood ? mood.current : Math.max(0, Math.sin(t * 0.8)) ** 14, dt = Math.min(delta, 0.05)
    if (root.current) { root.current.rotation.y = MathUtils.damp(root.current.rotation.y, (look?.current ?? 0) * Math.min(1, m * 3) * 0.55, 6, dt); root.current.position.y = Math.sin(t * 2.2) * 0.0016; root.current.rotation.x = m * 0.22 }
    if (head.current) { head.current.rotation.y = MathUtils.damp(head.current.rotation.y, (look?.current ?? Math.sin(t * 0.6) * 0.5) * (m > 0.1 ? 0.55 : 0.3), 8, dt); head.current.rotation.x = Math.sin(t * 1.1) * 0.05 + m * 0.1; head.current.position.z = -0.045 - m * 0.024; head.current.rotation.z = m > 0.5 ? Math.sin(t * 60) * 0.035 : Math.sin(t * 0.7) * 0.1 }
    if (jaw.current) jaw.current.rotation.x = -0.06 - m * 0.75
    const blink = Math.sin(t * 0.9 + 1) > 0.985 ? 0.05 : 1; eyes.current.forEach(e => e?.color.copy(hot).multiplyScalar((1 + m * 1.6) * blink))
    tail.current.forEach((n, i) => { if (n) { n.rotation.y = Math.sin(t * (2.1 + m * 9) - i * 0.7) * (0.2 + m * 0.2); n.rotation.x = 0.2 } })
    smoke.current.forEach((n, i) => { if (!n) return; const age = (t * 0.42 + i / 5) % 1; n.position.set(Math.sin(i * 2.4 + t * 0.6) * 0.045, 0.05 + age * 0.13, 0.03 + Math.cos(i * 1.7) * 0.05); n.scale.setScalar(0.014 + age * 0.032); (n.material as MeshBasicMaterial).opacity = (0.34 + m * 0.3) * Math.sin(age * Math.PI) })
  })
  const link = (i: number): ReactNode => i > 4 ? <mesh position={[0, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><coneGeometry args={[0.012, 0.03, 4]} /><meshStandardMaterial color="#5a3f8c" roughness={0.5} /></mesh>
    : <group ref={n => { tail.current[i] = n }} position={[0, 0, i ? 0.028 : 0]}><mesh position={[0, 0, 0.015]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><capsuleGeometry args={[0.0095 - i * 0.0014, 0.026, 3, 7]} /><meshStandardMaterial color={SKIN} roughness={0.45} /></mesh>{link(i + 1)}</group>
  return <group ref={root}>
    <Lump of="pet-body" build={petBody} roughness={0.42} metalness={0.1} />
    <group ref={head} position={[0, 0.098, -0.045]}>
      <Lump of="pet-head" build={petHead} roughness={0.42} metalness={0.1} />
      <group ref={jaw} position={[0, -0.014, -0.004]}><Lump of="pet-jaw" build={petJaw} roughness={0.42} metalness={0.1} /><mesh position={[0, 0.002, -0.02]} scale={[1, 0.3, 1.2]} raycast={nothing}><sphereGeometry args={[0.018, 10, 6]} /><meshStandardMaterial color="#2a50c8" roughness={0.3} /></mesh></group>
      {SIDES.map((s, i) => <mesh key={s} position={[s * 0.0185, 0.014, -0.047]} rotation={[0, s * 0.35, s * 0.45]} scale={[1.35, 0.72, 0.5]} raycast={nothing}><sphereGeometry args={[0.0098, 12, 8]} /><meshBasicMaterial ref={m => { eyes.current[i] = m }} color="#c05cff" toneMapped={false} /></mesh>)}
    </group>
    <group position={[0, 0.045, 0.085]}>{link(0)}</group>
    {Array.from({ length: 5 }, (_, i) => <mesh key={i} ref={n => { smoke.current[i] = n }} raycast={nothing}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#1a0f2c" transparent opacity={0} depthWrite={false} /></mesh>)}
  </group>
}

// ---- The bus, but small ---------------------------------------------------------------------------------------
const toyShell = () => lump([
  [new BoxGeometry(0.066, 0.034, 0.17), '#f0ab1c', [0, 0.031, 0.006]], [new BoxGeometry(0.06, 0.024, 0.032), '#f0ab1c', [0, 0.026, -0.092]],
  [new BoxGeometry(0.066, 0.036, 0.176), '#c3271d', [0, 0.079, 0.003]], [new BoxGeometry(0.069, 0.004, 0.18), '#fff0c8', [0, 0.0605, 0.003]], [new BoxGeometry(0.069, 0.005, 0.18), '#e4dcc4', [0, 0.099, 0.003]],
  // Glass, painted on by somebody with a steady hand
  ...SIDES.flatMap((s): Array<[BufferGeometry, string, Three]> => [...[-0.055, -0.018, 0.019, 0.056].map((z): [BufferGeometry, string, Three] => [new BoxGeometry(0.002, 0.019, 0.032), '#1d3444', [s * 0.0332, 0.083, z]]), ...[-0.05, -0.02, 0.01].map((z): [BufferGeometry, string, Three] => [new BoxGeometry(0.002, 0.014, 0.025), '#1d3444', [s * 0.0332, 0.039, z]])]),
  [new BoxGeometry(0.056, 0.02, 0.002), '#1d3444', [0, 0.083, -0.0862]], [new BoxGeometry(0.056, 0.016, 0.002), '#1d3444', [0, 0.043, -0.0798]], [new BoxGeometry(0.056, 0.02, 0.002), '#1d3444', [0, 0.083, 0.0918]],
  // Rails on the roof and a grille on the front, like the real one
  ...SIDES.map((s): [BufferGeometry, string, Three] => [new BoxGeometry(0.002, 0.002, 0.172), '#e5b52c', [s * 0.032, 0.115, 0.003]]), ...[-0.083, 0.089].map((z): [BufferGeometry, string, Three] => [new BoxGeometry(0.066, 0.002, 0.002), '#e5b52c', [0, 0.115, z]]),
  ...SIDES.flatMap(s => [-0.083, -0.03, 0.03, 0.089].map((z): [BufferGeometry, string, Three] => [new CylinderGeometry(0.001, 0.001, 0.016, 5), '#e5b52c', [s * 0.032, 0.108, z]])),
  [new BoxGeometry(0.044, 0.014, 0.003), '#8d979b', [0, 0.024, -0.109]], [new BoxGeometry(0.066, 0.006, 0.006), '#9aa3a6', [0, 0.013, -0.11]], [new BoxGeometry(0.066, 0.006, 0.005), '#9aa3a6', [0, 0.014, 0.093]],
])
/** Stands on its wheels at the origin, and goes along -Z. `rolls` is how far round its wheels are. */
export function ToyBus({ rolls, lit }: { rolls?: () => number; lit?: () => boolean }) {
  const wheels = useRef<Array<Group | null>>([]), lamps = useRef<Array<MeshBasicMaterial | null>>([])
  useFrame(() => { wheels.current.forEach(w => { if (w) w.rotation.x = -(rolls?.() ?? 0) }); const on = lit?.() ?? true; lamps.current.forEach(l => l?.color.set(on ? '#fff3c4' : '#6d684f')) })
  return <group>
    <Lump of="toy-bus" build={toyShell} roughness={0.32} metalness={0.25} />
    {[[-0.031, -0.085], [0.031, -0.085], [-0.032, 0.052], [0.032, 0.052]].map(([x, z], i) => <group key={i} ref={n => { wheels.current[i] = n }} position={[x, 0.0155, z]}>
      <mesh rotation={[0, 0, Math.PI / 2]} raycast={nothing}><cylinderGeometry args={[0.0155, 0.0155, 0.01, 16]} /><meshStandardMaterial color="#15161a" roughness={0.85} /></mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} raycast={nothing}><cylinderGeometry args={[0.008, 0.008, 0.0112, 6]} /><meshStandardMaterial color="#d7dcde" metalness={0.7} roughness={0.3} /></mesh>
    </group>)}
    {SIDES.map((s, i) => <mesh key={s} position={[s * 0.021, 0.032, -0.1085]} raycast={nothing}><sphereGeometry args={[0.0058, 10, 8]} /><meshBasicMaterial ref={m => { lamps.current[i] = m }} color="#fff3c4" toneMapped={false} /></mesh>)}
    {SIDES.map(s => <Text key={s} raycast={nothing} position={[s * 0.0338, 0.0605, 0.004]} rotation={[0, s * Math.PI / 2, 0]} fontSize={0.0088} color="#7a1712" anchorX="center" anchorY="middle">JERRY&apos;S</Text>)}
  </group>
}

// ---- The driver -------------------------------------------------------------------------------------------------
/** The top of a head is the origin. It was issued to somebody with a bigger one. */
export function DriverCap() {
  const lathe = (points: Array<[number, number]>) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), 44)
  return <group position={[0, -0.09, 0]} rotation={[-0.07, 0, 0.04]}>
    <mesh castShadow raycast={nothing} geometry={shape('driver-crown', () => { const g = lathe([[0.425, 0.1], [0.45, 0.14], [0.56, 0.235], [0.575, 0.265], [0.555, 0.29], [0.4, 0.315], [0.001, 0.325]]), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.15) p.setY(i, p.getY(i) + p.getZ(i) * 0.13); g.computeVertexNormals(); return g })} dispose={null}><meshStandardMaterial color="#22345c" roughness={0.85} side={DoubleSide} /></mesh>
    <mesh position={[0, 0.262, 0]} rotation={[Math.PI / 2 - 0.13, 0, 0]} raycast={nothing}><torusGeometry args={[0.572, 0.012, 6, 56]} /><meshStandardMaterial color="#c9a13e" roughness={0.6} metalness={0.3} /></mesh>
    <mesh position={[0, 0.055, 0]} castShadow raycast={nothing}><cylinderGeometry args={[0.432, 0.436, 0.13, 44, 1, true]} /><meshStandardMaterial color="#141d33" roughness={0.75} side={DoubleSide} /></mesh>
    <mesh position={[0, 0.0, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><torusGeometry args={[0.44, 0.014, 6, 56]} /><meshStandardMaterial {...GOLD} /></mesh>
    {/* Patent leather, once */}
    <mesh castShadow raycast={nothing} geometry={shape('driver-peak', () => { const at: number[] = [], index: number[] = [], n = 22; for (let i = 0; i <= n; i++) for (let k = 0; k <= 4; k++) { const a = (i / n - 0.5) * 2.0, r = 0.43 + k / 4 * 0.27 * Math.cos(a * 0.78) ** 0.8; at.push(Math.sin(a) * r, -k * k / 16 * 0.13, Math.cos(a) * r); if (i < n && k < 4) { const q = i * 5 + k; index.push(q, q + 1, q + 5, q + 1, q + 6, q + 5) } } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals(); return g })} dispose={null}><meshStandardMaterial color="#0c0d12" roughness={0.12} metalness={0.3} side={DoubleSide} /></mesh>
    {SIDES.map(s => <mesh key={s} position={[s * 0.36, 0.02, 0.25]} raycast={nothing}><sphereGeometry args={[0.026, 10, 8]} /><meshStandardMaterial {...GOLD} /></mesh>)}
    <mesh position={[0, 0.026, 0.02]} rotation={[Math.PI / 2, 0, Math.PI / 2 - 0.95]} raycast={nothing}><torusGeometry args={[0.44, 0.011, 6, 26, 1.9]} /><meshStandardMaterial color="#c9a13e" roughness={0.5} metalness={0.5} /></mesh>
    <group position={[0, 0.155, 0.47]} rotation={[-0.62, 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.105, 0.105, 0.028, 26]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, 0, 0.016]} raycast={nothing}><planeGeometry args={[0.23, 0.06]} /><meshStandardMaterial color="#a3142a" roughness={0.5} side={DoubleSide} /></mesh>
      <Text raycast={nothing} position={[0, 0, 0.021]} fontSize={0.052} letterSpacing={0.06} color="#fff3d6" anchorX="center" anchorY="middle">DRIVER</Text>
    </group>
  </group>
}
/** Half of it. The other half is the same thing the other way up. */
const punchArm = () => lump([
  [new CapsuleGeometry(0.0065, 0.085, 4, 10), '#c9252c', [0, 0.017, 0.052], [Math.PI / 2 - 0.13, 0, 0]], [new BoxGeometry(0.011, 0.012, 0.05), '#c4ccd0', [0, 0.008, -0.008], [0.12, 0, 0]],
  [new BoxGeometry(0.017, 0.011, 0.044), '#dfe5e8', [0, 0.0095, -0.05]], [new CylinderGeometry(0.0062, 0.0062, 0.012, 12), '#9aa3a6', [0, 0.0085, -0.063]],
])
/** Held at the origin, points along -Z. `shut` is how far it is squeezed. */
export function TicketPuncher({ shut }: { shut?: () => number }) {
  const top = useRef<Group>(null), under = useRef<Group>(null)
  useFrame(() => { const s = shut?.() ?? 0; if (top.current) top.current.rotation.x = 0.13 * (1 - s); if (under.current) under.current.rotation.x = -0.13 * (1 - s) })
  return <group>
    <group ref={top}><Lump of="punch-arm" build={punchArm} metalness={0.65} roughness={0.3} /></group>
    <group ref={under}><group scale={[1, -1, 1]}><mesh geometry={shape('punch-arm', punchArm)} dispose={null} raycast={nothing}><meshStandardMaterial vertexColors metalness={0.65} roughness={0.3} side={DoubleSide} /></mesh></group></group>
    <mesh rotation={[0, 0, Math.PI / 2]} raycast={nothing}><cylinderGeometry args={[0.0085, 0.0085, 0.02, 14]} /><meshStandardMaterial {...GOLD} /></mesh>
    {/* A strip of tickets, with holes in, still in its teeth */}
    <Lump of="punch-ticket" roughness={0.9} metalness={0} build={() => lump(Array.from({ length: 3 }, (_, i): [BufferGeometry, string, Three, Three] => [new BoxGeometry(0.026, 0.0008, 0.03), i % 2 ? '#ffd9a0' : '#fff0c8', [0.006, -0.0005 - i * i * 0.0025, -0.076 - i * 0.031], [i * 0.13, 0, 0]]))} />
  </group>
}
