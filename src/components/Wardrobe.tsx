import { Suspense, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Text } from './GameText'
import { BufferGeometry, ConeGeometry, DoubleSide, LatheGeometry, Vector2, Vector3 } from 'three'
import type { Group, Mesh } from 'three'
import type { ClothesId, HatId, WonClothes } from '@/lib/cosmetics'
import { bodyReach, cloth, FULL, shape } from '@/lib/cloth'
import { createHornGeometry } from './DemonHorns'
import { GalaxySample, HawaiianShirt, SpaceSuit, Sunglasses, VintageCap } from './Outfits'
import { BoneTrunk, TornHead } from './Bones'
import { Beanie, TrafficCone } from './StreetWear'
import { BoxArmor } from './ToyBoxWear'
import { WaiterSuit } from './WaitersSuit'
import { AngelWings, DriverCap, GuardCape } from './BusWear'
import { CloudHat, DragonSuit, RainCoat, RotMarks } from './SkyWear'
import { CoilMask, PeanutHat, PeanutPlush } from './PeanutWear'

const lathe = (points: Array<[number, number]>, segments = 36) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments)
function bend(geometry: BufferGeometry, move: (v: Vector3) => void) {
  const positions = geometry.attributes.position, v = new Vector3()
  for (let i = 0; i < positions.count; i++) { move(v.fromBufferAttribute(positions, i)); positions.setXYZ(i, v.x, v.y, v.z) }
  geometry.computeVertexNormals()
  return geometry
}

// ---- Hats. The origin is the top of the head, a ball 0.48 in radius, and the face looks along +Z ----

const PROPELLER_CAP = '/models/propeller-cap.glb'
/** The uploaded cap: "propeller cap" by noitamina_, CC BY 4.0. Its peak points along +X in the file. */
function PropellerCap() {
  const { scene } = useGLTF(PROPELLER_CAP, false, false)
  const blades = useRef<Mesh>(null)
  useFrame((_, delta) => { if (blades.current) blades.current.rotation.z += Math.min(delta, 0.05) * 7 })
  const parts: Mesh[] = []
  scene.traverse(node => { if ((node as Mesh).isMesh) parts.push(node as Mesh) })
  return <group position={[0, -0.1, 0]} rotation={[0, -Math.PI / 2, 0]} scale={4.75}>
    <group rotation={[-Math.PI / 2, 0, 0]}>
      {parts.map(part => <mesh key={part.name} ref={'name' in part.material && part.material.name === 'propeller' ? blades : undefined} geometry={part.geometry} material={part.material} dispose={null} castShadow />)}
    </group>
  </group>
}
useGLTF.preload(PROPELLER_CAP, false, false)

function Halo() {
  const ring = useRef<Group>(null)
  useFrame(({ clock }) => { if (ring.current) { ring.current.position.y = 0.27 + Math.sin(clock.elapsedTime * 1.7) * 0.025; ring.current.rotation.y = clock.elapsedTime * 0.5 } })
  return <group ref={ring} position={[0, 0.27, 0]}><group rotation={[Math.PI / 2 - 0.16, 0, 0]}>
    <mesh><torusGeometry args={[0.36, 0.036, 14, 48]} /><meshStandardMaterial color="#ffe9a6" emissive="#ffc93d" emissiveIntensity={1.7} roughness={0.3} toneMapped={false} /></mesh>
    <mesh><torusGeometry args={[0.36, 0.075, 10, 40]} /><meshBasicMaterial color="#ffd45e" transparent opacity={0.16} depthWrite={false} /></mesh>
  </group></group>
}

