import { dice as thrown } from './cargoTextures'
import { Yard, type Extra, type Mood, type Pen, type YardSkin } from './yard'

/** What every part of the war is put up on: one yard, how big it is, and a few ways of standing things about in it at an angle. */
export const WARZONE = { x: 0, z: -1000, /** Half of it each way, and how far down the trench goes */ east: 80, south: 90, deep: -2.4 } as const
export const DUSK: Mood = { sky: [0.8, 0.73, 0.82], ground: [0.52, 0.39, 0.3], sun: [-0.62, 0.42, -0.66], bright: [2.7, 1.55, 0.72] }
export type Triple = readonly [number, number, number]
export type Pair = readonly [number, number]
export type Rect = readonly [x0: number, x1: number, z0: number, z1: number]

/** The usual dice, which only ever come up blank if they are thrown from the wrong side of nothing */
export const dice = (seed: number) => thrown(Math.abs(Math.round(seed)) + 1)

export const yard = new Yard(WARZONE.x, WARZONE.z)
/** Drawings of small things, which are not worth drawing from the far end of a field */
export const fine = new Set<(pen: Pen) => void>()
export const trim = (drawing: (pen: Pen) => void) => { fine.add(drawing); yard.draw(drawing) }
/** Everything done by `put` counts as small */
export function small(put: () => void) { const from = yard.drawings.length; put(); for (const d of yard.drawings.slice(from)) fine.add(d) }

/** What is left of an oblong with pieces cut out of it, in as few oblongs as is any trouble to work out */
export function tiles([x0, x1, z0, z1]: Rect, holes: readonly Rect[]): Rect[] {
  const cut = (a: number, b: number, at: readonly number[]) => [...new Set([a, b, ...at.filter(v => v > a && v < b)])].sort((p, q) => p - q)
  const xs = cut(x0, x1, holes.flatMap(h => [h[0], h[1]])), zs = cut(z0, z1, holes.flatMap(h => [h[2], h[3]])), rows: Rect[][] = []
  for (let j = 0; j + 1 < zs.length; j++) {
    const row: [number, number, number, number][] = [], z = (zs[j] + zs[j + 1]) / 2
    for (let i = 0; i + 1 < xs.length; i++) { const x = (xs[i] + xs[i + 1]) / 2; if (holes.some(h => x > h[0] && x < h[1] && z > h[2] && z < h[3])) continue; const last = row[row.length - 1]; if (last && last[1] === xs[i]) last[1] = xs[i + 1]; else row.push([xs[i], xs[i + 1], zs[j], zs[j + 1]]) }
    rows.push(row)
  }
  const out: [number, number, number, number][] = []
  for (const row of rows) for (const r of row) { const over = out.find(o => o[0] === r[0] && o[1] === r[1] && o[3] === r[2]); if (over) over[3] = r[3]; else out.push([...r]) }
  return out
}

/** Somewhere to stand a thing made of several pieces, facing whichever way it faces. Pieces are measured from it. */
export function stand(x: number, z: number, yaw = 0, y = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), to = (a: number, b: number): Pair => [x + a * c + b * s, z - a * s + b * c]
  return {
    to, x, y, z, yaw,
    at(a: number, up: number, b: number): Triple { const [px, pz] = to(a, b); return [px, y + up, pz] },
    /** From the middle of its underneath */
    part(skin: YardSkin, tint: string, [a, up, b]: Triple, size: Triple, more: Extra = {}) { const [px, pz] = to(a, b), turn = yaw + (more.yaw ?? 0); yard.crate(skin, tint, [px, y + up, pz], size, { every: 1.6, ...more, yaw: turn }); return this },
    /** From its corners */
    slab(skin: YardSkin, tint: string, a: Pair, up: Pair, b: Pair, more: Extra = {}) { return this.part(skin, tint, [(a[0] + a[1]) / 2, up[0], (b[0] + b[1]) / 2], [a[1] - a[0], up[1] - up[0], b[1] - b[0]], more) },
    draw(drawing: (pen: Pen) => void) { yard.draw(pen => { pen.stand(x, y, z, yaw); drawing(pen) }); return this },
    trim(drawing: (pen: Pen) => void) { trim(pen => { pen.stand(x, y, z, yaw); drawing(pen) }); return this },
    /** Solid, and not drawn */
    solid([a, b]: Pair, [hx, hz]: Pair, [bottom, top]: Pair, turn = 0) { const [px, pz] = to(a, b); yard.solid({ x: px, z: pz, hx, hz, bottom: y + bottom, top: y + top, yaw: yaw + turn }); return this },
  }
}
export type Stand = ReturnType<typeof stand>

