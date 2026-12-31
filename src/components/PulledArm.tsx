import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, Quaternion, Vector3 } from 'three'
import { sparks } from '@/lib/burstsOf'
import { Pose } from '@/lib/cutLimb'
import type { Ground } from '@/lib/ground'
import { joints, robbed, wrench } from '@/lib/limbWork'
import { cutOf, isNut, thickOf, whose, type Victim } from '@/lib/whose'
import { CutLimb } from './CutLimb'
import { OpenSocket } from './LimbModels'
import { Strands } from './LimbStretch'
import { OpenWound } from './OpenWound'

/**
 * One of theirs, on its way off. It goes to whichever hand is pulling, and it gets longer, and it goes on getting longer, and then the
 * top of it starts to come out. While that is going on the arm is the one that is going to come off, and not the one on the monster,
 * so nothing changes when it does. Let go too soon and it snaps back.
 */
/** Where one of something's is this frame, all the way down it, before anybody pulls it about. For the kitchen staff the last of the three is a palm. */
type Measure = (kind: Victim, limb: number, was: Pose) => boolean
const UP = new Vector3(0, 1, 0), way = new Vector3(), was = new Vector3(), mid = new Vector3(), round = new Quaternion()
/** How far out of its socket the top of it gets before it goes, in metres */
const OUT = 0.24
export function usePulledArm(ours: (kind: Victim) => boolean) {
  const [code, setCode] = useState<string | null>(null), now = useRef<(() => void) | null>(null), cut = whose(code)
  const s = useRef({ kind: null as Victim | null, limb: 0, k: 0, speed: 0, to: new Vector3(), seat: new Vector3(), end: new Vector3(), was: new Pose(), shown: false, code: '' as string | null })
  /** Once everything is where it is going to be. Says which one not to draw, because this is drawing it. */
  const step = (dt: number, measure: Measure): { kind: Victim; limb: number } | null => {
    const o = s.current, pulling = wrench.kind && ours(wrench.kind) && wrench.k > 0, showed = o.shown; o.shown = false
    if (pulling) {
      const next = cutOf(wrench.kind!, wrench.limb); if (next !== o.code) { o.code = next; o.kind = wrench.kind; o.limb = wrench.limb; o.k = o.speed = 0; o.to.copy(wrench.to); setCode(next) }
      o.k = MathUtils.damp(o.k, wrench.k, 16, dt); o.to.lerp(wrench.to, 1 - Math.exp(-26 * dt)); o.speed = 0
    } else if (o.k > 0) { o.speed -= (o.k * 210 + o.speed * 12) * dt; o.k = Math.max(0, o.k + o.speed * dt) }
    if (!o.kind || o.k <= 0.004 || !measure(o.kind, o.limb, o.was) || code !== o.code || !now.current) { if (showed) now.current?.(); if (!pulling) o.k = 0; return null }
    o.shown = true; now.current(); return { kind: o.kind, limb: o.limb }
  }
  const node = <>
    {cut && <CutLimb key={code} cut={cut} now={now} where={ask => {
      const o = s.current, k = o.k, [a, e, h] = o.was.at; if (!o.shown || !o.kind) return false
      // To the hand first, and after that it is only a matter of how far
      const there = MathUtils.smoothstep(k, 0, 0.34), loose = MathUtils.smoothstep(k, 0.5, 1) * OUT, t = performance.now() / 1000, shiver = k > 0.45 ? (k - 0.45) * 0.022 : 0
      ask.size = o.was.size; ask.palm.copy(h).lerp(o.to, there); ask.palm.x += Math.sin(t * 61) * shiver; ask.palm.y += Math.sin(t * 73 + 1) * shiver
      way.copy(ask.palm).sub(a).normalize(); ask.seat.copy(a).addScaledVector(way, loose); o.seat.copy(a); o.end.copy(ask.seat).addScaledVector(way, 0.03); ask.least = 1 + k * k * 0.3; ask.grip = 0.15 + 0.6 * Math.abs(Math.sin(t * 9)) * MathUtils.smoothstep(k, 0.3, 0.8)
      if (cut.of === 'hold') { ask.was = o.was; ask.palm.addScaledVector(way, -0.07 * o.was.size * there) } else {
        ask.out.copy(e).sub(mid.copy(a).lerp(h, 0.5)); if (ask.out.lengthSq() < 1e-6) ask.out.set(0, -1, 0)
        ask.held.copy(o.was.turn[2]).premultiply(round.setFromUnitVectors(was.copy(h).sub(a).normalize(), way))
      }
      return true
    }} />}
    {cut && <OpenSocket radius={cut.of === 'beast' ? 0.08 : thickOf(cut.kind, cut.limb)} colour="#5a1c1a" at={(seat, out) => { const o = s.current; if (!o.shown || o.k < 0.5) return false; seat.copy(o.seat); out.copy(o.end).sub(o.seat); return out.lengthSq() > 1e-6 }} />}
    <Strands radius={0.1} size={1.3} at={(seat, end) => { const o = s.current; if (!o.shown || o.k < 0.5) return null; seat.copy(o.seat); end.copy(o.end); return o.k * 0.96 }} />
  </>
  return { step, node }
}

/** What is left on them where there was one, for as long as they go without */
export function Stumps({ kind, limbs, life, seen, colour }: { kind: Victim; limbs: readonly number[]; /** Which of its lives this is */ life: () => number; seen: () => boolean; colour: string }) {
  return <>{limbs.map(limb => <OpenSocket key={limb} radius={thickOf(kind, limb)} colour={colour} at={(seat, out) => { const j = joints[kind]?.[limb]; if (!j || !seen() || !robbed.has(kind, life(), limb)) return false; out.copy(j.b).sub(j.a); seat.copy(j.a).addScaledVector(out, -0.35 * thickOf(kind, limb) / (out.length() || 1)); return true }} />)}</>
}
/** Seconds one goes on for */
const RUNS = 14
/** And what comes out of the last one. There is never more than one of these to a room. */
export function LastWound({ ground, ours, life, seen }: { ground: Ground; ours: (kind: Victim) => boolean; life: (kind: Victim) => number; seen: (kind: Victim) => boolean }) {
  const last = () => { const l = robbed.last, j = l && joints[l.kind]?.[l.limb]; return l && j && ours(l.kind) && performance.now() - l.at < RUNS * 1000 && life(l.kind) === l.life && seen(l.kind) ? { l, j } : null }, v = useMemo(() => new Vector3(), [])
  useFrame((_, delta) => { const now = last(); if (now && isNut(now.l.kind) && Math.random() < delta * 7) sparks(now.j.a, v.copy(now.j.b).sub(now.j.a).normalize().addScaledVector(UP, 0.4), 5, 2.4) })
  return <OpenWound few radius={0.09} ground={ground} at={(seat, out) => { const now = last(); if (!now || isNut(now.l.kind)) return false; seat.copy(now.j.a); out.copy(now.j.b).sub(now.j.a); return true }} />
}