export function NewHat({ item }: { item: HatId }) {
  switch (item) {
    case 'propeller': return <Suspense fallback={null}><PropellerCap /></Suspense>
    case 'halo': return <Halo />
    case 'peanuthat': return <PeanutHat />
    case 'peanutplush': return <PeanutPlush />
    case 'coilmask': return <CoilMask />
    case 'sunglasses': return <Sunglasses />
    case 'vintagecap': return <VintageCap />
    case 'trafficcone': return <TrafficCone />
    case 'beanie': return <Beanie />
    case 'buscap': return <DriverCap />
    case 'cloudhat': return <CloudHat />
    case 'headphones': return <group position={[0, -0.46, 0]}>
      <mesh castShadow><torusGeometry args={[0.535, 0.04, 12, 40, Math.PI]} /><meshStandardMaterial color="#23272e" roughness={0.45} metalness={0.3} /></mesh>
      <mesh><torusGeometry args={[0.578, 0.013, 8, 40, Math.PI]} /><meshBasicMaterial color="#ff3fa4" toneMapped={false} /></mesh>
      {[-1, 1].map(side => <group key={side} position={[side * 0.5, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
        <mesh castShadow><cylinderGeometry args={[0.18, 0.18, 0.13, 28]} /><meshStandardMaterial color="#23272e" roughness={0.5} metalness={0.3} /></mesh>
        <mesh position={[0, -side * 0.07, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.125, 0.02, 10, 32]} /><meshBasicMaterial color="#ff3fa4" toneMapped={false} /></mesh>
        <mesh position={[0, -side * 0.066, 0]}><cylinderGeometry args={[0.075, 0.075, 0.02, 20]} /><meshStandardMaterial color="#e9edf2" roughness={0.3} metalness={0.6} /></mesh>
      </group>)}
    </group>
    case 'cowboy': return <group position={[0, -0.04, 0]}>
      <mesh castShadow geometry={shape('cowboy-brim', () => bend(lathe([[0.26, 0], [0.45, -0.015], [0.64, 0], [0.645, 0.015], [0.62, 0.03], [0.45, 0.018], [0.26, 0.03]], 48), v => { v.y += v.x * v.x * 0.55 - v.z * v.z * 0.12; v.x *= 0.92 }))} dispose={null}><meshStandardMaterial color="#8a5a33" roughness={0.88} side={DoubleSide} /></mesh>
      <mesh castShadow geometry={shape('cowboy-crown', () => bend(lathe([[0.345, 0], [0.335, 0.12], [0.31, 0.26], [0.275, 0.36], [0.2, 0.41], [0.1, 0.415], [0, 0.415]], 40), v => { const up = Math.max(0, v.y - 0.15) / 0.26; v.y -= up * 0.13 * Math.exp(-((v.x / 0.1) ** 2)); v.x *= 1 - up * 0.2 * Math.max(0, v.z * 3) }))} dispose={null}><meshStandardMaterial color="#94623a" roughness={0.88} side={DoubleSide} /></mesh>
      <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.343, 0.352, 0.065, 40, 1, true]} /><meshStandardMaterial color="#3a2114" roughness={0.6} /></mesh>
      <mesh position={[0, 0.06, 0.352]}><boxGeometry args={[0.09, 0.075, 0.02]} /><meshStandardMaterial color="#e6c26a" roughness={0.28} metalness={0.85} /></mesh>
    </group>
    case 'tophat': return <group position={[0, -0.03, 0]} rotation={[-0.05, 0, -0.07]}>
      <mesh castShadow geometry={shape('tophat', () => bend(lathe([[0.29, 0], [0.5, 0.0], [0.53, 0.02], [0.5, 0.032], [0.325, 0.035], [0.31, 0.2], [0.315, 0.42], [0.35, 0.6], [0.345, 0.615], [0, 0.62]], 48), v => { if (v.y < 0.034) v.y += v.x * v.x * 0.22 }))} dispose={null}><meshStandardMaterial color="#1d1b26" roughness={0.5} side={DoubleSide} /></mesh>
      <mesh position={[0, 0.095, 0]}><cylinderGeometry args={[0.322, 0.33, 0.11, 48, 1, true]} /><meshStandardMaterial color="#c4243f" roughness={0.42} /></mesh>
    </group>
    case 'viking': return <group position={[0, -0.46, 0]}>
      <mesh castShadow><sphereGeometry args={[0.515, 36, 18, 0, Math.PI * 2, 0, 1.08]} /><meshStandardMaterial color="#9aa4ad" roughness={0.36} metalness={0.7} side={DoubleSide} /></mesh>
      <mesh position={[0, 0.245, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.462, 0.038, 12, 48]} /><meshStandardMaterial color="#b98a3d" roughness={0.35} metalness={0.75} /></mesh>
      <mesh rotation={[0, Math.PI / 2, 0.5, 'YXZ']}><torusGeometry args={[0.52, 0.022, 8, 40, Math.PI - 1]} /><meshStandardMaterial color="#b98a3d" roughness={0.35} metalness={0.75} /></mesh>
      {Array.from({ length: 12 }, (_, i) => <mesh key={i} position={[Math.sin(i * Math.PI / 6 + 0.26) * 0.496, 0.245, Math.cos(i * Math.PI / 6 + 0.26) * 0.496]}><sphereGeometry args={[0.02, 8, 6]} /><meshStandardMaterial color="#f0d493" metalness={0.8} roughness={0.25} /></mesh>)}
      {[1, -1].map(side => <mesh key={side} castShadow scale={[side, 1, 1]} geometry={shape('viking-horn', () => createHornGeometry([new Vector3(0.38, 0.33, 0), new Vector3(0.6, 0.38, 0), new Vector3(0.76, 0.55, 0.02), new Vector3(0.78, 0.82, 0.05)], 0.12, 0.025))} dispose={null}><meshStandardMaterial color="#efe3c6" roughness={0.55} side={DoubleSide} /></mesh>)}
    </group>
    case 'wizard': return <group position={[0, -0.05, 0]}>
      <mesh castShadow geometry={shape('wizard-brim', () => bend(lathe([[0.28, 0.01], [0.5, 0], [0.66, -0.01], [0.665, 0.005], [0.5, 0.022], [0.28, 0.03]], 48), v => { v.y += Math.sin(Math.atan2(v.z, v.x) * 3) * 0.035 * Math.hypot(v.x, v.z) }))} dispose={null}><meshStandardMaterial color="#2d3a9e" roughness={0.8} side={DoubleSide} /></mesh>
      <mesh castShadow geometry={shape('wizard-cone', () => bend(new ConeGeometry(0.36, 1.02, 32, 16, true).translate(0, 0.51, 0), v => { const t = v.y / 1.02; v.x += t ** 2.4 * 0.24; v.z -= t ** 2 * 0.1; const crease = 1 + Math.sin(t * 21) * 0.05 * (1 - t); v.x = v.x * crease; v.z *= crease }))} dispose={null}><meshStandardMaterial color="#3345b5" roughness={0.8} side={DoubleSide} /></mesh>
      <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.342, 0.366, 0.09, 36, 1, true]} /><meshStandardMaterial color="#e7b93f" roughness={0.38} metalness={0.55} /></mesh>
      {([[0.02, 0.27, 0.285, 0.055], [-0.17, 0.4, 0.16, 0.04], [0.2, 0.44, 0.12, 0.045], [0.04, 0.6, 0.12, 0.035]] as const).map(([x, y, z, size]) => <mesh key={y} position={[x, y, z]} rotation={[0, Math.atan2(x, z), 0.3]} scale={[1, 1, 0.35]}><octahedronGeometry args={[size]} /><meshStandardMaterial color="#ffe08a" emissive="#ffc93d" emissiveIntensity={0.9} /></mesh>)}
    </group>
    default: return null
  }
}

