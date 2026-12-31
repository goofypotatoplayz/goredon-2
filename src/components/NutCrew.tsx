import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { Group, Mesh } from 'three'
import { toast } from 'sonner'
import { useBelt } from '@/hooks/useBeltItems'
import { useFlashlight } from '@/hooks/useFlashlight'
import { smoke, sparks, specks } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { cargoRun } from '@/lib/cargoRun'
import { shutDoors } from '@/lib/galleySecurityOffice'
import { from, playClangSound, playDuctSound, playMechanicalScream, playMusicBoxSound, playNutStepSound, playShellBreakSound, playSwipeSound, playToyDrumSound } from '@/lib/gameSounds'
import { isGun } from '@/lib/guns'
import { buzz, handOf } from '@/lib/haptics'
import { loose } from '@/lib/loose'
import { knock } from '@/lib/looseWork'
import { bodyLook, eyesOf, limbs } from '@/lib/limbs'
import { dropSpoils, joints, robbed, tornOff } from '@/lib/limbWork'
import type { Pose } from '@/lib/cutLimb'
import { groundOf } from '@/lib/ground'
import { isNut, spanOf, type Victim } from '@/lib/whose'
import { LastWound, Stumps, usePulledArm } from './PulledArm'
import { vrMultiplayer } from '@/lib/multiplayer'
import { nightShift } from '@/lib/nightShift'
import { DUCT, isUpstairs, roomUp, UP } from '@/lib/nuthouse'
import { clearUp, NUT, NUT_FACTS, NutCrew as Crew, shootable, turnTo, type NutState, type Patron } from '@/lib/nutCrewAI'
import { NUTS, type NutKind } from '@/lib/nutNews'
import { nutBody } from '@/lib/nutShapes'
import type { Play } from '@/lib/playNews'
import { NutFigure, LIES, seen, standing, upClose } from './NutFigure'

const nothing = () => {}
type Frames = Array<{ arm: Group | null; elbow: Group | null }>
const BOTH = [0, 1] as const, KITCHEN = groundOf('cargo'), down = new Vector3(), behind = new Vector3(), over = new Vector3(), basis = new Matrix4()
/** Nobody comes back with one missing, but nobody grows one while they are lying on the floor either */
const lifeOf = (n: Pick<NutState, 'mode' | 'life'> | undefined) => n ? n.mode === 'dead' ? n.life - 1 : n.life : -1
/** One arm of one of them, as it is this frame: shoulder, elbow, palm, and which way that is facing */
function measured(kind: NutKind, i: number, { arm, elbow }: Frames[number], was: Pose) {
  if (!arm || !elbow) return false; elbow.updateWorldMatrix(true, false); const { joint } = nutBody(kind).arm[i]; was.size = 1
  was.at[0].setFromMatrixPosition(arm.matrixWorld); was.at[1].setFromMatrixPosition(elbow.matrixWorld); was.at[2].set(0, joint - spanOf({ of: 'staff', kind, limb: i }), 0).applyMatrix4(elbow.matrixWorld)
  // Fingers one way, the back of the hand another
  down.set(0, 1, 0).transformDirection(elbow.matrixWorld); behind.set(0, 0, -1).transformDirection(elbow.matrixWorld); was.turn[2].setFromRotationMatrix(basis.makeBasis(over.crossVectors(behind, down), behind, down)); return true
}
/** What a fist does to one, a fist with a mouse on the end of it, and a kilo of anything at a metre a second */
const PUNCH = { worth: 13, fast: 2.2, wait: 0.35, reach: 1.7 } as const, THROWN = { worth: 2.6, fast: 3 } as const
const WAYS: Record<NutKind, readonly string[]> = {
  peanut: ['says the customer is always lunch', 'only moved when you stopped looking', 'has added you to the mix', 'tips his hat. It has some of you on it'],
  wally: ['did say he was coming. That was the drumming', 'has marched straight through you', 'would like the left door shut next time. No he would not'],
  sammy: ['sends his compliments to the ingredients', 'came down with the ducts', 'has put you on the specials board'],
  pip: ['waited ever so nicely, and then he did not', 'is stronger than he looks, and he looks like a pistachio', 'only wanted to come in'],
}
const GONE: Record<NutKind, string> = { peanut: 'Shelled. The monocle is still rolling.', wally: 'Cracked. So was the drum.', sammy: 'Cashed in.', pip: 'He did not even get his shell open.' }

