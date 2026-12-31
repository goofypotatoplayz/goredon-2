import { Euler, Quaternion, Vector3 } from 'three'
import { BOARD, footprint, HALF, KINDS, PITCH, PLANS, RISE, seatAt, STUDS, TINTS, type Brick, type BrickKind, type Bricks, type Seat, type Triple } from './colossalBricks'
import { collideSolids, solidFloor, type Solid } from './solids'

/**
 * THINGS PEOPLE HAVE BUILT AND THEN SAT IN. Turn the key and every brick joined to the seat comes with it, as one thing. What it does after
 * that depends on what is bolted to it: nothing without wheels, nothing much without enough of them, and up, if there is a rotor for every
 * wall. Turn it off again and it goes back onto the nearest studs with room for it.
 *
 * Bricks are measured in board metres. People, and how fast they think is fast, are in their own: `scale` of those to one of the others.
 */
export const MOST_PARTS = 90
/** What one wheel can carry, and one rotor. A 2x4 weighs eight. */
export const CARRIES = { wheel: 24, rotor: 34 } as const
/** In the metres of whoever is driving */
export const PACE = { wheels: 6.4, back: 2.6, pulls: 7, turns: 2.2, air: 8, climbs: 4.6, spools: 0.85, jet: 3.4, most: 14, falls: 6, sled: 2.2, /** Hitting something this fast sets off anything on the front that is waiting for that */ bang: 3 } as const
/** Everything joined to a brick, and everything joined to that, by studs. The board does not count, or nobody would ever leave it. */
export function getConnectedBricks(bricks: Bricks, start: string): string[] {
  const first = bricks.all.get(start); if (!first?.set) return []; const found = new Set([start]), next = [first]
  while (next.length) for (const id of bricks.joined(next.pop()!)) if (!found.has(id)) { found.add(id); next.push(bricks.all.get(id)!) }
  return [...found]
}

