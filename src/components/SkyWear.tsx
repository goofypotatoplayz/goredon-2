import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, ConeGeometry, DoubleSide, IcosahedronGeometry, InstancedMesh, LatheGeometry, MathUtils, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3, type Group, type Mesh } from 'three'
import { bodyReach, cloth, FULL, shape } from '@/lib/cloth'
import { dice } from '@/lib/cargoTextures'
import { gore } from '@/lib/fleshTone'
import { Pix } from '@/lib/pixels'

/**
 * What came down out of the Clouds: a hat with its own weather, a coat for standing under it, the skin of something large and green, and,
 * for anybody who was out on the ship for too long, no skin to speak of at all.
 */
const nothing = () => {}
const at = new Vector3(), size = new Vector3(), still = new Quaternion(), place = new Matrix4(), ink = new Color()

// ---- The cloud hat. The origin is the top of the head, a ball 0.48 in radius, and the face looks along +Z ------------------
const PUFFS: readonly (readonly [number, number, number, number])[] = [[0, 0.02, 0, 0.3], [-0.27, -0.03, 0.05, 0.22], [0.28, -0.02, -0.03, 0.235], [-0.1, 0.12, -0.12, 0.23], [0.13, 0.14, 0.06, 0.24], [0.02, -0.03, 0.22, 0.2], [-0.05, -0.04, -0.25, 0.19], [-0.43, -0.07, -0.02, 0.13], [0.45, -0.06, 0.04, 0.14]]
const DROPS = 14
/** One small cloud, which follows them about and rains on them and nobody else */
export function CloudHat() {
  const drift = useRef<Group>(null), rain = useRef<InstancedMesh>(null), bolt = useRef<Mesh>(null)
  const drops = useMemo(() => { const r = dice(417); return Array.from({ length: DROPS }, () => ({ x: (r() - 0.5) * 0.78, z: (r() - 0.5) * 0.5, late: r(), fast: 0.9 + r() * 0.5 })) }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (drift.current) { drift.current.position.y = 0.36 + Math.sin(t * 1.3) * 0.03; drift.current.rotation.y = Math.sin(t * 0.4) * 0.14; drift.current.scale.setScalar(1 + Math.sin(t * 2.1) * 0.012) }
    const mesh = rain.current
    if (mesh) { drops.forEach((d, i) => { const fall = (t * d.fast + d.late) % 1; at.set(d.x, 0.22 - fall * 0.44, d.z); size.set(1, 1 - fall * 0.4, 1); mesh.setMatrixAt(i, place.compose(at, still, size)) }); mesh.instanceMatrix.needsUpdate = true }
    // Every seven seconds or so, and only for a moment
    if (bolt.current) { const k = t % 7.3; bolt.current.visible = k < 0.07 || k > 0.13 && k < 0.19 }
  })
  return <group>
    <group ref={drift} position={[0, 0.36, 0]}>
      {PUFFS.map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} scale={[r, r * 0.82, r]} castShadow={i < 3} raycast={nothing} geometry={shape('hat-puff', () => new IcosahedronGeometry(1, 3))} dispose={null}><meshStandardMaterial color={y > 0.05 ? '#ffffff' : '#e6edf5'} emissive="#9fb2c8" emissiveIntensity={0.22} roughness={1} /></mesh>)}
      <mesh ref={bolt} visible={false} position={[0.16, -0.28, 0.2]} raycast={nothing} geometry={shape('hat-bolt', () => new ConeGeometry(0.035, 0.28, 3).rotateX(Math.PI))} dispose={null}><meshBasicMaterial color="#fff6a8" toneMapped={false} /></mesh>
    </group>
    <instancedMesh ref={rain} args={[undefined, undefined, DROPS]} frustumCulled={false} raycast={nothing}><boxGeometry args={[0.009, 0.07, 0.009]} /><meshBasicMaterial color="#8fd0ff" transparent opacity={0.75} /></instancedMesh>
  </group>
}

