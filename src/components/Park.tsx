import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  PointsMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three'
import grassUrl from '@/assets/park-grass.png'
import { useMapTravel } from './MapTravel'
import { houses, inLake, lakes, parkHeight, terrainVertexHeight, WATER } from '@/lib/parkWorld'
import { ParkHouses } from './ParkHouses'
import { ParkDecorations } from './ParkDecorations'
import { ParkItems } from './ParkItems'
import { ParkRain, DeadPlayerModels } from './ParkWeather'
import { NightCrickets } from './ParkAudio'

interface ParkProps {
  submerged: React.MutableRefObject<boolean>
  player?: RefObject<Vector3>
  active?: boolean
  onHeal?: (amount: number) => void
}

export function Park({ submerged, player, active = false, onHeal = () => {} }: ParkProps) {
  const source = useTexture(grassUrl)

  // Expanded 220x220 terrain grid with natural perimeter mountain boundary ridges
  const ground = useMemo(() => {
    const geometry = new PlaneGeometry(220, 220, 220, 220)
    geometry.rotateX(-Math.PI / 2)
    const positions = geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      positions.setY(i, terrainVertexHeight(positions.getX(i), positions.getZ(i)))
    }
    geometry.computeVertexNormals()
    return geometry
  }, [])

  const texture = useMemo(() => {
    const t = source.clone()
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(72, 72)
    t.colorSpace = SRGBColorSpace
    return t
  }, [source])

  // Shared dynamic materials for house windows and lanterns that illuminate at night
  const windowMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#7aa8c2',
        roughness: 0.2,
        metalness: 0.1,
        emissive: new Color('#000000'),
        emissiveIntensity: 0,
      }),
    []
  )

  const lanternMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        color: '#44413a',
        roughness: 0.4,
        emissive: new Color('#000000'),
        emissiveIntensity: 0,
      }),
    []
  )

  const [nightFactor, setNightFactor] = useState(0)
  const [daylightFactor, setDaylightFactor] = useState(1)

  useEffect(() => {
    return () => {
      texture.dispose()
      ground.dispose()
      windowMaterial.dispose()
      lanternMaterial.dispose()
    }
  }, [texture, ground, windowMaterial, lanternMaterial])

  return (
    <>
      <ParkSky
        submerged={submerged}
        onCycleUpdate={(nf, dl) => {
          setNightFactor(nf)
          setDaylightFactor(dl)
          // Update dynamic window and lantern glow
          windowMaterial.color.set(dl > 0.4 ? '#7aa8c2' : '#ffc46b')
          windowMaterial.emissive.set('#ffa022')
          windowMaterial.emissiveIntensity = nf * 1.8

          lanternMaterial.color.set(dl > 0.4 ? '#44413a' : '#ffe17d')
          lanternMaterial.emissive.set('#ffaa22')
          lanternMaterial.emissiveIntensity = nf * 2.4
        }}
      />

      {/* Daytime Drifting Cumulus Clouds */}
      <ParkClouds daylight={daylightFactor} />

      {/* Dynamic Rain Weather System */}
      <ParkRain />

      {/* Nighttime Shooting Stars */}
      <ShootingStars nightFactor={nightFactor} />

      {/* Expanded Lush Grass Ground Mesh */}
      <mesh geometry={ground} receiveShadow>
        <meshStandardMaterial map={texture} color="#8db056" roughness={0.96} />
      </mesh>

      {/* 3D Flora: Grass Field */}
      <Grass />

      {/* Nighttime Bio-luminescent Fireflies */}
      <Fireflies nightFactor={nightFactor} />

      {/* 8 Detailed Architectural Houses & Porches with Glowing Windows and Interior Decor */}
      <ParkHouses
        nightFactor={nightFactor}
        windowMaterial={windowMaterial}
        lanternMaterial={lanternMaterial}
      />

      {/* Park Features & Decorations: Trees, Pier, Footbridge, Gazebo, Campfire, Paths, Lamps, Benches */}
      <ParkDecorations nightFactor={nightFactor} lanternMaterial={lanternMaterial} />

      {/* Atmospheric Dead Player Models with Black Eyes, Blue Blood and Guts */}
      <DeadPlayerModels />

      {/* Interactive Grabbable Rocks, Twigs, and Healing Cabin Apples */}
      {player && <ParkItems player={player} active={active} onHeal={onHeal} />}

      {/* Water Lakes with Specular Reflections and Z-Fighting Prevention */}
      {lakes.map((l, i) => (
        <mesh key={i} position={[l.x, WATER, l.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[l.r, 64]} />
          <meshStandardMaterial
            color="#2784a8"
            roughness={0.16}
            metalness={0.3}
            transparent
            opacity={0.82}
            side={DoubleSide}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      ))}
    </>
  )
}

