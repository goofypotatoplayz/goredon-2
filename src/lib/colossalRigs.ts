import { Vector3 } from 'three'
import { Asking } from './asking'
import { Rigs, type Yard } from './brickRigs'
import { colossal } from './colossal'
import { fight, HARM, trace } from './colossalFight'
import { game, type Also } from './colossalGame'
import { ROOM } from './colossalRoom'
import { pilot } from './rigPilot'
import type { Solid } from './solids'

/** WHAT PEOPLE HAVE BUILT AND THEN SAT IN, in the bedroom. Whoever is driving is a tenth of the size, so everything they hit is ten times as far away. */
const TEN = 10, away = new Vector3()
/** What is about there, in the metres of somebody small. Asked a good many times a frame, about much the same place. */
const ten = new WeakMap<Solid, Solid>(), big = (s: Solid): Solid => { let b = ten.get(s); if (!b) ten.set(s, b = { ...s, x: s.x * TEN, z: s.z * TEN, hx: s.hx * TEN, hz: s.hz * TEN, bottom: s.bottom * TEN, top: s.top * TEN }); return b }
/** A foam dart is as big as they are. It does not cut anybody, but they do go a long way. */
const PUSH = 7
let head = new Vector3()
export const colossalYard: Yard = {
  ground: { scale: TEN, near: (x, z) => colossal.bricks.near(x / TEN, z / TEN).map(big), bounds: { x0: -ROOM.x * TEN, x1: ROOM.x * TEN, z0: -ROOM.z * TEN, z1: ROOM.z * TEN, up: ROOM.up * TEN } },
  get bricks() { return colossal.bricks }, me: () => game.me, others: () => game.here().filter(p => p.tiny), send: (play, to) => game.send(play, to),
  fits: () => colossal.tiny && !colossal.by && !colossal.gut && !colossal.ride && !colossal.limp,
  put(at, going) { colossal.out = { at: at.clone().multiplyScalar(colossal.K), going } },
  kill(_, now) { game.die('boom', head, now) }, blast: (at, size, now) => game.blast(at, size, head, now),
  trace(from, way, far) {
    const { at, who, far: long } = trace(from, way, far); let near = long, hit = who; const stop = at.clone(); for (const p of game.here()) { if (!p.tiny || p.gut) continue; const chest = game.headOf(p, away); chest.y -= 0.04; const t = chest.sub(from).dot(way); if (t < 0.06 || t > near) continue; game.headOf(p, away).y -= 0.04; if (away.distanceTo(new Vector3().copy(from).addScaledVector(way, t)) < 0.055) { near = t; hit = p.id; stop.copy(from).addScaledVector(way, t) } } return { at: stop, ...(hit && { who: hit }) }
  },
  stung(way, now) { if (!colossal.tiny) { fight.harm(HARM.gun, now); return } if (now < colossal.safe || colossal.by || colossal.gut || colossal.ride || rigs.mine) return; colossal.out = { at: null, going: way.clone().multiplyScalar(PUSH).setY(4.4) }; fight.sting(0.5, head, now) },
}
export const rigs = new Rigs(colossalYard)
const asks = new Asking()
export const drivers: Also = {
  reset() { rigs.reset(); pilot.reset(); asks.reset() }, solid: moving => rigs.solid(moving),
  /** The hand is whichever of theirs is nearest: this is only told where, and how fast */
  swat(at, fast, now) { const { hands } = colossal, hand = hands[0].at.distanceToSquared(at) < hands[1].at.distanceToSquared(at) ? hands[0] : hands[1]; return !colossal.tiny && rigs.slap(at, hand.going.lengthSq() > 0.1 ? hand.going.clone() : new Vector3(0, fast, 0), now) },
  hear(from, play, now) { if (play.kind === 'bricks-please') { if (game.eldest(from) === game.me) rigs.greet(from) } else if (play.kind === 'bricks') rigs.keep(from, play.list.map(b => b.id)); else rigs.hear(from, play, now) },
  step(dt, now, me) { head = me.head; if (asks.due(now, game.here().length > 0)) game.send({ kind: 'bricks-please' }); if (rigs.mine) colossal.safe = Math.max(colossal.safe, now + 60); rigs.step(dt, now, pilot.stick, pilot.aim) },
}
