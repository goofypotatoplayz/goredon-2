import { useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, LatheGeometry, MathUtils, Matrix4, MeshStandardMaterial, Object3D, Quaternion, TubeGeometry, Vector2, Vector3 } from 'three'
import type { BufferGeometry, Group, Mesh } from 'three'
import { cupSpot, CUPS, guestOf, into, mayDrink, PACE, pointedAt, seatRing, seatSpot, TABLE, tableRadius } from '@/lib/lastCall'
import { elbow, SNAP, TWIST } from '@/lib/lastCallPoses'
import { table } from '@/lib/lastCallTable'
import { playSwapSound } from '@/lib/lastCallSounds'
import { from, playBoneSound, playNeckSound, playPointSound, playServeSound, playVanishSound } from '@/lib/gameSounds'

/**
 * Nearly three metres of him, most of it arms, and no light comes back off any of it. He has no idea what is in the cups either, or
 * says he has not. He has nothing to say it with.
 *
 * He faces +Z. Everything he does is worked out from how far through a phase the table is, so everybody sees the same finger at the
 * same moment, and somebody who walks in halfway through sees him halfway through it.
 */
const nothing = () => {}, UP = new Vector3(0, 1, 0), HIPS = 1.5, SHOULDER = 0.74, WIDE = 0.15, UPPER = 0.8, FORE = 0.84
/** When each cup goes down, in seconds */
const SETS = [1.15, 2.35, 3.55] as const
/** Where the cups he has not put down yet are, and which those are. The table draws them. */
export const serving = { at: Array.from({ length: CUPS }, () => new Vector3()), his: [false, false, false] }
/** Where everybody's head is, for getting hold of */
export const heads = new Map<string, Vector3>()

// ---- Him ---------------------------------------------------------------------------------------------
let hide: MeshStandardMaterial | null = null
/** Black. Not dark: black. All anybody ever sees of him is where the lamp slides along an edge. */
const skin = () => hide ??= new MeshStandardMaterial({ color: '#010102', roughness: 0.34, metalness: 0 })
const shapes = new Map<string, BufferGeometry>()
const once = (name: string, make: () => BufferGeometry) => { let had = shapes.get(name); if (!had) shapes.set(name, had = make()); return had }
/** Turned on a lathe: how far up, and how wide there */
const turned = (name: string, line: readonly (readonly [number, number])[], flat = 1) => once(name, () => new LatheGeometry(new CatmullRomCurve3(line.map(([y, r]) => new Vector3(r, y, 0))).getPoints(line.length * 5).map(p => new Vector2(Math.max(0, p.x), p.y)), 26).scale(1, 1, flat))
/** Hips, a waist there is hardly any of, ribs, and shoulders narrower than they ought to be for what hangs off them */
const trunk = () => turned('trunk', [[-0.13, 0], [-0.09, 0.085], [0.02, 0.098], [0.2, 0.066], [0.36, 0.082], [0.54, 0.132], [0.68, 0.15], [0.76, 0.112], [0.82, 0.05], [0.95, 0.034], [1.12, 0.036]], 0.68)
/** Longer than a head, and a good deal longer at the back */
const skull = () => turned('skull', [[-0.2, 0], [-0.185, 0.04], [-0.1, 0.082], [0.02, 0.112], [0.13, 0.108], [0.2, 0.062], [0.225, 0]], 1.18)
/** One of length 1 about the middle of it, thickest just below the top, with a joint at either end */
const limb = (name: string, top: number, middle: number, bottom: number) => turned(name, [[-0.52, 0], [-0.5, bottom], [-0.3, middle * 0.9], [0.1, middle], [0.4, top * 0.86], [0.5, top], [0.53, 0]])
const leg = (side: 1 | -1) => once(`leg${side}`, () => new TubeGeometry(new CatmullRomCurve3([[0.066, 0, 0], [0.09, -0.36, 0.035], [0.092, -0.74, 0.07], [0.098, -1.1, 0.012], [0.104, -1.45, -0.03]].map(([x, y, z]) => new Vector3(side * x, HIPS + y, z))), 26, 0.036, 10))
/** Bones of a finger, knuckle first, in metres. There is one too many. */
const JOINTS = [0.085, 0.07, 0.06] as const
/** Across the palm from the little finger to the first: where each starts and how long it is against the longest */
const FINGERS = [[-0.044, 0.8], [-0.015, 0.94], [0.015, 1], [0.044, 0.95]] as const
/** Which one he points with. The first. There have been complaints. */
export const POINTER = 3, THUMB = 4

