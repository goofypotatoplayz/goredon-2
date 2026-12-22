import { Text, useTexture } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Group, RepeatWrapping, SRGBColorSpace } from 'three'
import deckMetal from '@/assets/deck-metal.png'

/** High-tech futuristic ship interior with glowing conduits, holographic displays and reactor core */
export function ShipInterior() {
  const source = useTexture(deckMetal)
  const floor = useMemo(() => {
    const texture = source.clone()
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.repeat.set(6, 11)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    texture.needsUpdate = true
    return texture
  }, [source])

  useEffect(() => () => floor.dispose(), [floor])

  return (
    <>
      {/* Main Metallic Deck Floor */}
      <mesh position={[0, -0.11, -1]} receiveShadow>
        <boxGeometry args={[18, 0.22, 34]} />
        <meshStandardMaterial map={floor} color="#353e43" roughness={0.78} metalness={0.65} />
      </mesh>

      {/* Ceiling Structural Panels */}
      <mesh position={[0, 7.9, -1]}>
        <boxGeometry args={[18, 0.2, 34]} />
        <meshStandardMaterial color="#222b2f" metalness={0.7} roughness={0.5} />
      </mesh>

      {/* Fore & Aft Bulkhead Walls */}
      {[-18, 16].map(z => (
        <mesh key={z} position={[0, 4, z]}>
          <boxGeometry args={[18, 8, 0.2]} />
          <meshStandardMaterial color="#303a3e" metalness={0.75} roughness={0.48} />
        </mesh>
      ))}

      {/* Side Walls and Large Panoramic Observation Windows */}
      {[-1, 1].map(side => (
        <group key={side}>
          {[1.3, 6.7].map(y => (
            <mesh key={y} position={[side * 8.95, y, -1]}>
              <boxGeometry args={[0.2, 2.6, 34]} />
              <meshStandardMaterial color="#29343a" metalness={0.68} roughness={0.55} />
            </mesh>
          ))}
          {[-16.5, -10, -4, 2, 8, 14.5].map((z, i) => (
            <mesh key={z} position={[side * 8.95, 4, z]}>
              <boxGeometry args={[0.2, 2.8, i === 0 || i === 5 ? 3 : 2]} />
              <meshStandardMaterial color="#29343a" metalness={0.7} roughness={0.5} />
            </mesh>
          ))}
          {/* Glass Window Frames */}
          {[-13, -7, -1, 5, 11].map(z => (
            <group key={z} position={[side * 8.85, 4, z]}>
              <mesh>
                <boxGeometry args={[0.035, 2.8, 4]} />
                <meshStandardMaterial
                  color="#a2d8e8"
                  transparent
                  opacity={0.12}
                  roughness={0.08}
                  metalness={0.3}
                  depthWrite={false}
                />
              </mesh>
              {[-1.45, 1.45].map(y => (
                <mesh key={y} position={[0, y, 0]}>
                  <boxGeometry args={[0.25, 0.14, 4.3]} />
                  <meshStandardMaterial color="#4f6166" metalness={0.85} roughness={0.25} />
                </mesh>
              ))}
              {[-2.1, 2.1].map(zz => (
                <mesh key={zz} position={[0, 0, zz]}>
                  <boxGeometry args={[0.25, 3.05, 0.14]} />
                  <meshStandardMaterial color="#4f6166" metalness={0.85} roughness={0.25} />
                </mesh>
              ))}
            </group>
          ))}
          {/* Glowing Window Base Strip */}
          <mesh position={[side * 8.7, 1.15, -1]}>
            <boxGeometry args={[0.35, 0.08, 33]} />
            <meshBasicMaterial color="#05cdff" />
          </mesh>
        </group>
      ))}

      {/* Illuminated Floor Energy Conduits */}
      {[-4.2, 4.2].map(x => (
        <group key={`conduit-${x}`} position={[x, 0.015, -1]}>
          <mesh>
            <boxGeometry args={[0.22, 0.02, 33]} />
            <meshBasicMaterial color="#05cdff" />
          </mesh>
          {/* Subtle floor glow */}
          <pointLight position={[0, 0.4, 0]} intensity={1.5} distance={6} color="#05cdff" decay={2} />
        </group>
      ))}

      {/* Structural Rib Columns along Deck */}
      {Array.from({ length: 17 }, (_, i) => (
        <group key={i} position={[0, 0, 15 - i * 2]}>
          <mesh position={[0, 0.012, 0]}>
            <boxGeometry args={[17.8, 0.02, 0.028]} />
            <meshStandardMaterial color="#0c1417" metalness={0.6} />
          </mesh>
          {[-8.76, 8.76].map(x => (
            <mesh key={x} position={[x, 3.9, 0]}>
              <boxGeometry args={[0.22, 7.8, 0.12]} />
              <meshStandardMaterial color="#192226" metalness={0.85} roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[0, 7.68, 0]}>
            <boxGeometry args={[17.6, 0.28, 0.18]} />
            <meshStandardMaterial color="#192226" metalness={0.85} roughness={0.35} />
          </mesh>
        </group>
      ))}

      {/* Overhead Cyber Neon Light Strips */}
      {[-7.3, 7.3].map(x => (
        <mesh key={x} position={[x, 7.7, -1]}>
          <boxGeometry args={[0.22, 0.04, 32]} />
          <meshBasicMaterial color="#b2f0ff" />
        </mesh>
      ))}

      {/* Aft Fusion Reactor Core Engine with Pulsating Rings */}
      <ReactorCore />

      {/* Flight Deck Forward Hatch Doorway */}
      <group position={[0, 0, -17.82]}>
        <mesh position={[0, 2.65, 0]}>
          <boxGeometry args={[4.2, 5.3, 0.18]} />
          <meshStandardMaterial color="#141f23" metalness={0.8} roughness={0.4} />
        </mesh>
        {[-1.8, 1.8].map(x => (
          <mesh key={x} position={[x, 2.65, 0.11]}>
            <boxGeometry args={[0.1, 5.1, 0.05]} />
            <meshBasicMaterial color="#05cdff" />
          </mesh>
        ))}
        <mesh position={[0, 2.45, 0.12]}>
          <boxGeometry args={[0.025, 4.7, 0.03]} />
          <meshStandardMaterial color="#65767a" metalness={0.8} />
        </mesh>
        <Text position={[0, 5.75, 0.15]} fontSize={0.32} color="#05cdff" anchorX="center">
          AP3X // FLIGHT DECK
        </Text>
      </group>

      {/* Holographic Nav Terminal at (4.8, 0, -5) */}
      <HoloTerminal position={[4.8, 0, -5]} />

      {/* High-tech Science Wall Console */}
      <group position={[-4.9, 3.7, -17.78]}>
        <mesh>
          <boxGeometry args={[3.8, 2.3, 0.08]} />
          <meshStandardMaterial color="#0a1519" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.9, 0.05]}>
          <boxGeometry args={[3.45, 0.04, 0.02]} />
          <meshBasicMaterial color="#05cdff" />
        </mesh>
        <Text position={[0, 0.42, 0.06]} fontSize={0.28} color="#c5ffd3" anchorX="center">
          AP3X INTERSTELLAR
        </Text>
        <Text position={[0, -0.06, 0.06]} fontSize={0.16} color="#05cdff" anchorX="center">
          WARP CRUISE ACTIVE · SPEED: 0.82c
        </Text>
        <Text position={[0, -0.48, 0.06]} fontSize={0.13} color="#81c4c1" anchorX="center">
          HULL SHIELDS: OPTIMAL · LIFE SUPPORT: 100%
        </Text>
      </group>

      {/* Cargo crates with glowing status bars */}
      {[[6.8, 0.55, -12], [7.7, 0.4, -10.9], [-7, 0.5, -4], [-7.2, 0.45, 6], [7, 0.55, 10]].map(
        ([x, y, z], index) => (
          <group key={index} position={[x, y, z]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1.15, y * 2, 1.05]} />
              <meshStandardMaterial
                color={index % 2 ? '#3b4d47' : '#455254'}
                metalness={0.65}
                roughness={0.5}
              />
            </mesh>
            <mesh position={[0, 0, 0.531]}>
              <boxGeometry args={[0.92, y * 1.5, 0.025]} />
              <meshStandardMaterial color="#1e2c2c" metalness={0.7} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.1, 0.55]}>
              <boxGeometry args={[0.72, 0.055, 0.025]} />
              <meshBasicMaterial color="#05cdff" />
            </mesh>
          </group>
        )
      )}
    </>
  )
}

