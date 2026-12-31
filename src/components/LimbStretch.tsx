import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, Vector3, type Mesh } from 'three'
import { either } from '@/lib/fleshTone'

/**
 * What is still holding on, between a socket and an arm that is on its way out of it, or that has not quite gone home. Nothing comes
 * off in one go: each of these gets longer and thinner until it has had enough, and then there is one fewer.
 */
export type Apart = (seat: Vector3, end: Vector3) => number | null
const COUNT = 7, SPLIT = 3, UP = new Vector3(0, 1, 0), nothing = () => {}
/** Around the socket, how far each of them gets before it goes, and how much each one hangs */
const EACH = Array.from({ length: COUNT }, (_, i) => ({ a: i / COUNT * Math.PI * 2 + i * 0.31, r: i ? 0.35 + (i % 3) * 0.24 : 0, thick: i ? 0.0135 + (i * 5 % 4) * 0.003 : 0.026, goes: 0.4 + (i * 4 % COUNT) / COUNT * 0.58, slack: (i * 3 % 5) * 0.014, tint: i ? either(['#5a0f16', '#7a1a20', '#b98a78', '#3d0a12'], ['#0b1f68', '#123089', '#8f8aa8', '#081342'])[i % 4] : either('#8e2026', '#16379c') }))
export function Strands({ at, radius = 0.08, size = 1 }: { at: Apart; /** How thick what they are coming out of is */ radius?: number; size?: number }) {
  const bits = useRef<Array<Mesh | null>>([]), v = useMemo(() => ({ seat: new Vector3(), end: new Vector3(), way: new Vector3(), side: new Vector3(), over: new Vector3(), a: new Vector3(), b: new Vector3(), dir: new Vector3() }), [])
  useFrame(({ clock }) => {
    const strain = at(v.seat, v.end), long = strain === null ? 0 : v.seat.distanceTo(v.end), t = clock.elapsedTime
    v.way.copy(v.end).sub(v.seat); if (long > 1e-4) v.way.divideScalar(long); v.side.crossVectors(v.way, UP); if (v.side.lengthSq() < 1e-4) v.side.set(1, 0, 0); v.side.normalize(); v.over.crossVectors(v.side, v.way)
    EACH.forEach((s, i) => {
      const gone = strain === null || long < 0.012 * size || strain > s.goes, spot = (k: number, out: Vector3) => {
        const r = s.r * radius * (1 - Math.sin(k * Math.PI) * 0.45), shiver = Math.sin(t * 34 + i * 2.3) * 0.006 * (strain ?? 0) * Math.sin(k * Math.PI)
        return out.copy(v.seat).addScaledVector(v.way, long * k).addScaledVector(v.side, Math.cos(s.a) * r + shiver).addScaledVector(v.over, Math.sin(s.a) * r).addScaledVector(UP, -Math.sin(k * Math.PI) * s.slack * size * (1 - (strain ?? 0)))
      }
      for (let n = 0; n < SPLIT; n++) {
        const mesh = bits.current[i * SPLIT + n]; if (!mesh) continue; mesh.visible = !gone; if (gone) continue
        spot(n / SPLIT, v.a); spot((n + 1) / SPLIT, v.b); v.dir.copy(v.b).sub(v.a); const far = v.dir.length() || 1e-4
        // The middle of it is where it goes
        const thin = s.thick * size * MathUtils.clamp(1.25 - long / size * 2.1, 0.22, 1) * (n === 1 ? 0.72 : 1)
        mesh.position.copy(v.a).add(v.b).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(UP, v.dir.divideScalar(far)); mesh.scale.set(thin, far * 1.06, thin)
      }
    })
  })
  return <group name="strands">{EACH.flatMap((s, i) => Array.from({ length: SPLIT }, (_, n) => <mesh key={`${i}.${n}`} ref={node => { bits.current[i * SPLIT + n] = node }} visible={false} castShadow raycast={nothing} frustumCulled={false}><cylinderGeometry args={[1, 1, 1, 7, 1]} /><meshStandardMaterial color={s.tint} roughness={0.22} metalness={0.05} /></mesh>))}</group>
}
