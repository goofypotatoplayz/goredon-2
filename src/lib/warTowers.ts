import type { Spot } from './blocks'
import type { Pen, YardSkin } from './yard'
import { dice, heap, slope, tiles, trim, WARZONE, yard, type Pair, type Rect, type Triple } from './warGround'

/**
 * DOWNTOWN. Seven tall buildings, none of them upright. The floors are level and the walls are not: every storey has slid a
 * little further than the one under it, so what is walked on is flat and what is looked at leans. One of them is on its way
 * down, one is only up because the next one is, and one has already dropped its top half in the square.
 */
export const STOREY = 3.3
const T = 0.3, SILL = 0.95, HEAD = 2.4, RISERS = 11, THICK = 0.25
export type Side = 'n' | 's' | 'e' | 'w'
type Bay = 'window' | 'blank' | 'boards' | 'low' | 'door' | 'gone'
export interface Plan {
  id: string; x: number; z: number; yaw: number; half: number; floors: number
  /** How far each storey has slid from the one below it: x, then z */
  lean: Pair
  skin: YardSkin; tint: string; trimTint: string; papers: readonly string[]
  top: 'roof' | 'snapped' | 'spire'
  /** What each floor was for, from the street up: l lobby, o offices, f flats, r nothing any more, n somebody shooting out of it, c a church */
  rooms: string
  doors: readonly (readonly [Side, number])[]
  /** Pieces of wall that are not there: which floor, which side, which bay along it */
  open?: readonly (readonly [number, Side, number])[]
  /** Where something came in: across, up and along from the middle of the ground floor, and how big a hole it left */
  hits?: readonly (readonly [number, number, number, number])[]
  burnt?: readonly number[]
  bays?: number; tread?: number; lane?: number; lift?: /** Which floor it stopped at */ number
}
const LETTERS = { n: 'z', s: 'Z', w: 'x', e: 'X' } as const

