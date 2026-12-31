import type { Vector3 } from 'three'
import { dice as thrown } from './cargoTextures'
import type { Solid } from './solids'
import type { Break } from './breaks'
import { STUFF, type Box, type Part, type Stuff, type Triple } from './westRuin'
import { Yard, type Extra, type Mood, type Pen, type YardSkin } from './yard'
export type { Triple } from './westRuin'

/** What all of Small Mercy is put up with: one yard, and a carpenter who has been told that every single board of it has to be able to come off. */
export const WEST = { x: 0, z: -1900, /** Half of it each way */ east: 132, south: 112, /** The bottom of the wash, and of the ditch round the fort */ wash: -4.6, ditch: -2.7, /** The boards everybody walks about on, and then each floor over that */ walk: 0.3, first: 4.1, second: 7.9 } as const
export const inWest = (z: number) => z < -1700 && z >= -2100
/** Ten to six, and no wind to speak of. It has been ten to six for some time. */
export const SUNDOWN: Mood = { sky: [0.92, 0.96, 1.16], ground: [0.76, 0.6, 0.5], sun: [-0.62, 0.5, 0.605], bright: [2.45, 1.72, 1.02] }
export type Pair = readonly [number, number]
export type Rect = readonly [x0: number, x1: number, z0: number, z1: number]
export type Paint = readonly [YardSkin, string]
/** The usual dice, thrown from the right side of nothing */
export const dice = (seed: number) => thrown(Math.abs(Math.round(seed)) + 1)

export interface Making { /** What it stands on. Left out, it is worked out from what is underneath it. */ on?: number[]; keeps?: number; strength?: number; falls?: 'drop' | 'topple'; /** How big it is, if none of it is solid, or if that is not the half of it */ box?: Box; /** Not stood on anything: it is fixed to whatever is nearest, no more than this far off */ hung?: number }
interface Tag { part: number; after: boolean; small: boolean }
const NOWHERE: Box = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }
export class Town extends Yard {
  readonly parts: Part[] = [{ id: 0, what: 'stone', strength: 1e9, solids: [], rest: [], box: NOWHERE, on: [], keeps: 0, falls: 'drop', high: 0 }]
  /** Which part each drawing is of, in the order they were drawn */
  readonly tags: Tag[] = []
  private readonly asked = new Set<number>()
  private readonly hung = new Map<number, number>()
  private now: Tag = { part: 0, after: false, small: false }
  override draw(drawing: (pen: Pen) => void) { this.tags.push({ ...this.now }); return super.draw(drawing) }
  override solid(s: Solid) { const { part, after } = this.now; if (part) { this.parts[part][after ? 'rest' : 'solids'].push(this.solids.length); if (after) s.gone = true } return super.solid(s) }
  /** Everything `make` puts up is one part. Gives back its number, for whatever is going to be stood on it. */
  part(what: Stuff, make: () => void, { on, keeps = 0.01, strength = STUFF[what].strength, falls = 'drop', box, hung }: Making = {}): number {
    const id = this.parts.length, was = this.now; this.parts.push({ id, what, strength, solids: [], rest: [], box: box ?? NOWHERE, on: on?.filter(n => n > 0) ?? [], keeps, falls, high: 0 }); if (hung) this.hung.set(id, hung); else if (!on) this.asked.add(id); this.now = { part: id, after: false, small: was.small }; make(); this.now = was; return id
  }
  /** What is left of it afterwards. Only inside a part. */
  after(make: () => void) { const was = this.now; this.now = { ...was, after: true }; make(); this.now = was; return this }
  /** Nothing `make` draws is worth seeing from the far end of the street */
  small(make: () => void) { const was = this.now; this.now = { ...was, small: true }; make(); this.now = was; return this }
  trim(drawing: (pen: Pen) => void) { return this.small(() => { this.draw(drawing) }) }
  /** Once it is all up: how big everything is, and what it is all stood on */
  finish() {
    const box = (s: Solid): Box => { const r = s.round ? s.hx : 0, c = Math.abs(Math.cos(s.yaw ?? 0)), n = Math.abs(Math.sin(s.yaw ?? 0)), w = r || s.hx * c + s.hz * n, d = r || s.hx * n + s.hz * c; return { x0: s.x - w, x1: s.x + w, z0: s.z - d, z1: s.z + d, y0: s.bottom, y1: s.top } }, cells = new Map<number, Part[]>()
    for (const p of this.parts) {
      if (!p.id) continue
      if (p.box === NOWHERE) p.box = p.solids.map(i => box(this.solids[i])).reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1) }), NOWHERE)
      const { x0, x1, y0, z0, z1 } = p.box, ground = y0 < -0.5 ? -99 : 0.45, near = new Set<Part>()
      for (let i = Math.floor((x0 - 0.2) / 8); i <= Math.floor((x1 + 0.2) / 8); i++) for (let j = Math.floor((z0 - 0.2) / 8); j <= Math.floor((z1 + 0.2) / 8); j++) { const k = i * 512 + j, has = cells.get(k); if (has) { for (const o of has) near.add(o); has.push(p) } else cells.set(k, [p]) }
      if (this.asked.has(p.id) && y0 > ground) for (const { id, what, box: o } of near) if (what !== 'glass' && what !== 'cloth' && (Math.abs(o.y1 - y0) < 0.36 || /* Eaves hang down over the top of whatever is holding them up */ p.what === 'roof' && what !== 'roof' && o.y1 > y0 && o.y1 < y0 + 1.5 && o.y0 < y0 - 0.6) && o.x0 < x1 + 0.2 && o.x1 > x0 - 0.2 && o.z0 < z1 + 0.2 && o.z1 > z0 - 0.2) p.on.push(id)
      const far = this.hung.get(p.id); if (far) { let best = far, to = 0; for (const { id, what, box: o } of near) { if (id === p.id || what === 'glass' || what === 'cloth') continue; const b = p.box, d = Math.hypot(Math.max(o.x0 - b.x1, 0, b.x0 - o.x1), Math.max(o.y0 - b.y1, 0, b.y0 - o.y1), Math.max(o.z0 - b.z1, 0, b.z0 - o.z1)); if (d < best) { best = d; to = id } } if (to) p.on.push(to) }
      p.high = Math.max(0, y0 - (p.on.length ? 0.3 : 0))
    }
    return this
  }
}
export const town = new Town(WEST.x, WEST.z)

