import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { toast } from 'sonner'
import { Quaternion, Vector3, type Group } from 'three'
import { sparks, specks } from '@/lib/burstsOf'
import { blink, jolt } from '@/lib/cameraFeel'
import { isSafe } from '@/lib/cargoLayout'
import { cargoRun } from '@/lib/cargoRun'
import { colossal } from '@/lib/colossal'
import { fight, game } from '@/lib/colossalAll'
import { carts } from '@/lib/carts'
import { from, playClangSound, playCreakSound, playFleshHitSound, playGrabSound, playHeartSound, playHurtSound, playMechanicalScream, playShellBreakSound, playSnarlSound, playStrainSound, playTickSound, playZapSound } from '@/lib/gameSounds'
import type { Ground } from '@/lib/ground'
import { buzz } from '@/lib/haptics'
import { HEAD_SECONDS, headClock } from '@/lib/headClock'
import { limbBlood } from '@/lib/limbBlood'
import { ARM_OF, Assault, fate, fights, hurts, REGROWS, YANK } from '@/lib/limbFight'
import { bodyLook, eyesOf, limbs, Pull, slotOf, SPOILS, yawIn, type Spoils } from '@/lib/limbs'
import { joints, ripOff, robbed, say, spareArm, sweep, tidyUp, wrench } from '@/lib/limbWork'
import { loose } from '@/lib/loose'
import { holding, layOut, letGo } from '@/lib/looseWork'
import { mallRun } from '@/lib/mallRun'
import type { Beast } from '@/lib/beasts'
import { MONSTERS } from '@/lib/monster'
import { nightShift } from '@/lib/nightShift'
import { NUT_FACTS, shootable } from '@/lib/nutCrewAI'
import { isUpstairs } from '@/lib/nuthouse'
import { beastCut, isNut, PALM, type Victim } from '@/lib/whose'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { burstApart, ripsMore, strainGore } from '@/lib/playerGore'
import { brief, type Play } from '@/lib/playNews'
import { canDie } from '@/lib/sandbox'
import { FEEL } from '@/lib/tuning'
import { HeadTimer } from './HeadTimer'
import { LostHue } from './LostHue'

const SIDES = ['left', 'right'] as const, KEYS = [[',', 0], ['.', 1]] as const satisfies readonly (readonly [string, 0 | 1])[]
/** Milliseconds between waking up and being fair game, and how long somebody is in bits for, where nothing else decides */
const GRACE = 2600, IN_BITS = 2300
/** What the cargo ship tells somebody about it afterwards */
const WORDS: Record<'burst' | Spoils, readonly string[]> = {
  burst: ['had your head off'], saw: ['had a chainsaw where an arm goes'], shotgun: ['has an arm that goes off'], claw: ['plugged you in'], hook: ['had you on a hook'], glove: ['slapped you to death. Properly'],
}
/** One of the things in the cargo hold, and which of its four: left arm, right arm, left leg, right leg. The kitchen staff upstairs are only ever asked for an arm. */
interface Quarry { kind: Victim; limb: number }
/** Everything here that has an arm to lose, stood up, and which of its lives it is on */
interface Whole { kind: Victim; x: number; z: number; life: number; limbs: number }
const whole = (up: boolean): Whole[] => up ? nightShift.nuts.filter(shootable).map(n => ({ kind: n.kind, x: n.x, z: n.z, life: n.life, limbs: 2 })) : cargoRun.monsters.filter(m => m.mode !== 'dead').map(m => ({ kind: m.kind, x: m.x, z: m.z, life: m.life, limbs: 4 }))
/** What having one off costs one of the staff. It is not much of an arm, but it was holding the rest of him up. */
const WRECKS = 34
/** Nothing that was ever wet comes out of one of them: oil, and whatever it was plugged into */
function sheared(at: Vector3, aim: Vector3) {
  sparks(at, aim, 34, 4.5); for (let k = 0; k < 26; k++) specks.add(at, new Vector3((Math.random() - 0.5) * 2.6, Math.random() * 2.2, (Math.random() - 0.5) * 2.6).addScaledVector(aim, 1.4), { life: 0.7 + Math.random() * 0.5, size: 0.012 + Math.random() * 0.016, falls: 9.8, colour: [0.025, 0.018, 0.012], alpha: 0.95 })
  from(at, near => { playClangSound(near); playShellBreakSound(near * 0.6); playMechanicalScream(near * 0.5, 0.8) }, 26)
}
interface Grab extends Quarry { from: Vector3; since: number; far: number; creak: number }
const HIDE: Partial<Record<Beast, string>> = { molten: '#8f8a86', dredge: '#4d5f5a', coil: '#8d9196', outlaw: '#b9a27c', guard: '#e8ecf4' }

