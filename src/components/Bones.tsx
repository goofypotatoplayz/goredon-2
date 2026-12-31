import { Suspense, useEffect, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Group, MeshStandardMaterial } from 'three'
import { boneStore, fetchBones, type BonePart } from '@/lib/bones'
import { picture } from '@/lib/mallLook'
import { Eyeball } from './Innards'
import { Stump } from './Gore'
import { BodyScratches } from './Scratches'
import { either, gore } from '@/lib/fleshTone'
import { fleshy } from '@/lib/fleshShader'

const nothing = () => {}
/** Whether they are here to be drawn. Sends for them if not. */
export function useBones() {
  const here = useSyncExternalStore(boneStore.subscribe, boneStore.get, boneStore.none)
  useEffect(() => { if (!here) fetchBones().catch(nothing) }, [here])
  return here
}
let dry: MeshStandardMaterial | null = null, wet: MeshStandardMaterial | null = null, raw: MeshStandardMaterial | null = null
const boneSkin = () => dry ??= new MeshStandardMaterial({ map: picture('bone'), color: new Color(1.18, 1.14, 1.06), vertexColors: true, roughness: 0.62, metalness: 0 })
/** Fresh out of somebody */
const wetSkin = () => wet ??= new MeshStandardMaterial({ map: picture('bone'), color: '#dcdcea', vertexColors: true, roughness: 0.3, metalness: 0 })
const meaty = (m: MeshStandardMaterial) => { m.onBeforeCompile = shader => fleshy(shader); m.customProgramCacheKey = () => 'raw'; return m }
export const fleshSkin = () => raw ??= meaty(new MeshStandardMaterial({ color: gore('#1c3690'), vertexColors: true, roughness: 0.22, metalness: 0, emissive: either('#1c0302', '#050d33'), emissiveIntensity: 0.4 }))

/** One bone, or as near as makes no difference */
export function Bone({ of, fresh }: { of: BonePart; /** Still wet */ fresh?: boolean }) {
  const shape = useBones()?.[of]
  return shape ? <mesh geometry={shape} material={of === 'flesh' ? fleshSkin() : fresh ? wetSkin() : boneSkin()} dispose={null} castShadow raycast={nothing} /> : null
}
/** Round the middle of a head, looking along +Z. Its jaw goes up and down with whatever is being said. */
export function Skull({ speaking, fresh, slack = 0, jawless }: { jawless?: boolean; speaking?: () => number; fresh?: boolean; /** How far the jaw hangs when nobody is saying anything */ slack?: number }) {
  const jaw = useRef<Group>(null), open = useRef(slack)
  useFrame((_, delta) => { if (!jaw.current) return; open.current += (slack + Math.min(1, speaking?.() ?? 0) * 0.34 - open.current) * (1 - Math.exp(-30 * delta)); jaw.current.rotation.x = open.current })
  return <group><Bone of="skull" fresh={fresh} />{!jawless && <group ref={jaw} position={[0, -0.036, -0.012]} rotation={[slack, 0, 0]}><group position={[0, 0.036, 0.012]}><Bone of="jaw" fresh={fresh} /></group></group>}</group>
}
/** Two small lights a long way back in it, which is more than most skeletons have */
export function SkullEyes({ colour = '#cfe0ff', missing }: { colour?: string; /** Their left one first */ missing?: readonly [boolean, boolean] }) {
  return <>{([1, -1] as const).filter((_, i) => !missing?.[i]).map(side => <mesh key={side} position={[side * 0.078, 0.008, 0.142]} raycast={nothing}><sphereGeometry args={[0.013, 12, 8]} /><meshBasicMaterial color={colour} toneMapped={false} /></mesh>)}</>
}
/** Fingers down -Z, the back of it up, thumb on the +X side. */
export function BoneHand({ fresh }: { fresh?: boolean }) {
  return <group><Bone of="palm" fresh={fresh} />{BONE_FINGERS.map(({ at, size }, i) => <group key={i} position={at} rotation={[-0.16, 0, 0]} scale={size}><Bone of="digit" fresh={fresh} /></group>)}<group position={BONE_THUMB} rotation={[0, -0.75, 0]} scale={0.86}><Bone of="digit" fresh={fresh} /></group></group>
}
export const BONE_FINGERS = ([[-0.051, 0.8], [-0.018, 1], [0.017, 1.04], [0.05, 0.94]] as const).map(([x, size], i) => ({ at: [x, 0.001, -0.064 - (i === 1 || i === 2 ? 0.005 : 0)] as [number, number, number], size }))
export const BONE_THUMB: [number, number, number] = [0.068, -0.008, -0.018]

/** Somebody who got out: half a face, one eye, and an expression they had no say in. The painted face goes on over the half that is left. */
export function TornHead({ color, glow = 0, speaking, blind, jawless }: { /** That eye has gone as well */ blind?: boolean; jawless?: boolean; color: string; glow?: number; speaking?: () => number }) {
  const skin = useBones()?.skin
  return <group>
    {skin ? <mesh geometry={skin} dispose={null} castShadow raycast={nothing}><meshStandardMaterial color={color} vertexColors metalness={0.18} roughness={0.5} emissive={color} emissiveIntensity={glow} /></mesh> : <mesh><sphereGeometry args={[0.26, 24, 20]} /><meshStandardMaterial color={color} roughness={0.5} /></mesh>}
    <Bone of="flesh" /><Skull fresh speaking={speaking} slack={0.05} jawless={jawless} />
    {!blind && <Suspense fallback={null}><group position={[0.078, 0.008, 0.168]} rotation={[0, 0.12, 0]}><Eyeball radius={0.043} nerve={false} /></group></Suspense>}
  </group>
}
/** The middle of somebody with nothing on it, or with a costume's worth of claw marks. Round the middle of a body, looking along +Z, and as big as a remote player's. */
export const BoneTrunk = ({ fresh }: { fresh?: boolean }) => <Bone of="trunk" fresh={fresh} />
/** One hand the way it hangs at the end of an arm: fingers down, palm in, thumb to the front. `side` is -1 for a left one. */
export const HangingHand = ({ side, fresh }: { side: -1 | 1; fresh?: boolean }) => <group rotation={[0, side * -Math.PI / 2, 0]}><group rotation={[-Math.PI / 2, 0, 0]} scale={[-side, 1, 1]}><BoneHand fresh={fresh} /></group></group>
export const SurvivorMarks = ({ children }: { children?: ReactNode }) => <><BodyScratches radius={0.25} wide={1.5} tall={1.6} turn={[0, 0.35, 0.3]} place={[0, 0.22, 0.012]} /><BodyScratches radius={0.25} wide={1.2} tall={1.4} turn={[0, Math.PI - 0.4, -0.5]} place={[0, 0.18, 0]} />{children}</>
