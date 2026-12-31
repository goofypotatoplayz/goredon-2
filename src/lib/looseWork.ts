import { Euler, Quaternion, Vector3 } from 'three'
import { bobLook } from './bob'
import { beating } from './beating'
import { isTorn, tear, type Maul, type Triple } from './btm'
import type { Part } from './duel'
import { burst, smoke, sparks } from './burstsOf'
import { blood } from './blood'
import { jolt } from './cameraFeel'
import { carts } from './carts'
import { from, playBoomSound, playFleshHitSound, playSnapSound, playZapSound } from './gameSounds'
import { buzz } from './haptics'
import { BLAST, explodes, isClutter, loose, newId, thrown, throwOf, type Thing } from './loose'
import { mallRun } from './mallRun'
import { vrMultiplayer } from './multiplayer'
import { brief, briefTurn, type Grip, type ThingNews } from './playNews'

/** Everything this player does to what is lying about, told to everybody else as it is done */
const v = new Vector3(), w = new Vector3(), NOWHERE: [number, number, number] = [0, 0, 0]
/** Puts something new into the world */
export function put(news: ThingNews): Thing { const thing = loose.add(news); thing.mine = true; vrMultiplayer.play({ kind: 'add', things: [news] }); return thing }
export const yawOf = (turn: Quaternion) => new Euler().setFromQuaternion(turn, 'YXZ').y
const upright = (yaw: number) => briefTurn(new Quaternion().setFromAxisAngle(v.set(0, 1, 0), yaw))
/** What is left of this player, where they were standing. Anybody can pick it up by the chest. */
export function layOut(head: Vector3, turn: Quaternion, going: Vector3, { torn = 0, burnt = false, raw = 0 } = {}) {
  const me = vrMultiplayer.players.get(vrMultiplayer.localId)
  put({ id: newId(vrMultiplayer.localId), kind: 'body', at: brief(w.copy(head).setY(head.y - 0.42)), turn: upright(yawOf(turn)), going: brief(going.clampLength(0, 14)), spin: [Math.random() - 0.5, (Math.random() - 0.5) * 2, Math.random() - 0.5], colour: me?.color ?? '#05cdff', ...(me?.outfit && me.outfit !== 'none' && { outfit: me.outfit }), ...(torn && { torn }), ...(burnt && { burnt }), ...(raw && { raw }) })
}

