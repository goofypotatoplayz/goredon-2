import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, type BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, Euler, Group, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, Quaternion, TubeGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sparks } from '@/lib/burstsOf'
import { PLANS } from '@/lib/beastShapes'
import { BEASTS } from '@/lib/beasts'
import type { Curl } from '@/lib/btm'
import { firstPersonOnly } from '@/lib/filming'
import { from, playChainsawSound, playPistonStepSound, playTalonSound } from '@/lib/gameSounds'
import { mallRun } from '@/lib/mallRun'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { bend, footAt, LIVE, scuttleAt, slung } from '@/lib/runner'
import { CHAIN, HIP, SHIN, THIGH, toothAt } from '@/lib/subject'
import { FEEL } from '@/lib/tuning'
import { NameTag } from './NameTag'
import { OpenWound } from './OpenWound'
import { ClawHand, grown, HALF_TURN, Limb, MonsterHead, MonsterTrunk, Piece, stretch, wear, wristOf } from './TheMonster'

/** How SUBJECT-09 is drawn, which is mostly a matter of where its legs are (src/lib/runner.ts says when, src/lib/subject.ts what they are made of). */
const nothing = () => {}
const K = PLANS.subject09.scale, UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), SIDES = [-1, 1] as const, ANKLE = 0.078

/** What is in its right arm. The hand on the end comes apart down the middle, and this comes out. Points down -Z. */
export function SawArm({ out }: { out: () => number }) {
  const halves = useRef<Array<Group | null>>([]), bar = useRef<Group>(null), chain = useRef<InstancedMesh>(null), [m] = useState(() => ({ far: 0, tooth: { y: 0, z: 0, turn: 0 }, at: new Vector3(), turn: new Quaternion(), look: new Euler(), one: new Vector3(1, 1, 1), matrix: new Matrix4(), shape: new ConeGeometry(0.0125, 0.03, 3, 1), metal: new MeshStandardMaterial({ color: '#8d8a84', roughness: 0.55, metalness: 0.4, flatShading: true }) }))
  useEffect(() => () => { m.shape.dispose(); m.metal.dispose() }, [m])
  useFrame((_, delta) => {
    const far = out(), wide = MathUtils.smoothstep(far, 0, 0.45), run = MathUtils.smoothstep(far, 0.12, 0.95), shake = far > LIVE ? 0.0035 : 0
    halves.current.forEach((h, i) => { if (h) { h.rotation.y = (i ? 1 : -1) * wide * -0.4; h.position.x = (i ? 1 : -1) * wide * 0.03 } })
    if (!bar.current) return
    bar.current.visible = far > 0.02; if (!bar.current.visible) return
    bar.current.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 2, MathUtils.lerp(0.55, -0.12, run))
    // It is going round before it is all the way out
    m.far = (m.far + delta * far * 3.1) % 1
    for (let i = 0; i < CHAIN.teeth; i++) { toothAt(m.far + i / CHAIN.teeth, m.tooth); m.matrix.compose(m.at.set(i % 2 ? 0.005 : -0.005, m.tooth.y, m.tooth.z), m.turn.setFromEuler(m.look.set(m.tooth.turn - 0.45, 0, 0)), m.one); chain.current?.setMatrixAt(i, m.matrix) }
    if (chain.current) chain.current.instanceMatrix.needsUpdate = true
  })
  return <group scale={K}>
    <Piece beast="subject09" of="wrist" />
    {SIDES.map((s, i) => <group key={s} ref={node => { halves.current[i] = node }} position={[0, 0, 0.1]}><group position={[0, 0, -0.1]} scale={[s, 1, 1]}><Piece beast="subject09" of="half" /></group></group>)}
    <group ref={bar} visible={false}><Piece beast="subject09" of="gun" /><instancedMesh ref={chain} args={[m.shape, m.metal, CHAIN.teeth]} frustumCulled={false} raycast={nothing} /></group>
  </group>
}