/**
 * Puffy low-poly cumulus clouds drifting across the daytime sky
 */
function ParkClouds({ daylight }: { daylight: number }) {
  const cloudsRef = useRef<Group>(null)

  const cloudClusters = useMemo(() => {
    return [
      { x: -50, y: 48, z: -35, scale: 1.2, speed: 0.8 },
      { x: 20, y: 52, z: -60, scale: 1.5, speed: 0.6 },
      { x: -25, y: 44, z: 25, scale: 1.1, speed: 0.9 },
      { x: 55, y: 49, z: 10, scale: 1.4, speed: 0.7 },
      { x: -70, y: 54, z: 50, scale: 1.3, speed: 0.75 },
      { x: 10, y: 46, z: -10, scale: 1.0, speed: 0.85 },
      { x: 65, y: 55, z: -40, scale: 1.6, speed: 0.65 },
    ]
  }, [])

  useFrame((_, delta) => {
    if (!cloudsRef.current) return
    cloudsRef.current.children.forEach((cloud, idx) => {
      const data = cloudClusters[idx]
      if (!data) return
      cloud.position.x += delta * data.speed * 1.5
      // Wrap around when past boundary
      if (cloud.position.x > 115) {
        cloud.position.x = -115
      }
    })
  })

  const cloudColor = useMemo(() => {
    return new Color('#ffffff').lerp(new Color('#fcd1aa'), Math.max(0, 1 - daylight))
  }, [daylight])

  if (daylight < 0.05) return null

  return (
    <group ref={cloudsRef} name="clouds">
      {cloudClusters.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={[c.scale, c.scale * 0.55, c.scale]}>
          {/* Cloud puffed spheres */}
          <mesh position={[0, 0, 0]}>
            <dodecahedronGeometry args={[5.5, 1]} />
            <meshStandardMaterial color={cloudColor} roughness={0.9} transparent opacity={daylight * 0.85} depthWrite={false} />
          </mesh>
          <mesh position={[3.8, -0.4, 0.8]}>
            <dodecahedronGeometry args={[4.2, 1]} />
            <meshStandardMaterial color={cloudColor} roughness={0.9} transparent opacity={daylight * 0.85} depthWrite={false} />
          </mesh>
          <mesh position={[-3.6, -0.3, -0.6]}>
            <dodecahedronGeometry args={[4.0, 1]} />
            <meshStandardMaterial color={cloudColor} roughness={0.9} transparent opacity={daylight * 0.85} depthWrite={false} />
          </mesh>
          <mesh position={[1.2, 1.2, -0.4]}>
            <dodecahedronGeometry args={[3.8, 1]} />
            <meshStandardMaterial color={cloudColor} roughness={0.9} transparent opacity={daylight * 0.85} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/**
 * Occasional luminous shooting stars streaking across the night sky
 */
function ShootingStars({ nightFactor }: { nightFactor: number }) {
  const meshRef = useRef<Mesh>(null)
  const anim = useRef({ active: false, t: 0, start: new Vector3(), end: new Vector3() })
  const nextSpawn = useRef(3.5)

  useFrame((_, delta) => {
    if (nightFactor < 0.4) {
      if (meshRef.current) meshRef.current.visible = false
      return
    }

    if (!anim.current.active) {
      nextSpawn.current -= delta
      if (nextSpawn.current <= 0) {
        // Spawn a new shooting star across upper dome
        const theta = Math.random() * Math.PI * 2
        const phi = Math.random() * 0.4 + 0.2 // High in sky
        const r = 110
        const sx = r * Math.sin(phi) * Math.cos(theta)
        const sy = r * Math.cos(phi)
        const sz = r * Math.sin(phi) * Math.sin(theta)

        // Trajectory vector
        const dx = (Math.random() - 0.5) * 35 - sx * 0.15
        const dy = -15 - Math.random() * 15
        const dz = (Math.random() - 0.5) * 35 - sz * 0.15

        anim.current = {
          active: true,
          t: 0,
          start: new Vector3(sx, sy, sz),
          end: new Vector3(sx + dx, sy + dy, sz + dz),
        }
        nextSpawn.current = 4.0 + Math.random() * 4.0
      }
    } else {
      anim.current.t += delta * 1.6 // Duration ~0.6s
      if (anim.current.t >= 1) {
        anim.current.active = false
        if (meshRef.current) meshRef.current.visible = false
      } else if (meshRef.current) {
        const cur = anim.current.start.clone().lerp(anim.current.end, anim.current.t)
        meshRef.current.position.copy(cur)
        meshRef.current.lookAt(anim.current.end)
        meshRef.current.visible = true
      }
    }
  })

  return (
    <mesh ref={meshRef} visible={false}>
      {/* Tapered luminous streak */}
      <cylinderGeometry args={[0.08, 0.45, 5.0, 6]} />
      <meshBasicMaterial color="#eef8ff" fog={false} />
    </mesh>
  )
}

function Grass() {
  const instances = useRef<InstancedMesh>(null)
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 256
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, 256, 256)

    // Realistic grass clump with natural curvature, tapering blades and rich meadow gradients
    const bladeConfigs = [
      { x: 128, curve: -45, height: 235, width: 8.5 },
      { x: 110, curve: -55, height: 205, width: 7.5 },
      { x: 146, curve: 42, height: 215, width: 8.0 },
      { x: 95, curve: -70, height: 180, width: 7.0 },
      { x: 160, curve: 65, height: 190, width: 7.2 },
      { x: 122, curve: -15, height: 248, width: 9.0 },
      { x: 134, curve: 18, height: 242, width: 8.8 },
      { x: 80, curve: -85, height: 155, width: 6.5 },
      { x: 175, curve: 80, height: 160, width: 6.8 },
      { x: 102, curve: -35, height: 220, width: 7.8 },
      { x: 152, curve: 32, height: 225, width: 8.0 },
      { x: 128, curve: 5, height: 252, width: 9.2 },
      { x: 68, curve: -95, height: 135, width: 6.0 },
      { x: 188, curve: 92, height: 140, width: 6.2 },
    ]

    for (const b of bladeConfigs) {
      const startX = b.x
      const startY = 256
      const endX = b.x + b.curve
      const endY = 256 - b.height
      const ctrlX = b.x + b.curve * 0.45
      const ctrlY = 256 - b.height * 0.65

      const grad = ctx.createLinearGradient(0, startY, 0, endY)
      grad.addColorStop(0, '#26441b') // Dark root green
      grad.addColorStop(0.35, '#3c6e21') // Rich meadow green
      grad.addColorStop(0.7, '#5ea12e') // Vibrant blade body
      grad.addColorStop(1, '#a2cc48') // Sunlit golden-green tip

      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.moveTo(startX - b.width / 2, startY)
      ctx.quadraticCurveTo(ctrlX - b.width / 3, ctrlY, endX, endY)
      ctx.quadraticCurveTo(ctrlX + b.width / 3, ctrlY, startX + b.width / 2, startY)
      ctx.closePath()
      ctx.fill()

      // Central blade spine highlight for 3D realism
      ctx.strokeStyle = 'rgba(185, 230, 95, 0.32)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(startX, startY)
      ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY)
      ctx.stroke()
    }

    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    return tex
  }, [])

  useEffect(() => {
    const dummy = new Object3D()
    let count = 0
    for (let i = 0; i < 5500; i++) {
      const radius = Math.sqrt((i + 1) / 5500) * 88
      const angle = i * 2.39996323
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius

      if (inLake(x, z) || houses.some(h => Math.abs(x - h.x) < 5 && Math.abs(z - h.z) < 5)) continue
      if (Math.hypot(x, z - 7) < 4.5) continue

      const scale = 0.55 + (Math.sin(i * 4) + 1) * 0.22
      // 3 intersecting planes at 60 degree angles for full 3D volumetric tuft depth
      for (let cross = 0; cross < 3; cross++) {
        dummy.position.set(x, parkHeight(x, z) + scale / 2 - 0.04, z)
        dummy.rotation.y = i + (cross * Math.PI) / 3
        dummy.scale.set(scale, scale, scale)
        dummy.updateMatrix()
        instances.current?.setMatrixAt(count++, dummy.matrix)
      }
    }
    if (instances.current) {
      instances.current.count = count
      instances.current.instanceMatrix.needsUpdate = true
    }
    return () => texture.dispose()
  }, [texture])

  return (
    <instancedMesh ref={instances} args={[undefined, undefined, 16500]} frustumCulled={false}>
      <planeGeometry args={[1.2, 1.2]} />
      <meshStandardMaterial
        map={texture}
        transparent
        alphaTest={0.25}
        side={DoubleSide}
        roughness={0.88}
      />
    </instancedMesh>
  )
}