// ---- The raincoat --------------------------------------------------------------------------------------------------------
let oilskin: MeshStandardMaterial | null = null
export const raining = () => oilskin ??= new MeshStandardMaterial({ color: '#f5c518', roughness: 0.28, metalness: 0.02, emissive: '#7a5600', emissiveIntensity: 0.12, side: DoubleSide })
const SEAM = '#c9920c', TOGGLE = '#3a2a18'
export function RainCoat() {
  // It hangs out at the bottom, the way they do when they were bought to grow into
  const hang = (_: number, y: number) => 0.045 + Math.max(0, 0.62 - y) ** 1.3 * 0.62
  return <group>
    <mesh castShadow raycast={nothing} geometry={shape('raincoat', () => cloth(0.03, FULL - 0.03, 0.1, 1.3, hang, 112, 30))} material={raining()} dispose={null} />
    {/* The flap down the front, which keeps none of it out */}
    <mesh raycast={nothing} geometry={shape('raincoat-flap', () => cloth(-0.1, 0.14, 0.12, 1.16, (a, y) => hang(a, y) + 0.014, 8, 24))} material={raining()} dispose={null} />
    <mesh raycast={nothing} geometry={shape('raincoat-hem', () => cloth(0, FULL, 0.09, 0.13, (a, y) => hang(a, y) + 0.012, 96, 2))} dispose={null}><meshStandardMaterial color={SEAM} roughness={0.45} side={DoubleSide} /></mesh>
    {[0.38, 0.6, 0.82, 1.02].map(y => <mesh key={y} raycast={nothing} position={[0.05, y, Math.cos(0.1) * (bodyReach(0.1, y) + hang(0, y)) + 0.024]} rotation={[0, 0.1, Math.PI / 2]}><capsuleGeometry args={[0.014, 0.085, 4, 8]} /><meshStandardMaterial color={TOGGLE} roughness={0.6} /></mesh>)}
    {[-1, 1].map(side => <mesh key={side} raycast={nothing} geometry={shape(`raincoat-pocket${side}`, () => cloth(side * 0.72 - 0.24, side * 0.72 + 0.24, 0.34, 0.52, (a, y) => hang(a, y) + 0.018, 8, 4))} dispose={null}><meshStandardMaterial color="#e3b00f" roughness={0.3} side={DoubleSide} /></mesh>)}
    {/* A roll of hood round the neck */}
    <mesh position={[0, 1.33, -0.05]} rotation={[Math.PI / 2 - 0.22, 0, 0]} scale={[1, 1, 1.25]} castShadow raycast={nothing}><torusGeometry args={[0.3, 0.07, 10, 36]} /><primitive object={raining()} attach="material" /></mesh>
  </group>
}
/** Up, if there is nothing tall in the way of it */
export function RainHood() {
  return <group position={[0, -0.46, 0]}>
    <mesh castShadow raycast={nothing} geometry={shape('rain-hood', () => { const g = new SphereGeometry(0.56, 40, 24, Math.PI, Math.PI, 0, Math.PI * 0.74), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); p.setZ(i, z * 1.02 + (z > -0.12 ? 0.3 * (0.55 + y) : 0)); if (y > 0.35) p.setY(i, y + Math.max(0, 0.3 + z) * 0.06) } g.computeVertexNormals(); return g })} material={raining()} dispose={null} />
    {/* The peak, for it to run off */}
    <mesh position={[0, 0.44, 0.22]} rotation={[0.3, 0, 0]} castShadow raycast={nothing} geometry={shape('rain-peak', () => new LatheGeometry([new Vector2(0.24, 0.05), new Vector2(0.42, 0.012), new Vector2(0.5, 0)], 24, -Math.PI * 0.4, Math.PI * 0.8))} material={raining()} dispose={null} />
  </group>
}