// ---- Boards --------------------------------------------------------------------------------------
/** Something flat with four corners, facing whichever way it is told to */
export function quad(pen: Pen, skin: YardSkin, tint: string, a: Triple, b: Triple, c: Triple, d: Triple, facing: Triple, long = 4) {
  const n = [(b[1] - a[1]) * (c[2] - b[2]) - (b[2] - a[2]) * (c[1] - b[1]), (b[2] - a[2]) * (c[0] - b[0]) - (b[0] - a[0]) * (c[2] - b[2]), (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])], flat = Math.abs(facing[1]) > 0.6
  return pen.plate(skin, n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] >= 0 ? [a, b, c, d] : [d, c, b, a], tint, p => flat ? [p[0] / long, p[2] / long] : [(p[0] + p[2]) / long, p[1] / long])
}
/** Snapped off a hand's width up, or a good deal further down, all along a length of wall. Drawn along x from `from` to `to`, standing on nothing. */
export function stumps(pen: Pen, what: Stuff, from: number, to: number, tint: string, seed: number, high = 1) {
  const k = dice(seed), long = to - from
  if (what === 'adobe' || what === 'stone') { const n = Math.max(2, Math.round(long / 0.42)); for (let i = 0; i < n; i++) { const h = (0.12 + k() * 0.5) * high, w = long / n; pen.box(what === 'stone' ? 'ashlar' : 'adobe', [w * 0.98, h, 0.24], [from + w * (i + 0.5), h / 2, 0], tint, [0, 0, 0], 'b').box(what === 'stone' ? 'ashlar' : 'adobe', [w * 0.6, h * 0.5, 0.3], [from + w * (i + 0.5) + (k() - 0.5) * 0.3, 0.1, (k() - 0.5) * 1.3], tint, [k(), k() * 6, k()]) } return }
  const n = Math.max(2, Math.round(long / 0.24)); for (let i = 0; i < n; i++) { const h = (0.08 + k() ** 2 * 0.85) * high, w = long / n, x = from + w * (i + 0.5), lean = (k() - 0.5) * 0.22; pen.box('planks', [w * 0.86, h, 0.05], [x, h / 2, (k() - 0.5) * 0.09], tint, [lean, 0, lean * 0.6], 'b').plate('planks', [[x - w * 0.43, h, 0.03], [x + w * 0.43, h, 0.03], [x + (k() - 0.5) * w * 0.5, h + 0.09 + k() * 0.2, 0.01]], tint, p => [p[0], p[1]]) }
}
export interface Hole { /** Metres along to the middle of it */ at: number; wide: number; /** From the floor */ low?: number; high: number; kind?: /** Nothing in it, or a door that has been left open, or glass, or boards somebody has nailed over it */ 'way' | 'door' | 'glass' | 'shut'; tint?: string; /** Which side the door hangs on, and how far open it is */ ajar?: number; /** What somebody has written on the glass */ blind?: string }
export interface Faces { out: Paint; in: Paint; what?: 'board' | 'log' | 'adobe' | 'stone'; thick?: number; trim?: string; /** How long a piece of it comes off at once */ every?: number; strength?: number; /** Round the top of it, on the outside */ cornice?: boolean }
/**
 * A length of wall from one place to another. Going along it, the outside is on the side you would hang a sign if you were
 * walking east down the north side of the street: `from` west and `to` east is a front that faces south. Every couple of metres of
 * it is its own part, so somebody big can go through it a piece at a time, and what is over a hole stands on what is either side.
 */
