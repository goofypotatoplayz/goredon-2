import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { Group, MathUtils, Vector3 } from 'three'
import type { Mesh } from 'three'
import { FACES, gaze, type FaceShape } from '@/lib/faces'
import { isBlinking, LIDS } from '@/lib/facePaint'
import { faceCap } from '@/lib/faceCap'
import { gore } from '@/lib/fleshTone'

/** Drawn in front of any paint, however thick */
const front = { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 } as const

export type Missing = readonly [boolean, boolean]
/** How far each of somebody's eyes is out of their head, 0 to 1, their left one first */
export type Bulge = () => readonly [number, number]
/**
 * Everybody's eyes. They look at whoever is looking at them, as far round as they will go, and they blink, and no face, drawn or painted, is without them.
 * `face` is whose they are; the crew's first face has always had the same two, and its lids are a picture.
 */
export function LiveEyes({ radius, face = FACES.og, hidden = false, missing, bulge, blacked = false }: { radius: number; face?: FaceShape; hidden?: boolean; /** Eyes that are not there any more, their left one first */ missing?: Missing; bulge?: Bulge; /** Black from edge to edge, and not looking at anything */ blacked?: boolean }) {
  const out = useRef([0, 0]), lid = useRef(0), balls = useRef<Array<Mesh | null>>([null, null]), whites = useRef<Array<Mesh | null>>([null, null]), eyes = useRef<Group>(null), each = useRef<Array<Group | null>>([null, null]), pupils = useRef<Array<Mesh | null>>([null, null]), v = useMemo(() => ({ at: new Vector3(), to: new Vector3(), look: { x: 0, y: 0 }, seen: [{ x: 0, y: 0 }, { x: 0, y: 0 }] }), [])
  const plain = face.id === 'og'
  useFrame(({ clock, camera }, delta) => {
    const node = eyes.current
    if (!node) return
    const want = bulge?.(), dt = Math.min(delta, 0.05)
    // An eye with fingers round it does not blink, and nor does one with nobody behind it
    const shut = !blacked && !missing?.includes(true) && out.current[0] + out.current[1] <= 0.05 && isBlinking(clock.elapsedTime)
    node.visible = !hidden && !(plain && shut); lid.current = MathUtils.damp(lid.current, shut ? 1 : 0, 60, dt)
    camera.getWorldPosition(v.at); node.worldToLocal(v.at).divideScalar(radius)
    pupils.current.forEach((pupil, index) => {
      if (!pupil) return
      const eye = face.eyes[index], socket = each.current[index], see = gaze(eye, v.at.x - eye.x, v.at.y - eye.y, v.at.z - 0.9, v.look), seen = v.seen[index]
      if (socket) socket.scale.y = plain ? 1 : 1 - lid.current * 0.93
      // Quick, but not so quick that it cannot be seen happening. One of them is always a little behind the other.
      seen.x = MathUtils.damp(seen.x, see.x, index ? 9 : 12, dt); seen.y = MathUtils.damp(seen.y, see.y, index ? 9 : 12, dt)
      const k = out.current[index] = bulge ? MathUtils.damp(out.current[index], want?.[index ? 0 : 1] ?? 0, 16, dt) : 0, ball = balls.current[index], r = radius * Math.min(eye.rx, eye.ry), shake = k > 0.5 ? Math.sin(clock.elapsedTime * 60) * radius * 0.004 : 0
      pupil.position.x = seen.x * radius * (1 - k * 0.6) + shake; pupil.position.y = seen.y * radius * (1 - k * 0.6); pupil.position.z = radius * 0.011 + k * r * 1.02; pupil.scale.set(eye.px * radius * (1 - k * 0.35), eye.py * radius * (1 - k * 0.35), 1)
      if (whites.current[index]) whites.current[index]!.visible = k < 0.03; if (ball) { ball.visible = k >= 0.03; ball.scale.set(eye.rx * 0.97, eye.ry * 0.97, Math.max(0.01, k) * Math.min(eye.rx, eye.ry)) }
    })
  })
  return <group ref={eyes}>
    {face.eyes.map((eye, index) => missing?.[index ? 0 : 1] ? null : <group key={index} ref={n => { each.current[index] = n }} position={[eye.x * radius, eye.y * radius, radius * (Math.sqrt(Math.max(0.1, 1 - eye.x ** 2 - eye.y ** 2)) + 0.004)]} rotation={[plain ? 0 : -Math.asin(eye.y), Math.asin(eye.x), 0, 'YXZ']}>
      <mesh scale={[(eye.rx + face.thick * 0.5) * radius, (eye.ry + face.thick * 0.5) * radius, 1]}><circleGeometry args={[1, 32]} /><meshBasicMaterial color="#090909" {...front} /></mesh>
      {bulge && <mesh ref={n => { balls.current[index] = n }} visible={false} raycast={() => {}}><sphereGeometry args={[radius, 24, 16]} /><meshStandardMaterial color={blacked ? '#090909' : '#f6efe6'} emissive="#8d7f78" emissiveIntensity={blacked ? 0 : 0.55} roughness={0.12} {...front} /><mesh position={[0, 0, radius * 0.004]}><torusGeometry args={[radius * 0.97, radius * 0.07, 8, 28]} /><meshStandardMaterial color={gore('#16349c')} roughness={0.2} {...front} /></mesh></mesh>}
      <mesh ref={n => { whites.current[index] = n }} position={[0, 0, radius * 0.005]} scale={[(eye.rx - face.thick * 0.5) * radius, (eye.ry - face.thick * 0.5) * radius, 1]}><circleGeometry args={[1, 32]} /><meshBasicMaterial color={blacked ? '#050506' : '#ffffff'} toneMapped={false} {...front} /></mesh>
      <mesh ref={element => { pupils.current[index] = element }} visible={!blacked} position={[0, 0, radius * 0.011]}><circleGeometry args={[1, 24]} /><meshBasicMaterial color="#090909" {...front} /></mesh>
    </group>)}
  </group>
}

/** The same eyes shut, for a face with paint on it. The plain face has a drawing of its own for this. */
export function ClosedLids({ radius }: { radius: number }) {
  const lids = useRef<Mesh>(null), map = useTexture(LIDS), shape = useMemo(faceCap, [])
  useFrame(({ clock }) => { if (lids.current) lids.current.visible = isBlinking(clock.elapsedTime) })
  return <mesh ref={lids} visible={false} geometry={shape} scale={radius} raycast={() => {}} renderOrder={2}><meshBasicMaterial map={map} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} /></mesh>
}
