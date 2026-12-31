import { Quaternion, Vector3 } from 'three'
import { colossal, colossalHud, type MiniPlay } from './colossal'
import { KINDS } from './colossalBricks'
import { game, VACUUM } from './colossalGame'
import { gut, stomach, type Inside } from './colossalGut'
import type { Moving } from './colossalMoving'
import { atFlap, BIN, binCollide, binContact, binFloor, blownOut, BRUSH, digest, draughtAt, FAN, FLAP, inBrushes, pull, roomba, sucked, vacOut, vacuum, VAC, type VacExit, type VacMode } from './colossalRoomba'
import type { Solid } from './solids'

/**
 * WHO THINKS FOR THE ROOMBA, and what it is like to be on the wrong end of it. One game does the thinking, whichever has the lowest name,
 * and everybody else is told. Whether it has had somebody small is up to their own game, the same as everything else that happens to people.
 */
const MODES: readonly VacMode[] = ['roam', 'back', 'turn', 'sulk'], EVERY = 0.1, v = new Vector3(), w = new Vector3(), TURN = new Quaternion()
/** Metres a second each second at the mouth of it, for somebody small. It is a very cheap one. */
export const SUCKS = 46
export interface VacShow { ate(what: 'brick' | 'person', at: Vector3, own: boolean): void; brushed(): void; fanned(k: number): void; left(how: VacExit, at: Vector3, own: boolean): void; slapped(at: Vector3): void }
const quiet: VacShow = { ate() {}, brushed() {}, fanned() {}, left() {}, slapped() {} }
export const bag: Inside = { contact: binContact, floor: binFloor, collide: (at, going, tall, r, was) => binCollide(at, was ?? at, going, tall, r) }
export const vac = {
  show: quiet, told: 0, /** Seconds of pulling at the flap, and since the brushes last had a go */ pry: 0, brushed: 0, prying: false,
  reset() { roomba.reset(); vac.told = 0; vac.pry = vac.brushed = 0; vac.prying = false },
  get inside() { return colossal.gut?.who === VACUUM },
  solid(moving: Moving) { moving.put('roomba', 'drum', v.copy(roomba.at).setY(VAC.high / 2), roomba.turn(TURN), [VAC.r, VAC.high / 2, VAC.r]) },
  /** A giant has had enough of it. It has had enough of them. */
  swat(at: Vector3, _fast: number, _now: number): boolean { if (roomba.mode === 'sulk' || Math.hypot(at.x - roomba.at.x, at.z - roomba.at.z) > VAC.r + 0.05 || at.y > 0.2) return false; vac.hush(); game.send({ kind: 'vac-hush' }); return true },
  hush() { roomba.mode = 'sulk'; roomba.left = VAC.sulks; roomba.speed = 0; vac.show.slapped(roomba.at.clone()) },
  /** In through the front, along with a hair grip and some of a biscuit */
  enter() {
    colossal.by = colossal.ride = colossal.out = colossal.on = null; colossal.aloft = false; colossal.limp = null; colossal.gut = { who: VACUUM, gone: 0, sores: [0, 0, 0], chest: false, way: null, been: 0, ends: 0, by: 'gone' }; gut.now = bag; vac.pry = 0; vac.brushed = 0.6
    colossalHud.set({ grip: null, ride: null, eaten: null, bin: { pry: 0 } }); colossal.place(new Vector3(...BIN.enter), 0); vac.show.ate('person', roomba.at.clone(), true)
  },
  leave(how: VacExit, now: number) {
    if (!vac.inside) return; const { at, going } = vacOut(how); colossal.gut = null; gut.now = stomach; colossalHud.set({ bin: null }); game.send({ kind: 'mini-out', how, in: VACUUM }); colossal.safe = now + 2500; colossal.out = { at: at.clone().multiplyScalar(colossal.K), going }
    if (how === 'chute') { colossal.aloft = true; game.tumble(going); colossal.lame = now + 5000; colossalHud.set({ lame: true }) } vac.show.left(how, at, true); game.show.say(how)
  },
  hear(from: string, play: MiniPlay) {
    if (play.kind === 'vac') { if (from !== game.eldest()) return; const r = roomba; r.told = { at: new Vector3(play.at[0], 0, play.at[1]), yaw: play.yaw, when: 0 }; r.speed = play.speed; r.mode = MODES[play.mode]; if (play.had > r.had && play.had < r.had + 4) vac.show.ate('brick', roomba.mouth(new Vector3()), false); r.had = play.had; r.bin = play.bin.map(([k, tint]) => ({ kind: KINDS[k], tint })) }
    else if (play.kind === 'vac-hush') { if (!game.players.get(from)?.tiny) vac.hush() }
    else if (play.kind === 'mini-out' && play.in === VACUUM && (play.how === 'flap' || play.how === 'chute')) vac.show.left(play.how, vacOut(play.how).at, false)
  },
  step(dt: number, now: number, me: { head: Vector3; feet: Vector3 }) {
    const r = roomba, { bricks } = colossal
    if (game.eldest() === game.me) {
      r.told = null; const solids: Solid[] = [...bricks.near(r.at.x, r.at.z)]; for (const one of colossal.rides) if (one.gone <= now && one.at.y < VAC.high) solids.push(one.kind === 'plane' ? { x: one.at.x, z: one.at.z, hx: 0.14, hz: 0.52, bottom: 0, top: 0.3, yaw: one.yaw } : { x: one.at.x, z: one.at.z, hx: 0.12, hz: 0.12, bottom: 0, top: 0.2, round: true })
      const after: Vector3[] = [], loose = [...bricks.all.values()].filter(b => !b.set && b.hand === null && b.at.y < 0.16); for (const b of loose) after.push(b.at); for (const p of game.here()) if (p.tiny && !p.gut && !p.cart && !game.grips.has(p.id) && game.headOf(p, v).y < 0.22) after.push(v.clone()); if (colossal.tiny && !colossal.gut && !colossal.ride && !colossal.by && me.feet.y < 0.05 && now > colossal.safe) after.push(me.feet)
      vacuum(dt, solids, after); const gone: string[] = []
      for (const b of loose) { const low = w.copy(b.at).setY(0.02), k = pull(low, v); if (k <= 0 && !sucked(low)) continue; if (sucked(low)) { gone.push(b.id); digest({ kind: b.kind, tint: b.tint }); continue } if (k > 0.08) { if (b.rest) { b.rest = false; b.still = 0 } b.by = game.me; b.told = null; b.going.addScaledVector(v, k * 7 * dt) } }
      if (gone.length) { vac.show.ate('brick', roomba.mouth(new Vector3()), false); game.gone(gone) }
      if ((vac.told += dt) > EVERY && game.here().length) { vac.told = 0; const f = (n: number) => Math.round(n * 1e3) / 1e3; game.send({ kind: 'vac', at: [f(r.at.x), f(r.at.z)], yaw: f(Math.atan2(Math.sin(r.yaw), Math.cos(r.yaw))), speed: f(r.speed), mode: MODES.indexOf(r.mode), had: r.had, bin: r.bin.map(b => [KINDS.indexOf(b.kind), b.tint]) }) }
    } else if (r.told) { const k = Math.min(1, dt * 10); r.at.lerp(r.told.at, k); r.yaw += Math.atan2(Math.sin(r.told.yaw - r.yaw), Math.cos(r.told.yaw - r.yaw)) * k }
    if (!colossal.tiny) return
    // ---- Outside of it, and near enough to be able to hear it properly
    if (!vac.inside) { if (colossal.gut || colossal.by || colossal.ride || now < colossal.safe) return; const k = pull(me.feet, v); if (k > 0) colossal.wind.addScaledVector(v, k * SUCKS * dt); if (sucked(me.feet)) vac.enter(); return }
    // ---- And in there. Somebody ought to have emptied it.
    const g = colossal.gut!, feet = w.copy(me.feet).multiplyScalar(colossal.K); g.been += dt; vac.brushed = Math.max(0, vac.brushed - dt)
    if (inBrushes(feet)) { colossal.wind.z -= 24 * dt; colossal.wind.x += Math.sin(now / 90) * 14 * dt; if (!vac.brushed) { vac.brushed = BRUSH.every; colossal.hits = Math.max(0, colossal.hits - 1); colossal.stung = now; colossalHud.set({ hits: Math.ceil(colossal.hits) }); vac.show.brushed(); if (colossal.hits <= 0) { game.die('swept', roomba.at, now); return } } }
    draughtAt(feet, v); const blows = v.length() / FAN.pulls; if (blows > 0) { colossal.wind.addScaledVector(v, dt); vac.show.fanned(blows) }
    if (g.been > 0.5 && blownOut(feet)) { vac.leave('chute', now); return }
    if (vac.prying && atFlap(feet)) vac.pry += dt; else vac.pry = Math.max(0, vac.pry - dt * 0.7); colossalHud.set({ bin: { pry: Math.round(Math.min(1, vac.pry / FLAP.takes) * 25) / 25 } }); if (vac.pry >= FLAP.takes) vac.leave('flap', now)
  },
}
