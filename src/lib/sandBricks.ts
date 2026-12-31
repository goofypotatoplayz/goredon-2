import { Quaternion, Vector3 } from 'three'
import { Asking } from './asking'
import { Rigs, type Yard } from './brickRigs'
import { BATCH, MOST_BRICKS, toNews, type BrickNews, type MiniPlay } from './colossal'
import { BOARD, Bricks, eachCell, gapTo, halves, STUDS, TINTS, type Brick, type BrickKind, type Seat, type Triple } from './colossalBricks'
import { roofAt } from './sandHall'
import { BRICK_PANEL, BRICK_YARD, built as standing, canDie, SANDBOX, sandboxSolids } from './sandbox'
import type { NetworkPlayer } from './multiplayer'
import type { Solid } from './solids'

/**
 * THE SAME BRICKS, OUT IN THE SANDBOX, five times the size, so that anybody who is their proper size can sit in one. A board metre in here is five
 * of anybody else's: everything about bricks is sums in board metres (lib/colossalBricks.ts), and only what people stand on is not.
 *
 * It says the same things to other people as the bedroom does. Nobody hears any of it unless they are on the same map.
 */
const { scale: S, studs, half } = BRICK_YARD, X = SANDBOX.x + BRICK_YARD.x, Z = SANDBOX.z + BRICK_YARD.z, EDGE = (STUDS - studs) / 2
/** From the board's metres to everybody's, and back. Both of them move what they are given. */
export const SPOT = { scale: S, out: (at: Vector3) => at.multiplyScalar(S).setX(at.x + X).setZ(at.z + Z), into: (at: Vector3) => at.setX(at.x - X).setZ(at.z - Z).multiplyScalar(1 / S) } as const
/** How long one lies about for before it goes, and how many it takes for the ones nobody is using to start going early */
export const TIDY = { lasts: 60, goes: 1.2 } as const
const NOTHING: readonly Solid[] = [], EVERY = 0.066, LOW = 9
const shift = (s: Solid, by: number): Solid => ({ ...s, x: (s.x - X) * by, z: (s.z - Z) * by, hx: s.hx * by, hz: s.hz * by, bottom: s.bottom * by, top: s.top * by })
/** The ones worth asking about: there is only so far up a thing like this can go */
const still = sandboxSolids.filter(s => s.bottom < roofAt(0) && !s.gone), wall = (x: number, z: number, hx: number, hz: number): Solid => ({ x: x + SANDBOX.x, z: z + SANDBOX.z, hx, hz, bottom: 0, top: 20 }), WALLS = [wall(-35, 0, 1.2, 36), wall(35, 0, 1.2, 36), wall(0, -35, 36, 1.2), wall(0, 35, 36, 1.2)]
/** Everything that was here before anybody built anything, every four metres, in the metres of whoever is driving */
const CELL = 4, grid = new Map<number, Solid[]>(), key = (i: number, j: number) => (i + 64) * 256 + j + 64
for (const s of still.map(s => shift(s, 1))) { const far = s.yaw ? Math.hypot(s.hx, s.hz) : 0, x = (far || s.hx) + 2.6, z = (far || s.hz) + 2.6; for (let i = Math.floor((s.x - x) / CELL); i <= Math.floor((s.x + x) / CELL); i++) for (let j = Math.floor((s.z - z) / CELL); j <= Math.floor((s.z + z) / CELL); j++) { const k = key(i, j), has = grid.get(k); if (has) has.push(s); else grid.set(k, [s]) } }

/** Only the middle of a board that size is out here */
class Slab extends Bricks { fits(kind: BrickKind, seat: Seat): boolean { const odd = seat[3] % 2, h = halves(kind), wide = Math.round(h[odd ? 2 : 0] / 0.04), deep = Math.round(h[odd ? 0 : 2] / 0.04); return seat[0] >= EDGE && seat[1] >= EDGE && seat[0] + wide <= STUDS - EDGE && seat[1] + deep <= STUDS - EDGE && super.fits(kind, seat) } }