// ---- The dragon ------------------------------------------------------------------------------------------------------------
let scales: MeshStandardMaterial | null = null, plates: MeshStandardMaterial | null = null, fin: MeshStandardMaterial | null = null
/** The same teal as whatever it was that used to be wearing it */
export const dragonhide = () => scales ??= (() => {
  const p = new Pix(32, 32, '#12706e'), r = dice(661)
  for (let row = 0; row < 8; row++) for (let n = -1; n < 5; n++) { const x = n * 8 + (row % 2) * 4, y = row * 4, warm = r(), lit = warm < 0.3 ? '#1c9a8c' : warm < 0.75 ? '#178480' : '#136a72'; for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) { const from = Math.abs(i - 3.5), low = j + from * 0.8; if (low < 5.2) p.dot((x + i + 32) % 32, (y + j) % 32, low > 4 ? '#0a3f48' : low < 1.6 ? '#3cc0a2' : lit) } }
  return new MeshStandardMaterial({ map: p.texture(true), roughness: 0.46, metalness: 0.12, side: DoubleSide })
})()
const belly = () => plates ??= new MeshStandardMaterial({ color: '#e9b6a0', roughness: 0.62, side: DoubleSide, flatShading: true })
const ember = () => fin ??= new MeshStandardMaterial({ color: '#f2742b', emissive: '#a82c08', emissiveIntensity: 0.45, roughness: 0.55, side: DoubleSide, flatShading: true })
const spike = () => shape('dragon-spike', () => new ConeGeometry(0.06, 0.2, 4).translate(0, 0.08, 0).scale(0.45, 1, 1))
const TAIL = 9
export function DragonSuit() {
  const tail = useRef<Array<Group | null>>([]), wings = useRef<Array<Group | null>>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    tail.current.forEach((bone, i) => { if (bone) { bone.rotation.y = Math.sin(t * 1.7 - i * 0.55) * 0.13; bone.rotation.x = (i < 2 ? 0.16 : i < 5 ? 0.05 : -0.2) + Math.sin(t * 1.1 - i * 0.4) * 0.03 } })
    const beat = Math.sin(t * 1.9); wings.current.forEach((wing, i) => { if (wing) wing.rotation.y = (i ? -1 : 1) * (0.72 + beat * 0.14) })
  })
  const bone = (i: number) => <group key={i} ref={node => { tail.current[i] = node }} position={[0, 0, i ? -0.155 : 0]}>
    <mesh position={[0, 0, -0.08]} rotation={[-Math.PI / 2, 0, 0]} castShadow={i < 5} raycast={nothing}><cylinderGeometry args={[0.16 * (1 - (i + 1) / (TAIL + 1)), 0.16 * (1 - i / (TAIL + 1)), 0.18, 10]} /><primitive object={dragonhide()} attach="material" /></mesh>
    <mesh position={[0, 0.15 * (1 - i / (TAIL + 1)), -0.08]} rotation={[-0.4, 0, 0]} scale={1 - i * 0.06} geometry={spike()} material={ember()} dispose={null} raycast={nothing} />
    {i < TAIL - 1 ? bone(i + 1) : <mesh position={[0, 0, -0.24]} rotation={[-Math.PI / 2, 0, 0]} scale={[2.4, 1.3, 0.35]} geometry={spike()} material={ember()} dispose={null} raycast={nothing} />}
  </group>
  return <group>
    <mesh castShadow raycast={nothing} geometry={shape('dragon-suit', () => cloth(0, FULL, 0.12, 1.34, (_, y) => 0.05 + 0.006 * Math.sin(y * 7), 64, 26))} material={dragonhide()} dispose={null} />
    {/* One plate over the next, all the way up */}
    {Array.from({ length: 9 }, (_, i) => { const y = 0.16 + i * 0.122, wide = 0.5 + Math.sin((i + 1) / 10 * Math.PI) * 0.22; return <mesh key={i} raycast={nothing} geometry={shape(`dragon-plate${i}`, () => cloth(-wide, wide, y, y + 0.135, (a, h) => 0.108 - (h - y) * 0.16 - Math.abs(a / wide) ** 3 * 0.03, 10, 2))} material={belly()} dispose={null} /> })}
    {/* The back of it */}
    {[1.26, 1.1, 0.94, 0.78, 0.62].map((y, i) => <mesh key={y} castShadow position={[0, y, -(bodyReach(Math.PI, y) + 0.05)]} rotation={[-Math.PI / 2 - 0.25, 0, 0]} scale={1.5 - i * 0.12} geometry={spike()} material={ember()} dispose={null} raycast={nothing} />)}
    <group position={[0, 0.34, -0.34]}>{bone(0)}</group>
    {/* Too small to fly with. Nobody has told them. */}
    {[1, -1].map((side, i) => <group key={side} ref={node => { wings.current[i] = node }} position={[side * 0.13, 1.06, -0.36]}>
      <mesh raycast={nothing} castShadow geometry={shape(`dragon-wing${side}`, () => { const g = cloth(-1, 1, 0, 1, 0, 1, 1), p = g.getAttribute('position'); ([[0, -0.2, 0], [side * 0.52, -0.16, -0.04], [0, 0.12, 0], [side * 0.62, 0.42, -0.06]] as const).forEach(([x, y, z], k) => p.setXYZ(k, x, y, z)); g.computeVertexNormals(); return g })} material={ember()} dispose={null} />
      <mesh position={[side * 0.31, 0.27, -0.03]} rotation={[0, 0, side * -1.12]} raycast={nothing}><cylinderGeometry args={[0.018, 0.032, 0.7, 7]} /><primitive object={dragonhide()} attach="material" /></mesh>
      {[0.42, 0.24].map((x, k) => <mesh key={x} position={[side * x, 0.02, -0.02]} rotation={[0, 0, side * (k ? 0.5 : 0.16)]} raycast={nothing}><cylinderGeometry args={[0.012, 0.012, 0.42 - k * 0.06, 5]} /><primitive object={dragonhide()} attach="material" /></mesh>)}
    </group>)}
  </group>
}
/** The top half of a head, over the top half of theirs. Goes on if there is nothing tall in the way. */
export function DragonHood() {
  return <group position={[0, -0.46, 0]}>
    <mesh castShadow raycast={nothing} geometry={shape('dragon-hood', () => new SphereGeometry(0.535, 36, 22, Math.PI * 1.02, Math.PI * 0.96, 0, Math.PI * 0.72))} material={dragonhide()} dispose={null} />
    <mesh castShadow raycast={nothing} geometry={shape('dragon-brow', () => new SphereGeometry(0.535, 36, 10, 0, Math.PI, 0, Math.PI * 0.27))} material={dragonhide()} dispose={null} />
    {/* A snout over the forehead, with what it has left in the way of teeth */}
    <group position={[0, 0.47, 0.36]} rotation={[0.3, 0, 0]}>
      <mesh castShadow scale={[0.27, 0.13, 0.33]} raycast={nothing}><sphereGeometry args={[1, 20, 12]} /><primitive object={dragonhide()} attach="material" /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.1, 0.1, 0.24]} scale={[1, 0.7, 1]} raycast={nothing}><sphereGeometry args={[0.042, 10, 8]} /><meshStandardMaterial color="#0a3f48" roughness={0.6} /></mesh>)}
      {[-0.19, -0.12, -0.04, 0.04, 0.12, 0.19].map((x, i) => <mesh key={x} position={[x, -0.1, 0.29 - Math.abs(x) * 0.75]} rotation={[Math.PI, 0, 0]} raycast={nothing}><coneGeometry args={[0.024, i % 5 ? 0.075 : 0.12, 5]} /><meshStandardMaterial color="#f4ead2" roughness={0.4} /></mesh>)}
    </group>
    {[-1, 1].map(s => <group key={s}>
      <mesh position={[s * 0.24, 0.5, 0.22]} raycast={nothing}><sphereGeometry args={[0.085, 16, 12]} /><meshStandardMaterial color="#ffd23a" emissive="#c86a00" emissiveIntensity={0.6} roughness={0.25} /></mesh>
      <mesh position={[s * 0.262, 0.512, 0.294]} scale={[0.35, 1, 0.3]} raycast={nothing}><sphereGeometry args={[0.055, 10, 8]} /><meshBasicMaterial color="#120a06" /></mesh>
      <mesh castShadow position={[s * 0.24, 0.66, -0.14]} rotation={[-0.75, 0, s * -0.38]} raycast={nothing}><coneGeometry args={[0.07, 0.5, 9]} /><meshStandardMaterial color="#f0e2bf" roughness={0.5} /></mesh>
      {[0, 1, 2].map(i => <mesh key={i} position={[s * (0.5 - i * 0.02), 0.16 - i * 0.16, -0.16 - i * 0.04]} rotation={[-0.9, 0, s * (-1.15 - i * 0.25)]} scale={1.5 - i * 0.25} geometry={spike()} material={ember()} dispose={null} raycast={nothing} />)}
    </group>)}
    {[0.15, -0.3, -0.75, -1.2].map((a, i) => <mesh key={a} castShadow position={[0, Math.cos(a) * 0.52, Math.sin(a) * 0.52]} rotation={[a, 0, 0]} scale={1.35 - i * 0.08} geometry={spike()} material={ember()} dispose={null} raycast={nothing} />)}
  </group>
}