export function wall([ax, az]: Pair, [bx, bz]: Pair, [y0, y1]: Pair, faces: Faces, holes: readonly Hole[] = [], more: Making = {}): number[] {
  const { out, in: inside, what = 'board', thick = what === 'adobe' ? 0.42 : what === 'stone' ? 0.36 : 0.16, trim = '#6d5a42', every = 1.9, strength, cornice } = faces, long = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax), c = Math.cos(yaw), n = Math.sin(yaw), high = y1 - y0, made: number[] = [], put = (s: number): Pair => [ax + c * s, az - n * s], seed = Math.round(ax * 7 + az * 13 + y0 * 31 + yaw * 5) + 9000
  const piece = (from: number, to: number, low: number, top: number, on?: number[], keeps?: number) => {
    if (to - from < 0.02 || top - low < 0.02) return 0
    const w = to - from, h = top - low, [x, z] = put((from + to) / 2), id = town.part(what, () => {
      town.solid({ x, z, hx: w / 2, hz: thick / 2, bottom: y0 + low, top: y0 + top, ...(Math.abs(yaw) > 1e-6 && { yaw }) })
      town.draw(pen => { pen.stand(ax, y0, az, yaw).sheet(out[0], [from, low, thick / 2], [w, 0, 0], [0, h, 0], out[1], undefined, 1.2, [from, low]).sheet(inside[0], [to, low, -thick / 2], [-w, 0, 0], [0, h, 0], inside[1], undefined, 1.2, [-to, low]); const edge = what === 'adobe' ? 'adobe' : what === 'stone' ? 'ashlar' : 'planks', dark = what === 'board' || what === 'log' ? trim : out[1]; pen.sheet(edge, [to, low, thick / 2], [0, 0, -thick], [0, h, 0], dark).sheet(edge, [from, low, -thick / 2], [0, 0, thick], [0, h, 0], dark).sheet(edge, [from, top, thick / 2], [w, 0, 0], [0, 0, -thick], dark); if (y0 + low > 0.4) pen.sheet(edge, [from, low, -thick / 2], [w, 0, 0], [0, 0, thick], dark) })
      if (cornice && top > high - 0.02) town.draw(pen => pen.stand(ax, y0, az, yaw).box('planks', [w, 0.24, 0.2], [(from + to) / 2, high - 0.02, thick / 2 + 0.08], trim).box('planks', [w, 0.1, 0.34], [(from + to) / 2, high + 0.13, thick / 2 + 0.12], trim))
      if (what === 'board') town.trim(pen => { pen.stand(ax, y0, az, yaw); if (low < 0.05) pen.box('planks', [w, 0.2, 0.04], [(from + to) / 2, 0.1, thick / 2 + 0.02], trim, [0, 0, 0], 'Zb').box('planks', [w, 0.14, 0.03], [(from + to) / 2, 0.07, -thick / 2 - 0.015], trim, [0, 0, 0], 'zb'); for (const [s, end] of [[from, 0], [to, long]] as const) if (Math.abs(s - end) < 0.02) pen.box('planks', [0.16, h, 0.05], [end ? s - 0.07 : s + 0.07, low + h / 2, thick / 2 + 0.02], trim, [0, 0, 0], 'Ztb') })
      if (low < 0.05) town.after(() => town.draw(pen => { pen.stand(ax, y0, az, yaw); stumps(pen, what, from, to, what === 'adobe' || what === 'stone' ? out[1] : trim, seed + from * 17) }))
    }, { ...more, ...(on && { on }), ...(keeps !== undefined && { keeps }), ...(strength && { strength }) })
    made.push(id); return id
  }
  const sorted = [...holes].sort((a, b) => a.at - b.at), sides: number[][] = []; let from = 0
  // The parts with nothing in them go up first
  for (const [i, end] of [...sorted.map(o => o.at - o.wide / 2), long].entries()) { const w = end - from, many = Math.max(1, Math.round(w / every)), row: number[] = []; for (let k = 0; k < many; k++) { const id = piece(from + w * k / many, from + w * (k + 1) / many, 0, high); if (id) row.push(id) } sides.push(row); if (sorted[i]) from = sorted[i].at + sorted[i].wide / 2 }
  for (const [i, o] of sorted.entries()) {
    const { at, wide, low = 0, high: top, kind = low ? 'glass' : 'way', tint = trim } = o, a = at - wide / 2, b = at + wide / 2, by = [sides[i][sides[i].length - 1] ?? 0, sides[i + 1][0] ?? 0].filter(n => n > 0), over = piece(a, b, top, high, by, 0.5), under = low ? piece(a, b, 0, low) : 0, [x, z] = put(at), all = [...by, over, under].filter(n => n > 0)
    const frame = (pen: Pen) => { pen.stand(ax, y0, az, yaw); for (const s of [a + 0.05, b - 0.05]) pen.box('planks', [0.12, top - low, thick + 0.12], [s, (low + top) / 2, 0], tint, [0, 0, 0], 'tb'); pen.box('planks', [wide + 0.24, 0.13, thick + 0.16], [at, top + 0.02, 0], tint); if (low) pen.box('planks', [wide + 0.24, 0.09, thick + 0.3], [at, low, 0], tint) }
    if (kind === 'way' || kind === 'door') town.part('post', () => town.small(() => { town.draw(frame) }), { on: by, keeps: 1, strength: 1e9, box: { x0: x - 0.1, x1: x + 0.1, y0: y0 + top, y1: y0 + top + 0.1, z0: z - 0.1, z1: z + 0.1 } })
    if (kind === 'door') {
      const turn = yaw + (o.ajar ?? 1.9), w = wide - 0.14, [hx, hz] = put((o.ajar ?? 1.9) < 0 ? a + 0.08 : a + 0.08), dx = Math.cos(turn), dz = -Math.sin(turn)
      town.part('board', () => { town.solid({ x: hx + dx * w / 2, z: hz + dz * w / 2, hx: w / 2, hz: 0.03, bottom: y0, top: y0 + top - 0.06, yaw: turn, handsPass: false }); town.draw(pen => { pen.stand(hx, y0, hz, turn).box('planks', [w, top - 0.1, 0.055], [w / 2, top / 2, 0], tint); for (const y of [0.35, top / 2 + 0.1, top - 0.4]) for (const s of [-1, 1]) pen.box('planks', [w - 0.1, 0.14, 0.03], [w / 2, y, s * 0.04], trim); for (const s of [-1, 1]) pen.ball('iron', [0.035, 0.035, 0.035], [w - 0.12, 1.05, s * 0.07], '#b48a3c', 1) }) }, { on: by.slice(0, 1), keeps: 1, strength: 1 })
    }
    if (kind === 'glass' || kind === 'shut') town.part(kind === 'glass' ? 'glass' : 'board', () => {
      town.solid({ x, z, hx: wide / 2, hz: 0.05, bottom: y0 + low, top: y0 + top, ...(Math.abs(yaw) > 1e-6 && { yaw }) }); const mid = (low + top) / 2, h = top - low
      const bars = (pen: Pen) => { frame(pen); pen.box('planks', [wide - 0.1, 0.06, 0.07], [at, mid, 0], tint, [0, 0, 0], 'xX'); if (wide > 1.1) for (let s = 1; s < Math.round(wide / 0.75); s++) pen.box('planks', [0.045, h, 0.06], [a + wide * s / Math.round(wide / 0.75), mid, 0], tint, [0, 0, 0], 'tb') }
      town.small(() => { town.draw(bars) })
      if (kind === 'glass') town.draw(pen => { pen.stand(ax, y0, az, yaw).sheet('pane', [a + 0.08, low + 0.04, 0.015], [wide - 0.16, 0, 0], [0, h - 0.06, 0], '#ffffff', undefined, 2, [a + az, low]).sheet('pane', [b - 0.08, low + 0.04, -0.015], [0.16 - wide, 0, 0], [0, h - 0.06, 0], '#ffffff', undefined, 2, [a + az, low]); if (o.blind) pen.sheet('canvas', [a + 0.1, top - h * 0.42, -0.05], [wide - 0.2, 0, 0], [0, h * 0.4, 0], o.blind).sheet('canvas', [b - 0.1, top - h * 0.42, -0.06], [0.2 - wide, 0, 0], [0, h * 0.4, 0], o.blind) })
      else town.draw(pen => { const k = dice(seed + at * 3); pen.stand(ax, y0, az, yaw); for (let y = low + 0.14; y < top; y += 0.36) for (const s of [-1, 1]) pen.box('planks', [wide + 0.3, 0.27, 0.04], [at, y, s * (thick / 2 + 0.06)], ['#8f7a5c', '#7d6a4f', '#9b8565'][Math.floor(k() * 3)], [0, 0, (k() - 0.5) * 0.12]) })
      if (kind === 'glass') town.after(() => town.trim(pen => { bars(pen); const k = dice(seed + at * 11); for (let i = 0; i < 9; i++) { const s = a + 0.1 + k() * (wide - 0.2), up = k() < 0.6, y = up ? low + 0.05 : top - 0.03, l = (0.08 + k() * 0.32) * (up ? 1 : -1); pen.plate('pane', up ? [[s - 0.06, y, 0], [s + 0.07, y, 0], [s + (k() - 0.5) * 0.1, y + l, 0]] : [[s + 0.07, y, 0], [s - 0.06, y, 0], [s + (k() - 0.5) * 0.1, y + l, 0]], '#dfeaea', p => [p[0], p[1]]) } }))
      made.push(town.parts.length - 1)
    }, { on: all, keeps: 1 })
  }
  return made
}
/** Boards to walk about on, cut round whatever comes up through them, in pieces about as long as a horse. The side anybody underneath looks at is `under`. */
export function floor([x0, x1, z0, z1]: Rect, y: number, [skin, tint]: Paint, under: Paint = ['planks', '#7b664c'], holes: readonly Rect[] = [], { thick = 0.2, each = 4, keeps = 0.5, what = 'board' as Stuff, strength = 2.6 } = {}): number[] {
  const cut = (a: number, b: number, at: readonly number[]) => { const edges = [...new Set([a, b, ...at.filter(v => v > a + 0.01 && v < b - 0.01)])].sort((p, q) => p - q), out = [edges[0]]; for (let i = 1; i < edges.length; i++) { const n = Math.max(1, Math.round((edges[i] - edges[i - 1]) / each)); for (let k = 1; k <= n; k++) out.push(edges[i - 1] + (edges[i] - edges[i - 1]) * k / n) } return out }, xs = cut(x0, x1, holes.flatMap(h => [h[0], h[1]])), zs = cut(z0, z1, holes.flatMap(h => [h[2], h[3]])), made: number[] = []
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const [a, b, c, d] = [xs[i], xs[i + 1], zs[j], zs[j + 1]], x = (a + b) / 2, z = (c + d) / 2; if (holes.some(h => x > h[0] && x < h[1] && z > h[2] && z < h[3])) continue
    made.push(town.part(what, () => {
      town.solid({ x, z, hx: (b - a) / 2, hz: (d - c) / 2, bottom: y - thick, top: y })
      town.draw(pen => pen.stand(0, 0, 0).sheet(skin, [a, y, d], [b - a, 0, 0], [0, 0, c - d], tint, undefined, 1.3, [a, -d]).sheet(under[0], [a, y - thick, c], [b - a, 0, 0], [0, 0, d - c], under[1], undefined, 1.6, [a, c]).box('planks', [b - a, thick, d - c], [x, y - thick / 2, z], '#6b583f', [0, 0, 0], 'tb'))
      town.trim(pen => { pen.stand(0, 0, 0); for (let s = a + 0.5; s < b; s += 1) pen.box('planks', [0.12, 0.16, d - c], [s, y - thick - 0.08, z], '#6b583f', [0, 0, 0], 't') })
      if (y < 0.5) return
      town.after(() => town.trim(pen => { const k = dice(x * 5 + z * 3 + y * 11); pen.stand(0, y - thick / 2, 0); for (let n = 0; n < 7; n++) { const s = a + (b - a) * k(), l = 0.2 + k() * 0.6, end = k() < 0.5; pen.box('planks', [0.16, 0.05, l], [s, 0, end ? c + l / 2 : d - l / 2], tint, [(end ? 1 : -1) * k() * 0.4, (k() - 0.5) * 0.3, 0]) } }))
    }, { keeps, strength }))
  }
  return made
}
/** One side of a roof, a rafter's width at a time: along x, up from the eaves to the ridge. Walked up in steps nobody can see. */
export function pitch([x0, x1]: Pair, [eave, ridge]: Pair, [low, high]: Pair, [skin, tint]: Paint, { along = 'x' as 'x' | 'z', each = 3.6, over = 0.5, strength = 1.8, on = undefined as number[] | undefined } = {}): number[] {
  const s = Math.sign(ridge - eave), run = Math.abs(ridge - eave) + over, rise = high - low, slope = Math.atan2(rise, Math.abs(ridge - eave)), foot = low - Math.tan(slope) * over, up = Math.max(1, Math.ceil((high - foot) / 0.3)), many = Math.max(1, Math.round((x1 - x0) / each)), made: number[] = []
  for (let i = 0; i < many; i++) {
    const a = x0 + (x1 - x0) * i / many, b = x0 + (x1 - x0) * (i + 1) / many, mid = (a + b) / 2, start = eave - s * over, at = (u: number, v: number, w: number): Triple => along === 'x' ? [u, v, w] : [w, v, u], face: Triple = along === 'x' ? [0, 1, -s * 0.7] : [-s * 0.7, 1, 0]
    made.push(town.part('roof', () => {
      for (let n = 0; n < up; n++) { const w = start + s * run * (n + 0.5) / up, y = foot + (high - foot) * (n + 0.5) / up + 0.08, [x, , z] = at(mid, 0, w); town.solid({ x, z, hx: along === 'x' ? (b - a) / 2 : run / up / 2 + 0.01, hz: along === 'x' ? run / up / 2 + 0.01 : (b - a) / 2, bottom: y - 0.3, top: y }) }
      const t = 0.14; town.draw(pen => { pen.stand(0, 0, 0); for (let n = 0; n < 3; n++) for (let m = 0; m < 2; m++) { const p = a + (b - a) * m / 2, q = a + (b - a) * (m + 1) / 2, u = n / 3, v = (n + 1) / 3, P = (g: number, e: number, y = 0): Triple => at(g, foot + (high - foot) * e + y, start + s * run * e); const uv = (g: Triple): [number, number] => [(along === 'x' ? g[0] : g[2]) / 1.5, Math.hypot(along === 'x' ? g[2] - start : g[0] - start, g[1] - foot) / 1.5], turn = (l: Triple[], f: Triple) => { const [A, B, C] = l, nx = (B[1] - A[1]) * (C[2] - B[2]) - (B[2] - A[2]) * (C[1] - B[1]), ny = (B[2] - A[2]) * (C[0] - B[0]) - (B[0] - A[0]) * (C[2] - B[2]), nz = (B[0] - A[0]) * (C[1] - B[1]) - (B[1] - A[1]) * (C[0] - B[0]); return nx * f[0] + ny * f[1] + nz * f[2] > 0 ? l : l.reverse() }
        pen.plate(skin, turn([P(p, u, t), P(q, u, t), P(q, v, t), P(p, v, t)], face), tint, uv).plate('planks', turn([P(p, u), P(q, u), P(q, v), P(p, v)], [-face[0], -1, -face[2]]), '#6f5a41', uv) }
        const E = (g: number, y: number): Triple => at(g, foot + y, start); quad(pen, 'planks', '#5d4a35', E(a, 0), E(b, 0), E(b, t), E(a, t), along === 'x' ? [0, 0, -s] : [-s, 0, 0]); for (const [g, f] of [[a, -1], [b, 1]] as const) quad(pen, 'planks', '#5d4a35', at(g, foot, start), at(g, high, start + s * run), at(g, high + t, start + s * run), at(g, foot + t, start), along === 'x' ? [f, 0, 0] : [0, 0, f]) })
    }, { keeps: 0.5, strength, ...(on && { on }) }))
  }
  return made
}
/** The three-cornered bit of wall at the end of a roof. `flat` is how far apart its feet are, and it faces `out`. */
export function gable([x, z]: Pair, wide: number, [low, high]: Pair, facing: 0 | 1 | 2 | 3, [skin, tint]: Paint, [inner, ink]: Paint, tidy = '#6d5a42') {
  const yaw = facing * Math.PI / 2, turned = facing % 2 === 1, up = Math.max(1, Math.ceil((high - low) / 0.6))
  return town.part('board', () => {
    for (let n = 0; n < up; n++) { const w = wide / 2 * (1 - (n + 0.4) / up); town.solid({ x, z, hx: turned ? 0.08 : w, hz: turned ? w : 0.08, bottom: low + (high - low) * n / up, top: low + (high - low) * (n + 1) / up }) }
    town.draw(pen => { pen.stand(x, low, z, yaw); const h = high - low, at = (s: number, y: number, d: number): Triple => [s * wide / 2, y * h, d], uv = (p: Triple): [number, number] => [p[0] / 1.7, p[1] / 1.7]; for (const [d, sk, ti, way] of [[0.08, skin, tint, 1], [-0.08, inner, ink, -1]] as const) for (const [a, b, c, e] of [[[-1, 0], [-0.5, 0], [-0.5, 0.5], null], [[-0.5, 0], [0.5, 0], [0.5, 0.5], [-0.5, 0.5]], [[0.5, 0], [1, 0], [0.5, 0.5], null], [[-0.5, 0.5], [0.5, 0.5], [0, 1], null]] as const) { const l = [a, b, c, ...(e ? [e] : [])].map(p => at(p[0], p[1], d)); pen.plate(sk, way > 0 ? l : l.reverse(), ti, uv) } for (const s of [-1, 1]) pen.rod('planks', [s * (wide / 2 + 0.1), -0.02, 0.12], [0, h + 0.06, 0.12], 0.09, tidy, 4) })
  }, { keeps: 0.4 })
}
/** Stairs, in one piece, up from `at` towards wherever `yaw` faces. Gives back how far along they went. */
export function stairs([x, y, z]: Triple, yaw: number, wide: number, up: number, { tint = '#8d7452', deep = 0.4, open = false, rail = 0 as -1 | 0 | 1 | 2, strength = 4 } = {}) {
  const n = Math.ceil(up / 0.32), rise = up / n, s = Math.sin(yaw), c = Math.cos(yaw), far = n * deep, box: Box = { x0: Math.min(x, x + s * far) - wide / 2, x1: Math.max(x, x + s * far) + wide / 2, z0: Math.min(z, z + c * far) - wide / 2, z1: Math.max(z, z + c * far) + wide / 2, y0: y, y1: y + up }
  town.part('board', () => {
    for (let i = 0; i < n; i++) { const d = (i + 0.5) * deep, top = y + rise * (i + 1); town.solid({ x: x + s * d, z: z + c * d, hx: wide / 2, hz: deep / 2 + 0.01, bottom: open ? Math.max(y, top - 0.5) : y, top, ...(yaw && { yaw }) }) }
    town.draw(pen => { pen.stand(x, y, z, yaw); for (let i = 0; i < n; i++) { pen.box('planks', [wide, 0.06, deep + 0.05], [0, rise * (i + 1) - 0.03, (i + 0.5) * deep], tint); if (!open) pen.box('planks', [wide - 0.06, rise - 0.05, 0.03], [0, rise * (i + 0.5), i * deep + 0.03], '#6f5a41', [0, 0, 0], 'tb') } const l = Math.hypot(far, up), a = -Math.atan2(up, far); for (const w of [-1, 1]) { pen.box('planks', [0.07, 0.34, l], [w * (wide / 2 + 0.02), up / 2 - 0.02, far / 2], '#5f4c37', [a, 0, 0]); if (!open) pen.plate('planks', w > 0 ? [[w * wide / 2, 0, far], [w * wide / 2, up - 0.1, far], [w * wide / 2, 0, 0]] : [[w * wide / 2, 0, 0], [w * wide / 2, up - 0.1, far], [w * wide / 2, 0, far]], '#7d684c', p => [p[2] / 1.4, p[1] / 1.4]) } })
    town.trim(pen => { pen.stand(x, y, z, yaw); for (const w of rail === 2 ? [-1, 1] : rail ? [rail] : []) { for (let i = 0; i < n; i += 2) pen.box('planks', [0.05, 0.86, 0.05], [w * (wide / 2 - 0.05), rise * (i + 1) + 0.43, (i + 0.5) * deep], '#5f4c37'); pen.rod('planks', [w * (wide / 2 - 0.05), 0.95, 0], [w * (wide / 2 - 0.05), up + 0.95, far], 0.045, '#5f4c37', 6) } })
    town.after(() => town.draw(pen => { pen.stand(x, y, z, yaw); const k = dice(x * 3 + z * 7); for (let i = 0; i < n; i++) pen.box('planks', [wide * (0.4 + k() * 0.5), 0.06, deep], [(k() - 0.5) * wide * 0.6, 0.05 + k() * 0.25, (i + 0.5) * deep], tint, [(k() - 0.5) * 0.7, k() * 2, (k() - 0.5) * 0.7]) }))
  }, { strength, box, ...(y > 0.5 ? {} : { on: [] }) })
  return far
}
/** Turned posts with a rail along the top, two metres of it to a part. Through these places in order. */
export function rail(points: readonly Triple[], { tint = '#8f7a5c', high = 0.95, on = undefined as number[] | undefined, fancy = true } = {}): number[] {
  const made: number[] = []
  for (let i = 1; i < points.length; i++) { const [ax, y, az] = points[i - 1], [bx, , bz] = points[i], long = Math.hypot(bx - ax, bz - az), many = Math.max(1, Math.round(long / 2)), yaw = Math.atan2(-(bz - az), bx - ax); for (let k = 0; k < many; k++) { const t = (k + 0.5) / many, w = long / many, x = ax + (bx - ax) * t, z = az + (bz - az) * t; made.push(town.part('post', () => { town.solid({ x, z, hx: w / 2, hz: 0.05, bottom: y, top: y + high, ...(Math.abs(yaw) > 1e-6 && { yaw }) }); town.draw(pen => pen.stand(x, y, z, yaw).box('planks', [w, 0.08, 0.12], [0, high - 0.03, 0], tint).box('planks', [w, 0.06, 0.07], [0, 0.16, 0], tint).box('planks', [0.11, high + 0.1, 0.11], [-w / 2 + 0.05, high / 2, 0], tint)); town.trim(pen => { pen.stand(x, y, z, yaw); const n = Math.round(w / 0.22); for (let s = 1; s < n; s++) { const p = -w / 2 + s * w / n; if (fancy) pen.rod('planks', [p, 0.18, 0], [p, 0.5, 0], 0.024, tint, 5, 0.045, false).rod('planks', [p, 0.5, 0], [p, high - 0.06, 0], 0.045, tint, 5, 0.022, false); else if (s % 3 === 1) pen.box('planks', [0.07, high - 0.2, 0.04], [p, high / 2 + 0.05, 0], tint) } }); town.after(() => town.trim(pen => pen.stand(x, y, z, yaw).box('planks', [0.1, 0.34, 0.1], [-w / 2 + 0.05, 0.17, 0], tint, [0.1, 0, 0.14]).box('planks', [w * 0.7, 0.07, 0.09], [0.1, 0.05, 0.2], tint, [0, 0.4, 0.05]))) }, on ? { on } : {})) } }
  return made
}
/** One post, holding something up */
export function post([x, y, z]: Triple, high: number, { r = 0.11, tint = '#7d684c', skin = 'planks' as YardSkin, round = false, brace = 0, strength = 0.9, what = 'post' as Stuff, on = undefined as number[] | undefined } = {}) {
  return town.part(what, () => {
    town.solid({ x, z, hx: r, hz: r, bottom: y, top: y + high, ...(round && { round }) })
    town.draw(pen => { pen.stand(x, y, z); if (round) pen.rod(skin, [0, 0, 0], [0, high, 0], r, tint, 8, r * 0.9); else pen.box(skin, [r * 2, high, r * 2], [0, high / 2, 0], tint, [0, 0, 0], 'b', 1.2) })
    if (brace) town.trim(pen => { pen.stand(x, y, z); for (const s of [-1, 1]) pen.box('planks', [0.08, 0.95, 0.1], [s * 0.33, high - 0.34, 0], tint, [0, 0, -s * 0.78]); pen.box('planks', [r * 3, 0.12, r * 3], [0, high - 0.06, 0], tint).box('planks', [r * 2.8, 0.16, r * 2.8], [0, 0.08, 0], tint) })
    town.after(() => town.draw(pen => pen.stand(x, y, z, x).box(skin, [r * 1.9, 0.42, r * 1.9], [0, 0.2, 0], tint, [0.06, 0, 0.1]).plate(skin, [[-r, 0.4, r], [r, 0.4, r], [0.02, 0.72, 0]], tint, p => [p[0], p[1]]).plate(skin, [[r, 0.4, -r], [-r, 0.4, -r], [0.02, 0.72, 0]], tint, p => [p[0], p[1]])))
  }, { strength, ...(on && { on }) })
}

