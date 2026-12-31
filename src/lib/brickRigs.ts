import { Quaternion, Vector3 } from 'three'
import { assemble, drive, getConnectedBricks, MOST_PARTS, madeOf, onRig, PACE, settle, tilt, trouble, type Ground, type Make, type Piece, type PieceNews, type PoseNews, type RigNews, type Rolling, type Stick } from './brickVehicle'
import { gapTo, halves, KINDS, PITCH, PLANS, RISE, seatAt, seatTurn, type Bricks, type Seat, type Triple } from './colossalBricks'
import type { Moving } from './colossalMoving'
import type { Solid } from './solids'

/**
 * EVERY BUILT THING WITH THE KEY IN IT, wherever that is. Whoever is in the driving seat does the sums for it. If they go home, whoever
 * drove it last does, and after them whoever has been here the longest. Bricks in one are not on the board: they are in here instead.
 *
 * Colossal has one of these and so does the sandbox. What is different about those two is the yard (lib/colossalRigs.ts, lib/sandBricks.ts).
 */
export interface Yard {
  ground: Ground; bricks: Bricks; me(): string
  /** Everybody else here, and what they say they are sat in */ others(): readonly { id: string; cart?: { id: string; seat: number } }[]
  send(play: RigNews, to?: string): void
  /** Whether this player is a size, and in a state, to be sat in one */ fits(): boolean
  /** Stood there, in board metres, going that fast in their own */ put(at: Vector3, going: Vector3): void
  /** Sat in one that is not there any more */ kill(at: Vector3, now: number): void
  /** Stood next to one that is not there any more */ blast(at: Vector3, big: number, now: number): void
  /** What a dart would hit first */ trace(from: Vector3, way: Vector3, far: number): { at: Vector3; who?: string }
  /** Hit by one */ stung(going: Vector3, now: number): void
}
/** Everything there is to see and hear of it. `own` is whether it was this player who did it. */
export interface RigShow { start(at: Vector3, own: boolean): void; stop(at: Vector3): void; locked(at: Vector3, many: number): void; /** Something about it that whoever pressed the button ought to know */ say(what: string, more: string): void; boom(at: Vector3, big: number, tint: number): void; crumble(at: Vector3, many: number): void; scrape(at: Vector3, hard: number): void; dart(from: Vector3, to: Vector3, hit: boolean, own: boolean): void }
const quiet: RigShow = { start() {}, stop() {}, locked() {}, say() {}, boom() {}, crumble() {}, scrape() {}, dart() {} }
export interface Rig extends Rolling { id: string; pieces: Piece[]; make: Make; on: boolean; /** Switched off, and still to find out where it can go */ parking: boolean; by: string; /** Where the guns point: round from straight ahead, and up */ aim: [number, number]; told: PoseNews | null; heard: number; /** Seconds it has been stood there with nobody in it */ left: number; fired: number; barrel: number }
export const RIG = { /** How often it says where it is */ every: 0.066, /** Seconds with nobody at the wheel before it turns itself off, and before it is not worth keeping */ stalls: 6, rusts: 120, /** Board metres from a seat, and from a hand, that count as next to it */ board: 0.32, slap: 0.06, /** And how far up one can be from the ground. Wheels are tall, and so is anything with a deck. */ up: 0.5, /** Milliseconds between darts, and how far one goes */ darts: 240, far: 7, /** Milliseconds between one press and the next */ press: 450 } as const
/** Where somebody's eyes are, over the bottom of the seat and along from the middle of it. How far over depends on how big they are. */
const EYES = { driver: -0.004, seat: -0.02 } as const, PAN = 0.05, SITS = 0.8
const v = new Vector3(), w = new Vector3(), q = new Quaternion(), turnBy = new Quaternion(), f = (n: number) => Math.round(n * 1e4) / 1e4, three = (a: Vector3): Triple => [f(a.x), f(a.y), f(a.z)], turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** What somebody sat in one of these says they are in */
export const SEATED = 'seat-', seatOf = (who: { cart?: { id: string } }): string | null => who.cart?.id.startsWith(SEATED) ? who.cart.id.slice(SEATED.length) : null

export class Rigs {
  readonly all = new Map<string, Rig>()
  show = quiet
  /** The seat this player is in, by which brick it is */
  mine: string | null = null
  private rode = 0; private pressed = -1e9; private stuck: readonly Solid[] = []
  constructor(readonly yard: Yard) {}
  reset() { this.all.clear(); this.mine = null; this.rode = 0; this.pressed = -1e9; this.stuck = [] }

