import { FONTS, Text } from './GameText'
import { THEME } from '@/lib/theme'

const CLOTH = <meshStandardMaterial color="#15181c" roughness={0.62} metalness={0.12} />
/** Comes with the job. Stiff at the front, flat in the brim, and no doubt about what it says. */
export function ModHat() {
  return <group name="mod-hat" position={[0, -0.04, 0]}>
    <mesh position={[0, 0.03, 0]} scale={[1, 1.12, 1]} castShadow><sphereGeometry args={[0.335, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />{CLOTH}</mesh>
    <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.339, 0.339, 0.026, 36, 1, true]} /><meshStandardMaterial color={THEME.screen} emissive={THEME.screen} emissiveIntensity={0.35} roughness={0.5} /></mesh>
    <mesh position={[0, 0, 0.26]} rotation={[0.2, 0, 0]} scale={[1, 0.06, 0.78]} castShadow><sphereGeometry args={[0.29, 32, 12]} />{CLOTH}</mesh>
    <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.334, 32]} />{CLOTH}</mesh>
    {/* Stood up off the crown, so the lettering has something flat to go round */}
    <mesh position={[0, 0.175, 0]} castShadow><cylinderGeometry args={[0.328, 0.34, 0.27, 28, 1, true, -0.9, 1.8]} /><meshStandardMaterial color="#1d2227" roughness={0.7} side={2} /></mesh>
    <mesh position={[0, 0.408, 0]}><sphereGeometry args={[0.028, 12, 8]} /><meshStandardMaterial color={THEME.screen} roughness={0.5} /></mesh>
    <Text {...{ curveRadius: -0.35 }} raycast={() => {}} font={FONTS.stencil} position={[0, 0.185, 0.35]} fontSize={0.24} letterSpacing={0.02} color="#f4f7f5" anchorX="center" anchorY="middle">MOD</Text>
  </group>
}
