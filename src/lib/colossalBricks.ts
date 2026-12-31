import { Matrix3, Matrix4, Quaternion, Vector3 } from 'three'
import type { Solid } from './solids'

/**
 * BRICKS. A green board with studs on it, and two dozen sorts of thing that go on that, five of which do something (lib/colossalWorks.ts). Everything in here is measured in the metres of
 * whoever is their proper size: a stud is eight centimetres from the next, which is most of the way up somebody who has been shrunk.
 */
export type Triple = [number, number, number]
export type Quad = [number, number, number, number]
/** From stud to stud, up from one row to the next, how many there are each way, and how high the top of the board is */
export const PITCH = 0.08, RISE = 0.096, STUDS = 48, BOARD = 0.05, HALF = STUDS * PITCH / 2, HIGHEST = 28
export const PLAIN = ['one-one', 'one-two', 'one-four', 'two-two', 'two-four', 'two-six', 'corner', 'round', 'pillar', 'curve', 'arch', 'stairs', 'slope', 'roof', 'fence', 'window', 'door'] as const
/** The ones with a motor in them, out of the other machine */
export const WORKING = ['drawbridge', 'gate', 'lift', 'turntable', 'springboard'] as const
/** And the ones somebody small can sit in, or would rather not be in front of: whatever a vehicle has in it that a wall has not (lib/brickVehicle.ts) */
export const VEHICLE = ['driver', 'seat', 'wheel', 'rotor', 'jet', 'turret', 'tnt'] as const
/** Big flat ones, for anybody who would like a floor or a wall and has not got all day: two smooth, one with studs all over it, and two that stand up */
export const FLAT = ['tile', 'sheet', 'plate', 'panel', 'wall'] as const
/** On the end, because everybody else is told which one by counting */
export const KINDS = [...PLAIN, ...WORKING, ...VEHICLE, ...FLAT] as const
export type VehicleKind = typeof VEHICLE[number]
export const drives = (kind: BrickKind): kind is VehicleKind => (VEHICLE as readonly BrickKind[]).includes(kind)
export type BrickKind = typeof KINDS[number]
export type WorkKind = typeof WORKING[number]
export const works = (kind: BrickKind): kind is WorkKind => (WORKING as readonly BrickKind[]).includes(kind)
/** A motor: where it has been told to go, how far it has got, and how fast. Nothing to all the way, except for a turntable, which counts in turns. */
export interface Gear { to: number; k: number; v: number; /** Ticks down after it has hit something */ stuck: number; /** Whoever pulled the lever last */ by: string }
export const geared = (kind: BrickKind): Gear | null => works(kind) ? { to: 0, k: 0, v: 0, stuck: 0, by: '' } : null
type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number]
interface Plan { name: string; /** Studs across, studs deep, and rows up */ wide: number; deep: number; tall: number; /** What there is to walk into, from the middle of its underneath */ boxes: readonly Box[]; round?: boolean; /** Which of the places it stands over it is really in, for the ones that go round a corner */ fills?: (a: number, b: number) => boolean; /** Whether there is a stud on top of it there */ stud: (a: number, b: number) => boolean }
const whole = (w: number, d: number, h: number): Box => [-w * PITCH / 2, w * PITCH / 2, 0, h * RISE, -d * PITCH / 2, d * PITCH / 2], yes = () => true
/** How thick a flat one is, lying down and standing up, and how much of a lip there is along both ends of the ones that stand up */
export const THIN = { down: 0.03, up: 0.026, lip: 0.022 } as const
const stood = (w: number, h: number): Box[] => [[-w * PITCH / 2, w * PITCH / 2, 0, h * RISE, -THIN.up / 2, THIN.up / 2], [-w * PITCH / 2, w * PITCH / 2, 0, THIN.lip, -PITCH / 2, PITCH / 2], [-w * PITCH / 2, w * PITCH / 2, h * RISE - THIN.lip, h * RISE, -PITCH / 2, PITCH / 2]]
/** A quarter of a round tower: four studs from the middle to the outside of it, and one thick */
export const BEND = { out: PITCH * 4, in: PITCH * 3 } as const
const bent = (a: number, b: number) => { const far = Math.hypot(a + 0.5, b + 0.5); return far > 3 && far < 4 }
/** Going up in steps, from the front to the back, over that much of how deep it is */
const steps = (many: number, wide: number, deep: number, high: number): Box[] => Array.from({ length: many }, (_, i): Box => [-wide * PITCH / 2, wide * PITCH / 2, i / many * high, (i + 1) / many * high, -deep * PITCH / 2, deep * PITCH / 2 - i / many * deep * PITCH])
export const PLANS: Record<BrickKind, Plan> = {
  'two-four': { name: '2x4', wide: 4, deep: 2, tall: 1, boxes: [whole(4, 2, 1)], stud: yes },
  'two-two': { name: '2x2', wide: 2, deep: 2, tall: 1, boxes: [whole(2, 2, 1)], stud: yes },
  'one-one': { name: '1x1', wide: 1, deep: 1, tall: 1, boxes: [whole(1, 1, 1)], stud: yes },
  'one-two': { name: '1x2', wide: 2, deep: 1, tall: 1, boxes: [whole(2, 1, 1)], stud: yes },
  'one-four': { name: '1x4', wide: 4, deep: 1, tall: 1, boxes: [whole(4, 1, 1)], stud: yes },
  'two-six': { name: '2x6', wide: 6, deep: 2, tall: 1, boxes: [whole(6, 2, 1)], stud: yes },
  corner: { name: 'Corner', wide: 2, deep: 2, tall: 1, boxes: [[-PITCH, PITCH, 0, RISE, -PITCH, 0], [-PITCH, 0, 0, RISE, 0, PITCH]], fills: (a, b) => !a || !b, stud: (a, b) => !a || !b },
  round: { name: 'Round', wide: 2, deep: 2, tall: 1, boxes: [whole(1.92, 1.92, 1)], round: true, stud: yes },
  curve: { name: 'Curved wall', wide: 4, deep: 4, tall: 3, boxes: Array.from({ length: 10 }, (_, i): Box => { const a = (i + 0.5) / 10 * Math.PI / 2, r = (BEND.in + BEND.out) / 2, x = Math.cos(a) * r - PITCH * 2, z = Math.sin(a) * r - PITCH * 2; return [x - 0.036, Math.min(PITCH * 2, x + 0.036), 0, RISE * 3, z - 0.036, Math.min(PITCH * 2, z + 0.036)] }), fills: bent, stud: bent },
  stairs: { name: 'Stairs', wide: 2, deep: 4, tall: 3, boxes: steps(12, 2, 4, RISE * 3), stud: (_, b) => b === 0 },
  roof: { name: 'Roof tile', wide: 4, deep: 3, tall: 2, boxes: steps(7, 4, 3, RISE * 2), stud: (_, b) => b === 0 },
  fence: { name: 'Fence', wide: 4, deep: 1, tall: 2, boxes: [[-PITCH * 2, PITCH * 2, 0, RISE * 1.72, -0.013, 0.013], [-PITCH * 2, -PITCH * 2 + 0.05, 0, RISE * 2, -0.028, 0.028], [PITCH * 2 - 0.05, PITCH * 2, 0, RISE * 2, -0.028, 0.028]], stud: a => a === 0 || a === 3 },
  slope: { name: 'Slope', wide: 2, deep: 2, tall: 1, boxes: [[-PITCH, PITCH, 0, 0.03, -PITCH, PITCH], [-PITCH, PITCH, 0.03, 0.062, -PITCH, PITCH * 0.5], [-PITCH, PITCH, 0.062, RISE, -PITCH, 0]], stud: (_, b) => b === 0 },
  arch: { name: 'Arch', wide: 6, deep: 2, tall: 3, boxes: [[-PITCH * 3, -PITCH * 2, 0, RISE * 3, -PITCH, PITCH], [PITCH * 2, PITCH * 3, 0, RISE * 3, -PITCH, PITCH], [-PITCH * 2, PITCH * 2, RISE * 3 - 0.052, RISE * 3, -PITCH, PITCH]], stud: yes },
  pillar: { name: 'Pillar', wide: 2, deep: 2, tall: 3, boxes: [whole(1.7, 1.7, 3)], round: true, stud: yes },
  window: { name: 'Window', wide: 4, deep: 1, tall: 3, boxes: [whole(4, 1, 3)], stud: yes },
  door: { name: 'Door', wide: 4, deep: 1, tall: 3, boxes: [[-PITCH * 2, -PITCH * 2 + 0.042, 0, RISE * 3, -PITCH / 2, PITCH / 2], [PITCH * 2 - 0.042, PITCH * 2, 0, RISE * 3, -PITCH / 2, PITCH / 2], [-PITCH * 2, PITCH * 2, RISE * 3 - 0.045, RISE * 3, -PITCH / 2, PITCH / 2]], stud: yes },
  tile: { name: 'Flat 4x4', wide: 4, deep: 4, tall: 1, boxes: [[-PITCH * 2, PITCH * 2, 0, THIN.down, -PITCH * 2, PITCH * 2]], stud: () => false },
  sheet: { name: 'Flat 8x8', wide: 8, deep: 8, tall: 1, boxes: [[-PITCH * 4, PITCH * 4, 0, THIN.down, -PITCH * 4, PITCH * 4]], stud: () => false },
  plate: { name: 'Base 8x8', wide: 8, deep: 8, tall: 1, boxes: [whole(8, 8, 1)], stud: yes },
  panel: { name: 'Panel 4x5', wide: 4, deep: 1, tall: 5, boxes: stood(4, 5), stud: yes },
  wall: { name: 'Panel 8x5', wide: 8, deep: 1, tall: 5, boxes: stood(8, 5), stud: yes },
  // Two towers, something over the top, and a way through with a bridge across it that is mostly up
  drawbridge: { name: 'Drawbridge', wide: 6, deep: 2, tall: 5, boxes: [[-PITCH * 3, -PITCH * 2, 0, RISE * 5, -PITCH, PITCH], [PITCH * 2, PITCH * 3, 0, RISE * 5, -PITCH, PITCH], [-PITCH * 2, PITCH * 2, RISE * 3.7, RISE * 5, -PITCH, PITCH]], stud: yes },
  gate: { name: 'Portcullis', wide: 6, deep: 1, tall: 6, boxes: [[-PITCH * 3, -PITCH * 2, 0, RISE * 6, -PITCH / 2, PITCH / 2], [PITCH * 2, PITCH * 3, 0, RISE * 6, -PITCH / 2, PITCH / 2], [-PITCH * 2, PITCH * 2, RISE * 3, RISE * 6, -PITCH / 2, PITCH / 2]], stud: yes },
  lift: { name: 'Lift', wide: 4, deep: 4, tall: 1, boxes: [whole(4, 4, 0.72)], stud: () => false },
  turntable: { name: 'Turntable', wide: 4, deep: 4, tall: 1, boxes: [whole(4, 4, 0.7)], stud: () => false },
  springboard: { name: 'Springboard', wide: 2, deep: 4, tall: 1, boxes: [whole(2, 4, 0.55)], stud: () => false },
  // The front of every one of these is towards -z: that is the way the seats look, the jets push, and the gun points
  driver: { name: 'Driver seat', wide: 2, deep: 3, tall: 2, boxes: [[-PITCH, PITCH, 0, 0.05, -PITCH * 1.5, PITCH * 1.5], [-PITCH, PITCH, 0.05, RISE * 2, PITCH * 0.62, PITCH * 1.5], [-PITCH, PITCH, 0.05, 0.1, -PITCH * 1.5, -PITCH * 1.1]], stud: (_, b) => b === 2 },
  seat: { name: 'Passenger seat', wide: 2, deep: 2, tall: 2, boxes: [[-PITCH, PITCH, 0, 0.05, -PITCH, PITCH], [-PITCH, PITCH, 0.05, RISE * 2, PITCH * 0.3, PITCH]], stud: (_, b) => b === 1 },
  wheel: { name: 'Wheel', wide: 1, deep: 2, tall: 2, boxes: [whole(1, 2, 2)], stud: yes },
  rotor: { name: 'Rotor', wide: 2, deep: 2, tall: 2, boxes: [whole(2, 2, 1), [-0.02, 0.02, RISE, RISE * 1.9, -0.02, 0.02]], stud: () => false },
  jet: { name: 'Jet', wide: 2, deep: 2, tall: 1, boxes: [whole(2, 2, 1)], stud: yes },
  turret: { name: 'Dart turret', wide: 2, deep: 2, tall: 2, boxes: [whole(2, 2, 1), [-0.045, 0.045, RISE, RISE * 1.8, -0.045, 0.045]], stud: () => false },
  tnt: { name: 'TNT bumper', wide: 4, deep: 1, tall: 1, boxes: [whole(4, 1, 1)], stud: yes },
}
export interface BrickSolid extends Solid { /** The brick it is part of */ of: string }
export const TINTS = ['#c4281c', '#0d69ab', '#f5cd2f', '#f2f3f2', '#287f46', '#da8540', '#1b2a34', '#6fb7dc', '#a05fb0'] as const
/** Where one is pushed on: the stud nearest the corner, which row, and how many quarter turns */
export type Seat = [i: number, j: number, level: number, turn: number]
export interface Brick {
  id: string; kind: BrickKind; tint: number
  /** Pushed on. Without it, it is lying about, or in somebody's hand. */
  set: Seat | null
  /** The middle of it, which way round, and how fast it is going */
  at: Vector3; turn: Quaternion; going: Vector3; spin: Vector3
  /** Whose game is doing its sums */
  by: string; /** The hand it is in */ hand: 0 | 1 | null
  rest: boolean; still: number; /** Seconds since anybody wanted it */ idle: number
  /** Where the one doing the sums last said it was, and when */
  told: { at: Vector3; turn: Quaternion; when: number } | null
  /** Metres a second, however it is being moved */ fast: number; born: number; knocked: number
  /** Its motor, if it has one, and how far it has been pulled out of true by somebody who wants it off */ gear: Gear | null; lean: { by: Vector3; when: number } | null
}
/** How many studs are holding one on, above it and below, and how far a giant has to pull before the last of them goes */
export const TUG = { least: 0.045, each: 0.0085, most: 0.16 } as const
export const footprint = (kind: BrickKind, turn: number): [number, number] => { const p = PLANS[kind]; return turn % 2 ? [p.deep, p.wide] : [p.wide, p.deep] }
export const halves = (kind: BrickKind): Triple => { const p = PLANS[kind]; return [p.wide * PITCH / 2, p.tall * RISE / 2, p.deep * PITCH / 2] }
/** The middle of one that is pushed on there */
export function seatAt(kind: BrickKind, [i, j, level, turn]: Seat, out = new Vector3()): Vector3 { const [w, d] = footprint(kind, turn); return out.set((i + w / 2) * PITCH - HALF, BOARD + level * RISE + PLANS[kind].tall * RISE / 2, (j + d / 2) * PITCH - HALF) }
const UP = new Vector3(0, 1, 0)
export const seatTurn = (turn: number, out = new Quaternion()) => out.setFromAxisAngle(UP, turn * Math.PI / 2)
const cell = (i: number, j: number, level: number) => level * 4096 + j * 64 + i
/** Back round to how it was before it was turned */
const unturned = <T,>(ask: (a: number, b: number) => T, { wide: w, deep: d }: Plan, turn: number, a: number, b: number): T => turn === 0 ? ask(a, b) : turn === 1 ? ask(w - 1 - b, a) : turn === 2 ? ask(w - 1 - a, d - 1 - b) : ask(b, d - 1 - a)
/** Whether one with its corner there is over that place on the board, or only going round it */
const fills = (kind: BrickKind, [i, j, , turn]: Seat, a: number, b: number) => { const plan = PLANS[kind]; return !plan.fills || unturned(plan.fills, plan, turn, a - i, b - j) }
export function eachCell(kind: BrickKind, seat: Seat, visit: (key: number, i: number, j: number, level: number) => void) { const [i, j, level, turn] = seat, [w, d] = footprint(kind, turn), h = PLANS[kind].tall; for (let b = j; b < j + d; b++) for (let a = i; a < i + w; a++) if (fills(kind, seat, a, b)) for (let l = level; l < level + h; l++) visit(cell(a, b, l), a, b, l) }
/** Whether that one has a stud on top, over that place on the board */
function studOver(brick: Brick, i: number, j: number): boolean { const [bi, bj, , turn] = brick.set!, plan = PLANS[brick.kind]; return unturned(plan.stud, plan, turn, i - bi, j - bj) }