/**
 * Drawing the staff, hearing them, hurting them, and being got by them. Whoever is keeping the ship's monsters keeps these as well:
 * what they think is all in lib/nutCrewAI.ts.
 */
export function NutCrew({ active, controllers, firing, onKill }: { active: boolean; controllers: Group[]; firing: RefObject<boolean>; onKill: (reward: number, name: string) => void }) {
  const crew = useMemo(() => new Crew(), []), belt = useBelt(), torch = useFlashlight(), torchOn = useRef(torch.enabled), roots = useRef<Array<Group | null>>([]), spills = useRef<Array<Mesh | null>>([])
  const gaits = useMemo(() => NUTS.map(standing), []), shown = useRef<NutState[]>(crew.states.map(n => ({ ...n })))
  const v = useMemo(() => ({ eye: new Vector3(), look: new Vector3(), at: new Vector3(), way: new Vector3(), hands: [new Vector3(), new Vector3()], were: [new Vector3(), new Vector3()] }), [])
  const s = useRef({ keeping: false, shared: 0, stamp: '', flash: 0, told: 0, punched: 0, was: NUTS.map(() => ({ mode: 'idle', life: -1, kills: 0, x: 0, z: 0, step: 0, beat: 0 })), scare: null as { kind: NutKind; t: number; tore: boolean } | null, struck: new Map<string, number>(), heldFire: false, dark: -1 }), kill = useRef(onKill)
  useEffect(() => { kill.current = onKill; torchOn.current = torch.enabled })

  useEffect(() => {
    const apply = (who: string, play: Play) => { if (play.kind !== 'nut') return; if (play.what === 'press') crew.office.press(play.button); else if (play.what === 'hit') crew.hit(play.which, play.worth, who); else crew.flash(play.seconds) }
    const ask = (play: Play & { kind: 'nut' }) => { if (vrMultiplayer.monsterKeeper() === vrMultiplayer.localId) apply(vrMultiplayer.localId, play); else vrMultiplayer.play(play) }
    const hear = (who: string, play: Play) => { if (play.kind === 'nut' && vrMultiplayer.players.get(who)?.map === 'cargo' && !vrMultiplayer.blocked.has(who) && vrMultiplayer.monsterKeeper() === vrMultiplayer.localId) apply(who, play) }
    vrMultiplayer.onPlay.add(hear)
    nightShift.press = button => ask({ kind: 'nut', what: 'press', button }); nightShift.hit = (which, worth) => { if (worth > 0) ask({ kind: 'nut', what: 'hit', which, worth: Math.min(200, worth) }) }
    if (import.meta.env.DEV) (window as unknown as { __nuts?: unknown }).__nuts = { crew, nightShift, cargoRun, shown }
    return () => { vrMultiplayer.onPlay.delete(hear); nightShift.press = () => {}; nightShift.hit = () => {}; nightShift.nuts = []; NUTS.forEach(kind => { joints[kind] = undefined }); nightShift.upstairs = false; crew.office.restore(); nightShift.office = crew.office.state; vrMultiplayer.sharedNight = null; shutDoors({ doors: [false, false] }) }
  }, [crew])

  const frames = useMemo(() => NUTS.map((): Frames => []), []), staff = (kind: Victim) => shown.current.find(n => n.kind === kind), visible = (kind: Victim) => !!roots.current[NUTS.indexOf(kind as NutKind)]?.visible, pulled = usePulledArm(isNut)
  useFrame(({ camera, gl }, delta) => {
    const x = s.current, me = vrMultiplayer.localId, clock = Date.now(), dt = Math.min(delta, 0.05), secs = performance.now() / 1000
    eyesOf(camera, v.eye); camera.getWorldDirection(v.look)
    // ---- Decide, or follow whoever is deciding
    const keeping = vrMultiplayer.monsterKeeper(clock) === me
    if (keeping) {
      if (!x.keeping && vrMultiplayer.sharedNight) crew.adopt(vrMultiplayer.sharedNight.state)
      const people: Patron[] = []
      if (active) people.push({ id: me, x: v.eye.x, z: v.eye.z, y: v.eye.y - 0.85, ax: v.look.x, ay: v.look.y, az: v.look.z, down: cargoRun.dying })
      vrMultiplayer.players.forEach(p => { if (p.id === me || p.map !== 'cargo' || vrMultiplayer.blocked.has(p.id)) return; const [px, py, pz] = p.head.position, [a, b, c, d] = p.head.rotation; v.way.set(-2 * (a * c + d * b), -2 * (b * c - d * a), -(1 - 2 * (a * a + b * b))); people.push({ id: p.id, x: px, z: pz, y: py - 0.85, ax: v.way.x, ay: v.way.y, az: v.way.z, down: p.down }) })
      crew.step(dt, people); shown.current.forEach((n, i) => Object.assign(n, { target: undefined, by: undefined, pay: undefined }, crew.states[i])); nightShift.office = crew.office.state
      const { office } = crew, stamp = crew.states.map(n => `${n.mode}${n.life}${n.kills}`).join() + `${office.state.doors}${office.state.lights}${office.state.cam}${office.state.dark >= 0}${office.state.lure.left > 0}`
      if (vrMultiplayer.players.size > 1 && (stamp !== x.stamp || clock - x.shared > (people.some(p => isUpstairs(p.x, p.y, p.z)) ? 100 : 700))) { x.shared = clock; x.stamp = stamp; vrMultiplayer.shareNight(crew.told) }
    } else if (vrMultiplayer.sharedNight) {
      const { state, heard } = vrMultiplayer.sharedNight, follow = 1 - Math.exp(-13 * dt), late = Math.min(1.5, (clock - heard) / 1000)
      state.nuts.forEach((n, i) => { const o = shown.current[i], far = Math.hypot(n.x - o.x, n.z - o.z) > 2.5; Object.assign(o, { target: undefined, by: undefined, pay: undefined }, n, { time: n.time + late, x: far ? n.x : MathUtils.lerp(o.x, n.x, follow), z: far ? n.z : MathUtils.lerp(o.z, n.z, follow), y: MathUtils.lerp(o.y, n.y, far ? 1 : follow), yaw: far ? n.yaw : turnTo(o.yaw, n.yaw, dt * 9) }) })
      nightShift.office = { ...state.office, dark: state.office.dark < 0 ? -1 : state.office.dark + late }; shutDoors(state.office)
    }
    x.keeping = keeping; nightShift.nuts = shown.current
    const up = isUpstairs(v.eye.x, v.eye.y - 0.85, v.eye.z), { office } = nightShift, muffled = (a: { x: number; z: number }) => !clearUp(v.eye, a, 0.85, 1)

    // ---- One at a time: where it is, what it sounds like, and what has just happened to it
    shown.current.forEach((n, i) => {
      const o = x.was[i], facts = NUT_FACTS[n.kind], g = gaits[i], root = roots.current[i], away = Math.hypot(n.x - v.eye.x, n.z - v.eye.z), loud = up ? Math.max(0, 1 - away / 24) ** 1.4 : 0, here = { x: n.x, y: n.y + 1, z: n.z }
      const moved = Math.hypot(n.x - o.x, n.z - o.z); g.speed = MathUtils.damp(g.speed, moved > 1.5 ? 0 : moved / Math.max(delta, 1e-3), 12, dt); o.x = n.x; o.z = n.z
      if (moved < 1.5) { g.step += moved / (facts.tall * 0.27); const steps = Math.floor(g.step / Math.PI); if (steps !== o.step) { o.step = steps; if (loud > 0.02 && shootable(n)) { from({ ...here, y: n.y, muffled: muffled(n) }, () => playNutStepSound(loud * (n.mode === 'charge' ? 1 : n.kind === 'pip' ? 0.35 : 0.6))); if (n.mode === 'charge' && n.kind === 'wally') jolt(0.14 * Math.max(0, 1 - away / 9)) } } }
      g.glare = MathUtils.damp(g.glare, office.dark >= 0 && n.kind === 'peanut' && n.mode === 'gloat' ? 0.62 + 0.38 * Math.max(0, Math.sin(office.dark * 5.2)) : n.mode === 'attack' || n.mode === 'charge' ? 0.7 : 0, 9, dt)
      if (n.mode === 'drum') { const beat = Math.floor(n.time * 26 / Math.PI); if (beat !== o.beat) { o.beat = beat; const at = { ...here, muffled: muffled(n) }; if (up) from(at, () => playToyDrumSound(Math.max(0.3, loud) * Math.min(1, 0.45 + n.time * 0.2))) } }
      if (n.mode === 'duct' && up) { const beat = Math.floor(n.time / 1.15); if (beat !== o.beat) { o.beat = beat; const k = Math.min(1, n.time / NUT.duct); from({ x: MathUtils.lerp(DUCT.in.x, DUCT.out.x, k), y: UP + 2.9, z: MathUtils.lerp(DUCT.in.z, DUCT.out.z, k), muffled: true }, () => playDuctSound(0.35 + k * 0.65)) } }
      if (n.mode !== o.mode) {
        if (n.mode === 'bang' && up) { from({ ...here, muffled: muffled(n) }, () => { playClangSound(1); playMechanicalScream(0.3, 0.9) }); if (roomUp(v.eye.x, v.eye.z)?.id === 'office') jolt(0.5) }
        if (n.mode === 'gloat' && up) from({ ...here, y: UP + 1.4 }, () => playMusicBoxSound(1))
        if (n.mode === 'attack' && n.target !== me && loud > 0.02) from(here, () => playMechanicalScream(loud, 1.1))
        if (n.mode === 'charge' && n.kind !== 'peanut' && loud > 0.02) from({ ...here, muffled: muffled(n) }, () => playMechanicalScream(loud * 0.35, 0.7))
        o.mode = n.mode; o.beat = -1
      }
      if (o.life < 0) { o.life = n.life; o.kills = n.kills }
      // Taken apart, by somebody, and only the once
      if (n.life > o.life && n.mode === 'dead') {
        const at = v.at.set(n.x, n.y + facts.tall * 0.55, n.z)
        if (up) { sparks(at, v.way.set(0, 1, 0), 70, 5); smoke(at, v.way.set(0, 0.7, 0), { many: 16, size: 0.18, grows: 0.9, life: 2.6, colour: [0.09, 0.085, 0.08], alpha: 0.55, wide: 0.4 }); for (let k = 0; k < 60; k++) specks.add(at, v.way.set((Math.random() - 0.5) * 6, Math.random() * 4.4, (Math.random() - 0.5) * 6).clone(), { life: 0.9 + Math.random() * 0.7, size: 0.014 + Math.random() * 0.026, falls: 9.8, colour: [0.025, 0.018, 0.012], alpha: 0.95 }); from(here, () => playShellBreakSound(Math.max(0.3, loud))); jolt(0.6 * Math.max(0, 1 - away / 8)) }
        if (n.by === me && n.pay) { if (n.kind === 'peanut') dropSpoils('peanut', n.life, at.clone()); kill.current(n.pay, facts.name); toast(`${facts.name}: ${n.pay} DNA`, { description: `${GONE[n.kind]} Back in a minute.` }) }
      }
      o.life = n.life
      // Got
      if (n.mode === 'attack' && n.target === me && !x.scare && n.time < NUT.attack && n.kills === o.kills && active && up && !cargoRun.dying && !cargoRun.hold) { x.scare = { kind: n.kind, t: 0, tore: false }; playMechanicalScream(1.25, 1.5); jolt(1.1); buzz('both', 1, 600) }
      if (n.mode !== 'attack') o.kills = n.kills
      if (!root) return
      root.visible = up && seen(n.mode, n.time); root.position.set(n.x, n.y, n.z); root.rotation.set(0, n.yaw, 0)
      const spill = spills.current[i]; if (spill) { const on = n.mode === 'dead'; spill.visible = on && up; if (on) { if (!spill.userData.on) spill.position.set(n.x, n.y + 0.012 + i * 0.001, n.z); spill.scale.setScalar(Math.min(1, 0.15 + n.time * 0.5) * (n.time > 40 ? Math.max(0.001, 1 - (n.time - 40) / 18) : 1)) } spill.userData.on = on }
      if (n.mode === 'dead' && up && n.time < LIES && Math.random() < dt * 5) { v.at.set(n.x, n.y + 0.5, n.z); sparks(v.at, v.way.set(0, 1, 0), 3, 2) }
    })

    // ---- Their arms, for whoever is having one off them, and whoever has
    if (up) {
      const without = pulled.step(dt, (kind, limb, was) => { const n = staff(kind); return !!n && isNut(kind) && shootable(n) && visible(kind) && !robbed.has(kind, n.life, limb) && measured(kind, limb, frames[NUTS.indexOf(kind)][limb], was) })
      shown.current.forEach((n, i) => { const ends = joints[n.kind] ??= BOTH.map(() => ({ a: new Vector3(), b: new Vector3() })), life = lifeOf(n); for (const limb of BOTH) {
        const f = frames[i][limb], gone = robbed.has(n.kind, life, limb); if (!f?.arm || !f.elbow || !f.arm.parent) continue
        f.elbow.updateWorldMatrix(true, false); ends[limb].a.setFromMatrixPosition(f.arm.matrixWorld); if (gone) ends[limb].b.set(limb ? -0.2 : 0.2, -0.04, 0).transformDirection(f.arm.parent.matrixWorld).multiplyScalar(0.2).add(ends[limb].a); else f.elbow.localToWorld(ends[limb].b.set(0, nutBody(n.kind).arm[limb].joint - spanOf({ of: 'staff', kind: n.kind, limb }), 0))
        f.arm.visible = !gone && !(without?.kind === n.kind && without.limb === limb)
      } })
    }

    // ---- The last thing anybody sees: right there, wherever they turn
    upClose.value = x.scare ? 0.3 : 0
    if (x.scare) {
      const { kind } = x.scare, root = roots.current[NUTS.indexOf(kind)], { face } = nutBody(kind); x.scare.t += dt
      if (root) { const near = MathUtils.lerp(1.9, 1.12, Math.min(1, x.scare.t * 6)), flat = v.way.copy(v.look).setY(0).normalize(); root.visible = true; root.position.set(v.eye.x + flat.x * near, v.eye.y - face + 0.02 * Math.sin(secs * 61), v.eye.z + flat.z * near); root.rotation.set(0, Math.atan2(-flat.x, -flat.z), 0) }
      // The staff are not above it
      if (!x.scare.tore && x.scare.t > 0.32 && active) { x.scare.tore = true; if (tornOff(v.eye, bodyLook(camera, new Quaternion()), v.way.copy(v.look).setY(0).normalize()) !== null) { cargoRun.flash(); jolt(0.9) } }
      if (x.scare.t > NUT.attack || !active) { x.scare = null; if (active) cargoRun.slay(NUT_FACTS[kind].name, WAYS[kind]) }
    }
    if (!up || !active || cargoRun.dying) return

    // ---- A torch, in the face, through the window or not
    const pip = shown.current[NUTS.indexOf('pip')]
    if (torchOn.current && pip.mode === 'window') { v.at.set(pip.x, pip.y + 0.85, pip.z).sub(v.eye); const far = v.at.length(); if (far < 14 && v.at.dot(v.look) / far > 0.9 && clearUp(v.eye, pip, 0.85, 0.95)) x.flash += dt }
    if (x.flash > 0.1) { const play = { kind: 'nut', what: 'flash', seconds: Math.min(1, x.flash) } as const; x.flash = 0; if (keeping) crew.flash(play.seconds); else vrMultiplayer.play(play) }

    // ---- Fists
    const land = (n: NutState, at: Vector3, worth: number) => { nightShift.hit(n.kind, worth); sparks(at, v.way.copy(v.look).negate(), 12, 3); from(at, () => { playClangSound(0.5); playNutStepSound(1) }); x.punched = secs }
    if (gl.xr.isPresenting) controllers.forEach((c, i) => {
      if (!c.visible || i > 1) return
      c.getWorldPosition(v.hands[i]); const fast = v.hands[i].distanceTo(v.were[i]) / Math.max(delta, 1e-3); v.were[i].copy(v.hands[i]); if (fast < PUNCH.fast || fast > 25 || secs - x.punched < PUNCH.wait) return
      const n = shown.current.find(n => shootable(n) && Math.hypot(n.x - v.hands[i].x, n.z - v.hands[i].z) < NUT_FACTS[n.kind].wide + 0.12 && v.hands[i].y > n.y && v.hands[i].y < n.y + NUT_FACTS[n.kind].tall); if (n) { land(n, v.hands[i], PUNCH.worth); buzz(handOf(c), 0.9, 90) }
    })
    else {
      const swung = firing.current && !x.heldFire && !limbs.armed; x.heldFire = !!firing.current
      if (swung && !isGun(belt.heldItem) && !nightShift.aimed && secs - x.punched > PUNCH.wait) {
        x.punched = secs; playSwipeSound(0.6)
        const n = shown.current.find(n => { if (!shootable(n)) return false; const dx = n.x - v.eye.x, dz = n.z - v.eye.z, far = Math.hypot(dx, dz); return far < PUNCH.reach && (dx * v.look.x + dz * v.look.z) / (far || 1) > 0.6 && clearUp(v.eye, n, 0.85, 0.9) }); if (n) { land(n, v.at.copy(v.eye).addScaledVector(v.look, 0.8), PUNCH.worth); jolt(0.2) }
      }
    }
    // ---- And anything that will leave a hand
    for (const t of loose.things.values()) {
      if (t.held) continue
      const speed = t.tumble && !t.tumble.still ? t.tumble.speed.length() : 0
      if (speed > THROWN.fast && t.mine && secs - (x.struck.get(t.id) ?? -9) > 0.8) { const n = shown.current.find(n => shootable(n) && Math.hypot(n.x - t.at.x, n.z - t.at.z) < NUT_FACTS[n.kind].wide + 0.14 && t.at.y > n.y && t.at.y < n.y + NUT_FACTS[n.kind].tall); if (n) { x.struck.set(t.id, secs); land(n, t.at, speed * THROWN.worth * (0.35 + t.sort.heavy)); t.tumble!.speed.multiplyScalar(-0.3) } }
      // Cardboard goes over if anybody so much as leans on it
      if (t.kind === 'standee' && !t.moved) {
        const push = (at: { x: number; z: number }, wide: number) => { if (Math.hypot(at.x - t.at.x, at.z - t.at.z) > wide || t.moved) return; const way = v.way.set(t.at.x - at.x, 0, t.at.z - at.z).normalize().multiplyScalar(1.7).setY(0.4).clone(); knock(t, way, { spin: [way.z * 1.3, 0.4, -way.x * 1.3] }); from(t.at, () => playSwipeSound(0.9)) }
        push(v.eye, 0.42); if (gl.xr.isPresenting) v.hands.forEach(h => { if (h.y > UP && h.y < UP + 1.8) push(h, 0.3) }); if (keeping) shown.current.forEach(n => { if (shootable(n) && n.mode !== 'idle') push(n, 0.5) })
      }
    }
  })
  return <group name="nut-crew">
    {NUTS.map((kind, i) => <group key={kind} ref={n => { roots.current[i] = n }} visible={false}><NutFigure kind={kind} read={() => shown.current[i]} gait={gaits[i]} frames={frames[i]} /></group>)}
    {pulled.node}
    <LastWound ground={KITCHEN} ours={isNut} life={kind => lifeOf(staff(kind))} seen={visible} />
    {NUTS.map(kind => <Stumps key={kind} kind={kind} limbs={BOTH} life={() => lifeOf(staff(kind))} seen={() => visible(kind)} colour="#2c2f31" />)}
    {NUTS.map((kind, i) => <mesh key={kind} ref={n => { spills.current[i] = n }} visible={false} rotation={[-Math.PI / 2, 0, i * 1.3]} raycast={nothing} renderOrder={2}><circleGeometry args={[0.75, 22]} /><meshStandardMaterial color="#070504" roughness={0.12} metalness={0.3} transparent opacity={0.9} depthWrite={false} polygonOffset polygonOffsetFactor={-2} /></mesh>)}
  </group>
}
