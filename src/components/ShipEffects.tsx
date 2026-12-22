import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, Group, Vector3 } from 'three'
import type { BufferAttribute, Points } from 'three'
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
      puff.scale.setScalar(0.2 + age * 0.22)
    })
  })
  return (
    <group position={position}>
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[1.1, 0.16, 0.7]} />
        <meshStandardMaterial color="#344743" metalness={0.8} roughness={0.45} />
      </mesh>
      {[-0.3, -0.15, 0, 0.15, 0.3].map(x => (
        <mesh key={x} position={[x, 0.17, 0]}>
          <boxGeometry args={[0.065, 0.025, 0.5]} />
          <meshStandardMaterial color="#111c1d" />
        </mesh>
      ))}
      <group ref={steam} visible={false}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.55, 12, 8]} />
            <meshBasicMaterial color="#c7dcda" transparent opacity={0.11} depthWrite={false} />
          </mesh>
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
 * Deep Cosmic Space Skybox outside the ship (does not affect park map)
 */
export function ShipSpaceSky() {
  const { scene } = useThree()

  useEffect(() => {
    const prevBg = scene.background
    const prevFog = scene.fog
    scene.background = new Color('#010208')
    scene.fog = null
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
          color="#220b38"
          transparent
          opacity={0.35}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <mesh position={[-35, -10, -80]} rotation={[0, 0.3, -0.15]}>
        <planeGeometry args={[110, 70]} />
        <meshBasicMaterial
          color="#0b2438"
          transparent
          opacity={0.32}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <mesh position={[0, 30, -90]}>
        <planeGeometry args={[140, 60]} />
        <meshBasicMaterial
          color="#1a082e"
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

  const isInsideShip = (x: number, y: number, z: number) => {
    return Math.abs(x) < 11.5 && y > -1.5 && y < 9.5 && z > -21.0 && z < 19.0
  }

  const generateOutsidePosition = (): [number, number, number] => {
    let x = (Math.random() - 0.5) * 160
    let y = (Math.random() - 0.5) * 110 + 6
    let z = -110 + Math.random() * 145

    // Ensure stars never spawn inside the spaceship cabin
    if (isInsideShip(x, y, z)) {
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
        if (isInsideShip(x, y, 35)) {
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
        size={0.24}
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

export function ShipAmbience({ active }: { active: boolean }) {
  useEffect(() => {
    if (!active) return

    // Looped MP3 soundtrack for the ship cabin (from uploaded user audio)
    const music = new Audio('/audio/ship-ambient.mp3')
    music.loop = true
    music.volume = 0.55
    let musicStarted = false

    const startMusic = () => {
      if (musicStarted) return
      music
        .play()
        .then(() => {
          musicStarted = true
        })
        .catch(() => {})
    }

    startMusic()
    window.addEventListener('pointerdown', startMusic)
    window.addEventListener('keydown', startMusic)
    window.addEventListener('click', startMusic)

    const audio = new AudioContext()
    const master = audio.createGain()
    master.gain.value = 0.08
    master.connect(audio.destination)
    const hum = audio.createOscillator()
    const low = audio.createGain()
    hum.type = 'sine'
    hum.frequency.value = 54
    low.gain.value = 0.2
    hum.connect(low).connect(master)
    hum.start()
    const drone = audio.createOscillator()
    const droneGain = audio.createGain()
    drone.type = 'sine'
    drone.frequency.value = 82
    droneGain.gain.value = 0.05
    drone.connect(droneGain).connect(master)
    drone.start()
    const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    let timer: ReturnType<typeof setTimeout>
    const hiss = () => {
      if (audio.state === 'closed') return
      const source = audio.createBufferSource()
      const filter = audio.createBiquadFilter()
      const gain = audio.createGain()
      source.buffer = buffer
      filter.type = 'lowpass'
      filter.frequency.value = 1200
      const now = audio.currentTime
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.3)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5)
      source.connect(filter).connect(gain).connect(master)
      source.start(now)
      source.stop(now + 2.6)
      timer = setTimeout(hiss, 11000)
    }
    void audio.resume().catch(() => {})
    timer = setTimeout(hiss, 1000)
    return () => {
      music.pause()
      music.currentTime = 0
      window.removeEventListener('pointerdown', startMusic)
      window.removeEventListener('keydown', startMusic)
      window.removeEventListener('click', startMusic)
      clearTimeout(timer)
      hum.stop()
      drone.stop()
      void audio.close()
    }
  }, [active])
  return null
}
