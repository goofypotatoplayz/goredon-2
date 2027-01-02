import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CylinderGeometry, DoubleSide, DynamicDrawUsage, Euler, InstancedMesh, MathUtils, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3, type Group, type PerspectiveCamera } from 'three'
import { smoke, sparks } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { cloudGoing } from '@/lib/cloudPlay'
import { BOARDS, boardSheet, chestShapes, crowShapes, drumSheet, fixtures, hoopShape } from '@/lib/cloudProps'
import { beside, CHESTS, cloudContact, cloudFloor, COUNTER_AT, Course, HATCH_AT, HOOPS, pegAt, RACK_AT, RESET_AT, type ChestSpot } from '@/lib/clouds'
import { from, playCanvasSound, playClampSound, playClangSound, playCreakSound, playFarThunderSound, playFleshHitSound, playGrabSound, playKnockSound, playPuffSound, playSnapSound, playSwipeSound, playTickSound, playTinCawSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { skyLook } from '@/lib/cloudKit'
import { limbBlood } from '@/lib/limbBlood'
import { limbs, SPOILS } from '@/lib/limbs'
import { tidyUp } from '@/lib/limbWork'
import { loose, newId } from '@/lib/loose'
import { put } from '@/lib/looseWork'
import { pushed } from '@/lib/moved'
import { vrMultiplayer } from '@/lib/multiplayer'
import { brief, briefTurn, type Play } from '@/lib/playNews'
import { loadSky } from '@/lib/samples'
import { mount, storm, STORM } from '@/lib/skyDragon'
import { CROW, flockOf, flocks, swat, type Company } from '@/lib/skyFlock'
import { Lever } from './Lever'
import { StormDragon } from './StormDragon'

const nothing = () => {}, UP = new Vector3(0, 1, 0), SIDES = ['left', 'right'] as const, ONE = new Vector3(1, 1, 1)
/** Milliseconds before whatever was in a chest has been put back, by whoever it is that does that */
const AGAIN = 8 * 60_000
/** What is in the one that has not got DNA in it */
const PRIZES = ['saw', 'claw', 'shotgun', 'hook', 'glove'] as const
/** Shelved here rather than on the page: it costs a class of its own */
const course = new Course()

export interface CloudsPlayProps {
  active: boolean; player: RefObject<Vector3>; offset: RefObject<Vector3>; controllers: Group[]; camera: RefObject<PerspectiveCamera | null>;
  coins: number; onEarn: (dna: number, why: string, quiet?: boolean) => void; /** Back up the rope */ onHold: () => void; clicking: () => boolean
}
/** Everything in the Clouds that does something: wings, levers, hoops, crows, chests and the counter. The dragon has a file to itself. */
export function CloudsPlay({ active, player, offset, controllers, camera, coins, onEarn, onHold, clicking }: CloudsPlayProps) {
  const gl = useThree(s => s.gl), [reset, setReset] = useState(false), [up, setUp] = useState(false)
  const made = useMemo(() => ({ still: fixtures(), chest: chestShapes(), hoops: hoopShape(), crow: crowShapes(), boards: boardSheet() }), [])
  const stuff = useMemo(() => new MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.02 }), []), rags = useMemo(() => new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: DoubleSide }), [])
  const birds = useMemo(() => [made.crow.body, made.crow.wing, made.crow.wing].map(shape => { const mesh = new InstancedMesh(shape, rags, 12); mesh.count = 0; mesh.frustumCulled = false; mesh.raycast = nothing; mesh.instanceMatrix.setUsage(DynamicDrawUsage); return mesh }), [made, rags])
  const lids = useRef<Array<Group | null>>([]), locks = useRef<Array<Mesh | null>>([]), streamer = useRef<Group>(null), tails = useRef<Array<Group | null>>([])
  const s = useRef({ had: [false, false, false], open: [0, 0, 0], stocked: 0, told: 0, thunder: 20 + Math.random() * 40, tick: 0, seen: [false, false], last: [new Vector3(), new Vector3()], going: [new Vector3(), new Vector3()], touching: [false, false], shut: [true, true], fell: 0, was: 0, caw: 0, down: 0 }), earn = useRef(onEarn); useEffect(() => { earn.current = onEarn })
  const v = useMemo(() => ({ eyes: new Vector3(), feet: new Vector3(), aim: new Vector3(), w: new Vector3(), u: new Vector3(), q: new Quaternion(), flap: new Quaternion(), e: new Euler(), m: new Matrix4(), m2: new Matrix4() }), [])

  useEffect(() => { loadSky(); course.reset(); cloudGoing.speed = 0; const off = mount(); return () => { off(); cloudGoing.floats = cloudGoing.thrown = cloudGoing.wants = cloudGoing.asked = false; cloudGoing.speed = 0; limbs.spread.k = 0; storm.riding = false; for (const f of flocks) { f.sleep(); f.open = false } // Nobody gets to keep them. They would only hang there.
    limbs.arms = limbs.arms.map((a, i) => a && a !== 'own' && a.kind === 'wing' ? i < 2 ? 'own' : null : a) as typeof limbs.arms; limbs.changed() } }, [])
  useEffect(() => () => { Object.values(made).forEach(m => 'dispose' in m ? m.dispose() : Object.values(m).forEach(g => g.dispose())); stuff.dispose(); rags.dispose(); birds.forEach(b => b.dispose()) }, [made, stuff, rags, birds])

  /** One of them, hit from here, by anything. Everybody else is told. */
  const hitCrow = useMemo(() => (flock: typeof flocks[number], i: number, hard: number, way: Vector3, tell = true) => {
    const c = flock.crows[i]; if (!c) return; const last = flock.hit(i, hard, way.clone().normalize()), dead = c.hits <= 0
    smoke(c.at, UP, { many: dead ? 7 : 3, size: 0.07, grows: 0.3, life: 0.9, colour: [0.11, 0.105, 0.095], alpha: 0.75, wide: 0.2 }); sparks(c.at, way.clone().normalize(), dead ? 12 : 5, 3); from(c.at, near => { playClangSound(near * 0.7); playCanvasSound(near); if (dead) playTinCawSound(near * 0.9) }, 40)
    if (tell) vrMultiplayer.play({ kind: 'sky', what: 'swat', chest: flock.id, which: i, hard, way: brief(way.clone().normalize()) })
    if (last) { flock.since = performance.now(); from(flock.spot, near => { playClangSound(near); playSnapSound(near) }, 60) }
  }, [])
  useEffect(() => {
    swat.at = (at, reach, hard, way) => { let any = false; for (const f of flocks) { const i = f.near(at, reach + 0.3); if (i >= 0) { any = true; hitCrow(f, i, hard, way) } } return any }
    swat.along = (at, aim, most, wide) => { let best: ReturnType<NonNullable<typeof swat.along>> = null, far = most; for (const f of flocks) { const i = f.ahead(at, aim, far, wide); if (i < 0) continue; const c = f.crows[i]; far = c.at.distanceTo(at); best = { at: c.at.clone(), hit: hard => hitCrow(f, i, hard, aim) } } return best }
    const hear = (_who: string, play: Play) => {
      if (play.kind !== 'sky') return
      if (play.what === 'crows') { const f = flockOf(play.chest), was = f.open; f.hear(play.crows); if (f.open && !was) f.since = performance.now() }
      else if (play.what === 'swat') hitCrow(flockOf(play.chest), play.which, play.hard, v.u.set(...play.way).clone(), false)
      else if (play.what === 'peck') pecked()
    }
    vrMultiplayer.onPlay.add(hear); return () => { swat.at = swat.along = null; vrMultiplayer.onPlay.delete(hear) }
  }, [hitCrow, v])
  /** It has got to somebody, and it was this player */
  const pecked = () => { playFleshHitSound(0.6); playTinCawSound(0.9); jolt(0.35); buzz('both', 0.8, 120); limbBlood.spray(v.w.copy(v.eyes).addScaledVector(UP, -0.35), v.u.set(0, 0.3, 0).addScaledVector(v.aim, 0.8), { count: 9, speed: 2 }); pushed.by.add(v.u.copy(v.aim).multiplyScalar(-2.6).setY(cloudGoing.speed ? -1.4 : 1.2)) }

  const loot = (c: ChestSpot, i: number) => {
    const x = s.current; if (x.had[i]) return; x.had[i] = true; x.open[i] = performance.now(); from(c, near => { playCreakSound(near); playKnockSound(near * 0.5) }, 40); buzz('both', 0.5, 120)
    beside(c, 0, 0.5, 0, v.w); smoke(v.w, UP, { many: 6, size: 0.1, grows: 0.35, life: 1.4, colour: [0.52, 0.48, 0.4], alpha: 0.35, wide: 0.3 })
    if (c.dna) { earn.current(c.dna, 'out of a chest', true); return }
    const kind = PRIZES[Math.floor(Math.random() * PRIZES.length)], me = vrMultiplayer.localId; put({ id: newId(me), kind, at: brief(beside(c, 0, 0.85, 0.1, v.w)), turn: briefTurn(v.q.setFromAxisAngle(UP, c.yaw + 1.4)), going: [Math.sin(c.yaw) * 1.3, 3.1, Math.cos(c.yaw) * 1.3], spin: [0.5, 1, 0.3], colour: SPOILS[kind].colour })
  }

  useFrame(({ camera: view, clock }, delta) => {
    const x = s.current, dt = Math.min(delta, 0.05), now = performance.now(), t = clock.elapsedTime, me = vrMultiplayer.localId, vr = gl.xr.isPresenting, thinks = vrMultiplayer.eldest('clouds') === me
    view.getWorldPosition(v.eyes); view.getWorldDirection(v.aim); v.feet.copy(player.current).add(offset.current)
    // ---- There is always another one on the rack, by the time anybody has turned round
    if (active && now > x.stocked) { x.stocked = now + 900; if (thinks) for (const side of [0, 1] as const) { pegAt(side, v.w); if ([...loose.things.values()].some(o => o.kind === 'wing' && !o.held && o.at.distanceTo(v.w) < 0.75)) continue
      const out = side ? 1 : -1; v.u.set(out * 0.2, 1, -0.06).applyAxisAngle(UP, RACK_AT.yaw).normalize(); v.q.setFromUnitVectors(new Vector3(0, 0, 1), v.u); v.flap.setFromAxisAngle(v.u, RACK_AT.yaw + (side ? Math.PI : 0)); v.q.premultiply(v.flap); put({ id: `${newId(me)}.${side ? 'r' : 'l'}`, kind: 'wing', at: brief(v.w.addScaledVector(v.u, 0.3)), turn: briefTurn(v.q), going: [0, 0, 0], spin: [0, 0, 0], colour: '#b3a588' }) } }

    // ---- Hands: what they slap, and what they hit
    for (const h of [0, 1] as const) {
      const at = limbs.hands[h]; if (x.seen[h]) x.going[h].lerp(v.w.copy(at).sub(x.last[h]).divideScalar(Math.max(delta, 1e-3)).clampLength(0, 30), 1 - Math.exp(-delta / 0.03)); x.last[h].copy(at); x.seen[h] = true
      const fast = x.going[h].length(); if (!vr || !active) continue
      const wall = cloudContact(at), into = !!wall; if (into && !x.touching[h] && x.going[h].dot(wall) < -0.55) { puff(at, wall, Math.min(1, fast / 5)); playPuffSound(Math.min(0.9, fast / 5)) } x.touching[h] = into
      if (fast > 1.9 && limbs.has(h)) for (const f of flocks) { const i = f.near(at, 0.6); if (i >= 0 && f.crows[i].mood !== 'off') { hitCrow(f, i, fast > 5 ? 2 : 1, x.going[h]); buzz(SIDES[h], 0.9, 110) } }
    }
    // Coming down in it
    const fell = player.current.y - x.was; x.was = player.current.y; if (fell < -0.02) x.fell = Math.max(x.fell, -fell / Math.max(dt, 1e-3)); else { if (x.fell > 2.4 && x.fell < 40 && !storm.riding && v.feet.y - cloudFloor(v.w.copy(v.feet).setY(v.feet.y + 0.1)) < 0.12) puff(v.feet, UP, Math.min(1.5, x.fell / 6)); x.fell = 0 }
    // Anybody going that fast does not need hands
    if (cloudGoing.speed > CROW.rams) for (const f of flocks) { const i = f.near(v.eyes, 1.7); if (i >= 0 && f.crows[i].mood !== 'off') { hitCrow(f, i, 2, v.aim); jolt(0.3); buzz('both', 1, 130) } }
    const gun = limbs.blasts.shift(); if (gun) { v.u.set(0, 0, -1).applyQuaternion(gun.turn); swat.along?.(gun.from, v.u, 24, 0.9)?.hit(2); pushed.by.addScaledVector(v.u, -2.2) }

    // ---- Crows
    const people: Company[] = []; for (const p of vrMultiplayer.players.values()) if (p.map === 'clouds' && !p.limbs?.out) people.push({ id: p.id, at: p.id === me ? v.eyes.clone() : new Vector3(...p.head.position) }); if (!people.some(p => p.id === me)) people.push({ id: me, at: v.eyes.clone() })
    let n = 0; for (const f of flocks) {
      f.step(dt, people, thinks, who => { if (who === me) pecked(); else vrMultiplayer.play({ kind: 'sky', what: 'peck' }, who) })
      if (f.open && now - f.since > AGAIN && f.spot.lock === 'birds') { f.open = false; f.sleep() }
      for (const c of f.crows) {
        if (n >= 12 || c.down > 5) continue; const beat = c.hits <= 0 ? 0.9 : c.mood === 'dive' ? 0.55 + Math.sin(t * 31 + c.seed) * 0.1 : Math.sin(t * (9 + c.seed * 0.3) + c.seed * 5) * 0.62 + 0.12, slow = Math.hypot(c.going.x, c.going.z), yaw = Math.atan2(-c.going.x, -c.going.z)
        v.q.setFromEuler(v.e.set(c.hits <= 0 ? c.down * 5 : MathUtils.clamp(Math.atan2(c.going.y, slow + 0.1), -1, 0.7), yaw, c.hits <= 0 ? c.down * 3.4 : Math.sin(t * 2 + c.seed) * 0.12, 'YXZ')); v.m.compose(c.at, v.q, ONE); birds[0].setMatrixAt(n, v.m)
        for (const side of [1, -1]) { v.flap.setFromAxisAngle(v.w.set(0, 0, 1), side > 0 ? beat : Math.PI - beat); v.m2.compose(v.w.set(side * 0.055, 0.045, -0.04), v.flap, ONE).premultiply(v.m); birds[side > 0 ? 1 : 2].setMatrixAt(n, v.m2) } n++
      }
      if (f.awake && now > x.caw && v.eyes.distanceTo(v.w.set(f.spot.x, f.spot.y, f.spot.z)) < 40) { x.caw = now + 900 + Math.random() * 2400; const c = f.crows[Math.floor(Math.random() * f.crows.length)]; if (c.hits > 0) from(c.at, near => playTinCawSound(near * 0.7), 40) }
    }
    for (const b of birds) { b.count = n; b.visible = n > 0; b.instanceMatrix.needsUpdate = true }
    if (thinks && now > x.told) { x.told = now + 200; if (vrMultiplayer.players.size > 1) for (const f of flocks) if (f.crows.length && (f.awake || now - f.since < 4000)) vrMultiplayer.play({ kind: 'sky', what: 'crows', chest: f.id as ChestSpot['id'], crows: f.told() }) }

    // ---- Hoops. The rags are on whichever is next, and there is less of them the less time there is.
    const did = course.step(dt, active ? v.eyes : v.w.set(0, -500, 0)), next = HOOPS[course.next]
    if (did) { const loud = did === 'late' ? 0.5 : 0.9; if (did === 'late') playFarThunderSound(0.2); else { playCanvasSound(loud); playClampSound(0.35); buzz('both', 0.5, 90) } if (did === 'won') { const f = flockOf('crown'); f.open = true; f.since = now; playClangSound(0.9); playSnapSound(0.8) } }
    if (course.next && now > x.tick) { x.tick = now + MathUtils.clamp(course.left * 26, 190, 900); playTickSound(0.45) }
    if (streamer.current) { const g = streamer.current; g.position.copy(next.at); g.rotation.y = Math.atan2(next.way.x, next.way.z); tails.current.forEach((tail, i) => { if (!tail) return; const a = (i - 2) * 0.62; tail.position.set(Math.sin(a) * next.r, Math.cos(a) * next.r, 0); tail.rotation.set(0.35 + Math.sin(t * 3.1 + i * 1.7) * 0.3, Math.sin(t * 2.3 + i) * 0.2, -a * 0.4 + Math.sin(t * 2.7 + i * 2.1) * 0.2); tail.scale.y = course.next ? 0.25 + course.left / 62 : 1 }) }

    // ---- Chests
    const free = !vr && active && !storm.offered, press = free && clicking(), asked = free && cloudGoing.asked; let wants = false; if (free) cloudGoing.asked = false
    CHESTS.forEach((c, i) => {
      const f = flockOf(c.id), lid = lids.current[i], lock = locks.current[i]; if (x.had[i] && now - x.open[i] > AGAIN) { x.had[i] = false; if (c.lock === 'hoops') f.open = false }
      if (lid) lid.rotation.x = MathUtils.damp(lid.rotation.x, x.had[i] && now - x.open[i] < AGAIN - 2000 ? -1.9 : f.open ? -0.07 : 0, 3.4, dt); if (lock) lock.visible = !f.open
      const far = Math.hypot(c.x - v.eyes.x, c.z - v.eyes.z); if (far > 4) return; beside(c, 0, 0.45, 0.3, v.w)
      const reached = vr ? controllers.findIndex(k => k.visible && ((k.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[1]?.value ?? 0) > 0.5 && k.getWorldPosition(v.u).distanceTo(v.w) < 0.42) >= 0 : !x.had[i] && free && v.eyes.distanceTo(v.w) < 3 && v.u.copy(v.w).sub(v.eyes).normalize().dot(v.aim) > 0.86
      if (!vr && reached) wants = true; if (!reached || x.had[i] || !vr && !asked) return; if (f.open) loot(c, i); else if (now > x.down) { x.down = now + 700; playClangSound(0.5); playGrabSound(true); buzz('both', 0.4, 60); if (lock) lock.rotation.z = 0.25 } })
    for (const lock of locks.current) if (lock) lock.rotation.z *= Math.exp(-7 * dt)
    cloudGoing.wants = !vr && active && (wants || storm.offered)
    // With nothing else in front of them, a click is a fist
    if (press && limbs.has(limbs.flat)) { const near = swat.along?.(v.eyes, v.aim, 3.4, 0.55); playSwipeSound(near ? 0.8 : 0.35); near?.hit(1) }

    // ---- It is always somewhere, and it is always a good way off
    if (active && !storm.on && (x.thunder -= dt) <= 0) { x.thunder = 38 + Math.random() * 90; skyLook.uFlash.value = Math.max(skyLook.uFlash.value, 0.1); const far = Math.random() * 6.28; setTimeout(() => from({ x: v.eyes.x + Math.sin(far) * 50, y: v.eyes.y - 10, z: v.eyes.z + Math.cos(far) * 50 }, () => playFarThunderSound(0.3 + Math.random() * 0.25)), 900 + Math.random() * 1600) }
  })
  const pull = (flip: (on: boolean) => void, then: () => void) => () => { flip(true); playClampSound(0.8); playCreakSound(0.5); then(); setTimeout(() => flip(false), 700) }
  return <group name="clouds-play">
    <mesh geometry={made.still} material={stuff} raycast={nothing} /><mesh geometry={made.hoops} material={stuff} raycast={nothing} />
    {BOARDS.map((b, i) => <Painted key={i} board={b} row={i} map={made.boards} />)}
    {birds.map(b => <primitive key={b.uuid} object={b} />)}
    {CHESTS.map((c, i) => <group key={c.id} position={[c.x, c.y, c.z]} rotation={[0, c.yaw, 0]}><mesh geometry={made.chest.body} material={stuff} raycast={nothing} /><group ref={node => { lids.current[i] = node }} position={[0, 0.455, -0.3]}><mesh geometry={made.chest.lid} material={stuff} raycast={nothing} /></group><mesh ref={node => { locks.current[i] = node }} geometry={made.chest.lock} material={stuff} raycast={nothing} /></group>)}
    <group ref={streamer}>{['#8d4a3b', '#a08a58', '#6f7a70', '#94604a', '#857c66'].map((colour, i) => <group key={colour} ref={node => { tails.current[i] = node }}><mesh position={[0, -0.42, 0]} raycast={nothing}><planeGeometry args={[0.13 + i % 2 * 0.05, 0.84, 1, 3]} /><meshStandardMaterial color={colour} roughness={1} side={DoubleSide} /></mesh></group>)}</group>
    <group position={[RESET_AT.x, RESET_AT.y + 0.8, RESET_AT.z]} rotation={[0, RESET_AT.yaw, 0]}><Lever springs on={reset} controllers={controllers} colour="#7d4636" onPull={pull(setReset, () => { smoke(v.eyes, UP, { many: 5, size: 0.1, colour: [0.6, 0.58, 0.52], alpha: 0.25, wide: 0.5 }); for (const o of [...loose.things.values()]) if (o.held?.who === vrMultiplayer.localId && o.kind === 'wing') loose.remove(o.id); tidyUp(true) })} /></group>
    <group position={[HATCH_AT.x, HATCH_AT.y + 0.86, HATCH_AT.z]} rotation={[0, HATCH_AT.yaw, 0]}><Lever springs on={up} controllers={controllers} colour="#5d6a58" onPull={pull(setUp, onHold)} /></group>
    <Counter value={coins} /><Suspense fallback={null}><StormDragon active={active} controllers={controllers} camera={camera} eyes={v.eyes} feet={v.feet} onEarn={onEarn} /></Suspense>
  </group>
}
/** What comes up off a cloud when it is hit: not much, and it does not stay */
function puff(at: Vector3, way: Vector3, hard: number) { const k = 1 - skyLook.uStorm.value * 0.6; smoke(at, way.clone().multiplyScalar(0.5 + hard * 0.7), { many: Math.round(3 + hard * 6), size: 0.05 + hard * 0.03, grows: 0.26, life: 0.9, colour: [0.5 * k, 0.45 * k, 0.37 * k], alpha: 0.22, wide: 0.12 + hard * 0.3 }) }

