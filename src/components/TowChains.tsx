import { useContext, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { DynamicDrawUsage, Group, InstancedMesh, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three'
import { PLANS } from '@/lib/beastShapes'
import { Joiner } from '@/lib/mallLook'
import { Indoors, Piece, useBeast, wear } from './TheMonster'

/**
 * What there is between The Enforcer and whatever he has just hooked: a tow chain, and the hook. The further out it is the
 * further apart the links are, so that seventy metres of it is never more than two hundred of them.
 */
const LINKS = 200, LINK = 0.11, UP = new Vector3(0, 1, 0), AHEAD = new Vector3(0, 0, -1), nothing = () => {}
export interface TowAt { from: Vector3; at: Vector3; aim: Vector3 }
export function TowChains({ hooks }: { hooks: (side: 0 | 1) => TowAt | null }) {
  useBeast('enforcer')
  const indoors = useContext(Indoors), ends = useRef<Array<Group | null>>([]), chains = useRef<Array<InstancedMesh | null>>([]), k = PLANS.enforcer.scale, big = k * PLANS.enforcer.hand
  const shape = useMemo(() => new Joiner(1231).shape('scrap', new TorusGeometry(0.042, 0.0135, 5, 10).scale(0.72, 1.42, 1), [0, 0, 0], undefined, [0.62, 0.52, 0.46]).build()[0].shape, [])
  const [m] = useState(() => ({ matrix: new Matrix4(), turn: new Quaternion(), roll: new Quaternion(), way: new Vector3(), at: new Vector3(), end: new Vector3(), size: new Vector3(), tail: new Vector3(), taut: [0, 0] }))
  useFrame(({ clock }, delta) => {
    for (const side of [0, 1] as const) {
      const now = hooks(side), end = ends.current[side], chain = chains.current[side]
      if (end) end.visible = !!now
      if (chain) chain.visible = !!now
      if (!now || !end || !chain) { m.taut[side] = 0; continue }
      end.position.copy(now.at); end.quaternion.setFromUnitVectors(AHEAD, m.way.copy(now.aim).normalize())
      m.tail.copy(m.way).multiplyScalar(-0.09 * big).add(now.at)
      // Loose while it is going, and tight as a wire a moment after it gets there
      m.taut[side] = Math.min(1, m.taut[side] + delta * 1.7)
      const far = m.tail.distanceTo(now.from), many = Math.max(1, Math.min(LINKS, Math.floor(far / (LINK * k)))), gap = far / many, sag = Math.min(1.1, far * 0.035) * (1 - m.taut[side] * 0.85), shake = 0.09 * (1 - m.taut[side]) * Math.min(1, far * 0.2)
      m.way.copy(now.from).sub(m.tail).normalize(); m.size.set(k, k * Math.max(1, gap / (LINK * k)), k)
      for (let i = 0; i < many; i++) {
        const t = (i + 0.5) / many, c = 4 * t * (1 - t)
        m.at.copy(m.tail).addScaledVector(m.way, t * far); m.at.y -= sag * c; m.at.x += Math.sin(t * 19 + clock.elapsedTime * 31 + side) * shake * c
        m.end.copy(m.way); m.end.y -= sag * 4 * (1 - 2 * t) / Math.max(far, 0.1); m.turn.setFromUnitVectors(UP, m.end.normalize()).multiply(m.roll.setFromAxisAngle(UP, i % 2 ? Math.PI / 2 : 0))
        chain.setMatrixAt(i, m.matrix.compose(m.at, m.turn, m.size))
      }
      chain.count = many; chain.instanceMatrix.needsUpdate = true
    }
  })
  return <group name="tow-chains">{([0, 1] as const).map(side => <group key={side}>
    <group ref={node => { ends.current[side] = node }} visible={false} name={`tow-hook-${side}`}><group scale={big}><Piece beast="enforcer" of="palm" /></group></group>
    <instancedMesh ref={node => { chains.current[side] = node; node?.instanceMatrix.setUsage(DynamicDrawUsage) }} args={[shape, wear('scrap', indoors), LINKS]} visible={false} frustumCulled={false} raycast={nothing} />
  </group>)}</group>
}
