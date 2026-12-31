import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, TubeGeometry, Vector3 } from 'three'
import type { MeshStandardMaterial } from 'three'

const SEGMENTS = 44
const SIDES = 16

/** A tapered horn along a curve, with rings around it that fade towards the tip. */
export function createHornGeometry(path: Vector3[], thickness: number, ridges: number) {
  const curve = new CatmullRomCurve3(path)
  const geometry = new TubeGeometry(curve, SEGMENTS, thickness, SIDES, false)
  const positions = geometry.attributes.position
  const center = new Vector3()
  const vertex = new Vector3()
  for (let ring = 0; ring <= SEGMENTS; ring++) {
    const t = ring / SEGMENTS
    curve.getPointAt(t, center)
    const taper = Math.max(0.004, (1 - t) ** 0.8) * (1 + Math.sin(t * Math.PI * 22) * ridges * (1 - t))
    for (let side = 0; side <= SIDES; side++) {
      const index = ring * (SIDES + 1) + side
      vertex.fromBufferAttribute(positions, index).sub(center).multiplyScalar(taper).add(center)
      positions.setXYZ(index, vertex.x, vertex.y, vertex.z)
    }
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Leaves the side of the head, sweeps out and hooks back in at the tip */
// Shared by every avatar that wears the horns, so it is built once and never disposed.
const hornGeometry = createHornGeometry([
  new Vector3(0.22, -0.16, 0),
  new Vector3(0.45, -0.02, 0.02),
  new Vector3(0.62, 0.22, 0),
  new Vector3(0.6, 0.5, -0.05),
  new Vector3(0.42, 0.74, -0.06),
], 0.15, 0.07)

/** Big purple demon horns with a slow glowing pulse. The origin is the top of the head, like the other headwear. */
export function DemonHorns() {
  const materials = useRef<Array<MeshStandardMaterial | null>>([])
  useFrame(({ clock }) => {
    const pulse = 0.95 + Math.sin(clock.elapsedTime * 2.6) * 0.3
    materials.current.forEach(material => { if (material) material.emissiveIntensity = pulse })
  })
  return <group>
    {[1, -1].map((side, index) => <mesh key={side} geometry={hornGeometry} dispose={null} scale={[side, 1, 1]} castShadow>
      <meshStandardMaterial ref={material => { materials.current[index] = material }} color="#8a2be2" emissive="#6a10ff" emissiveIntensity={0.95} metalness={0.25} roughness={0.34} />
    </mesh>)}
  </group>
}