/** Somebody's head, with nobody on the end of it. Rolls, and can be carried about like anything else. */
export function dropHead(at: Vector3, going: Vector3, colour: string, turn: Quaternion) {
  put({ id: newId(vrMultiplayer.localId), kind: 'head', at: brief(at), turn: briefTurn(turn), going: brief(going.clampLength(0, 12)), spin: [(Math.random() - 0.5) * 14, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 14], colour })
}
export const isDummy = (id: string) => loose.things.get(id)?.kind === 'gordon'
/** Seconds of wires each of them has had */
const cooking = new Map<string, { since: number; last: number }>()
/** Knocks something over, or throws it */
export function knock(thing: Thing, going: Vector3, change: Partial<ThingNews> = {}) { thing.mine = true; put({ ...thing.news(), going: brief(going.clampLength(0, 30)), spin: [(Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4], ...change }); thing.mine = true }
/** Whatever a monster's game would have told a player, done to a Gordon instead. Nobody is asking him. */
export function hurtDummy(id: string, act: Maul['act'], by: Vector3) {
  const t = loose.things.get(id); if (!t || t.held && act !== 'wire') return
  const now = performance.now(), away = v.copy(t.at).sub(by).setY(0).normalize().clone(), loud = Math.max(0, 1 - t.at.distanceTo(by) / 34)
  if (act === 'wire') {
    const was = cooking.get(id), on = was && now - was.last < 420 ? was : { since: now, last: now }; on.last = now; cooking.set(id, on)
    if (now - on.since < 1500 || t.burnt) return
    cooking.delete(id); from(t.at, () => playZapSound(loud)); sparks(t.at, w.set(0, 1, 0), 40, 5); smoke(t.at, w.set(0, 1, 0), { many: 12, size: 0.2, grows: 1, life: 3, colour: [0.1, 0.1, 0.1], alpha: 0.5, wide: 0.3 })
    return knock(t, away.multiplyScalar(1.6).setY(1.6), { burnt: true })
  }
  if (now - t.downAt < 400 && act !== 'crush') return
  if (act === 'blast') { blood.burst(t.at, 60, 5.5, 0.024); blood.spray(t.at, away, { count: 50, speed: 9, spread: 0.45, size: 0.022 }); from(t.at, () => playFleshHitSound(loud)); return knock(t, away.multiplyScalar(10).setY(3.6)) }
  if (act === 'crush') { blood.burst(t.at, 90, 6, 0.026); from(t.at, () => playFleshHitSound(loud)); return knock(t, away.multiplyScalar(9).setY(5), { torn: tear(tear(tear(t.torn, 'head'), 'left-arm'), 'right-arm') }) }
  if (act === 'melt') { smoke(t.at, w.set(0, 1, 0), { many: 14, size: 0.24, grows: 1.1, colour: [0.3, 0.1, 0.06], alpha: 0.5 }); from(t.at, () => playFleshHitSound(loud)); return knock(t, away.multiplyScalar(0.6), { burnt: true }) }
  if (act === 'saw') { blood.burst(t.at, 80, 5.5, 0.024); blood.spray(t.at, w.set(0, 1, 0), { count: 60, speed: 6, spread: 0.7, size: 0.02 }); from(t.at, () => playFleshHitSound(loud)); return knock(t, away.multiplyScalar(4).setY(3.6), { torn: tear(tear(t.torn, 'head'), 'left-arm') }) }
  if (act === 'rip') {
    if (isTorn(t.torn, 'head')) return
    const neck = t.at.clone(); neck.y += 0.45; blood.burst(neck, 70, 5, 0.024); blood.spray(neck, w.set(0, 1, 0), { count: 90, speed: 6, spread: 0.3, size: 0.02 }); from(t.at, () => { playSnapSound(loud); playFleshHitSound(loud) })
    dropHead(neck, away.clone().multiplyScalar(-4.5).setY(3.2), bobLook(id).colour, t.turn); return knock(t, away.multiplyScalar(1.4).setY(0.6), { torn: tear(t.torn, 'head') })
  }
  if (act === 'snap') { blood.burst(t.at, 60, 5, 0.024); from(t.at, () => playFleshHitSound(loud)); return knock(t, away.multiplyScalar(5).setY(4), { torn: tear(t.torn, 'head') }) }
}
/** A fist into a Bob, and it shows. He goes over, unless whoever hit him has him by the shirt. */
export function beatDummy(id: string, part: Part, at: Triple | null, by: Vector3, hard: number) {
  const t = loose.things.get(id); if (!t) return
  if (at) { beating.hit(id, part, at, hard, performance.now()); vrMultiplayer.play({ kind: 'beaten', id, part, at, hard }) }
  t.walker?.frighten?.(by); if (!t.held && performance.now() - t.downAt > 300) knock(t, v.copy(t.at).sub(by).setY(0).normalize().multiplyScalar(2 + 3 * hard).setY(1.2 + hard).clone())
}
/** Something comes off a Bob in somebody's hand. He stays wherever the other hand has him. */
export function maimDummy(id: string, limb: 'left-arm' | 'right-arm' | 'head', at: Vector3, aim: Vector3, hand: 0 | 1) {
  const t = loose.things.get(id); if (!t || isTorn(t.torn, limb)) return null
  const play = { kind: 'maim' as const, id, torn: tear(t.torn, limb), limb, at: brief(at), aim: brief(aim), hand }; loose.hear(vrMultiplayer.localId, play); vrMultiplayer.play(play); return play
}
/** One bullet into a Bob, wherever on him it went in. He keeps whatever was not in the way. */
export function shootDummy(id: string, at: Vector3, aim: Vector3, hard = 1) {
  const t = loose.things.get(id); if (!t || t.kind !== 'gordon') return
  const high = at.y - t.at.y, side = v.copy(at).sub(t.at).dot(w.set(1, 0, 0).applyQuaternion(t.turn)), part = high > 0.32 ? 'head' : side < -0.12 ? 'left-arm' : side > 0.12 ? 'right-arm' : null
  blood.spray(at, w.copy(aim).negate().setY(0.35), { count: 24, speed: 3.4, spread: 0.5, size: 0.016 }); from(at, () => playFleshHitSound(0.7)); t.walker?.frighten?.(at)
  if (!t.up && !part) return
  if (part) blood.burst(at, 24, 4, 0.02)
  if (!t.held) knock(t, aim.clone().multiplyScalar(2.4 * hard).setY(1.2 + hard * 0.5), part ? { torn: tear(t.torn, part) } : {})
}
/** Buckshot and barrels */
export function shotThings(at: Vector3, aim: Vector3, reach: number, /** How much wider it gets a metre */ spreads = 0.06) {
  for (const t of [...loose.things.values()]) {
    if (t.kind === 'gordon' || isClutter(t.id) && t.kind === 'body') continue
    const along = v.copy(t.at).sub(at).dot(aim); if (along < 0 || along > reach || v.addScaledVector(aim, -along).length() > 0.35 + along * spreads) continue
    if (explodes(t.kind)) goOff(t); else if (!t.held) knock(t, w.copy(aim).multiplyScalar(7 / t.sort.heavy + 2).setY(2.4).clone())
  }
}
/** What this player's own game does when something goes off near them. Nothing at all, outside the sandbox. */
export const onBoom = new Set<(at: Vector3) => void>()
const blowUp = (at: Vector3, mine: boolean) => {
  burst(at); const me = vrMultiplayer.players.get(vrMultiplayer.localId), metres = me ? v.set(...me.head.position).distanceTo(at) : 99
  from(at, () => playBoomSound(Math.max(0.05, 1 - metres / 90))); jolt(Math.max(0, 1.2 - metres / 16)); buzz('both', Math.max(0, 1 - metres / 24), 420)
  // Everybody's game throws everything the same way. Whoever set it off says where it all ended up.
  for (const t of [...loose.things.values()]) {
    const near = t.at.distanceTo(at); if (near > BLAST.shoves || near < 0.01 || t.held) continue
    const going = thrown(t.at, at, t.sort.heavy)
    if (t.kind === 'gordon' && near < BLAST.kills) { blood.burst(t.at, 60, 6, 0.026); t.torn = tear(t.torn, near < 1.8 ? 'head' : 'left-arm'); loose.touch() }
    t.fling({ at: brief(t.at), turn: briefTurn(t.turn), going: brief(going), spin: [going.z, 0, -going.x] }); t.mine = mine
    if (mine && explodes(t.kind) && near < 3.6) setTimeout(() => { const still = loose.things.get(t.id); if (still) goOff(still) }, 120 + near * 60)
  }
  onBoom.forEach(hear => hear(at))
}
/** Sets something off, and says so */
export function goOff(t: Thing) { if (!loose.things.has(t.id)) return; const at = t.at.clone(); loose.remove(t.id); vrMultiplayer.play({ kind: 'boom', id: t.id, at: brief(at) }); blowUp(at, true) }
/** Somebody else's has gone off */
export const wentOff = (at: readonly [number, number, number]) => blowUp(new Vector3(...at), false)
/** A blast with nothing in it, for the war */
export const shellLands = (at: Vector3) => blowUp(at, true)
/** Lets go of whatever this player has in that hand. Gives back whether there was anything. */
export function letGo(hand: Grip, going: Vector3 | null = null) {
  const me = vrMultiplayer.localId
  for (const t of loose.things.values()) if (t.held?.who === me && t.held.hand === hand) {
    const how = { at: brief(t.at), turn: briefTurn(t.turn), going: brief((going?.clone() ?? throwOf(t.carried)).clampLength(0, 20 / Math.sqrt(t.sort.heavy))), spin: going ? [Math.random() * 6, Math.random() * 4, Math.random() * 6] as [number, number, number] : NOWHERE }
    t.fling(how); t.mine = true; t.live = true; vrMultiplayer.play({ kind: 'drop', id: t.id, rest: false, ...how }); return t
  }
  return null
}
export function pickUp(t: Thing, hand: Grip) { loose.hear(vrMultiplayer.localId, { kind: 'grab', id: t.id, hand }); t.mine = true; vrMultiplayer.play({ kind: 'grab', id: t.id, hand }) }
/** Asked several times a frame, so it looks and does not make a list */
export function holding(hand: Grip): Thing | null { for (const t of loose.things.values()) if (t.held?.who === vrMultiplayer.localId && t.held.hand === hand) return t; return null }
/** Whether it is a hand with anything better to do */
export const handBusy = (hand: 0 | 1) => mallRun.busy[hand] || !!carts.lifting(hand)
