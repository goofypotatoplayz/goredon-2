import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, MathUtils, Vector3 } from 'three'
import { buzz, handOf } from '@/lib/haptics'
import { nothing } from './MallParts'

const v = new Vector3(), THROW = 0.75
/** A long handle on a pivot. In a headset it goes where the hand that has it goes, and counts once it is past the middle. On a flat screen it is clicked. */
export function Lever({ on, onPull, controllers, colour = '#d8442f', springs = false }: { on: boolean; onPull: (on: boolean) => void; controllers: Group[]; colour?: string; /** Goes back up by itself */ springs?: boolean }) {
  const arm = useRef<Group>(null), knob = useRef<Group>(null), root = useRef<Group>(null), held = useRef<Group | null>(null), pulled = useRef(false), gl = useThree(s => s.gl)
  useFrame((_, delta) => {
    if (!arm.current || !knob.current || !root.current) return
    if (gl.xr.isPresenting) {
      const grip = (c: Group) => { const b = (c.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons; return Math.max(b?.[1]?.value ?? 0, b?.[0]?.value ?? 0) }
      if (!held.current) { knob.current.getWorldPosition(v); const near = controllers.find(c => c.visible && grip(c) > 0.6 && c.getWorldPosition(at).distanceTo(v) < 0.2); if (near) { held.current = near; pulled.current = false; buzz(handOf(near), 0.5, 60) } }
      if (held.current) {
        if (!held.current.visible || grip(held.current) < 0.35) held.current = null
        else {
          root.current.worldToLocal(held.current.getWorldPosition(v)); const angle = MathUtils.clamp(Math.atan2(v.z, Math.max(0.05, v.y)), -THROW, THROW); arm.current.rotation.x = angle
          const now = angle > 0.25 ? true : angle < -0.25 ? false : null
          if (now !== null && now !== on && !(springs && (pulled.current || !now))) { pulled.current = true; buzz(handOf(held.current), 1, 130); onPull(now) }
          return
        }
      }
    }
    arm.current.rotation.x = MathUtils.damp(arm.current.rotation.x, (on ? 1 : -1) * THROW, springs ? 5 : 12, delta)
  })
  return <group ref={root}>
    <mesh raycast={nothing}><boxGeometry args={[0.18, 0.1, 0.34]} /><meshStandardMaterial color="#2c3036" roughness={0.7} metalness={0.4} /></mesh>
    <group ref={arm} rotation={[-THROW, 0, 0]}>
      <mesh position={[0, 0.2, 0]} raycast={nothing}><cylinderGeometry args={[0.018, 0.022, 0.4, 8]} /><meshStandardMaterial color="#aab1b8" roughness={0.35} metalness={0.7} /></mesh>
      <group ref={knob} position={[0, 0.42, 0]}><mesh raycast={nothing}><sphereGeometry args={[0.058, 14, 10]} /><meshStandardMaterial color={colour} roughness={0.45} /></mesh></group>
      {/* Easier to click than it looks */}
      <mesh position={[0, 0.25, 0]} visible={false} onPointerDown={event => { event.stopPropagation(); if (!gl.xr.isPresenting) onPull(springs || !on) }}><boxGeometry args={[0.26, 0.6, 0.26]} /></mesh>
    </group>
    <mesh position={[0, 0.2, 0]} visible={false} onPointerDown={event => { event.stopPropagation(); if (!gl.xr.isPresenting) onPull(springs || !on) }}><boxGeometry args={[0.5, 0.6, 0.7]} /></mesh>
  </group>
}
const at = new Vector3()
