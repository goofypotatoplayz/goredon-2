import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Fog, Color, Group, Vector3 } from 'three'
import type { BufferAttribute, Points, Sprite } from 'three'
import { softBlob } from '@/lib/contactShadow'
import { useTexture } from '@react-three/drei'
import planetSurface from '../assets/planet-surface.png'
import { MiniAvatar } from './RobotAvatar'

function Vent({ position, phase }: { position: [number, number, number]; phase: number }) {
  const steam = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!steam.current) return
    const t = (clock.elapsedTime + phase) % 11
    steam.current.visible = t < 2.7
    steam.current.children.forEach((puff, i) => {
      const age = Math.max(0, t - i * 0.16)
      puff.position.set(Math.sin(i * 2 + age) * age * 0.12, 0.15 + age * 0.7, 0)
      puff.scale.setScalar(0.3 + age * 0.62)
      // Thins out as it spreads, so it never just switches off
      ;((puff as Sprite).material).opacity = 0.2 * Math.min(1, age * 3) * Math.max(0, 1 - age / 2.6)
    })
  })
  return (
    <group position={position}>
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[1.1, 0.16, 0.7]} />
        <meshStandardMaterial color="#5a5442" metalness={0.6} roughness={0.45} />
      </mesh>
      {[-0.3, -0.15, 0, 0.15, 0.3].map(x => (
        <mesh key={x} position={[x, 0.17, 0]}>
          <boxGeometry args={[0.065, 0.025, 0.5]} />
          <meshStandardMaterial color="#161713" />
        </mesh>
      ))}
      <group ref={steam} visible={false}>
        {Array.from({ length: 8 }, (_, i) => (
          <sprite key={i} raycast={() => {}}><spriteMaterial map={softBlob()} color="#d6d0bc" transparent opacity={0} depthWrite={false} /></sprite>
        ))}
      </group>
    </group>
  )
}

export function ShipVents() {
  return (
    <>
      <Vent position={[-4.2, 0, 2]} phase={1} />
      <Vent position={[5.5, 0, -8]} phase={6} />
      <Vent position={[-5.5, 0, -14]} phase={3} />
    </>
  )
}

/**
 * Deep Cosmic Space Skybox outside the ship
 */
export function ShipSpaceSky() {
  const { scene } = useThree()

  useEffect(() => {
    const prevBg = scene.background
    const prevFog = scene.fog
    scene.background = new Color('#010208')
    // Only what is this side of the glass. Nothing out there has any air in it to hang about in.
    scene.fog = new Fog('#12151b', 9, 62)
    return () => {
      scene.background = prevBg
      scene.fog = prevFog
    }
  }, [scene])

  return (
    <group name="space-nebulae">
      {/* Distant swirling cosmic dust nebulae */}
      <mesh position={[25, 15, -70]} rotation={[0, -0.4, 0.2]}>
        <planeGeometry args={[120, 80]} />
        <meshBasicMaterial
          color="#1b1d2b"
          transparent
          opacity={0.35}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <mesh position={[-35, -10, -80]} rotation={[0, 0.3, -0.15]}>
        <planeGeometry args={[110, 70]} />
        <meshBasicMaterial
          color="#14242c"
          transparent
          opacity={0.32}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <mesh position={[0, 30, -90]}>
        <planeGeometry args={[140, 60]} />
        <meshBasicMaterial
          color="#241a1a"
          transparent
          opacity={0.28}
          depthWrite={false}
          fog={false}
        />
      </mesh>
    </group>
  )
}

/**
 * Fast-moving cinematic planets gliding past ship windows
 */