/** The four bits of a leg, and a way to put them all somewhere at once */
type Leg = Record<'thigh' | 'shin' | 'knee' | 'foot', Group | null>
const newLegs = (): [Leg, Leg] => [{ thigh: null, shin: null, knee: null, foot: null }, { thigh: null, shin: null, knee: null, foot: null }]
const Legs = ({ legs }: { legs: [Leg, Leg] }) => <>{legs.map((leg, i) => <group key={i}>
  <Limb beast="subject09" of="thigh" place={n => { leg.thigh = n }} /><Limb beast="subject09" of="shin" place={n => { leg.shin = n }} /><group ref={n => { leg.knee = n }}><group scale={K}><Piece beast="subject09" of="knee" /></group></group><group ref={n => { leg.foot = n }}><group scale={K} rotation={[0, Math.PI, 0]}><Piece beast="subject09" of="foot" /></group></group>
</group>)}</>
const knee = new Vector3(), along = new Vector3(), ankle = new Vector3()
/** `sole` is where the bottom of its foot ought to be, and is moved if it cannot reach */
function plant(leg: Leg, hip: Vector3, sole: Vector3, turn: Quaternion, towards: Vector3, /** How much longer or shorter than it was made: see `tall` */ long = 1) {
  ankle.set(0, ANKLE * K, 0).applyQuaternion(turn).add(sole); const most = (THIGH + SHIN) * K * long * 0.9985, far = ankle.distanceTo(hip)
  if (far > most) { along.copy(ankle).sub(hip).multiplyScalar(most / far).add(hip); sole.add(along).sub(ankle); ankle.copy(along) }
  bend(hip, ankle, THIGH * K * long, SHIN * K * long, towards, knee)
  stretch(leg.thigh, knee, hip, along, K); stretch(leg.shin, ankle, knee, along, K); leg.knee?.position.copy(knee); leg.foot?.position.copy(sole); leg.foot?.quaternion.copy(turn)
  if (leg.knee) leg.knee.quaternion.copy(turn)
}
/** It stands up straight. Its eyes are wherever somebody's really are, so its rams run out, or in, until there is no bend left in either knee. */
const tall = (hip: number, ground: number) => MathUtils.clamp((hip - ground - ANKLE * K) / ((THIGH + SHIN) * K), 0.62, 1.4)
/** A metre of neck: gristle and wire wound round each other, thickest at both ends. It is stretched between its head and the rest of it, whatever they are doing. */
let gullet: [BufferGeometry, BufferGeometry] | null = null
function Neck() {
  const [meat, wires] = gullet ??= (() => {
    const paint = (g: BufferGeometry, colour: (y: number) => [number, number, number]) => { const at = g.attributes.position, out = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) out.set(colour(at.getY(i)), i * 3); g.setAttribute('color', new BufferAttribute(out, 3)); return g }
    const tube = new CylinderGeometry(0.062, 0.074, 1, 12, 14, true), at = tube.attributes.position
    for (let i = 0; i < at.count; i++) { const y = at.getY(i), a = Math.atan2(at.getZ(i), at.getX(i)), k = 1 - 0.26 * Math.cos(y * Math.PI) ** 2 + 0.09 * Math.sin(a * 5 + y * 15) + 0.05 * Math.sin(y * 62); at.setX(i, at.getX(i) * k); at.setZ(i, at.getZ(i) * k) } tube.computeVertexNormals()
    const inks: [number, number, number][] = [[0.05, 0.05, 0.055], [0.3, 0.03, 0.025], [0.07, 0.075, 0.08], [0.2, 0.13, 0.03], [0.045, 0.045, 0.05]]
    const cords = inks.map((ink, n) => paint(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 7 }, (_, i) => { const y = i / 6 - 0.5, a = n / inks.length * Math.PI * 2 + y * 3.4, r = 0.066 - 0.014 * Math.cos(y * Math.PI) + 0.008 * Math.sin(n * 2.3 + i); return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r) })), 18, 0.0095 + n % 3 * 0.002, 5), () => ink))
    return [paint(tube, y => { const d = 0.34 + 0.12 * Math.abs(y); return [d, d * 0.9, d * 0.84] }), mergeGeometries(cords)!] as [BufferGeometry, BufferGeometry]
  })()
  return <><mesh geometry={meat} material={wear('pallor')} castShadow raycast={nothing} dispose={null} /><mesh geometry={wires} material={wear('plain')} raycast={nothing} dispose={null} /></>
}
/** Under a ceiling: how much lower than its own eyes the rest of the world sees it hang, and how far over its eyes the ceiling is. Otherwise its head is in it. */
const HANGS = 0.42, OVERHEAD = 0.05
/** Metres to a whole stride of it: two steps running, or all four of them coming down once */
const STRIDE = () => FEEL.subject.stride * 2, SCUTTLE = 1.05

