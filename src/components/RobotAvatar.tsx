import { Suspense, useEffect, useMemo, useRef } from 'react'
import { GLOW_STRENGTH } from '@/lib/dailyReset'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Float, useTexture } from '@react-three/drei'
import { Text } from './GameText'
import { Group, MathUtils, MultiplyBlending, SphereGeometry, Vector3 } from 'three'
import { withoutPatch } from '@/lib/bones'
import { ELBOW_PIVOT, NECK_PIVOT, type Ragdoll } from '@/lib/ragdoll'
import { TrickBelt } from './BusToys'
import { CrackedHalo, GuardHelm, ShadowDemon } from './BusWear'
import { beachShades, cracked, hooded, isBody, underGlass, visored, type Cosmetic, type GearId, type Outfit, type ShopAction } from '@/lib/cosmetics'
import { BodyCosmetic, JacketSleeve, NewHat } from './Wardrobe'
import { CardboardSign } from './StreetWear'
import { Glove, Helmet, isSleeved, Skin, Sleeve, Sunglasses } from './Outfits'
import { DragonBreath, DragonHood, RainHood } from './SkyWear'
import { SleeveNapkin, WaiterSleeve } from './WaitersSuit'
import { TippleBelt } from './PoisonBottle'
import { BuddyShow } from './Buddy'
import { ToyHolster, ToyJackpot } from './PocketJackpot'
import { DemonHorns } from './DemonHorns'
import { ModHat } from './ModHat'
import { OwnerCrown } from './OwnerCrown'
import { BubbleGun, OnBack } from './Gear'
import { TheirShrinkWatch } from './ShrinkWatch'
import { Bone, BoneTrunk, HangingHand, Skull, SkullEyes, SurvivorMarks, TornHead } from './Bones'
import { StrappedAnchor } from './Fidgets'
import { LimbScratches } from './Scratches'
import { IronGlove } from './TheMonster'
import { PaintedFace } from './PaintedFace'
import { Stump } from './Gore'
import { BrickHead, ToyCrown } from './ToyBoxWear'
import { LiveEyes, type Bulge, type Missing } from './LiveEyes'
import { isBlinking, type FaceLook } from '@/lib/facePaint'
import type { Mesh } from 'three'
import faceQuiet from '../assets/face-quiet.png'
import faceSpeaking from '../assets/face-original-talking.png'
import faceLoud from '../assets/face-loud.png'
import faceBlink from '../assets/face-blink.png'
import faceShocked from '../assets/face-shocked.png'

export type { Cosmetic, Outfit, ShopAction }

