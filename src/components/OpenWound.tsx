import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import type { Ground } from '@/lib/ground'
import { blood } from '@/lib/blood'
import { limbBlood } from '@/lib/limbBlood'
import { Rope, type Tied } from './Rope'

/** How long each one is, in links, how thick, and where round the hole it is fixed */
const STRANDS = [{ links: 11, r: 0.013, turn: 0.4, kind: 'nerve' }, { links: 7, r: 0.019, turn: 1.9, kind: 'gut' }, { links: 9, r: 0.009, turn: 3.3, kind: 'nerve' }, { links: 5, r: 0.022, turn: 4.7, kind: 'gut' }, { links: 13, r: 0.007, turn: 5.6, kind: 'nerve' }] as const
/** Metres off that anybody stops being able to tell */
const SEEN = 16, LINK = 0.036
const UP = new Vector3(0, 1, 0)
/**
 * What is left hanging out of somebody where a piece of them was. Each strand is tied on at one end and swings about on its own weight,
 * and there is blood coming out for as long as there is nothing plugged in. `at` says where the hole is and which way it faces, or that it is not there.
 */
export function OpenWound({ at, ground, radius = 0.09, few = false, stream = true, size = 1, shrunk = 1, drops = 1 }: { at: (seat: Vector3, way: Vector3) => boolean; ground: Ground; radius?: number; /** Only the short ones */ few?: boolean; stream?: boolean; size?: number; /** How big a metre is wherever this is being drawn, for the blood, which is always out in the world */ shrunk?: number; /** And how big the drops are */ drops?: number }) {
  const s = useRef({ open: 0, owed: 0, on: false }), v = useMemo(() => ({ seat: new Vector3(), way: new Vector3(1, 0, 0), side: new Vector3(), up: new Vector3(), out: new Vector3() }), [])
  useFrame(({ camera }, delta) => {
    const x = s.current, dt = Math.min(delta, 0.05); x.on = at(v.seat, v.way) && camera.getWorldPosition(v.up).divideScalar(shrunk).distanceTo(v.seat) < SEEN * size / shrunk
    if (!x.on) return
    v.way.normalize(); v.side.crossVectors(v.way, UP); if (v.side.lengthSq() < 1e-4) v.side.set(1, 0, 0); v.side.normalize(); v.up.crossVectors(v.side, v.way)
    x.open += dt; if (stream) x.owed = limbBlood.stream(v.out.copy(v.seat).multiplyScalar(shrunk), v.way, dt, x.open, x.owed, drops)
    // And it gets on everything, the same as anybody else's: harder to begin with, and it never altogether stops
    if (stream && shrunk === 1 && drops === 1) blood.leak(v.out, v.way, dt, Math.max(0.3, 1.5 - x.open / 12))
  })
  const tie = (turn: number) => (from: Vector3): Tied => {
    if (!s.current.on) return 'gone'
    from.copy(v.seat).addScaledVector(v.side, Math.cos(turn) * radius * 0.6).addScaledVector(v.up, Math.sin(turn) * radius * 0.6).addScaledVector(v.way, radius * 0.3); return 'start'
  }
  return <group name="open-wound">{STRANDS.filter((_, i) => !few || i % 2).map(({ links, r, turn, kind }) => <Rope key={turn} kind={kind} links={links} link={LINK * size} r={r * size} floor={ground.floor} tie={tie(turn)} fling={(out, i) => out.copy(v.way).multiplyScalar(0.8 + i * 0.16).addScaledVector(v.side, Math.cos(turn) * i * 0.12).setY(0.6 + i * 0.05)} />)}</group>
}