/** Which buttons there are, and which of those is more than one brick */
export const STOCK = ['two-four', 'two-two', 'two-six', 'one-four', 'one-two', 'slope', 'window', 'stairs', 'tile', 'sheet', 'plate', 'panel', 'wall', 'driver', 'seat', 'wheel', 'rotor', 'jet', 'turret', 'tnt'] as const satisfies readonly BrickKind[]
export type Model = 'car' | 'copter'
/** One of each that goes, for anybody who would rather start with something that works. From the corner of it, and the seat looks along -z. */
export const MODELS: Record<Model, readonly (readonly [BrickKind, Seat, tint: number])[]> = {
  car: [...[[0, 0], [3, 0], [0, 5], [3, 5]].map(([i, j]) => ['wheel', [i, j, 0, 0], 6] as const satisfies [BrickKind, Seat, number]), ['two-six', [0, 0, 2, 1], 0], ['two-six', [2, 0, 2, 1], 0], ['two-two', [0, 6, 2, 0], 0], ['two-two', [2, 6, 2, 0], 0], ['tnt', [0, 0, 3, 0], 2], ['driver', [0, 2, 3, 0], 1], ['turret', [2, 2, 3, 0], 6], ['seat', [0, 5, 3, 0], 1], ['jet', [2, 6, 3, 0], 6]],
  copter: [['two-six', [2, 0, 0, 1], 2], ['driver', [2, 0, 1, 0], 6], ['seat', [2, 3, 1, 0], 6], ['pillar', [2, 5, 1, 0], 2], ['two-six', [2, 1, 4, 1], 3], ['rotor', [2, 1, 5, 0], 6], ['rotor', [2, 5, 5, 0], 6]],
}
interface Show { click(at: Vector3): void; clack(at: Vector3, many: number): void; land(at: Vector3, hard: number): void; /** A dart has got somebody made of sacking */ dummy(id: string, way: Vector3): void }
const quiet: Show = { click() {}, clack() {}, land() {}, dummy() {} }
type Someone = Pick<NetworkPlayer, 'id' | 'map' | 'head' | 'cart'>
/** What the sandbox can do to whoever is in this game. Filled in by components/SandBricks.tsx. */
export interface Fate { /** A size and a state to be sat in something */ fits(): boolean; launch(at: Vector3 | null, going: Vector3): void; hurt(hard: number, how: 'boom' | 'fist', going: Vector3): void; dummy(from: Vector3, way: Vector3, far: number): { id: string; at: number } | null }
const harmless: Fate = { fits: () => false, launch() {}, hurt() {}, dummy: () => null }
const v = new Vector3(), w = new Vector3(), round = (n: number) => Math.round(n * 1e4) / 1e4, three = (a: Vector3): Triple => [round(a.x), round(a.y), round(a.z)]

