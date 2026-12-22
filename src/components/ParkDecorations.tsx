import { useEffect, useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import { RepeatWrapping, SRGBColorSpace, type MeshStandardMaterial } from 'three'
import stoneBrickUrl from '@/assets/stone-brick.png'
import { parkHeight, WATER } from '@/lib/parkWorld'

interface ParkDecorationsProps {
  nightFactor: number
  lanternMaterial: MeshStandardMaterial
}

export function ParkDecorations({ nightFactor, lanternMaterial }: ParkDecorationsProps) {
  const stoneSource = useTexture(stoneBrickUrl)
  const stoneTexture = useMemo(() => {
    const t = stoneSource.clone()
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(4, 4)
    t.colorSpace = SRGBColorSpace
    return t
  }, [stoneSource])

  useEffect(() => () => stoneTexture.dispose(), [stoneTexture])

  return (
    <group name="park-decorations">
      <ParkTrees />
      <LakePier />
      <PondBridge />
      <Gazebo lanternMaterial={lanternMaterial} nightFactor={nightFactor} />
      <Campfire nightFactor={nightFactor} stoneTexture={stoneTexture} />
      <Pathways stoneTexture={stoneTexture} />
      <LanternPosts lanternMaterial={lanternMaterial} nightFactor={nightFactor} stoneTexture={stoneTexture} />
      <ParkBenches />
      <PicnicTables />
      <WoodenFences />
      <RocksAndBoulders />
      <WaterLilyPads />
    </group>
  )
}

/**
 * 140+ thoughtfully placed trees of three distinct species:
 * - Pine / Conifer (tall dark green needle trees on ridges and groves)
 * - Deciduous / Oak (broad round leafy canopies in meadows and near paths)
 * - Birch (white bark, slender trunk with golden-green foliage)
 */
function ParkTrees() {
  const treeData = useMemo(() => {
    const list: Array<{ x: number; z: number; y: number; scale: number; type: 'pine' | 'oak' | 'birch' }> = []

    // 1. Perimeter dense pine ridge forest (radius 72 to 98)
    for (let i = 0; i < 70; i++) {
      const angle = (i / 70) * Math.PI * 2 + Math.sin(i * 3.1) * 0.15
      const dist = 76 + ((i * 17) % 22)
      const x = Math.cos(angle) * dist
      const z = Math.sin(angle) * dist
      const y = parkHeight(x, z)
      const scale = 0.9 + ((i * 7) % 10) * 0.08
      list.push({ x, z, y, scale, type: i % 5 === 0 ? 'birch' : 'pine' })
    }

    // 2. Pine groves and interior woodlands
    const groveCenters = [
      { cx: -42, cz: -22, count: 12, spread: 14, type: 'pine' as const },
      { cx: -10, cz: -32, count: 10, spread: 12, type: 'pine' as const },
      { cx: -54, cz: 12, count: 12, spread: 15, type: 'oak' as const },
      { cx: 36, cz: 28, count: 10, spread: 12, type: 'birch' as const },
      { cx: 48, cz: -32, count: 11, spread: 14, type: 'pine' as const },
      { cx: -22, cz: 30, count: 8, spread: 10, type: 'oak' as const },
      { cx: 12, cz: 32, count: 8, spread: 11, type: 'birch' as const },
      { cx: -28, cz: -48, count: 10, spread: 12, type: 'pine' as const },
    ]

    groveCenters.forEach((grove, gIdx) => {
      for (let i = 0; i < grove.count; i++) {
        const offsetAngle = (i / grove.count) * Math.PI * 2 + gIdx
        const r = 2.5 + ((i * 11) % grove.spread)
        const x = grove.cx + Math.cos(offsetAngle) * r
        const z = grove.cz + Math.sin(offsetAngle) * r
        const y = parkHeight(x, z)
        // Avoid water
        if (y < WATER + 0.2) continue
        const scale = 0.8 + ((i * 13) % 9) * 0.08
        list.push({ x, z, y, scale, type: grove.type })
      }
    })

    // 3. Solitary landmark shade trees along paths and shores
    const landmarks = [
      { x: 8, z: 12, type: 'oak' as const, scale: 1.25 },
      { x: -8, z: 2, type: 'oak' as const, scale: 1.15 },
      { x: 10, z: -10, type: 'birch' as const, scale: 1.1 },
      { x: -14, z: -12, type: 'pine' as const, scale: 1.3 },
      { x: 14, z: -28, type: 'birch' as const, scale: 1.05 },
      { x: 38, z: -5, type: 'oak' as const, scale: 1.2 },
      { x: -22, z: 16, type: 'birch' as const, scale: 1.1 },
      { x: 18, z: 20, type: 'oak' as const, scale: 1.2 },
      { x: -2, z: 22, type: 'birch' as const, scale: 1.1 },
    ]

    landmarks.forEach(lm => {
      const y = parkHeight(lm.x, lm.z)
      if (y >= WATER + 0.1) {
        list.push({ ...lm, y })
      }
    })

    return list
  }, [])

  return (
    <group name="trees">
      {treeData.map((t, idx) => (
        <group key={idx} position={[t.x, t.y, t.z]} scale={[t.scale, t.scale, t.scale]}>
          {t.type === 'pine' && <PineTree />}
          {t.type === 'oak' && <OakTree />}
          {t.type === 'birch' && <BirchTree />}
        </group>
      ))}
    </group>
  )
}

function PineTree() {
  return (
    <group>
      {/* Tall rustic wooden trunk */}
      <mesh position={[0, 2.4, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.42, 4.8, 8]} />
        <meshStandardMaterial color="#3b2413" roughness={0.92} />
      </mesh>
      {/* 4 tiered drooping needle foliage layers with realistic branch leaves */}
      {/* Tier 1 - Bottom wide branches */}
      <group position={[0, 3.2, 0]}>
        <mesh castShadow>
          <coneGeometry args={[2.5, 2.2, 8]} />
          <meshStandardMaterial color="#1a351d" roughness={0.88} />
        </mesh>
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh
            key={i}
            position={[Math.cos((i * Math.PI) / 4) * 1.8, -0.6, Math.sin((i * Math.PI) / 4) * 1.8]}
            rotation={[0.4, (i * Math.PI) / 4, 0]}
            castShadow
          >
            <coneGeometry args={[0.7, 1.2, 5]} />
            <meshStandardMaterial color="#214024" roughness={0.88} />
          </mesh>
        ))}
      </group>
      {/* Tier 2 - Mid branches */}
      <group position={[0, 4.6, 0]}>
        <mesh castShadow>
          <coneGeometry args={[2.0, 2.1, 8]} />
          <meshStandardMaterial color="#214024" roughness={0.88} />
        </mesh>
        {Array.from({ length: 6 }).map((_, i) => (
          <mesh
            key={i}
            position={[Math.cos((i * Math.PI) / 3) * 1.4, -0.5, Math.sin((i * Math.PI) / 3) * 1.4]}
            rotation={[0.35, (i * Math.PI) / 3, 0]}
            castShadow
          >
            <coneGeometry args={[0.55, 1.0, 5]} />
            <meshStandardMaterial color="#284e2c" roughness={0.88} />
          </mesh>
        ))}
      </group>
      {/* Tier 3 - Upper branches */}
      <mesh position={[0, 5.8, 0]} castShadow>
        <coneGeometry args={[1.5, 1.9, 7]} />
        <meshStandardMaterial color="#284e2c" roughness={0.88} />
      </mesh>
      {/* Tier 4 - Top crown needle tip */}
      <mesh position={[0, 6.9, 0]} castShadow>
        <coneGeometry args={[0.9, 1.8, 7]} />
        <meshStandardMaterial color="#305a35" roughness={0.88} />
      </mesh>
    </group>
  )
}

