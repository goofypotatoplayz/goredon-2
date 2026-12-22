import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Float, Text, useTexture } from '@react-three/drei'
import { Group, MathUtils, MultiplyBlending, SRGBColorSpace, Vector3 } from 'three'
import woodImage from '@/assets/stand-wood.png'
import { uiClick } from '@/lib/uiAudio'
import type { Mesh } from 'three'
import faceQuiet from '../assets/face-quiet.png'
import faceSpeaking from '../assets/face-original-talking.png'
import faceLoud from '../assets/face-loud.png'
import faceBlink from '../assets/face-blink.png'
import faceShocked from '../assets/face-shocked.png'

export type Cosmetic = 'none' | 'party' | 'antenna' | 'cap' | 'crown' | 'plushie'
export type ShopAction = Cosmetic | 'buy-party' | 'buy-cap' | 'buy-crown' | 'buy-plushie'
export const STAND_SCALE = 0.72
export const PLAYER_AVATAR_SCALE = 0.64
export const STAND_X = -7
export const STAND_Z = -13

export function FaceDrawing({ speaking, radius, followPlayer = false, surprised = false }: { speaking: number; radius: number; followPlayer?: boolean; surprised?: boolean }) {
  const source = useTexture([faceQuiet, faceSpeaking, faceLoud, faceBlink, faceShocked])
  const face = useRef<Mesh>(null)
  const blinkFace = useRef<Mesh>(null)
  const mouth = useRef<Mesh>(null)
  const eyes = useRef<Group>(null)
  const pupils = useRef<Array<Mesh | null>>([null, null])
  const direction = useMemo(() => new Vector3(), [])
  const textures = useMemo(() => source.map((image, index) => {
    const texture = image.clone()
    texture.repeat.set((index === 4 ? 230 : 258) / 1649, (index === 4 ? 230 : 243) / 902)
    texture.offset.set((index === 4 ? 613 : 600) / 1649, 1 - (index === 4 ? 525 : 533) / 902)
    texture.needsUpdate = true
    return texture
  }), [source])
  useEffect(() => () => textures.forEach(texture => texture.dispose()), [textures])
  useFrame(({ clock, scene, camera }, delta) => {
    const blinking = !surprised && clock.elapsedTime % 2 < 0.14
    if (face.current) face.current.visible = !blinking
    if (blinkFace.current) blinkFace.current.visible = blinking
    if (mouth.current) {
      // Lightning-fast jaw articulation that stretches dramatically with loudness
      const level = surprised ? 0.85 : MathUtils.clamp(speaking, 0, 1)
      mouth.current.visible = !surprised && (level > 0.015 || mouth.current.scale.y > 0.12)
      // Rapid vertical stretch proportional to loudness
      const targetY = level > 0.015 ? 0.35 + level * 2.4 + (level ** 2) * 1.2 : 0.08
      mouth.current.scale.y = MathUtils.damp(mouth.current.scale.y, targetY, 52, Math.min(delta, 0.05))
      // Horizontal stretch expanding with loudness
      const targetX = 0.85 + level * 0.72 + (level > 0.4 ? Math.sin(clock.elapsedTime * 32) * 0.08 : 0)
      mouth.current.scale.x = MathUtils.damp(mouth.current.scale.x, targetX, 52, Math.min(delta, 0.05))
    }
    if (eyes.current) {
      eyes.current.visible = !blinking && !surprised
      eyes.current.scale.y = surprised ? 1.23 : 1
      const target = followPlayer ? camera : scene.getObjectByName('arena-ball') || camera
      target.getWorldPosition(direction)
      eyes.current.worldToLocal(direction)
      const dx = MathUtils.clamp(direction.x / Math.max(0.3, Math.abs(direction.z)), -0.12, 0.12) * radius
      const dy = MathUtils.clamp(direction.y / Math.max(0.3, Math.abs(direction.z)), -0.09, 0.09) * radius
      pupils.current.forEach(pupil => { if (pupil) { pupil.position.x = dx; pupil.position.y = dy } })
    }
  })
  const patch: [number, number, number, number, number, number, number] = [radius, 40, 32, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.89, 1.78]
  return <group>
    <mesh ref={face}><sphereGeometry args={patch} /><meshBasicMaterial map={surprised ? textures[4] : speaking > 0.45 ? textures[2] : speaking > 0.015 ? textures[1] : textures[0]} transparent premultipliedAlpha blending={MultiplyBlending} depthWrite={false} /></mesh>
    <mesh ref={blinkFace} visible={false}><sphereGeometry args={patch} /><meshBasicMaterial map={textures[3]} transparent premultipliedAlpha blending={MultiplyBlending} depthWrite={false} /></mesh>
    <mesh ref={mouth} visible={false} position={[0, -radius * 0.35, radius * 1.015]} scale={[1, 0.08, 1]} renderOrder={2}>
      <circleGeometry args={[radius * 0.19, 32]} /><meshBasicMaterial color="#090909" />
      <mesh position={[0, -radius * 0.075, 0.002]} scale={[1, 0.45, 1]}><circleGeometry args={[radius * 0.09, 24]} /><meshBasicMaterial color="#cc6876" /></mesh>
    </mesh>
    <group ref={eyes}>
      {[-1, 1].map((side, index) => <group key={side} position={[side * radius * 0.28, radius * 0.12, radius * 0.955]} rotation={[0, side * 0.28, 0]}>
        <mesh><circleGeometry args={[radius * 0.265, 32]} /><meshBasicMaterial color="#090909" /></mesh>
        <mesh position={[0, 0, radius * 0.005]}><circleGeometry args={[radius * 0.246, 32]} /><meshBasicMaterial color="#ffffff" /></mesh>
        <mesh ref={element => { pupils.current[index] = element }} position={[0, 0, radius * 0.011]}><circleGeometry args={[radius * 0.042, 16]} /><meshBasicMaterial color="#090909" /></mesh>
      </group>)}
    </group>
  </group>
}

