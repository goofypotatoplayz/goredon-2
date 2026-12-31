import { useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, Quaternion, SphereGeometry, Vector3 } from 'three'
import type { Group } from 'three'
import { blood } from '@/lib/blood'
import { dice } from '@/lib/cargoTextures'
import { mallContact, mallFloor } from '@/lib/mall'
import { Tumble } from '@/lib/tumble'
import { Bone, BoneTrunk, fleshSkin, TornHead } from './Bones'
import { Stump } from './Gore'
import { Eyeball } from './Innards'
import { useFaceOf } from './PaintedFace'
import { FaceDrawing } from './RobotAvatar'
import { Rope } from './Rope'

const nothing = () => {}
const HALF_BLIND: [boolean, boolean] = [true, false]
/** What a wall is to something the size of an arm */
const wall = (at: Vector3) => !!mallContact(at)
type Which = 'head' | 'chest' | 'hips' | 'back' | 'side' | 'upper' | 'fore' | 'jaw' | 'bone' | 'eye'
interface Bit { which: Which; /** Where on them it was */ at: [number, number, number]; rest: number; long?: [number, number, number]; hard: number; up: number; side?: -1 | 1; /** Still running when it lands */ wet: number }
/** Everything there was of them, and how far it is going */
const BITS: readonly Bit[] = [
  { which: 'head', at: [0, 1.5, 0], rest: 0.23, hard: 2.6, up: 5.2, wet: 0.45 },
  { which: 'chest', at: [0, 1.02, 0], rest: 0.16, long: [0, 1, 0], hard: 1.7, up: 2.9, wet: 0.6 },
  { which: 'hips', at: [0, 0.7, 0], rest: 0.13, hard: 1.1, up: 1.5, wet: 0.6 },
  { which: 'back', at: [0.06, 1.05, -0.2], rest: 0.05, long: [0, 1, 0], hard: 4.2, up: 3.2, wet: 0.35 },
  { which: 'side', at: [-0.2, 0.95, 0.1], rest: 0.05, long: [0, 1, 0], hard: 4.6, up: 3.8, wet: 0.3 },
  { which: 'upper', side: -1, at: [-0.33, 1.1, 0], rest: 0.09, long: [0, 1, 0], hard: 4.2, up: 3.4, wet: 0.3 }, { which: 'upper', side: 1, at: [0.33, 1.1, 0], rest: 0.09, long: [0, 1, 0], hard: 3.4, up: 4.1, wet: 0.3 },
  { which: 'fore', side: -1, at: [-0.42, 0.85, 0.1], rest: 0.08, long: [0, 1, 0], hard: 5.4, up: 2.8, wet: 0.3 }, { which: 'fore', side: 1, at: [0.42, 0.85, 0.1], rest: 0.08, long: [0, 1, 0], hard: 4.8, up: 4.6, wet: 0.3 },
  { which: 'jaw', at: [0, 1.4, 0.1], rest: 0.06, hard: 3.6, up: 4.4, wet: 0.14 }, { which: 'bone', at: [0.1, 1, 0.1], rest: 0.035, long: [0, 1, 0], hard: 5.6, up: 3.6, wet: 0.14 }, { which: 'bone', at: [-0.1, 1.1, -0.1], rest: 0.035, long: [0, 1, 0], hard: 4.9, up: 5, wet: 0.14 },
  { which: 'eye', at: [0.08, 1.5, 0.2], rest: 0.045, hard: 3.1, up: 3.4, wet: 0.1 },
]
/** A piece of the outside of somebody, and the inside of it */
function Rind({ colour, wide, from }: { colour: string; wide: number; from: number }) {
  const { out, meat } = useMemo(() => {
    const cut = (r: number) => { const s = new SphereGeometry(r, 16, 14, from, wide, 0.72, 1.6), at = s.getAttribute('position'); for (let i = 0; i < at.count; i++) { const u = i % 17 / 16, v = Math.floor(i / 17) / 14, edge = Math.max(0, 1 - Math.min(u, 1 - u, v, 1 - v) * 5), k = 1 + edge * (0.13 * Math.sin(i * 2.7) + 0.1 * Math.sin(i * 7.1)); at.setXYZ(i, at.getX(i) * k, at.getY(i) * 1.25 + edge * 0.03 * Math.sin(i * 4.3), at.getZ(i) * k) } s.translate(-Math.cos(from + wide / 2) * -r * 0.8, 0, -Math.sin(from + wide / 2) * r * 0.8); s.computeVertexNormals(); return s }
    const out = cut(0.245), meat = cut(0.222), n = meat.getAttribute('position').count, paint = new Float32Array(n * 3).map((_, i) => 0.55 + 0.6 * Math.abs(Math.sin(Math.floor(i / 3) * 1.9))); meat.setAttribute('color', out.getAttribute('position').clone()); (meat.getAttribute('color').array as Float32Array).set(paint); return { out, meat }
  }, [wide, from])
  return <><mesh geometry={out} castShadow raycast={nothing}><meshStandardMaterial color={colour} roughness={0.45} side={DoubleSide} /></mesh><mesh geometry={meat} raycast={nothing}><meshStandardMaterial {...{ color: fleshSkin().color, emissive: fleshSkin().emissive }} emissiveIntensity={0.4} roughness={0.2} vertexColors side={DoubleSide} /></mesh></>
}
function Looks({ which, colour, paint, side = 1 }: { which: Which; colour: string; paint: ReturnType<typeof useFaceOf>; side?: -1 | 1 }): ReactNode {
  const skin = <meshStandardMaterial color={colour} roughness={0.45} />
  switch (which) {
    case 'head': return <><TornHead color={colour} jawless /><FaceDrawing speaking={0} radius={0.264} paint={paint} half missing={HALF_BLIND} surprised /><group position={[0, -0.19, -0.02]} rotation={[Math.PI, 0, 0]}><Stump radius={0.13} skinColor={colour} bone={1.2} /></group></>
    // Ribs, with a shoulder's worth of skin still on them
    case 'chest': return <><group position={[0, -0.2, 0]}><BoneTrunk fresh /></group><group position={[-0.05, 0.12, -0.02]}><Rind colour={colour} from={2.3} wide={1.5} /></group><group position={[0, -0.24, 0]} rotation={[Math.PI, 0, 0]}><Stump radius={0.13} skinColor={colour} bone={0} /></group><group position={[0.24, 0.16, 0]} rotation={[0, 0, -1.3]}><Stump radius={0.09} skinColor={colour} bone={0.8} /></group><group position={[0, 0.27, 0]}><Stump radius={0.1} skinColor={colour} bone={0} /></group></>
    case 'hips': return <><mesh castShadow raycast={nothing} scale={[1, 0.8, 0.95]}><sphereGeometry args={[0.24, 24, 12, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54]} />{skin}</mesh><group position={[0, -0.01, 0]}><Stump radius={0.23} skinColor={colour} bone={0.5} /></group></>
    case 'back': return <Rind colour={colour} from={0.7} wide={1.9} />
    case 'side': return <Rind colour={colour} from={3.6} wide={1.4} />
    case 'upper': return <><mesh castShadow raycast={nothing}><capsuleGeometry args={[0.078, 0.2, 6, 14]} />{skin}</mesh><group position={[0, 0.13, 0]}><Stump radius={0.092} skinColor={colour} /></group><group position={[0, -0.13, 0]} rotation={[Math.PI, 0, 0.2]}><Stump radius={0.084} skinColor={colour} bone={1.1} /></group></>
    case 'fore': return <><mesh castShadow raycast={nothing}><capsuleGeometry args={[0.066, 0.24, 6, 14]} />{skin}</mesh><group position={[0, 0.15, 0]}><Stump radius={0.078} skinColor={colour} bone={2.2} /></group><mesh position={[0, -0.21, 0]} scale={[1, 1.1, 0.6]} castShadow raycast={nothing}><sphereGeometry args={[0.085, 14, 10]} />{skin}</mesh>{[-0.045, 0, 0.045].map((x, i) => <mesh key={x} position={[x, -0.3, i === 1 ? 0.012 : 0]} rotation={[i * 0.3, 0, 0]} raycast={nothing}><capsuleGeometry args={[0.022, 0.07, 4, 8]} />{skin}</mesh>)}<mesh position={[side * -0.085, -0.22, 0.02]} rotation={[0, 0, side * -0.8]} raycast={nothing}><capsuleGeometry args={[0.022, 0.05, 4, 8]} />{skin}</mesh></>
    case 'jaw': return <group position={[0, 0.13, -0.1]}><Bone of="jaw" fresh /></group>
    case 'bone': return <Bone of={side > 0 ? 'fore' : 'upper'} fresh />
    case 'eye': return <Eyeball radius={0.045} />
  }
}
/** Whoever was in front of the anchor. All of them is still here. It is only a matter of where. */
export function Exploded({ owner, colour, at, aim, yaw }: { owner: string; colour: string; at: Vector3; aim: Vector3; yaw: number }) {
  const nodes = useRef<(Group | null)[]>([]), paint = useFaceOf(owner), age = useRef(0)
  const { bits, guts } = useMemo(() => {
    const r = dice(Math.abs(Math.round(at.x * 97 + at.z * 31)) + 5), facing = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw + Math.PI), middle = new Vector3(0, 1.05, 0).add(at), on = new Vector3(aim.x, 0, aim.z).normalize()
    return {
      guts: [0, 1].map(() => ({ speed: new Vector3((r() - 0.5) * 5, 2 + r() * 2.5, (r() - 0.5) * 5).addScaledVector(on, 2.4), from: middle.clone() })),
      bits: BITS.map(bit => { const place = new Vector3(...bit.at).applyQuaternion(facing).add(at), from = middle.clone().add(new Vector3((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3)); return new Tumble({ at: place, turn: facing, speed: Tumble.away(place, from, bit.hard, bit.up, on, r), spin: new Vector3(r() - 0.5, (r() - 0.5) * 0.6, r() - 0.5).multiplyScalar(9 + bit.hard * 4), rest: bit.rest, long: bit.long && new Vector3(...bit.long), bounce: bit.which === 'head' || bit.which === 'eye' ? 0.42 : 0.26 }) }),
    }
  }, [at, aim, yaw])
  const marks = useRef(BITS.map(() => new Vector3(0, -1e4, 0)))
  useFrame(({ camera }, delta) => {
    age.current += delta
    camera.getWorldPosition(eye)
    bits.forEach((bit, i) => {
      const node = nodes.current[i]; if (!node) return
      // The small ones are not worth drawing from the far end of a mall
      node.visible = eye.distanceToSquared(bit.at) < (BITS[i].wet > 0.4 ? 1600 : 484)
      if (bit.still && node.userData.lies) return
      const hit = bit.step(delta, mallFloor, wall); node.position.copy(bit.at); node.quaternion.copy(bit.turn); node.userData.lies = bit.still
      // It does not stop bleeding on the way
      if (!bit.down && age.current < 2.5 && Math.random() < delta * (BITS[i].wet > 0.2 ? 34 : 9)) blood.spray(bit.at, drip.copy(bit.speed).multiplyScalar(-0.2).setY(-0.4), { count: 2, speed: 1.1, spread: 0.7, size: 0.018 })
      // It gets to where it is going on its own blood
      if (bit.down && !bit.still && BITS[i].wet > 0.2) { const last = marks.current[i]; if (last.y < -1e3) last.copy(bit.at); else if (last.distanceTo(bit.at) > 0.12) { drip.copy(bit.at).setY(bit.at.y - bit.rest + 0.031); last.setY(drip.y); blood.smear(last, drip, FLAT, 0.07 + BITS[i].wet * 0.16, 0.9); last.copy(bit.at) } }
      if (hit > 1.2 && !bit.down) blood.slap(bit.at, bit.speed, 0.012 + BITS[i].wet * 0.026)
      if (hit > 1.2) { blood.spray(bit.at, drip.set(0, 1, 0), { count: Math.round(5 + BITS[i].wet * 26), speed: 1.8, spread: 1, size: 0.016 }); blood.pool(drip.copy(bit.at).setY(bit.at.y - bit.rest + 0.04), BITS[i].wet * (bit.down ? 1 : 0.55)) }
    })
  })
  return <group name="exploded">
    {BITS.map(({ which, side }, i) => <group key={i} ref={g => { nodes.current[i] = g }} position={bits[i].at} quaternion={bits[i].turn} name={`bit-${which}`}><Looks which={which} colour={colour} paint={paint} side={side ?? (i % 2 ? 1 : -1)} /></group>)}
    {guts.map((g, i) => <Rope key={i} kind="gut" links={20 + i * 6} link={0.055} r={0.042 - i * 0.012} floor={mallFloor} fling={(out, n) => out.copy(g.speed).multiplyScalar(0.55 + 0.5 * Math.sin(n * 0.7 + i))} tie={from => { from.copy(g.from); return 'loose' }} />)}
  </group>
}
const drip = new Vector3(), eye = new Vector3(), FLAT = new Vector3(0, 1, 0)