/** Whoever is SUBJECT-09, as everybody else sees them. Everything is worked out as big as it really is, and made smaller all at once. */
export function SubjectBody({ player, players, own, as, tag, shrunk, floor }: { player: NetworkPlayer; players: ReadonlyMap<string, NetworkPlayer>; own: boolean; as?: 'subject09'; tag?: string; shrunk: number; floor: (at: Vector3) => number }) {
  const plan = PLANS.subject09, root = useRef<Group>(null), head = useRef<Group>(null), trunk = useRef<Group>(null), neck = useRef<Group>(null), uppers = useRef<Array<Group | null>>([]), fores = useRef<Array<Group | null>>([]), elbows = useRef<Array<Group | null>>([]), hands = useRef<Array<Group | null>>([]), [legs] = useState(newLegs), /** Where the saw was, once somebody has had it off */ stub = useRef({ on: false, at: new Vector3() })
  const s = useRef({ placed: false, stride: 0, speed: 0, foot: 0, loud: 0, low: 0, tilt: 0, over: 0, heading: 0, long: 1, saw: 0, roared: 0, air: 0, curl: [[0, 0, 0], [0, 0, 0]] as [Curl, Curl], planted: [0, 0] }).current
  const v = useMemo(() => ({ at: new Vector3(), last: new Vector3(), a: new Vector3(), b: new Vector3(), c: new Vector3(), wrist: new Vector3(), along: new Vector3(), middle: new Vector3(), feet: new Vector3(), hip: new Vector3(), way: new Vector3(), turn: new Quaternion(), yaw: new Quaternion(), flat: new Quaternion(), under: new Quaternion(), lie: new Quaternion(), sole: new Quaternion(), look: new Euler(), foot: { ahead: 0, up: 0, tip: 0 }, grip: [new Vector3(), new Vector3()] as [Vector3, Vector3] }), [])
  useEffect(() => { if (own) return; mallRun.grips.set(player.id, v.grip); return () => { if (mallRun.grips.get(player.id) === v.grip) mallRun.grips.delete(player.id) } }, [own, player.id, v])
  useFrame(({ camera, clock }, delta) => {
    const h = head.current, b = trunk.current, live = grown(players.get(player.id) ?? player, shrunk), t = clock.elapsedTime; if (!h || !b) return
    const follow = s.placed ? Math.min(1, delta * 26) : 1
    if (s.placed && v.at.set(...live.head.position).distanceTo(h.position) > 9) s.placed = false
    v.last.copy(h.position); h.position.lerp(v.at.set(...live.head.position), follow); h.quaternion.slerp(v.turn.set(...live.head.rotation), follow); s.loud = Math.max(live.speaking, (live.hunt?.saw ?? 0) * 0.55)
    const away = camera.getWorldPosition(v.at).divideScalar(shrunk).distanceTo(h.position) * shrunk; if (root.current) root.current.visible = (own || away > 0.6) && !(live.hunt?.burst || live.hunt?.dead); if (!own) vrMultiplayer.setVoiceDistance(player.id, away)
    const crawl = own ? mallRun.legs.crawl : live.hunt?.crawl ?? 0
    // Down in a tenth of a second. Up again in about the same.
    s.low = MathUtils.damp(s.low, crawl ? 1 : 0, 19, delta); s.tilt = MathUtils.damp(s.tilt, crawl === 2 ? 1 : 0, 15, delta); s.over = MathUtils.damp(s.over, crawl === 3 ? 1 : 0, 11, delta); s.saw = MathUtils.damp(s.saw, live.hunt?.saw ?? 0, 22, delta)
    const moved = s.placed ? Math.min(1.6, crawl ? h.position.distanceTo(v.last) : Math.hypot(h.position.x - v.last.x, h.position.z - v.last.z)) : 0
    s.speed = MathUtils.damp(s.speed, moved / Math.max(delta, 0.001), 9, delta); s.stride += moved / (crawl ? SCUTTLE : STRIDE())
    v.look.setFromQuaternion(h.quaternion, 'YXZ'); const yaw = v.look.y; v.yaw.setFromAxisAngle(UP, yaw); v.way.set(0, 0, -1).applyQuaternion(v.yaw)
    const ground = floor(v.feet.set(h.position.x, h.position.y - 0.7, h.position.z).multiplyScalar(shrunk)) / shrunk, step = Math.sin(s.stride * Math.PI * 2)
    // ---- Standing up: most of the way over the front of its own feet, the faster it goes
    const lean = Math.min(0.5, s.speed * 0.04), shiver = Math.sin(t * 27) * Math.sin(t * 5.3) > 0.7 ? Math.sin(t * 90) * 0.035 : 0
    v.a.set(0, -plan.hang.down * K - lean * 0.16, plan.hang.back * K + lean * 0.42).applyQuaternion(v.yaw).add(h.position); v.turn.setFromEuler(v.look.set(-lean + shiver * 0.5, yaw + step * 0.1 * Math.min(1, s.speed / 4), step * 0.04, 'YXZ'))
    // ---- And on all fours. The same thing on a floor and up a wall: only which way is up is different.
    v.flat.copy(v.yaw).multiply(v.sole.setFromAxisAngle(RIGHT, s.tilt * Math.PI / 2))
    // Across a ceiling it goes the way it is going, whatever it is looking at. Its head comes round on its own.
    if (s.over > 0.002) { const gx = h.position.x - v.last.x, gz = h.position.z - v.last.z; if (crawl !== 3 && s.over < 0.05 || !s.placed) s.heading = yaw; else if (gx * gx + gz * gz > 0.0004) s.heading += Math.atan2(Math.sin(Math.atan2(-gx, -gz) - s.heading), Math.cos(Math.atan2(-gx, -gz) - s.heading)) * Math.min(1, delta * 9); v.flat.slerp(v.under.setFromAxisAngle(UP, s.heading).multiply(v.sole.set(0, 0, 1, 0)), s.over) } else s.heading = yaw
    if (root.current) root.current.position.y = -HANGS * s.over
    v.middle.set(shiver * 0.6, -0.17, 0.44).multiplyScalar(K).applyQuaternion(v.flat).add(h.position); const hung = slung(v.middle.y, ground, K), high = MathUtils.lerp(MathUtils.clamp(hung - ground, 0.36 * K, 0.72 * K), 0.46 * K, Math.max(s.tilt, s.over)); if (s.tilt < 0.5 && s.over < 0.5) v.middle.y = MathUtils.lerp(hung, v.middle.y, Math.max(s.tilt, s.over) * 2); if (s.over > 0.002) v.middle.y = MathUtils.lerp(v.middle.y, h.position.y + OVERHEAD + HANGS - high, s.over)
    v.lie.copy(v.flat).multiply(v.sole.setFromEuler(v.look.set(-Math.PI / 2 + 0.16, Math.sin(s.stride * Math.PI * 4) * 0.12, Math.sin(s.stride * Math.PI * 2 + 1) * 0.16 + shiver * 2, 'XYZ')))
    b.position.lerpVectors(v.a, v.middle, s.low); b.quaternion.copy(v.turn).slerp(v.lie, s.low)
    // And whatever it is doing, there is a neck between the two of them, as long as it needs to be
    v.a.set(0, -0.1, 0.06).multiplyScalar(K).applyQuaternion(h.quaternion).add(h.position); v.b.set(0, 0.2, 0.01).multiplyScalar(K).applyQuaternion(b.quaternion).add(b.position); const reachy = v.a.distanceTo(v.b) / K
    stretch(neck.current, v.b, v.a, v.along, K * MathUtils.clamp(1.25 - reachy * 0.45, 0.72, 1.1))
    const airborne = !crawl && h.position.y - ground > (plan.hang.down - HIP.y + THIGH + SHIN) * K + 0.3; s.air = MathUtils.damp(s.air, airborne ? 1 : 0, 14, delta)
    SIDES.forEach((side, i) => {
      // ---- Legs
      v.hip.set(side * HIP.x, HIP.y, -HIP.z).multiplyScalar(K).applyQuaternion(b.quaternion).add(b.position)
      footAt(s.stride + i * 0.5, s.speed, v.foot); if (!i) s.long = MathUtils.lerp(airborne || s.air > 0.3 ? s.long : tall(v.hip.y, ground), 1, s.low)
      v.c.set(side * HIP.x, 0, -v.foot.ahead + plan.hang.back * Math.max(0, 1 - s.speed) + 0.02 + lean * 0.3).multiplyScalar(K).applyQuaternion(v.yaw).add(h.position).setY(ground + v.foot.up * K)
      // Nothing to stand on: they trail, and they do not hang still
      if (s.air > 0.01) { v.b.set(side * 0.14, -0.72 + Math.sin(t * 13 + i * 2.6) * 0.05, 0.28 - i * 0.34).multiplyScalar(K).applyQuaternion(v.yaw).add(v.hip); v.c.lerp(v.b, s.air) }
      v.turn.copy(v.yaw).multiply(v.sole.setFromEuler(v.look.set(v.foot.tip * Math.min(1, s.speed) - s.air * 0.6, side * -0.12, 0)))
      scuttleAt((i + 2) as 2 | 3, s.stride, t, s.speed, v.a); v.a.multiplyScalar(K).y -= high; v.a.applyQuaternion(v.flat).add(v.middle)
      v.c.lerp(v.a, s.low); v.turn.slerp(v.lie.copy(v.flat).multiply(v.sole.setFromAxisAngle(UP, side * -0.8)), s.low)
      v.b.set(side * 0.18, 0, -1).applyQuaternion(v.yaw); v.a.set(side * 0.75, 1, 0.12).applyQuaternion(v.flat); plant(legs[i], v.hip, v.c, v.turn, v.b.lerp(v.a, s.low), s.long)
      // ---- Arms
      const hand = hands.current[i], net = side < 0 ? live.leftHand : live.rightHand, reach = live.hunt?.reach[i] ?? 0; if (!hand) return
      if (net.visible) { v.at.set(...net.position); v.turn.set(...net.rotation) } else {
        // On a keyboard they are for keeping its balance, and for going in front of it when it wants something
        const swing = Math.sin((s.stride + i * 0.5) * Math.PI * 2) * Math.min(1, s.speed / 5), out = Math.max(reach, i ? s.saw : 0)
        v.at.set(side * 0.38, -0.98 + Math.max(0, swing) * 0.3, -0.1 - swing * 0.42).multiplyScalar(K).applyQuaternion(v.yaw).add(h.position)
        v.b.set(side * 0.2, -0.42, -0.95).multiplyScalar(K).applyQuaternion(h.quaternion).add(h.position); v.at.lerp(v.b, out); v.turn.setFromEuler(v.look.set(MathUtils.lerp(-1.2 + swing * 0.5, -0.24, out), yaw, 0, 'YXZ'))
      }
      v.grip[i].copy(v.at).multiplyScalar(shrunk); if (!own && !as) mallRun.hands[i].copy(v.grip[i])
      // On the floor with the rest of them, unless it is holding something, or somebody
      const down = s.planted[i] = MathUtils.damp(s.planted[i], crawl && !(i && (live.hunt?.saw ?? 0) > 0.05) && reach < 0.4 ? 1 : 0, 22, delta)
      if (down > 0.01) { scuttleAt(i as 0 | 1, s.stride, t, s.speed, v.a); v.a.multiplyScalar(K).y -= high - 0.05; v.a.applyQuaternion(v.flat).add(v.middle); v.at.lerp(v.a, down); v.turn.slerp(v.lie.copy(v.flat).multiply(v.sole.setFromEuler(v.look.set(-0.3, side * -0.35, 0))), down) }
      const quick = s.placed ? Math.min(1, delta * (down > 0.5 ? 60 : 26)) : 1; hand.position.lerp(v.at, quick); hand.quaternion.slerp(v.turn, quick); s.curl[i] = down > 0.5 ? [0.1, 0.2, 0.2] : live.hunt?.curl[i] ?? s.curl[i]
      v.a.set(side * plan.shoulder.x, plan.shoulder.y, -plan.shoulder.z).multiplyScalar(K).applyQuaternion(b.quaternion).add(b.position); wristOf('subject09', i, hand.position, hand.quaternion, v.wrist)
      v.b.set(side * 0.2, -0.14, 0.22).multiplyScalar(K).applyQuaternion(v.yaw); v.c.set(side * 0.34, 0.34, 0.06).multiplyScalar(K).applyQuaternion(v.flat); v.b.lerp(v.c, down).addScaledVector(v.a, 0.5).addScaledVector(v.wrist, 0.5)
      stretch(uppers.current[i], v.a, v.b, v.along, K); stretch(fores.current[i], v.b, v.wrist, v.along, K); elbows.current[i]?.position.copy(v.b)
      const short = !!((own ? mallRun.lacked : live.hunt?.lacks ?? 0) & 1 << i); for (const n of [hand, uppers.current[i], fores.current[i], elbows.current[i]]) if (n) n.visible = !short; if (i) { stub.current.on = short; stub.current.at.copy(v.a) }
    })
    // ---- You hear all of it
    const foot = Math.floor(s.stride * (crawl ? 4 : 2)); if (foot !== s.foot) { s.foot = foot; if (!own && s.placed && s.speed > 0.8 && !airborne) { const near = Math.max(0, 1 - away / 34) ** 1.4 * (as ? 0.5 : 1); from({ x: h.position.x * shrunk, y: (ground + 0.1) * shrunk, z: h.position.z * shrunk }, () => (crawl ? playTalonSound : playPistonStepSound)(near)) } }
    const hand = hands.current[1], now = performance.now()
    if (!own && hand && (live.hunt?.saw ?? 0) > 0.1 && now - s.roared > 250) { s.roared = now; v.at.copy(hand.position).multiplyScalar(shrunk); const at = v.at; from({ x: at.x, y: at.y, z: at.z }, () => playChainsawSound(Math.max(0, 1 - away / 36) ** 1.2 * (as ? 0.6 : 1) * s.saw)); if (s.saw > LIVE && away < 30) { v.along.set(0, 0, -1).applyQuaternion(hand.quaternion); sparks(v.at.addScaledVector(v.along, (0.3 + Math.random() * 0.8) * shrunk), v.b.set(0, 1, 0).addScaledVector(v.along, -0.6), 3, 2.4) } }
    s.placed = true
  })
  return <group ref={root} name="the-monster">
    <group ref={head}><group rotation={[0, Math.PI, 0]} position={[0, 0, 0.09]}><MonsterHead beast="subject09" loud={() => s.loud} /></group>{tag && !own && <group position={[0, 0.5 * K, 0]} scale={1 / shrunk}><NameTag name={tag} /></group>}</group>
    <group ref={trunk}><group quaternion={HALF_TURN}><MonsterTrunk beast="subject09" /></group></group>
    <group ref={neck}><Neck /></group>
    <Legs legs={legs} />
    <OpenWound at={(seat, way) => { const b = trunk.current; if (!stub.current.on || !b || !root.current?.visible) return false; seat.copy(stub.current.at); way.set(1, -0.1, 0).applyQuaternion(b.quaternion); return true }} ground={{ contact: () => null, floor: at => floor(at) / shrunk }} radius={0.1 * K} size={K} shrunk={shrunk} />
    {SIDES.map((side, i) => <group key={side}>
      <Limb beast="subject09" of={i ? 'stub' : 'upper'} place={n => { uppers.current[i] = n }} /><Limb beast="subject09" of={i ? 'brace' : 'fore'} place={n => { fores.current[i] = n }} /><group ref={n => { elbows.current[i] = n }}><group scale={K}><Piece beast="subject09" of={i ? 'knuckle' : 'elbow'} /></group></group>
      <group ref={n => { hands.current[i] = n }}><ClawHand beast="subject09" side={side} curl={() => s.curl[i]} saw={() => s.saw} /></group>
    </group>)}
  </group>
}