export const sand = {
  bricks: new Slab([{ x: 0, z: 0, hx: half / S, hz: half / S, bottom: 0, top: BOARD }, ...[...still, ...WALLS].map(s => shift(s, 1 / S))], [11.1, 7.7, 3]),
  me: '', players: new Map() as ReadonlyMap<string, Someone>, send: (() => {}) as (play: MiniPlay, to?: string) => void, show: quiet, fate: harmless, head: new Vector3(),
  tint: 0, made: 0, asks: new Asking(), told: 0, tin: null as readonly Solid[] | null,
  /** What is in each hand, by which controller that is, and in the hand of somebody with a mouse, which is the second of them */
  hands: [null, null] as [string | null, string | null],
  /** F is for a brick just now, and whether it has been pressed */
  wants: false, pressed: false,
  start(me: string, players: ReadonlyMap<string, Someone>, send: (play: MiniPlay, to?: string) => void, fate: Fate) { sand.clear(); Object.assign(sand, { me, players, send, fate }); const before = standing.near; standing.near = sand.stood; return () => { standing.near = before; sand.clear(); Object.assign(sand, { fate: harmless, show: quiet, send: () => {} }) } },
  clear() { sand.asks.reset(); sand.bricks.clear(); sandRigs.reset(); sand.hands = [null, null]; sand.wants = sand.pressed = false; sand.tint = 0; sand.tin = null },
  here: () => [...sand.players.values()].filter(p => p.map === 'sandbox' && p.id !== sand.me),
  eldest: (but?: string) => [sand.me, ...sand.here().map(p => p.id)].filter(id => id !== but).sort()[0] ?? sand.me,

  // ---- One brick at a time
  tell(list: readonly Brick[], to?: string) { for (let i = 0; i < list.length; i += BATCH) sand.send({ kind: 'bricks', list: list.slice(i, i + BATCH).map(toNews) }, to) },
  gone(ids: string[]) { for (const id of ids) sand.bricks.remove(id); sand.hands = sand.hands.map(h => h && ids.includes(h) ? null : h) as [string | null, string | null]; if (ids.length) sand.send({ kind: 'brick-gone', ids }) },
  /** Onto the floor in front of the machine, which is as far as the machine goes */
  make(kind: BrickKind, now: number, tint = sand.tint, luck: () => number = Math.random): Brick | null {
    const { all } = sand.bricks; if (all.size >= MOST_BRICKS) { const old = [...all.values()].filter(b => !b.set && b.hand === null).sort((a, b) => a.born - b.born)[0]; if (!old) return null; sand.gone([old.id]) }
    const at = SPOT.into(v.set(SANDBOX.x + BRICK_PANEL.x - 2, 1.4, SANDBOX.z + BRICK_PANEL.z + 1.4 + (luck() - 0.5) * 1.6)).clone(), brick = sand.bricks.add({ id: `${sand.me}:s${++sand.made}:${Math.floor(now).toString(36)}`, kind, tint: tint % TINTS.length, by: sand.me, born: now, at, going: new Vector3((luck() - 0.5) * 0.2, 0.3, (luck() - 0.5) * 0.2) }); brick.turn.setFromAxisAngle(w.set(0, 1, 0), Math.PI / 2); sand.tell([brick]); return brick
  },
  /** A whole one, straight onto the board, wherever there is room. Which seat to get in, or null if there is nowhere. */
  model(which: Model, now: number): string | null {
    const parts = MODELS[which], { bricks } = sand; if (bricks.all.size + parts.length > MOST_BRICKS) return null; const spots: [number, number][] = []; for (let i = 0; i < studs; i++) for (let j = 0; j < studs; j++) spots.push([EDGE + i, EDGE + j]); const mid = STUDS / 2 - 3; spots.sort((a, b) => Math.hypot(a[0] - mid, a[1] - mid) - Math.hypot(b[0] - mid, b[1] - mid))
    // Not touching anything else, or it will turn out to be part of it
    const spot = spots.find(([i, j]) => { for (let a = -1; a < 8; a++) for (let b = -1; b < 9; b++) for (let l = 0; l < 7; l++) if (bricks.taken.has(l * 4096 + (j + b) * 64 + i + a)) return false; return parts.every(([kind, [a, b, l, t]]) => bricks.fits(kind, [a + i, b + j, l, t])) }); if (!spot) return null
    let seat: string | null = null; const laid = parts.map(([kind, [a, b, l, t], tint]) => { const one = bricks.add({ id: `${sand.me}:s${++sand.made}:${Math.floor(now).toString(36)}`, kind, tint, by: sand.me, born: now, set: [a + spot[0], b + spot[1], l, t] }); if (kind === 'driver') seat = one.id; return one }); sand.tell(laid); sand.show.click(laid[0].at); return seat
  },
  take(b: Brick, hand: 0 | 1) { b.hand = hand; b.by = sand.me; b.rest = false; b.still = b.idle = 0; b.told = null; sand.hands[hand] = b.id; sand.tell([b]); sand.wake(b.at, 0.3) },
  held(hand: 0 | 1): Brick | null { const id = sand.hands[hand], b = id ? sand.bricks.all.get(id) : undefined; if (id && (!b || b.hand !== hand)) sand.hands[hand] = null; return b && b.hand === hand ? b : null },
  put(b: Brick, seat: Seat | null, going?: Vector3, spin?: Vector3): boolean {
    if (b.hand !== null) sand.hands[b.hand as 0 | 1] = null; b.hand = null; b.by = sand.me; if (seat && sand.bricks.held(b.kind, seat) && sand.bricks.push(b, seat)) { sand.tell([b]); sand.show.click(b.at); return true }
    b.rest = false; b.still = 0; b.going.copy(going ?? v.set(0, 0, 0)).clampLength(0, 4); b.spin.copy(spin ?? v.set(0, 0, 0)).clampLength(0, 12); sand.tell([b]); return false
  },
  /** One off the board and into a hand, and down comes whatever it was holding up */
  pluck(b: Brick, hand: 0 | 1): number { const at = b.at.clone(), over = sand.bricks.pluck(b); sand.take(b, hand); sand.show.clack(at, 1 + over.length); if (over.length) { const push = new Vector3(0, 0.2, 0); sand.bricks.scatter(over, at, push, sand.me); sand.send({ kind: 'brick-break', ids: over, at: three(at), push: three(push) }) } sand.wake(at, 0.7); return over.length },
  wake(at: Vector3, reach: number) { for (const b of sand.bricks.all.values()) if (!b.set && b.rest && b.at.distanceTo(at) < reach) { b.rest = false; b.still = 0; b.by = sand.me } },
  /** Anything built, hit by something that size going that way. How many that knocked off. */
  smash(at: Vector3, going: Vector3, reach: number): number {
    const ids = sand.bricks.broken(at, reach); if (!ids.length) return 0; const push = v.copy(going).clampLength(0, 5).clone(); sand.bricks.scatter(ids, at, push, sand.me); sand.wake(at, 0.7); sand.show.clack(at, ids.length); sand.send({ kind: 'brick-break', ids, at: three(at), push: three(push) }); return ids.length
  },
  /** The same for something with somebody in it. Nothing on the sofa's side of the line can hurt anybody, and that goes for this too. */
  slap(at: Vector3, going: Vector3, now: number, reach: number): boolean { return canDie(SPOT.out(w.copy(at))) && sandRigs.slap(at, going, now, reach) },
  /** The nearest loose one to a hand, or the nearest that is on */
  near(at: Vector3, reach: number, set: boolean): Brick | null { let best: Brick | null = null, close = reach; for (const b of sand.bricks.all.values()) { if (!!b.set !== set || b.hand !== null) continue; const d = gapTo(b, at); if (d < close) { close = d; best = b } } return best },
  /** The first brick or bit of board somebody is looking at, and which brick. Everything here is board metres. */
  looks(eye: Vector3, way: Vector3, far: number): { at: Vector3; brick: Brick | null } | null {
    const at = new Vector3(); for (let t = 0.04; t < far; t += 0.014) { at.copy(eye).addScaledVector(way, t); const [b] = sand.bricks.touching(at, 0.004); if (b) return { at, brick: b }; for (const loose of sand.bricks.all.values()) if (!loose.set && loose.hand === null && gapTo(loose, at) < 0.012) return { at, brick: loose }; if (at.y < BOARD && Math.abs(at.x) < half / S && Math.abs(at.z) < half / S) return { at, brick: null }; if (at.y < 0) return null } return null
  },

  // ---- What people say
  learn(news: BrickNews, from: string, now: number) {
    const { bricks } = sand; let b = bricks.all.get(news.id); const at = new Vector3(...news.at), turn = new Quaternion(...news.turn).normalize(); if (!b) { if (bricks.all.size >= MOST_BRICKS + 40) return; b = bricks.add({ id: news.id, kind: news.kind, tint: news.tint, at: at.clone(), turn: turn.clone(), born: now }) } b.idle = 0; if (b.hand !== null) sand.hands[b.hand as 0 | 1] = null
    if (news.set) {
      if (b.set && b.set.every((n, i) => n === news.set![i])) return; bricks.pull(b); b.hand = null; b.by = from; const there = new Set<string>(), slip = (o: Brick) => { bricks.pull(o); o.rest = false; o.told = null; o.still = 0 }; eachCell(b.kind, news.set, k => { const id = bricks.taken.get(k); if (id) there.add(id) })
      if (there.size && [...there].every(id => b.id < id)) { for (const id of there) slip(bricks.all.get(id)!); for (const id of bricks.adrift(new Set())) slip(bricks.all.get(id)!) } if (!bricks.fits(b.kind, news.set)) { b.at.copy(at); b.turn.copy(turn); slip(b); return } if (bricks.push(b, news.set)) sand.show.click(b.at); return
    }
    if (b.set) bricks.pull(b); b.hand = null; b.by = from; b.told = { at, turn, when: now }; b.going.set(...news.going); b.spin.set(...news.spin); b.still = 0; b.rest = !!news.rest; if (b.rest) { b.at.copy(at); b.turn.copy(turn); b.told = null; b.fast = 0 }
  },
  hear(from: string, play: { kind: string }, now: number) {
    const news = play as MiniPlay, { bricks } = sand; switch (news.kind) {
      case 'bricks': for (const b of news.list) sand.learn(b, from, now); sandRigs.keep(from, news.list.map(b => b.id)); break
      case 'bricks-please': if (sand.eldest(from) === sand.me) { sand.tell([...bricks.all.values()], from); sandRigs.greet(from) } break
      case 'brick-moves': for (const [id, x, y, z, qx, qy, qz, qw, fast] of news.list) { const b = bricks.all.get(id); if (!b || b.set || b.hand !== null) continue; b.fast = fast; b.idle = 0; b.by = from; b.rest = false; b.told = { at: new Vector3(x, y, z), turn: new Quaternion(qx, qy, qz, qw).normalize(), when: now } } break
      case 'brick-break': { const at = new Vector3(...news.at); bricks.scatter(news.ids, at, new Vector3(...news.push), from); sand.show.clack(at, news.ids.length); break }
      case 'brick-gone': for (const id of news.ids) bricks.remove(id); break
      default: sandRigs.hear(from, news, now)
    }
  },

  // ---- Every frame
  step(dt: number, now: number, stick: Parameters<Rigs['step']>[2], aim: Vector3 | null) {
    const { bricks } = sand, others = sand.here(), known = (id: string) => id === sand.me || others.some(p => p.id === id); if (sand.asks.due(now, others.length > 0)) sand.send({ kind: 'bricks-please' })
    const moving: Brick[] = [], litter: string[] = []; for (const b of [...bricks.all.values()]) {
      if (b.set || b.hand !== null) { b.idle = 0; if (b.hand !== null) { b.fast = 0; moving.push(b) } continue }
      if ((b.idle += dt) > TIDY.lasts && (b.by === sand.me || !known(b.by) && sand.eldest() === sand.me) || b.idle > TIDY.lasts + 6) { litter.push(b.id); continue } if (b.rest) continue
      if (b.by !== sand.me && !known(b.by) && sand.eldest() === sand.me) { b.by = sand.me; b.told = null }
      if (b.by === sand.me) { const hard = bricks.tumble(b, dt); if (hard > 0.4 && now - b.knocked > 90) { b.knocked = now; sand.show.land(b.at, hard) } if (b.rest) sand.tell([b]); else moving.push(b) } else if (b.told) { const k = Math.min(1, dt * 16); b.at.lerp(b.told.at, k); b.turn.slerp(b.told.turn, k) } else { bricks.tumble(b, dt); b.rest = false }
    }
    sand.gone(litter); if (moving.length && moving.length < 80) bricks.jostle(moving)
    if ((sand.told += dt) > EVERY && moving.length) { sand.told = 0; for (let i = 0; i < moving.length; i += BATCH) sand.send({ kind: 'brick-moves', list: moving.slice(i, i + BATCH).map(b => [b.id, round(b.at.x), round(b.at.y), round(b.at.z), round(b.turn.x), round(b.turn.y), round(b.turn.z), round(b.turn.w), b.hand === null ? Math.min(39, round(b.going.length())) : 0]) }) }
    sandRigs.step(dt, now, stick, aim); sand.tin = sandRigs.all.size ? sandRigs.boxes().map(s => ({ ...s, x: s.x + X, z: s.z + Z })) : null
  },
  /** What anybody could be stood on or walk into that was not here when they arrived, in the ordinary way of measuring */
  stood(p: { x: number; z: number }): readonly Solid[] { const x = p.x - X, z = p.z - Z, set = built(x, z), tin = sand.tin; if (!tin) return set; const by = tin.filter(s => Math.hypot(s.x - p.x, s.z - p.z) < Math.hypot(s.hx, s.hz) + 1.7); return by.length ? [...set, ...by] : set },
}
/** Everything pushed on, near there, in metres from the middle of the board. Worked out again whenever anybody pushes one on. */
let from = -1; const about = new Map<number, Solid[]>()
function built(x: number, z: number): readonly Solid[] {
  if (from !== sand.bricks.revision) { from = sand.bricks.revision; about.clear(); for (const b of sand.bricks.boxes()) { const s: Solid = { x: b.x * S + X, z: b.z * S + Z, hx: b.hx * S, hz: b.hz * S, bottom: b.bottom * S, top: b.top * S, ...(b.round && { round: true }) }; for (let i = Math.floor((b.x * S - s.hx - 1.6) / CELL); i <= Math.floor((b.x * S + s.hx + 1.6) / CELL); i++) for (let j = Math.floor((b.z * S - s.hz - 1.6) / CELL); j <= Math.floor((b.z * S + s.hz + 1.6) / CELL); j++) { const k = key(i, j), has = about.get(k); if (has) has.push(s); else about.set(k, [s]) } } }
  return about.size ? about.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NOTHING : NOTHING
}
const moved = new WeakMap<Solid, Solid>(), back = (s: Solid) => { let m = moved.get(s); if (!m) moved.set(s, m = { ...s, x: s.x - X, z: s.z - Z }); return m }