/**
 * Pulsating Aft Fusion Reactor Core with glowing energy rings
 */
function ReactorCore() {
  const ringsRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    if (!ringsRef.current) return
    const t = clock.elapsedTime
    ringsRef.current.children.forEach((ring, idx) => {
      ring.rotation.z = t * (idx % 2 === 0 ? 0.8 : -0.8) + idx
    })
  })

  return (
    <group position={[0, 3.8, 15.8]}>
      {/* Reactor housing frame */}
      <mesh>
        <boxGeometry args={[5.2, 5.2, 0.35]} />
        <meshStandardMaterial color="#121b1f" metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Core chamber aperture */}
      <mesh position={[0, 0, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.8, 1.8, 0.1, 32]} />
        <meshBasicMaterial color="#032230" />
      </mesh>
      {/* Spinning holographic energy rings */}
      <group ref={ringsRef} position={[0, 0, 0.25]}>
        <mesh>
          <torusGeometry args={[1.4, 0.06, 8, 32]} />
          <meshBasicMaterial color="#05cdff" />
        </mesh>
        <mesh>
          <torusGeometry args={[1.0, 0.05, 8, 32]} />
          <meshBasicMaterial color="#c5ffd3" />
        </mesh>
        <mesh>
          <torusGeometry args={[0.6, 0.04, 8, 32]} />
          <meshBasicMaterial color="#05cdff" />
        </mesh>
      </group>
      {/* Pulsing reactor core light */}
      <pointLight position={[0, 0, 0.8]} intensity={4.5} distance={12} color="#05cdff" decay={2} />
      <Text position={[0, 2.2, 0.22]} fontSize={0.24} color="#05cdff" anchorX="center">
        PRIMARY WARP DRIVE
      </Text>
    </group>
  )
}

