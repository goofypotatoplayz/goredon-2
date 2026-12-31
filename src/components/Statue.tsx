import { Suspense, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Color, Mesh } from 'three'
import type { MeshStandardMaterial } from 'three'
import { Kit } from '@/lib/cargoKit'
import { INSCRIPTION, PEDESTAL } from '@/lib/statue'
import { FONTS, Text } from './GameText'

const nothing = () => {}
const { width, depth, height } = PEDESTAL
const BRONZE = '#1d1a14'

/** Abaddon, in stone. Nobody aboard remembers bringing him. */
export function Statue({ x, z, yaw }: { x: number; z: number; yaw: number }) {
  // Two steps up, a block with a plate let into the front of it, and a lip for him to stand on
  const block = useMemo(() => new Kit()
    .box([width, 0.12, depth], '#6d6a62', [0, 0.06, 0]).box([width - 0.12, 0.08, depth - 0.12], '#7b786f', [0, 0.16, 0])
    .box([width - 0.24, height - 0.3, depth - 0.24], '#85827a', [0, 0.2 + (height - 0.3) / 2, 0])
    .box([width - 0.1, 0.1, depth - 0.1], '#7b786f', [0, height - 0.05, 0])
    .box([width - 0.32, height - 0.4, 0.03], '#4c412a', [0, 0.2 + (height - 0.3) / 2, depth / 2 - 0.12])
    .build(), [])
  return <group position={[x, 0, z]} rotation={[0, yaw, 0]} name="abaddon">
    <mesh geometry={block} castShadow receiveShadow raycast={nothing}><meshStandardMaterial vertexColors roughness={0.92} emissive="#6d6a62" emissiveIntensity={0.1} /></mesh>
    <mesh position={[0, 0.2 + (height - 0.3) / 2, depth / 2 - 0.103]} raycast={nothing}><planeGeometry args={[width - 0.37, height - 0.45]} /><meshStandardMaterial color={BRONZE} roughness={0.6} metalness={0.3} /></mesh>
    <Text raycast={nothing} font={FONTS.stencil} position={[0, height - 0.235, depth / 2 - 0.1]} fontSize={0.085} color="#e0c06a" anchorX="center" anchorY="middle">ABADDON</Text>
    <Text raycast={nothing} position={[0, height - 0.295, depth / 2 - 0.1]} fontSize={0.062} lineHeight={1.16} maxWidth={width - 0.45} textAlign="center" color="#efe2bd" anchorX="center" anchorY="top">{INSCRIPTION}</Text>
    <Suspense fallback={null}><Figure /></Suspense>
  </group>
}

function Figure() {
  const { scene } = useGLTF('/models/abaddon.glb', false, false)
  const part = useMemo(() => { let found: Mesh | null = null; scene.traverse(node => { if (node instanceof Mesh) found = node })
    // Pale enough to make out in the dark, without a lamp of his own
    const stone = (found as Mesh | null)?.material as MeshStandardMaterial | undefined
    if (stone) { stone.emissive = new Color('#b8b4a8'); stone.emissiveMap = stone.map; stone.emissiveIntensity = 0.3 }
    return found as Mesh | null }, [scene])
  // He leans back over his own feet, so they stand forward of the middle
  return part && <mesh geometry={part.geometry} material={part.material} position={[0, height, 0.2]} castShadow receiveShadow raycast={nothing} />
}
