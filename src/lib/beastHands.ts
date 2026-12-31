import { MathUtils, Quaternion, Vector3 } from 'three'
import { PLANS } from './beastShapes'
import { WIRE_REACH } from './btm'
import { jolt } from './cameraFeel'
import { from, playBuckshotSound, playChainsawSound, playSawStartSound, playSawStopSound, playScrapeSound, playBuzzSound, playDrySound, playGrabSound, playRackBackSound, playRackHomeSound, playZapSound, playTwirlSound, playCockSound, playSixSound, playDrumOutSound, playEmptiesSound, playDrumHomeSound } from './gameSounds'
import { MUZZLE } from './gunner'
import { sparks } from './burstsOf'
import { buzz } from './haptics'
import { mallRun } from './mallRun'
import { vrMultiplayer } from './multiplayer'
import { SIX_MUZZLE } from './outlaw'
import { cornersOf, ROUNDS, SHOOT, type Leg } from './sixgun'
import { brief, type Play } from './playNews'
import { PUMP } from './shotgun'
import { BLADE, LIVE, type Contact } from './runner'

/**
 * What Gunner, The Gantry and The Outlaw do with their hands. It is the same in a lobby, in BTM and in the sandbox. What comes of it is not:
 * nobody gets hurt anywhere they have not been told they might be.
 */
export type Fx = Extract<Play, { kind: 'fx' }>
const watching = new Set<(fx: Fx) => void>()
/** Whatever draws flashes and sparks listens here for this player's own */
export const onFx = (listener: (fx: Fx) => void) => { watching.add(listener); return () => { watching.delete(listener) } }
const show = (what: Fx['what'], at: Vector3, aim: Vector3) => { const fx: Fx = { kind: 'fx', what, at: brief(at), aim: brief(aim) }; watching.forEach(w => w(fx)); vrMultiplayer.play(fx) }

/** How long a metre of the gun is, on somebody this many times a player's size who ought to be `full` */
export const gunLong = (size: number, full: number) => 1.5 * PLANS.gunner.scale * size / full
const local = new Vector3(), pump = new Vector3(), muzzle = new Vector3(), aim = new Vector3(), back = new Quaternion()
export const muzzleOf = (at: Vector3, turn: Quaternion, long: number, out: Vector3) => out.set(...MUZZLE).multiplyScalar(long).applyQuaternion(turn).add(at)
/** Milliseconds a flat screen takes to rack it, there and back */
const FLAT_RACK = 620
const s = { asked: false, whirred: 0, pulled: false, racked: 0, near: false, buzzed: [0, 0], latched: [0, 0], sparked: [0, 0] }

/** `hand` is the left one, where there is one to track. Gives back true if it went off. */
export function workGun({ at, turn, long, hand, grip, trigger, rack, now, dt, lethal }: { at: Vector3; turn: Quaternion; long: number; hand: Vector3 | null; grip: boolean; trigger: boolean; /** The key a flat screen has instead of a left hand */ rack: boolean; now: number; dt: number; /** It has shells in it. In a lobby it only ever clicks. */ lethal: boolean }): boolean {
  const gun = mallRun.gun
  mallRun.kick = MathUtils.damp(mallRun.kick, 0, 7, dt)
  let news = null as ReturnType<typeof gun.move>
  if (hand) {
    local.copy(hand).sub(at).applyQuaternion(back.copy(turn).invert()).divideScalar(long); pump.copy(PUMP.at); pump.z += gun.slide * PUMP.travel
    s.near = local.distanceTo(pump) < PUMP.grab
    if (!grip) { if (gun.gripped) { gun.letGo(); playGrabSound(false) } } else if (!gun.gripped && s.near) { gun.grip(local.z); playGrabSound(true); buzz('left', 0.6, 60) }
    if (gun.gripped) news = gun.pull(local.z)
  } else {
    if (rack && !s.racked) { s.racked = now; gun.grip(0) }
    if (s.racked) { const t = (now - s.racked) / FLAT_RACK; news = gun.move(t < 0.5 ? Math.min(1, t * 2.4) : Math.max(0, 1 - (t - 0.5) * 2.4)); if (t > 1) { s.racked = 0; gun.letGo() } }
  }
  if (news) { (news === 'open' ? playRackBackSound : playRackHomeSound)(0.95); buzz('both', news === 'open' ? 0.6 : 0.9, news === 'open' ? 70 : 110); jolt(0.06); show(news === 'open' ? 'open' : 'home', at, aim.set(0, 0, -1).applyQuaternion(turn)) }
  const fresh = trigger && !s.pulled; s.pulled = trigger
  if (!fresh) return false
  muzzleOf(at, turn, long, muzzle); aim.set(0, 0, -1).applyQuaternion(turn)
  if (lethal && gun.fire(now, mallRun.free) === 'bang') { playBuckshotSound(1); jolt(1); buzz('right', 1, 320); buzz('left', 0.6, 180); mallRun.kick = 1; show('blast', muzzle, aim); return true }
  playDrySound(0.8); buzz('right', 0.4, 40); show('dry', muzzle, aim)
  return false
}