/**
 * Bio-luminescent fireflies dancing gently above the grass and lakes at night
 */
function Fireflies({ nightFactor }: { nightFactor: number }) {
  const instances = useRef<InstancedMesh>(null)

  const fireflyData = useMemo(() => {
    const list: Array<{ x: number; z: number; baseY: number; phase: number; speed: number }> = []
    for (let i = 0; i < 60; i++) {
      const angle = i * 2.11
      const r = 8 + ((i * 19) % 65)
      const x = Math.cos(angle) * r
      const z = Math.sin(angle) * r
      const baseY = parkHeight(x, z) + 0.6 + (i % 5) * 0.35
      list.push({
        x,
        z,
        baseY,
        phase: i * 1.3,
        speed: 0.8 + ((i * 7) % 5) * 0.15,
      })
    }
    return list
  }, [])

  useFrame(({ clock }) => {
    if (!instances.current) return
    if (nightFactor < 0.2) {
      instances.current.visible = false
      return
    }
    instances.current.visible = true

    const dummy = new Object3D()
    const t = clock.elapsedTime

    fireflyData.forEach((f, i) => {
      // Wandering 3D drift
      const x = f.x + Math.sin(t * f.speed * 0.7 + f.phase) * 1.4
      const y = f.baseY + Math.sin(t * f.speed * 1.2 + f.phase * 1.5) * 0.45
      const z = f.z + Math.cos(t * f.speed * 0.6 + f.phase * 0.8) * 1.4

      // Biological pulsating glow: periodic flash
      const pulse = Math.sin(t * 2.2 + f.phase * 2) ** 4
      const scale = (0.045 + pulse * 0.065) * nightFactor

      dummy.position.set(x, y, z)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()

      instances.current?.setMatrixAt(i, dummy.matrix)
    })

    instances.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={instances} args={[undefined, undefined, 60]} frustumCulled={false} visible={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial color="#e5ff44" fog={false} />
    </instancedMesh>
  )
}



function Starfield({ nightFactor }: { nightFactor: number }) {
  const pointsRef = useRef<Points>(null)
  const [geometry] = useState(() => {
    const geo = new BufferGeometry()
    const count = 650
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(Math.random() * 0.82 + 0.18)
      const r = 135
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.cos(phi)
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    }
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
    return geo
  })

  useFrame(() => {
    if (pointsRef.current) {
      const mat = pointsRef.current.material as PointsMaterial
      mat.opacity = Math.max(0, Math.min(1, nightFactor))
      mat.transparent = true
    }
  })

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial size={1.8} color="#f0f5ff" transparent opacity={0} sizeAttenuation={false} depthWrite={false} />
    </points>
  )
}