/** One brick of one: which studs it was on when the key went in, and where that is from the middle of the bottom of the whole thing, with the driver looking along -z */
export interface Piece { id: string; kind: BrickKind; tint: number; seat: Seat; off: Vector3; quarter: number }
export interface Make { weight: number; wheels: number; /** On sideways. They hold it up and that is all they do. */ sideways: number; rotors: number; /** Jets pointing the right way, less the ones that are not */ jets: number; guns: number; tnt: number; seats: number; /** Half of it across and along, and all of it up, in board metres */ hx: number; hz: number; tall: number }
export const heft = (kind: BrickKind): number => { const p = PLANS[kind], solid = kind === 'driver' || kind === 'seat' || kind === 'rotor' || kind === 'turret' ? 0.5 : kind === 'wheel' ? 0.75 : 1; let cells = 0; for (let a = 0; a < p.wide; a++) for (let b = 0; b < p.deep; b++) if (!p.fills || p.fills(a, b)) cells++; return cells * p.tall * solid }
const mod = (n: number) => ((n % 4) + 4) % 4
/** Quarter turns, about straight up, the way three turns things */
const about = (x: number, z: number, quarter: number): [number, number] => { switch (mod(quarter)) { case 1: return [z, -x]; case 2: return [-x, -z]; case 3: return [-z, x]; default: return [x, z] } }
/** A heap of bricks with a driver in it, as one thing: its pieces, and where the middle of the bottom of it is */
export function assemble(list: readonly Pick<Brick, 'id' | 'kind' | 'tint' | 'set'>[], driver: string): { pieces: Piece[]; at: Vector3; yaw: number } | null {
  const key = list.find(b => b.id === driver); if (!key?.set || key.kind !== 'driver' || list.some(b => !b.set)) return null
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, low = Infinity; for (const b of list) { const [i, j, level, turn] = b.set!, [w, d] = footprint(b.kind, turn); x0 = Math.min(x0, i); x1 = Math.max(x1, i + w); z0 = Math.min(z0, j); z1 = Math.max(z1, j + d); low = Math.min(low, level) }
  const at = new Vector3((x0 + x1) / 2 * PITCH - HALF, BOARD + low * RISE, (z0 + z1) / 2 * PITCH - HALF), faces = key.set[3]
  const pieces = list.map((b): Piece => { const off = seatAt(b.kind, b.set!).sub(at), [x, z] = about(off.x, off.z, -faces); return { id: b.id, kind: b.kind, tint: b.tint, seat: [...b.set!] as Seat, off: off.set(x, off.y, z), quarter: mod(b.set![3] - faces) } })
  return { pieces, at, yaw: faces * Math.PI / 2 }
}
/** What there is of it, and so what it can be expected to do */
export function madeOf(pieces: readonly Piece[]): Make {
  const m: Make = { weight: 0, wheels: 0, sideways: 0, rotors: 0, jets: 0, guns: 0, tnt: 0, seats: 0, hx: 0, hz: 0, tall: 0 }
  for (const p of pieces) {
    m.weight += heft(p.kind); const [w, d] = footprint(p.kind, p.quarter); m.hx = Math.max(m.hx, Math.abs(p.off.x) + w * PITCH / 2); m.hz = Math.max(m.hz, Math.abs(p.off.z) + d * PITCH / 2); m.tall = Math.max(m.tall, p.off.y + PLANS[p.kind].tall * RISE / 2)
    if (p.kind === 'wheel') { if (p.quarter % 2) m.sideways++; else m.wheels++ } else if (p.kind === 'rotor') m.rotors++; else if (p.kind === 'jet') m.jets += p.quarter === 0 ? 1 : p.quarter === 2 ? -1 : 0; else if (p.kind === 'turret') m.guns++; else if (p.kind === 'tnt') m.tnt++; else if (p.kind === 'driver' || p.kind === 'seat') m.seats++
  }
  return m
}
/** How much of its best a set of wheels can manage under that much, nothing to one. One wheel is not a set. */
export const rolls = (m: Pick<Make, 'wheels' | 'weight'>): number => m.wheels < 2 ? 0 : Math.max(0, Math.min(1, 1.3 - m.weight / (m.wheels * CARRIES.wheel)))
/** How much lift there is left over once it is off the floor, against what it weighs. Less than nothing, and it is not leaving. */
export const lifts = (m: Pick<Make, 'rotors' | 'weight'>): number => m.rotors ? m.rotors * CARRIES.rotor / Math.max(1, m.weight) - 1 : -1
/** What is wrong with it, for whoever has just pressed the button and is waiting for something to happen */
export function trouble(m: Make): string | null {
  if (rolls(m) > 0 || lifts(m) > 0) return null
  if (m.rotors) return `It is too heavy for ${m.rotors === 1 ? 'one rotor' : 'those rotors'}. Another rotor, or fewer bricks.`
  if (m.wheels >= 2) return 'It is too heavy for that many wheels. More wheels, or fewer bricks.'
  if (m.sideways) return 'The wheels are on sideways. They go along the sides, facing the way the seat does.'
  if (m.wheels) return 'One wheel. It needs at least two.'
  return m.jets > 0 ? 'No wheels, so it will only slide. There is a jet, though.' : 'No wheels and no rotor. It is a chair.'
}