// ---- Clothes -----------------------------------------------------------------------------------

function Cape() {
  const cape = useRef<Group>(null)
  useFrame(({ clock }) => { if (cape.current) cape.current.rotation.x = 0.06 + Math.sin(clock.elapsedTime * 1.6) * 0.035 })
  return <group>
    <group ref={cape} position={[0, 1.24, 0]}>
      <mesh position={[0, -1.24, 0]} castShadow geometry={shape('cape', () => cloth(Math.PI - 1.45, Math.PI + 1.45, 0.06, 1.27, (angle, y) => { const drop = Math.max(0, 1.27 - y); return 0.06 + drop * 0.2 + Math.max(0, 0.41 - y) * 0.55 + Math.sin(angle * 11) * 0.035 * drop }, 72, 18))} dispose={null}><meshStandardMaterial color="#c81e36" roughness={0.62} side={DoubleSide} /></mesh>
    </group>
    <mesh position={[0, 1.3, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.29, 0.055, 10, 40]} /><meshStandardMaterial color="#a3142a" roughness={0.6} /></mesh>
    <mesh position={[0, 1.25, 0.32]} rotation={[Math.PI / 2 - 0.2, 0, 0]}><cylinderGeometry args={[0.065, 0.065, 0.035, 6]} /><meshStandardMaterial color="#f3c64f" roughness={0.25} metalness={0.8} /></mesh>
  </group>
}

