import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, type BufferGeometry } from 'three'
import { deckLoft, hangings, holdLoft, soak } from '@/lib/hangings'
import { SHAFT } from '@/lib/cargoLayout'
import { hallLoft } from '@/lib/sandHall'
import { sandboxLight, SANDBOX } from '@/lib/sandbox'

/** Made once, whoever goes in first, and then kept: nobody is going to put any of it back up */
const kept = new Map<Where, BufferGeometry[]>()
type Where = 'ship' | 'cargo' | 'sandbox'
const MAKE: Record<Where, () => BufferGeometry[]> = {
  ship: () => hangings(deckLoft()), cargo: () => hangings(holdLoft(p => Math.hypot(p.x - SHAFT.x, p.z - SHAFT.z) < 2.4)),
  sandbox: () => { const all = hangings(hallLoft()); soak(all, (x, y, z, out) => sandboxLight(x + SANDBOX.x, y, z + SANDBOX.z, out), 1); return all },
}
/** A square of it further off than this is only so much fog */
const FAR: Record<Where, number> = { ship: 60, cargo: 22, sandbox: 46 }, eye = new Vector3(), nothing = () => {}
/** Everything that has come down off the ceiling, one draw to a square, and only the squares that are anywhere near */
export function Hangings({ where }: { where: Where }) {
  const root = useMemo(() => {
    let shapes = kept.get(where); if (!shapes) kept.set(where, shapes = MAKE[where]())
    const material = where === 'sandbox' ? new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }) : new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.82, metalness: 0.12 }), group = new Group(); group.name = 'hangings'
    for (const shape of shapes) { const m = new Mesh(shape, material); m.raycast = nothing; m.matrixAutoUpdate = false; group.add(m) }
    return group
  }, [where]), wait = useRef(0)
  useEffect(() => () => { ((root.children[0] as Mesh | undefined)?.material as MeshBasicMaterial | undefined)?.dispose() }, [root])
  useFrame(({ camera }) => { if (--wait.current > 0) return; wait.current = 8; root.worldToLocal(camera.getWorldPosition(eye)); for (const m of root.children as Mesh[]) { const ball = m.geometry.boundingSphere!; m.visible = ball.center.distanceTo(eye) - ball.radius < FAR[where] } })
  return <primitive object={root} dispose={null} />
}