const CELL = 0.5, REACH = 0.46
const v = new Vector3(), w = new Vector3(), r = new Vector3(), n = new Vector3(), q = new Quaternion(), m = new Matrix3()
/** Every brick there is, which of them are holding which up, and what happens when somebody lets go. Nothing in here needs a browser. */
export class Bricks {
  readonly all = new Map<string, Brick>()
  /** What is in each place on the board, going up */
  readonly taken = new Map<number, string>()
  /** Goes up whenever anything solid does */
  revision = 0
  /** Furniture, and the walls of the room: x and z, half of it each way, then up */
  constructor(readonly room: readonly Solid[] = [], readonly half: readonly [number, number, number] = [7, 6, 4.2]) {}
  add(brick: Partial<Brick> & { id: string; kind: BrickKind }): Brick {
    const made: Brick = { tint: 0, set: null, at: new Vector3(), turn: new Quaternion(), going: new Vector3(), spin: new Vector3(), by: '', hand: null, rest: false, still: 0, idle: 0, told: null, fast: 0, born: 0, knocked: 0, gear: geared(brick.kind), lean: null, ...brick }, { set } = made
    this.remove(brick.id); made.set = null; this.all.set(made.id, made); if (set) this.push(made, set); return made
  }
  remove(id: string) { const b = this.all.get(id); if (!b) return; this.pull(b); this.all.delete(id) }
  clear() { this.all.clear(); this.taken.clear(); this.live = NONE; this.revision++ }
  // ---- Pushing them on
  fits(kind: BrickKind, seat: Seat): boolean {
    const [i, j, level, turn] = seat, [wide, deep] = footprint(kind, turn); if (i < 0 || j < 0 || level < 0 || i + wide > STUDS || j + deep > STUDS || level + PLANS[kind].tall > HIGHEST) return false
    let free = true; eachCell(kind, seat, key => { if (this.taken.has(key)) free = false }); return free
  }
  /** Something to push it onto: the board, or a stud with nothing on it */
  held(kind: BrickKind, seat: Seat): boolean {
    const [i, j, level, turn] = seat, [wide, deep] = footprint(kind, turn); if (level === 0) return true
    for (let b = j; b < j + deep; b++) for (let a = i; a < i + wide; a++) { if (!fills(kind, seat, a, b)) continue; const under = this.taken.get(cell(a, b, level - 1)), brick = under && this.all.get(under); if (brick && brick.set![2] + PLANS[brick.kind].tall === level && studOver(brick, a, b)) return true }
    return false
  }
  /** Where one would click on if it were let go of right there. Null when it is nowhere near anything, or is the wrong way up. */
  snap(kind: BrickKind, at: Vector3, turn: Quaternion): Seat | null {
    if (v.copy(UP).applyQuaternion(turn).y < 0.72) return null
    const ahead = w.set(0, 0, 1).applyQuaternion(turn), quarter = ((Math.round(Math.atan2(ahead.x, ahead.z) / (Math.PI / 2)) % 4) + 4) % 4, [wide, deep] = footprint(kind, quarter)
    const i = (at.x + HALF) / PITCH - wide / 2, j = (at.z + HALF) / PITCH - deep / 2, level = (at.y - PLANS[kind].tall * RISE / 2 - BOARD) / RISE; let best: Seat | null = null, near = 1.15
    for (let l = Math.max(0, Math.floor(level - 0.6)); l <= Math.ceil(level + 0.6); l++) for (let a = Math.floor(i); a <= Math.floor(i) + 1; a++) for (let b = Math.floor(j); b <= Math.floor(j) + 1; b++) { const seat: Seat = [a, b, l, quarter], far = Math.hypot(a - i, b - j, (l - level) * 0.9); if (far < near && this.fits(kind, seat) && this.held(kind, seat)) { near = far; best = seat } }
    return best
  }
  /** On top of whatever is there already: for somebody pointing at it with a mouse */
  top(kind: BrickKind, x: number, z: number, quarter: number): Seat | null {
    const [wide, deep] = footprint(kind, quarter), i = Math.round((x + HALF) / PITCH - wide / 2), j = Math.round((z + HALF) / PITCH - deep / 2); if (i < 0 || j < 0 || i + wide > STUDS || j + deep > STUDS) return null
    let level = 0; for (let l = HIGHEST - 1; l >= 0 && !level; l--) for (let b = j; b < j + deep; b++) for (let a = i; a < i + wide; a++) if (this.taken.has(cell(a, b, l)) && fills(kind, [i, j, 0, quarter], a, b)) level = l + 1
    const seat: Seat = [i, j, level, quarter]; return this.fits(kind, seat) && this.held(kind, seat) ? seat : null
  }
  push(brick: Brick, seat: Seat): boolean {
    this.pull(brick); if (!this.fits(brick.kind, seat)) return false
    brick.set = seat; brick.hand = null; brick.rest = true; brick.told = null; brick.fast = 0; seatAt(brick.kind, seat, brick.at); seatTurn(seat[3], brick.turn); brick.going.set(0, 0, 0); brick.spin.set(0, 0, 0)
    eachCell(brick.kind, seat, key => this.taken.set(key, brick.id)); this.revision++; return true
  }
  /** Off it comes. It goes nowhere until somebody asks it to. */
  pull(brick: Brick) { brick.lean = null; if (!brick.set) return; eachCell(brick.kind, brick.set, key => { if (this.taken.get(key) === brick.id) this.taken.delete(key) }); brick.set = null; brick.rest = false; brick.still = 0; this.revision++ }
  // ---- What is holding up what
  /** Everything clipped to the top of one, or the bottom */
  joined(brick: Brick, out = new Set<string>()): Set<string> {
    if (!brick.set) return out; const [i, j, level, turn] = brick.set, [wide, deep] = footprint(brick.kind, turn), above = level + PLANS[brick.kind].tall
    for (let b = j; b < j + deep; b++) for (let a = i; a < i + wide; a++) { if (!fills(brick.kind, brick.set, a, b)) continue; const over = this.taken.get(cell(a, b, above)), under = level ? this.taken.get(cell(a, b, level - 1)) : undefined; if (over && this.all.get(over)!.set![2] === above && studOver(brick, a, b)) out.add(over); if (under) { const low = this.all.get(under)!; if (low.set![2] + PLANS[low.kind].tall === level && studOver(low, a, b)) out.add(under) } }
    return out
  }
  /** How many studs one is on, and how many are on it. The board counts for all of them. */
  clutch(brick: Brick): number {
    if (!brick.set) return 0; const [i, j, level, turn] = brick.set, [wide, deep] = footprint(brick.kind, turn), above = level + PLANS[brick.kind].tall; let many = 0
    for (let b = j; b < j + deep; b++) for (let a = i; a < i + wide; a++) { if (!fills(brick.kind, brick.set, a, b)) continue; if (!level) many++; else { const under = this.all.get(this.taken.get(cell(a, b, level - 1)) ?? ''); if (under?.set && under.set[2] + PLANS[under.kind].tall === level && studOver(under, a, b)) many++ } const over = this.all.get(this.taken.get(cell(a, b, above)) ?? ''); if (over?.set && over.set[2] === above && studOver(brick, a, b)) many++ }
    return many
  }
  /** Metres of pulling before it comes off */
  tug(brick: Brick): number { return Math.min(TUG.most, TUG.least + this.clutch(brick) * TUG.each) }
  /** Pulled off all by itself. Gives back everything that was only up there because of it. */
  pluck(brick: Brick): string[] { if (!brick.set) return []; const over = this.adrift(new Set([brick.id])); this.pull(brick); return over }
  /** Whatever would have nothing between it and the floor, if those were gone */
  adrift(gone: ReadonlySet<string>): string[] {
    const safe = new Set<string>(), next: Brick[] = []; for (const b of this.all.values()) if (b.set && b.set[2] === 0 && !gone.has(b.id)) { safe.add(b.id); next.push(b) }
    while (next.length) for (const id of this.joined(next.pop()!)) if (!safe.has(id) && !gone.has(id)) { safe.add(id); next.push(this.all.get(id)!) }
    return [...this.all.values()].filter(b => b.set && !gone.has(b.id) && !safe.has(b.id)).map(b => b.id)
  }
  /** Everything that comes off when something that size hits it there: what was hit, whatever was clipped to that, and then anything they were holding up */
  broken(at: Vector3, reach: number): string[] {
    const hit = this.touching(at, reach); if (!hit.length) return []
    const gone = new Set(hit.map(b => b.id)); for (const b of hit) for (const id of this.joined(b)) if (this.all.get(id)!.at.distanceTo(at) < reach + 0.26) gone.add(id)
    return [...gone, ...this.adrift(gone)]
  }
  /** Which of the ones that are pushed on something round is in */
  touching(at: Vector3, reach: number): Brick[] { const out: Brick[] = []; for (const b of this.all.values()) { if (!b.set) continue; const [hx, hy, hz] = halves(b.kind), odd = b.set[3] % 2, x = Math.max(0, Math.abs(at.x - b.at.x) - (odd ? hz : hx)), y = Math.max(0, Math.abs(at.y - b.at.y) - hy), z = Math.max(0, Math.abs(at.z - b.at.z) - (odd ? hx : hz)); if (Math.hypot(x, y, z) < reach && (!PLANS[b.kind].fills || gapTo(b, at) < reach)) out.push(b) } return out }
  /** All of them off, and away from wherever the hand was going */
  scatter(ids: readonly string[], at: Vector3, push: Vector3, by: string, luck: () => number = Math.random) {
    const hard = push.length(); for (const id of ids) {
      const b = this.all.get(id); if (!b?.set) continue; this.pull(b); b.by = by; b.told = null
      const out = v.copy(b.at).sub(at), far = out.length(), k = Math.max(0.12, 1 - far / 0.9); out.setLength(1); out.y = Math.max(out.y, 0.1)
      b.going.copy(push).multiplyScalar(0.55 * k).addScaledVector(out, (0.5 + hard * 0.28) * k).add(w.set(luck() - 0.5, luck() * 0.5, luck() - 0.5).multiplyScalar(0.4)); b.spin.set(luck() - 0.5, luck() - 0.5, luck() - 0.5).multiplyScalar(4 + hard * 3 * k)
    }
  }
  // ---- Everything there is to land on
  private grid = new Map<number, Solid[]>(); private built = -1
  private solids(): Map<number, Solid[]> {
    if (this.built === this.revision) return this.grid; this.built = this.revision; this.grid = new Map(); for (const s of [...this.room, ...this.boxes()]) { const far = s.yaw ? Math.hypot(s.hx, s.hz) : 0; for (let i = Math.floor((s.x - (far || s.hx) - REACH) / CELL); i <= Math.floor((s.x + (far || s.hx) + REACH) / CELL); i++) for (let j = Math.floor((s.z - (far || s.hz) - REACH) / CELL); j <= Math.floor((s.z + (far || s.hz) + REACH) / CELL); j++) { const key = (i + 64) * 256 + j + 64, has = this.grid.get(key); if (has) has.push(s); else this.grid.set(key, [s]) } }
    return this.grid
  }
  /** Only what stays where it is */
  fixed(x: number, z: number): readonly Solid[] { return this.solids().get((Math.floor(x / CELL) + 64) * 256 + Math.floor(z / CELL) + 64) ?? NONE }
  /** The moving bits of anything with a motor in it, as they are this frame, cut into upright slices */
  live: readonly Solid[] = NONE
  near(x: number, z: number): readonly Solid[] { const still = this.fixed(x, z); if (!this.live.length) return still; const about = this.live.filter(s => Math.abs(x - s.x) < Math.max(s.hx, s.hz) + REACH && Math.abs(z - s.z) < Math.max(s.hx, s.hz) + REACH); return about.length ? [...still, ...about] : still }
  /** The solid parts of everything that is pushed on */
  boxes(): BrickSolid[] { const out: BrickSolid[] = []; for (const b of this.all.values()) if (b.set) for (const [x0, x1, y0, y1, z0, z1] of PLANS[b.kind].boxes) { const t = b.set[3], x = (x0 + x1) / 2, z = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, s = [0, 1, 0, -1][t], c = [1, 0, -1, 0][t], y = b.at.y - PLANS[b.kind].tall * RISE / 2; out.push({ of: b.id, x: b.at.x + x * c + z * s, z: b.at.z - x * s + z * c, hx: t % 2 ? hz : hx, hz: t % 2 ? hx : hz, bottom: y + y0, top: y + y1, ...(PLANS[b.kind].round && { round: true }) }) } return out }
  /** One step for one that is loose. Says how hard it hit whatever it hit. */
  tumble(b: Brick, dt: number): number {
    if (b.set || b.rest || b.hand !== null) return 0
    const [hx, hy, hz] = halves(b.kind), heavy = (hx * hx + hy * hy + hz * hz) * 0.42, quick = b.going.length() * dt, parts = Math.min(6, Math.max(1, Math.ceil(quick / 0.035))), h = dt / parts; let hard = 0
    for (let part = 0; part < parts; part++) {
      b.going.y -= 9.81 * h; b.at.addScaledVector(b.going, h); const turning = b.spin.length(); if (turning > 1e-4) b.turn.premultiply(q.setFromAxisAngle(v.copy(b.spin).multiplyScalar(1 / turning), turning * h)).normalize()
      let deep = 0; const away = w.set(0, 0, 0), solids = this.near(b.at.x, b.at.z); m.setFromMatrix4(rot(b.turn))
      for (let k = 0; k < 14; k++) {
        const s = k < 8 ? CORNERS[k] : FACES[k - 8]; r.set(s[0] * hx, s[1] * hy, s[2] * hz).applyMatrix3(m); const x = b.at.x + r.x, y = b.at.y + r.y, z = b.at.z + r.z, into = this.inside(x, y, z, solids); if (into <= 0) continue
        if (into > deep) { deep = into; away.copy(n) }
        // How fast that corner is going, and enough of a shove to stop it
        v.crossVectors(b.spin, r).add(b.going); const at = v.dot(n); if (at >= 0) continue
        hard = Math.max(hard, -at); const lever = w2.crossVectors(r, n).lengthSq() / heavy, j = -(1 + (at < -0.8 ? 0.28 : 0)) * at / (1 + lever); shove(b, n, r, j, heavy)
        const slip = v.addScaledVector(n, -at), fast = slip.length(); if (fast > 1e-4) { slip.multiplyScalar(-1 / fast); shove(b, slip, r, Math.min(0.5 * j, fast / (1 + w2.crossVectors(r, slip).lengthSq() / heavy)), heavy) }
      }
      if (deep > 0) { b.at.addScaledVector(away, Math.max(0, deep - 0.0008)); b.spin.multiplyScalar(Math.pow(0.05, h)); b.going.multiplyScalar(Math.pow(0.3, h)) }
      b.at.x = Math.min(this.half[0] - 0.02, Math.max(-this.half[0] + 0.02, b.at.x)); b.at.z = Math.min(this.half[1] - 0.02, Math.max(-this.half[1] + 0.02, b.at.z))
      b.spin.clampLength(0, 26)
    }
    b.fast = b.going.length(); b.still = b.fast < 0.12 && b.spin.length() < 0.9 ? b.still + dt : 0
    if (b.still > 0.35 || b.at.y < -1) { b.rest = true; b.going.set(0, 0, 0); b.spin.set(0, 0, 0); b.fast = 0; if (b.at.y < 0) b.at.y = hy }
    return hard
  }
  /** Loose ones, against each other: near enough round, and near enough right */
  jostle(list: readonly Brick[]) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]; if (a.set || b.set || a.rest && b.rest) continue; const ra = Math.min(...halves(a.kind)) * 1.25, rb = Math.min(...halves(b.kind)) * 1.25, gap = v.copy(b.at).sub(a.at), far = gap.length(), over = ra + rb - far; if (over <= 0) continue
      if (far < 1e-4) gap.set(0, 1, 0); else gap.multiplyScalar(1 / far); const ma = a.hand !== null ? 0 : 0.5, mb = b.hand !== null ? 0 : 0.5; a.at.addScaledVector(gap, -over * ma); b.at.addScaledVector(gap, over * mb)
      const closing = w.copy(b.going).sub(a.going).dot(gap); if (closing < 0) { a.going.addScaledVector(gap, closing * ma * 1.2); b.going.addScaledVector(gap, -closing * mb * 1.2) } if (closing < -0.5) { a.rest &&= a.hand !== null; b.rest &&= b.hand !== null; a.still = b.still = 0 }
    }
  }
  /** How far inside something a place is, and which way is out of it, left in `n` */
  private inside(x: number, y: number, z: number, solids: readonly Solid[]): number {
    let deep = -y; n.set(0, 1, 0); const wx = Math.abs(x) - this.half[0], wz = Math.abs(z) - this.half[1]; if (wx > deep) { deep = wx; n.set(-Math.sign(x), 0, 0) } if (wz > deep) { deep = wz; n.set(0, 0, -Math.sign(z)) }
    for (const s of solids) {
      if (y >= s.top || y <= s.bottom) continue; let dx = x - s.x, dz = z - s.z; const c = s.yaw ? Math.cos(s.yaw) : 1, k = s.yaw ? Math.sin(s.yaw) : 0; if (s.yaw) [dx, dz] = [dx * c - dz * k, dx * k + dz * c]
      const ox = s.hx - Math.abs(dx), oz = s.hz - Math.abs(dz); if (ox <= 0 || oz <= 0) continue; const oy = s.top - y, up = oy < 0.05 ? oy * 0.5 : oy, least = Math.min(ox, oz, up); if (least <= deep) continue
      deep = least === up ? oy : least; if (least === up) n.set(0, 1, 0); else if (least === ox) n.set(Math.sign(dx) * c, 0, -Math.sign(dx) * k); else n.set(Math.sign(dz) * k, 0, Math.sign(dz) * c)
    }
    return deep
  }
}
const NONE: readonly Solid[] = [], w2 = new Vector3()
const CORNERS = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x, y, z] as const))), FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const
function shove(b: Brick, way: Vector3, lever: Vector3, much: number, heavy: number) { b.going.addScaledVector(way, much); b.spin.addScaledVector(w2.crossVectors(lever, way), much / heavy) }
const M = new Matrix4(), rot = (turn: Quaternion) => M.makeRotationFromQuaternion(turn)
/** How far a place is from the nearest bit of one, wherever it is and whichever way up */
export function gapTo(b: Brick, at: Vector3): number { const [hx, hy, hz] = halves(b.kind); v.copy(at).sub(b.at).applyQuaternion(q.copy(b.turn).invert()); const { boxes, fills: some } = PLANS[b.kind]; if (some) { let least = Infinity; for (const [x0, x1, y0, y1, z0, z1] of boxes) least = Math.min(least, Math.hypot(Math.max(0, x0 - v.x, v.x - x1), Math.max(0, y0 - hy - v.y, v.y + hy - y1), Math.max(0, z0 - v.z, v.z - z1))); return least } return Math.hypot(Math.max(0, Math.abs(v.x) - hx), Math.max(0, Math.abs(v.y) - hy), Math.max(0, Math.abs(v.z) - hz)) }
/** Whether one is in the same place as somebody standing there, that tall and that wide */
export function flattens(b: Brick, feet: Vector3, tall: number, wide: number): boolean { for (const k of [0.15, 0.5, 0.95]) if (gapTo(b, w.copy(feet).setY(feet.y + tall * k)) < wide) return true; return false }