// ---- What gets put in it -------------------------------------------------------------------------
/** Something with a lid on it. Red ones are not for whiskey. */
export function barrel(x: number, z: number, y = 0, tint = '#8a6442', { powder = false, lying = 0 } = {}) {
  return town.part(powder ? 'powder' : 'barrel', () => {
    if (lying) town.solid({ x, z, hx: 0.5, hz: 0.36, bottom: y, top: y + 0.72, yaw: lying }); else town.solid({ x, z, hx: 0.37, hz: 0.37, bottom: y, top: y + 0.98, round: true })
    const drum = (pen: Pen) => { if (lying) pen.stand(x, y + 0.36, z, lying).tip([0, 0, Math.PI / 2], [0.49, 0, 0]); else pen.stand(x, y, z, x * 3) ; return pen }
    town.draw(pen => { drum(pen).rod('planks', [0, 0, 0], [0, 0.49, 0], 0.29, tint, 10, 0.37).rod('planks', [0, 0.49, 0], [0, 0.98, 0], 0.37, tint, 10, 0.29); for (const [h, r] of [[0.12, 0.325], [0.34, 0.366], [0.62, 0.366], [0.84, 0.325]]) pen.rod('iron', [0, h, 0], [0, h + 0.05, 0], r, '#5b5148', 10, r, false) })
    if (powder) town.trim(pen => { for (const a of [0, 2.1, 4.2]) { drum(pen).tip([0, a, 0]).box('flat', [0.34, 0.3, 0.02], [0, 0.49, 0.36], '#e6dcc0').box('flat', [0.05, 0.16, 0.02], [0, 0.53, 0.37], '#a8281e').box('flat', [0.05, 0.05, 0.02], [0, 0.4, 0.37], '#a8281e') } })
    town.after(() => town.trim(pen => { const k = dice(x * 7 + z * 3 + 40); for (let i = 0; i < 7; i++) pen.stand(x + (k() - 0.5) * 1.1, y + 0.03, z + (k() - 0.5) * 1.1, k() * 6).box('planks', [0.12, 0.03, 0.9 * (0.4 + k() * 0.6)], [0, 0, 0], powder ? '#2c2420' : tint, [(k() - 0.5) * 0.2, 0, 0.1]); pen.stand(x, y + 0.02, z).rod('iron', [0, 0, 0], [0.1, 0.05, 0.02], 0.37, '#5b5148', 10, 0.37, false) }))
  })
}
export function crate(x: number, z: number, y = 0, size: Triple = [0.9, 0.8, 0.9], yaw = 0, tint = '#a08560') {
  const [w, h, d] = size
  return town.part('crate', () => {
    town.solid({ x, z, hx: w / 2, hz: d / 2, bottom: y, top: y + h, ...(yaw && { yaw }) }); town.draw(pen => pen.stand(x, y, z, yaw).box('planks', [w - 0.05, h - 0.04, d - 0.05], [0, h / 2, 0], tint, [0, 0, 0], y < 0.4 ? 'b' : ''))
    town.trim(pen => { pen.stand(x, y, z, yaw); for (const s of [-1, 1]) { for (const e of [0.06, h - 0.06]) pen.box('planks', [w, 0.11, 0.04], [0, e, s * (d / 2 - 0.02)], '#7d6748').box('planks', [0.04, 0.11, d], [s * (w / 2 - 0.02), e, 0], '#7d6748'); pen.box('planks', [Math.hypot(w, h) * 0.86, 0.09, 0.03], [0, h / 2, s * (d / 2 - 0.015)], '#7d6748', [0, 0, Math.atan2(h, w) * s]) } })
    town.after(() => town.trim(pen => { const k = dice(x * 11 + z * 5 + 70); for (let i = 0; i < 6; i++) pen.stand(x + (k() - 0.5) * w * 1.5, y + 0.04 + k() * 0.08, z + (k() - 0.5) * d * 1.5, k() * 6).box('planks', [w * (0.4 + k() * 0.5), 0.03, 0.14], [0, 0, 0], tint, [(k() - 0.5) * 0.3, 0, (k() - 0.5) * 0.3]) }))
  })
}
const chair = (pen: Pen, x: number, y: number, z: number, yaw: number, tint = '#6e5438', over = false) => { pen.stand(x, y, z, yaw); if (over) pen.tip([-Math.PI / 2, 0, 0.1], [0, 0.22, 0]); pen.box('planks', [0.42, 0.04, 0.42], [0, 0.46, 0], tint).box('planks', [0.42, 0.08, 0.03], [0, 0.94, -0.21], tint).box('planks', [0.4, 0.06, 0.03], [0, 0.72, -0.2], tint); for (const a of [-1, 1]) pen.box('planks', [0.04, 0.96, 0.04], [a * 0.19, 0.48, -0.2], tint).box('planks', [0.04, 0.46, 0.04], [a * 0.19, 0.23, 0.18], tint) }
export { chair }
/** Somewhere to lose money, with what was left on it. `seats` is how many people were at it, and one of them left in a hurry. */
export function table(x: number, z: number, y: number, { r = 0.62, seats = 3, turn = 0, cloth = '#2f5a44', cards = true } = {}) {
  return town.part('crate', () => {
    town.solid({ x, z, hx: r, hz: r, bottom: y + 0.72, top: y + 0.79, round: true }); town.solid({ x, z, hx: 0.12, hz: 0.12, bottom: y, top: y + 0.74, round: true })
    town.draw(pen => pen.stand(x, y, z, turn).rod('planks', [0, 0.72, 0], [0, 0.77, 0], r, '#7d5f40', 14).rod('turf', [0, 0.771, 0], [0, 0.782, 0], r * 0.86, cloth, 14).rod('planks', [0, 0.06, 0], [0, 0.72, 0], 0.08, '#5e4730', 7, 0.06).box('planks', [0.7, 0.06, 0.08], [0, 0.04, 0], '#5e4730').box('planks', [0.08, 0.06, 0.7], [0, 0.04, 0], '#5e4730'))
    town.trim(pen => { const k = dice(x * 17 + z * 5); for (let i = 0; i < seats; i++) { const a = turn + i / seats * Math.PI * 2 + 0.4; chair(pen, x + Math.sin(a) * (r + 0.34), y, z + Math.cos(a) * (r + 0.34), a + Math.PI + (k() - 0.5) * 0.7, '#6e5438', i === seats - 1 && k() < 0.6) } if (cards) for (let i = 0; i < 8; i++) { const a = k() * 6, d = k() * r * 0.75; pen.stand(x + Math.sin(a) * d, y + 0.788, z + Math.cos(a) * d, k() * 6).box('flat', [0.07, 0.003, 0.1], [0, i * 0.0004, 0], i % 3 ? '#efe6cc' : '#9c2e22') } pen.stand(x + r * 0.4, y + 0.78, z - r * 0.3).rod('flat', [0, 0, 0], [0, 0.19, 0], 0.038, '#3c5a34', 7).rod('flat', [0, 0.19, 0], [0, 0.29, 0], 0.036, '#3c5a34', 7, 0.013); for (let i = 0; i < 3; i++) pen.stand(x - r * 0.35 + i * 0.09, y + 0.785, z + r * 0.25).rod('flat', [0, 0, 0], [0, 0.02 + i * 0.018, 0], 0.03, ['#a8281e', '#e8dcc0', '#2f4a7a'][i], 8) })
    town.after(() => town.trim(pen => { const k = dice(x * 13 + z * 9); pen.stand(x + 0.2, y + 0.3, z, turn).tip([1.1, 0, 0.3]).rod('planks', [0, 0, 0], [0, 0.05, 0], r, '#7d5f40', 14); for (let i = 0; i < 6; i++) pen.stand(x + (k() - 0.5) * 1.8, y + 0.04, z + (k() - 0.5) * 1.8, k() * 6).box('planks', [0.05, 0.05, 0.5], [0, 0, 0], '#5e4730', [k() * 0.3, 0, 0]) }))
  })
}
/** An oil lamp, on a chain, or on a bracket if there is nothing to hang it from. It is lit. Nobody remembers doing it. */
export interface Lantern { at: Triple; /** Metres of chain */ drop: number; part: number }
export const LANTERNS: Lantern[] = []
export function lantern(at: Triple, drop: number, reach: number, within?: Rect, on?: number[], colour: Triple = [1.5, 0.92, 0.42]) {
  const [x, y, z] = at, part = town.part('glass', () => town.trim(pen => { pen.stand(x, y, z); if (drop) for (let i = 0; i * 0.09 < drop; i++) pen.box('iron', [i % 2 ? 0.012 : 0.034, 0.08, i % 2 ? 0.034 : 0.012], [0, 0.26 + i * 0.09, 0], '#4b4138'); pen.rod('iron', [0, 0.17, 0], [0, 0.25, 0], 0.11, '#4b4138', 8, 0.03).rod('iron', [0, -0.16, 0], [0, -0.09, 0], 0.09, '#6a4e2c', 8, 0.075); for (const a of [0, 1, 2, 3]) pen.box('iron', [0.014, 0.28, 0.014], [Math.sin(a * Math.PI / 2 + 0.78) * 0.09, 0.04, Math.cos(a * Math.PI / 2 + 0.78) * 0.09], '#4b4138') }), { on: on ?? [], ...(!on && { hung: 0.5 + drop * 0.6 }), keeps: 1, box: { x0: x - 0.12, x1: x + 0.12, y0: y - 0.16, y1: y + 0.3 + drop * 0.6, z0: z - 0.12, z1: z + 0.12 } })
  LANTERNS.push({ at, drop, part }); town.lamp(at, colour.map(c => c * 1.9) as unknown as Triple, reach * 1.25, within)
}
/** Written on something. The words are painted in src/components/WildWest.tsx. */
export interface Sign { text: string; at: Triple; yaw: number; wide: number; tall: number; back: string; ink: string; part: number; font?: 'slab' | 'hand' | 'thin'; /** On its own two chains, so it swings: which part of the yard it is */ swings?: boolean }
export const SIGNS: Sign[] = []
/** A board with something written on it, fixed to the parts in `on`. `swings` hangs it out over the walk on two chains, and `both` is for one that is read from either side. */
export function sign(text: string, at: Triple, yaw: number, wide: number, tall: number, back: string, ink: string, { on = undefined as number[] | undefined, font = 'slab' as Sign['font'], swings = false, both = swings, thick = 0.08 } = {}) {
  const [x, y, z] = at, s = Math.abs(Math.sin(yaw)), c = Math.abs(Math.cos(yaw)), part = town.part('board', () => { town.draw(pen => { pen.stand(x, y, z, yaw).box('planks', [wide, tall, thick], [0, 0, 0], back).box('planks', [wide + 0.1, 0.07, thick + 0.05], [0, tall / 2, 0], '#5a4732').box('planks', [wide + 0.1, 0.07, thick + 0.05], [0, -tall / 2, 0], '#5a4732'); for (const e of [-1, 1]) pen.box('planks', [0.07, tall, thick + 0.05], [e * wide / 2, 0, 0], '#5a4732'); if (swings) for (const e of [-1, 1]) pen.rod('iron', [e * wide * 0.4, tall / 2, 0], [e * wide * 0.4, tall / 2 + 0.34, 0], 0.012, '#4b4138', 4, 0.012, false) }) }, { on: on ?? [], ...(!on && { hung: swings ? 1.1 : 0.5 }), keeps: 1, strength: 0.6, box: { x0: x - wide / 2 * c - 0.05, x1: x + wide / 2 * c + 0.05, y0: y - tall / 2, y1: y + tall / 2, z0: z - wide / 2 * s - 0.05, z1: z + wide / 2 * s + 0.05 } })
  for (const turn of both ? [0, Math.PI] : [0]) { const a = yaw + turn; SIGNS.push({ text, at: [x + Math.sin(a) * (thick / 2 + 0.012), y, z + Math.cos(a) * (thick / 2 + 0.012)], yaw: a, wide: wide - 0.06, tall: tall - 0.06, back, ink, part, font, swings }) }
  if (swings) MOVERS.push({ part, kind: 'sign', pivot: [x, y + tall / 2 + 0.34, z], axis: [Math.cos(yaw), 0, -Math.sin(yaw)], phase: x + z })
  return part
}
/** Everything that moves about by itself, or because somebody has walked through it. Each is one part, turned about a place. */
export interface Mover { part: number; kind: 'sign' | 'swing' | 'spin' | 'bell' | 'deck' | 'drum' | 'hand'; pivot: Triple; axis: Triple; phase: number; /** Turns a second, or which bridge it is, or which way a door opens */ rate?: number }
export const MOVERS: Mover[] = []
/** Everything anybody has started somewhere, and the one place somebody is sat down */
export const WEST_BREAK: Break = { at: [0, 0, 0], yaw: 0 }
/** What a place is like underfoot, going by what anybody has said about it */
export type Underfoot = (at: Pick<Vector3, 'x' | 'y' | 'z'>) => 'deck' | 'plate'
export { type Extra, type Pen }
export interface Openings { south?: readonly Hole[]; east?: readonly Hole[]; north?: readonly Hole[]; west?: readonly Hole[] }
/** Four walls round an oblong, each measured going round to the left: the south one from the west, the east one from the south, and so on. */
export function around([x0, x1, z0, z1]: Rect, y: Pair, faces: Faces, { south, east, north, west }: Openings = {}, more: Making = {}, skip = ''): number[] {
  return [...(skip.includes('s') ? [] : wall([x0, z1], [x1, z1], y, faces, south, more)), ...(skip.includes('e') ? [] : wall([x1, z1], [x1, z0], y, faces, east, more)), ...(skip.includes('n') ? [] : wall([x1, z0], [x0, z0], y, faces, north, more)), ...(skip.includes('w') ? [] : wall([x0, z0], [x0, z1], y, faces, west, more))]
}
/** Two half doors on springs, for making an entrance through. Across the middle of a hole `wide` across, in a wall that faces along `yaw`. */
export function batwings([x, y, z]: Triple, wide: number, yaw: number, tint: string) {
  const c = Math.cos(yaw), n = Math.sin(yaw), w = wide / 2 - 0.09
  for (const s of [-1, 1]) {
    const hx = x + c * s * (wide / 2 - 0.05), hz = z - n * s * (wide / 2 - 0.05), mx = hx - c * s * w / 2, mz = hz + n * s * w / 2
    const part = town.part('post', () => { town.draw(pen => { pen.stand(hx, y, hz, yaw); const at = (u: number) => -s * u; for (const u of [0.04, w - 0.04]) pen.box('planks', [0.08, 1.12, 0.05], [at(u), 1.22, 0], tint); for (const [v, h] of [[0.7, 0.1], [1.2, 0.08], [1.74, 0.13]]) pen.box('planks', [w - 0.1, h, 0.05], [at(w / 2), v, 0], tint); for (let i = 0; i < 8; i++) pen.box('planks', [w - 0.14, 0.045, 0.012], [at(w / 2), i < 4 ? 0.78 + i * 0.11 : 0.84 + i * 0.11, 0], tint, [0.6, 0, 0]) }) }, { hung: 0.4, keeps: 1, strength: 0.45, box: { x0: Math.min(hx, mx) - 0.2, x1: Math.max(hx, mx) + 0.2, y0: y + 0.65, y1: y + 1.8, z0: Math.min(hz, mz) - 0.2, z1: Math.max(hz, mz) + 0.2 } })
    MOVERS.push({ part, kind: 'swing', pivot: [hx, y, hz], axis: [0, 1, 0], phase: s, rate: yaw })
  }
}
/** A shelf of something, with its back to a wall and its front to `yaw` */
export function shelves(x: number, z: number, y: number, wide: number, high: number, yaw: number, seed: number, goods: 'bottles' | 'tins' | 'books' | 'cloth', tint = '#6e5438') {
  const c = Math.abs(Math.cos(yaw)) > 0.7
  return town.part('crate', () => {
    town.solid({ x, z, hx: c ? wide / 2 : 0.19, hz: c ? 0.19 : wide / 2, bottom: y, top: y + high })
    town.draw(pen => { pen.stand(x, y, z, yaw).box('planks', [wide, high, 0.04], [0, high / 2, -0.17], tint, [0, 0, 0], 'Zb'); for (const s of [-1, 1]) pen.box('planks', [0.06, high, 0.36], [s * (wide / 2 - 0.03), high / 2, 0], tint); for (let h = 0.1; h < high + 0.05; h += 0.46) pen.box('planks', [wide - 0.08, 0.04, 0.34], [0, h, 0], tint) })
    town.trim(pen => {
      const k = dice(seed); pen.stand(x, y, z, yaw)
      for (let h = 0.12; h < high - 0.3; h += 0.46) for (let a = -wide / 2 + 0.12; a < wide / 2 - 0.1; a += goods === 'books' ? 0.075 : goods === 'cloth' ? 0.42 : 0.15) {
        if (k() < 0.2) continue
        if (goods === 'bottles') { const c = ['#3d5e38', '#7a4a1e', '#8d9aa0', '#5a2a1a', '#c49a4a'][Math.floor(k() * 5)], t = 0.17 + k() * 0.05; pen.rod('flat', [a, h, 0], [a, h + t, 0], 0.036, c, 6).rod('flat', [a, h + t, 0], [a, h + t + 0.1, 0], 0.034, c, 6, 0.012) }
        else if (goods === 'tins') { const c = ['#a8382a', '#d0b04a', '#4a6a7a', '#c8bfa4', '#5a7a4c'][Math.floor(k() * 5)]; if (k() < 0.6) pen.rod('flat', [a, h, 0.02], [a, h + 0.15, 0.02], 0.055, c, 8); else pen.box('flat', [0.12, 0.2, 0.12], [a, h + 0.1, 0], c) }
        else if (goods === 'books') pen.box('flat', [0.05 + k() * 0.02, 0.2 + k() * 0.1, 0.2], [a, h + 0.14, -0.02], ['#5a2a22', '#2f3f4a', '#4a4a2c', '#7a6038'][Math.floor(k() * 4)], [0, 0, k() < 0.1 ? 0.24 : 0])
        else pen.rod('canvas', [a - 0.17, h + 0.09, 0], [a + 0.17, h + 0.09, 0], 0.085, ['#a8483a', '#4a6a8a', '#d8cba8', '#6a7a4a', '#8a5a7a'][Math.floor(k() * 5)], 8)
      }
    })
    town.after(() => town.trim(pen => { const k = dice(seed + 7); for (let i = 0; i < 12; i++) { const a = (k() - 0.5) * wide; pen.stand(x, y + 0.04, z, yaw).box(i % 3 ? 'flat' : 'planks', i % 3 ? [0.09, 0.07, 0.09] : [0.7, 0.03, 0.2], [a, k() * 0.1, k() * 0.9], i % 3 ? ['#3d5e38', '#a8382a', '#c8bfa4'][i % 3] : tint, [k() * 0.5, k() * 6, k() * 0.5]) } }))
  })
}
/** Somewhere to lean. Along x, or along z if it is `deep`. */
export function counter([x0, x1, z0, z1]: Rect, y: number, high: number, tint: string, top = '#4a3524', brass = false) {
  return town.part('board', () => {
    const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2; town.solid({ x, z, hx: w / 2, hz: d / 2, bottom: y, top: y + high })
    town.draw(pen => pen.stand(x, y, z).box('planks', [w - 0.1, high - 0.07, d - 0.1], [0, (high - 0.07) / 2, 0], tint, [0, 0, 0], 'b', 1.2).box('planks', [w + 0.06, 0.08, d + 0.06], [0, high - 0.04, 0], top, [0, 0, 0], '', 1.2))
    town.trim(pen => { pen.stand(x, y, z); const long = w > d, L = long ? w : d, n = Math.max(1, Math.round(L / 0.8)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = -L / 2 + (i + 0.5) * L / n; pen.box('planks', long ? [L / n - 0.16, high - 0.36, 0.03] : [0.03, high - 0.36, L / n - 0.16], long ? [a, high / 2, s * (d / 2 - 0.04)] : [s * (w / 2 - 0.04), high / 2, a], top) } if (brass) for (const s of [-1, 1]) pen.rod('iron', long ? [-L / 2, 0.16, s * (d / 2 + 0.1)] : [s * (w / 2 + 0.1), 0.16, -L / 2], long ? [L / 2, 0.16, s * (d / 2 + 0.1)] : [s * (w / 2 + 0.1), 0.16, L / 2], 0.028, '#c79a46', 7) })
    town.after(() => town.draw(pen => { const k = dice(x * 9 + z * 5); for (let i = 0; i < 9; i++) pen.stand(x0 + k() * w, y + 0.1 + k() * 0.2, z0 + k() * d, k() * 6).box('planks', [0.9 * k() + 0.3, 0.06, 0.3], [0, 0, 0], i % 2 ? tint : top, [(k() - 0.5) * 0.7, 0, (k() - 0.5) * 0.7]) }))
  }, { strength: 2 })
}
/** Iron bars, a hand apart. Along x if `long`, or along z. */
export function bars([ax, az]: Pair, [bx, bz]: Pair, [y0, y1]: Pair, tint = '#4a4744'): number[] {
  const long = Math.hypot(bx - ax, bz - az), many = Math.max(1, Math.round(long / 1.7)), yaw = Math.atan2(-(bz - az), bx - ax), made: number[] = []
  for (let i = 0; i < many; i++) { const t = (i + 0.5) / many, w = long / many, x = ax + (bx - ax) * t, z = az + (bz - az) * t; made.push(town.part('iron', () => { town.solid({ x, z, hx: w / 2, hz: 0.05, bottom: y0, top: y1, ...(Math.abs(yaw) > 1e-6 && { yaw }) }); town.draw(pen => { pen.stand(x, y0, z, yaw); for (let s = -w / 2 + 0.07; s < w / 2; s += 0.16) pen.rod('iron', [s, 0, 0], [s, y1 - y0, 0], 0.018, tint, 5, 0.018, false); for (const y of [0.05, (y1 - y0) * 0.45, y1 - y0 - 0.05]) pen.box('iron', [w, 0.06, 0.05], [0, y, 0], tint) }); town.after(() => town.trim(pen => { pen.stand(x, y0, z, yaw); for (let s = -w / 2 + 0.07; s < w / 2; s += 0.16) pen.rod('iron', [s, 0, 0], [s + Math.sin(s * 40) * 0.12, 0.35 + Math.sin(s * 17) * 0.2, Math.cos(s * 23) * 0.2], 0.018, tint, 5, 0.018, false) })) }, { strength: 2.6 })) }
  return made
}
export function bed(x: number, z: number, y: number, yaw: number, quilt: string, made = true) {
  const c = Math.abs(Math.cos(yaw)) > 0.7; return town.part('crate', () => {
    town.solid({ x, z, hx: c ? 0.55 : 1, hz: c ? 1 : 0.55, bottom: y, top: y + 0.5 }); town.draw(pen => { pen.stand(x, y, z, yaw).box('planks', [1.1, 0.1, 2], [0, 0.26, 0], '#6e5438').box('canvas', [1.04, 0.18, 1.94], [0, 0.4, 0], '#d8cdb4').box('canvas', [1.12, 0.1, 1.3], [0, 0.48, 0.3], quilt, made ? [0, 0, 0] : [0.05, 0.22, 0.04]).box('canvas', [0.8, 0.12, 0.36], [made ? 0 : 0.1, 0.54, -0.76], '#e6dfca', [0.12, made ? 0 : 0.3, 0]) })
    town.trim(pen => { pen.stand(x, y, z, yaw); for (const [d, h] of [[-1, 1.15], [1, 0.72]]) { for (let a = -2; a <= 2; a++) pen.rod('iron', [a * 0.24, 0.2, d], [a * 0.24, h - 0.06 * Math.abs(a), d], 0.016, '#5a544a', 5); for (const s of [-1, 1]) pen.rod('iron', [s * 0.53, 0, d], [s * 0.53, h, d], 0.026, '#5a544a', 6).ball('iron', [0.045, 0.045, 0.045], [s * 0.53, h + 0.03, d], '#c79a46', 1); pen.rod('iron', [-0.53, h - 0.1, d], [0.53, h - 0.1, d], 0.02, '#5a544a', 5) } })
    town.after(() => town.trim(pen => { const k = dice(x * 5 + z * 19); pen.stand(x, y + 0.12, z, yaw).box('canvas', [1.1, 0.16, 1.9], [0.1, 0, 0], quilt, [0.08, 0.4, 0.1]); for (let i = 0; i < 5; i++) pen.stand(x + (k() - 0.5) * 1.6, y + 0.05, z + (k() - 0.5) * 2, k() * 6).box('planks', [0.8, 0.06, 0.1], [0, 0, 0], '#6e5438') }))
  })
}