  // ---- Seats
  /** Which of them has that brick in it */
  holding(id: string): { rig: Rig; piece: Piece } | null { for (const rig of this.all.values()) { const piece = rig.pieces.find(p => p.id === id); if (piece) return { rig, piece } } return null }
  /** Who is in a seat. If two of them sat down at once, the first name on the list has it. */
  sitting(id: string): string | null { let who = this.mine === id ? this.yard.me() : null; for (const p of this.yard.others()) if (seatOf(p) === id && (who === null || p.id < who)) who = p.id; return who }
  /** Where the eyes of whoever is in it are, and which way the seat faces. False when there is no such seat. */
  eyes(id: string, out: Vector3, look?: Quaternion): boolean {
    const up = PAN + Math.min(0.125, SITS / this.yard.ground.scale) - RISE, there = this.holding(id); if (there) { const { rig, piece } = there; onRig(rig, w.set(0, up, EYES[piece.kind as 'driver'] ?? 0).applyQuaternion(seatTurn(piece.quarter, q)).add(piece.off), out); look?.copy(tilt(rig, q)).multiply(seatTurn(piece.quarter, turnBy)); return true }
    const b = this.yard.bricks.all.get(id); if (!b?.set || !(b.kind in EYES)) return false; out.set(0, up, EYES[b.kind as 'driver']).applyQuaternion(b.turn).add(b.at); look?.copy(b.turn); return true
  }
  /** Which way a seat faces, on the flat */
  faces(id: string): number { const there = this.holding(id); if (there) return there.rig.yaw + there.piece.quarter * Math.PI / 2; const b = this.yard.bricks.all.get(id); return b?.set ? b.set[3] * Math.PI / 2 : 0 }
  /** The nearest seat with nobody in it. The one with the wheel first, if it is a close thing. */
  near(at: Vector3, reach: number = RIG.board): { id: string; driver: boolean; at: Vector3 } | null {
    let best: { id: string; driver: boolean; at: Vector3 } | null = null, close = reach; const look = (id: string, driver: boolean, x: Vector3) => { const far = Math.hypot(x.x - at.x, x.z - at.z) + Math.max(0, x.y - at.y - RIG.up, at.y - x.y - 0.16) - (driver ? 0.05 : 0); if (far < close && !this.sitting(id)) { close = far; best = { id, driver, at: x.clone() } } }
    for (const rig of this.all.values()) for (const p of rig.pieces) if (p.kind === 'driver' || p.kind === 'seat') look(p.id, p.kind === 'driver', onRig(rig, p.off, v)); for (const b of this.yard.bricks.all.values()) if (b.set && (b.kind === 'driver' || b.kind === 'seat')) look(b.id, b.kind === 'driver', b.at)
    return best
  }
  sit(id: string): boolean { if (!this.yard.fits() || this.sitting(id) || !this.eyes(id, v)) return false; this.mine = id; return true }
  /** Out, over whichever side has room */
  leave() {
    const { mine, yard } = this; if (!mine) return; this.mine = null; const there = this.holding(mine), b = yard.bricks.all.get(mine), at = there ? onRig(there.rig, there.piece.off, new Vector3()) : b?.at.clone(); if (!at) return
    const yaw = there ? there.rig.yaw : (b?.set?.[3] ?? 0) * Math.PI / 2, wide = there ? there.rig.make.hx : PITCH, long = there ? there.rig.make.hz : PITCH * 1.5, low = there ? there.rig.at.y : at.y - RISE, body = 0.3 / yard.ground.scale + 0.012, s = Math.sin(yaw), c = Math.cos(yaw), root = there ? there.rig.at : at
    for (const [x, z] of [[-wide - body, 0], [wide + body, 0], [0, long + body], [0, -long - body]]) { const out = new Vector3(root.x + x * c + z * s, low + 0.01, root.z - x * s + z * c); if (there && Math.abs(x) > 0) out.addScaledVector(v.set(s, 0, c), there.piece.off.z); if (this.clear(out, body)) { yard.put(out, new Vector3()); return } }
    yard.put(at.setY(at.y + RISE + 0.02), new Vector3(0, 1, 0))
  }
  private clear(at: Vector3, r: number) { const { scale: S, near, bounds: b } = this.yard.ground, x = at.x * S, z = at.z * S; if (x < b.x0 + r * S || x > b.x1 - r * S || z < b.z0 + r * S || z > b.z1 - r * S) return false; return ![...near(x, z), ...this.stuck].some(o => { let dx = x - o.x, dz = z - o.z; if (o.yaw) { const c = Math.cos(o.yaw), k = Math.sin(o.yaw); [dx, dz] = [dx * c - dz * k, dx * k + dz * c] } return o.top > at.y * S + 0.34 && o.bottom < at.y * S + 1 && Math.abs(dx) < o.hx + r * S * 0.9 && Math.abs(dz) < o.hz + r * S * 0.9 }) }