export function PassingPlanets() {
  const surface = useTexture(planetSurface)
  const planets = useRef<Group>(null)

  useFrame(({ clock }, delta) => {
    if (!planets.current) return
    planets.current.children.forEach((planet, i) => {
      // Move significantly faster: ~2.8 to 4.2 units per second
      const speed = 2.8 + i * 0.6
      const range = 110
      const loopTime = range / speed
      const offset = i * (loopTime / 4)
      const t = (clock.elapsedTime + offset) % loopTime
      planet.position.z = 25 - t * speed
      planet.rotation.y += delta * 0.2
    })
  })

  return (
    <group ref={planets}>
      {[-1, 1, -1, 1].map((side, i) => (
        <group key={i} position={[side * (18 + i * 4), 6 + i * 1.2, -i * 20]}>
          <mesh>
            <sphereGeometry args={[2.4 + i * 0.6, 24, 16]} />
            <meshStandardMaterial
              map={surface}
              fog={false}
              color={['#cd9b7a', '#78b6bc', '#b9a3d3', '#b9bd76'][i]}
              emissive={['#492c1c', '#1a3e44', '#341c4a', '#3e4a1c'][i]}
              emissiveIntensity={0.65}
              roughness={0.9}
            />
          </mesh>
          {i % 2 === 0 && (
            <mesh rotation={[1.15, 0.3, 0]}>
              <ringGeometry args={[3.8 + i * 0.6, 5.2 + i * 0.6, 48]} />
              <meshBasicMaterial
                fog={false}
                color="#c4d2c5"
                side={2}
                transparent
                opacity={0.62}
              />
            </mesh>
          )}
          {[-0.8, 0, 0.8].map(y => (
            <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry
                args={[
                  (2.4 + i * 0.6) * Math.sqrt(1 - (y / (2.4 + i * 0.6)) ** 2),
                  0.08,
                  6,
                  40,
                ]}
              />
              <meshBasicMaterial fog={false} color="#e2e1cc" transparent opacity={0.3} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/**
 * Fast-moving interstellar starfield streaming past the spaceship (outside the ship)
 */
export function ExteriorStars() {
  const pointsRef = useRef<Points>(null)
  const count = 1200
  const speeds = useRef<Float32Array>(new Float32Array(count))

  /** They fly straight along the ship, so only where they are across it matters */
  const isInsideShip = (x: number, y: number) => {
    return Math.abs(x) < 11.5 && y > -1.5 && y < 9.5
  }

  const generateOutsidePosition = (): [number, number, number] => {
    let x = (Math.random() - 0.5) * 160
    let y = (Math.random() - 0.5) * 110 + 6
    let z = -110 + Math.random() * 145

    // Ensure stars never spawn inside the spaceship cabin
    if (isInsideShip(x, y)) {
      if (Math.random() > 0.5) {
        x = (Math.sign(x) || 1) * (13.5 + Math.random() * 65)
      } else {
        y = 11.5 + Math.random() * 45
      }
    }
    return [x, y, z]
  }

  const [positions] = useMemo(() => {
    const data = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const [x, y, z] = generateOutsidePosition()
      data[i * 3] = x
      data[i * 3 + 1] = y
      data[i * 3 + 2] = z
      speeds.current[i] = 32 + Math.random() * 26 // Fast motion
    }
    return [data]
  }, [count])

  useFrame((_, delta) => {
    if (!pointsRef.current) return
    const posAttr = pointsRef.current.geometry.attributes.position as BufferAttribute
    const array = posAttr.array as Float32Array

    for (let i = 0; i < count; i++) {
      // Stream stars in the opposite direction (towards -Z)
      array[i * 3 + 2] -= speeds.current[i] * delta
      if (array[i * 3 + 2] < -115) {
        // Reset ahead and ensure it remains outside ship
        array[i * 3 + 2] = 35
        let x = (Math.random() - 0.5) * 160
        let y = (Math.random() - 0.5) * 110 + 6
        if (isInsideShip(x, y)) {
          x = (Math.sign(x) || 1) * (13.5 + Math.random() * 65)
        }
        array[i * 3] = x
        array[i * 3 + 1] = y
      }
    }
    posAttr.needsUpdate = true
  })

  return (
    <points ref={pointsRef} raycast={() => {}}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
          count={count}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        color="#e4f2ff"
        size={0.16}
        sizeAttenuation
        fog={false}
        depthWrite={false}
      />
    </points>
  )
}

/**
 * White astronaut player model (no cosmetics) tumbling and floating past the spaceship windows
 * Stays completely outside the ship hull (x: 14 to 18) and never clips through the interior.
 * Appears every ~28 to 36 seconds: "rarely but not to rare"
 */
export function FloatingAstronaut() {
  const astronautRef = useRef<Group>(null)
  const anim = useRef({
    active: false,
    progress: 0,
    interval: 28,
    timer: 10, // First flyby after 10s
    side: 1, // alternate left and right observation windows
  })

  useFrame((_, delta) => {
    if (!astronautRef.current) return

    if (!anim.current.active) {
      anim.current.timer -= delta
      if (anim.current.timer <= 0) {
        anim.current.active = true
        anim.current.progress = 0
        anim.current.side = Math.random() > 0.5 ? 1 : -1
        astronautRef.current.visible = true
        anim.current.timer = 26 + Math.random() * 14
      }
    } else {
      anim.current.progress += delta * 0.11 // Takes ~9 seconds to drift past
      const p = anim.current.progress

      if (p >= 1) {
        anim.current.active = false
        astronautRef.current.visible = false
      } else {
        // Drift path strictly outside ship side observation windows (|x| >= 14.5)
        const sideX = anim.current.side * 15.5
        const startZ = 16
        const endZ = -22
        const startY = 4.2
        const endY = 1.8

        const x = sideX + Math.sin(p * Math.PI) * anim.current.side * 2.2
        const y = startY + (endY - startY) * p + Math.sin(p * Math.PI) * 1.2
        const z = startZ + (endZ - startZ) * p

        astronautRef.current.position.set(x, y, z)

        // Zero-gravity tumbling rotation
        astronautRef.current.rotation.x += delta * 0.22
        astronautRef.current.rotation.y += delta * 0.34
        astronautRef.current.rotation.z += delta * 0.16
      }
    }
  })

  return (
    <group ref={astronautRef} visible={false} scale={1.1}>
      <MiniAvatar color="#ffffff" speaking={0} equipped="none" ragdoll />
    </group>
  )
}
