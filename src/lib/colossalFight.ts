import { Quaternion, Vector3 } from 'three'
import { colossal, colossalHud, MOST_HITS, type MiniPlay, type Shot, type Tool } from './colossal'
import type { Triple } from './colossalBricks'
import { bots } from './colossalBots'
import { cells } from './colossalCells'
import { game, type Someone } from './colossalGame'
import { chest, ORGAN, ORGANS, SORES, stomach, type Organ } from './colossalGut'
import { gap, type Part } from './colossalMoving'
import { aboard, awayFrom } from './colossalPlane'
import { aimOf, GUNS, onRide, type Ride } from './colossalRides'
import { ROOM, ROOM_SOLIDS } from './colossalRoom'

/**
 * SMALL PEOPLE, WITH KNIVES. And guns, about the size of a comma, and whatever is bolted to the front of a fighter.
 *
 * Any of it takes one off a giant, and a giant has a hundred. The quick way is to go in through the front: enough of a knife in the same
 * place and there is a hole, and on the other side of the hole is everything a giant would rather keep. Room metres outside, and the
 * metres of whoever is doing it on the inside. Whoever has been hit is the one who does the sums about it.
 */
export const HEALTH = 100
export const ARMS = { gun: { every: 330, far: 7 }, knife: { every: 230, /** How far in front of a hand the point of it is, and how near that has to be, in room metres */ long: 0.024, near: 0.02 } } as const
/** What each takes off. A shell is a good deal bigger than a comma. */
export const HARM: Record<Shot | Tool, number> = { gun: 1, knife: 1, tack: 1, jet: 1, shell: 4 }
/** Left alone for this long, in thousandths of a second, somebody gets better: how many a second */
export const HEALS = { giant: { after: 12_000, each: 4 }, tiny: { after: 7000, each: 0.35 } } as const
/** How near two of them have to be to be the same hole, how many it takes to get all the way through, how long it stays open, and how near somebody has to be to get in it */
export const WOUND = { near: 0.085, stabs: 8, heals: 30_000, reach: 0.17, hand: 0.05 } as const
export interface Wound { /** On the front of them, going by which way up they are */ at: Vector3; deep: number; when: number }
export interface Hit { at: Vector3; far: number; /** One of the big ones, by which it is */ ride?: number; who?: string; part?: Part; bot?: [of: string, n: number] }
/** Everything there is to see and hear of it */
export interface FightShow { shot(what: Shot, from: Vector3, to: Vector3, flesh: boolean, own: boolean): void; stab(at: Vector3, flesh: boolean, own: boolean): void; /** This player has been hit */ hurt(how: 'giant' | 'tiny' | 'inside', much: number): void; organ(which: Organ, gone: boolean, at: Vector3 | null, own: boolean): void; opened(who: string): void }
const quiet: FightShow = { shot() {}, stab() {}, hurt() {}, organ() {}, opened() {} }
const v = new Vector3(), w = new Vector3(), n = new Vector3(), q = new Quaternion(), round = (a: Vector3): Triple => [Math.round(a.x * 1e4) / 1e4, Math.round(a.y * 1e4) / 1e4, Math.round(a.z * 1e4) / 1e4]
const fresh = () => ORGANS.map(o => ORGAN[o].stands)
/** How far it is, that way, to something that is not alive: a brick, a sofa, or the end of the room */
export function wallAt(from: Vector3, way: Vector3, most: number): number {
  let near = most; const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => { let a = 0, b = near; const o = [from.x, from.y, from.z], d = [way.x, way.y, way.z], lo = [x0, y0, z0], hi = [x1, y1, z1]; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-6) { if (o[i] < lo[i] || o[i] > hi[i]) return; continue } const s = (lo[i] - o[i]) / d[i], t = (hi[i] - o[i]) / d[i]; a = Math.max(a, Math.min(s, t)); b = Math.min(b, Math.max(s, t)); if (a > b) return } if (a > 0) near = a }
  for (const s of colossal.bricks.boxes()) slab(s.x - s.hx, s.x + s.hx, s.bottom, s.top, s.z - s.hz, s.z + s.hz); for (const s of ROOM_SOLIDS) if (!s.yaw) slab(s.x - s.hx, s.x + s.hx, s.bottom, s.top, s.z - s.hz, s.z + s.hz)
  for (const [o, d, most2] of [[from.x, way.x, ROOM.x], [from.z, way.z, ROOM.z]] as const) if (Math.abs(d) > 1e-6 && Math.abs(o) < most2) near = Math.min(near, (Math.sign(d) * most2 - o) / d); if (way.y < -1e-6) near = Math.min(near, -from.y / way.y); return Math.max(0, near)
}
/** Whose a bit of something is, if it is anybody's */
const ownerOf = (part: Part): Someone | null => { const at = part.id.lastIndexOf(':'), who = game.players.get(part.id.slice(0, at)); return who && !who.tiny && who.id !== game.me ? who : null }
/** An airliner, if there is one in the way before that. Nothing else in here is big enough to bother aiming at. */
function planeAt(from: Vector3, way: Vector3, far: number): Hit | null { let best: Hit | null = null; for (const r of colossal.rides) { if (r.kind !== 'plane' || r.gone || r.ruin || colossal.ride?.which === r.which || aboard(r, from)) continue; let t = 0; for (let i = 0; i < 40 && t < (best?.far ?? far); i++) { const d = awayFrom(r, w.copy(from).addScaledVector(way, t)); if (d < 0.006) { best = { at: from.clone().addScaledVector(way, t), far: t, ride: r.which }; break } t += Math.max(0.006, d) } } return best }
/** The first thing in the way of something going that way: a giant, a robot, or a wall */
export function trace(from: Vector3, way: Vector3, most: number): Hit {
  const far = wallAt(from, way, most), parts = [...colossal.moving.parts.values()].filter(ownerOf); let t = 0; for (let i = 0; i < 70 && t < far; i++) { const at = v.copy(from).addScaledVector(way, t); let near = far - t, on: Part | null = null; for (const part of parts) { const d = gap(part, at, n); if (d < near) { near = d; on = part } } if (on && near < 0.002) { t += near; const hit: Hit = { at: from.clone().addScaledVector(way, t), far: t, who: ownerOf(on)!.id, part: on }, bot = bots.along(from, way, t); return bot ? bot : hit } t += Math.max(0.002, near) }
  const ride = planeAt(from, way, far); if (ride) return ride
  return bots.along(from, way, far) ?? { at: from.clone().addScaledVector(way, far), far }
}
export const fight = {
  show: quiet,
  /** Everybody big who has a hole in them, and how much of everything they have left */
  wounds: new Map<string, Wound>(), organs: new Map<string, number[]>(),
  shot: [0, 0], fired: 0,
  reset() { fight.wounds.clear(); fight.organs.clear(); fight.shot = [0, 0]; fight.fired = 0 },
  organsOf(who: string) { let all = fight.organs.get(who); if (!all) fight.organs.set(who, all = fresh()); return all },

  // ---- Out in the room
  /** One of the little guns, from that hand */
  shoot(from: Vector3, way: Vector3, hand: 0 | 1, now: number): boolean {
    if (now - fight.shot[hand] < ARMS.gun.every) return false; fight.shot[hand] = now; if (colossal.gut) { fight.inside(from, way, 40, HARM.gun, now); return true } fight.launch('gun', from, way, now); return true
  },
  launch(what: Shot, from: Vector3, way: Vector3, now: number) {
    const hit = trace(from, way, ARMS.gun.far * (what === 'gun' ? 1 : 1.6)); game.send({ kind: 'mini-shot', what, from: round(from), to: round(hit.at), ...(hit.who && { who: hit.who }), ...(hit.bot && { bot: hit.bot }) }); fight.show.shot(what, from.clone(), hit.at, !!hit.who, true); if (hit.bot) bots.strike(hit.bot[0], hit.bot[1], what === 'gun' ? 1 : 2, v.copy(way).multiplyScalar(what === 'shell' ? 4 : 1.2), now); if (hit.ride !== undefined) game.riddle(hit.ride, what === 'shell' ? 6 : what === 'jet' ? 1.2 : 1, hit.at, now, true, colossal.at)
  },
  /** Whatever is on the front of the thing they are driving. `look` is only for something with a turret. */
  gunnery(ride: Ride, look: Vector3, now: number): boolean {
    const gun = GUNS[ride.kind]; if (!gun || now - fight.fired < gun.every || ride.held || ride.thrown) return false; const many = gun.muzzle.length; fight.fired = now; fight.rounds = (fight.rounds + 1) % many; const way = new Vector3(), from = new Vector3()
    if (gun.shell) { const [, y, z] = gun.muzzle[0], yaw = ride.yaw + ride.turret; from.set(ride.at.x + Math.sin(yaw) * z, ride.at.y + y, ride.at.z + Math.cos(yaw) * z); way.copy(look).setY(Math.max(-0.35, Math.min(0.85, look.y))).normalize() }
    else { onRide(ride, gun.muzzle[fight.rounds], from); aimOf(ride, way); fight.lead(from, way) } fight.launch(gun.shell ? 'shell' : 'jet', from, way, now); return true
  },
  rounds: 0,
  /** A little help. Nobody can fly one of those and aim it as well. */
  lead(from: Vector3, way: Vector3) { let best = 0.982; const to = new Vector3(), pick = new Vector3(); for (const part of colossal.moving.parts.values()) if (ownerOf(part)) { to.copy(part.at).sub(from); const far = to.length(); if (far > 6) continue; const how = to.multiplyScalar(1 / Math.max(far, 1e-4)).dot(way); if (how > best) { best = how; pick.copy(to) } } for (const b of bots.all()) { to.copy(b.at).setY(b.at.y + 0.07).sub(from); const far = to.length(), how = to.multiplyScalar(1 / Math.max(far, 1e-4)).dot(way); if (far < 4 && how > best) { best = how; pick.copy(to) } } if (best > 0.982) way.copy(pick) },
  /** The point of a knife, there. True if that was in somebody. */
  stab(tip: Vector3, hand: 0 | 1, now: number, reach: number = ARMS.knife.near): boolean {
    if (now - fight.shot[hand] < ARMS.knife.every) return false; let on: Part | null = null, near = reach; for (const part of colossal.moving.parts.values()) { if (!ownerOf(part)) continue; const d = gap(part, tip, n); if (d < near) { near = d; on = part } } const bot = bots.near(tip, 0.05 + reach)
    if (!on && !bot) return false; fight.shot[hand] = now; const who = on && !bot ? ownerOf(on)! : null; game.send({ kind: 'mini-stab', at: round(tip), ...(who && { who: who.id }), ...(bot && { bot: [bot.of, bot.n] as [string, number] }) }); fight.show.stab(tip.clone(), !!who, true)
    if (bot) bots.strike(bot.of, bot.n, 1, v.copy(bot.at).sub(tip).setY(0.3).normalize().multiplyScalar(0.8), now); else if (who && on!.id === `${who.id}:trunk`) fight.carve(who.id, on!, tip, now); return true
  },
  carve(who: string, trunk: Part, tip: Vector3, now: number) {
    gap(trunk, tip, n); const at = w.copy(tip).addScaledVector(n, -gap(trunk, tip, n)).sub(trunk.at).applyQuaternion(q.copy(trunk.turn).invert()).clone(), had = fight.wounds.get(who), same = had && had.at.distanceTo(at) < WOUND.near
    if (had && !same && (had.deep >= 1 || had.deep > 0.35 && now - had.when < 5000)) return
    const was = same ? had.deep : 0, wound = same ? had : { at, deep: 0, when: now }; wound.deep = Math.min(1, was + 1 / WOUND.stabs + 1e-9); wound.when = now; fight.wounds.set(who, wound); game.send({ kind: 'mini-carve', who, at: round(wound.at), deep: Math.round(wound.deep * 1e3) / 1e3 }); if (was < 1 && wound.deep >= 1) fight.show.opened(who)
  },
  /** Where a hole in somebody is by now, and which way is out of it */
  holeIn(who: string, out: Vector3, away?: Vector3): Vector3 | null { const wound = fight.wounds.get(who), trunk = colossal.moving.parts.get(`${who}:trunk`); if (!wound || !trunk) return null; out.copy(wound.at).applyQuaternion(trunk.turn).add(trunk.at); if (away) gap(trunk, out, away); return out },
  /** The nearest one that goes all the way through, if it is near enough to climb in */
  wayIn(at: Vector3, reach: number): { who: string; at: Vector3 } | null { let best: { who: string; at: Vector3 } | null = null, near = reach; for (const [who, wound] of fight.wounds) { if (wound.deep < 1 || !fight.holeIn(who, v)) continue; const d = v.distanceTo(at); if (d < near) { near = d; best = { who, at: v.clone() } } } return best },

  // ---- And inside of somebody, in the metres of whoever is in there
  /** The first thing that way: a white one, an organ, or only the wall. Does whatever that does. */
  inside(from: Vector3, way: Vector3, most: number, hard: number, now: number, thick = 0.12): Vector3 {
    const g = colossal.gut!, bag = g.chest ? chest : stomach; let t = 0; const at = new Vector3(); for (let i = 0; i < 60 && t < most; i++) { const d = -bag.wall(at.copy(from).addScaledVector(way, t)); if (d < 0.02) break; t += Math.max(0.02, d) } t = Math.min(t, most); at.copy(from).addScaledVector(way, t)
    const cell = cells.along(from, way, t + 0.05, thick); if (cell) { at.copy(cell.at); cells.strike(cell.of, cell.n, hard, now) }
    else if (g.chest) { const organ = ORGANS.find(o => at.distanceTo(ORGAN[o].at) < ORGAN[o].r + 0.12); if (organ) fight.cut(organ, hard, at, now) } else { const sore = SORES.findIndex(s => s.at.distanceTo(at) < 0.75); if (sore >= 0) game.hurt(sore, now) } fight.show.shot('gun', from.clone(), at.clone(), true, true); return at
  },
  /** A knife, or a fist, right there */
  poke(at: Vector3, hard: number, hand: 0 | 1, now: number): boolean {
    const g = colossal.gut; if (!g || now - fight.shot[hand] < ARMS.knife.every) return false; const cell = cells.near(at, 0.3); if (cell) { fight.shot[hand] = now; cells.strike(cell.of, cell.n, hard, now); fight.show.stab(at.clone(), true, true); return true }
    if (g.chest) { const organ = hard >= 1 ? ORGANS.find(o => at.distanceTo(ORGAN[o].at) < ORGAN[o].r + 0.16) : undefined; if (organ) { fight.shot[hand] = now; fight.cut(organ, hard, at, now); fight.show.stab(at.clone(), true, true); return true } }
    else { const sore = SORES.findIndex(s => s.at.distanceTo(at) < 0.6); if (sore >= 0) { fight.shot[hand] = now; game.hurt(sore, now); return true } } return false
  },
  cut(organ: Organ, hard: number, at: Vector3, now: number) { const g = colossal.gut; if (!g?.chest || g.ends) return; game.send({ kind: 'mini-organ', in: g.who, organ, hard: Math.min(1, hard) }); fight.organ(g.who, organ, Math.min(1, hard), at, true, now) },
  organ(who: string, organ: Organ, hard: number, at: Vector3 | null, own: boolean, now: number) {
    const all = fight.organsOf(who), i = ORGANS.indexOf(organ); if (all[i] <= 0) return; all[i] = Math.max(0, all[i] - hard); const gone = all[i] <= 0; if (who === game.me) fight.harm(ORGAN[organ].takes * hard + (gone ? ORGAN[organ].bursts : 0), now, 'inside'); fight.show.organ(organ, gone, at, own)
  },

  // ---- Being on the other end of it
  /** A giant has that much less left of them */
  harm(much: number, now: number, how: 'giant' | 'inside' = 'giant') { if (colossal.tiny || now < colossal.safe || much <= 0) return; colossal.health = Math.max(0, colossal.health - much); colossal.struck = now; colossalHud.set({ health: Math.ceil(colossal.health) }); fight.show.hurt(how, much); if (colossal.health <= 0) fight.fell(now) },
  /** And that is all of them. Everybody inside is outside. */
  /** `say` is whether to say what happened. Whoever has a better idea can say it themselves. */
  fell(now: number, say = true) {
    const me = game.players.get(game.me), colour = me?.color ?? '#05cdff', at = me ? game.bodies.belly(me, new Vector3()).clone() : new Vector3(0, 0.6, 0); at.clamp(v.set(-ROOM.x, 0, -ROOM.z), w.set(ROOM.x, ROOM.up, ROOM.z)); game.send({ kind: 'mini-felled', at: round(at), colour }); game.show.felled(at, colour, true)
    game.drop(); for (const r of colossal.rides) if (r.held?.by === game.me) game.heave(r.which, new Vector3()); fight.wounds.delete(game.me); fight.organs.delete(game.me); colossal.resize(false, now); if (say) game.show.say('felled')
  },
  /** One of those little darts, in somebody small */
  sting(much: number, head: Vector3, now: number) { if (!colossal.tiny || now < colossal.safe || colossal.gut || colossal.by) return; colossal.hits = Math.max(0, colossal.hits - much); colossal.stung = now; colossalHud.set({ hits: Math.ceil(colossal.hits) }); fight.show.hurt('tiny', much); if (colossal.hits <= 0) game.die('shot', head, now) },

  hear(from: string, play: MiniPlay, now: number) {
    const who = game.players.get(from)
    switch (play.kind) {
      case 'mini-shot': { if (!who?.tiny) break; fight.show.shot(play.what, new Vector3(...play.from), new Vector3(...play.to), !!play.who, false); if (play.who === game.me) fight.harm(HARM[play.what], now); if (play.bot?.[0] === game.me) bots.struck(play.bot[1], play.what === 'gun' ? 1 : 2, v.set(...play.to).sub(w.set(...play.from)).setLength(1.2), now); break }
      case 'mini-stab': if (!who?.tiny) break; fight.show.stab(new Vector3(...play.at), !!play.who, false); if (play.who === game.me) fight.harm(HARM.knife, now); if (play.bot?.[0] === game.me) bots.struck(play.bot[1], 1, v.set(0, 0.4, 0), now); break
      case 'mini-carve': { if (!who?.tiny || game.players.get(play.who)?.tiny) break; const had = fight.wounds.get(play.who); fight.wounds.set(play.who, { at: new Vector3(...play.at), deep: play.deep, when: now }); if (play.deep >= 1 && !(had && had.deep >= 1)) fight.show.opened(play.who); break }
      case 'mini-organ': if (who?.tiny && who.gut === play.in && who.chest) fight.organ(play.in, play.organ, play.hard, null, false, now); break
      case 'mini-felled': fight.wounds.delete(from); fight.organs.delete(from); break
    }
  },
  step(dt: number, now: number) {
    if (!colossal.tiny) { if (colossal.health < HEALTH && now - colossal.struck > HEALS.giant.after) { colossal.health = Math.min(HEALTH, colossal.health + HEALS.giant.each * dt); colossalHud.set({ health: Math.ceil(colossal.health) }) } }
    else if (colossal.hits < MOST_HITS && now - colossal.stung > HEALS.tiny.after) { colossal.hits = Math.min(MOST_HITS, colossal.hits + HEALS.tiny.each * dt); colossalHud.set({ hits: Math.ceil(colossal.hits) }) }
    // ---- Holes close up, unless there is still somebody on the other side
    for (const [who, wound] of fight.wounds) { const p = game.players.get(who); if (!p || p.tiny || p.map !== 'colossal' && who !== game.me) { fight.wounds.delete(who); fight.organs.delete(who); continue } const busy = game.here().some(o => o.gut === who && o.chest) || colossal.gut?.who === who && colossal.gut.chest; if (busy) wound.when = Math.max(wound.when, now - WOUND.heals + 4000); if (now - wound.when > WOUND.heals && (wound.deep -= dt / 5) <= 0) { fight.wounds.delete(who); fight.organs.delete(who) } }
  },
}