  // ---- The key
  driver(rig: Rig): string | null { return this.sitting(rig.id) }
  /** Whose game is moving it */
  boss(rig: Rig): string { const { yard } = this, at = this.driver(rig); if (at) return at; const all = [yard.me(), ...yard.others().map(p => p.id)]; return all.includes(rig.by) ? rig.by : all.sort()[0] }
  /** The button, on or off. Anybody can press it, however big they are. */
  key(id: string, now: number): boolean {
    if (now - this.pressed < RIG.press) return false; this.pressed = now; const rig = this.all.get(id); if (rig) { if (this.boss(rig) === this.yard.me()) this.flip(rig, true); else this.yard.send({ kind: 'rig-key', id }); return true }
    const { bricks } = this.yard, ids = getConnectedBricks(bricks, id); if (!ids.length) return false; if (ids.length > MOST_PARTS) { this.show.say('That is a building.', `It is joined to ${ids.length} bricks. Take it off whatever it is stood on.`); return false }
    const made = assemble(ids.map(i => bricks.all.get(i)!), id); if (!made) return false; const fresh = this.build(id, made.pieces, { at: three(made.at), yaw: turn(made.yaw), lean: [0, 0], speed: 0, power: 0, burn: 0, aim: [0, 0], on: true }, this.yard.me()); this.tell(fresh); this.show.start(fresh.at, true)
    const wrong = trouble(fresh.make); if (wrong) this.show.say('It has started. That is all.', wrong); return true
  }
  private flip(rig: Rig, own: boolean) { rig.on = !rig.on; rig.parking = !rig.on; rig.left = 0; rig.by = this.yard.me(); this.pose(rig); if (rig.on) { this.show.start(rig.at, own); const wrong = own && trouble(rig.make); if (wrong) this.show.say('It has started. That is all.', wrong) } else this.show.stop(rig.at) }
  private build(id: string, pieces: Piece[], pose: PoseNews, by: string): Rig {
    const { bricks } = this.yard; for (const p of pieces) bricks.remove(p.id); for (const other of [...this.all.values()]) if (other.id !== id) { const kept = other.pieces.filter(p => !pieces.some(o => o.id === p.id)); if (kept.length !== other.pieces.length) this.all.delete(other.id) }
    const rig: Rig = { id, pieces, make: madeOf(pieces), by, at: new Vector3(...pose.at), yaw: pose.yaw, speed: pose.speed, climb: 0, pitch: pose.lean[0], roll: pose.lean[1], steer: 0, power: pose.power, rolled: 0, burn: pose.burn, on: pose.on, parking: false, aim: [...pose.aim], told: null, heard: 0, left: 0, fired: -1e9, barrel: 0 }; this.all.set(id, rig); return rig
  }