function Wings() {
  const wings = useRef<Array<Group | null>>([])
  useFrame(({ clock }) => { const beat = Math.sin(clock.elapsedTime * 2.1); wings.current.forEach((wing, i) => { if (wing) wing.rotation.y = (i ? -1 : 1) * (0.42 + beat * 0.2) }) })
  return <group position={[0, 1.02, -0.33]}>
    <mesh castShadow><boxGeometry args={[0.3, 0.42, 0.12]} /><meshStandardMaterial color="#3a444d" roughness={0.4} metalness={0.6} /></mesh>
    <mesh position={[0, 0, -0.065]}><circleGeometry args={[0.075, 24]} /><meshBasicMaterial color="#7df3ff" toneMapped={false} side={DoubleSide} /></mesh>
    {[-1, 1].map((side, i) => <group key={side} ref={node => { wings.current[i] = node }} position={[side * 0.12, 0.08, -0.04]}>
      {Array.from({ length: 6 }, (_, feather) => {
        const length = 1.02 - feather * 0.12, angle = 0.75 - feather * 0.31
        return <group key={feather} position={[0, 0.06 - feather * 0.045, -feather * 0.012]} rotation={[0, 0, side * angle]}>
          <mesh position={[side * length / 2, 0, 0]} castShadow><boxGeometry args={[length, 0.095, 0.022]} /><meshStandardMaterial color={feather % 2 ? '#aab7c2' : '#d4dee6'} roughness={0.3} metalness={0.6} /></mesh>
          <mesh position={[side * length / 2, -0.05, 0]}><boxGeometry args={[length, 0.014, 0.028]} /><meshBasicMaterial color="#7df3ff" toneMapped={false} /></mesh>
        </group>
      })}
    </group>)}
  </group>
}