/**
 * One of The Gantry's hands. While its trigger is held it splits down the middle, and the wires go for the nearest of `near`.
 * They stay on whoever that is for as long as they are kept close. Gives back who they are on.
 */
export function workWires(i: 0 | 1, { at, aim, held, now, dt, near }: { at: Vector3; aim: Vector3; held: boolean; now: number; dt: number; /** Whoever could be got at from here */ near: () => readonly { id: string; chest: Vector3 }[] }): string | null {
  const arm = mallRun.coil[i], side = i ? 'right' : 'left', was = arm.prey
  arm.wound = MathUtils.damp(arm.wound, held ? 1 : 0, held ? 11 : 8, dt); if (arm.wound < 0.01) arm.wound = 0
  let on: { id: string; chest: Vector3 } | null = null
  if (held && arm.wound > 0.6) {
    let least = Infinity
    for (const one of near()) {
      local.copy(one.chest).sub(at); const metres = local.length(), ahead = local.normalize().dot(aim)
      // Whoever they are already on is worth going a little further for, and anybody close enough is in front of it
      const mine = one.id === was, reach = WIRE_REACH * (mine ? 1.12 : 1); if (metres > reach || !mine && metres > 1.2 && ahead < 0.45) continue
      const worth = metres * (1.6 - ahead * 0.6) - (mine ? 3 : 0); if (worth < least) { least = worth; on = one } }
  }
  if (on) {
    if (!was) { playZapSound(0.9); jolt(0.3); buzz(side, 1, 200); arm.at.copy(at) }
    arm.state = 'reeling'; arm.prey = on.id; arm.at.lerp(on.chest, 1 - Math.exp(-26 * dt)); arm.aim.copy(on.chest).sub(at).normalize()
  } else { if (was) buzz(side, 0.4, 80); arm.state = 'home'; arm.prey = null; arm.at.copy(at) }
  if (arm.wound > 0.5 && now - s.buzzed[i] > 260) { s.buzzed[i] = now; playBuzzSound(on ? 0.95 : 0.34); buzz(side, on ? 0.75 : 0.25, 120) }
  if (arm.wound > 0.5 && !on && now - s.sparked[i] > 420) { s.sparked[i] = now; show('sparks', at, aim) }
  return on?.id ?? null
}
/**
 * Subject-09's right arm. For as long as its trigger is held the saw is out and going round. Gives back whether there is anybody
 * it could be going through: it is no use until it is nearly all the way out. Whether it is allowed to is up to whoever asked.
 */
export function workSaw({ at, aim, held, scale, contact, now, dt }: { at: Vector3; aim: Vector3; held: boolean; /** How big it is, next to how big it ought to be */ scale: number; contact?: Contact; now: number; dt: number }): boolean {
  const was = mallRun.saw; mallRun.saw = MathUtils.damp(was, held ? 1 : 0, held ? 9 : 13, dt); if (!held && mallRun.saw < 0.01) mallRun.saw = 0
  if (held !== saw.held) { saw.held = held; if (held) { playSawStartSound(0.9); jolt(0.12); buzz('right', 1, 160) } else if (was > 0.3) { playSawStopSound(0.8); buzz('right', 0.5, 90) } }
  if (mallRun.saw < 0.1) return false
  if (held && now - saw.roared > 250) { saw.roared = now; playChainsawSound(0.45 + mallRun.saw * 0.35) }
  if (held) buzz('right', 0.3 + 0.25 * mallRun.saw, 60)
  const live = held && mallRun.saw > LIVE; if (!live) return false
  // It throws a few anyway. Put it in a wall and it throws all of them.
  if (now - saw.spat > 70) {
    saw.spat = now; let bit = false
    for (let i = 1; i <= 5 && contact && !bit; i++) { const far = BLADE.long * scale * i / 5, normal = contact(muzzle.copy(at).addScaledVector(aim, far)); if (normal) { bit = true; sparks(muzzle, local.copy(normal).addScaledVector(aim, -0.5), 9, 4.5); buzz('right', 0.95, 90); if (now - saw.ground > 170) { saw.ground = now; from({ x: muzzle.x, y: muzzle.y, z: muzzle.z }, () => playScrapeSound(1)) } } }
    if (!bit && Math.random() < 0.6) sparks(muzzle.copy(at).addScaledVector(aim, BLADE.long * scale * (0.25 + Math.random() * 0.7)), local.set(0, 1, 0).addScaledVector(aim, -0.7), 2, 2.2)
  }
  return true
}
const saw = { held: false, roared: 0, spat: 0, ground: 0 }
/** Everything put down */
export function restHands() { s.pulled = s.asked = false; s.racked = 0; saw.held = false; mallRun.saw = 0; mallRun.drag = 1 }
/** How long a metre of the Outlaw's is, the same way */
export const sixLong = (size: number, full: number) => 1.5 * PLANS.outlaw.scale * size / full
export const sixMuzzleOf = (at: Vector3, turn: Quaternion, long: number, out: Vector3) => out.set(...SIX_MUZZLE).multiplyScalar(long).applyQuaternion(turn).add(at)
/**
 * The Outlaw's right arm. Asked once, it goes round on his finger, and then the hammer comes back, and then it goes off: true, on
 * the frame it does. Where that goes is up to whoever asked. With nothing in it he shakes the empties out and puts in six more.
 */