const FLAMES = 64, HOTTEST = new Color('#fff3b0'), HOT = new Color('#ffab1f'), COOLER = new Color('#f4420c'), COLD = new Color('#4a3a38')
let fire: MeshBasicMaterial | null = null, lick: IcosahedronGeometry | null = null
/**
 * What comes out when they talk. The origin is their mouth and it goes off along +Z, further and wider the louder they are.
 * `loud` is asked every frame, so it keeps up with a voice and not with whoever last drew them.
 */
export function DragonBreath({ loud, size: big = 1 }: { loud: () => number; /** How big a head it is coming out of, where 1 is a player */ size?: number }) {
  const mesh = useRef<InstancedMesh>(null)
  const sparks = useMemo(() => ({ next: 0, due: 0, all: Array.from({ length: FLAMES }, () => ({ age: 9, lives: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fat: 0 })) }), [])
  useEffect(() => { const m = mesh.current; if (!m) return; for (let i = 0; i < FLAMES; i++) { m.setMatrixAt(i, place.makeScale(0, 0, 0)); m.setColorAt(i, HOT) } m.instanceMatrix.needsUpdate = true }, [])
  useFrame((_, delta) => {
    const m = mesh.current; if (!m) return
    const dt = Math.min(delta, 0.05), level = MathUtils.clamp(loud(), 0, 1)
    if (level > 0.02) for (sparks.due += dt * (50 + level * 110); sparks.due >= 1; sparks.due--) {
      const s = sparks.all[sparks.next = (sparks.next + 1) % FLAMES], turn = Math.random() * 6.283, out = Math.random() * (0.16 + level * 0.3), push = 0.9 + level * 2.6 + Math.random() * 0.5
      s.age = 0; s.lives = 0.24 + Math.random() * 0.16 + level * 0.14; s.x = s.y = s.z = 0; s.vx = Math.cos(turn) * out; s.vy = Math.sin(turn) * out; s.vz = push; s.fat = 0.014 + level * 0.022 + Math.random() * 0.016
    }
    let any = false
    sparks.all.forEach((s, i) => {
      if (s.age > s.lives) { m.setMatrixAt(i, place.makeScale(0, 0, 0)); return }
      any = true; s.age += dt; const k = Math.min(1, s.age / s.lives), slow = Math.exp(-2.2 * dt)
      s.vz *= slow; s.vy = s.vy * slow + dt * 1.5; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt
      m.setMatrixAt(i, place.compose(at.set(s.x, s.y, s.z), still, size.set(1, 1, 1.9 - k).multiplyScalar(s.fat * (0.6 + 2.2 * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.84)) * (1 - k ** 4))))
      m.setColorAt(i, k < 0.3 ? ink.lerpColors(HOTTEST, HOT, k / 0.3) : k < 0.75 ? ink.lerpColors(HOT, COOLER, (k - 0.3) / 0.45) : ink.lerpColors(COOLER, COLD, (k - 0.75) / 0.25))
    })
    m.visible = any; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return <instancedMesh ref={mesh} name="dragon-breath" scale={big} args={[lick ??= new IcosahedronGeometry(1, 0), fire ??= new MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false }), FLAMES]} dispose={null} frustumCulled={false} raycast={nothing} visible={false} renderOrder={4} />
}