/** Clothes for the avatar's body. Stands in the avatar's own space, with its feet at the origin. */
export function BodyCosmetic({ item }: { item: ClothesId | WonClothes }) {
  switch (item) {
    // Neither goes on over anybody, so these are only ever a sample
    case 'skeleton': return <group position={[0, 0.42, 0]} scale={1.65}><BoneTrunk /></group>
    case 'galaxy': return <GalaxySample />
    case 'hawaiian': return <HawaiianShirt />
    case 'astronaut': return <SpaceSuit />
    case 'boxarmor': return <BoxArmor />
    case 'waitersuit': return <WaiterSuit />
    case 'fallenangel': return <AngelWings />
    case 'royalguard': return <GuardCape />
    case 'raincoat': return <RainCoat />
    case 'dragonoutfit': return <DragonSuit />
    case 'rot': return <RotMarks />
    case 'survivor': return <group position={[0, 0.72, 0]} scale={2}><TornHead color="#8fa39b" /></group>
    case 'scarf': return <group>
      {[[1.3, 0.315, 0.085], [1.4, 0.275, 0.07]].map(([y, radius, tube], i) => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2 + (i ? -0.1 : 0.06), 0, 0]} castShadow><torusGeometry args={[radius, tube, 12, 40]} /><meshStandardMaterial color={i ? '#f3ead8' : '#d7413a'} roughness={0.95} /></mesh>)}
      {/* The loose end hangs down over the chest */}
      {Array.from({ length: 6 }, (_, i) => { const y = 1.2 - i * 0.082; return <mesh key={i} position={[0.17 + i * 0.006, y, Math.cos(0.4) * bodyReach(0.4, y) + 0.05]} rotation={[y > 0.95 ? -0.45 : 0, 0.3, 0.06]} castShadow><boxGeometry args={[0.17, 0.095, 0.045]} /><meshStandardMaterial color={i % 2 ? '#f3ead8' : '#d7413a'} roughness={0.95} /></mesh> })}
    </group>
    case 'vest': return <group>
      <mesh castShadow geometry={shape('vest', () => cloth(0.1, FULL - 0.1, 0.34, 1.25, 0.025, 128, 36))} dispose={null}><meshStandardMaterial color="#ff7a1a" emissive="#ff5a00" emissiveIntensity={0.18} roughness={0.8} side={DoubleSide} /></mesh>
      {[0.46, 0.68].map(y => <mesh key={y} geometry={shape(`vest-${y}`, () => cloth(0.1, FULL - 0.1, y, y + 0.09, 0.042, 128, 4))} dispose={null}><meshStandardMaterial color="#f2f5d8" emissive="#dff0a0" emissiveIntensity={0.45} roughness={0.35} side={DoubleSide} /></mesh>)}
      {[0.55, -0.55, Math.PI - 0.5, Math.PI + 0.5].map(angle => <mesh key={angle} geometry={shape(`vest-strap${angle}`, () => cloth(angle - 0.11, angle + 0.11, 0.77, 1.25, 0.042, 8, 20))} dispose={null}><meshStandardMaterial color="#f2f5d8" emissive="#dff0a0" emissiveIntensity={0.45} roughness={0.35} side={DoubleSide} /></mesh>)}
    </group>
    case 'jacket': return <group>
      <mesh castShadow geometry={shape('jacket', () => cloth(0.14, FULL - 0.14, 0.2, 1.3, 0.035, 128, 36))} dispose={null}><meshStandardMaterial color="#55301f" roughness={0.38} metalness={0.12} side={DoubleSide} /></mesh>
      <mesh geometry={shape('jacket-belt', () => cloth(0.14, FULL - 0.14, 0.2, 0.29, 0.05, 128, 4))} dispose={null}><meshStandardMaterial color="#2b1710" roughness={0.45} side={DoubleSide} /></mesh>
      {[-1, 1].map(side => <group key={side}>
        <mesh geometry={shape(`jacket-zip${side}`, () => cloth(side * 0.14 - 0.02, side * 0.14 + 0.02, 0.22, 1.2, 0.05, 2, 36))} dispose={null}><meshStandardMaterial color="#cfd6dc" roughness={0.25} metalness={0.8} side={DoubleSide} /></mesh>
        <mesh geometry={shape(`jacket-lapel${side}`, () => cloth(side * 0.42 - 0.24, side * 0.42 + 0.24, 1.0, 1.27, (_, y) => 0.055 + (y - 1) * 0.12, 16, 12))} dispose={null}><meshStandardMaterial color="#6b402b" roughness={0.4} side={DoubleSide} /></mesh>
      </group>)}
      <mesh geometry={shape('jacket-collar', () => cloth(0.35, FULL - 0.35, 1.24, 1.43, (_, y) => 0.05 + (1.43 - y) * 0.05 + Math.max(0, y - 1.3) * 0.7, 48, 4))} dispose={null}><meshStandardMaterial color="#6b402b" roughness={0.4} side={DoubleSide} /></mesh>
      <Text raycast={() => {}} font="/fonts/tilt-neon.woff" position={[0, 0.86, -0.352]} rotation={[0, Math.PI, 0]} fontSize={0.17} color="#ff5fb8" anchorX="center" anchorY="middle">Jerry&apos;s</Text>
    </group>
    case 'cape': return <Cape />
    case 'wings': return <Wings />
  }
}

/** One arm of a jacket, hung on the avatar's own moving arm. `side` is -1 or 1. */
export function JacketSleeve({ side }: { side: number }) {
  return <group>
    <mesh><sphereGeometry args={[0.172, 18, 14]} /><meshStandardMaterial color="#55301f" roughness={0.38} metalness={0.12} /></mesh>
    <mesh position={[side * 0.035, -0.25, 0]} castShadow><capsuleGeometry args={[0.15, 0.34, 8, 18]} /><meshStandardMaterial color="#55301f" roughness={0.38} metalness={0.12} /></mesh>
    <mesh position={[side * 0.04, -0.65, 0]} castShadow><capsuleGeometry args={[0.13, 0.16, 6, 16]} /><meshStandardMaterial color="#55301f" roughness={0.38} metalness={0.12} /></mesh>
    <mesh position={[side * 0.04, -0.78, 0]}><cylinderGeometry args={[0.135, 0.135, 0.05, 18]} /><meshStandardMaterial color="#6b402b" roughness={0.4} /></mesh>
  </group>
}