/** Its own legs, for looking down at. Out of sight when it is on all fours, since then they are behind it. */
export function OwnLegs() {
  const root = useRef<Group>(null), [legs] = useState(newLegs), [v] = useState(() => ({ yaw: new Quaternion(), look: new Euler(), at: new Vector3(), hip: new Vector3(), sole: new Vector3(), turn: new Quaternion(), tip: new Quaternion(), ahead: new Vector3(), last: new Vector3(), foot: { ahead: 0, up: 0, tip: 0 }, stride: 0, speed: 0 }))
  useFrame(({ camera }, delta) => {
    const n = root.current; if (!n) return
    const { legs: run, feet, size } = mallRun, k = size / BEASTS.subject09.size; n.visible = run.crawl === 0; n.scale.setScalar(k); camera.getWorldPosition(v.at).divideScalar(k)
    const moved = Math.min(1.6, Math.hypot(v.at.x - v.last.x, v.at.z - v.last.z)); v.last.copy(v.at); v.speed = MathUtils.damp(v.speed, moved / Math.max(delta, 0.001), 9, delta); v.stride += moved / STRIDE(); if (!n.visible) return
    v.look.setFromQuaternion(camera.getWorldQuaternion(v.turn), 'YXZ'); v.yaw.setFromAxisAngle(UP, v.look.y); v.ahead.set(0, 0, -1).applyQuaternion(v.yaw)
    const ground = feet.y / k; SIDES.forEach((side, i) => {
      v.hip.set(side * HIP.x, -0.96, 0.3).multiplyScalar(K).applyQuaternion(v.yaw).add(v.at); footAt(v.stride + i * 0.5, v.speed, v.foot)
      v.sole.set(side * 0.13, 0, 0.26 - v.foot.ahead).multiplyScalar(K).applyQuaternion(v.yaw).add(v.at).setY(ground + v.foot.up * K); v.turn.copy(v.yaw).multiply(v.tip.setFromEuler(v.look.set(v.foot.tip * Math.min(1, v.speed), side * -0.12, 0)))
      plant(legs[i], v.hip, v.sole, v.turn, v.ahead, tall(v.hip.y, ground))
    })
  })
  return <group ref={firstPersonOnly.ref}><group ref={root}><Legs legs={legs} /></group></group>
}

/** Standing about being looked at. Faces +Z, like everything else that does. */
export function StandingLegs() {
  const [legs] = useState(newLegs)
  useLayoutEffect(() => { const hip = new Vector3(), sole = new Vector3(), turn = new Quaternion(), ahead = new Vector3(0, 0, 1); SIDES.forEach((side, i) => { hip.set(side * HIP.x, HIP.y, HIP.z).multiplyScalar(K); sole.set(side * (i ? 0.19 : 0.13), HIP.y - (THIGH + SHIN) * 0.997 - ANKLE + 0.004, i ? 0.04 : -0.03).multiplyScalar(K); turn.setFromEuler(new Euler(0, Math.PI + side * 0.2, 0)); plant(legs[i], hip, sole, turn, ahead) }) }, [legs])
  return <Legs legs={legs} />
}
