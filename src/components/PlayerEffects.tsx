import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, CanvasTexture, Group, MathUtils, Quaternion, Vector3 } from 'three'
import type { Mesh, Sprite } from 'three'
import { MiniAvatar } from './RobotAvatar'
import { firstPersonOnly } from '@/lib/filming'
import { Ragdoll } from '@/lib/ragdoll'
import type { Cosmetic } from '@/lib/cosmetics'

type Motion = { position: RefObject<Vector3>; velocity: RefObject<Vector3>; sliding: RefObject<boolean>; hands: RefObject<Vector3[]> }
/** Fixed-size spark pool; particles inherit the opposite of the player's slide velocity. */
export function SlideSparks({ position, velocity, sliding, hands }: Motion) {
  const meshes = useRef<Array<Mesh | null>>([])
  const cursor = useRef(0)
  const poolRef = useRef(Array.from({ length: 40 }, () => ({ p: new Vector3(), v: new Vector3(), life: 0 })))
  useFrame(({ gl }, delta) => {
    const dt = Math.min(delta, 0.04)
    if (sliding.current) for (let hand = 0; hand < 2; hand++) {
      const spark = poolRef.current[cursor.current++ % poolRef.current.length]
      spark.p.copy(gl.xr.isPresenting ? hands.current[hand] : position.current.clone().add(new Vector3(hand ? 0.5 : -0.5, 0.3, -0.35)))
      spark.v.copy(velocity.current).multiplyScalar(-0.9); spark.v.y = Math.random() * 0.8
      spark.v.x += (Math.random() - 0.5) * 0.6; spark.life = 0.35
    }
    poolRef.current.forEach((spark, i) => {
      const mesh = meshes.current[i]; if (!mesh) return
      spark.life -= dt; mesh.visible = spark.life > 0
      if (!mesh.visible) return
      spark.v.y -= dt * 3; spark.p.addScaledVector(spark.v, dt); mesh.position.copy(spark.p)
      mesh.scale.setScalar(Math.max(0.001, spark.life * 0.055))
    })
  })
  return <group>{Array.from({ length: 40 }, (_, i) => <mesh key={i} ref={node => { meshes.current[i] = node }} visible={false} raycast={() => {}}><octahedronGeometry args={[1]} /><meshBasicMaterial color="#ffdc81" toneMapped={false} /></mesh>)}</group>
}