// ---- Going anywhere ----------------------------------------------------------------------------------
export interface Rolling { at: Vector3; yaw: number; speed: number; climb: number; pitch: number; roll: number; steer: number; /** How fast its rotors are going round, 0 to 1 */ power: number; /** Board metres gone, for the tyres */ rolled: number; /** Whether the jets are lit, 0 to 1 */ burn: number }
export interface Stick { go: number; steer: number; lift: number; boost: boolean }
/** Where it is being driven: how many of the driver's metres to a board metre, what is in the way, in the driver's metres from the middle of the board, and how far there is to go before the walls */
export interface Ground { scale: number; near(x: number, z: number): readonly Solid[]; bounds: { x0: number; x1: number; z0: number; z1: number; up: number } }
const towards = (from: number, to: number, by: number) => from < to ? Math.min(to, from + by) : Math.max(to, from - by), clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
const body = new Vector3(), before = new Vector3(), going = new Vector3(), probe = new Vector3(), was = new Vector3()
/** Round enough, all the way along it: how far from the middle each of the circles it is made of goes, and how big they are */
export function circles(hx: number, hz: number): { along: number[]; wide: boolean; r: number } { const wide = hx > hz, long = Math.max(hx, hz), r = Math.min(hx, hz), many = Math.min(7, Math.max(1, Math.ceil(long / r - 0.05))); return { wide, r, along: Array.from({ length: many }, (_, i) => many === 1 ? 0 : (i / (many - 1) * 2 - 1) * (long - r)) } }
/** One step of it. Says how fast it was going into whatever it hit, in the metres of whoever felt it, and whether it was going forwards at the time. */
export function drive(r: Rolling, m: Make, stick: Stick | null, dt: number, ground: Ground): { hit: number; ahead: boolean } {
  const S = ground.scale, wheels = rolls(m), spare = lifts(m), go = stick?.go ?? 0, boost = !!stick?.boost && m.jets !== 0; body.copy(r.at).multiplyScalar(S); before.copy(body); const turned = r.yaw
  let speed = r.speed * S, climb = r.climb * S; const { near, bounds } = ground
  r.power = towards(r.power, stick && m.rotors ? 1 : 0, dt * (stick ? PACE.spools : 0.4)); r.burn = towards(r.burn, boost ? 1 : 0, dt * 6)
  const low = floorOf(body, turned, m, ground, near), down = body.y <= low + 0.02, flies = spare > 0 && r.power > 0.7, air = !down
  // ---- Along
  const shove = m.jets * PACE.jet * clamp(46 / Math.max(1, m.weight), 0.35, 1.5) * r.burn, top = air ? (flies ? go * PACE.air * clamp(0.55 + spare * 0.5, 0.55, 1) : 0) : go * (go > 0 ? PACE.wheels : PACE.back) * wheels
  const sled = !air && !wheels ? clamp(shove, -PACE.sled, PACE.sled) : shove, want = clamp(top + sled, -PACE.most * 0.5, PACE.most), grip = air ? (flies ? 5 : 0.6) : wheels ? PACE.pulls * (Math.sign(want) !== Math.sign(speed) && speed ? 2 : 1) : 9
  speed = towards(speed, want, grip * dt * (boost ? 1.4 : 1)); r.steer = towards(r.steer, stick?.steer ?? 0, dt * 5)
  r.yaw -= r.steer * PACE.turns * dt * (air ? flies ? 0.85 : 0.1 : wheels ? clamp(speed / 2, -1, 1) : clamp(speed / 2, -0.4, 0.4))
  // ---- And up. Letting go of the stick keeps it more or less where it is, as long as somebody is holding it.
  if (flies && stick) climb = towards(climb, stick.lift * PACE.climbs * clamp(0.45 + spare, 0.45, 1) * (stick.lift < 0 ? 0.8 : 1), dt * 9); else climb = Math.max(spare > 0 && r.power > 0.25 ? -2.2 : -16, climb - PACE.falls * dt)
  const s = Math.sin(r.yaw), c = Math.cos(r.yaw); body.x -= s * speed * dt; body.z -= c * speed * dt; body.y += climb * dt; r.rolled += air ? 0 : speed * dt / S
  const reach = Math.min(m.hx, m.hz) * S, x = clamp(body.x, bounds.x0 + reach, bounds.x1 - reach), z = clamp(body.z, bounds.z0 + reach, bounds.z1 - reach); let hit = 0
  if (x !== body.x || z !== body.z) { const into = Math.abs(x - body.x) > Math.abs(z - body.z) ? Math.abs(s) : Math.abs(c); hit = Math.abs(speed) * into; body.x = x; body.z = z; speed *= 1 - into } if (body.y + m.tall * S > bounds.up) { body.y = bounds.up - m.tall * S; climb = Math.min(0, climb) }
  // ---- Out of anything it is in
  const { along, wide, r: round } = circles(m.hx, m.hz); for (const d of along) {
    const [ax, az] = wide ? [c, -s] : [s, c], [bx, bz] = wide ? [Math.cos(turned), -Math.sin(turned)] : [Math.sin(turned), Math.cos(turned)]; probe.set(body.x + ax * d * S, body.y, body.z + az * d * S); was.set(before.x + bx * d * S, before.y, before.z + bz * d * S); going.set(-s * speed, climb, -c * speed); const px = probe.x, pz = probe.z, quick = Math.hypot(going.x, going.z), rising = going.y
    const { pressing } = collideSolids(probe, was, going, near(probe.x, probe.z), m.tall * S, round * S * 0.96); if (rising > 0 && going.y === 0) { climb = 0; body.y = Math.min(body.y, probe.y) } if (!pressing) continue
    body.x += probe.x - px; body.z += probe.z - pz; const left = Math.hypot(going.x, going.z); hit = Math.max(hit, quick - left); speed = Math.sign(speed) * left
  }
  if (hit > 1.2) speed *= -0.25
  const floor = floorOf(body, r.yaw, m, ground, near); if (body.y <= floor) { if (climb < -7) hit = Math.max(hit, -climb * 0.6); body.y = floor; climb = Math.max(0, climb) } else if (down && climb <= 0 && body.y - floor < 0.36) body.y = Math.max(floor, body.y - dt * 4)
  r.pitch = towards(r.pitch, air && flies ? speed * 0.03 : clamp((want - speed) * -0.012, -0.08, 0.08), dt * 0.9); r.roll = towards(r.roll, r.steer * (air && flies ? 0.26 : speed * 0.012), dt * 1.2)
  const ahead = r.speed >= 0; r.speed = speed / S; r.climb = climb / S; r.at.copy(body).divideScalar(S); return { hit, ahead }
}
/** The highest thing under any of it. `at` is in the driver's metres. */
function floorOf(at: Vector3, yaw: number, m: Make, { scale: S }: Ground, near: Ground['near']): number { const { along, wide, r } = circles(m.hx, m.hz), s = Math.sin(yaw), c = Math.cos(yaw); let floor = 0; for (const d of along) { was.set(at.x + (wide ? c : s) * d * S, at.y, at.z + (wide ? -s : c) * d * S); floor = Math.max(floor, solidFloor(was, at.y, near(was.x, was.z), r * S * 0.9)) } return floor }