export function workSix({ at, turn, long, pull, load, now, dt }: { at: Vector3; turn: Quaternion; long: number; /** A, or a click */ pull: boolean; load: boolean; now: number; dt: number }): boolean {
  const gun = mallRun.six, fresh = pull && !s.asked; s.asked = pull
  const says = (what: 'twirl' | 'reload' | 'dry') => show(what, sixMuzzleOf(at, turn, long, muzzle), aim.set(0, 0, -1).applyQuaternion(turn))
  const asked = fresh ? gun.pull(now) : load && gun.load(now) ? 'load' as const : null
  if (asked === 'twirl') { playTwirlSound(0.95); says('twirl') } else if (asked) { if (fresh) { playDrySound(0.8); buzz('right', 0.4, 40) } says('reload') }
  const news = gun.step(now, dt)
  if (gun.doing === 'shooting' && !gun.kick && now - s.whirred > 55) { s.whirred = now; buzz('right', 0.28, 45) }
  if (news === 'cock') { playCockSound(0.95); buzz('right', 0.9, 60) } else if (news === 'out') { playDrumOutSound(0.9); buzz('right', 0.6, 70) } else if (news === 'spill') { playEmptiesSound(0.8); buzz('right', 0.35, 160) } else if (news === 'home') { playDrumHomeSound(0.95); buzz('both', 0.9, 90); jolt(0.08) }
  if (news !== 'bang') return false
  if (mallRun.free) gun.left = ROUNDS
  playSixSound(1); jolt(0.85); buzz('right', 1, SHOOT.again - SHOOT.bang - 200); buzz('left', 0.4, 120); return true
}
const flying = new Set<(legs: readonly Leg[]) => void>()
/** Whatever draws them listens here for this player's own */
export const onSlug = (listener: (legs: readonly Leg[]) => void) => { flying.add(listener); return () => { flying.delete(listener) } }
/** It has gone, that way, off all of those. Everybody is told the whole of it at once. */
export function letFly(legs: readonly Leg[]) { flying.forEach(f => f(legs)); vrMultiplayer.play({ kind: 'slug', path: cornersOf(legs) }) }
const LEFT = ['EMPTY', 'ONE LEFT', 'TWO LEFT', 'THREE LEFT', 'FOUR LEFT', 'FIVE LEFT', 'SIX LEFT'] as const
/** What is in it, or what he is doing about it */
export function sixSays(): string { const { doing, left } = mallRun.six; return doing === 'loading' ? 'LOADING' : LEFT[left] }
/** Whether what the screen says about a gun is good news */
export const readied = (says: string) => says === 'LOADED' || says.endsWith(' LEFT') || says.endsWith(' READY')
/** The one thing worth knowing about the gun just now */
export function gunSays(now: number): string {
  const gun = mallRun.gun, cooling = mallRun.free ? 0 : gun.cooling(now)
  return gun.gripped ? '' : gun.chambered ? cooling ? `LOADED. ${Math.ceil(cooling / 1000)}` : 'LOADED' : cooling ? `PUMP IT. ${Math.ceil(cooling / 1000)}` : 'PUMP IT'
}