/** Whatever face they have, or the plain one, for anybody who was never given any other */
export function FaceDrawing({ paint, ...face }: { speaking: number; radius: number; surprised?: boolean; paint?: FaceLook | null; bulge?: Bulge; /** Eyes that have been pulled out, their left one first */ missing?: Missing; /** Only the side of it that was not ripped off */ half?: boolean; /** Gone off to paint their face, and left this behind */ blacked?: boolean }) {
  return paint ? <PaintedFace look={paint} speaking={face.speaking} radius={face.radius} missing={face.missing} bulge={face.bulge} half={face.half} blacked={face.blacked} /> : <PlainFace {...face} />
}
function PlainFace({ speaking, radius, surprised = false, missing, bulge, half = false, blacked }: { blacked?: boolean; bulge?: Bulge; speaking: number; radius: number; surprised?: boolean; missing?: Missing; half?: boolean }) {
  const source = useTexture([faceQuiet, faceSpeaking, faceLoud, faceBlink, faceShocked])
  const face = useRef<Mesh>(null)
  const blinkFace = useRef<Mesh>(null)
  const mouth = useRef<Mesh>(null)
  const textures = useMemo(() => source.map((image, index) => {
    const texture = image.clone()
    texture.repeat.set((index === 4 ? 230 : 258) / 1649, (index === 4 ? 230 : 243) / 902)
    texture.offset.set((index === 4 ? 613 : 600) / 1649, 1 - (index === 4 ? 525 : 533) / 902)
    texture.needsUpdate = true
    return texture
  }), [source])
  useEffect(() => () => textures.forEach(texture => texture.dispose()), [textures])
  useFrame(({ clock }, delta) => {
    const blinking = !surprised && isBlinking(clock.elapsedTime)
    if (face.current) face.current.visible = !blinking
    if (blinkFace.current) blinkFace.current.visible = blinking
    if (mouth.current) {
      // Quick to follow the voice, but even a shout stays a mouth-sized mouth
      const level = surprised ? 0.85 : MathUtils.clamp(speaking, 0, 1)
      mouth.current.visible = !surprised && !half && (level > 0.015 || mouth.current.scale.y > 0.12)
      const targetY = level > 0.015 ? 0.3 + level * 0.75 : 0.08
      mouth.current.scale.y = MathUtils.damp(mouth.current.scale.y, targetY, 52, Math.min(delta, 0.05))
      const targetX = 0.8 + level * 0.2
      mouth.current.scale.x = MathUtils.damp(mouth.current.scale.x, targetX, 52, Math.min(delta, 0.05))
    }
  })
  const patch = useMemo(() => { const whole = new SphereGeometry(radius, half ? 88 : 40, half ? 80 : 32, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.89, 1.78); return half ? withoutPatch(whole, radius) : whole }, [radius, half])
  return <group>
    <mesh ref={face} geometry={patch}><meshBasicMaterial map={surprised ? textures[4] : speaking > 0.45 ? textures[2] : speaking > 0.015 ? textures[1] : textures[0]} transparent premultipliedAlpha blending={MultiplyBlending} depthWrite={false} /></mesh>
    <mesh ref={blinkFace} geometry={patch} visible={false}><meshBasicMaterial map={textures[3]} transparent premultipliedAlpha blending={MultiplyBlending} depthWrite={false} /></mesh>
    <mesh ref={mouth} visible={false} position={[0, -radius * 0.35, radius * 1.015]} scale={[1, 0.08, 1]} renderOrder={2}>
      <circleGeometry args={[radius * 0.19, 32]} /><meshBasicMaterial color="#090909" />
      <mesh position={[0, -radius * 0.075, 0.002]} scale={[1, 0.45, 1]}><circleGeometry args={[radius * 0.09, 24]} /><meshBasicMaterial color="#cc6876" /></mesh>
    </mesh>
    <LiveEyes radius={radius} blacked={blacked} hidden={surprised} missing={missing} bulge={bulge} />
  </group>
}