function OakTree() {
  return (
    <group>
      {/* Sturdy trunk with primary branches */}
      <mesh position={[0, 1.6, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.52, 3.2, 8]} />
        <meshStandardMaterial color="#4a331c" roughness={0.92} />
      </mesh>
      <mesh position={[0.4, 2.7, 0.2]} rotation={[0.3, 0, -0.4]} castShadow>
        <cylinderGeometry args={[0.16, 0.22, 1.4, 6]} />
        <meshStandardMaterial color="#4a331c" />
      </mesh>
      <mesh position={[-0.35, 2.6, -0.2]} rotation={[-0.25, 0, 0.45]} castShadow>
        <cylinderGeometry args={[0.16, 0.22, 1.3, 6]} />
        <meshStandardMaterial color="#4a331c" />
      </mesh>
      {/* Organic leafy canopy clusters */}
      <mesh position={[0, 4.0, 0]} castShadow>
        <sphereGeometry args={[2.0, 12, 10]} />
        <meshStandardMaterial color="#365e21" roughness={0.85} />
      </mesh>
      <mesh position={[1.1, 4.4, 0.6]} castShadow>
        <sphereGeometry args={[1.4, 10, 8]} />
        <meshStandardMaterial color="#416f28" roughness={0.85} />
      </mesh>
      <mesh position={[-1.0, 4.2, -0.5]} castShadow>
        <sphereGeometry args={[1.5, 10, 8]} />
        <meshStandardMaterial color="#30541d" roughness={0.85} />
      </mesh>
      <mesh position={[0.2, 4.9, -0.7]} castShadow>
        <sphereGeometry args={[1.3, 10, 8]} />
        <meshStandardMaterial color="#497c2e" roughness={0.85} />
      </mesh>
      <mesh position={[-0.4, 5.2, 0.5]} castShadow>
        <sphereGeometry args={[1.2, 10, 8]} />
        <meshStandardMaterial color="#3d6c26" roughness={0.85} />
      </mesh>
    </group>
  )
}