  // ---- Coming to bits
  /** Everything off it, everywhere. Whoever was in it finds out. */
  break(rig: Rig, at: Vector3, push: Vector3, now: number, by: string, how: 'bang' | 'quiet' = 'bang', luck: () => number = Math.random) {
    if (!this.all.delete(rig.id)) return; const { yard } = this, { bricks } = yard, bang = how === 'bang', aboard = !!this.mine && rig.pieces.some(p => p.id === this.mine), middle = onRig(rig, w.set(0, rig.make.tall / 2, 0), new Vector3()), big = 1 + Math.min(1.2, rig.make.tnt * 0.35)
    for (const p of rig.pieces) {
      const b = bricks.add({ id: p.id, kind: p.kind, tint: p.tint, at: onRig(rig, p.off, new Vector3()), turn: tilt(rig, new Quaternion()).multiply(seatTurn(p.quarter, turnBy)), by, born: now }), out = v.copy(b.at).sub(middle); if (out.lengthSq() < 1e-5) out.set(luck() - 0.5, 0.4, luck() - 0.5); out.normalize(); out.y = Math.abs(out.y) * 0.7 + 0.25
      b.going.set(-Math.sin(rig.yaw), 0, -Math.cos(rig.yaw)).multiplyScalar(rig.speed * 0.6); if (bang) { b.going.addScaledVector(push, 0.5).addScaledVector(out, 1.3 + luck() * 1.5 * big).add(w.set(luck() - 0.5, luck() * 1.2, luck() - 0.5)); b.spin.set(luck() - 0.5, luck() - 0.5, luck() - 0.5).multiplyScalar(22) } b.going.clampLength(0, 9)
    }
    if (!bang) { this.show.crumble(middle, rig.pieces.length); if (aboard) this.leave(); return }
    // Whatever was stood next to it, if it had anything on the front of it that was meant to do that
    if (rig.make.tnt) { const near = bricks.broken(at, 0.13 + 0.05 * Math.min(4, rig.make.tnt)); if (near.length) bricks.scatter(near, at, v.copy(push).setLength(Math.max(1.5, push.length())).clone(), by) }
    this.show.boom(middle, big, rig.pieces[0].tint); if (aboard) { this.mine = null; yard.kill(middle, now) } else yard.blast(middle, big, now)
  }
  private shatter(rig: Rig, at: Vector3, push: Vector3, now: number) { push.clampLength(0, 9); this.yard.send({ kind: 'rig-break', id: rig.id, at: three(at), push: three(push) }); this.break(rig, at, push, now, this.yard.me()) }
  /** How far a place is from the nearest brick in one */
  gap(rig: Rig, at: Vector3): number { if (at.distanceTo(rig.at) > Math.hypot(rig.make.hx, rig.make.hz) + rig.make.tall + 0.3) return Infinity; let near = Infinity; tilt(rig, q); const turned = new Quaternion(), here = new Vector3(); for (const p of rig.pieces) near = Math.min(near, gapTo({ kind: p.kind, at: onRig(rig, p.off, here), turn: turned.copy(tilt(rig, q)).multiply(seatTurn(p.quarter, turnBy)) } as Parameters<typeof gapTo>[0], at)); return near }
  /** A hand a great deal bigger than it is, going that way. True if there was one there, which there is not now. */
  slap(at: Vector3, going: Vector3, now: number, reach: number = RIG.slap): boolean { for (const rig of this.all.values()) if (this.gap(rig, at) < reach) { this.shatter(rig, at.clone(), going.clone(), now); return true } return false }

  // ---- Darts
  shoot(rig: Rig, way: Vector3, now: number): boolean {
    if (!rig.on || !rig.make.guns || now - rig.fired < RIG.darts / Math.min(3, rig.make.guns)) return false; rig.fired = now; const guns = rig.pieces.filter(p => p.kind === 'turret'), gun = guns[rig.barrel++ % guns.length], from = onRig(rig, gun.off, new Vector3()); from.y += RISE * 0.42; from.addScaledVector(way, 0.085)
    const { at, who } = this.yard.trace(from, way, RIG.far); this.show.dart(from, at, !!who, true); this.yard.send({ kind: 'rig-dart', from: three(from), to: three(at), ...(who && { who }) }); return true
  }