/** Fingers down -Z and the back of it up, like everybody's, and twice as long. `curls` is 0 for straight out, for each of them, thumb last. */
function LongHand({ side, curls }: { side: 1 | -1; curls: RefObject<number[]> }) {
  const joints = useRef<Array<Array<Group | null>>>([[], [], [], [], []]), now = useRef([0.3, 0.3, 0.3, 0.3, 0.3])
  useFrame((_, delta) => curls.current.forEach((to, i) => { const c = now.current[i] = MathUtils.damp(now.current[i], to, 11, delta); joints.current[i].forEach((node, k) => { if (node) node.rotation.x = -c * (i === THUMB ? 0.45 : [1.25, 1.5, 0.9][k]) - 0.03 }) }))
  const bone = turned('finger', [[0, 0.0078], [0.12, 0.0098], [0.5, 0.0066], [0.9, 0.0088], [1, 0.0074]]), claw = turned('claw', [[0, 0.0076], [0.35, 0.0066], [1, 0]])
  const finger = (i: number, size: number, k = 0): React.ReactNode => <group ref={n => { joints.current[i][k] = n }} position={k ? [0, 0, -JOINTS[k - 1] * size] : undefined}>
    <mesh geometry={k < 2 ? bone : claw} material={skin()} dispose={null} rotation={[-Math.PI / 2, 0, 0]} scale={[1, JOINTS[k] * size * (k < 2 ? 1 : 1.35), 1]} castShadow raycast={nothing} />
    {k < 2 && finger(i, size, k + 1)}
  </group>
  return <group scale={[-side, 1, 1]}>
    <mesh material={skin()} dispose={null} scale={[0.056, 0.016, 0.078]} castShadow raycast={nothing}><sphereGeometry args={[1, 16, 10]} /></mesh>
    {FINGERS.map(([x, size], i) => <group key={i} position={[x, 0, -0.062]} rotation={[0, -x * 1.6, 0]}>{finger(i, size)}</group>)}
    <group position={[0.05, -0.004, -0.004]} rotation={[0, -0.75, 0]}>{finger(THUMB, 0.78)}</group>
  </group>
}

type Arm = { upper: Mesh | null; fore: Mesh | null; hand: Group | null }
const newArm = (): Arm => ({ upper: null, fore: null, hand: null })
/** Fingers along `along`, the back of the hand to `back` */
function aimed(out: Quaternion, along: Vector3, back: Vector3, m: Matrix4, x: Vector3, y: Vector3, z: Vector3) { z.copy(along).normalize().negate(); y.copy(back).addScaledVector(z, -back.dot(z)).normalize(); x.crossVectors(y, z); return out.setFromRotationMatrix(m.makeBasis(x, y, z)) }

