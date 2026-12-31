import { useMemo } from 'react'
import { AdditiveBlending, CatmullRomCurve3, Color, DoubleSide, Vector3 } from 'three'
import { Text } from './GameText'
import { haloImage } from './PlayerEffects'

const NEON_FONT = '/fonts/tilt-neon.woff'
export type Point = [number, number, number]

/** A bent glass tube with a haze of its own colour around it. */
export function Tube({ points, color, radius = 0.017, closed = false, straight = false }: { points: Point[]; color: string; radius?: number; closed?: boolean; straight?: boolean }) {
  const curve = useMemo(() => new CatmullRomCurve3(points.map(p => new Vector3(...p)), closed, 'catmullrom', straight ? 0.02 : 0.5), [points, closed, straight])
  const core = useMemo(() => new Color(color).lerp(new Color('#ffffff'), 0.45), [color])
  const steps = Math.min(140, points.length * 12)
  return <group>
    <mesh raycast={() => {}}><tubeGeometry args={[curve, steps, radius, 7, closed]} /><meshBasicMaterial color={core} toneMapped={false} /></mesh>
    <mesh raycast={() => {}}><tubeGeometry args={[curve, steps, radius * 3.2, 8, closed]} /><meshBasicMaterial color={color} transparent opacity={0.22} blending={AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
  </group>
}

export function NeonText({ children, color, size, position = [0, 0, 0] }: { children: string; color: string; size: number; position?: Point }) {
  const core = useMemo(() => `#${new Color(color).lerp(new Color('#ffffff'), 0.5).getHexString()}`, [color])
  return <group position={position}>
    <Text raycast={() => {}} font={NEON_FONT} fontSize={size} color={color} fillOpacity={0} outlineColor={color} outlineWidth={size * 0.05} outlineBlur={size * 0.32} outlineOpacity={0.85} anchorX="center" anchorY="middle" material-toneMapped={false}>{children}</Text>
    <Text raycast={() => {}} font={NEON_FONT} position={[0, 0, 0.012]} fontSize={size} color={core} strokeColor={color} strokeWidth={size * 0.012} anchorX="center" anchorY="middle" material-toneMapped={false}>{children}</Text>
  </group>
}

/** Soft light thrown on the air behind a sign */
export function Haze({ color, size, position, opacity = 0.35 }: { color: string; size: [number, number]; position: Point; opacity?: number }) {
  return <mesh position={position} raycast={() => {}}><planeGeometry args={size} /><meshBasicMaterial map={haloImage()} color={color} transparent opacity={opacity} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} /></mesh>
}