const tip = new Euler()
export const tilt = (r: Pick<Rolling, 'pitch' | 'yaw' | 'roll'>, out: Quaternion) => out.setFromEuler(tip.set(-r.pitch, r.yaw, -r.roll, 'YXZ'))
const lean = new Quaternion()
/** Where somewhere on it is, once it has moved */
export const onRig = (r: Pick<Rolling, 'at' | 'pitch' | 'yaw' | 'roll'>, off: Readonly<Vector3> | Triple, out: Vector3) => (Array.isArray(off) ? out.set(...off as Triple) : out.copy(off as Vector3)).applyQuaternion(tilt(r, lean)).add(r.at)

// ---- Putting it back ---------------------------------------------------------------------------------
/** The same bricks, turned round the driver by so many quarters, with the driver's corner on that stud */
export function turnedSeats(pieces: readonly Pick<Piece, 'kind' | 'seat'>[], driver: number, quarters: number, [I, J, L]: readonly [number, number, number]): Seat[] {
  const key = pieces[driver], [w0, d0] = footprint(key.kind, key.seat[3]), cx = key.seat[0] * 2 + w0, cz = key.seat[1] * 2 + d0, [W, D] = footprint(key.kind, mod(key.seat[3] + quarters))
  return pieces.map(({ kind, seat: [i, j, level, turn] }): Seat => { const [w, d] = footprint(kind, turn), [x, z] = about(i * 2 + w - cx, j * 2 + d - cz, quarters), next = mod(turn + quarters), [nw, nd] = footprint(kind, next); return [(I * 2 + W + x - nw) / 2, (J * 2 + D + z - nd) / 2, level - key.seat[2] + L, next] })
}
/** How many studs off it will look for somewhere to go */
export const LOOKS = 10
/** The nearest studs with room for all of it, square to the board, and on something. Null when there is no board there, or no room on it. */
export function settle(bricks: Bricks, pieces: readonly Piece[], driver: string, r: Pick<Rolling, 'at' | 'yaw'>): Seat[] | null {
  const n = pieces.findIndex(p => p.id === driver); if (n < 0) return null; const key = pieces[n], quarter = Math.round(r.yaw / (Math.PI / 2)), quarters = mod(quarter - key.seat[3]), s = Math.sin(r.yaw), c = Math.cos(r.yaw), x = r.at.x + key.off.x * c + key.off.z * s, z = r.at.z - key.off.x * s + key.off.z * c
  if (Math.abs(r.at.x) > HALF + PITCH * 2 || Math.abs(r.at.z) > HALF + PITCH * 2) return null
  const [w, d] = footprint(key.kind, mod(quarter)), I = Math.round((x + HALF) / PITCH - w / 2), J = Math.round((z + HALF) / PITCH - d / 2), under = Math.min(...pieces.map(p => p.seat[2])), low = Math.max(0, Math.round((r.at.y - BOARD) / RISE)), ways: { far: number; i: number; j: number; l: number }[] = []
  for (let l = Math.max(0, low - 2); l <= low + 3; l++) for (let i = -LOOKS; i <= LOOKS; i++) for (let j = -LOOKS; j <= LOOKS; j++) ways.push({ far: Math.hypot(i, j, (l - low) * (l < low ? 0.8 : 1.6)), i, j, l }); ways.sort((a, b) => a.far - b.far)
  const flat = turnedSeats(pieces, n, quarters, [0, 0, key.seat[2] - under]); for (const { i, j, l } of ways) {
    let on = false, fits = true; const seats: Seat[] = []; for (let k = 0; k < flat.length; k++) { const [a, b, level, turn] = flat[k], seat: Seat = [a + I + i, b + J + j, level + l, turn]; if (!bricks.fits(pieces[k].kind, seat)) { fits = false; break } on ||= bricks.held(pieces[k].kind, seat); seats.push(seat) }
    if (fits && on) return seats
  }
  return null
}

