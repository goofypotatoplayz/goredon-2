import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard } from '@react-three/drei'
import type { Group, Mesh, MeshBasicMaterial } from 'three'
import type { NetworkPlayer } from '@/lib/multiplayer'

const WIDE = 0.9, nothing = () => {}
/** How much of somebody is left, over their head, while something is hunting them */
export function HealthBar({ id, players, above }: { id: string; players: ReadonlyMap<string, NetworkPlayer>; above: number }) {
  const root = useRef<Group>(null), bar = useRef<Mesh>(null)
  useFrame(() => {
    const hunt = players.get(id)?.hunt, share = Math.max(0.001, (hunt?.health ?? 0) / 100)
    if (root.current) root.current.visible = !!hunt && !hunt.dead
    if (!bar.current) return
    bar.current.scale.x = share; bar.current.position.x = -WIDE / 2 * (1 - share); (bar.current.material as MeshBasicMaterial).color.set(share <= 0.3 ? '#d14a34' : '#4a7be0')
  })
  return <group ref={root} position={[0, above, 0]} visible={false} name="health-bar"><Billboard>
    <mesh raycast={nothing}><planeGeometry args={[WIDE + 0.05, 0.12]} /><meshBasicMaterial color="#0b0c0a" transparent opacity={0.85} depthWrite={false} /></mesh>
    <mesh ref={bar} position={[0, 0, 0.005]} raycast={nothing}><planeGeometry args={[WIDE, 0.07]} /><meshBasicMaterial toneMapped={false} /></mesh>
  </Billboard></group>
}