/**
 * Holographic 3D Navigational Globe Console
 */
function HoloTerminal({ position }: { position: [number, number, number] }) {
  const holoRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    if (!holoRef.current) return
    holoRef.current.rotation.y = clock.elapsedTime * 0.45
  })

  return (
    <group position={position}>
      {/* Pedestal Console */}
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.55, 1.0, 8]} />
        <meshStandardMaterial color="#182326" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, 1.02, 0]}>
        <cylinderGeometry args={[0.48, 0.48, 0.05, 16]} />
        <meshStandardMaterial color="#0a1214" metalness={0.9} roughness={0.2} />
      </mesh>
      {/* Hologram Projector Emitter Ring */}
      <mesh position={[0, 1.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.35, 0.02, 8, 24]} />
        <meshBasicMaterial color="#05cdff" />
      </mesh>
      {/* Floating Rotating Wireframe Planet Hologram */}
      <group ref={holoRef} position={[0, 1.55, 0]}>
        <mesh>
          <sphereGeometry args={[0.32, 12, 10]} />
          <meshBasicMaterial color="#05cdff" wireframe transparent opacity={0.65} />
        </mesh>
        <mesh rotation={[1.1, 0.2, 0]}>
          <ringGeometry args={[0.42, 0.52, 24]} />
          <meshBasicMaterial color="#c5ffd3" side={2} transparent opacity={0.5} />
        </mesh>
      </group>
      <pointLight position={[0, 1.55, 0]} intensity={1.8} distance={5} color="#05cdff" decay={2} />
    </group>
  )
}