// ---- Sleeves -----------------------------------------------------------------------------------------------------------------
/** One arm of either of them, hung on the avatar's own moving arm. `side` is -1 or 1. */
export function SkySleeve({ outfit, side, short = false }: { outfit: 'raincoat' | 'dragonoutfit'; side: number; /** Only as far as the elbow */ short?: boolean }) {
  const skin = outfit === 'raincoat' ? raining() : dragonhide(), scaly = outfit === 'dragonoutfit'
  return <group>
    <mesh raycast={nothing}><sphereGeometry args={[0.185, 16, 12]} /><primitive object={skin} attach="material" /></mesh>
    <mesh position={[side * 0.034, short ? -0.2 : -0.38, 0]} castShadow raycast={nothing}><cylinderGeometry args={[0.172, scaly ? 0.14 : 0.168, short ? 0.38 : 0.76, 16]} /><primitive object={skin} attach="material" /></mesh>
    {!short && <mesh position={[side * 0.04, -0.755, 0]} raycast={nothing}><cylinderGeometry args={[scaly ? 0.15 : 0.178, scaly ? 0.155 : 0.184, 0.05, 16]} />{scaly ? <primitive object={belly()} attach="material" /> : <meshStandardMaterial color={SEAM} roughness={0.45} />}</mesh>}
    {scaly && (short ? [-0.1, -0.28] : [-0.08, -0.28, -0.48, -0.66]).map(y => <mesh key={y} position={[side * 0.19 || 0, y, side ? 0 : -0.17]} rotation={side ? [0, 0, side * -1.2] : [-1.2, 0, 0]} scale={0.8} geometry={spike()} material={ember()} dispose={null} raycast={nothing} />)}
  </group>
}
/** Round an arm that is one metre long and stretched to fit */
export function SkyLimb({ outfit, top, bottom }: { outfit: 'raincoat' | 'dragonoutfit'; top: number; bottom: number }) {
  return <mesh raycast={nothing}><cylinderGeometry args={[top * 1.34, bottom * 1.34, 1.01, 14]} /><primitive object={outfit === 'raincoat' ? raining() : dragonhide()} attach="material" /></mesh>
}

