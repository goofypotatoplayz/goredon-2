import { useContext, useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, MathUtils, Quaternion, Vector3 } from 'three'
import { PLANS } from '@/lib/beastShapes'
import type { Curl } from '@/lib/btm'
import { dice } from '@/lib/cargoTextures'
import { ClawHand, Indoors, wear } from './TheMonster'

/**
 * COIL'S ARMS. Two lengths of helical spring off the front of something heavy, with his red cable run down the middle of
 * each. They are wound again every frame, since they are never the same shape twice: bunched up and fat when he winds one,
 * and pulled out thin, all the way down the corridor, when he lets go of it.
 */
export interface SpringAt { shoulder: Vector3; elbow: Vector3; wrist: Vector3; /** 0 slack, 1 as tight as it goes */ wound: number; /** None while the claw is on the end of his arm */ loose: { at: Vector3; aim: Vector3 } | null }
export const springAt = (): SpringAt => ({ shoulder: new Vector3(), elbow: new Vector3(), wrist: new Vector3(), wound: 0, loose: null })
/** How far back a fully wound arm draws its claw, in metres, before he is made bigger */
export const DRAWN = 0.3
const TURNS = 21, AROUND = 22, STEEL = 7, RINGS = TURNS * AROUND + 1, CABLE = 64, STRAND = 6, KNOTS = 40
const AHEAD = new Vector3(0, 0, -1), SIDES = [-1, 1] as const

function tube(rings: number, sides: number, tint: (ring: number, side: number) => Color) {
  const shape = new BufferGeometry(), many = rings * (sides + 1), colours = new Float32Array(many * 3), uv = new Float32Array(many * 2), index: number[] = []
  for (let i = 0; i < rings; i++) for (let j = 0; j <= sides; j++) { tint(i, j % sides).toArray(colours, (i * (sides + 1) + j) * 3); if (i && j) { const a = (i - 1) * (sides + 1) + j - 1, b = a + sides + 1; index.push(a, b, a + 1, b, b + 1, a + 1) } }
  for (const name of ['position', 'normal']) { const at = new BufferAttribute(new Float32Array(many * 3), 3); at.setUsage(DynamicDrawUsage); shape.setAttribute(name, at) }
  shape.setAttribute('uv', new BufferAttribute(uv, 2)); shape.setAttribute('color', new BufferAttribute(colours, 3)); shape.setIndex(index)
  return shape
}
/** Worn bright along the outside of every turn, where they rub, and brown where they do not */
function wornSteel(seed: number) {
  const r = dice(seed), patch = Array.from({ length: 24 }, r), out = new Color()
  return tube(RINGS, STEEL, (i, j) => { const k = i / RINGS * (patch.length - 1), a = Math.floor(k), old = MathUtils.lerp(patch[a], patch[a + 1] ?? 0.5, k - a), rub = Math.max(0, Math.cos(j / STEEL * Math.PI * 2)), l = 0.62 + 0.5 * rub * (1 - old * 0.6) - 0.12 * r(); return out.setRGB(l, l * (1 - 0.16 * old), l * (1 - 0.34 * old)) })
}
const cable = () => { const out = new Color(0.62, 0.075, 0.07); return tube(CABLE, STRAND, () => out) }

/** Both of them, in whatever space this is put, and any claw that is on its way to somebody */
export function Springs({ arms, curl }: { arms: (side: 0 | 1) => SpringAt | null; curl?: (side: 0 | 1) => Curl }) { return <group name="springs">{([0, 1] as const).map(i => <SpringLimb key={i} side={i} arm={() => arms(i)} curl={() => curl?.(i) ?? [0, 0, 0]} />)}</group> }