export const sandYard: Yard = {
  ground: { scale: S, near: (x, z) => { const fixed = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NOTHING, on = built(x, z); return on.length ? [...fixed, ...on.map(back)] : fixed }, bounds: { x0: -33.6 - BRICK_YARD.x, x1: 33.6 - BRICK_YARD.x, z0: -33.6 - BRICK_YARD.z, z1: 33.6 - BRICK_YARD.z, up: LOW } },
  get bricks() { return sand.bricks }, me: () => sand.me, others: () => sand.here(), send: (play, to) => sand.send(play, to), fits: () => sand.fate.fits(),
  put(at, going) { sand.fate.launch(SPOT.out(at.clone()), going) },
  kill(at) { const mid = SPOT.out(at.clone()), going = v.copy(sand.head).sub(mid).setY(0).normalize().multiplyScalar(4).setY(7).clone(); if (canDie(sand.head)) sand.fate.hurt(999, 'boom', going); else sand.fate.launch(null, going) },
  blast(at, big) { const mid = SPOT.out(at.clone()), far = sand.head.distanceTo(mid), reach = 4.5 * big; if (far > reach) return; const k = 1 - far / reach, going = v.copy(sand.head).sub(mid).setY(0).normalize().multiplyScalar(3 + k * 6).setY(3 + k * 4).clone(); sand.fate.launch(null, going); if (canDie(sand.head)) sand.fate.hurt(k * 70, 'boom', going) },
  trace(start, way, far) {
    const eye = SPOT.out(start.clone()), long = far * S; let near = long, who: string | undefined, dummy: string | null = null; const spot = new Vector3()
    for (const p of sand.here()) { const chest = w.set(p.head.position[0], p.head.position[1], p.head.position[2]); chest.y -= 0.35; const t = v.copy(chest).sub(eye).dot(way); if (t > 0.3 && t < near && spot.copy(eye).addScaledVector(way, t).distanceTo(chest) < 0.55) { near = t; who = p.id } }
    const sack = sand.fate.dummy(eye, way, near); if (sack) { near = sack.at; who = undefined; dummy = sack.id }
    for (let t = 0.2; t < near; t += 0.09) { spot.copy(eye).addScaledVector(way, t); const x = spot.x - X, z = spot.z - Z, inside = (s: Solid) => { if (spot.y > s.top || spot.y < s.bottom) return false; let dx = x - s.x, dz = z - s.z; if (s.yaw) { const c = Math.cos(s.yaw), k = Math.sin(s.yaw); [dx, dz] = [dx * c - dz * k, dx * k + dz * c] } return Math.abs(dx) < s.hx && Math.abs(dz) < s.hz }; if (spot.y < 0 || spot.y > roofAt(spot.x - SANDBOX.x) || Math.abs(spot.x - SANDBOX.x) > 34 || Math.abs(spot.z - SANDBOX.z) > 34 || sandYard.ground.near(x, z).some(inside)) { near = t; who = undefined; dummy = null; break } }
    if (dummy) sand.show.dummy(dummy, way.clone()); return { at: SPOT.into(eye.addScaledVector(way, near)), ...(who && { who }) }
  },
  stung(way) { if (sandRigs.mine) return; const going = way.clone().multiplyScalar(5).setY(3); sand.fate.launch(null, going); if (canDie(sand.head)) sand.fate.hurt(4, 'fist', going) },
}
export const sandRigs = new Rigs(sandYard)