// ---- Rot ----------------------------------------------------------------------------------------------------------------------
const FLIES = 5
/** Where it has gone all the way through, and everybody who has noticed. Stands in the avatar's own space, with its feet at the origin. */
export function RotMarks() {
  const flies = useRef<InstancedMesh>(null), worms = useRef<Array<Mesh | null>>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, m = flies.current
    worms.current.forEach((w, i) => { if (w) { w.rotation.z = Math.sin(t * 3 + i * 2) * 0.5; w.scale.y = 1 + Math.sin(t * 5 + i) * 0.2 } })
    if (!m) return
    for (let i = 0; i < FLIES; i++) { const a = t * (1.7 + i * 0.37) * (i % 2 ? 1 : -1) + i * 1.9; m.setMatrixAt(i, place.compose(at.set(Math.cos(a) * (0.5 + 0.12 * Math.sin(t * 2.3 + i)), 0.9 + i * 0.16 + Math.sin(t * 3.1 + i * 2.2) * 0.13, Math.sin(a) * (0.46 + 0.1 * Math.cos(t * 1.9 + i))), still, size.setScalar(1 + Math.sin(t * 60 + i) * 0.25))) }
    m.instanceMatrix.needsUpdate = true
  })
  const meat = gore('#0a2a7a'), deep = gore('#050f33')
  return <group>
    {/* His left side, which is not there */}
    <group position={[0.17, 0.72, 0.325]} rotation={[0, 0.5, 0.12]}>
      <mesh scale={[0.155, 0.2, 0.09]} raycast={nothing}><sphereGeometry args={[1, 18, 14]} /><meshStandardMaterial color={deep} roughness={0.35} /></mesh>
      <mesh scale={[0.18, 0.225, 0.05]} raycast={nothing}><torusGeometry args={[0.92, 0.17, 7, 20]} /><meshStandardMaterial color={meat} roughness={0.4} flatShading /></mesh>
      {[-0.12, -0.045, 0.03, 0.105].map((y, i) => <mesh key={y} position={[0, y, 0.075]} rotation={[0.1, 0, Math.PI * 0.14 + i * 0.03]} raycast={nothing} geometry={shape('rot-rib', () => new TorusGeometry(0.13, 0.018, 7, 14, Math.PI * 0.72).rotateX(-0.9))} dispose={null}><meshStandardMaterial color="#d8c9a0" roughness={0.7} /></mesh>)}
      {[[-0.05, -0.1], [0.06, 0.02], [0.01, 0.1]].map(([x, y], i) => <mesh key={i} ref={node => { worms.current[i] = node }} position={[x, y, 0.1]} raycast={nothing}><capsuleGeometry args={[0.011, 0.045, 3, 6]} /><meshStandardMaterial color="#efe6c8" roughness={0.4} /></mesh>)}
    </group>
    {/* What is coming off */}
    {([[-0.24, 1.0, 0.33, 0.13], [0.29, 1.02, 0.2, 0.17], [-0.32, 0.5, 0.2, 0.15], [0.05, 0.44, 0.37, 0.11]] as const).map(([x, y, z, long], i) => <mesh key={i} position={[x, y - long / 2, z]} rotation={[0.16, Math.atan2(x, z), (i % 2 ? 1 : -1) * 0.14]} raycast={nothing}><boxGeometry args={[0.07 - i * 0.008, long, 0.01]} /><meshStandardMaterial color={i % 2 ? '#6d7350' : '#59613f'} roughness={0.85} side={DoubleSide} /></mesh>)}
    <instancedMesh ref={flies} args={[undefined, undefined, FLIES]} frustumCulled={false} raycast={nothing}><octahedronGeometry args={[0.013]} /><meshBasicMaterial color="#14160f" /></instancedMesh>
  </group>
}
const SICK = '#7d8a5a'
/** Whatever colour they painted it, a good while ago */
export const rotten = (color: string) => `#${ink.set(color).lerp(new Color(SICK), 0.62).multiplyScalar(0.82).getHexString()}`
const noteRot = (shader: { vertexShader: string; fragmentShader: string }) => {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRot;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRot = position * vec3( length( modelMatrix[0].xyz ), length( modelMatrix[1].xyz ), length( modelMatrix[2].xyz ) );')
  const [r, g, b] = new Color(gore('#0b2f8c')).toArray().map(n => n.toFixed(4))
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
    varying vec3 vRot; float rotGone = 0.0;
    float rotDot( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
    float rotMap( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
      return mix( mix( mix( rotDot( i ), rotDot( i + vec3( 1, 0, 0 ) ), f.x ), mix( rotDot( i + vec3( 0, 1, 0 ) ), rotDot( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( rotDot( i + vec3( 0, 0, 1 ) ), rotDot( i + vec3( 1, 0, 1 ) ), f.x ), mix( rotDot( i + vec3( 0, 1, 1 ) ), rotDot( i + 1.0 ), f.x ), f.y ), f.z ); }`)
    .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
    { float a = rotMap( vRot * 11.0 + 20.0 ) * 0.65 + rotMap( vRot * 31.0 ) * 0.35, c = rotMap( vRot * 7.0 + 50.0 ) * 0.7 + rotMap( vRot * 23.0 + 9.0 ) * 0.3;
      // Mould first, then bruising, then the holes
      diffuseColor.rgb *= 0.72 + 0.5 * a; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.16, 0.19, 0.06 ), smoothstep( 0.5, 0.68, a ) * 0.75 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.10, 0.05, 0.11 ), smoothstep( 0.55, 0.72, 1.0 - c ) * 0.6 );
      rotGone = smoothstep( 0.63, 0.67, c ); float lip = smoothstep( 0.58, 0.63, c ) - rotGone; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.05, 0.04, 0.02 ), lip * 0.8 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( ${r}, ${g}, ${b} ) * ( 0.5 + a ), rotGone ); }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( 0.95, 0.3, rotGone );')
}
const rotKey = () => 'rot'
/** Goes inside a mesh */
export const RotSkin = ({ color, glow = 0 }: { color: string; glow?: number }) => <meshStandardMaterial color={rotten(color)} metalness={0} roughness={1} emissive={color} emissiveIntensity={glow * 0.5} onBeforeCompile={noteRot} customProgramCacheKey={rotKey} />
export const RotSample = () => <group>
  <mesh position={[0, 0.72, 0]} scale={[1.02, 1.01, 0.8]} raycast={nothing}><capsuleGeometry args={[0.39, 0.62, 10, 24]} /><RotSkin color="#c9cdb8" /></mesh>
  <RotMarks />
</group>

const eyes = new Vector3(), look = new Quaternion()
/** The same fire, for whoever it is coming out of: off the bottom of what they can see, so that it can be seen past */
export function OwnBreath({ speaking }: { speaking: number }) {
  const mouth = useRef<Group>(null), says = useRef(speaking)
  useEffect(() => { says.current = speaking }, [speaking])
  useFrame(({ camera }) => { if (!mouth.current) return; camera.getWorldPosition(eyes); camera.getWorldQuaternion(look); mouth.current.position.copy(eyes); mouth.current.quaternion.copy(look) })
  return <group ref={mouth}><group position={[0, -0.17, -0.16]} rotation={[0.12, Math.PI, 0]}><DragonBreath loud={() => says.current} /></group></group>
}
