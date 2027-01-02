import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, MathUtils, Vector3 } from 'three'
import { parkHeight } from '@/lib/parkWorld'

interface ExplosionPiece {
  type: 'head' | 'torso' | 'arm' | 'joint' | 'coolant' | 'gear'
  position: Vector3
  velocity: Vector3
  rotation: Vector3
  rotSpeed: Vector3
  scale: number
  color: string
}

interface PlayerExplosionProps {
  origin: Vector3
  color?: string
  onComplete?: () => void
}

/**
 * 3D Robot Destruction Explosion:
 * Blasts the player model into mechanical pieces, chassis blocks, limbs, head, and glowing blue coolant sparks!
 */
export function PlayerExplosion({ origin, color = '#ffffff', onComplete }: PlayerExplosionProps) {
  const root = useRef<Group>(null)
  const flash = useRef<Group>(null)
  const age = useRef(0)

  const pieces = useMemo<ExplosionPiece[]>(() => {
    const list: ExplosionPiece[] = []

    // 1. Robot Head blasting high with tumbling spin
    list.push({
      type: 'head',
      position: origin.clone().add(new Vector3(0, 0.8, 0)),
      velocity: new Vector3(
        (Math.random() - 0.5) * 4,
        6.5 + Math.random() * 4,
        (Math.random() - 0.5) * 4
      ),
      rotation: new Vector3(),
      rotSpeed: new Vector3(8, 12, 6),
      scale: 0.85,
      color,
    })

    // 2. Torso chassis fragments blasting outward
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2
      list.push({
        type: 'torso',
        position: origin.clone().add(new Vector3(Math.cos(a) * 0.2, 0.4, Math.sin(a) * 0.2)),
        velocity: new Vector3(
          Math.cos(a) * (5 + Math.random() * 4),
          4 + Math.random() * 4.5,
          Math.sin(a) * (5 + Math.random() * 4)
        ),
        rotation: new Vector3(),
        rotSpeed: new Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10),
        scale: 0.9,
        color,
      })
    }

    // 3. Severed arm and limb segments
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4
      list.push({
        type: 'arm',
        position: origin.clone().add(new Vector3(Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3)),
        velocity: new Vector3(
          Math.cos(a) * (6 + Math.random() * 5),
          3.5 + Math.random() * 4,
          Math.sin(a) * (6 + Math.random() * 5)
        ),
        rotation: new Vector3(),
        rotSpeed: new Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12),
        scale: 0.8,
        color,
      })
    }

    // 4. Metal joint spheres
    for (let i = 0; i < 4; i++) {
      list.push({
        type: 'joint',
        position: origin.clone().add(new Vector3((Math.random() - 0.5) * 0.4, 0.4, (Math.random() - 0.5) * 0.4)),
        velocity: new Vector3(
          (Math.random() - 0.5) * 9,
          4 + Math.random() * 5,
          (Math.random() - 0.5) * 9
        ),
        rotation: new Vector3(),
        rotSpeed: new Vector3(6, 6, 6),
        scale: 0.75,
        color: '#4a5658',
      })
    }

    // 5. Glowing neon blue synthetic coolant droplets / sparks
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.random() * 0.3
      list.push({
        type: 'coolant',
        position: origin.clone().add(new Vector3(0, 0.4, 0)),
        velocity: new Vector3(
          Math.cos(a) * (7 + Math.random() * 6),
          2 + Math.random() * 6,
          Math.sin(a) * (7 + Math.random() * 6)
        ),
        rotation: new Vector3(),
        rotSpeed: new Vector3(10, 10, 10),
        scale: 0.6 + Math.random() * 0.5,
        color: '#05cdff',
      })
    }

    // 6. Mechanical internal gears / guts
    for (let i = 0; i < 3; i++) {
      list.push({
        type: 'gear',
        position: origin.clone().add(new Vector3(0, 0.35, 0)),
        velocity: new Vector3(
          (Math.random() - 0.5) * 7,
          3 + Math.random() * 4,
          (Math.random() - 0.5) * 7
        ),
        rotation: new Vector3(),
        rotSpeed: new Vector3(15, 15, 15),
        scale: 0.8,
        color: '#d47228',
      })
    }

    return list
  }, [origin, color])

  useFrame((_, delta) => {
    age.current += delta
    const dt = Math.min(delta, 0.05)

    // Explosion flash scale and fade out over 0.3s
    if (flash.current) {
      if (age.current < 0.32) {
        const flashProgress = age.current / 0.32
        flash.current.scale.setScalar(1 + flashProgress * 4.5)
        flash.current.visible = true
      } else {
        flash.current.visible = false
      }
    }

    // Physics simulation for each scattered piece
    if (root.current) {
      root.current.children.forEach((child, idx) => {
        const p = pieces[idx]
        if (!p) return

        // Update position
        p.position.addScaledVector(p.velocity, dt)
        // Gravity
        p.velocity.y -= 14 * dt

        // Ground bounce collision
        const floorY = parkHeight(p.position.x, p.position.z) + 0.08
        if (p.position.y < floorY) {
          p.position.y = floorY
          p.velocity.y = -p.velocity.y * 0.42
          p.velocity.x *= 0.72
          p.velocity.z *= 0.72
        }

        // Rotational tumble
        p.rotation.x += p.rotSpeed.x * dt
        p.rotation.y += p.rotSpeed.y * dt
        p.rotation.z += p.rotSpeed.z * dt

        child.position.copy(p.position)
        child.rotation.set(p.rotation.x, p.rotation.y, p.rotation.z)
      })
    }

    // Complete callback after explosion plays out (~1.6 seconds)
    if (age.current >= 1.6 && onComplete) {
      onComplete()
    }
  })

  return (
    <group>
      {/* Expanding flash */}
      <group ref={flash} position={origin.toArray()}>
        <mesh>
          <sphereGeometry args={[1.2, 16, 12]} />
          <meshBasicMaterial color="#05cdff" transparent opacity={0.8} />
        </mesh>
        {/* No lamp of its own. One more lamp than there was a moment ago means every material in the place has to be made again, and everybody stops dead while it is. */}
      </group>

      {/* Exploding Debris Pieces */}
      <group ref={root}>
        {pieces.map((p, i) => (
          <group key={i} scale={p.scale}>
            {p.type === 'head' && (
              <mesh castShadow>
                <sphereGeometry args={[0.34, 16, 12]} />
                <meshStandardMaterial color={p.color} metalness={0.2} roughness={0.45} />
              </mesh>
            )}
            {p.type === 'torso' && (
              <mesh castShadow>
                <boxGeometry args={[0.3, 0.38, 0.16]} />
                <meshStandardMaterial color={p.color} metalness={0.45} roughness={0.4} />
              </mesh>
            )}
            {p.type === 'arm' && (
              <mesh castShadow>
                <capsuleGeometry args={[0.1, 0.28, 6, 10]} />
                <meshStandardMaterial color={p.color} metalness={0.4} roughness={0.45} />
              </mesh>
            )}
            {p.type === 'joint' && (
              <mesh castShadow>
                <sphereGeometry args={[0.1, 10, 8]} />
                <meshStandardMaterial color={p.color} metalness={0.8} roughness={0.3} />
              </mesh>
            )}
            {p.type === 'coolant' && (
              <mesh>
                <dodecahedronGeometry args={[0.1, 0]} />
                <meshBasicMaterial color={p.color} />
              </mesh>
            )}
            {p.type === 'gear' && (
              <mesh castShadow>
                <torusGeometry args={[0.12, 0.04, 6, 12]} />
                <meshStandardMaterial color={p.color} metalness={0.85} roughness={0.35} />
              </mesh>
            )}
          </group>
        ))}
      </group>
    </group>
  )
}