/**
 * 10-Minute Full Day-Night Cycle:
 * - Exactly 5 minutes of Day (0s to 300s)
 * - Exactly 5 minutes of Night (300s to 600s)
 * - Authentic procedural nighttime cricket chorus that sings at night
 */
function ParkSky({
  submerged,
  onCycleUpdate,
}: {
  submerged: React.MutableRefObject<boolean>
  onCycleUpdate: (nightFactor: number, daylight: number) => void
}) {
  const { scene } = useThree()
  const { audio } = useMapTravel()
  const elapsed = useRef(60)
  const sun = useRef<Mesh>(null)
  const moon = useRef<Mesh>(null)
  const light = useRef<DirectionalLight>(null)
  const ambient = useRef<HemisphereLight>(null)
  const crickets = useRef<NightCrickets | null>(null)
  const [nightFactorState, setNightFactorState] = useState(0)

  useEffect(() => {
    const oldFog = scene.fog
    const oldBackground = scene.background
    scene.background = new Color('#82c7ee')
    scene.fog = new Fog('#82c7ee', 35, 140)

    if (typeof window !== 'undefined') {
      ;(window as unknown as { __setParkTime?: (t: number) => void }).__setParkTime = (time: number) => {
        elapsed.current = time
      }
      ;(window as unknown as { __getParkTime?: () => number }).__getParkTime = () => elapsed.current
    }

    const cricketAudio = new NightCrickets(audio.current)
    crickets.current = cricketAudio

    const resumeAudio = () => {
      if (audio.current && audio.current.state === 'suspended') {
        void audio.current.resume().catch(() => {})
      }
      if (audio.current && !cricketAudio) {
        crickets.current = new NightCrickets(audio.current)
      }
    }

    window.addEventListener('pointerdown', resumeAudio)
    window.addEventListener('keydown', resumeAudio)
    resumeAudio()

    return () => {
      window.removeEventListener('pointerdown', resumeAudio)
      window.removeEventListener('keydown', resumeAudio)
      cricketAudio.dispose()
      crickets.current = null
      scene.fog = oldFog
      scene.background = oldBackground
    }
  }, [scene, audio])

  useFrame((_, delta) => {
    elapsed.current += delta

    const CYCLE_LENGTH = 600
    const DAY_LENGTH = 300
    const t = elapsed.current % CYCLE_LENGTH

    let daylight = 0
    let sunsetFactor = 0

    if (t < DAY_LENGTH) {
      if (t < 35) {
        daylight = t / 35
        sunsetFactor = Math.sin((t / 35) * Math.PI)
      } else if (t > 250) {
        daylight = (300 - t) / 50
        sunsetFactor = Math.sin(((300 - t) / 50) * Math.PI)
      } else {
        daylight = 1
      }
    } else {
      daylight = 0
    }

    const nightFactor = 1 - daylight
    setNightFactorState(nightFactor)
    onCycleUpdate(nightFactor, daylight)

    // Natural sunset color progression: golden hour -> warm crimson amber -> dusk twilight -> night
    const daySkyColor = new Color('#84c8ee')
    const goldenSkyColor = new Color('#f49b42')
    const sunsetSkyColor = new Color('#c84528')
    const twilightDuskColor = new Color('#2a1438')
    const nightSkyColor = new Color('#060b18')

    let currentSky: Color
    if (sunsetFactor > 0.05) {
      const warmSky = goldenSkyColor.clone().lerp(sunsetSkyColor, Math.max(0, 1 - daylight))
      currentSky = daySkyColor.clone().lerp(warmSky, sunsetFactor)
      if (daylight < 0.25) {
        currentSky.lerp(twilightDuskColor, (0.25 - daylight) / 0.25)
      }
    } else {
      currentSky = nightSkyColor.clone().lerp(daySkyColor, daylight)
    }

    if (scene.background instanceof Color) {
      scene.background.copy(submerged.current ? new Color('#126582') : currentSky)
    }
    if (scene.fog instanceof Fog) {
      scene.fog.color.copy(scene.background as Color)
      scene.fog.near = submerged.current ? 0.2 : 35
      scene.fog.far = submerged.current ? 13 : 140
    }

    if (t < DAY_LENGTH) {
      const sunAngle = (t / DAY_LENGTH) * Math.PI
      const sx = -Math.cos(sunAngle) * 110
      const sy = Math.sin(sunAngle) * 95
      sun.current?.position.set(sx, sy, -50)
      moon.current?.position.set(sx, -sy, -50)

      if (light.current) {
        light.current.position.set(sx, sy, -40)
        light.current.intensity = daylight * 2.4 + 0.08
        light.current.color.set(sunsetFactor > 0.3 ? '#f78d48' : '#fff4d4')
      }
      if (sun.current) {
        const mat = sun.current.material as MeshBasicMaterial
        mat.color.set(sunsetFactor > 0.3 ? '#ff6c24' : '#ffea9f')
      }
    } else {
      const nightTime = t - DAY_LENGTH
      const moonAngle = (nightTime / (CYCLE_LENGTH - DAY_LENGTH)) * Math.PI
      const mx = -Math.cos(moonAngle) * 110
      const my = Math.sin(moonAngle) * 95
      moon.current?.position.set(mx, my, -50)
      sun.current?.position.set(mx, -my, -50)

      if (light.current) {
        light.current.position.set(mx, my, -40)
        light.current.intensity = 0.22
        light.current.color.set('#cce0ff')
      }
    }

    if (ambient.current) {
      ambient.current.intensity = 0.12 + daylight * 1.15
      ambient.current.color.set(daylight > 0.3 ? '#b4d6f5' : '#2b3852')
      ambient.current.groundColor.set(daylight > 0.3 ? '#3b4827' : '#141a10')
    }

    if (crickets.current) {
      crickets.current.setNightVolume(nightFactor)
    }
  })

  return (
    <>
      <hemisphereLight ref={ambient} args={['#b4d6f5', '#3b4827', 1]} />
      <directionalLight ref={light} intensity={2} castShadow />

      <mesh ref={sun}>
        <sphereGeometry args={[3.2, 20, 16]} />
        <meshBasicMaterial color="#ffea9f" fog={false} />
      </mesh>

      <mesh ref={moon}>
        <sphereGeometry args={[2.2, 20, 16]} />
        <meshBasicMaterial color="#d4e5f7" fog={false} />
      </mesh>

      <Starfield nightFactor={nightFactorState} />
    </>
  )
}
