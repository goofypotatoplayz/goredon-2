import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { bake, loose, sketch } from '@/lib/bake'

/** Seconds: how long everything in here is watched for, and how long after that anybody goes on checking that nothing new has turned up */
const WATCHED = 0.5, SETTLES = 25
let turn = 0
/** Draws whatever is in it in as few goes as it can, once it has seen which of it keeps still. Change `as` for it to have another look. */
export function Baked({ children, as = '', shadows = true }: { children: ReactNode; as?: string; /** Not worth it for anything that is indoors already */ shadows?: boolean }) {
  const root = useRef<Group>(null), s = useRef({ born: -1, at: 0, seen: null as Map<string, string> | null, many: -1, undo: null as (() => void) | null, wait: 0 })
  useEffect(() => { const it = s.current; it.born = -1; it.seen = null; it.many = -1; it.wait = turn++ % 12 * 0.09; return () => { it.undo?.(); it.undo = null } }, [as])
  useFrame(({ clock }) => {
    const it = s.current, t = clock.elapsedTime, g = root.current; if (!g) return
    if (it.born < 0) { it.born = t; it.at = t + 0.3 + it.wait }
    if (t < it.at || (t > it.born + SETTLES && it.many >= 0 && !it.seen)) return
    if (!shadows) g.traverse(o => { o.castShadow = false })
    const now = loose(g)
    if (!it.seen) { if (now.length === it.many) { it.at = t + 2.5; return } g.updateWorldMatrix(true, true); it.seen = new Map(now.map(m => [m.uuid, sketch(g, m)])); it.at = t + WATCHED; return }
    g.updateWorldMatrix(true, true)
    const seen = it.seen, still = now.filter(m => seen.get(m.uuid) === sketch(g, m))
    it.undo?.(); it.undo = bake(g, still).undo; it.many = now.length; it.seen = null; it.at = t + 2.5
  })
  return <group ref={root}>{children}</group>
}

/** Is not there at all from further off than this. Metres, along the floor, in whatever it is stood in. */
export function Near({ x, z, within, children }: { x: number; z: number; within: number; children: ReactNode }) {
  const root = useRef<Group>(null)
  useFrame(({ camera }) => {
    const g = root.current; if (!g) return
    // Where whoever is looking really is: in a headset the camera is carried about by something else
    const e = camera.matrixWorld.elements, far = Math.hypot(e[12] - x, e[14] - z)
    g.visible = far < within + (g.visible ? 0.4 : 0)
  })
  return <group ref={root}>{children}</group>
}
