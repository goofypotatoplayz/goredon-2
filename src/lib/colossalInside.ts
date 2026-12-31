import type { Vector3 } from 'three'
import type { Prompt } from './cargoRun'
import { colossal } from './colossal'
import { vac } from './colossalAll'
import { game } from './colossalGame'
import { afloat, LACE, stomach, TEETH } from './colossalGut'
import { jaws } from './colossalJaw'
import { atFlap, FLAP } from './colossalRoomba'

/**
 * WHAT THERE IS TO DO ABOUT IT, once somebody small is inside of something: teeth to pull at, a bootlace to climb, a car that still goes,
 * and a flap with a hinge. Asked once a frame, before anything else in there gets a look in. Places are in the metres of whoever is in there.
 */
export interface Doing { vr: boolean; eye: Vector3; feet: Vector3; /** Which hands are shut, and which have only just been */ shut: readonly [boolean, boolean]; caught: readonly [boolean, boolean]; /** F, or a face button: just now, and still down */ press: boolean; held: boolean; /** Forwards and back, however they are asking */ go: number; say: (what: Prompt, at?: Vector3) => void }
/** Where each hand took hold of a tooth, and whether that was one of the top ones */
const latch: (null | { from: number; up: boolean })[] = [null, null]
/** Metres of pulling before a hand is doing all it can */
export const HEAVES = 0.2
const toothed = (at: Vector3) => Math.abs(at.x - TEETH.at.x) < 1.4 && Math.abs(at.z - TEETH.z) < 0.85 && Math.abs(at.y - TEETH.y) < TEETH.row + TEETH.opens + 0.4
const note = (vr: boolean, grip: string, key: string, text: string): Prompt => ({ button: vr ? 'grip' : 'key', key: vr ? grip : key, text })
/** True if that is all they can be thinking about */
export function insides({ vr, eye, feet, shut, caught, press, held, go, say }: Doing): boolean {
  const { gut: g, hands, K } = colossal; game.climbs = game.pulls = 0; vac.prying = false; if (!g || g.ends || g.chest) { latch[0] = latch[1] = null; return !!g?.ends }
  const hand = (h: 0 | 1) => hands[h].at.clone().multiplyScalar(K), spot = eye.clone()
  if (vac.inside) {
    if (!atFlap(feet)) return true
    say(note(vr, 'GRIP', 'F', vac.pry > 0.1 ? 'it is coming. Do not let go' : vr ? 'hold on to the flap, over your head' : 'and hold it, to get the flap open'), spot.set(FLAP.x, FLAP.y - 0.35, FLAP.z).divideScalar(K))
    vac.prying = vr ? ([0, 1] as const).some(h => shut[h] && hand(h).y > eye.y - 0.2) : held; return true
  }
  const { way } = g
  if (way && !way.up) {
    if (way.wait <= 0) { latch[0] = latch[1] = null; return true }
    if (vr) for (const h of [0, 1] as const) { if (!shut[h]) { latch[h] = null; continue } const at = hand(h); if (!latch[h] && toothed(at)) latch[h] = { from: at.y, up: at.y >= TEETH.y }; const one = latch[h]; if (one) game.pulls += Math.min(0.75, Math.max(0.12, (at.y - one.from) * (one.up ? 1 : -1) / HEAVES)) } else if (held) game.pulls = 1
    game.pulls = Math.min(1, game.pulls); const open = jaws.open(g.who)
    say(note(vr, 'GRIP', 'F', open > 0.55 ? 'nearly. Do not let go' : game.pulls ? 'keep pulling' : vr ? 'the teeth. One hand up, one hand down' : 'and hold it, to pull the teeth apart'), spot.copy(TEETH.at).setY(TEETH.y + 0.1).setZ(TEETH.z - 0.35).divideScalar(K)); return true
  }
  if (way) {
    const car = way.car !== undefined; if (press) { g.way = null; colossal.out = { at: null, going: eye.clone().set(0, 0, 0) }; return true }
    if (car || !vr) game.climbs = Math.max(-1, Math.min(1, go)); else for (const h of [0, 1] as const) if (shut[h]) game.climbs = Math.max(-1, Math.min(1, game.climbs - hands[h].going.y * K / LACE.climbs))
    say(note(vr && !car, car && vr ? 'STICK' : 'GRIP', 'W', car ? 'and do not let up. It is all uphill' : vr ? 'hand over hand. It is a long way' : 'to climb. F lets go')); return true
  }
  // ---- In the bag, with everything else
  const car = game.salvage(eye, 2.1, afloat); if (car) { say(note(vr, 'GRIP', 'F', 'to get in. It still goes, and up is that way'), car.at.setY(car.at.y + 0.9).divideScalar(K)); if (press || caught[0] || caught[1]) { game.ascend(car.ride); return true } return false }
  if (Math.hypot(eye.x - LACE.x, eye.z - LACE.z) > LACE.near * 1.3) return false; const under = LACE.low - eye.y; if (under > LACE.near) { if (under < 3.2) say(note(vr, '!', '!', 'A bootlace. It is out of reach, and the tide is coming in'), spot.set(LACE.x, LACE.low, LACE.z).divideScalar(K)); return false }
  say(note(vr, 'GRIP', 'F', 'to climb the bootlace'), spot.set(LACE.x, Math.max(LACE.low, eye.y), LACE.z).divideScalar(K)); if (press || ([0, 1] as const).some(h => caught[h] && Math.hypot(hand(h).x - LACE.x, hand(h).z - LACE.z) < 0.6)) { game.ascend(); return true } return false
}
/** Where their head belongs, on the way down, on the way up, or behind the teeth. How quickly it gets there, a second. */
export function heldAt(out: Vector3): number { const way = colossal.gut?.way; if (!way) return 0; if (!way.up && way.wait > 0) { out.copy(TEETH.at); return 5 } stomach.middle(way.along, out); return way.up ? 7 : Infinity }