export function TheWaiter() {
  const root = useRef<Group>(null), spine = useRef<Group>(null), head = useRef<Group>(null), tray = useRef<Group>(null), eyes = useRef<Group>(null), arms = useRef<[Arm, Arm]>([newArm(), newArm()])
  const curls = [useRef([0.4, 0.4, 0.4, 0.4, 0.4]), useRef([0.4, 0.4, 0.4, 0.4, 0.4])] as const
  const s = useMemo(() => ({
    phase: '', was: 0, at: -1, behind: false, yaw: Math.PI, lean: 0, twist: 0, look: new Vector3(0, 1.2, 0), wants: new Vector3(), glance: 0, n: 0,
    hands: [new Vector3(), new Vector3()] as [Vector3, Vector3], turns: [new Quaternion(), new Quaternion()] as [Quaternion, Quaternion], to: [new Vector3(), new Vector3()] as [Vector3, Vector3], turnTo: [new Quaternion(), new Quaternion()] as [Quaternion, Quaternion],
    shoulder: new Vector3(), elbow: new Vector3(), pole: new Vector3(), a: new Vector3(), b: new Vector3(), c: new Vector3(), x: new Vector3(), y: new Vector3(), z: new Vector3(), m: new Matrix4(), q: new Quaternion(), aim: new Object3D(), skull: new Vector3(), fresh: true, swapping: 0,
  }), [])
  useFrame(({ clock }, delta) => {
    const r = root.current, sp = spine.current, h = head.current; if (!r || !sp || !h) return
    const now = table.supper, dt = Math.min(delta, 0.05), time = clock.elapsedTime, t = into(now), k = (rate: number) => s.fresh ? 1 : 1 - Math.exp(-rate * dt)
    if (s.phase !== now.phase || s.at !== now.at || s.n !== now.round) { if (s.phase !== now.phase || now.phase === 'snapping') s.was = 0; s.phase = now.phase; s.at = now.at; s.n = now.round }
    const was = s.was, crossed = (at: number) => was < at && t >= at && t - at < 0.6; s.was = t
    const home = tableRadius(now.chairs) + 0.34, snapping = now.phase === 'snapping', victim = snapping ? guestOf(now, now.doomed[now.at]) : undefined, behind = !!victim && t >= SNAP.here && t < SNAP.gone
    // ---- Where he is. He does not walk.
    if (behind !== s.behind) { s.behind = behind; from({ x: r.position.x, y: 1.6, z: r.position.z }, () => playVanishSound(0.8)); s.fresh = true; if (behind && victim) s.yaw = seatSpot(victim.seat, now.chairs).yaw + Math.PI }
    if (behind && victim) { const p = seatSpot(victim.seat, now.chairs, 0.56); r.position.set(p.x, 0, p.z) } else r.position.set(0, 0, home)
    // ---- What he is looking at, and how far over he is bent
    let lean = Math.sin(time * 0.8) * 0.012 + 0.04, facing = Math.PI, tilt = 0
    const headOf = (id: string | undefined, out: Vector3) => { const g = guestOf(now, id), known = id && heads.get(id); if (known) return out.copy(known); if (!g) return out.set(0, 1.1, 0); const p = seatSpot(g.seat, now.chairs); return out.set(p.x, 1.36, p.z) }
    const pointing = pointedAt(now), [left, right] = s.to, [turnL, turnR] = s.turnTo
    // Local to him, unless something below says otherwise: both of them hung straight down, which is a long way
    const own = (out: Vector3, x: number, y: number, z: number) => r.localToWorld(out.set(x, y, z)), way = (out: Vector3, x: number, y: number, z: number) => out.set(x, y, z).applyAxisAngle(UP, s.yaw)
    r.rotation.y = s.yaw; r.updateMatrixWorld(true)
    own(left, 0.25, 0.655 + Math.sin(time * 0.8) * 0.008, 0.1); aimed(turnL, way(s.a, 0.04, -1, 0.12), way(s.b, 1, 0, 0.35), s.m, s.x, s.y, s.z)
    own(right, -0.25, 0.64 + Math.sin(time * 0.8 + 0.7) * 0.008, 0.08); aimed(turnR, way(s.a, -0.04, -1, 0.12), way(s.b, -1, 0, 0.35), s.m, s.x, s.y, s.z)
    curls[0].current = [0.22, 0.17, 0.14, 0.1, 0.2]; curls[1].current = [0.2, 0.16, 0.12, 0.09, 0.2]
    let reach = 9, holding = -1

    if (now.phase === 'dealing') {
      lean = 0.1; own(left, 0.36, 1.4, 0.42); aimed(turnL, way(s.a, -0.5, 0, 1), way(s.b, 0, -1, 0), s.m, s.x, s.y, s.z); curls[0].current = [0.1, 0.1, 0.1, 0.1, 0.1]
      s.wants.set(0, 0.9, 0)
      for (let i = 0; i < CUPS; i++) {
        const spot = cupSpot(i), sets = SETS[i], go = MathUtils.smoothstep(t, sets - 0.62, sets - 0.06), back = MathUtils.smoothstep(t, sets + 0.12, sets + 0.5)
        serving.his[i] = t < sets
        own(serving.at[i], 0.36 + Math.sin(i * 2.1 + 0.4) * 0.08, 1.455, 0.44 + Math.cos(i * 2.1 + 0.4) * 0.08)
        if (t > sets - 0.95 && t < sets + 0.5) {
          s.a.copy(serving.at[i]); s.b.set(spot.x, spot.y, spot.z); s.a.lerp(s.b, go).y += Math.sin(go * Math.PI) * 0.13
          if (t < sets && go > 0.001) serving.at[i].copy(s.a)
          right.copy(s.a).y += 0.2 + back * 0.12; right.addScaledVector(way(s.c, 0, 0, -1), 0.05); aimed(turnR, way(s.b, -0.1, -1, 0.42), way(s.c, 0, 0.4, 1), s.m, s.x, s.y, s.z)
          curls[1].current = back > 0.2 ? [0.25, 0.2, 0.2, 0.25, 0.2] : [0.62, 0.55, 0.55, 0.62, 0.5]; reach = 16; holding = i
          lean = 0.1 + Math.max(go * (1 - back), 0) * (0.62 + (home - 1.26) * 0.5); s.wants.copy(s.a)
        }
        if (crossed(sets)) from(spot, () => playServeSound(1))
      }
    } else serving.his.fill(false)
    if (tray.current) { const on = now.phase === 'dealing' && t < PACE.deal - 0.35; tray.current.visible = on; if (on) { own(tray.current.position, 0.36, 1.44, 0.44) } }

    if (pointing) {
      const step = t - now.at * PACE.point, up = MathUtils.smoothstep(step, 0.06, 0.42)
      headOf(pointing, s.wants); s.a.copy(s.wants).sub(r.position); facing = Math.atan2(s.a.x, s.a.z); lean = 0.16 + up * 0.1; tilt = Math.sin(step * 2.2) * 0.12
      // All of it, from the shoulder, and the last joint of the finger a hand's width off their nose, or as near as his arm gets
      sp.localToWorld(s.shoulder.set(-WIDE, SHOULDER, 0))
      s.b.copy(s.wants).sub(s.shoulder); const far = s.b.length(); s.b.divideScalar(far); right.copy(s.shoulder).addScaledVector(s.b, Math.min(far - 0.52, 1.5) * (0.55 + up * 0.45)); right.y += (1 - up) * 0.35 + Math.sin(time * 23) * 0.0025
      aimed(turnR, s.b, s.c.copy(UP), s.m, s.x, s.y, s.z); curls[1].current = [1, 1, 1, 1, 0.9]; curls[1].current[POINTER] = 0; reach = 13
      if (crossed(now.at * PACE.point + 0.12) || was === 0 && t < 0.4 && now.at === 0 && !now.swap) { from(s.shoulder, () => playPointSound(1)); from(s.shoulder, () => playBoneSound(0.55)) }
    } else if (now.phase === 'drinking') {
      const waiting = now.drinkers.filter(id => mayDrink(now, id)), late = MathUtils.smoothstep(PACE.clock - now.left, 6, 9.5); lean = 0.08 + late * 0.36
      if (waiting.length) { headOf(waiting[Math.floor(time * (0.4 + late * 0.5)) % waiting.length], s.wants); s.a.copy(s.wants).sub(r.position); facing = Math.PI + MathUtils.clamp(Math.atan2(Math.sin(Math.atan2(s.a.x, s.a.z) - Math.PI), Math.cos(Math.atan2(s.a.x, s.a.z) - Math.PI)), -0.5, 0.5) }
    } else if (victim) {
      headOf(victim.id, s.wants); facing = s.yaw
      if (!behind) { facing = Math.PI; lean = 0.02; tilt = 0.3 } else {
        const grip = MathUtils.smoothstep(t, SNAP.here + 0.1, SNAP.grip), snap = MathUtils.clamp((t - SNAP.crack) / 0.085, 0, 1), side = victim.seat % 2 ? 1 : -1, off = MathUtils.smoothstep(t, SNAP.drop, SNAP.drop + 0.35), turned = snap * TWIST * 0.62 * side
        lean = 0.08 + grip * 0.2 - off * 0.22; tilt = side * (0.25 + snap * 0.25)
        for (const i of [0, 1] as const) {
          // One flat on each side of it, and then both of them round
          const at = (i ? -1 : 1) * Math.PI / 2 + turned, out = i ? right : left, w = MathUtils.lerp(0.62, 0.262, grip) + off * 0.3
          s.a.copy(heads.get(victim.id) ?? s.wants); if (off > 0) s.a.lerp(own(s.b, 0, 1.5, 0.5), off)
          way(s.c, Math.sin(at) * w, 0, Math.cos(at) * w); out.copy(s.a).add(s.c); out.y += (1 - grip) * 0.4 + 0.03; way(s.b, -Math.cos(at) * 0.1, 0, 0); out.sub(way(s.c, 0, 0, 0.07 * (1 - snap)))
          aimed(i ? turnR : turnL, way(s.b, -Math.sin(at) * 0.12 + Math.sin(turned) , -0.25, Math.cos(turned)), way(s.c, Math.sin(at), 0.1, Math.cos(at)), s.m, s.x, s.y, s.z); curls[i].current = grip > 0.8 && off < 0.3 ? [0.42, 0.38, 0.38, 0.42, 0.4] : [0.12, 0.05, 0.05, 0.12, 0.1]
        }
        reach = 26
        if (crossed(SNAP.crack)) { from(s.wants, () => playNeckSound(1)); from(s.wants, () => playBoneSound(1)) }
      }
    } else if (now.phase === 'settling') { const ill = now.guests.find(g => g.fate === 'poison' && (g.ago ?? 99) < PACE.poison); if (ill) { headOf(ill.id, s.wants); tilt = 0.42 } else s.wants.set(0, 0.9, 0) }
    else if (now.phase === 'over') { headOf(now.winner ?? now.guests[0]?.id, s.wants); s.a.copy(s.wants).sub(r.position); if (now.winner) { facing = Math.atan2(s.a.x, s.a.z); lean = 0.05 + MathUtils.smoothstep(t, 1, 1.9) * (1 - MathUtils.smoothstep(t, 4, 5)) * 0.7 } }
    else if (now.phase === 'waiting') { if ((s.glance -= dt) <= 0) { s.glance = 2 + Math.random() * 2.5; const g = now.guests[Math.floor(Math.random() * now.guests.length)]; s.c.set(0, 0, 0); if (g) headOf(g.id, s.skull); else s.skull.set(0, 1, 0) } s.wants.copy(s.skull) }
    // ---- Somebody has paid for this: one in each hand, round each other, and down where the other one was. He looks at whoever asked.
    if (now.swap) {
      const { a, b, left: togo } = now.swap, u = PACE.swap - togo, down = MathUtils.smoothstep(u, 0, 0.46), go = MathUtils.smoothstep(u, 0.56, 1.62), up = MathUtils.smoothstep(u, 1.72, PACE.swap), A = cupSpot(a), B = cupSpot(b), mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, out = Math.hypot(mx, mz) || 1, round = Math.sin(go * Math.PI)
      const lefty = r.worldToLocal(s.a.set(A.x, 0, A.z)).x > r.worldToLocal(s.b.set(B.x, 0, B.z)).x ? a : b
      facing = Math.PI; tilt = 0.24; lean = 0.1 + down * (1 - up) * (0.62 + (home - 1.26) * 0.5); reach = 16; holding = a; headOf(now.spent?.[now.spent.length - 1], s.wants)
      for (const cup of [a, b]) {
        // One goes round the outside, and the other over the top of the bell
        const [P, side] = cup === a ? [A, 0.13] : [B, -0.1], at = serving.at[cup], turn = Math.cos(go * Math.PI), i = cup === lefty ? 0 : 1, hand = s.to[i]
        at.set(mx + (P.x - mx) * turn + mx / out * side * round, TABLE.top + round * (cup === a ? 0.05 : 0.15), mz + (P.z - mz) * turn + mz / out * side * round); serving.his[cup] = true
        hand.copy(at).y += 0.2 + (1 - down) * 0.3 + up * 0.25; hand.addScaledVector(way(s.c, 0, 0, -1), 0.05); aimed(s.turnTo[i], way(s.b, i ? -0.1 : 0.1, -1, 0.42), way(s.c, 0, 0.4, 1), s.m, s.x, s.y, s.z)
        curls[i].current = down > 0.8 && up < 0.2 ? [0.62, 0.55, 0.55, 0.62, 0.5] : [0.25, 0.2, 0.2, 0.25, 0.2]
        if (s.swapping < 1.6 && u >= 1.6) from(at, () => playServeSound(0.8))
      }
      if (s.swapping < 0.56 && u >= 0.56) from({ x: mx, y: TABLE.top, z: mz }, () => playSwapSound(1))
      s.swapping = Math.max(0.001, u)
    } else s.swapping = 0
    if (now.phase !== 'waiting') s.glance = 0

    const wrap = Math.atan2(Math.sin(facing - s.yaw), Math.cos(facing - s.yaw)); s.yaw += wrap * k(pointing ? 7 : 4)
    s.lean += (lean - s.lean) * k(7); r.rotation.y = s.yaw; sp.rotation.x = s.lean; r.updateMatrixWorld(true)
    s.look.lerp(s.wants, k(pointing || victim ? 12 : 5))
    // ---- His head goes wherever it likes. There is nothing in there to stop it.
    h.parent!.getWorldQuaternion(s.q).invert(); h.getWorldPosition(s.aim.position); s.aim.up.set(Math.sin(tilt) * Math.cos(s.yaw), Math.cos(tilt), -Math.sin(tilt) * Math.sin(s.yaw)); s.aim.lookAt(s.look); h.quaternion.slerp(s.q.multiply(s.aim.quaternion), k(8))
    for (const i of [0, 1] as const) {
      const arm = arms.current[i], side = i ? -1 : 1, at = s.hands[i]
      at.lerp(s.to[i], k(reach)); s.turns[i].slerp(s.turnTo[i], k(reach))
      if (!arm.upper || !arm.fore || !arm.hand) continue
      sp.localToWorld(s.shoulder.set(side * WIDE, SHOULDER, 0)); arm.hand.position.copy(at); arm.hand.quaternion.copy(s.turns[i])
      // The wrist is a little way behind the middle of the palm
      s.b.set(0, 0, 0.05).applyQuaternion(s.turns[i]).add(at)
      elbow(s.elbow, s.shoulder, s.b, UPPER, FORE, way(s.pole, side * 0.9, pointing && i ? -0.55 : -0.7, behind ? -0.2 : -0.45))
      for (const [mesh, a, b] of [[arm.upper, s.shoulder, s.elbow], [arm.fore, s.elbow, s.b]] as const) { s.c.copy(b).sub(a); const long = s.c.length(); mesh.position.copy(a).add(b).multiplyScalar(0.5); mesh.quaternion.setFromUnitVectors(UP, s.c.divideScalar(-long)); mesh.scale.set(1, long, 1) }
    }
    // They shut for a moment, now and then, and there is nobody there at all
    if (eyes.current) eyes.current.visible = Math.sin(time * 0.61) + Math.sin(time * 1.37) < 1.9
    if (holding < 0) serving.his.forEach((his, i) => { if (his && now.phase !== 'dealing') serving.his[i] = false })
    s.fresh = false
  }, -0.4)
  return <group name="the-waiter">
    <group ref={root}>
      {([1, -1] as const).map(side => <group key={side}><mesh geometry={leg(side)} material={skin()} dispose={null} castShadow raycast={nothing} /><mesh position={[side * 0.108, 0.026, 0.07]} scale={[0.036, 0.026, 0.17]} material={skin()} dispose={null} castShadow raycast={nothing}><sphereGeometry args={[1, 14, 10]} /></mesh></group>)}
      <group ref={spine} position={[0, HIPS, 0]}>
        <mesh geometry={trunk()} material={skin()} dispose={null} castShadow raycast={nothing} />
        <mesh position={[0, SHOULDER, 0]} rotation={[0, 0, Math.PI / 2]} geometry={turned('yoke', [[-0.2, 0], [-0.185, 0.034], [-0.1, 0.046], [0, 0.06], [0.1, 0.046], [0.185, 0.034], [0.2, 0]])} material={skin()} dispose={null} castShadow raycast={nothing} />
        <group ref={head} position={[0, 1.2, 0.03]}>
          <mesh geometry={skull()} material={skin()} dispose={null} castShadow raycast={nothing} />
          {/* The only two things on him that are not black, so that everybody knows which way he is looking */}
          <group ref={eyes}>{[1, -1].map(x => <mesh key={x} position={[x * 0.042, 0.03, 0.121]} raycast={nothing}><sphereGeometry args={[0.0062, 8, 6]} /><meshBasicMaterial color="#e9e4d4" toneMapped={false} fog={false} /></mesh>)}</group>
        </group>
      </group>
    </group>
    {([0, 1] as const).map(i => <group key={i}>
      <mesh ref={n => { arms.current[i].upper = n }} geometry={limb('upper', 0.036, 0.029, 0.024)} material={skin()} dispose={null} castShadow raycast={nothing} />
      <mesh ref={n => { arms.current[i].fore = n }} geometry={limb('fore', 0.027, 0.024, 0.015)} material={skin()} dispose={null} castShadow raycast={nothing} />
      <group ref={n => { arms.current[i].hand = n }}><LongHand side={i ? 1 : -1} curls={curls[i]} /></group>
    </group>)}
    <group ref={tray} visible={false}><mesh castShadow raycast={nothing}><cylinderGeometry args={[0.19, 0.18, 0.012, 32]} /><meshStandardMaterial color="#8e887a" roughness={0.3} metalness={0.5} /></mesh></group>
  </group>
}