function HeadCosmetic({ item }: { item: Cosmetic }) {
  if (item === 'none' || item === 'plushie') return null
  if (item === 'cap') return <group>
    <mesh position={[0, 0.065, 0]} scale={[1, 0.6, 1]}><sphereGeometry args={[0.325, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#376c83" roughness={0.74} /></mesh>
    <mesh position={[0, 0.035, 0]}><cylinderGeometry args={[0.325, 0.325, 0.055, 32]} /><meshStandardMaterial color="#263d50" roughness={0.8} /></mesh>
    <mesh position={[0, 0.02, 0.29]} scale={[1, 0.085, 0.8]}><sphereGeometry args={[0.29, 32, 16]} /><meshStandardMaterial color="#263d50" roughness={0.65} /></mesh>
    <mesh position={[0, 0.27, 0]}><sphereGeometry args={[0.035, 12, 8]} /><meshStandardMaterial color="#d7e8dc" metalness={0.4} /></mesh>
    <Text position={[0, 0.12, 0.315]} fontSize={0.075} color="#e1e9dc" anchorX="center">AP3X</Text>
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
  return <group>
    <mesh position={[0, 0.055, 0]}><cylinderGeometry args={[0.29, 0.31, 0.07, 32]} /><meshStandardMaterial color="#f2d58d" roughness={0.65} /></mesh>
    <mesh position={[0, 0.31, 0]}><coneGeometry args={[0.28, 0.52, 32]} /><meshStandardMaterial color="#e77e75" roughness={0.72} /></mesh>
    <mesh position={[0, 0.18, 0]}><cylinderGeometry args={[0.20, 0.24, 0.07, 32]} /><meshStandardMaterial color="#f2d58d" roughness={0.7} /></mesh>
    <mesh position={[0, 0.34, 0]}><cylinderGeometry args={[0.11, 0.15, 0.065, 32]} /><meshStandardMaterial color="#a9dfd4" roughness={0.7} /></mesh>
    <mesh position={[0, 0.6, 0]}><sphereGeometry args={[0.085, 16, 12]} /><meshStandardMaterial color="#f4dfae" roughness={0.8} /></mesh>
  </group>
}

export function MiniAvatar({ color, speaking, equipped = 'none', plushie = false, damage = 0, ragdoll = false, worker = false, neonGlow = 0 }: { color: string; speaking: number; equipped?: Cosmetic; plushie?: boolean; damage?: number; ragdoll?: boolean; worker?: boolean; neonGlow?: number }) {
  const arms = useRef<Array<Group | null>>([null, null])
  const body = useRef<Group>(null)
  const lastPosition = useRef(new Vector3())
  const armSpeed = useRef([0, 0])
  const glow = (neonGlow ?? 0) * 2.2
  useFrame((_, delta) => {
    if (worker && body.current) {
      body.current.rotation.x = 0.13 + Math.sin(performance.now() / 1400) * 0.015
      body.current.scale.y = 1 + Math.sin(performance.now() / 1100) * 0.009
      body.current.rotation.y = Math.sin(performance.now() / 5500) ** 9 * 0.32
      arms.current.forEach((arm, index) => { if (arm) arm.rotation.x = -1.1 + Math.sin(performance.now() / 1200 + index) * 0.04 })
    }
    if (!ragdoll || !body.current) return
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
    <mesh position={[0, 0.72, 0]} scale={[1, 1, 0.78]} castShadow><capsuleGeometry args={[0.39, 0.62, 10, 24]} /><meshStandardMaterial color={color} metalness={0.38} roughness={0.48} emissive={color} emissiveIntensity={glow} /></mesh>
    <mesh position={[0, 0.79, 0.302]} scale={[1, 1, 0.35]}><sphereGeometry args={[0.32, 24, 16]} /><meshStandardMaterial color={color} metalness={0.45} roughness={0.46} emissive={color} emissiveIntensity={glow} /></mesh>
    <mesh position={[0, 1.35, 0]}><cylinderGeometry args={[0.22, 0.27, 0.14, 24]} /><meshStandardMaterial color="#485351" metalness={0.75} roughness={0.4} /></mesh>
    <mesh position={[0, 1.95, 0]} castShadow><sphereGeometry args={[0.48, 32, 24]} /><meshStandardMaterial color={color} metalness={0.18} roughness={0.5} emissive={color} emissiveIntensity={glow} /></mesh>
    <group position={[0, 1.95, 0]}><FaceDrawing speaking={speaking} radius={0.484} followPlayer={worker} /></group>
    <group position={[0, 2.41, 0]}><HeadCosmetic item={equipped} /></group>
    {plushie && <group position={[0.48, 1.25, 0]} scale={0.18}><MiniAvatar color="#ffffff" speaking={speaking} equipped={equipped} ragdoll /></group>}
    <mesh position={[0, 0.28, 0]} scale={[0.46, 0.13, 0.34]}><sphereGeometry args={[1, 24, 16]} /><meshStandardMaterial color="#2b3434" metalness={0.7} roughness={0.5} /></mesh>
    <Text position={[0, 0.82, 0.425]} fontSize={0.13} letterSpacing={0.12} color="#465551" anchorX="center" anchorY="middle">AP3X</Text>
    {damage > 0 && <group position={[0, 0.76, 0.43]}><mesh rotation={[0, 0, -0.3]}><boxGeometry args={[0.3, 0.2, 0.035]} /><meshStandardMaterial color="#29312f" metalness={0.8} /></mesh>{[-1, 0, 1].map((wire, index) => <mesh key={wire} position={[wire * 0.065, 0, 0.024]} rotation={[0, 0, wire * 0.45]}><cylinderGeometry args={[0.012, 0.012, 0.25, 8]} /><meshStandardMaterial color={index === 1 ? '#d98842' : '#98c6bd'} metalness={0.7} /></mesh>)}</group>}
    {damage > 2 && <mesh position={[0.24, 1.94, 0.41]} rotation={[0, 0, -0.7]}><boxGeometry args={[0.3, 0.035, 0.02]} /><meshStandardMaterial color="#394240" metalness={0.7} /></mesh>}
    {Array.from({ length: 12 }, (_, index) => <mesh key={index} position={[-0.19 + (index * 0.071 % 0.38), 0.77 + ((index * 0.037) % 0.11), 0.43]} rotation={[0, 0, index % 2 ? 0.15 : -0.25]}><planeGeometry args={[0.025 + (index % 3) * 0.01, 0.004]} /><meshBasicMaterial color={color} /></mesh>)}
    {[-1, 1].map((side, index) => <group ref={element => { arms.current[index] = element }} key={side} position={[side * 0.5, 1.04, 0]} rotation={[0, 0, side * 0.06]}>
      <mesh rotation={[0, 0, Math.PI / 2]}><sphereGeometry args={[0.15, 18, 14]} /><meshStandardMaterial color="#687471" metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[side * 0.035, -0.25, 0]}><capsuleGeometry args={[0.13, 0.34, 8, 18]} /><meshStandardMaterial color={color} metalness={0.4} roughness={0.48} /></mesh>
      <mesh position={[side * 0.035, -0.53, 0]}><sphereGeometry args={[0.105, 16, 12]} /><meshStandardMaterial color="#53605e" metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[side * 0.04, -0.69, 0]}><capsuleGeometry args={[0.11, 0.2, 6, 16]} /><meshStandardMaterial color={color} metalness={0.4} roughness={0.5} /></mesh>
      <group position={[side * 0.04, -0.87, 0]} scale={1.7}><mesh scale={[1, 0.7, 0.7]}><sphereGeometry args={[0.07, 12, 10]} /><meshStandardMaterial color={color} /></mesh>{[-1, 0, 1].map(finger => <mesh key={finger} position={[finger * 0.04, -0.06, 0]} rotation={[0, 0, finger * 0.2]}><capsuleGeometry args={[0.017, 0.045, 4, 8]} /><meshStandardMaterial color={color} /></mesh>)}</group>
    </group>)}
  </group>
}

export function AvatarShowcase({ color, speaking, equipped, plushie = false, neonGlow = 0 }: { color: string; speaking: number; equipped: Cosmetic; plushie?: boolean; neonGlow?: number }) {
  return <Float speed={1.3} rotationIntensity={0.08} floatIntensity={0.16} position={[0, 0.3, -3.2]}><group position={[0, -0.35, 0]} scale={1.25}><MiniAvatar color={color} speaking={speaking} equipped={equipped} plushie={plushie} neonGlow={neonGlow} /></group></Float>
}

export function CosmeticStand({ controllers, fingerVisuals, coins, partyOwned, capOwned, crownOwned, plushieOwned, failedAction, onBuy }: { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>>; coins: number | null; partyOwned: boolean; capOwned: boolean; crownOwned: boolean; plushieOwned: boolean; failedAction: ShopAction | null; onBuy: (action: ShopAction) => void }) {
  const woodSource = useTexture(woodImage)
  const wood = useMemo(() => { const texture = woodSource.clone(); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4; texture.needsUpdate = true; return texture }, [woodSource])
  useEffect(() => () => wood.dispose(), [wood])
  const [workerColor] = useState(() => `hsl(${Math.floor(Math.random() * 360)}, 48%, 63%)`)
  const stand = useRef<Group>(null)
  const touching = useRef('')
  useFrame(({ gl }) => {
    if (!gl.xr.isPresenting || !stand.current) { touching.current = ''; return }
    let pressed = ''
    controllers.forEach((controller, index) => {
      if (!controller.visible) return
      const fingertip = fingerVisuals.current[index]?.[1]
      if (!fingertip) return
      fingertip.updateWorldMatrix(true, false)
      stand.current?.updateWorldMatrix(true, false)
      const point = stand.current?.worldToLocal(fingertip.localToWorld(new Vector3(0, 0, -0.11)))
      if (point && Math.abs(point.y - 1.02) < 0.105 && Math.abs(point.z - 0.43) < 0.065) {
        const items = ['party', 'cap', 'crown', 'plushie'] as const
        items.forEach((item, i) => { if (Math.abs(point.x - (i - 1.5) * 0.47) < 0.21) pressed = item === 'party' && partyOwned || item === 'cap' && capOwned || item === 'crown' && crownOwned || item === 'plushie' && plushieOwned ? item : `buy-${item}` })
      }
    })
    if (pressed && pressed !== touching.current) { uiClick(); onBuy(pressed as ShopAction) }
    touching.current = pressed
  })
  return <group ref={stand} position={[STAND_X, 0, STAND_Z]} scale={STAND_SCALE}>
    <mesh position={[0, 0.08, 0]} receiveShadow><boxGeometry args={[2.1, 0.16, 1.1]} /><meshStandardMaterial color="#273532" metalness={0.7} roughness={0.5} /></mesh>
    <mesh position={[0, 0.63, 0]} castShadow><boxGeometry args={[1.8, 1.05, 0.8]} /><meshStandardMaterial color="#4c5e58" metalness={0.62} roughness={0.55} /></mesh>
    <mesh position={[0, 1.2, 0]}><boxGeometry args={[2, 0.15, 1]} /><meshStandardMaterial map={wood} color="#b3a090" metalness={0.05} roughness={0.85} /></mesh>
    <group position={[0, 0, -1.05]} scale={PLAYER_AVATAR_SCALE / STAND_SCALE}><MiniAvatar color={workerColor} speaking={0} equipped="cap" worker /></group>
    <mesh position={[0, 2.9, -0.8]}><boxGeometry args={[2.5, 0.36, 0.12]} /><meshStandardMaterial color="#1b2c29" metalness={0.55} /></mesh>
    <Text position={[0, 2.9, -0.72]} fontSize={0.16} color="#d7ffe1" anchorX="center" anchorY="middle">AP3X / COSMETICS</Text>
    {(['party', 'cap', 'crown', 'plushie'] as const).map((item, i) => {
      const action = `buy-${item}` as ShopAction
      const owned = item === 'party' ? partyOwned : item === 'cap' ? capOwned : item === 'crown' ? crownOwned : plushieOwned
      const price = item === 'party' ? 500 : item === 'cap' ? 200 : item === 'crown' ? 300 : 1000
      return <group key={item} position={[(i - 1.5) * 0.47, 0, 0]}>
        <group position={[0, 1.28, 0.08]} scale={item === 'plushie' ? 0.17 : 0.42}>{item === 'plushie' ? <MiniAvatar color="#ffffff" speaking={0} ragdoll /> : <HeadCosmetic item={item} />}</group>
        <mesh position={[0, 1.02, 0.41]} onClick={event => { event.stopPropagation(); uiClick(); onBuy(owned ? item : action) }}><boxGeometry args={[0.42, 0.21, 0.045]} /><meshBasicMaterial color={failedAction === action ? '#ff354c' : owned ? '#435c4f' : '#c5ffd3'} /></mesh>
        <Text raycast={() => {}} position={[0, 1.02, 0.44]} fontSize={0.058} color="#15241d" anchorX="center" anchorY="middle">{owned ? 'EQUIP' : 'BUY'}</Text>
        <Text position={[0, 0.85, 0.44]} fontSize={0.038} color="#e8d895" anchorX="center">{`${item.toUpperCase()} / ${price} DNA`}</Text>
      </group>
    })}
    <Text position={[0, 0.48, 0.41]} fontSize={0.075} color="#e8d895" anchorX="center">{coins === null ? 'LOADING SAVE' : `${coins} DNA POINTS`}</Text>
    <Text position={[0, 0.68, 0.41]} fontSize={0.09} color="#d7ffe1" anchorX="center">EQUIP FROM WATCH / COSMETICS</Text>
  </group>
}
