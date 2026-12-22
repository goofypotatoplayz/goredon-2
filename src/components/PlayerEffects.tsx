import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, MathUtils, Vector3 } from 'three'
import type { Mesh } from 'three'
import { MiniAvatar } from './RobotAvatar'
import type { Cosmetic } from './RobotAvatar'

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

/** One bounded spring toy; release returns it to the shoulder rather than losing a purchased item. */
export function ShoulderPlushie({ equipped, speaking, hat, controllers }: { equipped: boolean; speaking: number; hat: Cosmetic; controllers: Group[] }) {
  const root = useRef<Group>(null)
  const holder = useRef(-1)
  const lastGrip = useRef([false, false])
  const spring = useMemo(() => ({ p: new Vector3(), v: new Vector3(), target: new Vector3(), hand: new Vector3(), direction: new Vector3() }), [])
  useFrame(({ camera, gl }, delta) => {
    const toy = root.current; if (!toy) return
    toy.visible = equipped
    if (!equipped) { holder.current = -1; return }
    const dt = Math.min(delta, 0.033)
    const viewer = gl.xr.isPresenting ? gl.xr.getCamera() : camera
    viewer.getWorldPosition(spring.target)
    viewer.getWorldDirection(spring.direction)
    const yaw = Math.atan2(-spring.direction.x, -spring.direction.z)
    spring.target.add(new Vector3(0.32, -0.35, 0.03).applyAxisAngle(new Vector3(0, 1, 0), yaw))
    if (!gl.xr.isPresenting) holder.current = -1
    controllers.forEach((controller, i) => {
      const source = controller.userData.inputSource as XRInputSource | undefined
      const grip = gl.xr.isPresenting && controller.visible && (source?.gamepad?.buttons[1]?.value ?? 0) > 0.65
      controller.getWorldPosition(spring.hand)
      if (grip && !lastGrip.current[i] && holder.current < 0 && spring.hand.distanceTo(toy.position) < 0.23) holder.current = i
      if (holder.current === i && !grip) holder.current = -1
      lastGrip.current[i] = grip
    })
    if (holder.current >= 0) controllers[holder.current].getWorldPosition(spring.target)
    if (toy.position.lengthSq() < 0.01) toy.position.copy(spring.target)
    spring.p.copy(spring.target).sub(toy.position)
    spring.v.addScaledVector(spring.p, dt * 90).multiplyScalar(Math.exp(-dt * 12)).clampLength(0, 5)
    toy.position.addScaledVector(spring.v, dt)
    if (toy.position.distanceTo(spring.target) > 0.6) toy.position.copy(spring.target)
    toy.rotation.x = MathUtils.damp(toy.rotation.x, MathUtils.clamp(-spring.v.z * 0.35, -0.7, 0.7), 8, dt)
    toy.rotation.z = MathUtils.damp(toy.rotation.z, MathUtils.clamp(spring.v.x * 0.35, -0.7, 0.7), 8, dt)
    toy.rotation.y = yaw + Math.PI
  })
  return <group ref={root} scale={0.14} visible={false}><MiniAvatar color="#ffffff" speaking={speaking} equipped={hat} ragdoll /></group>
}
