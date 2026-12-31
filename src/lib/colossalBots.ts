import { Vector3 } from 'three'
import { colossal, FALLS, type BotNews, type Fall, type MiniPlay } from './colossal'
import type { Triple } from './colossalBricks'
import { fight, wallAt } from './colossalFight'
import { game } from './colossalGame'
import { inHole, ROOM, TOYBOX } from './colossalRoom'

/**
 * PLASTIC ROBOTS. A giant winds one up and puts it down, and it goes and shoots small people with small darts until somebody stops it.
 * They are not clever. They walk at whoever is nearest, go round anything they bump into, and have to be able to see somebody first.
 * Whoever wound one up does its thinking. Whether a dart has gone into anybody is up to whoever it has gone into. Room metres.
 */
export interface Bot { n: number; at: Vector3; yaw: number; left: number; walks: boolean; /** How far it has walked, for its legs */ strode: number; /** Until it can shoot again, and how far up its arms are */ wait: number; aims: number; /** Which way round things it goes, and for how much longer */ round: number; turned: number; fall: number; hit: number; to: { at: Vector3; yaw: number } | null }
export interface Dart { at: Vector3; way: Vector3; far: number; age: number }
/** One on its way out. How it goes is a matter of which one it is. */
export interface Falling { key: number; how: Fall; at: Vector3; yaw: number; push: Vector3; age: number; tint: number }
export const BOT = { most: 6, tall: 0.155, r: 0.034, left: 3, walks: 0.21, turns: 3.4, sees: 3.2, stops: 0.62, shoots: 2.1, every: 1.75, raise: 0.42, dart: 1.95, wide: 0.036, /** Seconds one takes to go */ goes: { head: 3.2, spin: 2.9, apart: 3.8, salute: 3.6 } } as const
const v = new Vector3(), w = new Vector3(), EVERY = 0.1, round = (a: Vector3): Triple => [Math.round(a.x * 1e4) / 1e4, Math.round(a.y * 1e4) / 1e4, Math.round(a.z * 1e4) / 1e4]
export interface BotShow { made(at: Vector3): void; shot(at: Vector3): void; hit(at: Vector3): void; down(how: Fall, at: Vector3): void; stuck(at: Vector3): void }
/** Anybody small who is out in the open, and where their feet are */
function people(me: { head: Vector3; feet: Vector3 }) { const all: { feet: Vector3; tall: number }[] = game.here().filter(p => p.tiny && !p.gut).map(p => { const head = game.headOf(p, new Vector3()); return { feet: head.clone().setY(Math.max(0, head.y - 0.085)), tall: 0.1 } }); if (colossal.tiny && !colossal.gut) all.push({ feet: me.feet.clone(), tall: Math.max(0.05, me.head.y - me.feet.y + 0.015) }); return all.filter(p => !inHole(p.feet.x, p.feet.z)) }
let keys = 0
export const bots = {
  show: { made() {}, shot() {}, hit() {}, down() {}, stuck() {} } as BotShow, luck: Math.random,
  mine: [] as Bot[], theirs: new Map<string, { when: number; list: Bot[] }>(), darts: [] as Dart[], falls: [] as Falling[], made: 0, told: 0,
  reset() { bots.mine = []; bots.theirs.clear(); bots.darts.length = bots.falls.length = 0 },
  *all(): Generator<Bot & { of: string }> { for (const b of bots.mine) yield Object.assign(b, { of: game.me }); for (const [of, { list }] of bots.theirs) for (const b of list) yield Object.assign(b, { of }) },
  /** One more, out of the box. Null when there are quite enough already. */
  wind(now: number): Bot | null { if (colossal.tiny || bots.mine.length >= BOT.most) return null; void now; const [x, y, z] = TOYBOX.drop, b: Bot = { n: ++bots.made, at: new Vector3(x - bots.luck() * 0.3, y, z + (bots.luck() - 0.5) * 0.5), yaw: Math.PI / 2, left: BOT.left, walks: false, strode: 0, wait: 1.2, aims: 0, round: bots.luck() < 0.5 ? 1 : -1, turned: 0, fall: 0, hit: 9, to: null }; bots.mine.push(b); bots.show.made(b.at); return b },
  near(at: Vector3, reach: number) { let best: (Bot & { of: string }) | null = null, close = reach; for (const b of bots.all()) { const y = Math.min(b.at.y + BOT.tall, Math.max(b.at.y, at.y)), d = Math.hypot(at.x - b.at.x, at.y - y, at.z - b.at.z) - BOT.r; if (d < close) { close = d; best = b } } return best },
  /** The first of them that way, nearer than that */
  along(from: Vector3, way: Vector3, far: number): { at: Vector3; far: number; bot: [string, number] } | null { let best: { at: Vector3; far: number; bot: [string, number] } | null = null, close = far; for (const b of bots.all()) for (const y of [0.03, 0.075, 0.12]) { const t = v.copy(b.at).setY(b.at.y + y).sub(from).dot(way); if (t < 0 || t > close) continue; if (w.copy(from).addScaledVector(way, t).distanceTo(v.copy(b.at).setY(b.at.y + y)) < BOT.r + 0.008) { close = t; best = { at: w.clone(), far: t, bot: [b.of, b.n] } } } return best },
  /** Hit by this player, whoever it belongs to */
  strike(of: string, n: number, hard: number, push: Vector3, now: number) { if (of === game.me) bots.struck(n, hard, push, now); else { const b = bots.theirs.get(of)?.list.find(o => o.n === n); if (b) { b.hit = 0; bots.show.hit(b.at) } if (hard >= 9) game.send({ kind: 'mini-bot-hit', of, n, hard: 9, push: round(v.copy(push).clampLength(0, 9)) }, of) } },
  struck(n: number, hard: number, push: Vector3, _now: number) {
    const b = bots.mine.find(o => o.n === n); if (!b) return; b.left -= hard; b.hit = 0; b.aims = 0; b.wait = Math.max(b.wait, 0.5); bots.show.hit(b.at); if (b.left > 0) return
    bots.mine = bots.mine.filter(o => o !== b); const how = FALLS[Math.floor(bots.luck() * FALLS.length) % FALLS.length], away = push.clone().clampLength(0, 9); game.send({ kind: 'mini-bot-down', n, how, at: round(b.at), yaw: b.yaw, push: round(away) }); bots.down(how, b.at, b.yaw, away, n)
  },
  down(how: Fall, at: Vector3, yaw: number, push: Vector3, n: number) { bots.falls.push({ key: ++keys, how, at: at.clone(), yaw, push: push.clone(), age: 0, tint: n % 5 }); if (bots.falls.length > 10) bots.falls.shift(); bots.show.down(how, at) },
  hear(from: string, play: MiniPlay, now: number) {
    if (play.kind === 'mini-bot-hit') { if (play.of === game.me) bots.struck(play.n, play.hard, new Vector3(...play.push), now) }
    else if (play.kind === 'mini-bot-down') { const had = bots.theirs.get(from); if (had) had.list = had.list.filter(b => b.n !== play.n); bots.down(play.how, new Vector3(...play.at), play.yaw, new Vector3(...play.push), play.n) }
    else if (play.kind === 'mini-dart') bots.loose(new Vector3(...play.from), new Vector3(...play.to))
    else if (play.kind === 'mini-bots') { let had = bots.theirs.get(from); if (!had) bots.theirs.set(from, had = { when: now, list: [] }); had.when = now; had.list = play.list.map(([n, x, y, z, yaw, left, walks]) => { const b = had.list.find(o => o.n === n) ?? { n, at: new Vector3(x, y, z), yaw, left, walks: !!walks, strode: 0, wait: 0, aims: 0, round: 1, turned: 0, fall: 0, hit: 9, to: null }; b.to = { at: new Vector3(x, y, z), yaw }; b.walks = !!walks; b.left = left; return b }) }
  },
  loose(from: Vector3, to: Vector3) { const way = to.clone().sub(from), far = way.length(); if (far < 1e-3 || bots.darts.length > 60) return; bots.darts.push({ at: from.clone(), way: way.multiplyScalar(1 / far), far, age: 0 }); bots.show.shot(from) },
  /** One stride. Round anything too high to step on, and down off anything it has walked off the end of. */
  walk(b: Bot, way: number, dt: number) {
    const free = (yaw: number, far: number) => { const x = b.at.x - Math.sin(yaw) * far, z = b.at.z - Math.cos(yaw) * far; return Math.abs(x) < ROOM.x - 0.1 && Math.abs(z) < ROOM.z - 0.1 && !colossal.bricks.near(x, z).some(s => s.top > b.at.y + 0.032 && s.bottom < b.at.y + BOT.tall && Math.abs(x - s.x) < s.hx + BOT.r && Math.abs(z - s.z) < s.hz + BOT.r) }
    let yaw = way; if ((b.turned -= dt) > 0 || !free(way, 0.05)) { if (b.turned <= 0) { b.turned = 0.9; if (bots.luck() < 0.22) b.round *= -1 } const tries = [0.7, 1.3, 1.9, 2.6].find(a => free(way + a * b.round, 0.05)); if (tries === undefined) { b.round *= -1; b.walks = false; return } yaw = way + tries * b.round }
    b.yaw += Math.max(-BOT.turns * dt, Math.min(BOT.turns * dt, Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw)))); const off = Math.abs(Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw))), far = BOT.walks * dt * Math.max(0, 1 - off); b.walks = far > 0; if (free(b.yaw, far + 0.012)) { b.at.x -= Math.sin(b.yaw) * far; b.at.z -= Math.cos(b.yaw) * far; b.strode += far }
  },
  step(dt: number, now: number, me: { head: Vector3; feet: Vector3 }) {
    for (const [of, one] of bots.theirs) if (now - one.when > 2500 || !game.players.has(of)) bots.theirs.delete(of)
    for (const { list } of bots.theirs.values()) for (const b of list) { b.hit += dt; if (b.to) { const k = Math.min(1, dt * 10), was = v.copy(b.at); b.at.lerp(b.to.at, k); b.strode += Math.hypot(b.at.x - was.x, b.at.z - was.z); b.yaw += Math.atan2(Math.sin(b.to.yaw - b.yaw), Math.cos(b.to.yaw - b.yaw)) * k } b.aims = Math.max(0, b.aims - dt) }
    for (const f of bots.falls) f.age += dt; bots.falls = bots.falls.filter(f => f.age < BOT.goes[f.how])
    const about = people(me); for (const b of bots.mine) {
      b.hit += dt; b.wait -= dt; let low = 0; for (const s of colossal.bricks.near(b.at.x, b.at.z)) if (s.top > low && s.top <= b.at.y + 0.034 && Math.abs(b.at.x - s.x) < s.hx + 0.012 && Math.abs(b.at.z - s.z) < s.hz + 0.012) low = s.top
      if (b.at.y > low + 0.004) { b.fall += 6 * dt; b.at.y = Math.max(low, b.at.y - b.fall * dt); b.walks = false; continue } b.fall = 0; b.at.y = low
      const eye = v.copy(b.at).setY(b.at.y + 0.12).clone(); let best: { feet: Vector3; tall: number } | null = null, close: number = BOT.sees; for (const p of about) { const d = p.feet.distanceTo(b.at); if (d < close) { close = d; best = p } }
      if (!best) { b.walks = false; b.aims = 0; if (bots.luck() < dt * 0.4) b.yaw += (bots.luck() - 0.5) * 1.4; continue }
      const to = best.feet.clone().setY(best.feet.y + best.tall * 0.7), line = to.clone().sub(eye), far = line.length(), sees = far < 0.05 || wallAt(eye, line.multiplyScalar(1 / far), far) > far - 0.02, way = Math.atan2(-(best.feet.x - b.at.x), -(best.feet.z - b.at.z))
      if (sees && far < BOT.shoots && b.wait < BOT.raise) {
        // Stops, puts its arms up, and gives everybody just long enough to do something about it
        b.walks = false; b.yaw += Math.max(-5 * dt, Math.min(5 * dt, Math.atan2(Math.sin(way - b.yaw), Math.cos(way - b.yaw)))); b.aims = Math.min(BOT.raise, b.aims + dt); if (b.aims >= BOT.raise && b.wait <= 0) { b.wait = BOT.every * (0.8 + bots.luck() * 0.5); b.aims = 0.16; const side = bots.luck() < 0.5 ? 1 : -1, from = b.at.clone().add(v.set(side * 0.036, 0, -0.05).applyAxisAngle(w.set(0, 1, 0), b.yaw)); from.y += 0.098; to.add(v.set(bots.luck() - 0.5, bots.luck() - 0.5, bots.luck() - 0.5).multiplyScalar(0.05)); const aim = to.clone().sub(from).normalize(), end = from.clone().addScaledVector(aim, wallAt(from, aim, 4)); game.send({ kind: 'mini-dart', n: b.n, from: round(from), to: round(end) }); bots.loose(from, end) }
      } else { b.aims = Math.max(0, b.aims - dt * 2); if (far > BOT.stops || !sees) bots.walk(b, way, dt); else b.walks = false }
    }
    // ---- A giant's hand, or anything with wheels on, goes through them like anything else
    if (!colossal.tiny) for (const h of colossal.hands) if (h.on && h.going.length() > 1.1) { const b = bots.near(h.at, 0.06); if (b) bots.strike(b.of, b.n, 9, v.copy(h.going).multiplyScalar(0.7).clone(), now) }
    if (colossal.ride?.seat === 0) { const r = colossal.rides[colossal.ride.which]; if (Math.abs(r.speed) > 0.3) { const b = bots.near(v.copy(r.at).setY(r.at.y + 0.05), 0.085); if (b) bots.strike(b.of, b.n, 9, new Vector3(-Math.sin(r.yaw) * r.speed, 0.9, -Math.cos(r.yaw) * r.speed), now) } }
    // ---- Darts, all the way along wherever each of them went this frame
    bots.darts = bots.darts.filter(d => { const go = Math.min(d.far, BOT.dart * dt); let hit = false; if (colossal.tiny && !colossal.gut) for (let i = 0; i <= 3 && !hit; i++) { v.copy(d.at).addScaledVector(d.way, go * i / 3); const y = Math.min(me.head.y + 0.01, Math.max(me.feet.y, v.y)); hit = Math.hypot(v.x - me.feet.x, v.y - y, v.z - me.feet.z) < BOT.wide } d.at.addScaledVector(d.way, go); d.far -= go; d.age += dt; if (hit) { fight.sting(1, me.head, now); return false } if (d.far <= 1e-4) { bots.show.stuck(d.at.clone()); return false } return true })
    if ((bots.told += dt) > EVERY && (bots.mine.length || bots.said)) { bots.told = 0; bots.said = bots.mine.length > 0; const f = (n: number) => Math.round(n * 1e3) / 1e3; game.send({ kind: 'mini-bots', list: bots.mine.map((b): BotNews => [b.n, f(b.at.x), f(b.at.y), f(b.at.z), f(Math.atan2(Math.sin(b.yaw), Math.cos(b.yaw))), Math.max(0, b.left), b.walks ? 1 : 0]) }) }
  },
  said: false,
}