export class Tower {
  /** Everything solid in it, once it is up */
  readonly from = yard.solids.length
  readonly holes: Rect[][] = []
  readonly high: number
  private readonly r: () => number
  private readonly c: number
  private readonly s: number
  readonly zn: number
  readonly run: number
  readonly lane: number
  readonly bays: number
  constructor(readonly plan: Plan) {
    this.r = dice(Math.round(plan.x * 31 + plan.z * 7) + 9001); this.c = Math.cos(plan.yaw); this.s = Math.sin(plan.yaw); this.high = plan.floors * STOREY
    this.zn = -plan.half + T; this.run = RISERS * (plan.tread ?? 0.42); this.lane = plan.lane ?? 1.45; this.bays = plan.bays ?? 4
    for (let i = 0; i <= plan.floors; i++) this.holes.push(this.gaps(i))
    for (let i = 0; i < plan.floors; i++) { this.walls(i); this.floor(i); this.stairs(i); if (plan.lift !== undefined) this.shaft(i); this.room(i, plan.rooms[i] ?? 'r') }
    this.floor(plan.floors); this.crown(); this.rubble()
  }
  /** How far something this high up has slid */
  slid(y: number): Pair { return [this.plan.lean[0] * y / STOREY, this.plan.lean[1] * y / STOREY] }
  /** From the tower's own way of measuring to the yard's, on something that slid as far as things do at `at` */
  place(x: number, z: number, at: number): Pair { const [ox, oz] = this.slid(at), a = x + ox, b = z + oz; return [this.plan.x + a * this.c + b * this.s, this.plan.z - a * this.s + b * this.c] }
  private stand(pen: Pen, y = 0) { const [x, z] = this.place(0, 0, y); return pen.stand(x, y, z, this.plan.yaw) }
  /** A box with level ends whose sides lean the way everything else does. What stops people is the same box, upright, half way between. */
  lean(skin: YardSkin, tint: string, [x0, x1]: Pair, [y0, y1]: Pair, [z0, z1]: Pair, { leave = '', ghost = false, inside, every = 2.1 }: { leave?: string; ghost?: boolean; /** The face that is indoors, and what is on it */ inside?: readonly [side: Side, skin: YardSkin, tint: string]; every?: number } = {}) {
    if (x1 - x0 < 0.01 || z1 - z0 < 0.01 || y1 - y0 < 0.01) return
    if (!ghost) { const [x, z] = this.place((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2); yard.solid({ x, z, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, bottom: y0, top: y1, ...(this.plan.yaw && { yaw: this.plan.yaw }) }) }
    const [lx, lz] = this.slid(y1 - y0), [ox, oz] = this.slid(y0), up: Triple = [lx, y1 - y0, lz], w = x1 - x0, d = z1 - z0, X0 = x0 + ox, X1 = x1 + ox, Z0 = z0 + oz, Z1 = z1 + oz, skip = leave + (inside ? LETTERS[inside[0]] : '')
    const faces = { z: [[X0, y0, Z1], [w, 0, 0], up, x0], Z: [[X1, y0, Z0], [-w, 0, 0], up, -x1], x: [[X1, y0, Z1], [0, 0, -d], up, -z1], X: [[X0, y0, Z0], [0, 0, d], up, z0], t: [[X0 + lx, y1, Z1 + lz], [w, 0, 0], [0, 0, -d], x0], b: [[X0, y0, Z0], [w, 0, 0], [0, 0, d], x0] } as const
    yard.draw(pen => { pen.stand(this.plan.x, 0, this.plan.z, this.plan.yaw); for (const k of ['z', 'Z', 'x', 'X', 't', 'b'] as const) { const f = faces[k]; if (!skip.includes(k)) pen.sheet(skin, f[0], f[1], f[2], tint, undefined, every, [f[3], y0]) } if (inside) { const f = faces[LETTERS[inside[0]]]; pen.sheet(inside[1], f[0], f[1], f[2], inside[2], undefined, every, [f[3], y0]) } })
  }
  /** A box that has not leant at all, on the floor at `y`, from the middle of its underneath */
  flat(skin: YardSkin, tint: string, [x, up, z]: Triple, [w, h, d]: Triple, y: number, { turn = 0, ghost = false, leave = '', every = 1.8, tilt = [0, 0, 0] as Triple } = {}) {
    const [px, pz] = this.place(x, z, y); yard.crate(skin, tint, [px, y + up, pz], [w, h, d], { yaw: this.plan.yaw + turn, ghost, leave, every, tilt })
  }
  /** Small, and only to be looked at: drawn from the middle of the floor at `y` */
  bits(y: number, drawing: (pen: Pen) => void) { trim(pen => { this.stand(pen, y); drawing(pen) }) }
  hit(x: number, y: number, z: number, slack = 0) { return (this.plan.hits ?? []).some(h => Math.hypot(x - h[0], (y - h[1]) * 1.1, z - h[2]) < h[3] + slack) }
  /** What is missing from the floor at the bottom of storey `i` */
  private gaps(i: number): Rect[] {
    if (!i) return []
    const { half, lift } = this.plan, out: Rect[] = [], z = this.zn + ((i - 1) % 2 ? this.lane + 0.1 : 0), more = 0.08 + Math.max(0, this.plan.lean[0] * ((i - 1) % 2 ? -1 : 1)) * 0.8
    // All of the way along, or anybody over two metres leaves the top of his head on it
    out.push((i - 1) % 2 ? [-this.run / 2, this.run / 2 + more, z - 0.05, z + this.lane + 0.05] : [-this.run / 2 - more, this.run / 2, this.zn, z + this.lane + 0.05])
    if (lift !== undefined && lift !== i) out.push([4.05, half - T, this.zn, this.zn + 2.15])
    for (const [hx, hy, hz, r] of this.plan.hits ?? []) { const dy = Math.abs(hy - i * STOREY); if (dy >= r) continue; const m = Math.sqrt(r * r - dy * dy) * 0.8, edge = half - T, x0 = Math.max(-edge, hx - m), x1 = Math.min(edge, hx + m), z0 = Math.max(this.zn + this.lane * 2 + 1.7, hz - m), z1 = Math.min(edge, hz + m); if (x1 - x0 > 0.6 && z1 - z0 > 0.6) out.push([x0, x1, z0, z1]) }
    return out
  }
  private floor(i: number) {
    const { half, floors, rooms, burnt } = this.plan, y = i * STOREY, e = half - T, last = i === floors, was = rooms[i] ?? 'r', black = burnt?.includes(i)
    const skin: YardSkin = last ? 'concrete' : black ? 'char' : was === 'f' ? 'planks' : was === 'l' ? 'tile' : was === 'o' ? 'vinyl' : 'concrete', wash = last ? '#8d877a' : black ? '#6a615a' : was === 'f' ? '#a58c72' : was === 'l' ? '#b4ad9c' : was === 'o' ? '#a9a595' : '#9c968a'
    if (!i) { yard.draw(pen => { this.stand(pen).sheet(skin, [-e, 0.025, e], [e * 2, 0, 0], [0, 0, -e * 2], wash, undefined, 1.6) }); return }
    for (const [x0, x1, z0, z1] of tiles([-e, e, -e, e], this.holes[i])) { this.flat(skin, wash, [(x0 + x1) / 2, -THICK, (z0 + z1) / 2], [x1 - x0, THICK, z1 - z0], y, { leave: 'b' }); const [ox, oz] = this.slid(y); yard.draw(pen => { pen.stand(this.plan.x, 0, this.plan.z, this.plan.yaw).sheet(black ? 'char' : 'concrete', [x0 + ox, y - THICK, z0 + oz], [x1 - x0, 0, 0], [0, 0, z1 - z0], '#8d877c', undefined, 2) }) }
    // A line round the outside at every floor, so that they can be counted
    const o = half + 0.07; for (const [s, a, b] of [['n', [-o, o], [-o, -half + 0.02]], ['s', [-o, o], [half - 0.02, o]], ['w', [-o, -half + 0.02], [-half, half]], ['e', [half - 0.02, o], [-half, half]]] as const) { const mid = s === 'n' || s === 's'; for (let b0 = 0; b0 < this.bays; b0++) { const [u0, u1] = this.bay(b0), u = (u0 + u1) / 2; if (this.hit(mid ? u : a[0], y, mid ? b[0] : u, 0.3)) continue; this.lean('concrete', this.plan.trimTint, mid ? [u0, u1] : a, [y - 0.16, y + 0.06], mid ? b : [u0, u1], { ghost: true, every: 4 }) } }
    // The iron that was in it
    for (const [x0, x1, z0, z1] of this.holes[i].slice(this.plan.lift !== undefined && this.plan.lift !== i ? 2 : 1)) { const k = dice(i * 77 + Math.round(x0 * 9)); this.bits(y, pen => { for (let n = 0; n < 12; n++) { const side = n % 4, t = 0.1 + k() * 0.8, x = side === 0 ? x0 : side === 1 ? x1 : x0 + (x1 - x0) * t, z = side === 2 ? z0 : side === 3 ? z1 : z0 + (z1 - z0) * t, inX = side === 0 ? 1 : side === 1 ? -1 : 0, inZ = side === 2 ? 1 : side === 3 ? -1 : 0, l = 0.3 + k() * 0.7; pen.wire([[x, -0.12, z], [x + inX * l * 0.6, -0.12 - k() * 0.1, z + inZ * l * 0.6], [x + inX * l, -0.25 - k() * 0.5, z + inZ * l]], 0.018, '#5b3b2b'); if (n % 2) pen.box('concrete', [0.3 + k() * 0.4, 0.2, 0.3 + k() * 0.3], [x + inX * 0.1, -0.13, z + inZ * 0.1], '#8b8579', [0, k() * 6, 0]) } }) }
  }
  private bay(b: number): Pair { const w = this.plan.half * 2 / this.bays; return [-this.plan.half + b * w, -this.plan.half + (b + 1) * w] }
  private kind(i: number, side: Side, b: number): Bay {
    const { half, doors, open, rooms } = this.plan, [u0, u1] = this.bay(b), u = (u0 + u1) / 2, x = side === 'w' ? -half : side === 'e' ? half : u, z = side === 'n' ? -half : side === 's' ? half : u, k = this.r()
    if (open?.some(o => o[0] === i && o[1] === side && o[2] === b)) return 'gone'
    if (!i) { if (doors.some(d => d[0] === side && d[1] === b)) return 'door' } else if (this.hit(x, (i + 0.5) * STOREY, z)) return 'gone'
    if (rooms[i] === 'c') return k < 0.7 ? 'window' : 'blank'
    if (this.plan.lift !== undefined && (side === 'e' && b === 0 || side === 'n' && b === this.bays - 1)) return 'blank'
    return k < (i ? 0.62 : 0.4) ? 'window' : k < 0.75 ? 'blank' : k < 0.87 ? 'boards' : i ? 'low' : 'boards'
  }
  private walls(i: number) {
    const { half, skin, tint, papers, burnt, rooms } = this.plan, y = i * STOREY, n = this.bays, P = 0.42, black = burnt?.includes(i), church = rooms[i] === 'c'
    const paper = black ? '#5d554f' : papers[i % papers.length], within: YardSkin = black ? 'char' : church ? 'stock' : rooms[i] === 'f' ? 'paper' : rooms[i] === 'l' ? 'tile' : 'concrete'
    for (const side of ['n', 's', 'w', 'e'] as const) {
      const across = side === 'n' || side === 's', edge = across ? half : half - T, line: Pair = side === 'n' || side === 'w' ? [-half, -half + T] : [half - T, half], kinds = Array.from({ length: n }, (_, b) => this.kind(i, side, b))
      const put = (u0: number, u1: number, low: number, top: number, leave = '') => { const u: Pair = [Math.max(-edge, u0), Math.min(edge, u1)]; this.lean(skin, tint, across ? u : line, [y + low, y + top], across ? line : u, { leave, inside: [side, within, paper] }) }
      const sill = (k?: Bay) => k !== undefined && k !== 'door' && k !== 'gone', head = (k?: Bay) => k !== undefined && k !== 'gone'
      for (const [has, low, top] of [[sill, 0, SILL], [head, HEAD, STOREY]] as const) for (let b = 0; b < n; b++) { if (!has(kinds[b])) continue; let end = b; while (end + 1 < n && has(kinds[end + 1])) end++; put(this.bay(b)[0] - P, this.bay(end)[1] + P, low, top, low ? 't' : 'b'); b = end }
      for (let b = 0; b <= n; b++) {
        const u = -half + b * half * 2 / n, before = kinds[b - 1], after = kinds[b]; if (before === 'gone' && after === 'gone' && this.r() < 0.5) continue
        const low = sill(before) || sill(after) ? SILL : 0, top = head(before) || head(after) ? HEAD : STOREY; put(u - P, u + P, low, top, 'tb')
      }
      kinds.forEach((k, b) => {
        const [u0, u1] = [this.bay(b)[0] + P, this.bay(b)[1] - P], u = (u0 + u1) / 2, w = u1 - u0, out = side === 'n' || side === 'w' ? -1 : 1, d = dice(i * 131 + b * 17 + side.charCodeAt(0) + Math.round(this.plan.x))
        const at = (v: number, h: number, o: number): Triple => { const [ox, oz] = this.slid(h); return across ? [v + ox, h, out * (half - T / 2 + o) + oz] : [out * (half - T / 2 + o) + ox, h, v + oz] }
        if (k === 'blank') put(u0, u1, SILL, HEAD, 'tb')
        else if (church) { if (k === 'window') { put(u0, u - 0.42, SILL, HEAD, 'tb'); put(u + 0.42, u1, SILL, HEAD, 'tb') } }
        else if (k === 'low') { put(u0, u0 + w * 0.42, SILL, SILL + 0.35 + d() * 0.6); this.bits(y, pen => { for (let n = 0; n < 5; n++) { const s = 0.14 + d() * 0.2, [x, , z] = at(u0 + w * (0.4 + d() * 0.6), SILL + 0.06, (d() - 0.5) * 0.3); pen.box(skin, [s * 1.6, s, s], [x, SILL + s * 0.3, z], tint, [d(), d() * 6, d()]) } }) }
        else if (k === 'boards') this.bits(y, pen => { for (let n = 0; n < 4; n++) if (d() < 0.72) { const h = SILL + 0.2 + n * 0.34, [x, , z] = at(u, h, 0.06); pen.box('planks', across ? [w + 0.2, 0.24, 0.05] : [0.05, 0.24, w + 0.2], [x, h, z], ['#8b7355', '#766149', '#97805f'][n % 3], across ? [0, 0, (d() - 0.5) * 0.18] : [(d() - 0.5) * 0.18, 0, 0]) } })
        else if (k === 'window') this.bits(y, pen => {
          // A frame, most of one, and the odd tooth of glass still in it
          const iron = '#4b4640', bar = (a: Triple, b: Triple, r = 0.035) => pen.rod('flat', a, b, r, iron, 4, r, false); bar(at(u0, SILL + 0.03, 0), at(u1, SILL + 0.03, 0)); if (d() < 0.75) bar(at(u, SILL, 0), at(u + (d() - 0.5) * 0.3, SILL + (HEAD - SILL) * (d() < 0.6 ? 1 : 0.5), 0)); if (d() < 0.55) bar(at(u0, SILL + 0.95, 0), at(u0 + w * (0.4 + d() * 0.6), SILL + 0.95 - d() * 0.1, 0))
          for (let n = 0; n < 3; n++) { const v = u0 + d() * w * 0.8, up = d() < 0.6, h = up ? SILL + 0.04 : HEAD, s = 0.2 + d() * 0.35, pts = [at(v, h, 0), at(v + s, h, 0), at(v + s * d(), h + (up ? 1 : -1) * s * 1.5, 0)]; pen.plate('flat', pts, '#7d8c8a', () => [0, 0]).plate('flat', [...pts].reverse(), '#7d8c8a', () => [0, 0]) }
          if (d() < 0.22) { const s = 0.5 + d() * 0.5, [x, , z] = at(u0 + 0.35, HEAD - 0.7, -0.24); pen.box('canvas', across ? [0.55, 1.4 * s + 0.4, 0.03] : [0.03, 1.4 * s + 0.4, 0.55], [x, HEAD - 0.7 * s, z], ['#8a4a3c', '#6d7a6a', '#a59a7c'][Math.floor(d() * 3)], [0.05, 0, 0.06]) }
        })
        if (k === 'gone') this.bits(y, pen => { for (let n = 0; n < 11; n++) { const up = n > 6, s = 0.18 + d() * 0.3, v = u0 - 0.1 + d() * (w + 0.2), [x, , z] = at(v, 0, (d() - 0.5) * 0.12); if (n % 4 === 3) pen.wire([[x, up ? STOREY - 0.1 : 0.05, z], [x + (d() - 0.5) * 0.5, up ? STOREY - 0.6 : 0.5, z + (d() - 0.5) * 0.5], [x + (d() - 0.5), up ? STOREY - 0.8 : 0.4 + d() * 0.5, z + (d() - 0.5)]], 0.02, '#5b3b2b'); else pen.box(skin, across ? [s * 1.7, s, T * 0.96] : [T * 0.96, s, s * 1.7], [x, up ? STOREY - 0.3 : s * 0.4, z], tint, [0, 0, (d() - 0.5) * 0.5]) } })
      })
    }
  }
  private stairs(i: number) {
    const odd = i % 2, y = i * STOREY, z0 = this.zn + (odd ? this.lane + 0.1 : 0), tread = this.run / RISERS, rise = STOREY / RISERS, way = odd ? -1 : 1
    for (let k = 0; k < RISERS; k++) { const a = way * (-this.run / 2 + k * tread), b = a + way * (tread + 0.03), top = y + rise * (k + 1); this.lean('concrete', k % 2 ? '#8f897d' : '#9a9488', [Math.min(a, b), Math.max(a, b)], [Math.max(y, top - 0.75), top], [z0, z0 + this.lane], { leave: way > 0 ? 'x' : 'X', every: 2 }) }
    // A rail, bent
    const k = dice(i * 5 + Math.round(this.plan.z)); this.bits(y, pen => { const z = z0 + (odd ? this.lane : this.lane + 0.02), p = (t: number, up: number): Triple => { const h = t * STOREY + up, [ox, oz] = this.slid(t * STOREY); return [way * (-this.run / 2 + t * this.run) + ox, h, z + oz] }; for (let n = 0; n <= 4; n++) if (k() < 0.8) pen.rod('rust', p(n / 4.2, 0.1), p(n / 4.2, 1.15), 0.025, '#5f4a3c', 4, 0.025, false); const end = 0.55 + k() * 0.4; pen.rod('rust', p(0, 1.15), p(end, 1.15 - k() * 0.2), 0.03, '#6d5444', 5, 0.03, false) })
  }
  private shaft(i: number) {
    const y = i * STOREY, z = this.zn + 2.15, e = this.plan.half - T, C = '#8a8478', lift = this.plan.lift!
    this.lean('concrete', C, [3.9, 4.05], [y, y + STOREY - THICK], [this.zn, z + 0.15]); this.lean('concrete', C, [4.05, 4.4], [y, y + STOREY - THICK], [z, z + 0.15]); this.lean('concrete', C, [5.95, e], [y, y + STOREY - THICK], [z, z + 0.15]); this.lean('concrete', C, [4.4, 5.95], [y + HEAD, y + STOREY - THICK], [z, z + 0.15])
    this.bits(y, pen => { pen.box('rust', [0.42, HEAD, 0.05], [4.6, HEAD / 2, z + 0.02], '#77705f', [0, 0, 0.02]).box('rust', [0.05, HEAD, 0.06], [4.37, HEAD / 2, z + 0.17], '#4d4238').box('rust', [0.05, HEAD, 0.06], [5.98, HEAD / 2, z + 0.17], '#4d4238').box('hazard', [1.6, 0.03, 0.12], [5.17, 0.02, z + 0.2], '#a89a70'); if (i >= lift) for (const x of [4.9, 5.2]) pen.rod('flat', [x, 0, z - 1.1], [x + this.plan.lean[0], STOREY, z - 1.1 + this.plan.lean[1]], 0.02, '#26221e', 3, 0.02, false); if (i === lift) pen.box('rust', [1.9, 2.1, 0.05], [5.12, 1.05, this.zn + 0.1], '#6d6a58').box('rust', [0.05, 2.1, 1.9], [4.15, 1.05, this.zn + 1.05], '#66634f').box('rust', [0.05, 2.1, 1.9], [6.1, 1.05, this.zn + 1.05], '#66634f').rod('rust', [4.2, 2.1, z - 1.1], [6.1, 2.1, z - 1.1], 0.06, '#4c4a3c', 5) })
  }
  /** What was in it. On the ones that lean the most, all of it has ended up at the same end. */
  private room(i: number, was: string) {
    const { half, lean, burnt } = this.plan, y = i * STOREY, r = this.r, e = half - T, z0 = this.zn + this.lane * 2 + 1.75, black = burnt?.includes(i), dim = (c: string) => black ? '#54493f' : c, slide = Math.abs(lean[0]) > 0.4 && i > 1 ? Math.sign(lean[0]) : 0
    const taken: Rect[] = [...this.holes[i]], fits = (x: number, z: number, w: number, d: number) => { const box: Rect = [x - w / 2 - 0.1, x + w / 2 + 0.1, z - d / 2 - 0.1, z + d / 2 + 0.1]; if (box[0] < -e || box[1] > e || box[2] < z0 - 1.4 || box[3] > e || taken.some(t => box[0] < t[1] && box[1] > t[0] && box[2] < t[3] && box[3] > t[2])) return false; taken.push(box); return true }
    /** One piece of furniture: a solid lump the size of it, and what it looks like */
    const put = (x: number, z: number, [w, h, d]: Triple, turn: number, drawing: (pen: Pen) => void, room = 0) => {
      if (slide) { x += slide * (e - Math.abs(x)) * 0.6; turn += (r() - 0.5) * 0.7 }
      const c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn)); if (!fits(x, z, w * c + d * s + room, w * s + d * c + room)) return false
      const [px, pz] = this.place(x, z, y); yard.solid({ x: px, z: pz, hx: w / 2, hz: d / 2, bottom: y, top: y + h, yaw: this.plan.yaw + turn }); trim(pen => { pen.stand(px, y, pz, this.plan.yaw + turn); drawing(pen) }); return true
    }
    const wood = dim('#8b6d50'), dark = dim('#5e4a38'), steel = dim('#6d7468')
    const desk = (x: number, z: number, turn: number) => put(x, z, [1.5, 0.76, 0.75], turn, pen => { pen.box('planks', [1.5, 0.05, 0.75], [0, 0.74, 0], wood).box('planks', [0.42, 0.7, 0.7], [0.5, 0.36, 0], dark).box('planks', [0.05, 0.72, 0.7], [-0.7, 0.36, 0], dark).box('flat', [0.32, 0.02, 0.24], [-0.2, 0.775, 0.05], '#c9c0a4', [0, r() * 2, 0]).box('flat', [0.34, 0.2, 0.3], [0.35, 0.86, -0.1], '#2e2f2b', [0, 0.3, 0]).box('padded', [0.42, 0.06, 0.42], [-0.15, 0.46, 0.75], dim('#5c4438'), [0, 0.6, 0]).box('planks', [0.42, 0.5, 0.05], [-0.28, 0.72, 0.92], dark, [0.1, 0.6, 0]).rod('flat', [-0.15, 0, 0.75], [-0.15, 0.45, 0.75], 0.04, '#33302a', 5) })
    const cabinet = (x: number, z: number, turn: number) => put(x, z, [0.95, 1.35, 0.5], turn, pen => { for (const s of [-1, 1]) { pen.box('rust', [0.46, 1.33, 0.5], [s * 0.24, 0.67, 0], steel, [0, 0, s * 0.012]); for (let k = 0; k < 4; k++) pen.box('rust', [0.4, 0.28, 0.03], [s * 0.24, 0.2 + k * 0.32, 0.255 + (k === 2 && s > 0 ? 0.16 : 0)], dim('#7d8476')).box('flat', [0.1, 0.02, 0.02], [s * 0.24, 0.24 + k * 0.32, 0.28 + (k === 2 && s > 0 ? 0.16 : 0)], '#2a2722') } })
    const bed = (x: number, z: number, turn: number) => put(x, z, [1, 0.5, 2], turn, pen => { pen.box('canvas', [0.94, 0.2, 1.9], [0, 0.4, 0], dim('#b3a993'), [0, 0, 0.02]).box('canvas', [0.98, 0.09, 1.1], [0.03, 0.51, 0.35], dim('#7a4f42'), [0.03, 0.05, 0]).box('canvas', [0.6, 0.14, 0.34], [0, 0.55, -0.72], dim('#cfc8b6'), [0, 0.2, 0]); for (const b of [-1, 1]) { pen.rod('rust', [-0.47, b < 0 ? 1 : 0.75, b * 0.98], [0.47, b < 0 ? 1 : 0.75, b * 0.98], 0.025, '#4a443b', 5); for (const a of [-0.47, 0, 0.47]) pen.rod('rust', [a, 0, b * 0.98], [a, b < 0 ? 1 : 0.75, b * 0.98], 0.022, '#4a443b', 4) } })
    const wardrobe = (x: number, z: number, turn: number) => put(x, z, [1.2, 1.95, 0.58], turn, pen => { pen.box('planks', [1.2, 1.9, 0.55], [0, 0.97, 0], dark).box('planks', [0.55, 1.7, 0.03], [-0.29, 1, 0.29], wood).box('planks', [0.55, 1.7, 0.03], [0.42, 1, 0.5], wood, [0, -0.9, 0.02]).box('planks', [1.28, 0.07, 0.64], [0, 1.94, 0], wood) })
    const sofa = (x: number, z: number, turn: number) => { const c = dim(['#7a4b3c', '#5d6a56', '#6a5a70'][Math.floor(r() * 3)]); return put(x, z, [1.9, 0.5, 0.85], turn, pen => { pen.box('padded', [1.9, 0.42, 0.85], [0, 0.22, 0], c).box('padded', [1.9, 0.5, 0.2], [0, 0.66, -0.34], c, [-0.1, 0, 0]); for (const s of [-1, 1]) pen.box('padded', [0.2, 0.62, 0.85], [s * 0.87, 0.32, 0], c) }) }
    const table = (x: number, z: number, turn: number) => put(x, z, [1.3, 0.75, 0.85], turn, pen => { pen.box('planks', [1.3, 0.05, 0.85], [0, 0.73, 0], wood); for (const a of [-1, 1]) for (const b of [-1, 1]) pen.box('planks', [0.07, 0.72, 0.07], [a * 0.56, 0.36, b * 0.34], dark); pen.rod('flat', [0.2, 0.76, 0.1], [0.2, 0.98, 0.1], 0.045, '#3f5340', 6, 0.03).box('flat', [0.24, 0.015, 0.24], [-0.25, 0.765, 0], '#c8c4b4', [0, 0.4, 0]).box('planks', [0.4, 0.05, 0.4], [-0.9, 0.3, 0.2], wood, [0.2, 0.4, 1.3]) })
    const stove = (x: number, z: number, turn: number) => put(x, z, [1.9, 0.92, 0.6], turn, pen => { pen.box('tile', [0.6, 0.9, 0.58], [-0.62, 0.45, 0], dim('#c4c0b2')).box('planks', [1.25, 0.86, 0.56], [0.32, 0.43, 0], dim('#7f8a78')).box('tile', [1.3, 0.06, 0.6], [0.32, 0.89, 0], dim('#b8b2a0')).box('flat', [0.44, 0.34, 0.02], [-0.62, 0.42, 0.3], '#2a2824').rod('rust', [-0.62, 0.9, -0.2], [-0.62, 2.9, -0.2], 0.08, '#4b443c', 7) })
    const bags = (x: number, z: number, long: number, turn: number, rows = 3) => { if (!fits(x, z, Math.abs(Math.cos(turn)) * long + 0.4, Math.abs(Math.sin(turn)) * long + 0.4)) return; const [px, pz] = this.place(x, z, y), from = yard.drawings.length; yard.bags([px, y, pz], long, rows, this.plan.yaw + turn); for (const d of yard.drawings.splice(from)) trim(d) }
    const crates = (x: number, z: number, turn: number) => put(x, z, [1, 0.85, 1], turn, pen => { pen.box('planks', [1, 0.6, 1], [0, 0.3, 0], '#8a7450').box('planks', [0.9, 0.25, 0.5], [0, 0.73, 0.1], '#6b7350', [0, 0.2, 0]) })
    // The shoulders of it
    if ('lonr'.includes(was)) for (const s of [-1, 1]) { const x = s * 2.75, z = 2.3; if (this.holes[i].some(h => x > h[0] - 0.4 && x < h[1] + 0.4 && z > h[2] - 0.4 && z < h[3] + 0.4)) continue; if (was === 'l') { this.lean('tile', dim('#a79a80'), [x - 0.3, x + 0.3], [y, y + STOREY - THICK], [z - 0.3, z + 0.3], { leave: 'tb' }) } else this.lean('concrete', dim('#8f897d'), [x - 0.25, x + 0.25], [y, y + STOREY - THICK], [z - 0.25, z + 0.25], { leave: 'tb' }); taken.push([x - 0.35, x + 0.35, z - 0.35, z + 0.35]) }
    if (was === 'c') { for (const [x, z, a] of [[-1.6, 2.2, 0.2], [1.9, 1.6, 0.5]] as const) put(x, z, [1.5, 0.5, 0.5], a, pen => pen.box('planks', [1.5, 0.06, 0.45], [0, 0.45, 0], '#6d5138').box('planks', [1.5, 0.5, 0.05], [0, 0.7, -0.22], '#6d5138', [-0.1, 0, 0]).box('planks', [0.06, 0.45, 0.45], [0.7, 0.22, 0], '#54402e').box('planks', [0.06, 0.45, 0.45], [-0.7, 0.22, 0], '#54402e')); return }
    if (was === 'f') {
      // Two rooms and a way through between them
      const w: YardSkin = black ? 'char' : 'paper', c = dim(this.plan.papers[(i + 1) % this.plan.papers.length]), at = z0 - 0.15, top = STOREY - THICK, wall = (x: Pair, up: Pair, z: Pair) => { if (!this.hit((x[0] + x[1]) / 2, y + 1.4, (z[0] + z[1]) / 2, -0.3)) this.lean(w, c, x, [y + up[0], y + up[1]], z, { leave: 'b' }) }
      for (const [a, b] of [[-e, -4.2], [-2.5, 2.5], [4.2, e]] as const) wall([a, b], [0, top], [at - 0.12, at]); for (const a of [-4.2, 2.5]) wall([a, a + 1.7], [HEAD, top], [at - 0.12, at])
      wall([-0.06, 0.06], [0, top], [at, 1.5]); wall([-0.06, 0.06], [0, top], [3.3, e]); wall([-0.06, 0.06], [HEAD, top], [1.5, 3.3]); taken.push([-0.7, 0.7, at, e], [-4.4, -2.3, at - 1, at + 1.1], [2.3, 4.4, at - 1, at + 1.1])
      bed(-5, 4.9, 0.05); wardrobe(-2.2, 5.7, Math.PI); table(-3.2, 2.6, 0.4); stove(4.9, 5.7, Math.PI); sofa(2.2, 4.8, Math.PI / 2 + 0.2); if (r() < 0.6) table(4, 3, 1.2)
      this.bits(y, pen => { pen.box('canvas', [2.2, 0.012, 1.5], [2.9, 0.012, 2.4], dim(['#8c4638', '#4f6258', '#8a7340'][i % 3]), [0, 0.15, 0]); for (let k = 0; k < 3; k++) pen.box('flat', [0.5, 0.65, 0.03], [(k - 1) * 2.2 - 1.2, 1.65, at - 0.14], ['#4a3423', '#5b4a30', '#3a2c20'][k], [0, 0, (r() - 0.5) * 0.4]).box('flat', [0.4, 0.55, 0.012], [(k - 1) * 2.2 - 1.2, 1.65, at - 0.16], ['#6d7a72', '#8a7a5c', '#584a44'][k], [0, 0, 0]) }); return
    }
    if (was === 'l') { put(0, 0.6, [3.4, 1.05, 0.7], 0.06, pen => pen.box('planks', [3.4, 1, 0.65], [0, 0.5, 0], '#6d4f38').box('tile', [3.6, 0.07, 0.8], [0, 1.03, 0], '#a89c84').box('flat', [0.16, 0.1, 0.2], [0.6, 1.12, 0], '#2a2723')); sofa(-4.6, 4.7, 0.5); sofa(4.6, 4.4, -0.7); bags(0.4, 4.8, 3, 0.1, 4); crates(-4.8, 1.2, 0.3) }
    else if (was === 'o') { for (const [x, z] of [[-4.6, 0.8], [-1.2, 1], [1.6, 0.4], [-4.4, 4], [-0.4, 4.2], [4.7, 4.1], [4.7, 1.2]] as const) if (r() < 0.8) desk(x + (r() - 0.5) * 0.4, z + (r() - 0.5) * 0.5, (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.5); cabinet(-5.85, 2.4, Math.PI / 2); cabinet(1.8, 5.85, Math.PI); if (r() < 0.6) cabinet(5.8, 2.7, -Math.PI / 2) }
    else if (was === 'n') { bags(0, 5.5, 2.6, 0); bags(-4.6, 5.5, 2, 0); bags(5.4, 1.6, 2, Math.PI / 2); crates(-3.8, 0.8, 0.4); bed(3.6, 0.6, 1.4); table(-0.6, 2.8, 0.2) }
    else { crates(-4.6, 4.6, 0.7); if (r() < 0.6) sofa(4.4, 0.8, 2.6); cabinet(-5.8, 1, Math.PI / 2) }
    // Plaster, paper, and the ceiling, all over it
    const k = dice(i * 91 + Math.round(this.plan.x * 3)), n = was === 'r' ? 26 : 13; this.bits(y, pen => { for (let j = 0; j < n; j++) { const x = (k() - 0.5) * e * 1.9, z = -1 + k() * (e + 0.8), s = 0.1 + k() * 0.3; if (this.holes[i].some(h => x > h[0] - 0.2 && x < h[1] + 0.2 && z > h[2] - 0.2 && z < h[3] + 0.2)) continue; if (j % 3) pen.box('concrete', [s * 1.5, s * 0.4, s], [x, s * 0.15, z], '#8f897e', [k() * 0.4, k() * 6, k() * 0.4]); else pen.box('flat', [0.22, 0.006, 0.3], [x, 0.008 + j * 0.0004, z], '#c4bca2', [0, k() * 6, 0]) } const x = (k() - 0.5) * 6, z = 1 + k() * 3; pen.wire([[x, STOREY - THICK, z], [x + 0.1, STOREY - 0.9, z]], 0.014, '#1c1a18'); pen.rod('flat', [x + 0.1, STOREY - 1.02, z], [x + 0.1, STOREY - 0.86, z], 0.19, '#3d4038', 7, 0.05) })
  }
  /** Whatever is on top of it, or what is left where the rest of it was */
  private crown() {
    const { half, skin, tint, top, floors, trimTint } = this.plan, y = this.high, n = this.bays, r = this.r
    if (top === 'spire') return
    for (const side of ['n', 's', 'w', 'e'] as const) for (let b = 0; b < n; b++) {
      const across = side === 'n' || side === 's', edge = across ? half : half - T, [a0, a1] = this.bay(b), u0 = Math.max(-edge, a0), u1 = Math.min(edge, a1), line: Pair = side === 'n' || side === 'w' ? [-half, -half + T] : [half - T, half], u = (u0 + u1) / 2, x = across ? u : line[0], z = across ? line[0] : u, gone = this.plan.open?.some(o => o[0] === floors && o[1] === side && o[2] === b)
      if (gone || top === 'roof' && this.hit(x, y + 0.4, z, 0.2)) continue
      if (top === 'roof') { if (r() < 0.86) { this.lean(skin, tint, across ? [u0, u1] : line, [y, y + 0.85], across ? line : [u0, u1], { leave: 'b' }); this.lean('concrete', trimTint, across ? [u0, u1] : [line[0] - 0.06, line[1] + 0.06], [y + 0.85, y + 0.95], across ? [line[0] - 0.06, line[1] + 0.06] : [u0, u1], { ghost: true, every: 4 }) } }
      else for (let k = 0; k < 3; k++) { const h = r() < 0.2 ? 0 : 0.35 + r() ** 1.5 * 3.4, v0 = u0 + (u1 - u0) * k / 3, v1 = u0 + (u1 - u0) * (k + 1) / 3; if (h) this.lean(skin, tint, across ? [v0, v1] : line, [y, y + h], across ? line : [v0, v1], { leave: 'b', inside: [side, 'paper', '#a89c86'] }) }
    }
    if (top === 'snapped') { this.bits(y, pen => { for (let k = 0; k < 16; k++) { const x = (r() - 0.5) * half * 1.9, z = half * (r() * 1.9 - 0.95), lean = (r() - 0.5) * 1.4; pen.wire([[x, 0, z], [x + lean * 0.4, 0.8, z + 0.1], [x + lean, 1.2 + r(), z + r() - 0.5]], 0.025, '#5f3f2e', 4) } }); return }
    // Somewhere for the stairs to come out, the works of the lift, and what is always on a roof
    const odd = (floors - 1) % 2, z0 = this.zn + (odd ? this.lane + 0.1 : 0) - 0.02, z1 = z0 + this.lane + 0.06, a = this.run / 2, way = odd ? -1 : 1, low = way > 0 ? -a - 0.6 : a + 0.5, C = '#9a9184'
    this.lean('stock', C, [-a, a], [y, y + 2.55], odd ? [z1, z1 + 0.2] : [z1, z1 + 0.2], { leave: 'b' }); if (odd) this.lean('stock', C, [-a, a], [y, y + 2.55], [z0 - 0.2, z0], { leave: 'b' }); this.lean('stock', C, [low, low + 0.1], [y, y + 2.55], [z0, z1]); this.lean('concrete', '#8a8378', [-a - 0.25, a + 0.25], [y + 2.55, y + 2.75], [Math.max(-half, z0 - 0.35), z1 + 0.35])
    if (this.plan.lift !== undefined) { this.lean('stock', '#8d8375', [3.75, half - 0.35], [y + 2.2, y + 2.4], [this.zn, this.zn + 2.45]); for (const [x, z] of [[3.85, this.zn + 2.35], [half - 0.5, this.zn + 2.35], [3.85, this.zn + 0.1]] as const) this.lean('rust', '#5b4a3c', [x - 0.08, x + 0.08], [y, y + 2.2], [z - 0.08, z + 0.08], { leave: 'tb' }); this.bits(y, pen => pen.rod('rust', [4.6, 2, this.zn + 1.1], [5.7, 2, this.zn + 1.1], 0.32, '#524a3e', 10)) }
    const side = r() < 0.5 ? 1 : -1, clear = (x: number, z: number) => !this.holes[floors].some(h => x > h[0] - 1.2 && x < h[1] + 1.2 && z > h[2] - 1.2 && z < h[3] + 1.2)
    if (clear(side * 3.6, 3.4)) { const [px, pz] = this.place(side * 3.6, 3.4, y); yard.solid({ x: px, z: pz, hx: 1.25, hz: 1.25, bottom: y + 1.1, top: y + 3.5, round: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) this.flat('rust', '#54463a', [side * 3.6 + a * 0.8, 0, 3.4 + b * 0.8], [0.14, 1.15, 0.14], y); yard.draw(pen => pen.stand(px, y, pz, this.plan.yaw).tip([0.05, 0, 0.03]).rod('planks', [0, 1.1, 0], [0, 3.35, 0], 1.25, '#7f6a52', 11).rod('rust', [0, 3.35, 0], [0, 4.05, 0], 1.38, '#5c4c40', 11, 0.1)) }
    if (clear(-side * 3.4, 2.6)) { this.flat('rust', '#7d7a6b', [-side * 3.4, 0, 2.6], [1.7, 1, 1.2], y, { turn: 0.1 }); this.bits(y, pen => pen.rod('rust', [-side * 3.4, 1, 2.6], [-side * 3.4, 1.12, 2.6], 0.42, '#4b463c', 9)) }
    this.bits(y, pen => { const x = -side * 5.4, z = 5.4; pen.rod('flat', [x, 0, z], [x + 0.5, 5.6, z], 0.05, '#3b352e', 5, 0.03); for (const h of [3.4, 4.2, 5]) pen.rod('flat', [x - 0.6 + h * 0.09, h, z - 0.2], [x + 0.8 + h * 0.09, h + 0.1, z + 0.2], 0.025, '#3b352e', 4) })
  }
  /** Under every hole there is what used to be in it */
  private rubble() {
    for (const [x, , z, r] of this.plan.hits ?? []) { const out = this.plan.half + 1.1, far = Math.max(Math.abs(x), Math.abs(z)); if (far < this.plan.half - 1.5) continue; const k = (out + r * 0.25) / far, [px, pz] = this.place(x * (Math.abs(x) > Math.abs(z) ? k : 0.8), z * (Math.abs(z) >= Math.abs(x) ? k : 0.8), 0); heap(px, pz, r * 0.62 + 0.6, 0.6 + r * 0.17, this.plan.skin, this.plan.tint) }
  }
  /** Somewhere on floor `i` with nothing within reach of an elbow, looking out over whatever is going on */
  spot(i: number, pick: number): Spot {
    const y = i * STOREY, near = yard.solids.slice(this.from, this.to), k = dice(pick * 613 + i * 57 + Math.round(this.plan.x)), e = this.plan.half - T - 0.75
    for (let n = 0; n < 600; n++) {
      const x = (k() * 2 - 1) * e, z = Math.max(-2.6, -e) + k() * (e + 2.4), [px, pz] = this.place(x, Math.min(e, z), y), away = (s: typeof near[number], grow: number) => { const c = Math.cos(s.yaw ?? 0), n = Math.sin(s.yaw ?? 0), dx = px - s.x, dz = pz - s.z; return s.round ? Math.hypot(dx, dz) > s.hx + grow : Math.abs(dx * c - dz * n) > s.hx + grow || Math.abs(dx * n + dz * c) > s.hz + grow }
      if (this.holes[i].some(h => x > h[0] - 1.1 && x < h[1] + 1.1 && z > h[2] - 1.1 && z < h[3] + 1.1)) continue
      if (near.some(s => s.top > y + 0.02 && s.bottom < y + 2.2 && !away(s, 0.62))) continue
      // Facing whichever way there is the most to see
      let best = Math.PI, most = -1; for (let a = 0; a < 16; a++) { const turn = a * Math.PI / 8 + k() * 0.2, inside = (d: number) => { const qx = px - Math.sin(turn) * d, qz = pz - Math.cos(turn) * d; return near.some(s => { if (s.top < y + 1.4 || s.bottom > y + 1.5) return false; const c = Math.cos(s.yaw ?? 0), n = Math.sin(s.yaw ?? 0), dx = qx - s.x, dz = qz - s.z; return Math.abs(dx * c - dz * n) < s.hx + 0.1 && Math.abs(dx * n + dz * c) < s.hz + 0.1 }) }; let d = 0.4; while (d < 9 && !inside(d)) d += 0.2; if (d > most + 0.5) { most = d; best = turn } }
      return { x: px, y, z: pz, yaw: best }
    }
    throw new Error(`Nowhere to stand on floor ${i} of ${this.plan.id}`)
  }
  to = 0
  done() { this.to = yard.solids.length; return this }
}

const H = 6.5
export const PLANS: readonly Plan[] = [
  { id: 'hotel', x: -56, z: -76, yaw: 0.05, half: H, floors: 6, lean: [-0.17, 0.06], skin: 'stock', tint: '#c2a08c', trimTint: '#b9ab90', papers: ['#b9a27c', '#9aa88c', '#b28672', '#a89a86'], top: 'roof', rooms: 'lffnfr', lift: 3, doors: [['s', 1], ['e', 3], ['n', 0]], hits: [[6.2, 15.5, 4.5, 3.4], [-6.4, 5, 2, 2.2]] },
  { id: 'bank', x: -12, z: -76, yaw: 0, half: H, floors: 9, lean: [0.12, 0.05], skin: 'concrete', tint: '#b9ae96', trimTint: '#8f8672', papers: ['#a39d86', '#8f9c98', '#a8957c'], top: 'roof', rooms: 'loonoorno', lift: 6, doors: [['s', 1], ['s', 2], ['w', 3], ['e', 3]], open: [[4, 'e', 2], [4, 's', 1]], hits: [[-5.8, 24, 5.6, 4.6], [6.4, 9, 5, 2.4]] },
  { id: 'flats', x: 13, z: -76, yaw: 0, half: H, floors: 8, lean: [-0.05, 0.05], skin: 'tile', tint: '#a8b0a0', trimTint: '#77796c', papers: ['#a9b09a', '#b79a80', '#8f9aa4', '#b5a680'], top: 'roof', rooms: 'lfffnfrf', lift: 0, burnt: [6, 7], doors: [['s', 2], ['w', 3], ['n', 0]], open: [[4, 'w', 2], [6, 'e', 2], [6, 'e', 3]], hits: [[0.5, 22.5, 6.6, 4.2]] },
  { id: 'insurance', x: 29.2, z: -76, yaw: 0, half: H, floors: 7, lean: [-0.5, 0], skin: 'concrete', tint: '#a59c94', trimTint: '#6f665e', papers: ['#9c8f86', '#93978a'], top: 'roof', rooms: 'loronoo', lift: 2, doors: [['s', 1], ['e', 2], ['s', 3]], open: [[6, 'w', 2], [6, 'w', 3], [7, 'w', 0], [7, 'w', 1], [7, 'w', 2], [7, 'w', 3]], hits: [[6.2, 11, 5.4, 3.8]] },
  { id: 'ministry', x: -38, z: -48, yaw: -0.06, half: H, floors: 8, lean: [0.52, -0.06], skin: 'stock', tint: '#b8aaa0', trimTint: '#a3937c', papers: ['#a89880', '#929a88', '#a98472'], top: 'roof', rooms: 'loonroor', lift: 5, doors: [['n', 0], ['s', 2], ['w', 2], ['e', 3]], hits: [[6.3, 8.4, 3.4, 3.3], [-6.3, 19, 0.6, 3.2], [2, 26, 6, 3.6]] },
  { id: 'exchange', x: -6, z: -48, yaw: 0, half: H, floors: 5, lean: [-0.24, 0.1], skin: 'concrete', tint: '#ada693', trimTint: '#7f7663', papers: ['#a09c88', '#a48f7a'], top: 'snapped', rooms: 'lonrr', lift: 1, doors: [['n', 3], ['s', 1], ['e', 2], ['w', 3]], open: [[5, 'n', 0], [5, 'e', 2], [5, 'e', 3], [5, 's', 3]], hits: [[5, 16.5, 5, 4.2], [-6.4, 10, 3, 2.4]] },
  { id: 'store', x: 50, z: -51, yaw: 0.12, half: H, floors: 6, lean: [0.3, -0.16], skin: 'stock', tint: '#c4b196', trimTint: '#8c7a5f', papers: ['#b0a184', '#9b8f86', '#8f9e90'], top: 'roof', rooms: 'loffnr', lift: 4, burnt: [5], doors: [['n', 0], ['s', 1], ['w', 2], ['e', 3]], hits: [[-6.2, 13, 5.2, 3.6], [5, 19.5, 6, 3]] },
]
export const TOWERS = PLANS.map(p => new Tower(p).done())
const [, bank, flats, insurance, , exchange] = TOWERS

// ---- From one to another -------------------------------------------------------------------------
{
  // The way over from the bank to the flats, for people who did not care to get wet
  const y = 4 * STOREY, [x0] = bank.place(H - 0.35, 0, y), [x1] = flats.place(-H + 0.35, 0, y), z = -76 + 1.8, C = '#8b8577', mid = (x0 + x1) / 2, wide = 1.15
  yard.slab('concrete', C, [x0, mid - 0.5], [y - THICK, y], [z - wide, z + wide], { every: 1.6 }).slab('concrete', C, [mid - 0.5, mid + 1.3], [y - THICK, y], [z - wide, z - 0.2], { every: 1.6 }).slab('concrete', C, [mid + 1.3, x1], [y - THICK, y], [z - wide, z + wide], { every: 1.6 })
  for (const s of [-1, 1]) for (const [a, b] of [[x0, mid - 1.4], [mid + (s < 0 ? -1.4 : 2), x1]] as const) yard.slab('rust', '#7c8074', [a, b], [y, y + 0.95], [z + s * wide - 0.05, z + s * wide + 0.05], { every: 1.6 })
  yard.slab('rust', '#6d6f64', [x0, mid - 0.9], [y + 2.6, y + 2.72], [z - wide - 0.1, z + wide + 0.1], { every: 1.6 }).slab('rust', '#6d6f64', [mid + 2.2, x1], [y + 2.6, y + 2.72], [z - wide - 0.1, z + wide + 0.1], { every: 1.6 })
  yard.draw(pen => { pen.stand(0, y, z); for (const s of [-1, 1]) { pen.box('rust', [x1 - x0, 0.34, 0.14], [mid, -0.4, s * (wide - 0.05)], '#5a4537').rod('rust', [mid - 0.9, 2.65, s * wide], [mid + 1.2, 2.1, s * wide * 0.9], 0.05, '#5a4537', 4); for (let x = x0 + 0.4; x < x1; x += 1.45) if (Math.abs(x - mid) > 1.3) pen.box('rust', [0.09, 1.7, 0.09], [x, 1.75, s * wide], '#4d4a40').rod('rust', [x, 0.95, s * wide], [x + 0.7, 2.6, s * wide], 0.02, '#4d4a40', 3) } })
}
{
  // A girder off the top of the exchange, with its other end through a window of the bank
  const [ax, az] = exchange.place(-4.5, -H - 0.1, 5 * STOREY), [bx, bz] = bank.place(-1.6, H - 0.5, 4 * STOREY), a: Triple = [ax, 5 * STOREY + 0.05, az + 1.2], b: Triple = [bx, 4 * STOREY + 0.14, bz], wide = 0.95
  slope('rust', '#7a5140', a, b, wide, 0.3, { ghost: true }); const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), pitch = -Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]))
  yard.draw(pen => { pen.stand((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, yaw).tip([pitch, 0, 0]).box('rust', [wide, 0.08, long + 0.2], [0, -0.04, 0], '#8a5c46', [0, 0, 0], '', 1.6).box('rust', [0.09, 0.7, long + 0.2], [0, -0.4, 0], '#6d4837', [0, 0, 0], '', 1.6).box('rust', [wide, 0.08, long + 0.2], [0, -0.78, 0], '#7a5140', [0, 0, 0], '', 1.6); for (let i = 0; i < 9; i++) pen.box('rust', [wide * 0.9, 0.68, 0.05], [0, -0.4, (i / 8 - 0.5) * long], '#5f3f30') })
}
{
  // Where the insurance is leaning, there is only a step to take
  const y = 6 * STOREY, [x0] = flats.place(H - 0.3, 0, y), [x1] = insurance.place(-H + 0.3, 0, y); yard.slab('planks', '#8f7757', [x0 - 0.5, x1 + 0.5], [y, y + 0.07], [-74.8, -73.3], { every: 1.6 })
  for (let k = 0; k < 7; k++) { const [px, pz] = insurance.place(-H + 0.1, (k - 3) * 1.8, 6.9 * STOREY); trim(pen => { const r = dice(k * 19 + 5); pen.stand(px, 6.6 * STOREY + r() * 2, pz, r() * 6).box('concrete', [0.5 + r() * 0.6, 0.4, 0.5], [0, 0, 0], '#8d857a', [r(), r(), r()]) }) }
}
/** Where people start: up the towers, on every sort of floor, two to a floor at most */
export const TOWER_SPAWNS: Spot[] = [[0, [1, 2, 3, 4]], [1, [1, 3, 5, 6, 8]], [2, [1, 3, 5, 7]], [3, [1, 3, 5]], [4, [1, 3, 5, 6]], [5, [1, 2, 3]], [6, [1, 2, 4]]].flatMap(([t, on]) => (on as number[]).map(i => { const s = TOWERS[t as number].spot(i, 1); return { ...s, x: s.x + WARZONE.x, z: s.z + WARZONE.z } }))