function Painted({ board: b, row, map }: { board: typeof BOARDS[number]; row: number; map: ReturnType<typeof boardSheet> }) {
  const shape = useMemo(() => { const g = new PlaneGeometry(b.wide, b.tall), uv = g.getAttribute('uv'), many = BOARDS.length; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / many); return g }, [b, row])
  useEffect(() => () => shape.dispose(), [shape])
  return <group position={b.at} rotation={[0, b.yaw, 0]}><mesh geometry={shape} rotation={[...b.turn]} raycast={nothing}><meshStandardMaterial map={map} transparent roughness={1} metalness={0} depthWrite={false} polygonOffset polygonOffsetFactor={-2} /></mesh></group>
}
/** Seven tin drums with figures on, and they have to go round to get anywhere. Behind them, a glass off the bridge of something, which knows before anybody else does. */
function Counter({ value }: { value: number }) {
  const face = useMemo(drumSheet, []), drum = useMemo(() => new CylinderGeometry(0.1, 0.1, 0.1, 20, 1, true).rotateZ(Math.PI / 2), []), stuff = useMemo(() => new MeshStandardMaterial({ map: face, roughness: 0.85, metalness: 0.05 }), [face]), drums = useRef<Array<Mesh | null>>([]), needle = useRef<Mesh>(null), x = useRef({ shown: value, tick: 0, turn: Array.from({ length: 7 }, () => 0) })
  useEffect(() => () => { face.dispose(); drum.dispose(); stuff.dispose() }, [face, drum, stuff])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05), c = x.current, off = value - c.shown; if (Math.abs(off) > 20000) c.shown = value; else if (Math.abs(off) > 0.01) { const step = Math.sign(off) * Math.min(Math.abs(off), Math.max(9, Math.abs(off) * 1.4) * dt); if (Math.floor(c.shown / 4) !== Math.floor((c.shown + step) / 4) && performance.now() > c.tick) { c.tick = performance.now() + 65; from(COUNTER_AT, near => playTickSound(near * 0.5), 14) } c.shown += step }
    const whole = Math.max(0, Math.round(c.shown)); drums.current.forEach((d, i) => { if (!d) return; const figure = Math.floor(whole / 10 ** (6 - i)) % 10, to = figure / 10 * Math.PI * 2, gap = Math.atan2(Math.sin(to - c.turn[i]), Math.cos(to - c.turn[i])); c.turn[i] += gap * (1 - Math.exp(-11 * dt)); d.rotation.x = c.turn[i] + TOP })
    if (needle.current) { const now = performance.now(), left = storm.on ? storm.left(now) / STORM.fight : 0, to = storm.on ? 1.15 + (1 - left) * 1 : MathUtils.mapLinear(Math.min(storm.next - now, STORM.latest), STORM.latest, 0, -2, 1.1); needle.current.rotation.z = MathUtils.damp(needle.current.rotation.z, -to + Math.sin(now * 0.004) * (storm.on ? 0.07 : 0.015), 2.4, dt) }
  })
  return <group position={[COUNTER_AT.x, COUNTER_AT.y, COUNTER_AT.z]} rotation={[0, COUNTER_AT.yaw, 0]}><group position={[0, 1.325, 0.03]} rotation={[0, 0, 0.02]}>{Array.from({ length: 7 }, (_, i) => <mesh key={i} ref={node => { drums.current[i] = node }} position={[(i - 3) * 0.108, 0, 0]} geometry={drum} material={stuff} raycast={nothing} />)}</group>
    <mesh ref={needle} position={[0.3, 1.68, 0.052]} raycast={nothing}><boxGeometry args={[0.012, 0.2, 0.004]} /><meshStandardMaterial color="#5f2c22" roughness={0.9} /></mesh></group>
}
/** How far round a drum has to be for nought to be at the front */
const TOP = Math.PI / 5