  // ---- Every frame
  /** All of them, as something to stand on */
  solid(moving: Moving) { for (const rig of this.all.values()) { const lean = tilt(rig, new Quaternion()); for (const p of rig.pieces) { const spun = lean.clone().multiply(seatTurn(p.quarter, turnBy)), low = halves(p.kind)[1]; PLANS[p.kind].boxes.forEach(([x0, x1, y0, y1, z0, z1], i) => moving.put(`rig:${p.id}:${i}`, 'slab', onRig(rig, v.set((x0 + x1) / 2, (y0 + y1) / 2 - low, (z0 + z1) / 2).applyQuaternion(seatTurn(p.quarter, turnBy)).add(p.off), new Vector3()), spun, [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2])) } } }
  /** The same, stood up straight, for anything that only knows about things that are. In the metres of whoever is asking. */
  boxes(but?: Rig): Solid[] { const S = this.yard.ground.scale, out: Solid[] = []; for (const rig of this.all.values()) if (rig !== but) for (const p of rig.pieces) for (const [x0, x1, y0, y1, z0, z1] of PLANS[p.kind].boxes) { const yaw = rig.yaw + p.quarter * Math.PI / 2, s = Math.sin(yaw), c = Math.cos(yaw), x = (x0 + x1) / 2, z = (z0 + z1) / 2, at = onRig(rig, p.off, v), low = at.y - halves(p.kind)[1]; out.push({ x: (at.x + x * c + z * s) * S, z: (at.z - x * s + z * c) * S, hx: (x1 - x0) / 2 * S, hz: (z1 - z0) / 2 * S, bottom: (low + y0) * S, top: (low + y1) * S, yaw }) } return out }
  /** `stick` is what whoever is in this game is doing with their hands, and `aim` is where they are looking */
  step(dt: number, now: number, stick: Stick | null, aim: Vector3 | null) {
    const { yard } = this, me = yard.me(), send = (this.rode += dt) > RIG.every; if (send) this.rode = 0
    if (this.mine) { if (!yard.fits()) this.mine = null; else if (!this.eyes(this.mine, v)) { this.mine = null } else if (this.sitting(this.mine) !== me) this.leave() }
    this.stuck = this.all.size ? this.boxes() : []
    for (const rig of [...this.all.values()]) {
      if (this.boss(rig) !== me) { const t = rig.told; if (t) { const k = Math.min(1, dt * 14), before = v.copy(rig.at); rig.at.lerp(w.set(...t.at), k); rig.yaw += turn(t.yaw - rig.yaw) * k; rig.pitch += (t.lean[0] - rig.pitch) * k; rig.roll += (t.lean[1] - rig.roll) * k; rig.speed = t.speed; rig.power += (t.power - rig.power) * k; rig.burn = t.burn; rig.aim[0] += turn(t.aim[0] - rig.aim[0]) * k; rig.aim[1] += (t.aim[1] - rig.aim[1]) * k; rig.rolled += Math.abs(before.y - rig.at.y) < 0.004 ? rig.speed * dt : 0 } continue }
      rig.told = null; const driver = this.driver(rig), hands = driver === me && rig.on ? stick : null, others = this.all.size > 1 ? this.boxes(rig) : [], ground: Ground = others.length ? { ...yard.ground, near: (x, z) => [...yard.ground.near(x, z), ...others.filter(o => Math.abs(o.x - x) < 4 && Math.abs(o.z - z) < 4)] } : yard.ground
      if (hands && aim) { rig.aim[0] = turn(Math.atan2(-aim.x, -aim.z) - rig.yaw); rig.aim[1] = Math.max(-0.35, Math.min(1.1, Math.asin(Math.max(-1, Math.min(1, aim.y))))) }
      const moved = v.copy(rig.at).clone(), { hit, ahead } = drive(rig, rig.make, hands, dt, ground), still = moved.distanceTo(rig.at) < 2e-4 && Math.abs(rig.speed) < 0.01
      if (hit > 1.2) {
        if (hit > PACE.bang && rig.pieces.some(p => p.kind === 'tnt' && (ahead ? p.off.z < 0.01 : p.off.z > -0.01))) { const tip = rig.make.hz * (ahead ? -1 : 1), at = onRig(rig, w.set(0, rig.make.tall * 0.3, tip), new Vector3()); this.shatter(rig, at, new Vector3(-Math.sin(rig.yaw), 0.4, -Math.cos(rig.yaw)).multiplyScalar(ahead ? 2 : -2), now); continue }
        this.show.scrape(rig.at, Math.min(1, hit / 9))
      }
      // ---- Nobody at the wheel. It stops, and turns itself off, and after that it is only a matter of time.
      if (!driver) { rig.left += dt; if (rig.on && still && rig.left > RIG.stalls) this.flip(rig, false); else if (!rig.on && !rig.parking && rig.left > RIG.rusts && !rig.pieces.some(p => this.sitting(p.id))) { yard.send({ kind: 'rig-break', id: rig.id, at: three(rig.at), push: [0, 0, 0] }); this.break(rig, rig.at, new Vector3(), now, me, 'quiet'); continue } } else rig.left = 0
      if (rig.parking && still && rig.power < 0.35) { const seats = settle(yard.bricks, rig.pieces, rig.id, rig); if (seats) { yard.send({ kind: 'rig-park', id: rig.id, seats: rig.pieces.map((p, i) => [p.id, ...seats[i]]) }); this.park(rig, new Map(rig.pieces.map((p, i) => [p.id, seats[i]])), me); continue } rig.parking = false; this.pose(rig); if (driver === me || !driver) this.show.say('No studs here.', 'It stays in one piece where it is. Turn it off over the board and it will click back on.') }
      if (send && (!still || rig.on)) this.pose(rig)
    }
  }
  private park(rig: Rig, seats: ReadonlyMap<string, Seat>, by: string) {
    this.all.delete(rig.id); const { bricks } = this.yard; for (const p of rig.pieces) { const set = seats.get(p.id), at = onRig(rig, p.off, new Vector3()), fits = set && bricks.fits(p.kind, set); bricks.add({ id: p.id, kind: p.kind, tint: p.tint, by, at: fits ? seatAt(p.kind, set) : at, turn: tilt(rig, new Quaternion()).multiply(seatTurn(p.quarter, turnBy)), set: fits ? set : null }) } this.show.locked(rig.at, rig.pieces.length)
  }

