import { Suspense, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Group } from 'three'
import { FONTS, Text } from './GameText'

const ahead = new Vector3(), turn = new Quaternion()
/** What is in front of you while a level loads, in a headset too. The lettering has a boundary of its own, so it can never hold up what it is waiting for. */
export function Arriving({ words, below }: { words: string; below: string }) {
  const group = useRef<Group>(null)
  useFrame(({ camera }, dt) => {
    if (!group.current) return
    camera.getWorldPosition(group.current.position)
    camera.getWorldQuaternion(turn)
    // Drifts after your eyes instead of being nailed to them
    group.current.quaternion.slerp(turn, 1 - Math.exp(-dt * 5))
    group.current.position.add(ahead.set(0, -0.1, -2.6).applyQuaternion(group.current.quaternion))
    group.current.scale.setScalar(MathUtils.damp(group.current.scale.x, 1, 3, dt))
  })
  return <Suspense fallback={null}>
    <group ref={group} scale={0.94}>
      <Text font={FONTS.stencil} fontSize={0.17} color="#c9a227" anchorX="center" anchorY="bottom" material-fog={false}>{words}</Text>
      <Text font={FONTS.marker} position={[0.1, -0.07, 0]} rotation={[0, 0, 0.03]} fontSize={0.12} color="#d9d0b8" anchorX="center" anchorY="top" material-fog={false}>{below}</Text>
    </group>
  </Suspense>
}
