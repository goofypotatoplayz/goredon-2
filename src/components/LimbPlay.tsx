import { Fragment, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { toast } from 'sonner'
import { Euler, MathUtils, Quaternion, Vector3, type Group, type Mesh, type PerspectiveCamera } from 'three'
import { sparks } from '@/lib/burstsOf'
import { blink, jolt } from '@/lib/cameraFeel'
import { cargoRun } from '@/lib/cargoRun'
import { carts } from '@/lib/carts'
import { colossal } from '@/lib/colossal'
import { climb as shaft } from '@/lib/curses'
import { table } from '@/lib/lastCallTable'
import { comfort } from '@/lib/comfort'
import { Crawler } from '@/lib/crawler'
import { from, playBuzzSound, playJetSound, playServoSound, playClampSound, playClangSound, playCreakSound, playFleshHitSound, playGrabSound, playRicochetSound, playStrainSound, playSwipeSound, playTalonSound, playWinchSound, playZapSound } from '@/lib/gameSounds'
import type { Ground } from '@/lib/ground'
import { buzz } from '@/lib/haptics'
import { Gait } from '@/lib/limbGait'
import { extraHand, GRAFTS, isGraft, isLimb, lengthOf, limbs, Pull, seatOf, sideOf, SOCKETS, SPOILS, tipOf, wrongWay, yawIn, type Socket } from '@/lib/limbs'
import { gone, headOff, headOn, kindOn, limbHeard, mineNow, plugIn, say, seized, shoulderOf, slotCodes, socketNear, takeOff, tidyUp } from '@/lib/limbWork'
import { hollow, loose } from '@/lib/loose'
import { holding, hurtDummy, knock, letGo, pickUp } from '@/lib/looseWork'
import { mallRun } from '@/lib/mallRun'
import { MONSTERS } from '@/lib/monster'
import { pushed } from '@/lib/moved'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { nightShift } from '@/lib/nightShift'
import { NUT_FACTS, shootable } from '@/lib/nutCrewAI'
import { brief, briefTurn, type Play } from '@/lib/playNews'
import { swat } from '@/lib/skyGuards'
import { shrink } from '@/lib/shrinkWatch'
import { FEEL } from '@/lib/tuning'
import { canHang, trophies } from '@/lib/trophies'
import { limbBlood } from '@/lib/limbBlood'
import { blood } from '@/lib/blood'
import { ripsMore, strainGore } from '@/lib/playerGore'
import { along, COOKS, fights, land, REACHES, touched, wallAt } from '@/lib/limbFight'
import { LimbBlood } from './LimbBlood'
import { FittedArm, OpenSocket } from './LimbModels'
import { Strands } from './LimbStretch'
import { OpenWound } from './OpenWound'
import type { PracticeRobotHandle } from './PracticeRobot'
import { OwnBody } from './RemoteVRPlayers'
import { trail } from './Streaks'
import { hangUp, sendTrophies } from './TrophyWall'

const SIDES = ['left', 'right'] as const, UP = new Vector3(0, 1, 0), HALF = new Quaternion().setFromAxisAngle(UP, Math.PI), LEVEL = new Quaternion()
/** Metres off that an arm is as good as gone, in the places where there is no walking over to get it, or a good chance of there being lava in the way */
const beyond = (map: NetworkPlayer['map']) => map === 'lastcall' ? 1.4 : map === 'colossal' ? 14 : map.startsWith('challenge-') ? 9 : Infinity
/** Where five of Gunner's pellets go. The other four are for show. */
const SPREAD = [[0, 0], [0.06, 0.02], [-0.05, 0.05], [0.02, -0.06], [-0.07, -0.03]] as const
/** Keys that only do anything here, by where they are on the keyboard */
const KEYS = { left: ',', right: '.', head: '/', fit: ';', crawl: "'", spare: ']', legs: '\\' } as const
/** How hard one of their own hands is shut, for the one on the end of whatever they have got on */
const squeeze = (controllers: Group[], side: number) => (controllers.find(c => c.visible && (c.userData.inputSource as XRInputSource | undefined)?.handedness === SIDES[side])?.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[1]?.value ?? 0

/**
 * Pulling your own arms and head off, putting them back, and what happens in between, on every map there is. Nobody else can do it for
 * you, unless they are a monster. Grips and a good pull do it in a headset.
 * On a keyboard they are held down for as long as the pull would have taken. ./LooseThings does the carrying about.
 */
export function LimbPlay({ active, map, ground, controllers, keys, rig, screen, neck, looks, uppers, forearms, elbows, hands, robot, firing, color, blocked, grabbing }: {
  active: boolean; map: NetworkPlayer['map']; ground: Ground; controllers: Group[]; keys: RefObject<Set<string>>; rig: RefObject<Group | null>; screen: RefObject<PerspectiveCamera | null>; /** Between the rig and the camera, and nothing else goes through it */ neck: RefObject<Group | null>
  /** The mouse turns the view here */ looks: boolean; uppers: RefObject<Array<Mesh | null>>; forearms: RefObject<Array<Mesh | null>>; elbows: RefObject<Array<Mesh | null>>; hands: RefObject<Array<Group | null>>
  robot: RefObject<PracticeRobotHandle | null>; firing: RefObject<boolean>; color: string; /** A hand with something else in it already */ blocked: (index: number) => boolean; /** F, once */ grabbing: () => boolean
}) {
  useSyncExternalStore(limbs.subscribe, () => limbs.revision, () => 0)
  const [vr, setVr] = useState(false), pressed = useRef(new Set<string>()), state = useRef({ active }); useEffect(() => { state.current.active = active })
  const x = useRef({ /** Which of those were down last time, and when the jets were last heard */ wings: { triggers: false, back: false, roar: 0, told: false }, pull: null as Pull | null, creak: 0, shut: [false, false], stick: [false, false], /** Whether each of the buttons that turn something on and off was down last time */ press: [false, false], held: 0, /** Which one that is, on a keyboard */ taking: null as Socket | 'head' | null, gait: new Gait(), floor: 0, twist: null as number | null, turned: 0, crawler: null as Crawler | null, crawlShut: false, slapAt: 0, was: 0, /** Whoever each claw has its wires on, and since when */ wired: SOCKETS.map(() => null as { id: string; since: number; said: number } | null), next: [0, 0, 0, 0], until: [0, 0, 0, 0], bite: 0, patter: 0, dead: false, last: [] as string[], lean: new Vector3(), leanFrom: null as Vector3 | null, tumble: null as unknown, level: new Quaternion(), roll: new Quaternion(), told: new Set<string>(), view: new Vector3() })
  const v = useMemo(() => ({ eyes: new Vector3(), local: new Vector3(), turn: new Quaternion(), look: new Quaternion(), aim: new Vector3(), ahead: new Vector3(), root: new Vector3(), at: [new Vector3(), new Vector3()], turns: [new Quaternion(), new Quaternion()], seat: new Vector3(), elbow: new Vector3(), w: new Vector3(), u: new Vector3(), to: new Vector3(), q: new Quaternion(), e: new Euler() }), [])

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))) return
      if (!(Object.values(KEYS) as string[]).includes(event.key)) return
      event.preventDefault(); if (!event.repeat) pressed.current.add(event.key) // Some browsers think two of these are for searching the page
    }
    window.addEventListener('keydown', down); return () => window.removeEventListener('keydown', down)
  }, [])
  useEffect(() => {
    const at = new Vector3(), aim = new Vector3(), met = new Set<string>(), soon = new Set<ReturnType<typeof setTimeout>>()
    const tell = (who: string) => { const things = mineNow(); if (things.length) vrMultiplayer.play({ kind: 'add', things }, who); if (map === 'cargo' && vrMultiplayer.eldest(map, who) === vrMultiplayer.localId) sendTrophies(who) }
    // Somebody who came straight here said hello before there was a line to say it down
    const look = () => { const there = [...vrMultiplayer.players.values()].filter(p => p.map === map && p.id !== vrMultiplayer.localId).map(p => p.id); for (const id of met) if (!there.includes(id)) met.delete(id); for (const id of there) if (!met.has(id)) { met.add(id); const t = setTimeout(() => { soon.delete(t); tell(id) }, 1500); soon.add(t) } }
    const hear = (who: string, play: Play) => {
      if (play.kind === 'limb') limbHeard(play.what, at.set(...play.at), aim.set(...play.aim), map === 'colossal' ? colossal.K * (vrMultiplayer.players.get(who)?.tiny ? 0.1 : 1) : 1)
      else if (play.kind === 'hello') tell(who)
      else if (play.kind === 'slap') {
        const them = vrMultiplayer.players.get(who), self = vrMultiplayer.players.get(vrMultiplayer.localId); if (!them || !self || !state.current.active || carts.mine) return
        // From somebody who is there to do it, or has a hand that is
        const near = (p: readonly number[]) => Math.hypot(p[0] - self.head.position[0], p[1] - self.head.position[1], p[2] - self.head.position[2]) < 3.4
        if (!near(them.head.position) && !near(them.leftHand.position) && !near(them.rightHand.position) && !(them.limbs?.crawl && near(them.limbs.crawl.at))) return
        pushed.by.add(aim.set(...play.going).clampLength(0, 9)); playFleshHitSound(0.9); playSwipeSound(0.6); buzz('both', 0.9, 160); jolt(0.5)
      }
    }
    vrMultiplayer.onPlay.add(hear); look(); const unsubscribe = vrMultiplayer.subscribe(look); return () => { vrMultiplayer.onPlay.delete(hear); unsubscribe(); soon.forEach(clearTimeout) }
  }, [map])
  // Whatever was lying about in the last place has stayed there
  useEffect(() => { const s = x.current; return () => { tidyUp(); s.crawler = null; s.pull = null; s.last.length = 0; s.view.set(0, 0, 0) } }, [map])

  // Ten times the size, or a tenth of it. Whatever of theirs was lying about is still the size it was, so they get it back.
  useEffect(() => { if (map !== 'colossal') return; const s = x.current; colossal.grew = by => { s.pull = null; tidyUp(); loose.grow(by); limbBlood.clear(); blood.clear() }; return () => { colossal.grew = () => {}; colossal.off = 0 } }, [map])

  /** Everything within reach of something with an edge on it, or a hand. Says whether there was anything. */
  const strike = (at: Vector3, reach: number, how: 'saw' | 'slap', aim: Vector3, /** Bullets, to something out of the cargo hold */ worth = 2): boolean => {
    let hit = false; const going = v.to.copy(aim).multiplyScalar(6.5).setY(2.6)
    for (const t of [...loose.things.values()]) {
      if (t.held || t.kind === 'noggin' && t.who === vrMultiplayer.localId && limbs.head || t.at.distanceTo(at) > reach + (t.kind === 'gordon' ? 0.4 : t.sort.rest)) continue
      hit = true; if (t.kind === 'gordon' && how === 'saw') hurtDummy(t.id, 'saw', v.eyes); else if (performance.now() - t.downAt > 300) { t.downAt = performance.now(); knock(t, going.clone().divideScalar(how === 'saw' ? 2.4 : Math.sqrt(t.sort.heavy))) }
    }
    if (map === 'clouds' && swat.at?.(at, reach, how === 'saw' ? 2 : 1, aim)) hit = true
    if (map === 'ship' && robot.current && [0, reach * 0.6].some(far => robot.current!.touching(v.w.copy(at).addScaledVector(aim, far)))) { hit = true; robot.current.hit(v.w.clone()) }
    if (map === 'cargo') {
      const inside = (m: { x: number; y?: number; z: number }, wide: number, tall: number) => Math.hypot(m.x - at.x, m.z - at.z) < wide + reach && at.y > (m.y ?? 0) - 0.2 && at.y < (m.y ?? 0) + tall + reach
      for (const m of cargoRun.monsters) if (m.mode !== 'dead' && inside(m, 0.45, 2.2)) { hit = true; cargoRun.hitMonster(m.kind, how === 'saw' ? MONSTERS[m.kind].counted ? 1 : 2.4 : MONSTERS[m.kind].counted ? 2 : worth, v.eyes.x, v.eyes.z, how === 'slap' ? { shove: 1.5 } : undefined) }
      for (const n of nightShift.nuts) if (shootable(n) && inside(n, NUT_FACTS[n.kind].wide, NUT_FACTS[n.kind].tall)) { hit = true; nightShift.hit(n.kind, how === 'saw' ? 18 : 14) }
    }
    if (how === 'slap' && fights(map)) for (const p of vrMultiplayer.players.values()) {
      if (p.id === vrMultiplayer.localId || p.map !== map || vrMultiplayer.blocked.has(p.id)) continue
      const [px, py, pz] = p.head.position; if (Math.hypot(px - at.x, pz - at.z) > reach + 0.3 || at.y > py + 0.6 || at.y < py - 1.6) continue
      hit = true; vrMultiplayer.play({ kind: 'slap', going: brief(v.u.copy(going).multiplyScalar(0.45)) }, p.id)
    }
    return hit
  }
  /** The first thing out of the cargo hold along a line, if there is no wall in the way */
  const quarry = (at: Vector3, aim: Vector3, most: number): { at: Vector3; far: number; hit: (hard: number, towards?: boolean) => void } | null => {
    if (map === 'clouds') { const crow = swat.along?.(at, aim, most, 0.7); return crow ? { at: crow.at, far: crow.at.distanceTo(at), hit: () => crow.hit(2) } : null }
    if (map !== 'cargo') return null; const wall = wallAt(ground, at, aim, most); let best: ReturnType<typeof quarry> = null
    const look = (m: { x: number; y?: number; z: number }, wide: number, tall: number, hit: (hard: number, towards?: boolean) => void) => { const k = MathUtils.clamp((m.x - at.x) * aim.x + (m.z - at.z) * aim.z, 0, wall) / Math.max(0.2, aim.x * aim.x + aim.z * aim.z), far = Math.min(wall, k), p = at.clone().addScaledVector(aim, far), y = m.y ?? 0; if (Math.hypot(p.x - m.x, p.z - m.z) < wide && p.y > y - 0.2 && p.y < y + tall && far < (best?.far ?? most)) best = { at: p, far, hit } }
    for (const m of cargoRun.monsters) if (m.mode !== 'dead') look(m, 0.6, 2.3, (hard, towards) => { const flip = towards ? 2 : 0; cargoRun.hitMonster(m.kind, MONSTERS[m.kind].counted ? 1 : hard, v.eyes.x + (m.x - v.eyes.x) * flip, v.eyes.z + (m.z - v.eyes.z) * flip, towards ? { shove: 2.6 } : undefined) })
    for (const n of nightShift.nuts) if (shootable(n)) look(n, NUT_FACTS[n.kind].wide + 0.15, NUT_FACTS[n.kind].tall, hard => nightShift.hit(n.kind, hard))
    return best
  }
  /** What comes out of a player at the end of one of these, on this screen. Theirs has its own idea. */
  const bleeds = (at: Vector3, aim: Vector3, many = 14) => { limbBlood.spray(at, v.u.copy(aim).negate().setY(0.35), { count: many, speed: 3.2, wide: 0.6 }); from(at, near => playFleshHitSound(near * 0.8), 26) }
  const cable = (a: Vector3, b: Vector3) => { trail(a.clone(), b.clone(), 'gun-scatter'); from(a, near => { playWinchSound(near); playClangSound(near * 0.6) }, 24) }
  /** What each of them does with its trigger down */
  const work = (i: Socket, down: boolean, now: number, dt: number) => {
    const s = x.current, kind = kindOn(i), at = limbs.hands[i], aim = v.aim.set(0, 0, -1).applyQuaternion(limbs.turns[i]).clone(), bit = 1 << i, fresh = down && !(s.was & bit); s.was = down ? s.was | bit : s.was & ~bit
    if (kind === 'wing') return // See below: it takes both hands
    if (!kind || kind === 'arm' || !fights(map)) { s.wired[i] = null; limbs.on &= ~bit; return }
    if (kind === 'saw') {
      if (down && fresh) buzz(SIDES[i % 2], 0.6, 90)
      if (down && (s.bite -= dt) <= 0) {
        s.bite = 0.14; let hit = false; for (const far of [0.02, 0.24]) { if (!hit) hit = strike(v.u.copy(at).addScaledVector(aim, far), 0.16, 'saw', aim) }
        const near = at.clone().addScaledVector(aim, 0.2), far = at.clone().addScaledVector(aim, 0.46), ends = touched(map, near, 0.2), tip = ends.length ? near : far; for (const them of ends.length ? ends : touched(map, far, 0.16)) { hit = true; land(them, 'saw', tip, aim); bleeds(tip, aim, 9) }
        if (hit) { from(at, near => playFleshHitSound(near * 0.6), 20); buzz(SIDES[i % 2], 0.9, 110) } else { buzz(SIDES[i % 2], 0.28, 110); const wall = ground.contact(v.u); if (wall) { sparks(v.u, wall, 9, 3); from(v.u, near => playRicochetSound(near * 0.3), 18) } }
      }
    } else if (fresh && now > s.next[i]) {
      s.until[i] = now + 180
      if (kind === 'shotgun') { s.next[i] = now + 1100; limbs.blasts.push({ from: at.clone().addScaledVector(aim, 0.26), turn: limbs.turns[i].clone() })
        const shot = new Map<string, NonNullable<ReturnType<typeof along>>>(); for (const [a, b] of SPREAD) { const hit = along(map, ground, at, v.w.set(a, b, -1).applyQuaternion(limbs.turns[i]).normalize().clone(), REACHES.shotgun, 0.05); if (hit && !shot.has(hit.them.id)) shot.set(hit.them.id, hit) }
        for (const { them, at: there } of shot.values()) { land(them, 'shotgun', there, aim); bleeds(there, aim, 30) }
      }
      else if (kind === 'glove') { s.next[i] = now + 520; from(at, near => playSwipeSound(near), 20); if (strike(v.u.copy(at).addScaledVector(aim, 0.35), 0.5, 'slap', aim, 7)) { from(at, near => playFleshHitSound(near), 24); buzz(SIDES[i % 2], 1, 140) } const palm = at.clone().addScaledVector(aim, 0.35); for (const them of touched(map, palm, 0.4)) land(them, 'glove', palm, aim) }
      else if (kind === 'hook') {
        s.next[i] = now + 800; const caught = along(map, ground, at, aim, REACHES.hook, 0.16), prey = caught ? null : quarry(at, aim, REACHES.hook), t = caught || prey ? null : loose.ahead(at, aim, 11)
        if (prey) { cable(at, prey.at); prey.hit(16, true); bleeds(prey.at, aim, 24); buzz(SIDES[i % 2], 1, 200) } else if (caught) { cable(at, caught.at); land(caught.them, 'hook', caught.at, aim); bleeds(caught.at, aim, 24); buzz(SIDES[i % 2], 1, 200) } else if (t) { cable(at, t.at); knock(t, v.to.copy(at).sub(t.at).multiplyScalar(1.7 / Math.sqrt(t.sort.heavy)).clampLength(0, 13).setY(2.6 + Math.max(0, at.y - t.at.y)).clone()); buzz(SIDES[i % 2], 0.8, 120) } else { cable(at, v.u.copy(at).addScaledVector(aim, 5)); buzz(SIDES[i % 2], 0.3, 60) }
      } else {
        s.next[i] = now + 900; if (along(map, ground, at, aim, REACHES.claw, 0.3) || quarry(at, aim, REACHES.claw)) return; let far = 0.3; while (far < 13 && !ground.contact(v.u.copy(at).addScaledVector(aim, far))) far += 0.15
        if (far < 13) { cable(at, v.u); pushed.launch = { at: null, going: v.to.copy(aim).multiplyScalar(MathUtils.clamp(far * 1.9, 4, 12)).add(v.w.set(0, 2.4, 0)).clone() }; buzz(SIDES[i % 2], 0.9, 160) } else { cable(at, v.u); buzz(SIDES[i % 2], 0.3, 60) }
      }
    }
    // The Gantry's own trick: everything it has, into whoever is on the end of it, for as long as it takes
    if (kind === 'claw') {
      const on = down ? along(map, ground, at, aim, REACHES.claw, 0.3) : null, was = s.wired[i]
      const prey = down && !on ? quarry(at, aim, REACHES.claw) : null
      if (prey) { const was = s.wired[i]; if (was?.id !== 'npc') { s.wired[i] = { id: 'npc', since: now, said: 0 }; playZapSound(0.6) } else if (now - was.said > 130) { was.said = now; prey.hit(2.6); trail(at.clone(), prey.at.clone(), 'gun-frost'); sparks(prey.at, v.u.copy(aim).negate(), 6, 2.6); from(prey.at, near => playBuzzSound(near * 0.7), 20); buzz(SIDES[i % 2], 0.6, 90) } }
      else if (!on) s.wired[i] = null
      else if (was?.id !== on.them.id) { s.wired[i] = { id: on.them.id, since: now, said: 0 }; playZapSound(0.6) }
      else {
        if (now - was.said > 130) { was.said = now; trail(at.clone(), on.at.clone(), 'gun-frost'); sparks(on.at, v.u.copy(aim).negate(), 6, 2.6); from(on.at, near => playBuzzSound(near * 0.7), 20); buzz(SIDES[i % 2], 0.4 + Math.min(0.6, (now - was.since) / 2500), 90) }
        if (now - was.since > COOKS * 1000) { s.wired[i] = { ...was, since: now + 1200 }; land(on.them, 'claw', on.at, aim); bleeds(on.at, aim, 20) }
      }
    }
    if (down && kind === 'saw' || s.wired[i] || now < s.until[i]) limbs.on |= bit; else limbs.on &= ~bit
  }
  /** Whatever that hand has in it, on to the wall or on to them */
  const fit = (hand: 0 | 1) => {
    const t = holding(hand)
    if (!t || !isLimb(t.kind)) { const spare = ([3, 2] as const).find(i => limbs.arms[i]); if (!t && spare !== undefined) takeOff(spare, seatOf(spare, v.eyes, v.turn, yawIn(v.turn), v.seat).clone(), v.turn, v.w.set(sideOf(spare), 0.2, 0).applyAxisAngle(UP, yawIn(v.turn)).clone(), hand); return }
    if (map === 'cargo' && canHang(t.kind)) { const hook = trophies.nearest(v.eyes, 2.3); if (hook >= 0) { hangUp(t, hook); return } }
    const socket = limbs.open(t.kind); if (socket === null) { if (t.kind === 'wing') playClampSound(0.5); else toast('There is nowhere left to put it.', { description: 'Four is the most anybody has managed.' }); return }
    plugIn(t, socket, seatOf(socket, v.eyes, v.turn, yawIn(v.turn), v.seat).clone(), new Vector3(sideOf(socket), 0, 0).applyQuaternion(v.turn))
  }
  /** Puts what is in the other hand, or on the floor, into one of the spare ones, or lets go of it again */
  const spareHand = (i: 2 | 3, main: 0 | 1) => {
    if (!limbs.arms[i]) return false
    if (holding(i)) { letGo(i); buzz(SIDES[main], 0.3, 50); return true }
    const t = holding(main) ?? loose.nearest(limbs.hands[i], 0.12); if (!t || hollow(t.kind)) return false
    pickUp(t, i); playGrabSound(false); buzz(SIDES[main], 0.5, 70); return true
  }

  useFrame(({ gl, camera }, delta, frame) => {
    const s = x.current, now = performance.now(), dt = Math.min(delta, 0.05), inside = gl.xr.isPresenting, me = vrMultiplayer.localId, { snap, clear } = FEEL.limbs, taps = pressed.current; if (inside !== vr) setVr(inside)
    // Whatever they are dressed as, they are not dressed as it in either of these two
    const plain = map === 'colossal' || map === 'lastcall', here = (!shrink.small || !!limbs.head) && (plain || !mallRun.shape && !mallRun.isMonster) && !mallRun.burstUntil && !(map === 'lastcall' && (table.dead || table.haunting))
    limbs.bare = map === 'colossal' ? colossal.torn : map.startsWith('challenge-') && shaft.has('arm') ? 1 : 0; colossal.off = limbs.hidden
    if (here !== limbs.here) { if (!here) tidyUp(!!mallRun.burstUntil || mallRun.isMonster); limbs.here = here; limbs.changed() }
    // Dead, and back from it. Either way they are all there.
    if (cargoRun.dying !== s.dead) tidyUp(true); s.dead = cargoRun.dying
    const free = here && active && !limbs.outUntil && !seized() && !carts.mine && !(map === 'colossal' && colossal.limp)
    // Opening the menu does not put anybody's head back on
    if (!free && limbs.out && (limbs.crawl || seized() || carts.mine || !here)) { blink(); tidyUp() } if (!free) { s.pull = null; s.taking = null; s.held = 0; s.crawler = null; s.wired.fill(null) }
    const node = rig.current, stem = neck.current, flatCamera = screen.current; if (!node || !stem || !flatCamera) return
    if (!here) { limbs.level(); stem.position.set(0, 0, 0); stem.quaternion.identity(); taps.clear(); return }

    // ---- Where their neck is, and which way the rest of them is facing. None of it depends on where the view has got to.
    const space = inside ? gl.xr.getReferenceSpace() : null, pose = space && frame ? (frame as XRFrame).getViewerPose(space)?.transform : null
    if (pose) { v.local.set(pose.position.x, pose.position.y, pose.position.z); v.look.set(pose.orientation.x, pose.orientation.y, pose.orientation.z, pose.orientation.w) } else { v.local.copy(inside ? camera.position : flatCamera.position); v.look.copy(inside ? camera.quaternion : flatCamera.quaternion) }
    node.updateWorldMatrix(true, false); node.localToWorld(v.eyes.copy(v.local)); const look = yawIn(v.look)
    if (!inside && limbs.out) { const walking = !limbs.crawl && ['w', 'a', 's', 'd', 'arrowup'].some(k => keys.current.has(k)); limbs.yaw = limbs.yaw === null ? look : walking ? limbs.yaw + Math.atan2(Math.sin(look - limbs.yaw), Math.cos(look - limbs.yaw)) * (1 - Math.exp(-9 * dt)) : limbs.yaw } else limbs.yaw = null
    if (limbs.yaw === null) v.turn.copy(v.look); else v.turn.setFromAxisAngle(UP, limbs.yaw)
    const yaw = yawIn(v.turn), pads = SIDES.map(side => controllers.find(c => c.visible && (c.userData.inputSource as XRInputSource | undefined)?.handedness === side)), pad = (h: number) => (pads[h]?.userData.inputSource as XRInputSource | undefined)?.gamepad
    for (const h of [0, 1] as const) {
      if (inside && pads[h]) { pads[h]!.getWorldPosition(v.at[h]); pads[h]!.getWorldQuaternion(v.turns[h]) }
      else {
        v.at[h].set(sideOf(h) * 0.27, -0.29, -0.6)
        // Nobody flies with their hands in front of them
        if (limbs.sails(h)) { const { k, pitch, bank } = limbs.spread; v.at[h].lerp(v.u.set(sideOf(h) * 0.7, -0.19 + pitch * 0.1 + bank * sideOf(h) * -0.2, -0.62), 0.35 + k * 0.65) }
        v.at[h].applyQuaternion(v.turn).add(v.eyes); v.turns[h].copy(v.turn)
      }
      limbs.longer(h, v.at[h], v.eyes, yaw)
      limbs.hands[h].copy(v.at[h]); limbs.turns[h].copy(v.turns[h])
    }
    for (const i of [2, 3] as const) { extraHand(i, limbs.arms[i - 2] && (!inside || pads[i - 2]) ? v.at[i - 2] : null, v.eyes, yaw, limbs.hands[i]); limbs.turns[i].copy(v.turns[i - 2]) }
    // With a mouse there is only the one place anybody can be pointing, and it is in the middle of the screen
    if (!inside) for (const i of SOCKETS) { const kind = kindOn(i); if (!kind || kind === 'arm' || kind === 'wing' || isGraft(kind)) continue; v.w.set(0, 0, -4.5).applyQuaternion(v.turn).add(v.eyes).sub(limbs.hands[i]).normalize(); limbs.turns[i].premultiply(v.q.setFromUnitVectors(v.u.set(0, 0, -1).applyQuaternion(limbs.turns[i]), v.w)) }

    // ---- Up on the bottom two, or not. One press is up, and another is down again.
    const foot = !!pad(1)?.buttons[5]?.pressed, tapped = inside ? foot && !s.press[1] : taps.has(KEYS.legs); s.press[1] = foot
    if (tapped && free && !limbs.crawl) { if (limbs.up) limbs.up = false; else if (limbs.canStand) { limbs.up = true; limbs.runner.reset(); for (const i of [2, 3] as const) letGo(i) } else if (!inside) toast('Nothing to stand on.', { description: 'Plug an arm in on both sides, lower down. Shoulders fill up first.' })
      if (limbs.canStand) { from(v.eyes, near => { playClampSound(near * 0.8); playTalonSound(near * 0.7) }); buzz('both', 0.7, 140); limbs.changed() } }
    if (limbs.up && !limbs.canStand) { limbs.up = false; limbs.changed() }
    s.floor = limbs.walks ? ground.floor(v.w.copy(v.eyes)) : 0; if (limbs.walks) s.gait.step(dt, v.eyes, limbs.runner.crawl)
    // ---- Going home, for whatever has only just been let go of, or pushed in
    for (const i of SOCKETS) { const slack = limbs.slack[i]; if (slack?.out && (inside ? s.pull?.what : s.taking) !== i) slack.out = false; if (!slack || slack.out) continue; slack.off.multiplyScalar(Math.exp(-FEEL.limbs.seats * dt)); slack.strain *= Math.exp(-6 * dt); if (slack.off.lengthSq() < 3e-4) { limbs.slack[i] = null; limbs.changed() } }

    // ---- What has gone missing, and what has been carried far enough off to come back
    for (const i of [0, 1] as const) {
      if (limbs.arms[i]) continue; const id = limbs.lost[i]
      const helpless = !limbs.arms[0] && !limbs.arms[1] && (map !== 'mall' || mallRun.match.phase !== 'hunt') && i === 0 && !limbs.head
      // With neither of them there is no going after it, so one comes back, and the one that was lost goes
      const lost = id && loose.things.get(id); if (lost && lost.at.y > -30 && (lost.held || lost.at.distanceTo(v.eyes) < beyond(map)) && !helpless) limbs.missing[i] = 0
      else if ((limbs.missing[i] += dt) > (helpless ? FEEL.limbs.growsBack * 0.4 : FEEL.limbs.growsBack)) { if (id && loose.things.has(id)) gone(id); limbs.arms[i] = 'own'; limbs.lost[i] = null; say('on', seatOf(i, v.eyes, v.turn, yaw, v.seat).clone(), UP); limbs.changed(); toast('It has grown back.', { description: 'They do that, if nobody finds them.' }) }
    }
    for (const id of limbs.fresh) { const t = loose.things.get(id); if (!t || SOCKETS.every(i => limbs.arms[i] || seatOf(i, v.eyes, v.turn, yaw, v.seat).distanceTo(shoulderOf(t, v.w)) > clear)) limbs.fresh.delete(id) }
    for (const i of [2, 3] as const) if (!limbs.arms[i] && holding(i)) letGo(i, v.w.set(0, 0, 0))

    // ---- Plugging things in: this player, by whoever has got hold of the arm
    if (free) for (const t of [...loose.things.values()]) {
      if (!isLimb(t.kind) || !t.held) continue
      if (t.held.who === me && t.held.hand < 2 && t.kind !== 'wing' && !s.told.has(t.kind)) { s.told.add(t.kind); toast(t.kind === 'arm' ? t.who === me ? 'That is yours.' : 'Somebody will want that back.' : isGraft(t.kind) ? GRAFTS[t.kind].name : SPOILS[t.kind].name, { description: inside ? 'You have it by the wet end. Push that into an open shoulder. There is room for two more further back.' : '; puts it on. There is room for four.' }) }
      if (t.held.hand > 3 || limbs.fresh.has(t.id)) continue
      if (map === 'cargo' && t.held.who === me && t.held.hand < 2 && inside && canHang(t.kind)) { const hook = trophies.nearest(t.at, 0.36); if (hook >= 0) { hangUp(t, hook); buzz(SIDES[t.held?.hand === 0 ? 0 : 1], 1, 160); continue } }
      let socket = socketNear(shoulderOf(t, v.w), snap, v.eyes, v.turn, yaw, t.kind); if (socket !== null && socket > 1 && t.kind === 'arm' && t.who === me) socket = ([0, 1] as const).find(i => !limbs.arms[i]) ?? socket // It knows where it came from
      if (socket !== null && plugIn(t, socket, seatOf(socket, v.eyes, v.turn, yaw, v.seat).clone(), v.w.set(sideOf(socket), 0, 0).applyQuaternion(v.turn).clone())) { buzz('both', 1, 180); jolt(0.35) }
    }

    // ---- Pulling
    const head = v.w.set(0, 0.07, 0.1).applyQuaternion(v.turn).add(v.eyes).clone(), grips = [0, 1].map(h => (pad(h)?.buttons[1]?.value ?? 0) > (s.shut[h] ? 0.4 : 0.65)), spareGrip = (h: 0 | 1) => !limbs.theirs[h] && limbs.has(h) && !!pads[h] && !blocked(controllers.indexOf(pads[h]!)) && !holding(h)
    limbs.pulling[0] = limbs.pulling[1] = false
    if (inside && free) {
      if (limbs.back) {
        const both = grips[0] && grips[1] && v.at[0].distanceTo(head) < 0.42 && v.at[1].distanceTo(head) < 0.42, angle = Math.atan2(v.at[1].z - v.at[0].z, v.at[1].x - v.at[0].x)
        if (!both) { s.twist = null; s.turned = 0 } else if (s.twist === null) { s.twist = angle; playCreakSound(0.4); buzz('both', 0.5, 80) } else { limbs.pulling[0] = limbs.pulling[1] = true; const turned = Math.abs(Math.atan2(Math.sin(angle - s.twist), Math.cos(angle - s.twist))); if (turned > s.turned + 0.16) { s.turned = turned; playStrainSound(0.7); buzz('both', 0.35 + turned * 0.4, 60) } if (turned > FEEL.limbs.twist) untwist() }
      } else for (const h of [0, 1] as const) {
        if (s.pull || !grips[h] || s.shut[h] || !spareGrip(h)) continue
        const other = (1 - h) as 0 | 1, hand = v.at[h]
        if (!limbs.head && hand.distanceTo(head) < 0.21) s.pull = new Pull('head', h, hand, head)
        else if (limbs.canLose(other) && pads[other] && near(hand, seatOf(other, v.eyes, v.turn, yaw, v.seat), v.elbow.copy(v.seat).lerp(v.at[other], 0.75)) < FEEL.limbs.grabs) s.pull = new Pull(other, h, hand, v.seat)
        else { const spare = ([2, 3] as const).find(i => limbs.arms[i] && seatOf(i, v.eyes, v.turn, yaw, v.seat).distanceTo(hand) < FEEL.limbs.grabsSpare); if (spare !== undefined) s.pull = new Pull(spare, h, hand, v.seat) }
        if (s.pull) { s.creak = 0; buzz(SIDES[h], 0.35, 50) }
      }
      const pull = s.pull
      if (pull) {
        const { hand, what } = pull, at = v.at[hand]; limbs.pulling[hand] = true
        if (!grips[hand] || !spareGrip(hand) || what !== 'head' && !limbs.canLose(what)) { s.pull = null; if (what !== 'head') limp(what) }
        else {
          const seat = what === 'head' ? head : seatOf(what, v.eyes, v.turn, yaw, v.seat)
          const goes = pull.step(dt, pull.far(at, seat, yaw)); if (what !== 'head') drawn(what, pull.off(at, seat, v.root), pull.strain); tears(what, seat, pull.strain, dt)
          if (goes) {
            s.pull = null; if (what === 'head') { headOff(head, v.turn, hand); blink() } else { const slack = limbs.slack[what]!.off.clone(), { mid, turn } = lies(what, seat, slack), t = takeOff(what, mid, turn, slack.lengthSq() > 1e-4 ? slack.normalize() : v.w.set(sideOf(what), 0, 0).clone(), hand); if (t) s.last.push(t.id) }
            buzz('both', 1, 260); jolt(0.5)
          } else if (pull.strain > s.creak + 0.2) { s.creak = pull.strain; tears(what, seat, pull.strain); playStrainSound(0.4 + pull.strain * 0.5); buzz(SIDES[hand], 0.25 + pull.strain * 0.6, 70); if (what !== 'head') buzz(SIDES[what % 2], 0.2 + pull.strain * 0.5, 70) } else if (pull.strain < s.creak - 0.3) s.creak = Math.max(0, pull.strain)
        }
      }
    } else if (free && !limbs.crawl) {
      const flat = limbs.flat, held = keys.current, want: Socket | 'head' | null = limbs.quarry ? null : held.has(KEYS.head) ? 'head' : held.has(KEYS.left) ? 0 : held.has(KEYS.right) ? 1 : null
      if (taps.has(KEYS.fit)) fit(flat)
      if (taps.has(KEYS.spare)) { if (!([2, 3] as const).some(i => !holding(i) && holding(flat) && spareHand(i, flat))) for (const i of [2, 3] as const) if (holding(i)) spareHand(i, flat) }
      if (limbs.head && taps.has(KEYS.head) && !limbs.quarry) {
        const t = loose.things.get(limbs.head.id); if (t && v.w.copy(t.at).setY(v.eyes.y).distanceTo(v.eyes) < 1.5) { headOn(v.eyes.clone(), wrongWay(v.ahead.set(-Math.sin(look), 0, -Math.cos(look)), v.aim.set(-Math.sin(yaw), 0, -Math.cos(yaw)))); blink(); s.held = -9 } else toast('Too far away.', { description: 'Walk the rest of you over to it.' })
      } else if (want === null) { s.held = 0; if (s.taking !== null && s.taking !== 'head') limp(s.taking); s.taking = null }
      else if (s.held >= 0 && (want === 'head' ? !limbs.head : limbs.canLose(want))) {
        // It stretches for as long as the key is down, and it is a good while before it lets go
        const takes = want === 'head' ? limbs.back ? 0.7 : 0.45 : FEEL.limbs.keyPull, seat = want === 'head' ? head : seatOf(want, v.eyes, v.turn, yaw, v.seat); if (s.taking !== want) { if (s.taking !== null && s.taking !== 'head') limp(s.taking); s.taking = want; s.held = 0; s.creak = 0 }
        if (!s.held) playStrainSound(0.6); s.held += dt; const k = Math.min(1, s.held / takes); if (!(want === 'head' && limbs.back)) tears(want, seat, k, dt); if (k > s.creak + 0.24) { s.creak = k; if (!(want === 'head' && limbs.back)) tears(want, seat, k); playStrainSound(0.4 + k * 0.5); playCreakSound(0.2 + k * 0.3); jolt(0.08 + k * 0.12) }
        if (want !== 'head') drawn(want, v.root.set(sideOf(want) * -0.1, 0.05, -0.36).applyAxisAngle(UP, yaw).multiplyScalar(k * k * (3 - 2 * k)), k)
        if (s.held > takes) {
          s.held = -9 // Not again until it has been let go of
          if (want === 'head' && limbs.back) untwist()
          else if (want === 'head') { letGo(flat); headOff(head, v.turn, flat); blink() }
          else { const by = want === 1 ? 0 : 1; letGo(by); const { mid, turn } = lies(want, seatOf(want, v.eyes, v.turn, yaw, v.seat), limbs.slack[want]!.off, true), t = takeOff(want, mid, turn, v.w.set(sideOf(want), 0.25, 0).applyAxisAngle(UP, yaw).clone(), by); if (t) s.last.push(t.id) }
          jolt(0.6)
        }
      }
    }

    // ---- Their head, wherever that is
    const noggin = limbs.head ? loose.things.get(limbs.head.id) ?? null : null
    if (limbs.head && (!noggin || noggin.at.y < -30)) { headOn(v.eyes.clone(), false); blink() }
    else if (limbs.head && noggin) {
      // Anywhere down the neck will do. Not everybody can reach.
      // Somebody else holding it out has a better look at where it goes than whoever it belongs to
      const far = near(noggin.at, head, v.u.copy(v.eyes).addScaledVector(UP, -0.24)), help = noggin.held && noggin.held.who !== me; if (far > clear) limbs.head.clear = true
      if (limbs.head.clear && far < (help ? snap * 1.9 : snap) && free) { headOn(v.eyes.clone(), wrongWay(v.ahead.set(0, 0, -1).applyQuaternion(noggin.turn), v.aim.set(0, 0, -1).applyQuaternion(v.turn))); blink(); buzz('both', 1, 200) }
      // Lying there with nobody holding it, it looks about
      else if (noggin.still) noggin.turn.slerp(v.look, 1 - Math.exp(-8 * dt))
    }

    // ---- Being a hand. Press it once to be one, and again to be somebody. There is nothing to hold down.
    const lone = inside ? ([0, 1] as const).find(h => !limbs.arms[h]) : undefined, stick = lone !== undefined ? pad(lone) : undefined
    const face = !!stick?.buttons[4]?.pressed || lone === 0 && !!stick?.buttons[5]?.pressed, flips = inside ? face && !s.press[0] : taps.has(KEYS.crawl), walker = s.crawler, wants = free && (walker ? !flips : flips); s.press[0] = lone === undefined && inside || face
    if (wants && !walker) {
      s.last = s.last.filter(id => loose.things.has(id)); const off = s.last.map(id => loose.things.get(id)!).reverse(), mine = off.find(t => t.held?.who === me && t.held.hand < 4), t = off.find(t => !t.held) ?? mine
      if (t) {
        // Still in the other hand, it is put down first
        if (t === mine) letGo(t.held!.hand, v.w.set(0, 0, 0))
        pickUp(t, 4); v.w.set(0, 0.1, 0.2).applyQuaternion(t.turn).add(t.at); v.w.y = Math.max(v.w.y, ground.floor(v.w) + 0.06); s.crawler = new Crawler(v.w, look, t.id); s.view.set(0, 0, 0); blink(); buzz('both', 0.4, 90) }
      else if (taps.has(KEYS.crawl)) toast('There is no hand for you to be.', { description: 'Pull one off, and put it down first.' })
    } else if (walker && (!wants || !loose.things.has(walker.id))) { letGo(5, v.w.set(0, 0, 0)); letGo(4, v.w.set(0, 0, 0)); s.crawler = null; limbs.crawl = null; blink(); limbs.changed() }
    if (s.crawler) {
      const c = s.crawler, held = keys.current, axes = stick?.axes ?? [], sx = inside ? axes[2] ?? axes[0] ?? 0 : Number(held.has('d')) - Number(held.has('a')), sy = inside ? -(axes[3] ?? axes[1] ?? 0) : Number(held.has('w') || held.has('arrowup')) - Number(held.has('s'))
      const went = c.walked; c.step(dt, sx, sy, look, ground); s.patter += c.walked - went; if (s.patter > 0.17) { s.patter = 0; from(c.at, near => playTalonSound(near * 0.35), 14) }
      const t = [...loose.things.values()].find(t => t.held?.who === me && t.held.hand === 4)
      if (t) {
        c.turn(v.q); v.w.set(0, 0.02, -0.24).applyQuaternion(v.q).add(c.at); const first = !limbs.crawl; limbs.crawl = { id: t.id, at: brief(v.w), turn: briefTurn(v.q) }; if (first) limbs.changed()
        const tip = tipOf(v.w, v.q, v.u).clone(), grip = inside ? (stick?.buttons[1]?.value ?? 0) > 0.6 : grabbing(), carried = holding(5)
        const click = inside ? grip && !s.crawlShut : grip; if (inside && carried && !grip || !inside && carried && click) letGo(5)
        else if (click && !carried) { const prop = loose.nearest(tip, 0.12); if (prop && !hollow(prop.kind) && prop.sort.heavy <= 0.8) { pickUp(prop, 5); from(c.at, () => playGrabSound(false)); buzz('both', 0.4, 60) } }
        s.crawlShut = inside && grip
        const slap = inside ? (stick?.buttons[0]?.value ?? 0) > 0.6 : firing.current
        if (slap && now > s.slapAt) { s.slapAt = now + 480; c.turn(v.q); v.aim.set(0, 0.25, 1).applyQuaternion(v.q).normalize(); from(tip, near => playSwipeSound(near), 18); if (strike(tip, 0.42, 'slap', v.aim)) { from(tip, near => playFleshHitSound(near), 22); buzz('both', 0.8, 90) } }
      }
    }

    // ---- What is on the ends of their arms
    limbs.blasts.length = Math.min(limbs.blasts.length, 2)
    for (const i of SOCKETS) work(i, free && !s.crawler && !(i > 1 && limbs.walks) && !limbs.slack[i] && (inside ? !!limbs.arms[i] && (pad(i % 2)?.buttons[0]?.value ?? 0) > 0.5 : firing.current), now, dt)
    // ---- Wings. Grey hands like anybody's, until every trigger there is goes down at once. Either grip, and they are hands again. R does both, on a keyboard.
    const worn = ([0, 1] as const).filter(h => limbs.wears(h)), triggers = worn.length > 0 && free && !limbs.out && (inside ? worn.every(h => (pad(h)?.buttons[0]?.value ?? 0) > 0.55) : keys.current.has('r')), back = worn.length > 0 && free && (inside ? worn.some(h => (pad(h)?.buttons[1]?.value ?? 0) > 0.6) : keys.current.has('r')), w = s.wings
    if (!worn.length) limbs.jets = limbs.burning = false
    else {
      const opens = !limbs.jets && triggers && !w.triggers, shuts = limbs.jets && back && !w.back; if (opens || shuts) { limbs.jets = opens; limbs.changed(); from(v.eyes, near => { playServoSound(near); playClampSound(near * (opens ? 0.9 : 0.6)); if (opens) playJetSound(near) }); buzz('both', opens ? 1 : 0.5, opens ? 260 : 120) }
      limbs.burning = limbs.jets && free && (inside ? triggers : keys.current.has(' ')); if (limbs.burning && now > w.roar) { w.roar = now + 190; playJetSound(0.5); buzz('both', 0.3, 200) }
      for (const h of worn) { if (limbs.jets) limbs.on |= 1 << h; else limbs.on &= ~(1 << h); if (limbs.burning) limbs.on |= 4 << h; else if (!limbs.arms[h + 2]) limbs.on &= ~(4 << h) }
      if (worn.length === 2 && !w.told) { w.told = true; toast('Two grey robot hands. Or are they.', { description: inside ? 'Both triggers opens them into wings. Hold both for the jets. Either grip folds them back into hands.' : 'R opens them into wings, and R again folds them back into hands. Hold Space for the jets.', duration: 7000 }) }
    } w.triggers = triggers; w.back = back
    if (inside && free && !limbs.walks) for (const h of [0, 1] as const) { const down = !!pad(h)?.buttons[3]?.pressed; if (down && !s.stick[h]) spareHand((h + 2) as 2 | 3, h); s.stick[h] = down }
    s.shut[0] = grips[0]; s.shut[1] = grips[1]; taps.clear()

    // ---- And the view, on the end of a neck that will go anywhere
    let to: Vector3 | null = null; const roll = s.roll
    if (s.crawler) {
      const c = s.crawler
      if (inside) to = v.to.copy(c.at).addScaledVector(c.normal, 0.2).addScaledVector(c.ahead, -0.1).addScaledVector(UP, 0.05)
      else { v.aim.set(0, 0, -1).applyQuaternion(v.look); v.u.copy(c.at).addScaledVector(c.normal, 0.16); v.w.copy(v.aim).multiplyScalar(-0.85).add(v.ahead.set(0, 0.24, 0)); let k = 1; while (k > 0.15 && ground.contact(v.to.copy(v.u).addScaledVector(v.w, k))) k -= 0.1; to = v.to.copy(v.u).addScaledVector(v.w, k) }
      if (s.view.lengthSq() && s.view.distanceTo(to) < 2) to.copy(s.view.lerp(to, 1 - Math.exp(-16 * dt))); else s.view.copy(to); roll.identity()
    } else if (noggin && limbs.head) {
      to = v.to.copy(noggin.at)
      // Leaning is still leaning. Anything further than that and the middle of it catches up.
      if (inside) { s.leanFrom ??= v.local.clone(); s.lean.copy(v.local).sub(s.leanFrom); if (s.lean.length() > 0.14) { v.w.copy(s.lean).setLength(0.14); s.leanFrom.copy(v.local).sub(v.w); s.lean.copy(v.w) } to.add(s.lean) }
      // On a flat screen it goes round with the head. Nobody in a headset has ever asked for that.
      if (noggin.tumble !== s.tumble) { s.tumble = noggin.tumble; s.level.copy(noggin.turn).invert() }
      const spins = !inside && !noggin.held && !noggin.still && noggin.tumble && comfort.get().shake > 0.2; if (spins) roll.copy(noggin.turn).multiply(s.level); else roll.slerp(LEVEL, 1 - Math.exp(-9 * dt))
    } else { roll.identity(); s.leanFrom = null; s.tumble = null }
    const turned = limbs.back && !limbs.head && !s.crawler; stem.quaternion.copy(turned ? HALF : roll)
    v.w.copy(v.local).applyQuaternion(stem.quaternion); if (to) { limbs.away.copy(to).sub(v.eyes); stem.position.copy(node.worldToLocal(v.u.copy(to))).sub(v.w) } else { limbs.away.set(0, 0, 0); stem.position.copy(v.local).sub(v.w); if (stem.position.lengthSq() < 1e-10) stem.position.set(0, 0, 0) }
    limbs.neck.copy(stem.quaternion); limbs.turned = turned || !!to && !inside && Math.abs(roll.w) < 0.9999

    // ---- Their own arms, where there is something else on the end of the shoulder
    controllers.forEach((c, index) => {
      const h = (c.userData.inputSource as XRInputSource | undefined)?.handedness === 'left' ? 0 : 1, own = limbs.arms[h] === 'own' && !limbs.slack[h], palm = hands.current[index]?.getObjectByName('palm'); if (palm) palm.visible = own
      if (!own) for (const set of [uppers, forearms, elbows]) { const n = set.current[index]; if (n) n.visible = false }
    })
  })
  /** One of them, on its way out: this far, and this near to going */
  const drawn = (what: Socket, off: Vector3, strain: number) => { const was = limbs.slack[what], slack = was ?? { off: new Vector3(), out: true, strain: 0 }; slack.off.copy(off); slack.out = true; slack.strain = Math.min(1, strain); if (!was) { limbs.slack[what] = slack; limbs.changed() } }
  /** What comes out of the join while it is being pulled at: a run of it with a `dt`, and without one, the next lot of it giving way */
  const tears = (what: Socket | 'head', seat: Vector3, strain: number, dt?: number) => {
    const aim = what === 'head' ? v.u.set(0, 1, 0) : v.u.set(sideOf(what), -0.1, -0.25).applyAxisAngle(UP, yawIn(v.turn)), at = what === 'head' ? v.elbow.copy(seat).setY(seat.y - 0.2) : v.elbow.copy(seat)
    // Not straight into their own eyes
    if (what !== 'head') at.addScaledVector(aim, 0.05)
    if (dt === undefined) ripsMore(at, aim, strain); else strainGore(at, aim, strain, dt)
  }
  /** And let go of before it went. It goes back by itself. */
  const limp = (what: Socket) => { const slack = limbs.slack[what]; if (slack) slack.out = false }
  /** Where one is lying as it goes, so that the one that is lying there afterwards is the same one */
  const lies = (what: Socket, seat: Vector3, off: Vector3, flat = false) => {
    const slot = limbs.arms[what], end = new Vector3().copy(seat).add(off); if (flat && what < 2) end.add(v.u.set(sideOf(what) * 0.1, -0.06, -0.06).applyQuaternion(v.turn)); const hand = v.u.copy(limbs.hands[what]); if (flat) hand.add(off); const way = hand.sub(end).normalize(), long = lengthOf(slot && slot !== 'own' ? slot.kind : 'arm').upper
    return { turn: new Quaternion().setFromUnitVectors(v.w.set(0, 0, 1), way), mid: end.addScaledVector(way, long - 0.02) }
  }
  const untwist = () => { limbs.back = false; x.current.twist = null; x.current.turned = 0; say('twist', v.eyes.clone(), UP); limbs.changed(); blink(); buzz('both', 1, 200) }

  const seen = () => limbs.here && active && (vr || !limbs.out)
  return <group name="limb-play">
    <LimbBlood ground={ground} />
    {limbs.here && <group key={slotCodes()}>
      {SOCKETS.map(i => {
        const slot = limbs.arms[i], side = sideOf(i), off = () => limbs.slack[i]; if (slot === 'own' && !off() || !slot && i > 1) return null
        const kind = slot && slot !== 'own' ? slot.kind : 'arm', from = (seat: Vector3) => { seatOf(i, v.eyes, v.turn, yawIn(v.turn), seat); if (!vr && i < 2) seat.add(v.u.set(side * 0.1, -0.06, -0.06).applyQuaternion(v.turn)); return seat }, stands = () => i > 1 && limbs.walks, long = lengthOf(kind)
        return slot ? <Fragment key={i}><FittedArm side={side} kind={kind} colour={slot === 'own' ? color : slot.colour} bare={i > 1} cut={slot === 'own' ? undefined : slot.cut} grip={() => holding(i) ? 1 : 0.12 + squeeze(controllers, i % 2) * 0.88} working={() => !!(limbs.on & 1 << i)} open={() => limbs.jets ? limbs.burning ? 2 : 1 : 0} at={(seat, hand, turn) => {
          if (!seen() || vr && !controllers.some(c => c.visible)) return false
          from(seat); hand.copy(limbs.hands[i]); turn.copy(limbs.turns[i]); const slack = off(); if (slack) { seat.add(slack.off); if (!vr) hand.add(slack.off) }
          if (stands()) { x.current.gait.foot(side > 0 ? 1 : 0, limbs.runner.crawl, seat, yawIn(v.turn), x.current.floor, long.upper + long.fore, performance.now() / 1000, hand); turn.setFromAxisAngle(UP, yawIn(v.turn)) } return true
        }} knee={(seat, hand, out) => { if (!stands()) return false; x.current.gait.knee(side > 0 ? 1 : 0, limbs.runner.crawl, seat, hand, yawIn(v.turn), long.upper, long.fore, out); return true }} />
          {i < 2 && !!off() && <OpenSocket radius={0.095} colour={color} at={(seat, way) => { const slack = off(); if (!slack || !seen()) return false; from(seat); way.copy(slack.off); return way.lengthSq() > 1e-5 }} />}
          {!!off() && <Strands at={(seat, end) => { const slack = off(); if (!slack || !seen()) return null; from(seat); end.copy(seat).add(slack.off); return slack.strain }} />}</Fragment>
          : <Fragment key={i}><OpenWound radius={0.095} ground={ground} at={(seat, way) => { if (!seen()) return false; seatOf(i, v.eyes, v.turn, yawIn(v.turn), seat); if (!vr) seat.add(v.u.set(side * 0.16, -0.03, -0.42).applyQuaternion(v.turn)); way.set(side * 0.9, -0.3, vr ? 0 : -0.4).applyQuaternion(v.turn); return true }} /><OpenSocket radius={0.095} colour={color} at={(seat, way) => { if (!seen()) return false; seatOf(i, v.eyes, v.turn, yawIn(v.turn), seat); if (!vr) seat.add(v.u.set(side * 0.16, -0.03, -0.42).applyQuaternion(v.turn)); way.set(side * 0.9, -0.3, vr ? 0 : -0.4).applyQuaternion(v.turn); return true }} /></Fragment>
      })}
    </group>}
    {limbs.here && limbs.out && active && <Suspense fallback={null}><OwnBody trunk={vr} /></Suspense>}
  </group>
}
const a = new Vector3(), b = new Vector3()
/** How far a place is from the line between two others */
function near(at: Vector3, from: Vector3, to: Vector3) { a.copy(to).sub(from); b.copy(at).sub(from); const k = MathUtils.clamp(b.dot(a) / (a.lengthSq() || 1), 0, 1); return b.addScaledVector(a, -k).length() }
