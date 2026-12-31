import { Billboard } from '@react-three/drei'
import { Text } from './GameText'
import { nameTags } from '@/lib/filming'

/** Floating name on a dark plate that always faces the viewer. */
export function NameTag({ name, color = '#d9d0b8' }: { name: string; color?: string }) {
  return <Billboard><group ref={nameTags.ref}>
    <mesh position={[0, 0, -0.01]} raycast={() => {}}>
      <planeGeometry args={[Math.max(1.1, name.length * 0.08 + 0.3), 0.22]} />
      <meshBasicMaterial color="#12130f" transparent opacity={0.85} depthWrite={false} />
    </mesh>
    <Text position={[0, 0, 0.01]} fontSize={0.11} color={color} anchorX="center" anchorY="middle" raycast={() => {}}>{name}</Text>
  </group></Billboard>
}