/** A slab with one end higher than the other. It is walked up in steps nobody can see; `from` and `to` are the middles of its two top edges. */
export function slope(skin: YardSkin, tint: string, from: Triple, to: Triple, wide: number, thick: number, { ghost = false, every = 1.8 } = {}) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], flat = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), n = Math.max(1, Math.ceil(Math.abs(dy) / 0.24), Math.ceil(flat / 5))
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = from[1] + dy * t; yard.solid({ x: from[0] + dx * t, z: from[2] + dz * t, hx: wide / 2, hz: flat / n / 2 + 0.02, bottom: y - thick, top: y, yaw }) }
  if (!ghost) yard.draw(pen => pen.stand((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2, yaw).box(skin, [wide, thick, Math.hypot(flat, dy)], [0, -thick / 2, 0], tint, [-Math.atan2(dy, flat), 0, 0], '', every))
}
/** What comes down when a wall does: something to walk up, and something to trip over */
export function heap(x: number, z: number, r: number, h: number, skin: YardSkin = 'concrete', tint = '#8b857a', y = 0) {
  const n = Math.max(1, Math.round(h / 0.3)), k = dice(Math.round(x * 13 + z * 29 + y * 7) + 4001); for (let i = 0; i < n; i++) yard.solid({ x, z, hx: r * (1 - i / n * 0.8), hz: r, bottom: y, top: y + (i + 1) * h / n, round: true })
  const around = 9, turn = k() * 6, ring = [1.12, 0.72, 0.3].map((m, j) => Array.from({ length: around }, (_, i): Triple => { const a = i / around * Math.PI * 2 + turn, d = r * m * (0.86 + k() * 0.26); return [Math.sin(a) * d, [0.01, h * 0.5, h][j] * (j ? 0.88 + k() * 0.2 : 1), Math.cos(a) * d] })), dark = ['#6e675d', '#857d71', '#938b7e']
  yard.draw(pen => { pen.stand(x, y, z); for (let j = 0; j < 2; j++) for (let i = 0; i < around; i++) { const m = (i + 1) % around; pen.plate('mud', [ring[j][i], ring[j][m], ring[j + 1][m], ring[j + 1][i]], dark[(i + j) % 3], p => [p[0] / 2.4 + p[1], p[2] / 2.4]) } pen.plate('mud', ring[2], dark[2], p => [p[0] / 2.4, p[2] / 2.4]) })
  const bits = Array.from({ length: Math.round(7 + r * 5) }, () => { const a = k() * 6.28, m = k() ** 0.7 * 1.3, s = 0.16 + k() * 0.4; return { x: Math.sin(a) * m * r, z: Math.cos(a) * m * r, y: Math.max(0, 1 - m) * h * 0.95, s, a: [k() * 0.9 - 0.4, k() * 6, k() * 0.9 - 0.4] as const, l: 1 + k() * 1.6, iron: k() < 0.13 } })
  trim(pen => { for (const b of bits) { pen.stand(x + b.x, y + b.y, z + b.z); if (b.iron) pen.rod('rust', [0, 0, 0], [b.a[0] * 1.4, 0.9, b.a[2] * 1.4], 0.03, '#6b4632', 4); else pen.box(skin, [b.s * b.l, b.s * 0.6, b.s], [0, b.s * 0.2, 0], tint, b.a) } })
}