// ---- What people say to each other about it -----------------------------------------------------------
export type PieceNews = [id: string, kind: number, tint: number, i: number, j: number, level: number, turn: number]
export interface PoseNews { at: Triple; yaw: number; lean: [number, number]; speed: number; power: number; burn: number; /** Which way the guns are pointing: round, and up */ aim: [number, number]; on: boolean }
export type RigNews =
  /** A whole one: the key has gone in, or somebody has only just got here */
  | { kind: 'rig'; id: string; pieces: PieceNews[]; pose: PoseNews }
  | { kind: 'rig-at'; id: string; pose: PoseNews }
  /** Somebody has pressed the button on one that is not theirs */
  | { kind: 'rig-key'; id: string }
  /** Back onto the board, and which studs each of them has gone on */
  | { kind: 'rig-park'; id: string; seats: [id: string, i: number, j: number, level: number, turn: number][] }
  /** All of it, everywhere */
  | { kind: 'rig-break'; id: string; at: Triple; push: Triple }
  | { kind: 'rig-dart'; from: Triple; to: Triple; who?: string }
const named = (v: unknown): v is string => typeof v === 'string' && /^[\w:.-]{1,80}$/.test(v), fine = (n: unknown, most: number): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= most, three = (v: unknown, most: number): v is Triple => Array.isArray(v) && v.length === 3 && v.every(n => fine(n, most)), count = (v: unknown, most: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < most, FAR = 12
const studs = (i: unknown, j: unknown, l: unknown, t: unknown) => count(i, STUDS) && count(j, STUDS) && count(l, 28) && count(t, 4)
function readPose(value: unknown): PoseNews | null { const p = value as Partial<PoseNews> | null | undefined; return p && three(p.at, FAR) && fine(p.yaw, 7) && Array.isArray(p.lean) && p.lean.length === 2 && p.lean.every(n => fine(n, 1.6)) && fine(p.speed, 4) && fine(p.power, 1) && fine(p.burn, 1) && Array.isArray(p.aim) && p.aim.length === 2 && p.aim.every(n => fine(n, 7)) ? { at: p.at, yaw: p.yaw, lean: [p.lean[0], p.lean[1]], speed: p.speed, power: p.power, burn: p.burn, aim: [p.aim[0], p.aim[1]], on: p.on === true } : null }
/** Other people's games send these */
export function readRig(v: Record<string, unknown>): RigNews | null {
  switch (v.kind) {
    case 'rig': { const pose = readPose(v.pose), list = Array.isArray(v.pieces) && v.pieces.length <= MOST_PARTS ? v.pieces.filter((p): p is PieceNews => Array.isArray(p) && p.length === 7 && named(p[0]) && count(p[1], KINDS.length) && count(p[2], TINTS.length) && studs(p[3], p[4], p[5], p[6])) : []; return named(v.id) && pose && list.some(p => p[0] === v.id && KINDS[p[1]] === 'driver') && new Set(list.map(p => p[0])).size === list.length ? { kind: 'rig', id: v.id, pieces: list, pose } : null }
    case 'rig-at': { const pose = readPose(v.pose); return named(v.id) && pose ? { kind: 'rig-at', id: v.id, pose } : null }
    case 'rig-key': return named(v.id) ? { kind: 'rig-key', id: v.id } : null
    case 'rig-park': { const seats = Array.isArray(v.seats) ? v.seats.slice(0, MOST_PARTS).filter((s): s is [string, number, number, number, number] => Array.isArray(s) && s.length === 5 && named(s[0]) && studs(s[1], s[2], s[3], s[4])) : []; return named(v.id) && seats.length ? { kind: 'rig-park', id: v.id, seats } : null }
    case 'rig-break': return named(v.id) && three(v.at, FAR) && three(v.push, 12) ? { kind: 'rig-break', id: v.id, at: v.at, push: v.push } : null
    case 'rig-dart': return three(v.from, FAR) && three(v.to, FAR) ? { kind: 'rig-dart', from: v.from, to: v.to, ...(named(v.who) && { who: v.who }) } : null
    default: return null
  }
}
