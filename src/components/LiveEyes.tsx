import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { Group, MathUtils, Vector3 } from 'three'
import type { Mesh } from 'three'
import { EYE, isBlinking, LIDS } from '@/lib/facePaint'
import { faceCap } from '@/lib/faceCap'
import { gore } from '@/lib/fleshTone'

/** Drawn in front of any paint, however thick */
const front = { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 } as const

export type Missing = readonly [boolean, boolean]
/** How far each of somebody's eyes is out of their head, 0 to 1, their left one first */
export type Bulge = () => readonly [number, number]
/** Everybody's eyes. They look about and they blink, and no face, drawn or painted, is without them. */
export function LiveEyes({ radius, followPlayer = false, hidden = false, missing, bulge }: { radius: number; followPlayer?: boolean; hidden?: boolean; /** Eyes that are not there any more, their left one first */ missing?: Missing; bulge?: Bulge }) {
  const out = useRef([0, 0]), balls = useRef<Array<Mesh | null>>([null, null]), whites = useRef<Array<Mesh | null>>([null, null]), eyes = useRef<Group>(null), pupils = useRef<Array<Mesh | null>>([null, null]), direction = useMemo(() => new Vector3(), [])
  useFrame(({ clock, scene, camera }, delta) => {
    const node = eyes.current
    if (!node) return
    const want = bulge?.()
    // An eye with fingers round it does not blink
    node.visible = !hidden && (missing?.includes(true) || out.current[0] + out.current[1] > 0.05 || !isBlinking(clock.elapsedTime))
    const target = followPlayer ? camera : scene.getObjectByName('arena-ball') || camera
    target.getWorldPosition(direction)
    node.worldToLocal(direction)
    const dx = MathUtils.clamp(direction.x / Math.max(0.3, Math.abs(direction.z)), -0.12, 0.12) * radius
    const dy = MathUtils.clamp(direction.y / Math.max(0.3, Math.abs(direction.z)), -0.09, 0.09) * radius
    pupils.current.forEach((pupil, index) => {
      if (!pupil) return
      const k = out.current[index] = bulge ? MathUtils.damp(out.current[index], want?.[index ? 0 : 1] ?? 0, 16, Math.min(delta, 0.05)) : 0, ball = balls.current[index], r = radius * EYE.white, shake = k > 0.5 ? Math.sin(clock.elapsedTime * 60) * radius * 0.004 : 0
      pupil.position.x = dx * (1 - k * 0.6) + shake; pupil.position.y = dy * (1 - k * 0.6); pupil.position.z = radius * 0.011 + k * r * 1.02; pupil.scale.setScalar(1 - k * 0.35)
      if (whites.current[index]) whites.current[index]!.visible = k < 0.03; if (ball) { ball.visible = k >= 0.03; ball.scale.set(1, 1, Math.max(0.01, k)) }
    })
  })
  return <group ref={eyes}>
    {[-1, 1].map((side, index) => missing?.[side > 0 ? 0 : 1] ? null : <group key={side} position={[side * radius * EYE.x, radius * EYE.y, radius * 0.955]} rotation={[0, side * 0.28, 0]}>
      <mesh><circleGeometry args={[radius * EYE.r, 32]} /><meshBasicMaterial color="#090909" {...front} /></mesh>
      {bulge && <mesh ref={n => { balls.current[index] = n }} visible={false} raycast={() => {}}><sphereGeometry args={[radius * EYE.white, 24, 16]} /><meshStandardMaterial color="#f6efe6" emissive="#8d7f78" emissiveIntensity={0.55} roughness={0.12} {...front} /><mesh position={[0, 0, radius * 0.004]}><torusGeometry args={[radius * EYE.white * 0.97, radius * 0.018, 8, 28]} /><meshStandardMaterial color={gore('#16349c')} roughness={0.2} {...front} /></mesh></mesh>}
      <mesh ref={n => { whites.current[index] = n }} position={[0, 0, radius * 0.005]}><circleGeometry args={[radius * EYE.white, 32]} /><meshBasicMaterial color="#ffffff" {...front} /></mesh>
      <mesh ref={element => { pupils.current[index] = element }} position={[0, 0, radius * 0.011]}><circleGeometry args={[radius * EYE.pupil, 16]} /><meshBasicMaterial color="#090909" {...front} /></mesh>
    </group>)}
  </group>
}

/** The same eyes shut, for a face with paint on it. The plain face has a drawing of its own for this. */
export function ClosedLids({ radius }: { radius: number }) {
  const lids = useRef<Mesh>(null), map = useTexture(LIDS), shape = useMemo(faceCap, [])
  useFrame(({ clock }) => { if (lids.current) lids.current.visible = isBlinking(clock.elapsedTime) })
  return <mesh ref={lids} visible={false} geometry={shape} scale={radius} raycast={() => {}} renderOrder={2}><meshBasicMaterial map={map} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} /></mesh>
}
