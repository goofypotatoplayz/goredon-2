import { useMemo } from 'react'
import { Color } from 'three'
import { gore } from '@/lib/fleshTone'

const nothing = () => {}
/** Where something was joined on: dark, wet, and a bit of bone in the middle of it. Faces down -z, for something this thick. */
export function SocketCap({ radius, colour, metal = false }: { radius: number; colour: string; metal?: boolean }) {
  // Their own colour, with a good deal of what is inside them soaked into it
  const rim = useMemo(() => metal ? colour : `#${new Color(colour).lerp(new Color(gore('#0a1a52')), 0.9).getHexString()}`, [colour, metal])
  return <group scale={radius} name="socket-cap">
    <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.42, 1]} castShadow raycast={nothing}><sphereGeometry args={[0.97, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={gore('#0a1a52')} roughness={0.34} metalness={0.04} emissive={gore('#04124a')} emissiveIntensity={0.25} /></mesh>
    <mesh position={[0, 0, 0.02]} raycast={nothing}><torusGeometry args={[0.95, 0.13, 7, 22]} /><meshStandardMaterial color={rim} roughness={metal ? 0.5 : 0.62} metalness={metal ? 0.5 : 0.1} /></mesh>
    {/* Not quite tidy: the skin gave before the rest of it did */}
    {[0.3, 1.7, 2.9, 4.1, 5.3].map((a, i) => <mesh key={a} position={[Math.cos(a) * 0.66, Math.sin(a) * 0.66, -0.26]} scale={[1, 1, 0.6]} raycast={nothing}><sphereGeometry args={[0.2 + i % 3 * 0.05, 8, 6]} /><meshStandardMaterial color={i % 2 ? gore('#0b1f68') : gore('#0d2478')} roughness={0.28} /></mesh>)}
    <mesh position={[0, 0, -0.3]} raycast={nothing}><sphereGeometry args={[0.24, 12, 8]} /><meshStandardMaterial color="#8f7d62" roughness={0.45} /></mesh>
  </group>
}
