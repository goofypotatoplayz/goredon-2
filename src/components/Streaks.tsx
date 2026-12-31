import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, DynamicDrawUsage, InstancedMesh, Object3D, Vector3 } from 'three'
import { smoke, sparks } from '@/lib/burstsOf'
import { GUN_COLOURS, type GunItem } from '@/lib/guns'

const MOST = 72, lines = Array.from({ length: MOST }, () => ({ from: new Vector3(), to: new Vector3(), life: 0, wide: 1, colour: new Color() }))
let next = 0
const streak = (from: Vector3, to: Vector3, colour: string, wide = 1) => { const l = lines[next++ % MOST]; l.from.copy(from); l.to.copy(to); l.life = 1; l.wide = wide; l.colour.set(colour) }
const v = new Vector3(), w = new Vector3(), UP = new Vector3(0, 1, 0)
/** One line a bullet drew through the air, whoever fired it. Each gun's is its own. */
export function trail(from: Vector3, to: Vector3, gun: GunItem) {
  const colour = GUN_COLOURS[gun]
  if (gun !== 'gun-arc') streak(from, to, colour, gun === 'gun-thump' ? 3 : gun === 'gun-frost' ? 1.8 : gun === 'gun-scatter' ? 0.7 : 1)
  // Electricity has never gone straight anywhere
  else { const long = from.distanceTo(to), bits = Math.max(2, Math.min(9, Math.round(long / 0.8))); let at = from; for (let i = 1; i <= bits; i++) { const on = i === bits ? to : v.copy(from).lerp(to, i / bits).add(w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.34)).clone(); streak(at, on, colour, 1.5); at = on } }
  if (gun === 'gun-frost') smoke(to, UP, { many: 7, size: 0.1, grows: 0.5, life: 1.6, colour: [0.72, 0.9, 1], alpha: 0.4, wide: 0.12 })
  else if (gun === 'gun-arc') sparks(to, UP, 10, 3)
  else if (gun !== 'gun-leech') sparks(to, w.copy(from).sub(to).normalize(), gun === 'gun-scatter' ? 3 : 5, 2.4)
}
/** All of them, for one draw */
export function Streaks() {
  const mesh = useRef<InstancedMesh>(null), at = useMemo(() => new Object3D(), []), c = useMemo(() => new Color(), [])
  useFrame((_, dt) => {
    const m = mesh.current; if (!m) return
    let n = 0
    for (const l of lines) {
      if (l.life <= 0) continue
      l.life -= Math.min(dt, 0.05) * (l.wide > 1 ? 5 : 11); if (l.life <= 0) continue
      at.position.copy(l.from).lerp(l.to, 0.5); at.scale.set(l.wide, l.wide, Math.max(0.01, l.from.distanceTo(l.to))); at.lookAt(l.to); at.updateMatrix(); m.setMatrixAt(n, at.matrix); m.setColorAt(n++, c.copy(l.colour).multiplyScalar(l.life))
    }
    m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, MOST]} visible={false} frustumCulled={false} raycast={() => {}} onUpdate={m => { m.instanceMatrix.setUsage(DynamicDrawUsage) }}><boxGeometry args={[0.014, 0.014, 1]} /><meshBasicMaterial transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} fog={false} /></instancedMesh>
}