function SpringLimb({ side, arm, curl }: { side: 0 | 1; arm: () => SpringAt | null; curl: () => Curl }) {
  const indoors = useContext(Indoors), root = useRef<Group>(null), claw = useRef<Group>(null), k = PLANS.coil.scale
  const [m] = useState(() => ({ steel: wornSteel(side ? 41 : 87), cord: cable(), knots: Array.from({ length: KNOTS }, () => new Vector3()), out: Array.from({ length: KNOTS }, () => new Vector3()), way: Array.from({ length: KNOTS }, () => new Vector3()), long: new Float32Array(KNOTS), p: new Vector3(), n: new Vector3(), b: new Vector3(), t: new Vector3(), r: new Vector3(), c: new Vector3(), end: new Vector3(), last: new Vector3(), turn: new Quaternion(), wound: 0, ring: 0, was: false }))
  useEffect(() => () => { m.steel.dispose(); m.cord.dispose() }, [m])
  useFrame(({ clock }, delta) => {
    const now = arm()
    if (root.current) root.current.visible = !!now
    if (claw.current) claw.current.visible = !!now?.loose
    if (!now) return
    const { shoulder: a, elbow: e, wrist: w, loose } = now, time = clock.elapsedTime
    // Rings like a bell for a moment after it lands back where it lives
    if (m.was && !loose) m.ring = 1
    m.was = !!loose; m.ring *= Math.exp(-delta * 5); m.wound = MathUtils.damp(m.wound, now.wound, 24, delta)
    if (loose && claw.current) { claw.current.position.copy(loose.at); claw.current.quaternion.setFromUnitVectors(AHEAD, loose.aim) }
    // ---- The line down the middle of it: round the elbow, and then straight out to wherever the claw has got to
    const bent = loose ? 12 : KNOTS, far = loose ? m.end.copy(loose.aim).multiplyScalar(-0.12 * k).add(loose.at).distanceTo(w) : 0
    for (let i = 0; i < KNOTS; i++) {
      const at = m.knots[i]
      if (i < bent) { const t = i / (bent - 1), u = 1 - t; at.copy(a).multiplyScalar(u * u).addScaledVector(e, 2 * u * t).addScaledVector(w, t * t) }
      else { const t = (i - bent + 1) / (KNOTS - bent), hump = 4 * t * (1 - t); at.copy(w).lerp(m.end, t); at.y -= hump * Math.min(0.35, far * 0.03); at.x += Math.sin(t * 19 - time * 34) * 0.035 * hump; at.y += Math.cos(t * 23 - time * 29) * 0.03 * hump }
    }
    if (m.ring > 0.01) for (let i = 1; i < KNOTS - 1; i++) { const hump = Math.sin(i / (KNOTS - 1) * Math.PI) * m.ring; m.knots[i].y += Math.sin(i * 0.9 + time * 61) * 0.05 * hump; m.knots[i].x += Math.cos(i * 1.1 + time * 53) * 0.03 * hump }
    // ---- Which way is out, carried along it so that it never flips over
    m.long[0] = 0
    for (let i = 0; i < KNOTS; i++) {
      const way = m.way[i].copy(m.knots[Math.min(KNOTS - 1, i + 1)]).sub(m.knots[Math.max(0, i - 1)]); if (way.lengthSq() < 1e-10) way.set(0, 1, 0); way.normalize()
      if (i) { m.long[i] = m.long[i - 1] + m.knots[i].distanceTo(m.knots[i - 1]); m.turn.setFromUnitVectors(m.way[i - 1], way); m.out[i].copy(m.out[i - 1]).applyQuaternion(m.turn).addScaledVector(way, -m.out[i].dot(way)).normalize() }
      else { m.out[0].set(0, 0, 1).cross(way); if (m.out[0].lengthSq() < 1e-4) m.out[0].set(1, 0, 0); m.out[0].normalize() }
    }
    const total = m.long[KNOTS - 1] || 1
    let from = 0
    const along = (s: number) => {
      const want = MathUtils.clamp(s, 0, 1) * total
      while (from < KNOTS - 2 && m.long[from + 1] < want) from++
      while (from > 0 && m.long[from] > want) from--
      const t = (want - m.long[from]) / Math.max(1e-6, m.long[from + 1] - m.long[from])
      m.p.lerpVectors(m.knots[from], m.knots[from + 1], t); m.t.lerpVectors(m.way[from], m.way[from + 1], t).normalize(); m.n.lerpVectors(m.out[from], m.out[from + 1], t).addScaledVector(m.t, -m.n.dot(m.t)).normalize(); m.b.crossVectors(m.t, m.n)
    }
    // ---- The steel. Pulled out it goes thin, wound up it goes fat, and the turns pile up on each other in the middle.
    const slack = 1.05 * k, thin = MathUtils.clamp(Math.sqrt(slack / Math.max(total, 0.2)), 0.9, 1.12), r = 0.0142 * k * MathUtils.clamp(0.75 + thin * 0.25, 0.8, 1), wide = 0.074 * k * thin
    // There is more of it than there looks: it feeds out from up inside his shoulder as it goes
    const turns = TURNS * MathUtils.clamp(1 + (total / slack - 1) * 0.17, 1, 2.6)
    const at = m.steel.getAttribute('position') as BufferAttribute, n = m.steel.getAttribute('normal') as BufferAttribute, uv = m.steel.getAttribute('uv') as BufferAttribute, P = at.array as Float32Array, N = n.array as Float32Array
    let o = 0
    for (let i = 0; i < RINGS; i++) {
      const t = i / (RINGS - 1), pile = m.wound * 0.105 * Math.sin(t * Math.PI * 4 + Math.PI), s = t - pile * Math.sin(t * Math.PI), a = t * turns * Math.PI * 2, ends = Math.min(1, t * 9, (1 - t) * 9), out = wide * (0.62 + 0.38 * ends) * (1 + m.wound * 0.42 * Math.sin(t * Math.PI) ** 2 + Math.sin(time * 38 + t * 21) * 0.035 * m.wound)
      along(s)
      m.r.copy(m.n).multiplyScalar(Math.cos(a)).addScaledVector(m.b, Math.sin(a))
      m.c.copy(m.p).addScaledVector(m.r, out)
      // Which way the wire itself is going, for the shape of its own round
      const pitch = total / turns / (Math.PI * 2 * out), side = 1 / Math.hypot(1, pitch)
      m.end.copy(m.b).multiplyScalar(Math.cos(a)).addScaledVector(m.n, -Math.sin(a)).multiplyScalar(-pitch * side); m.end.addScaledVector(m.t, side)
      for (let j = 0; j <= STEEL; j++, o += 3) {
        const c = ROUND[j * 2], d = ROUND[j * 2 + 1], x = m.r.x * c + m.end.x * d, y = m.r.y * c + m.end.y * d, z = m.r.z * c + m.end.z * d
        N[o] = x; N[o + 1] = y; N[o + 2] = z; P[o] = m.c.x + x * r; P[o + 1] = m.c.y + y * r; P[o + 2] = m.c.z + z * r
      }
    }
    if (!uv.getX(uv.count - 1)) { for (let i = 0; i < RINGS; i++) for (let j = 0; j <= STEEL; j++) uv.setXY(i * (STEEL + 1) + j, i / AROUND * 0.52, j / STEEL * 0.12 + i / AROUND * 0.37); uv.needsUpdate = true }
    at.needsUpdate = n.needsUpdate = true
    // ---- And the cable inside it, which has slack in it until it has not
    const C = m.cord.getAttribute('position') as BufferAttribute, D = m.cord.getAttribute('normal') as BufferAttribute, V = m.cord.getAttribute('uv') as BufferAttribute, fat = 0.021 * k * (0.72 + 0.28 * thin)
    from = 0; o = 0
    for (let i = 0; i < CABLE; i++) {
      const t = i / (CABLE - 1), loops = wide * 0.5 * Math.sin(t * Math.PI) * MathUtils.clamp(1.6 - total / slack, 0, 1)
      along(t); m.p.addScaledVector(m.n, Math.sin(t * 17) * loops).addScaledVector(m.b, Math.cos(t * 13) * loops)
      for (let j = 0; j <= STRAND; j++, o += 3) { const a = j / STRAND * Math.PI * 2, c = Math.cos(a), d = -Math.sin(a), x = m.n.x * c + m.b.x * d, y = m.n.y * c + m.b.y * d, z = m.n.z * c + m.b.z * d; D.array[o] = x; D.array[o + 1] = y; D.array[o + 2] = z; C.array[o] = m.p.x + x * fat; C.array[o + 1] = m.p.y + y * fat; C.array[o + 2] = m.p.z + z * fat; V.setXY(o / 3, t * 7, j / STRAND * 2) }
    }
    C.needsUpdate = D.needsUpdate = V.needsUpdate = true
  })
  return <>
    <group ref={root}><mesh geometry={m.steel} material={wear('rust2', indoors)} frustumCulled={false} castShadow raycast={() => {}} /><mesh geometry={m.cord} material={wear('braid', indoors)} frustumCulled={false} raycast={() => {}} /></group>
    <group ref={claw} visible={false}><ClawHand beast="coil" side={SIDES[side]} curl={curl} /></group>
  </>
}
const ROUND = Float32Array.from({ length: (STEEL + 1) * 2 }, (_, i) => { const a = (i >> 1) / STEEL * Math.PI * 2; return i % 2 ? Math.sin(a) : Math.cos(a) })