export function HeadCosmetic({ item, paint, speaking }: { item: Cosmetic; /** For the one hat that has a face on it: whichever theirs is, and how loud they are being */ paint?: FaceLook | null; speaking?: number }) {
  if (item === 'none' || item === 'plushie') return null
  if (item === 'brickhead') return <Suspense fallback={null}><BrickHead paint={paint} speaking={speaking} /></Suspense>
  if (item === 'toycrown') return <ToyCrown />
  if (item === 'horns') return <DemonHorns />
  if (item === 'modhat') return <ModHat />
  if (item === 'ownercrown') return <OwnerCrown />
  if (item === 'cap') return <group>
    <mesh position={[0, 0.065, 0]} scale={[1, 0.6, 1]}><sphereGeometry args={[0.325, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#376c83" roughness={0.74} /></mesh>
    <mesh position={[0, 0.035, 0]}><cylinderGeometry args={[0.325, 0.325, 0.055, 32]} /><meshStandardMaterial color="#263d50" roughness={0.8} /></mesh>
    <mesh position={[0, 0.02, 0.29]} scale={[1, 0.085, 0.8]}><sphereGeometry args={[0.29, 32, 16]} /><meshStandardMaterial color="#263d50" roughness={0.65} /></mesh>
    <mesh position={[0, 0.27, 0]}><sphereGeometry args={[0.035, 12, 8]} /><meshStandardMaterial color="#d7e8dc" metalness={0.4} /></mesh>
    <Text position={[0, 0.12, 0.315]} fontSize={0.05} color="#e1e9dc" anchorX="center">GORE-DON</Text>
  </group>
  if (item === 'crown') return <group>
    <mesh position={[0, 0.075, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.285, 0.05, 12, 48]} /><meshStandardMaterial color="#d6aa55" metalness={0.85} roughness={0.25} /></mesh>
    {Array.from({ length: 6 }, (_, i) => <group key={i} position={[Math.sin(i * Math.PI / 3) * 0.27, 0.19, Math.cos(i * Math.PI / 3) * 0.27]}>
      <mesh><coneGeometry args={[0.075, 0.26, 4]} /><meshStandardMaterial color="#f1d08b" metalness={0.78} roughness={0.22} /></mesh>
      <mesh position={[0, 0.15, 0]}><sphereGeometry args={[0.027, 12, 8]} /><meshStandardMaterial color="#f6e2aa" metalness={0.75} roughness={0.2} /></mesh>
      <mesh position={[0, -0.065, 0]}><octahedronGeometry args={[0.047]} /><meshStandardMaterial color={i % 2 ? '#61d5cc' : '#d55c74'} metalness={0.35} roughness={0.18} /></mesh>
    </group>)}
  </group>
  if (item === 'antenna') return <group>
    <mesh position={[0, 0.045, 0]}><cylinderGeometry args={[0.13, 0.16, 0.09, 20]} /><meshStandardMaterial color="#687a78" metalness={0.8} roughness={0.35} /></mesh>
    <mesh position={[0, 0.26, 0]}><cylinderGeometry args={[0.018, 0.028, 0.38, 12]} /><meshStandardMaterial color="#9eaaa5" metalness={0.9} roughness={0.28} /></mesh>
    <mesh position={[0, 0.47, 0]}><sphereGeometry args={[0.075, 16, 12]} /><meshStandardMaterial color="#a8efe2" emissive="#2b726c" emissiveIntensity={1.4} /></mesh>
  </group>
  if (item !== 'party') return <NewHat item={item} />
  return <group>
    <mesh position={[0, 0.055, 0]}><cylinderGeometry args={[0.29, 0.31, 0.07, 32]} /><meshStandardMaterial color="#f2d58d" roughness={0.65} /></mesh>
    <mesh position={[0, 0.31, 0]}><coneGeometry args={[0.28, 0.52, 32]} /><meshStandardMaterial color="#e77e75" roughness={0.72} /></mesh>
    <mesh position={[0, 0.18, 0]}><cylinderGeometry args={[0.20, 0.24, 0.07, 32]} /><meshStandardMaterial color="#f2d58d" roughness={0.7} /></mesh>
    <mesh position={[0, 0.34, 0]}><cylinderGeometry args={[0.11, 0.15, 0.065, 32]} /><meshStandardMaterial color="#a9dfd4" roughness={0.7} /></mesh>
    <mesh position={[0, 0.6, 0]}><sphereGeometry args={[0.085, 16, 12]} /><meshStandardMaterial color="#f4dfae" roughness={0.8} /></mesh>
  </group>
}

const FORWARD = new Vector3(0, 0, 1), HALF_BLIND = [true, false] as const, never = () => false, always = () => true
const HEAD_SCALE = 0.78
/** One arm up and across, for whoever has a cloth to carry on it */
const SERVING = [-1.42, 0, -0.75] as const, HANGING = [0, 0, 0] as const
/** From the size of a player to the size of this one, which is stockier the further down it goes */
const BONES = { head: 0.48 / 0.26, trunk: [1.5, 2.2, 1.4], arm: [1.85, 1.75, 1.85], fore: [1.8, 1.32, 1.8] } as const

export function MiniAvatar({ color, speaking, equipped = 'none', outfit = 'none', plushie = false, damage = 0, ragdoll = false, limp, seated = false, waving, neonGlow = 0, gear, paint }: { gear?: readonly GearId[]; paint?: FaceLook | null; color: string; speaking: number; equipped?: Cosmetic; outfit?: Outfit; plushie?: boolean; damage?: number; ragdoll?: boolean; /** Takes over the head and arms while it hangs from a hand */ limp?: Ragdoll; /** Leans back with hands resting forward, looking around */ seated?: boolean; /** Raises the right arm to wave while true */ waving?: RefObject<boolean>; neonGlow?: number }) {
  const arms = useRef<Array<Group | null>>([null, null])
  const forearms = useRef<Array<Group | null>>([null, null])
  const head = useRef<Group>(null)
  const drooping = useRef(false)
  const body = useRef<Group>(null)
  const lastPosition = useRef(new Vector3())
  const armSpeed = useRef([0, 0])
  const glow = (neonGlow ?? 0) * GLOW_STRENGTH, bare = outfit === 'skeleton', survivor = outfit === 'survivor', says = useRef(speaking)
  useEffect(() => { says.current = speaking }, [speaking])
  useFrame((_, delta) => {
    if (seated && body.current) {
      body.current.rotation.x = -0.05 + Math.sin(performance.now() / 1400) * 0.015
      body.current.scale.y = 1 + Math.sin(performance.now() / 1100) * 0.009
      body.current.rotation.y = Math.sin(performance.now() / 5500) ** 9 * 0.32
      arms.current.forEach((arm, index) => {
        if (!arm) return
        const wave = !!index && !!waving?.current, ease = Math.min(delta, 0.05)
        arm.rotation.x = MathUtils.damp(arm.rotation.x, wave ? -0.25 : -0.85 + Math.sin(performance.now() / 1200 + index) * 0.04, 6, ease)
        arm.rotation.z = MathUtils.damp(arm.rotation.z, wave ? 2.55 + Math.sin(performance.now() / 110) * 0.32 : index ? 0.16 : -0.16, 9, ease)
      })
    }
    if (!ragdoll || !body.current) return
    if (limp && (limp.limpness > 0 || drooping.current)) {
      const soft = limp.limpness
      drooping.current = soft > 0
      head.current?.quaternion.identity().slerp(limp.head, soft)
      for (const i of [0, 1]) {
        arms.current[i]?.quaternion.setFromAxisAngle(FORWARD, (i ? 1 : -1) * 0.06).slerp(limp.arms[i], soft)
        forearms.current[i]?.quaternion.identity().slerp(limp.forearms[i], soft)
        armSpeed.current[i] = 0
      }
      body.current.getWorldPosition(lastPosition.current)
      return
    }
    const dt = Math.min(delta, 0.05)
    const position = body.current.getWorldPosition(new Vector3())
    const movement = position.clone().sub(lastPosition.current)
    lastPosition.current.copy(position)
    arms.current.forEach((arm, index) => {
      if (!arm) return
      armSpeed.current[index] += (movement.z * 18 + movement.y * (index ? 10 : -10) - arm.rotation.x * 5) * dt * 8
      armSpeed.current[index] *= Math.pow(0.12, dt)
      arm.rotation.x = MathUtils.clamp(arm.rotation.x + armSpeed.current[index] * dt, -1.4, 1.4)
    })
  })
  return <group ref={body}>
    {bare ? <group position={[0, 0.28, 0]} scale={BONES.trunk}><BoneTrunk /></group> : <><mesh position={[0, 0.72, 0]} scale={[1, 1, 0.78]} castShadow><capsuleGeometry args={[0.39, 0.62, 10, 24]} /><Skin outfit={outfit} color={color} glow={glow} metalness={0.38} roughness={0.48} /></mesh>
    <mesh position={[0, 0.79, 0.302]} scale={[1, 1, 0.35]}><sphereGeometry args={[0.32, 24, 16]} /><Skin outfit={outfit} color={color} glow={glow} metalness={0.45} roughness={0.46} /></mesh>
    <mesh position={[0, 1.35, 0]}><cylinderGeometry args={[0.22, 0.27, 0.14, 24]} /><meshStandardMaterial color="#485351" metalness={0.75} roughness={0.4} /></mesh></>}
    {survivor && <group position={[0, 0.27, 0]} scale={[1.66, 2.2, 1.42]}><SurvivorMarks /></group>}
    {/* Small on their shoulders */}
    <group ref={head} position={[0, NECK_PIVOT, 0]} scale={HEAD_SCALE}><group position={[0, -NECK_PIVOT, 0]}>
    {bare || survivor ? <group position={[0, 1.95, 0]} scale={BONES.head}>{bare ? <><Skull speaking={() => says.current} /><SkullEyes /></> : <TornHead color={color} glow={glow} speaking={() => says.current} />}</group> : <mesh position={[0, 1.95, 0]} castShadow><sphereGeometry args={[0.48, 32, 24]} /><Skin outfit={outfit} color={color} glow={glow} metalness={0.18} roughness={0.5} /></mesh>}
    {!bare && equipped !== 'coilmask' && !visored(outfit, equipped) && <group position={[0, 1.95, 0]}><FaceDrawing speaking={speaking} radius={0.484} paint={paint} half={survivor} missing={survivor ? HALF_BLIND : undefined} /></group>}
    <group position={[0, 2.41, 0]}><HeadCosmetic item={equipped} paint={paint} speaking={speaking} />{outfit === 'astronaut' && underGlass(equipped) && <Helmet />}{visored(outfit, equipped) && <GuardHelm />}{hooded(outfit, equipped) === 'raincoat' && <RainHood />}{hooded(outfit, equipped) === 'dragonoutfit' && <DragonHood />}{cracked(outfit, equipped) && <CrackedHalo />}{beachShades(outfit, equipped) && <Sunglasses />}</group>
    {outfit === 'dragonoutfit' && <group position={[0, 1.79, 0.47]}><DragonBreath loud={() => says.current} size={1.7} /></group>}
    {damage > 2 && <mesh position={[0.24, 1.94, 0.41]} rotation={[0, 0, -0.7]}><boxGeometry args={[0.3, 0.035, 0.02]} /><meshStandardMaterial color="#394240" metalness={0.7} /></mesh>}
    </group></group>
    {/* Off one shoulder and on to the other, in case they have both */}
    {gear?.includes('babyap3x') && <group position={[0.46, 1.18, 0.04]} rotation={[0, -0.35, 0]} scale={2.2}><BuddyShow color={color} seated /></group>}
    {plushie && <group position={[-0.5, 1.185, 0]} scale={0.18}><MiniAvatar color="#ffffff" speaking={speaking} equipped={equipped} ragdoll /></group>}
    {outfit !== 'none' && !isBody(outfit) && <BodyCosmetic item={outfit} />}
    {equipped === 'beanie' && <CardboardSign />}
    {/* Round the back of the right one, where there is still room */}
    {gear?.includes('shadowpet') && <group position={[-0.33, 1.2, -0.2]} rotation={[0, Math.PI + 0.35, 0]} scale={2.3}><ShadowDemon /></group>}
    {(equipped === 'buscap' || gear?.includes('toybus')) && <group position={[0, 0.44, 0]} rotation={[0, Math.PI, 0]}><TrickBelt r={0.4} deep={0.82} scale={1.7} bus={!!gear?.includes('toybus')} punch={equipped === 'buscap'} /></group>}
    {gear?.includes('poisonbottle') && <group position={[0, 0.43, 0]} rotation={[0, Math.PI, 0]}><TippleBelt r={0.4} deep={0.82} scale={1.7} bottle={always} cup={always} /></group>}
    {!!gear?.length && <group position={[0, 0.5, -0.02]} rotation={[0, Math.PI, 0]} scale={1.5}><OnBack gear={gear} /></group>}
    {!bare && <><mesh position={[0, 0.28, 0]} scale={[0.46, 0.13, 0.34]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#2b3434" metalness={0.7} roughness={0.5} /></mesh>
    {outfit !== 'vest' && outfit !== 'jacket' && outfit !== 'hawaiian' && outfit !== 'astronaut' && outfit !== 'boxarmor' && outfit !== 'waitersuit' && outfit !== 'royalguard' && outfit !== 'raincoat' && outfit !== 'dragonoutfit' && outfit !== 'rot' && <Text position={[0, 0.82, 0.425]} fontSize={0.082} letterSpacing={0.06} color="#465551" anchorX="center" anchorY="middle">GORE-DON</Text>}
    {damage > 0 && <group position={[0, 0.76, 0.43]}><mesh rotation={[0, 0, -0.3]}><boxGeometry args={[0.3, 0.2, 0.035]} /><meshStandardMaterial color="#29312f" metalness={0.8} /></mesh>{[-1, 0, 1].map((wire, index) => <mesh key={wire} position={[wire * 0.065, 0, 0.024]} rotation={[0, 0, wire * 0.45]}><cylinderGeometry args={[0.012, 0.012, 0.25, 8]} /><meshStandardMaterial color={index === 1 ? '#d98842' : '#98c6bd'} metalness={0.7} /></mesh>)}</group>}
    {Array.from({ length: 12 }, (_, index) => <mesh key={index} position={[-0.19 + (index * 0.071 % 0.38), 0.77 + ((index * 0.037) % 0.11), 0.43]} rotation={[0, 0, index % 2 ? 0.15 : -0.25]}><planeGeometry args={[0.025 + (index % 3) * 0.01, 0.004]} /><meshBasicMaterial color={color} /></mesh>)}</>}
    {([-1, 1] as const).map((side, index) => { const bony = bare || survivor && side < 0; return <group ref={element => { arms.current[index] = element }} key={side} position={[side * 0.5, 1.04, 0]} rotation={[0, 0, side * 0.06]}>
      {bony ? <group position={[side * 0.02, -0.25, 0]} rotation={[Math.PI, 0, 0]} scale={BONES.arm}><Bone of="upper" fresh={survivor} /></group> : <><mesh rotation={[0, 0, Math.PI / 2]}><sphereGeometry args={[0.15, 18, 14]} /><meshStandardMaterial color="#687471" metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[side * 0.035, -0.25, 0]}><capsuleGeometry args={[0.13, 0.34, 8, 18]} /><Skin outfit={outfit} color={color} glow={glow} metalness={0.4} roughness={0.48} /></mesh>{survivor && <LimbScratches top={0.131} bottom={0.131} height={0.36} wrap={3} facing={0.5} place={[side * 0.035, -0.25, 0]} />}</>}
      {bony && !bare && <group position={[0, 0.02, 0]} rotation={[Math.PI, 0, 0]}><Suspense fallback={null}><Stump radius={0.155} skinColor={color} bone={0.5} /></Suspense></group>}
      {outfit === 'jacket' && <JacketSleeve side={side} />}{isSleeved(outfit) && <Sleeve outfit={outfit} side={side} />}{outfit === 'waitersuit' && <group position={[side * 0.03, 0, 0]}><WaiterSleeve part="upper" long={0.53} /></group>}
      <group ref={element => { forearms.current[index] = element }} position={[side * 0.035, ELBOW_PIVOT, 0]} rotation={side > 0 && outfit === 'waitersuit' && !ragdoll ? SERVING : HANGING}>{outfit === 'waitersuit' && <><WaiterSleeve part="fore" long={0.3} r={0.135} />{side > 0 && !ragdoll && <SleeveNapkin />}</>}<group position={[side * -0.035, -ELBOW_PIVOT, 0]}>
      {bony ? <group position={[side * 0.035, -0.7, 0]} rotation={[Math.PI, 0, 0]} scale={BONES.fore}><Bone of="fore" fresh={survivor} /></group> : <><mesh position={[side * 0.035, -0.53, 0]}><sphereGeometry args={[0.105, 16, 12]} /><meshStandardMaterial color="#53605e" metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[side * 0.04, -0.69, 0]}><capsuleGeometry args={[0.11, 0.2, 6, 16]} /><Skin outfit={outfit} color={color} glow={glow} metalness={0.4} roughness={0.5} /></mesh></>}
      {side > 0 && gear?.includes('shrinkwatch') && <group position={[side * 0.04, -0.76, 0]} rotation={[0, 0, Math.PI]} scale={1.5}><TheirShrinkWatch r={0.077} small={() => false} /></group>}
      {side < 0 && gear?.includes('anchorfidget') && <group position={[side * 0.04, -0.68, 0.12]} rotation={[0, 0, Math.PI]} scale={1.5}><StrappedAnchor /></group>}
      {side > 0 && gear?.includes('bubblegun') && <group position={[side * 0.04, -0.66, 0.13]} rotation={[0, 0, Math.PI]} scale={1.5}><BubbleGun /></group>}
      {side < 0 && gear?.includes('moltenglove') ? <group position={[side * 0.04, -0.86, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={1.75}><IronGlove side={1} on={never} indoors /></group> : bony ? <group position={[side * 0.04, -0.9, 0]} rotation={[0, side * 0.9, 0]} scale={1.7}><HangingHand side={side > 0 ? -1 : 1} fresh={survivor} /></group> : <group position={[side * 0.04, -0.87, 0]} scale={outfit === 'astronaut' ? 2.1 : 1.7}><mesh scale={[1, 0.7, 0.7]}><sphereGeometry args={[0.07, 12, 10]} /><Glove outfit={outfit} color={color} /></mesh>{[-1, 0, 1].map(finger => <mesh key={finger} position={[finger * 0.04, -0.06, 0]} rotation={[0, 0, finger * 0.2]}><capsuleGeometry args={[0.017, 0.045, 4, 8]} /><Glove outfit={outfit} color={color} /></mesh>)}</group>}
      {side > 0 && gear?.includes('minijackpot') && <group position={[0.25, -0.34, 0.02]} rotation={[0, Math.PI / 2, 0]} scale={1.9}><ToyHolster /><ToyJackpot indoors /></group>}
      </group></group>
    </group> })}
  </group>
}

export function AvatarShowcase({ color, speaking, equipped, outfit, plushie = false, neonGlow = 0, gear, paint }: { color: string; speaking: number; equipped: Cosmetic; outfit: Outfit; plushie?: boolean; neonGlow?: number; gear?: readonly GearId[]; paint?: FaceLook | null }) {
  return <Float speed={1.3} rotationIntensity={0.08} floatIntensity={0.16} position={[0, 0.3, -3.2]}><group position={[0, -0.35, 0]} scale={1.25}><MiniAvatar color={color} speaking={speaking} equipped={equipped} outfit={outfit} plushie={plushie} neonGlow={neonGlow} gear={gear} paint={paint} /></group></Float>
}