/**
 * Taking arms and legs off what lives in the cargo hold, and arms off the staff of the kitchen above it, and what they are for afterwards. Players only ever take pieces off themselves,
 * monsters among them: nobody has anybody else's arm off, however big they are. ./LimbPlay does people, and a monster's own is in here. The six seconds without a head
 * are counted here too. ./LimbPlay does everybody's own, and has always been round first by the time this gets a go.
 */
export function LimbFights({ active, map, ground, controllers, keys, respawn, blocked }: { active: boolean; map: NetworkPlayer['map']; ground: Ground; controllers: Group[]; keys: RefObject<Set<string>>; /** Back to wherever people start from here */ respawn: () => void; blocked: (index: number) => boolean }) {
  const v = useMemo(() => ({ eyes: new Vector3(), turn: new Quaternion(), aim: new Vector3(), at: new Vector3(), w: new Vector3(), seat: new Vector3() }), []), assault = useMemo(() => new Assault(), [])
  const x = useRef({ grabs: [null, null] as [Grab | null, Grab | null], shut: [true, true], /** A monster, at its own arm */ own: null as Pull | null, held: 0, creak: 0, pressed: '', gone: false, warned: 0 }), back = useRef(respawn), on = useRef(active)
  useEffect(() => { back.current = respawn; on.current = active })

  useEffect(() => {
    const me = () => vrMultiplayer.players.get(vrMultiplayer.localId), colourOf = () => me()?.color ?? '#05cdff'
    const loud = (at: Vector3) => Math.max(0, 1 - v.eyes.distanceTo(at) / 34) ** 1.2
    const splat = (at: Vector3, aim: Vector3) => { burstApart(at, aim, ground.floor(at), loud(at)); limbBlood.snap(at, aim, 3); jolt(Math.max(0, 0.9 - v.eyes.distanceTo(at) / 11)) }
    /** Nobody can do anything to anybody in the places that are for getting away from all that, or while something else has them */
    const fair = (them?: NetworkPlayer) => {
      if (!fights(map) || !on.current || limbs.outUntil || mallRun.burstUntil || carts.outrun()) return false
      if (map === 'cargo') return !cargoRun.dying && !cargoRun.hold && cargoRun.locker < 0 && !isSafe(v.eyes.x, v.eyes.z) && (!them || !isSafe(them.head.position[0], them.head.position[2]))
      return map !== 'sandbox' || canDie(v.eyes)
    }
    fate.end = (by, how, aim) => {
      if (limbs.outUntil || mallRun.burstUntil || cargoRun.dying || cargoRun.hold) return false
      const noggin = limbs.head ? loose.things.get(limbs.head.id)?.at.clone() ?? null : null, body = v.eyes.clone().setY(v.eyes.y - 0.5), torn = mallRun.torn | limbs.gone | (noggin ? 4 : 0), turn = v.turn.clone(), blast = how === 'burst'
      headClock.stop(); limbs.by = ''; assault.forget(GRACE + IN_BITS, performance.now()); if (noggin) { splat(noggin, UP); blink() }
      const tell = (whole: boolean) => { if (whole || noggin) vrMultiplayer.play({ kind: 'undone', aim: brief(aim), by, ...(whole && { at: brief(body) }), ...(noggin && { head: brief(noggin) }) }) }
      if (map === 'colossal') {
        // Small or not, there is already a way to go in here. The head goes wherever it had got to.
        const now = performance.now(), at = (v: Vector3) => brief(v.clone().divideScalar(colossal.K)), there = noggin && at(noggin); tidyUp(true); if (there) { game.send({ kind: 'mini-burst', at: there, colour: colourOf() }); game.show.burst(new Vector3(...there), colourOf(), false) }
        if (colossal.tiny) game.die('headless', new Vector3(...at(v.eyes)), now); else { fight.fell(now, false); toast('That was your head.', { description: `${HEAD_SECONDS} seconds is not long. Hold on to it.`, duration: 3200 }) } return true
      }
      if (map === 'cargo') { tell(false); tidyUp(true); cargoRun.slay(by, WORDS[how]); return true }
      if ((map === 'mall' || map === 'sandbox') && mallRun.slay(how === 'saw' ? 'sawn' : how === 'claw' ? 'fried' : blast ? 'burst' : 'shot', aim, noggin)) { tell(false); tidyUp(true); return true }
      // Nowhere that has ever had to do this before
      tell(true); tidyUp(true); splat(body, aim); if (!blast) layOut(v.eyes, turn, aim.clone().multiplyScalar(how === 'shotgun' ? 7 : 3).setY(2.4), { torn, burnt: how === 'claw' })
      playHurtSound(); buzz('both', 1, 600); fate.health = 100; limbs.outUntil = performance.now() + IN_BITS; limbs.changed()
      toast(blast ? 'That was your head.' : `${by} ${WORDS[how][0]}.`, { description: blast ? `${HEAD_SECONDS} seconds is not long. Somebody can always hand it back to you.` : 'You will be back in a moment.', duration: 3200 }); return true
    }
    /** So much of them gone, wherever it is that anybody is keeping count of it */
    const hurt = (hard: number, how: Spoils, by: string, aim: Vector3) => {
      playHurtSound(); jolt(Math.min(0.9, 0.2 + hard / 90)); buzz('both', Math.min(1, 0.35 + hard / 90), 200)
      if (map === 'cargo') { cargoRun.flash(); if (cargoRun.drain(hard)) fate.end(by, how, aim); return }
      const done = map === 'mall' || map === 'sandbox' ? mallRun.wound(hard, aim) : null
      if (done === null) { fate.hurtAt = performance.now(); fate.health -= hard }
      if (done || done === null && fate.health <= 0) fate.end(by, how, aim)
    }
    const hear = (who: string, play: Play) => {
      const them = vrMultiplayer.players.get(who), self = me(), now = performance.now(); if (!them || them.map !== map || vrMultiplayer.blocked.has(who)) return
      if (play.kind === 'undone') {
        const aim = new Vector3(...play.aim); if (play.head) splat(new Vector3(...play.head), UP); if (play.at) splat(new Vector3(...play.at), aim)
        return
      }
      if (play.kind === 'robbed') { const ends = joints[play.what]?.[play.limb]; if (isNut(play.what) && ends) sheared(ends.a.clone(), ends.b.clone().sub(ends.a).normalize()); robbed.take(play.what, play.life, play.limb); return }
      if (!self) return
      if (play.kind !== 'armed' || !fair(them)) return
      const theirs = v.at.set(...them.head.position), metres = theirs.distanceTo(v.eyes), towards = theirs.clone().sub(v.eyes).setY(0).normalize(), shape = mallRun.shape
        // Only with something they have actually got on
        if (!them.limbs?.arms.some(a => { const slot = slotOf(a); return slot && slot !== 'own' && slot.kind === play.with }) || !assault.hit(who, play.with, play.n, now, metres)) return
        const at = new Vector3(...play.at), aim = new Vector3(...play.aim).normalize(); if (at.distanceTo(v.eyes) > 2.4 + mallRun.size) at.copy(v.eyes).setY(v.eyes.y - 0.4)
        limbBlood.spray(at, aim, { count: 26, speed: 3.6, wide: 0.6 }); from(at, () => playFleshHitSound(0.9)); if (play.with === 'claw') { playZapSound(0.9); sparks(at, UP, 26, 4) }
        if (shape && now - x.current.warned > 9000) { x.current.warned = now; playSnarlSound(0.7); toast('That one works on you.', { description: `${them.username} is wearing ${SPOILS[play.with].name}.`, duration: 2400 }) }
        hurt(hurts(play.with, metres, !!shape), play.with, them.username, aim)
    }
    vrMultiplayer.onPlay.add(hear)
    // Anybody who has gone takes their own bits with them. A second's grace, in case they are only changing rooms.
    let soon: ReturnType<typeof setTimeout> | null = null
    const tidy = () => sweep(id => id === vrMultiplayer.localId || vrMultiplayer.players.get(id)?.map === map), later = setInterval(tidy, 4000) // For what somebody was still holding at the time
    const swept = vrMultiplayer.subscribe(() => { soon ??= setTimeout(() => { soon = null; tidy() }, 1500) })
    assault.forget(GRACE, performance.now()); fate.health = 100; const { current: s } = x
    return () => { vrMultiplayer.onPlay.delete(hear); swept(); clearInterval(later); if (soon) clearTimeout(soon); fate.end = () => false; headClock.stop(); headClock.black = 0; limbs.outUntil = 0; limbs.quarry = false; limbs.theirs[0] = limbs.theirs[1] = false; robbed.clear(); s.grabs = [null, null] }
  }, [map, ground, v, assault])

  const upstairs = () => isUpstairs(v.eyes.x, v.eyes.y - 0.85, v.eyes.z)
  /** Whichever arm or leg of one of them is nearest to a hand */
  const reach = (at: Vector3): Quarry | null => {
    let best: Quarry | null = null, close = FEEL.limbs.grabsTheirs
    if (map === 'cargo') for (const m of whole(upstairs())) joints[m.kind]?.forEach(({ a, b }, limb) => { if (robbed.has(m.kind, m.life, limb)) return; const far = between(at, a, b); if (far < close) { close = far; best = { kind: m.kind, limb } } })
    return best
  }
  /** The same, for somebody with only the middle of a screen to point with. Looking down at it is asking for a leg. */
  const facing = (side: 0 | 1 | null): Quarry | null => {
    let best: Quarry | null = null, near = 2.5
    if (map === 'cargo') for (const m of whole(upstairs())) {
      const away = v.w.set(m.x - v.eyes.x, 0, m.z - v.eyes.z), far = away.length(), flat = Math.hypot(v.aim.x, v.aim.z) || 1; if (far > near || far > 0.5 && (away.x * v.aim.x + away.z * v.aim.z) / far / flat < 0.8) continue
      // Its left is on this side of the screen, and one that is not there any more is no reason not to have the other
      const low = v.aim.y < -0.22 ? 2 : 0, first = side === null ? 0 : 1 - side, left = [low + first, low + 1 - first, 2 - low + first, 3 - low - first].find(limb => limb < m.limbs && !robbed.has(m.kind, m.life, limb)); if (left !== undefined) { near = far; best = { kind: m.kind, limb: left } }
    }
    return best
  }
  /** Where the top of that one is, to pull against, for as long as it is there */
  const root = ({ kind, limb }: Quarry, out: Vector3) => { const m = whole(isNut(kind)).find(m => m.kind === kind), at = joints[kind]?.[limb]?.a; return m && at && !robbed.has(kind, m.life, limb) ? out.copy(at) : null }
  /** One frame of a pull. Says when it is over, one way or the other. */
  const tug = (g: Grab, hand: 0 | 1, now: number, inside: boolean, dt: number) => {
    const at = root(g, v.at), held = limbs.hands[hand], m = whole(isNut(g.kind)).find(m => m.kind === g.kind); if (!at || !m) return true
    const far = inside ? v.w.copy(held).sub(at).sub(g.from).length() : FEEL.limbs.armPull
    if (inside && far < FEEL.limbs.armPull * 0.4 && g.far < 0.2) g.since = now // Only holding on to it
    g.far = Math.min(1, far / FEEL.limbs.armPull, (now - g.since) / 1000 / YANK)
    const meat = !isNut(g.kind), way = v.w.copy(held).sub(at).normalize(); if (meat) strainGore(at, way, g.far, dt)
    if (g.far > g.creak + 0.16) { g.creak = g.far; if (meat) ripsMore(at, way, g.far); playStrainSound(0.4 + g.far * 0.5); playCreakSound(g.far * 0.4); buzz(SIDES[hand], 0.3 + g.far * 0.6, 80) }
    if ((inside ? held : v.eyes).distanceTo(at) > 3.4) return true
    wrench.kind = g.kind; wrench.limb = g.limb; wrench.k = g.far; wrench.to.copy(held)
    // With nothing to pull back with but a key, it is the rest of them that leans back
    if (!inside) wrench.to.addScaledVector(v.aim, -0.12 * g.far)
    if (g.far < 1) return false
    // It goes the way it was being pulled, with the hand of it still in this one, and however long it has got it is about to find out how long it is
    const aim = wrench.to.clone().sub(at).normalize(), turn = new Quaternion().setFromUnitVectors(v.seat.set(0, 0, 1), aim)
    if (ripOff(g.kind, m.life, g.limb, wrench.to.clone().addScaledVector(aim, -PALM), turn, hand)) {
      if (isNut(g.kind)) { sheared(at.clone(), aim); nightShift.hit(g.kind, Math.min(WRECKS, NUT_FACTS[g.kind].health * 0.4)); jolt(0.6); buzz('both', 1, 300); return true }
      say('off', at.clone(), aim); if (cargoRun.hold) cargoRun.struggles += 99
      cargoRun.hitMonster(g.kind, MONSTERS[g.kind].counted ? 1 : 10, v.eyes.x, v.eyes.z, { shove: 1.6 }); jolt(0.6); buzz('both', 1, 300)
    }
    return true
  }
  /** A monster having one of its own off. Any of them can, and nobody else can do it for them. */
  const shed = (side: 0 | 1, now: number) => {
    const beast = mallRun.shape, spec = beast && ARM_OF[beast]; if (!beast || mallRun.lacks(side)) return
    const at = mallRun.fists[side].clone(), aim = new Vector3(side ? 1 : -1, 0.3, 0).applyAxisAngle(UP, yawIn(v.turn)), kind = spec?.sides.includes(side) ? spec.kind : 'longarm'; mallRun.gone[side] = now + REGROWS
    spareArm(kind, at, v.turn, aim.clone().multiplyScalar(1.6).addScaledVector(v.aim, 1.4).setY(1.8), HIDE[beast], beastCut(beast, side)); say('off', at, aim); playSnarlSound(0.9); playHurtSound(); jolt(0.9); buzz(SIDES[side], 1, 420)
    toast('That was your own arm.', { description: 'There will be another one along in a bit. Anybody can wear that one in the meantime.', duration: 3000 })
  }

  useFrame(({ gl, camera }, delta) => {
    const s = x.current, now = performance.now(), dt = Math.min(delta, 0.05), inside = gl.xr.isPresenting
    eyesOf(camera, v.eyes); bodyLook(camera, v.turn); v.aim.set(0, 0, -1).applyQuaternion(v.turn)
    // ---- The clock. It does not care whether anybody has the menu open, or how many frames they are getting.
    const beat = headClock.step(Math.min(delta, 1), !!limbs.head && limbs.here)
    if (beat === 'beat') { headClock.pulse = 1; playHeartSound(0.55 + headClock.gone * 0.45); playTickSound(0.5 + headClock.gone * 0.5); buzz('both', 0.35 + headClock.gone * 0.65, 60) }
    if (beat === 'out') fate.end(limbs.by || 'Your own two hands', 'burst', UP)
    if (!limbs.head) limbs.by = ''
    // ---- In bits, and then not
    if (limbs.outUntil) {
      headClock.black = Math.min(1, Math.max(0, 1 - (limbs.outUntil - now - 350) / 700))
      if (now > limbs.outUntil) { limbs.outUntil = 0; back.current(); blink(); assault.forget(GRACE, now); limbs.changed() }
    } else headClock.black = Math.max(0, headClock.black - dt * 2.4)
    if (fate.health < 100 && now - fate.hurtAt > 4000) fate.health = Math.min(100, fate.health + dt * 14)
    // ---- A monster, at one of its own. The other one has to be there to do it.
    const beastly = active && map !== 'colossal' && map !== 'lastcall' && !!mallRun.shape && !mallRun.burstUntil && !limbs.outUntil && !mallRun.lacks(0) && !mallRun.lacks(1)
    if (!beastly) { s.own = null; if (mallRun.shape) s.held = 0 } else {
      const size = mallRun.size, yaw = yawIn(v.turn), seat = (side: 0 | 1) => v.seat.set((side ? 0.42 : -0.42) * size, -0.42 * size, 0.06).applyAxisAngle(UP, yaw).add(v.eyes)
      const grip = (h: 0 | 1) => (controllers.find(c => c.visible && (c.userData.inputSource as XRInputSource | undefined)?.handedness === SIDES[h])?.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[1]?.value ?? 0
      const strain = (k: number, side: 0 | 1) => { strainGore(seat(side), UP, k, dt); if (k > s.creak + 0.2) { s.creak = k; ripsMore(v.seat, UP, k); playStrainSound(0.5 + k * 0.5); playCreakSound(0.3 + k * 0.4); buzz(SIDES[side], 0.3 + k * 0.6, 80); jolt(k * 0.15) } }
      if (inside) for (const h of [0, 1] as const) {
        const other = h ? 0 : 1, shut = grip(h) > (s.shut[h] ? 0.4 : 0.65), fresh = shut && !s.shut[h]; s.shut[h] = shut
        // By the shoulder, or anywhere down it as far as the elbow, with nobody in that hand already
        if (fresh && !s.own && !mallRun.busy[h] && between(mallRun.fists[h], seat(other), v.w.copy(v.seat).lerp(mallRun.fists[other], 0.55)) < 0.2 * size) { s.own = new Pull(other, h, mallRun.fists[h], v.seat); s.creak = 0; buzz(SIDES[h], 0.5, 60) }
        if (s.own?.hand !== h) continue
        if (!shut) { s.own = null; continue }
        if (s.own.step(dt, s.own.far(mallRun.fists[h], seat(other), yaw) / size)) { s.own = null; shed(other, now); break } else strain(s.own.strain, other)
      } else {
        const down = KEYS.find(([key]) => keys.current.has(key))
        if (!down) { s.held = 0; s.creak = 0 } else if (s.held >= 0) { s.held += dt; strain(s.held / FEEL.limbs.keyPull, down[1]); if (s.held > FEEL.limbs.keyPull) { s.held = -9; shed(down[1], now) } }
      }
    }
    // ---- And this one pulling at something else
    wrench.kind = null
    limbs.theirs[0] = limbs.theirs[1] = false; const able = active && map === 'cargo' && limbs.here && !limbs.outUntil && !limbs.head && !limbs.crawl && !carts.mine && !cargoRun.dying && cargoRun.locker < 0 // Something having hold of them is no reason not to. It is the best chance they are going to get at its arm.
    if (!able) { s.grabs = [null, null]; limbs.quarry = false; if (!beastly) s.shut = [true, true]; return }
    const start = (h: 0 | 1, got: Quarry) => { const at = root(got, v.at); if (at) { s.grabs[h] = { ...got, from: limbs.hands[h].clone().sub(at), since: now, far: 0, creak: 0 }; playGrabSound(true); buzz(SIDES[h], 0.6, 90) } }
    if (inside) {
      limbs.quarry = false
      for (const h of [0, 1] as const) {
        const index = controllers.findIndex(c => c.visible && (c.userData.inputSource as XRInputSource | undefined)?.handedness === SIDES[h]), grip = (controllers[index]?.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[1]?.value ?? 0, shut = grip > (s.shut[h] ? 0.4 : 0.65), fresh = shut && !s.shut[h]; s.shut[h] = shut
        if (!shut || !limbs.arms[h]) { s.grabs[h] = null; continue }
        if (fresh && !limbs.pulling[h] && !holding(h) && !blocked(index)) { const got = reach(limbs.hands[h]); if (got) start(h, got) }
        const g = s.grabs[h]; if (!g) continue
        limbs.theirs[h] = limbs.pulling[h] = true; if (tug(g, h, now, true, dt)) s.grabs[h] = null
      }
    } else {
      const down = KEYS.find(([key]) => keys.current.has(key)), h = limbs.flat, got = facing(down?.[1] ?? null), other = h ? 0 : 1; if (s.grabs[other]) { s.grabs[h] ??= s.grabs[other]; s.grabs[other] = null } // It had the arm they were doing it with. There is another one.
      limbs.quarry = !!got || !!s.grabs[h]
      if (!down) { s.grabs[h] = null; s.pressed = '' } else if (!s.grabs[h] && s.pressed !== down[0] && got) { s.pressed = down[0]; letGo(h); start(h, got) }
      const g = s.grabs[h]; if (g) { limbs.theirs[h] = limbs.pulling[h] = true; if (tug(g, h, now, false, dt)) s.grabs[h] = null }
    }
  })
  return <><LostHue map={map} /><HeadTimer /></>
}
const UP = new Vector3(0, 1, 0), along = new Vector3(), off = new Vector3()
/** How far a place is from the line between two others */
const between = (at: Vector3, a: Vector3, b: Vector3) => { along.copy(b).sub(a); off.copy(at).sub(a); const k = Math.max(0, Math.min(1, off.dot(along) / (along.lengthSq() || 1))); return off.addScaledVector(along, -k).length() }