function BirchTree() {
  return (
    <group>
      {/* Slender pale trunk with bark markings */}
      <mesh position={[0, 2.4, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 4.8, 8]} />
        <meshStandardMaterial color="#e5e1d5" roughness={0.7} />
      </mesh>
      {[1.2, 2.1, 3.0, 3.8].map((y, idx) => (
        <mesh key={idx} position={[0, y, 0]}>
          <cylinderGeometry args={[0.18, 0.2, 0.12, 8]} />
          <meshStandardMaterial color="#383632" roughness={0.9} />
        </mesh>
      ))}
      {/* Delicate golden-lime leafy crown */}
      <mesh position={[0, 4.4, 0]} castShadow>
        <sphereGeometry args={[1.7, 10, 8]} />
        <meshStandardMaterial color="#5e882e" roughness={0.82} />
      </mesh>
      <mesh position={[0.5, 5.4, 0.3]} castShadow>
        <sphereGeometry args={[1.3, 10, 8]} />
        <meshStandardMaterial color="#72a138" roughness={0.82} />
      </mesh>
      <mesh position={[-0.4, 4.8, -0.4]} castShadow>
        <sphereGeometry args={[1.2, 10, 8]} />
        <meshStandardMaterial color="#557d28" roughness={0.82} />
      </mesh>
    </group>
  )
}

/**
 * Mirror Lake Wooden Pier & Dock (x: 17 to 28, z: -22)
 * Features wooden pilings, timber deck, mooring cleats, life ring, and a bench.
 */