  // ---- News
  private news(rig: Rig): PoseNews { const lean = (n: number) => f(Math.max(-1.5, Math.min(1.5, n))); return { at: three(rig.at), yaw: f(turn(rig.yaw)), lean: [lean(rig.pitch), lean(rig.roll)], speed: f(Math.max(-4, Math.min(4, rig.speed))), power: f(rig.power), burn: f(rig.burn), aim: [f(rig.aim[0]), f(rig.aim[1])], on: rig.on } }
  private pose(rig: Rig) { this.yard.send({ kind: 'rig-at', id: rig.id, pose: this.news(rig) }) }
  tell(rig: Rig, to?: string) { this.yard.send({ kind: 'rig', id: rig.id, pieces: rig.pieces.map((p): PieceNews => [p.id, KINDS.indexOf(p.kind), p.tint, ...p.seat]), pose: this.news(rig) }, to) }
  /** Somebody new. Whoever has been here the longest tells them. */
  greet(to: string) { for (const rig of this.all.values()) this.tell(rig, to) }
  hear(from: string, play: RigNews | { kind: string }, now: number) {
    const news = play as RigNews; switch (news.kind) {
      case 'rig': {
        const had = this.all.get(news.id); if (had && this.boss(had) === this.yard.me() && had.on) { this.tell(had, from); return } const list = news.pieces.map(([id, kind, tint, i, j, level, t]) => ({ id, kind: KINDS[kind], tint, set: [i, j, level, t] as Seat })), made = assemble(list, news.id); if (!made) return
        const at = new Vector3(...news.pose.at), rig = this.build(news.id, made.pieces, news.pose, from); if (!had && news.pose.on) this.show.start(at, false); rig.told = news.pose; rig.heard = now; break
      }
      case 'rig-at': { const rig = this.all.get(news.id); if (!rig) return; const driver = this.driver(rig); if (driver && driver !== from) return; if (rig.on !== news.pose.on) { if (news.pose.on) this.show.start(rig.at, false); else this.show.stop(rig.at) } rig.by = from; rig.on = news.pose.on; rig.parking = false; rig.told = news.pose; rig.heard = now; if (rig.at.distanceTo(v.set(...news.pose.at)) > 1.2) rig.at.copy(v); break }
      case 'rig-key': { const rig = this.all.get(news.id); if (rig && this.boss(rig) === this.yard.me()) this.flip(rig, false); break }
      case 'rig-park': { const rig = this.all.get(news.id); if (!rig || this.driver(rig) && this.driver(rig) !== from) return; this.park(rig, new Map(news.seats.map(([id, ...seat]) => [id, seat as Seat])), from); break }
      case 'rig-break': { const rig = this.all.get(news.id); if (rig) { const push = new Vector3(...news.push); this.break(rig, new Vector3(...news.at), push, now, from, push.lengthSq() ? 'bang' : 'quiet') } break }
      case 'rig-dart': this.show.dart(new Vector3(...news.from), new Vector3(...news.to), !!news.who, false); if (news.who === this.yard.me()) this.yard.stung(v.set(...news.to).sub(w.set(...news.from)).setLength(1).clone(), now); break
    }
  }
  /** Somebody has said something about a brick that is in one of these. If it is not theirs to say, it is still in it. */
  keep(from: string, ids: readonly string[]) { for (const id of ids) { const there = this.holding(id); if (there && this.boss(there.rig) !== from) this.yard.bricks.remove(id); else if (there) this.all.delete(there.rig.id) } }
}
