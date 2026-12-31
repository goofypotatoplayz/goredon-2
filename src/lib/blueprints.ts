import { footprint, PLANS, STUDS, type BrickKind, type Bricks, type Seat } from './colossalBricks'

/**
 * THREE THINGS THE MACHINE CAN BUILD BY ITSELF, one brick at a time and a good deal faster than anybody else. It only ever puts one on where
 * a hand could have: there has to be room for it, and something under it.
 */
export const BLUEPRINTS = ['castle', 'ramp', 'bunker'] as const
export type Blueprint = typeof BLUEPRINTS[number]
export const TITLES: Record<Blueprint, string> = { castle: 'Brick Castle', ramp: 'Mega Ramp', bunker: 'Bunker Fort' }
export interface Laid { kind: BrickKind; tint: number; seat: Seat }
const RED = 0, BLUE = 1, YELLOW = 2, WHITE = 3, GREEN = 4, ORANGE = 5, BLACK = 6
/** A row of bricks end to end from a corner, as long as whatever is in it, and `turn` is 1 for one going away from the front */
const row = (out: Laid[], i: number, j: number, level: number, kinds: readonly BrickKind[], tint: number, turn: 0 | 1 = 0) => { let at = turn ? j : i; for (const kind of kinds) { out.push({ kind, tint, seat: turn ? [i, at, level, turn] : [at, j, level, turn] }); at += footprint(kind, turn)[turn] } }
const DRAWN: Record<Blueprint, () => Laid[]> = {
  /** Four towers, a wall between each, a portcullis, and stairs up the inside for whoever is on watch */
  castle: () => {
    const out: Laid[] = [], long: BrickKind = 'one-four', two: BrickKind = 'one-two'
    for (const i of [0, 16]) for (const j of [0, 12]) { for (let l = 0; l < 4; l++) out.push({ kind: 'two-two', tint: WHITE, seat: [i, j, l, 0] }); out.push({ kind: 'round', tint: RED, seat: [i, j, 4, 0] }) }
    for (let l = 0; l < 3; l++) {
      row(out, 2, 0, l, l % 2 ? [two, long, long, long] : [long, long, long, two], WHITE); row(out, 2, 13, l, [long], WHITE); row(out, 12, 13, l, [long], WHITE)
      for (const i of [0, 17]) row(out, i, 2, l, l % 2 ? [two, long, long] : [long, long, two], WHITE, 1)
    }
    out.push({ kind: 'gate', tint: BLUE, seat: [6, 13, 0, 0] }, { kind: 'stairs', tint: YELLOW, seat: [3, 1, 0, 0] }, { kind: 'stairs', tint: YELLOW, seat: [13, 1, 0, 0] })
    for (let i = 2; i < 16; i += 2) out.push({ kind: 'one-one', tint: BLUE, seat: [i, 0, 3, 0] }); for (const i of [2, 4, 12, 14]) out.push({ kind: 'one-one', tint: BLUE, seat: [i, 13, 3, 0] }); for (const i of [0, 17]) for (let j = 3; j < 12; j += 2) out.push({ kind: 'one-one', tint: BLUE, seat: [i, j, 3, 0] })
    return out
  },
  /** Seven bricks up in a straight line, and then nothing at all. Solid all the way through, since somebody is going to hit it. */
  ramp: () => {
    const out: Laid[] = [], high = 7; for (let l = 0; l < high; l++) { const lip = (high - 1 - l) * 2 + 4; for (let j = 0; j < lip; j += 2) out.push({ kind: 'two-six', tint: j + 2 >= lip ? YELLOW : l % 2 ? RED : BLACK, seat: [0, j, l, 0] }); for (const i of [0, 2, 4]) out.push({ kind: 'slope', tint: ORANGE, seat: [i, lip, l, 0] }) }
    return out
  },
  /** Thick at the back, two windows and a way in at the front, and a flat roof with something to duck behind */
  bunker: () => {
    const out: Laid[] = []; for (const [i, j] of [[0, 0], [14, 0], [0, 8], [14, 8]]) out.push({ kind: 'pillar', tint: BLACK, seat: [i, j, 0, 0] }); out.push({ kind: 'window', tint: GREEN, seat: [2, 9, 0, 0] }, { kind: 'door', tint: BLACK, seat: [6, 9, 0, 0] }, { kind: 'window', tint: GREEN, seat: [10, 9, 0, 0] })
    for (let l = 0; l < 3; l++) { row(out, 2, 0, l, l % 2 ? ['two-four', 'two-four', 'two-four'] : ['two-six', 'two-six'], GREEN); for (const i of [0, 14]) row(out, i, 2, l, ['two-six'], GREEN, 1) }
    for (let i = 0; i < 16; i += 2) { row(out, i, 0, 3, ['two-four'], BLACK, 1); row(out, i, 4, 3, ['two-six'], BLACK, 1) } for (const i of [0, 4, 10, 14]) out.push({ kind: 'one-two', tint: GREEN, seat: [i, 9, 4, 0] }); for (const i of [1, 6, 11]) row(out, i, 0, 4, ['one-four'], GREEN)
    out.push({ kind: 'fence', tint: ORANGE, seat: [6, 9, 4, 0] }); return out
  },
}
/** Every brick of one, from the bottom up, with its corner at nothing */
export const blueprint = (which: Blueprint): Laid[] => DRAWN[which]().map((b, n) => ({ b, n })).sort((a, b) => a.b.seat[2] - b.b.seat[2] || a.n - b.n).map(({ b }) => b)
export function sizeOf(laid: readonly Laid[]): [wide: number, deep: number] { let w = 0, d = 0; for (const { kind, seat: [i, j, , t] } of laid) { const [a, b] = footprint(kind, t); w = Math.max(w, i + a); d = Math.max(d, j + b) } return [w, d] }
export interface Plot { i: number; j: number; w: number; d: number }
/** The nearest bit of board to the middle of it with nothing on it at all, and nobody else about to put something there */
export function roomFor(bricks: Bricks, laid: readonly Laid[], spoken: readonly Plot[] = []): [i: number, j: number] | null {
  const [w, d] = sizeOf(laid), high = Math.max(...laid.map(b => b.seat[2] + PLANS[b.kind].tall)), built = new Uint8Array(STUDS * STUDS); for (const key of bricks.taken.keys()) if (key >> 12 < high) built[(key >> 6 & 63) * STUDS + (key & 63)] = 1; for (const p of spoken) for (let b = p.j; b < p.j + p.d; b++) for (let a = p.i; a < p.i + p.w; a++) if (a >= 0 && b >= 0 && a < STUDS && b < STUDS) built[b * STUDS + a] = 1
  let best: [number, number] | null = null, near = Infinity; for (let j = 0; j + d <= STUDS; j++) for (let i = 0; i + w <= STUDS; i++) { const far = Math.hypot(i + w / 2 - STUDS / 2, j + d / 2 - STUDS / 2); if (far >= near) continue; let free = true; for (let b = j; b < j + d && free; b++) for (let a = i; a < i + w; a++) if (built[b * STUDS + a]) { free = false; break } if (free) { near = far; best = [i, j] } } return best
}
/** Seconds between one click and the next */
export const CLICKS = 0.042
/** One of them being built, for as long as whoever asked for it is still here */
export class Builder {
  private queue: Laid[] = []; private wait = 0; which: Blueprint | null = null
  get busy() { return this.queue.length > 0 } get left() { return this.queue.length }
  start(which: Blueprint, laid: readonly Laid[], [i, j]: readonly [number, number]) { this.which = which; this.wait = 0; this.queue = laid.map(({ kind, tint, seat }) => ({ kind, tint, seat: [seat[0] + i, seat[1] + j, seat[2], seat[3]] })) }
  stop() { this.queue = []; this.which = null }
  /** However many are due. Anything there is no longer room for, or that has nothing to stand on because somebody took it, is left out. */
  step(dt: number, bricks: Bricks, lay: (b: Laid) => void) { if (!this.queue.length) return; this.wait += dt; while (this.wait >= CLICKS && this.queue.length) { this.wait -= CLICKS; const b = this.queue.shift()!; if (bricks.fits(b.kind, b.seat) && bricks.held(b.kind, b.seat)) lay(b) } if (!this.queue.length) this.which = null }
}
