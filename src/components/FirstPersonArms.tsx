import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group } from 'three'

/**
 * First-person arms with natural posture: palms facing inward towards each other
 */
export function FirstPersonArms({ active, color, neonGlow = 0 }: { active: boolean; color: string; neonGlow?: number }) {
  const container = useRef<Group>(null)
  const arms = useRef<Array<Group | null>>([])
  const glow = (neonGlow ?? 0) * 2.2

  useFrame(({ clock, gl }) => {
    if (container.current) container.current.visible = !gl.xr.isPresenting
    const t = clock.elapsedTime
    const pump = active ? Math.sin(t * 5.5) * 0.09 : Math.sin(t * 1.4) * 0.025
    arms.current.forEach((arm, i) => {
      if (arm) arm.rotation.z = (i ? -1 : 1) * (0.12 + pump)
    })
  })

  return (
    <group ref={container}>
      {[-1, 1].map((side, i) => (
        <group
          key={side}
          ref={node => {
            arms.current[i] = node
          }}
          position={[side * 0.72, 0.75, -0.25]}
          scale={0.72}
        >
          {/* Upper arm */}
          <mesh position={[0, 0.15, 0]} castShadow>
            <capsuleGeometry args={[0.14, 0.29, 8, 16]} />
            <meshStandardMaterial color={color} roughness={0.42} emissive={color} emissiveIntensity={glow} />
          </mesh>

          {/* Forearm and hand oriented with palms facing inward towards center */}
          <group position={[0, -0.14, 0]} rotation={[-0.55, side * 0.52, side * 0.24]}>
            <mesh>
              <sphereGeometry args={[0.125, 14, 12]} />
              <meshStandardMaterial color="#53605e" metalness={0.7} />
            </mesh>
            <mesh position={[0, -0.19, 0]}>
              <capsuleGeometry args={[0.11, 0.22, 8, 16]} />
              <meshStandardMaterial color={color} roughness={0.42} emissive={color} emissiveIntensity={glow} />
            </mesh>

            {/* Hand with palm facing inward */}
            <group position={[0, -0.39, 0]} rotation={[0, side * (Math.PI / 2), 0]}>
              <mesh castShadow scale={[0.8, 1.2, 0.5]}>
                <boxGeometry args={[0.16, 0.18, 0.12]} />
                <meshStandardMaterial color={color} roughness={0.3} emissive={color} emissiveIntensity={glow} />
              </mesh>
              {/* Thumb pointing forward */}
              <mesh position={[0, 0.04, 0.07]} rotation={[0.4, 0, 0]}>
                <capsuleGeometry args={[0.024, 0.06, 4, 8]} />
                <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} />
              </mesh>
              {/* Fingers curled inward */}
              {[-0.04, 0, 0.04].map((fx, fIdx) => (
                <mesh key={fIdx} position={[fx, -0.09, 0.02]} rotation={[-0.3, 0, 0]}>
                  <capsuleGeometry args={[0.022, 0.07, 4, 8]} />
                  <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} />
                </mesh>
              ))}
            </group>
          </group>
        </group>
      ))}
    </group>
  )
}