/** Sits on top of the player's arm and wobbles as they move. In a hand it goes limp and flops about. Release it anywhere and it returns there. */
export function ShoulderPlushie({ equipped, speaking, hat, controllers, seat }: { equipped: boolean; speaking: number; hat: Cosmetic; controllers: Group[]; /** Writes the top of the player's upper arm, in world space */ seat: (out: Vector3) => void }) {
  const root = useRef<Group>(null)
  const holder = useRef(-1)
  const lastGrip = useRef([false, false])
  const spring = useMemo(() => ({ p: new Vector3(), v: new Vector3(), target: new Vector3(), hand: new Vector3(), direction: new Vector3(), turn: new Quaternion() }), [])
  const limp = useMemo(() => new Ragdoll(TOY), [])
  useFrame(({ camera, gl }, delta) => {
    const toy = root.current; if (!toy) return
    toy.visible = equipped
    if (!equipped) { holder.current = -1; limp.limpness = 0; return }
    const dt = Math.min(delta, 0.033)
    camera.getWorldDirection(spring.direction)
    const yaw = Math.atan2(-spring.direction.x, -spring.direction.z)
    seat(spring.target)
    if (!gl.xr.isPresenting) holder.current = -1
    controllers.forEach((controller, i) => {
      const source = controller.userData.inputSource as XRInputSource | undefined
      const grip = gl.xr.isPresenting && controller.visible && (source?.gamepad?.buttons[1]?.value ?? 0) > 0.65
      controller.getWorldPosition(spring.hand)
      if (grip && !lastGrip.current[i] && holder.current < 0 && spring.hand.distanceTo(toy.position) < 0.23) { holder.current = i; limp.grab(toy.position, toy.quaternion) }
      if (holder.current === i && !grip) holder.current = -1
      lastGrip.current[i] = grip
    })
    if (holder.current >= 0) {
      const hand = controllers[holder.current]
      limp.limpness = MathUtils.damp(limp.limpness, 1, 16, dt)
      limp.update(delta, hand.getWorldPosition(spring.hand), hand.getWorldQuaternion(spring.turn).multiply(FACING))
      toy.quaternion.slerp(limp.body, limp.limpness)
      // Hangs from the scruff of his neck
      toy.position.copy(spring.hand).sub(limp.gripOffset(spring.target))
      spring.v.set(0, 0, 0)
      return
    }
    limp.limpness = limp.limpness < 0.01 ? 0 : MathUtils.damp(limp.limpness, 0, 9, dt)
    // The seat is exact: only the lean lags behind, so the toy never drifts off the arm.
    spring.p.copy(spring.target).sub(toy.position).divideScalar(Math.max(delta, 0.001)).clampLength(0, 4)
    spring.v.lerp(spring.p, 1 - Math.exp(-10 * dt))
    // Letting go across the room is the one time it travels
    if (toy.position.distanceTo(spring.target) < 0.25) toy.position.copy(spring.target)
    else toy.position.lerp(spring.target, 1 - Math.exp(-16 * dt))
    spring.p.copy(spring.v).applyAxisAngle(UP, -yaw)
    toy.rotation.order = 'YXZ'
    toy.rotation.x = MathUtils.damp(toy.rotation.x, MathUtils.clamp(spring.p.z * 0.16, -0.45, 0.45), 8, dt)
    toy.rotation.z = MathUtils.damp(toy.rotation.z, MathUtils.clamp(-spring.p.x * 0.16, -0.45, 0.45), 8, dt)
    toy.rotation.y = yaw + Math.PI
    // Letting go turns him upright on the way back, rather than in a blink
    if (limp.limpness) toy.quaternion.slerp(limp.body, limp.limpness)
  })
  return <group ref={firstPersonOnly.ref}><group ref={root} scale={TOY} visible={false}><MiniAvatar color="#ffffff" speaking={speaking} equipped={hat} ragdoll limp={limp} /></group></group>
}
const UP = new Vector3(0, 1, 0)
const TOY = 0.14
/** The toy looks back at whoever holds it */
const FACING = new Quaternion().setFromAxisAngle(UP, Math.PI)

let haloTexture: CanvasTexture | null = null
export function haloImage() {
  if (haloTexture) return haloTexture
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')!, fade = pen.createRadialGradient(64, 64, 6, 64, 64, 64)
  fade.addColorStop(0, 'rgba(255,255,255,0.85)'); fade.addColorStop(0.35, 'rgba(255,255,255,0.32)'); fade.addColorStop(1, 'rgba(255,255,255,0)')
  pen.fillStyle = fade; pen.fillRect(0, 0, 128, 128)
  return haloTexture = new CanvasTexture(canvas)
}
/** Soft neon haze around a glowing player. */
export function GlowHalo({ color, glow, follow, position = [0, 0, 0], size = 2.4 }: { color: string; glow: number; follow?: RefObject<Group | null>; position?: [number, number, number]; size?: number }) {
  const halo = useRef<Sprite>(null)
  useFrame(() => { if (halo.current && follow?.current) halo.current.position.copy(follow.current.position).y -= 0.3 })
  if (glow <= 0) return null
  return <sprite ref={halo} position={position} scale={size * (0.75 + glow * 0.35)} raycast={() => {}}>
    <spriteMaterial map={haloImage()} color={color} transparent opacity={0.6 * glow} blending={AdditiveBlending} depthWrite={false} fog={false} />
  </sprite>
}