function LakePier() {
  return (
    <group position={[17, WATER + 0.8, -22]}>
      {/* Wooden Dock Planks Deck */}
      <mesh position={[0, 0, 0]} receiveShadow castShadow>
        <boxGeometry args={[11, 0.22, 3.0]} />
        <meshStandardMaterial color="#7a5533" roughness={0.8} />
      </mesh>

      {/* Support Crossbeams */}
      {[-4.5, -1.5, 1.5, 4.5].map(x => (
        <mesh key={`beam-${x}`} position={[x, -0.22, 0]}>
          <boxGeometry args={[0.26, 0.24, 3.2]} />
          <meshStandardMaterial color="#54371d" />
        </mesh>
      ))}

      {/* Underwater Pilings / Posts */}
      {[-4.5, -1.5, 1.5, 4.5].flatMap(x =>
        [-1.3, 1.3].map(z => (
          <mesh key={`post-${x}-${z}`} position={[x, -1.2, z]} castShadow>
            <cylinderGeometry args={[0.14, 0.14, 2.4, 6]} />
            <meshStandardMaterial color="#422c18" roughness={0.9} />
          </mesh>
        ))
      )}

      {/* Mooring Bollards */}
      {[-4.2, 4.2].flatMap(x =>
        [-1.25, 1.25].map(z => (
          <mesh key={`bollard-${x}-${z}`} position={[x, 0.26, z]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 0.35, 6]} />
            <meshStandardMaterial color="#222" metalness={0.6} />
          </mesh>
        ))
      )}

      {/* Lifebuoy Ring on Dock Post */}
      <group position={[4.6, 0.5, 1.25]} rotation={[0, Math.PI / 2, 0]}>
        <mesh castShadow>
          <torusGeometry args={[0.24, 0.08, 8, 16]} />
          <meshStandardMaterial color="#d43828" roughness={0.5} />
        </mesh>
      </group>

      {/* Dock Bench at end of pier */}
      <group position={[4.2, 0.22, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 0.22, 0]} castShadow>
          <boxGeometry args={[1.4, 0.06, 0.4]} />
          <meshStandardMaterial color="#8b5e34" />
        </mesh>
        <mesh position={[0, 0.52, -0.18]} castShadow>
          <boxGeometry args={[1.4, 0.45, 0.06]} />
          <meshStandardMaterial color="#8b5e34" />
        </mesh>
        {[-0.6, 0.6].map(x => (
          <mesh key={x} position={[x, 0.2, 0]}>
            <boxGeometry args={[0.06, 0.4, 0.38]} />
            <meshStandardMaterial color="#222" />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/**
 * South Pond Arched Footbridge (x: -34, z: 34)
 * Allows walking smoothly between central park and southern meadows.
 */
function PondBridge() {
  return (
    <group position={[-34, WATER + 0.9, 34]}>
      {/* Arched Bridge Walkway Planks */}
      <mesh receiveShadow castShadow>
        <boxGeometry args={[3.4, 0.2, 9.6]} />
        <meshStandardMaterial color="#805634" roughness={0.8} />
      </mesh>

      {/* Bridge Arched Side Beams */}
      {[-1.6, 1.6].map(x => (
        <mesh key={`stringer-${x}`} position={[x, -0.15, 0]}>
          <boxGeometry args={[0.18, 0.35, 9.8]} />
          <meshStandardMaterial color="#52341c" />
        </mesh>
      ))}

      {/* Bridge Railings and Balusters */}
      {[-1.6, 1.6].map(x => (
        <group key={`bridge-rail-${x}`}>
          {/* Top handrail */}
          <mesh position={[x, 0.9, 0]} castShadow>
            <boxGeometry args={[0.12, 0.08, 9.8]} />
            <meshStandardMaterial color="#91643c" />
          </mesh>
          {/* Middle sub-rail */}
          <mesh position={[x, 0.45, 0]}>
            <boxGeometry args={[0.08, 0.06, 9.8]} />
            <meshStandardMaterial color="#91643c" />
          </mesh>
          {/* Vertical baluster posts */}
          {[-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2].map(z => (
            <mesh key={`post-${z}`} position={[x, 0.45, z]} castShadow>
              <boxGeometry args={[0.1, 0.9, 0.1]} />
              <meshStandardMaterial color="#5c3c21" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/**
 * Classic Octagonal Park Gazebo / Pavilion at (0, -18)
 * Complete with wooden deck, pillars, conical roof, interior benches, and hanging lantern.
 */
function Gazebo({
  lanternMaterial,
  nightFactor,
}: {
  lanternMaterial: MeshStandardMaterial
  nightFactor: number
}) {
  const radius = 3.2
  const pillarCount = 8

  return (
    <group position={[0, 0, -18]}>
      {/* Octagonal Wooden Deck Platform */}
      <mesh position={[0, 0.15, 0]} receiveShadow>
        <cylinderGeometry args={[radius, radius + 0.2, 0.3, pillarCount]} />
        <meshStandardMaterial color="#825c38" roughness={0.8} />
      </mesh>

      {/* Pillars */}
      {Array.from({ length: pillarCount }).map((_, i) => {
        const angle = (i / pillarCount) * Math.PI * 2
        const px = Math.cos(angle) * (radius - 0.28)
        const pz = Math.sin(angle) * (radius - 0.28)
        return (
          <mesh key={i} position={[px, 1.6, pz]} castShadow>
            <boxGeometry args={[0.18, 2.9, 0.18]} />
            <meshStandardMaterial color="#aa824f" roughness={0.7} />
          </mesh>
        )
      })}

      {/* Perimeter Railings (except entrance at south, angle ~ Math.PI / 2) */}
      {Array.from({ length: pillarCount }).map((_, i) => {
        if (i === 2) return null // Entrance gap
        const a1 = (i / pillarCount) * Math.PI * 2
        const a2 = ((i + 1) / pillarCount) * Math.PI * 2
        const mx = (Math.cos(a1) + Math.cos(a2)) * 0.5 * (radius - 0.28)
        const mz = (Math.sin(a1) + Math.sin(a2)) * 0.5 * (radius - 0.28)
        const rotY = Math.atan2(Math.sin(a2) - Math.sin(a1), Math.cos(a2) - Math.cos(a1))
        const length = 2 * (radius - 0.28) * Math.sin(Math.PI / pillarCount)

        return (
          <mesh key={`rail-${i}`} position={[mx, 0.85, mz]} rotation={[0, -rotY, 0]} castShadow>
            <boxGeometry args={[length, 0.08, 0.08]} />
            <meshStandardMaterial color="#8e683a" />
          </mesh>
        )
      })}

      {/* Pavilion Roof Structure */}
      <mesh position={[0, 3.9, 0]} castShadow receiveShadow>
        <coneGeometry args={[radius + 0.5, 1.8, pillarCount]} />
        <meshStandardMaterial color="#42553b" roughness={0.8} />
      </mesh>

      {/* Finial Spire */}
      <mesh position={[0, 5.0, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.16, 0.8, 6]} />
        <meshStandardMaterial color="#c29a50" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Hanging Brass Lantern in Center */}
      <group position={[0, 2.6, 0]}>
        {/* Chain / cord */}
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.5, 4]} />
          <meshStandardMaterial color="#222" />
        </mesh>
        {/* Lantern fixture */}
        <mesh material={lanternMaterial}>
          <boxGeometry args={[0.28, 0.38, 0.28]} />
        </mesh>
        {/* Warm night light */}
        <pointLight
          intensity={Math.max(0, nightFactor) * 2.8}
          distance={9}
          color="#ffaa33"
          decay={2}
        />
      </group>
    </group>
  )
}

/**
 * Campfire Circle at (-18, -4)
 * Stone ring, charred logs, glowing embers, and surrounding log benches.
 */
function Campfire({ nightFactor, stoneTexture }: { nightFactor: number; stoneTexture?: any }) {
  const stoneCount = 12
  const r = 1.3

  return (
    <group position={[-18, 0.05, -4]}>
      {/* Ash Bed */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.2, 16]} />
        <meshStandardMaterial color="#2b2825" roughness={1} />
      </mesh>

      {/* Ring of Fieldstones */}
      {Array.from({ length: stoneCount }).map((_, i) => {
        const a = (i / stoneCount) * Math.PI * 2
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * r, 0.12, Math.sin(a) * r]}
            scale={[1 + (i % 3) * 0.2, 0.8, 1 + ((i + 1) % 3) * 0.2]}
            castShadow
          >
            <dodecahedronGeometry args={[0.22, 0]} />
            <meshStandardMaterial color="#66625c" roughness={0.9} />
          </mesh>
        )
      })}

      {/* Firewood Logs */}
      {[-0.3, 0.3].map((angle, idx) => (
        <mesh key={idx} position={[0, 0.15, 0]} rotation={[0, angle, 0.15]} castShadow>
          <cylinderGeometry args={[0.12, 0.14, 1.4, 5]} />
          <meshStandardMaterial color="#3a2512" roughness={0.9} />
        </mesh>
      ))}

      {/* Glowing Hot Embers */}
      <mesh position={[0, 0.1, 0]}>
        <dodecahedronGeometry args={[0.42, 1]} />
        <meshStandardMaterial
          color="#ff3b00"
          emissive="#ff2200"
          emissiveIntensity={0.8 + nightFactor * 1.6}
          roughness={0.9}
        />
      </mesh>

      {/* Subtle Warm Flickering Campfire Light */}
      <pointLight
        position={[0, 0.4, 0]}
        intensity={0.6 + Math.max(0, nightFactor) * 1.8}
        distance={8}
        color="#ff7722"
        decay={2}
      />

      {/* Split-log Benches around fire */}
      {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((angle, idx) => {
        const bx = Math.cos(angle) * 2.8
        const bz = Math.sin(angle) * 2.8
        return (
          <group key={idx} position={[bx, 0, bz]} rotation={[0, -angle + Math.PI / 2, 0]}>
            <mesh position={[0, 0.25, 0]} castShadow>
              <boxGeometry args={[1.8, 0.18, 0.45]} />
              <meshStandardMaterial color="#6e4c2e" roughness={0.85} />
            </mesh>
            {[-0.6, 0.6].map(x => (
              <mesh key={x} position={[x, 0.12, 0]}>
                <boxGeometry args={[0.2, 0.24, 0.35]} />
                <meshStandardMaterial color="#47311e" />
              </mesh>
            ))}
          </group>
        )
      })}
    </group>
  )
}

/**
 * Winding Stone & Cobblestone Pathways connecting:
 * - Spawn plaza (0, 7)
 * - Gazebo (0, -18)
 * - Lake Dock (17, -22)
 * - Ranger Station (-14, 14)
 * - Lakeside Cottage (22, 4)
 * - Pond Footbridge (-34, 34)
 *
 * Uses continuous ribbon meshes with one large brick texture to prevent all mini-version z-fighting.
 */
function Pathways({ stoneTexture }: { stoneTexture: any }) {
  const pathSegments = useMemo(() => {
    const rawRoutes = [
      { x1: 0, z1: 7, x2: 0, z2: -16, width: 2.2 }, // Spawn to Gazebo
      { x1: 0, z1: -18, x2: 15, z2: -22, width: 2.0 }, // Gazebo to Lake Pier
      { x1: 0, z1: 7, x2: -12, z2: 14, width: 2.0 }, // Spawn to Ranger Station
      { x1: 0, z1: 7, x2: 20, z2: 4, width: 2.0 }, // Spawn to Lakeside Cottage
      { x1: 0, z1: 7, x2: -16, z2: -4, width: 1.8 }, // Spawn to Campfire
      { x1: -18, z1: -4, x2: -36, z2: -10, width: 1.8 }, // Campfire to Pine Grove Cabin
      { x1: 0, z1: 7, x2: -32, z2: 32, width: 2.0 }, // Spawn to South Footbridge
    ]

    return rawRoutes.map((r, i) => {
      const dx = r.x2 - r.x1
      const dz = r.z2 - r.z1
      const length = Math.hypot(dx, dz)
      const midX = (r.x1 + r.x2) / 2
      const midZ = (r.z1 + r.z2) / 2
      const angle = Math.atan2(dz, dx)
      const y = (parkHeight(r.x1, r.z1) + parkHeight(r.x2, r.z2)) / 2 + 0.05
      return { id: i, midX, midZ, y, length, width: r.width, angle }
    })
  }, [])

  return (
    <group name="pathways">
      {/* Circular Spawn Arrival Plaza with single large stone brick texture */}
      <mesh position={[0, parkHeight(0, 7) + 0.05, 7]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[4.2, 32]} />
        <meshStandardMaterial
          map={stoneTexture}
          color="#ffffff"
          roughness={0.9}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Continuous Unified Path Ribbons: Single large texture, zero mini planes, zero z-fighting */}
      {pathSegments.map(seg => (
        <mesh
          key={seg.id}
          position={[seg.midX, seg.y, seg.midZ]}
          rotation={[-Math.PI / 2, 0, -seg.angle + Math.PI / 2]}
          receiveShadow
        >
          <planeGeometry args={[seg.width, seg.length]} />
          <meshStandardMaterial
            map={stoneTexture}
            color="#ffffff"
            roughness={0.9}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
      ))}
    </group>
  )
}

/**
 * Lamp Posts with Evening Lanterns lining the park trails
 */
function LanternPosts({
  lanternMaterial,
  nightFactor,
  stoneTexture,
}: {
  lanternMaterial: MeshStandardMaterial
  nightFactor: number
  stoneTexture?: any
}) {
  const posts = [
    { x: -3.5, z: 2.5 },
    { x: 3.5, z: 2.5 },
    { x: 0, z: -8 },
    { x: 8, z: -19 },
    { x: -8, z: 9 },
    { x: 12, z: 5 },
    { x: -10, z: -2 },
    { x: -24, z: -6 },
    { x: -22, z: 22 },
    { x: -33, z: 28 },
    { x: 15, z: -20 },
  ]

  const lightIntensity = Math.max(0, nightFactor) * 2.2

  return (
    <group name="lamp-posts">
      {posts.map((p, i) => {
        const y = parkHeight(p.x, p.z)
        return (
          <group key={i} position={[p.x, y, p.z]}>
            {/* Stone Base with Brick Texture */}
            <mesh position={[0, 0.15, 0]} castShadow>
              <boxGeometry args={[0.36, 0.3, 0.36]} />
              <meshStandardMaterial map={stoneTexture} color="#ffffff" roughness={0.9} />
            </mesh>
            {/* Wrought Iron Post */}
            <mesh position={[0, 1.4, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.08, 2.5, 6]} />
              <meshStandardMaterial color="#222" metalness={0.7} roughness={0.4} />
            </mesh>
            {/* Curved Arm Bracket */}
            <mesh position={[0.2, 2.6, 0]} castShadow>
              <boxGeometry args={[0.42, 0.06, 0.06]} />
              <meshStandardMaterial color="#222" metalness={0.7} roughness={0.4} />
            </mesh>
            {/* Lantern Fixture */}
            <mesh position={[0.38, 2.45, 0]} material={lanternMaterial} castShadow>
              <boxGeometry args={[0.22, 0.32, 0.22]} />
            </mesh>
            {/* Point Light for trail illumination at night */}
            <pointLight
              position={[0.38, 2.45, 0]}
              intensity={lightIntensity}
              distance={8}
              color="#ffaa33"
              decay={2}
            />
          </group>
        )
      })}
    </group>
  )
}

/**
 * Park Benches along scenic views
 */
function ParkBenches() {
  const benches = [
    { x: 3.5, z: 8.5, rot: -0.4 },
    { x: -3.5, z: 8.5, rot: 0.4 },
    { x: 8, z: -14, rot: -0.8 },
    { x: -14, z: 8, rot: 0.7 },
    { x: 20, z: -8, rot: -0.2 },
    { x: -28, z: 32, rot: 0.4 },
  ]

  return (
    <group name="benches">
      {benches.map((b, i) => {
        const y = parkHeight(b.x, b.z)
        return (
          <group key={i} position={[b.x, y, b.z]} rotation={[0, b.rot, 0]}>
            {/* Bench Seat */}
            <mesh position={[0, 0.45, 0]} castShadow>
              <boxGeometry args={[1.5, 0.06, 0.45]} />
              <meshStandardMaterial color="#825732" roughness={0.8} />
            </mesh>
            {/* Bench Backrest */}
            <mesh position={[0, 0.78, -0.2]} castShadow>
              <boxGeometry args={[1.5, 0.45, 0.06]} />
              <meshStandardMaterial color="#825732" roughness={0.8} />
            </mesh>
            {/* Cast Iron Legs */}
            {[-0.65, 0.65].map(x => (
              <mesh key={x} position={[x, 0.28, 0]}>
                <boxGeometry args={[0.06, 0.56, 0.42]} />
                <meshStandardMaterial color="#222" metalness={0.7} />
              </mesh>
            ))}
          </group>
        )
      })}
    </group>
  )
}

/**
 * Wooden Picnic Tables with attached bench seating
 */
function PicnicTables() {
  const tables = [
    { x: 12, z: -15, rot: 0.3 },
    { x: -8, z: 18, rot: -0.2 },
    { x: 28, z: 12, rot: 0.5 },
  ]

  return (
    <group name="picnic-tables">
      {tables.map((t, i) => {
        const y = parkHeight(t.x, t.z)
        return (
          <group key={i} position={[t.x, y, t.z]} rotation={[0, t.rot, 0]}>
            {/* Tabletop */}
            <mesh position={[0, 0.8, 0]} castShadow>
              <boxGeometry args={[2.0, 0.08, 0.9]} />
              <meshStandardMaterial color="#7a5231" roughness={0.85} />
            </mesh>
            {/* Benches on both sides */}
            {[-0.75, 0.75].map(z => (
              <mesh key={z} position={[0, 0.45, z]} castShadow>
                <boxGeometry args={[2.0, 0.06, 0.32]} />
                <meshStandardMaterial color="#7a5231" roughness={0.85} />
              </mesh>
            ))}
            {/* A-frame Timber Legs */}
            {[-0.8, 0.8].map(x => (
              <mesh key={x} position={[x, 0.42, 0]} castShadow>
                <boxGeometry args={[0.1, 0.84, 1.4]} />
                <meshStandardMaterial color="#553820" />
              </mesh>
            ))}
          </group>
        )
      })}
    </group>
  )
}

/**
 * Split-Rail Wooden Fences along paths and borders
 */
function WoodenFences() {
  const fencePosts = [
    // Lake overlook fence
    { x: 14, z: -16 },
    { x: 16.5, z: -16 },
    { x: 19, z: -16 },
    { x: 21.5, z: -16 },
    // Ranger station yard fence
    { x: -18, z: 18 },
    { x: -18, z: 15.5 },
    { x: -18, z: 13 },
    { x: -18, z: 10.5 },
  ]

  return (
    <group name="fences">
      {fencePosts.map((p, i) => {
        const y = parkHeight(p.x, p.z)
        return (
          <group key={i} position={[p.x, y, p.z]}>
            {/* Fence Post */}
            <mesh position={[0, 0.6, 0]} castShadow>
              <boxGeometry args={[0.14, 1.2, 0.14]} />
              <meshStandardMaterial color="#6e4b2d" roughness={0.9} />
            </mesh>
            {/* Horizontal Split Rails */}
            {i % 4 !== 3 && (
              <>
                <mesh position={[1.25, 0.4, 0]} castShadow>
                  <boxGeometry args={[2.4, 0.08, 0.08]} />
                  <meshStandardMaterial color="#7d5635" roughness={0.9} />
                </mesh>
                <mesh position={[1.25, 0.85, 0]} castShadow>
                  <boxGeometry args={[2.4, 0.08, 0.08]} />
                  <meshStandardMaterial color="#7d5635" roughness={0.9} />
                </mesh>
              </>
            )}
          </group>
        )
      })}
    </group>
  )
}

/**
 * Natural Low-Poly Granite Rocks and Mossy Boulders
 */
function RocksAndBoulders() {
  const rocks = [
    { x: -8, z: -6, scale: 1.2 },
    { x: -24, z: 8, scale: 1.5 },
    { x: 18, z: -12, scale: 1.4 },
    { x: 38, z: -18, scale: 1.8 },
    { x: -44, z: 18, scale: 1.6 },
    { x: 12, z: 28, scale: 1.3 },
    { x: -20, z: -38, scale: 2.1 },
    { x: 32, z: 38, scale: 1.7 },
  ]

  return (
    <group name="rocks">
      {rocks.map((r, i) => {
        const y = parkHeight(r.x, r.z) + 0.2
        return (
          <mesh
            key={i}
            position={[r.x, y, r.z]}
            scale={[r.scale, r.scale * 0.55, r.scale * 0.85]}
            castShadow
            receiveShadow
          >
            <sphereGeometry args={[0.8, 10, 8]} />
            <meshStandardMaterial color="#4e4d46" roughness={0.95} />
          </mesh>
        )
      })}
    </group>
  )
}

/**
 * Water Lily Pads on Lake and Pond surfaces
 */
function WaterLilyPads() {
  const pads = [
    // Mirror Lake pads
    { x: 24, z: -18, r: 0.7 },
    { x: 26, z: -19, r: 0.5 },
    { x: 22, z: -26, r: 0.65 },
    { x: 23.5, z: -27, r: 0.55 },
    // North Lily Pond pads
    { x: -35, z: -40, r: 0.75 },
    { x: -37, z: -41, r: 0.6 },
    { x: -34, z: -43, r: 0.8 },
    { x: -40, z: -39, r: 0.7 },
  ]

  return (
    <group name="water-lily-pads">
      {pads.map((p, i) => (
        <group key={i} position={[p.x, WATER + 0.02, p.z]}>
          {/* Green Lily Pad */}
          <mesh rotation={[-Math.PI / 2, 0, i * 0.8]}>
            <circleGeometry args={[p.r, 14, 0, Math.PI * 1.85]} />
            <meshStandardMaterial color="#2d6e32" roughness={0.4} />
          </mesh>
          {/* Pink/White Water Lily Blossom */}
          <mesh position={[0.1, 0.04, 0.1]}>
            <coneGeometry args={[0.14, 0.12, 6]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#f0a8bf' : '#fcf5e3'} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
