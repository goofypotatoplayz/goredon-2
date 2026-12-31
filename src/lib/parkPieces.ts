import { BufferAttribute, BufferGeometry, LatheGeometry, Vector2, Vector3 } from 'three'
import { DEG, OLD, parkDice, RUBBER, RUSTED, WORN, type P, type Reach, type Site, type V } from './parkTools'
import type { Joiner, Surface } from './mallLook'

/** Things there is more than one of at the waterpark. Each puts up what is bumped into, and says how it is drawn. */

export const VINYL: readonly V[] = [[0.72, 0.7, 0.62], [0.34, 0.52, 0.5], [0.66, 0.36, 0.24]]
export interface Lounger { x: number; y: number; z: number; deg: number; lean?: readonly [number, number]; tint: 0 | 1 | 2; afloat?: boolean }
/** Bent tube and vinyl straps, most of which have gone. `k` is which one it is: no two have lost the same ones. */
export function lounger(kit: Joiner, l: Lounger, k: number) {
  kit.stand(l.x, l.y + (l.lean && !l.afloat ? Math.abs(l.lean[1]) > 2 ? 0.36 : 0.3 : 0), l.z, l.deg * DEG, l.lean ?? [0, 0]); const pale: V = [0.82, 0.82, 0.78], back = 0.42 + (k % 3) * 0.16, tip: V = [0, 0.32 + Math.sin(back) * 0.72, -0.28 - Math.cos(back) * 0.72], strap = VINYL[l.tint]
  for (const s of [-0.3, 0.3]) { kit.cord('enamel', [[s, 0.31, 0.95], [s, 0.32, 0.3], [s, 0.32, -0.26]], 0.016, pale, 6).between('enamel', [s, 0.32, -0.26], [s, tip[1], tip[2]], 0.016, 6, undefined, pale); for (const z of [0.7, -0.2]) kit.cord('enamel', [[s, 0.31, z + 0.14], [s, 0.02, z + 0.05], [s, 0.02, z - 0.05], [s, 0.31, z - 0.14]], 0.014, pale, 5) }
  kit.between('enamel', [-0.3, 0.31, 0.95], [0.3, 0.31, 0.95], 0.016, 6, undefined, pale).between('enamel', [-0.3, tip[1], tip[2]], [0.3, tip[1], tip[2]], 0.016, 6, undefined, pale)
  for (let i = 0; i < 11; i++) { const t = i / 10, z = 0.86 - t * 1.08; if ((i * 5 + k * 3) % 7 < 2) { if ((i + k) % 2) kit.strap('canvas', [[-0.3, 0.32, z], [-0.27, 0.16, z + 0.03], [-0.29, 0.03, z + 0.05]], 0.055, 0.005, [0, 0, 1], strap, 3); continue } kit.strap('canvas', [[-0.31, 0.33, z], [0, 0.3 - (i % 3) * 0.012, z], [0.31, 0.33, z]], 0.058, 0.006, [0, 0, 1], strap, 4) }
  for (let i = 1; i < 7; i++) { if ((i * 3 + k) % 5 === 0) continue; const t = i / 7, y = 0.32 + (tip[1] - 0.32) * t, z = -0.26 + (tip[2] + 0.26) * t; kit.strap('canvas', [[-0.31, y, z], [0, y - 0.02, z + 0.02], [0.31, y, z]], 0.058, 0.006, [0, Math.sin(back), -Math.cos(back)], strap, 4) }
  kit.stand(0, 0, 0)
}
export function putLounger<Id extends string>(s: Site<Id>, l: Lounger, k: number) { if (!l.afloat && !l.lean) s.unseen({ x: l.x, z: l.z, hx: 0.3, hz: 0.85, yaw: l.deg * DEG, bottom: l.y, top: l.y + 0.34 }); s.draw(kit => lounger(kit, l, k)) }

/** Concrete sprayed on chicken wire and painted to look like rock, by somebody who had seen some once. Its top is near enough flat to stand on. */
export function rock<Id extends string>(s: Site<Id>, x: number, z: number, r: number, bottom: number, top: number, seed: number, { tint = [0.94, 0.86, 0.72] as V, skin = 'bunker' as Surface, taper = 0.86 } = {}) {
  s.unseen({ x, z, hx: r * (taper < 0.7 ? 0.82 : 0.95), hz: r, round: true, bottom, top })
  s.draw((_kit, own) => {
    const d = parkDice(seed * 131 + 7), sides = r > 1.6 ? 11 : 9, tall = top - bottom, rows = Math.max(3, Math.min(6, Math.round(tall / 0.9) + 1)), pos: number[] = [], uv: number[] = [], shade: number[] = [], index: number[] = [], lumps = Array.from({ length: sides }, () => 0.93 + d() * 0.17)
    for (let j = 0; j <= rows + 1; j++) for (let i = 0; i <= sides; i++) {
      const lid = j > rows, t = Math.min(1, j / rows), k = i % sides, a = i / sides * Math.PI * 2, q = lid ? 0 : r * (1 - (1 - taper) * t * t) * (lumps[k] + Math.sin(k * 2.4 + j * 1.9 + seed) * 0.055), y = lid ? top + 0.02 : bottom + tall * t + (j && j < rows ? Math.sin(k * 1.7 + j + seed) * 0.12 : j ? -0.04 : -0.05)
      pos.push(x + Math.sin(a) * q, y, z + Math.cos(a) * q); uv.push(lid ? 0.5 : a * r / 3, lid ? y / 3 + r / 3 : y / 3 + (j === rows ? 0.05 : 0)); const damp = (0.62 + 0.38 * Math.min(1, (y - bottom + 0.3) / 1.3)) * (0.86 + 0.2 * Math.sin(k * 3.3 + j * 2.1 + seed)); for (const c of tint) shade.push(c * damp)
    }
    for (let j = 0; j <= rows; j++) for (let i = 0; i < sides; i++) { const a = j * (sides + 1) + i, b = a + sides + 1; if (j === rows) index.push(a, a + 1, b); else index.push(a, a + 1, b, a + 1, b + 1, b) }
    const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setAttribute('color', new BufferAttribute(Float32Array.from(shade), 3)); shape.setIndex(index); shape.computeVertexNormals(); own(skin, shape)
  })
}
/** Hanging off the ceiling, for the look of it */
export const drip = <Id extends string>(s: Site<Id>, x: number, z: number, from: number, long: number, r: number, tint: V = [0.62, 0.58, 0.5]) => s.draw(kit => { kit.rod('bunker', [r, 0.02 + r * 0.12, long], [x, from - long / 2, z], [Math.sin(x) * 0.05, x, Math.cos(z) * 0.05], 7, tint) })
/** Old boards over a river, where it runs past `c`. Some of them have gone in it. */
export function plankBridge<Id extends string>(s: Site<Id>, c: Reach, half: number, wide: number, seed: number) {
  const r = parkDice(seed), ox = -c.az, oz = c.ax, yaw = Math.atan2(ox, oz), n = Math.round(half * 2 / 0.27), hump = (u: number) => 0.1 + 0.26 * Math.cos(u / half * Math.PI / 2)
  for (let i = 0; i < n; i++) {
    const u = -half + (i + 0.5) * half * 2 / n, a = r(), b = r(), d = r(); if (i > 3 && i < n - 4 && (i * 7 + seed * 5) % 13 === 4) continue
    const y = hump(u); s.blocks.push({ skin: 'plank', tint: ['#a3937d', '#8b7d6a', '#b0a28c', '#7d7363'][Math.floor(a * 4)], x: c.x + ox * u, z: c.z + oz * u, hx: wide + b * 0.09, hz: 0.122, yaw: yaw + (d - 0.5) * 0.05, bottom: y - 0.05, top: y, faces: 'txXzZ' })
  }
  for (const e of [-1, 1]) {
    const at = (u: number, y: number, o = 0): V => [c.x + ox * u + oz * e * (wide - 0.05 + o), y, c.z + oz * u - ox * e * (wide - 0.05 + o)], lost = (seed + e) % 3 === 0, posts = [-0.92, -0.32, 0.32, 0.92].map(t => t * half)
    for (const h of [0.55, 0.96]) if (!(h < 0.6 && lost)) s.unseen({ x: c.x + oz * e * (wide - 0.05), z: c.z - ox * e * (wide - 0.05), hx: 0.045, hz: half - 0.1, yaw, bottom: h + 0.22, top: h + 0.32 })
    s.draw(kit => {
      kit.strap('plank', [-1, -0.5, 0, 0.5, 1].map(t => at(t * half, hump(t * half) - 0.16)), 0.2, 0.09, [0, 1, 0], OLD, 6)
      for (const u of posts) kit.between('plank', at(u, hump(u) - 0.3 - (Math.abs(u) < half * 0.8 ? 1.4 : 0)), at(u, hump(u) + 1.02, Math.sin(u * 5 + seed) * 0.05), 0.055, 6, undefined, OLD)
      for (const h of [0.55, 0.96]) if (h < 0.6 && lost) kit.between('plank', at(posts[0], hump(posts[0]) + h), at(posts[2], hump(posts[2]) - 0.1, 0.1), 0.035, 5, undefined, OLD); else kit.strap('plank', posts.map(u => at(u, hump(u) + h - 0.05)), 0.12, 0.035, [0, 1, 0], OLD, 6)
    })
  }
}
/** Something for a slide to come out into: round, tiled, and deep in the middle, with steps out of it at one side */
export function basin<Id extends string>(s: Site<Id>, x: number, z: number, r: number, deep: number, out: 'n' | 's' | 'e' | 'w', tint = '#9fb8b0') {
  const line: P[] = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2; return [x + Math.sin(a) * r, z + Math.cos(a) * r] })
  s.dug.push({ id: 'basin', x0: x - r, x1: x + r, z0: z - r, z1: z + r, holds: (px, pz) => (px - x) ** 2 + (pz - z) ** 2 < r * r, floor: () => -deep })
  s.flat('pooltile', tint, x - r, x + r, z - r, z + r, -deep, { outline: line, fine: 3 }).drum('pooltile', '#c4d2cb', x, z, r + 0.3, -deep, 0.07, 'it', r)
  s.waters.push({ room: s.where, line, level: -0.32, still: 0.3 })
  const way = out === 'n' || out === 's' ? 'z' : 'x', down = out === 'n' || out === 'w' ? 1 : -1, head = (way === 'z' ? z : x) - down * (r - 0.06), mid = way === 'z' ? x : z
  s.wade(way, head, down as 1 | -1, mid - 1, mid + 1, deep, { run: 0.36, top: 0.05 })
  return line
}
/** A rubber ring, for sitting in. They never did get all of the air back out of them. */
export const ring = <Id extends string>(s: Site<Id>, x: number, y: number, z: number, tilt = 0, turn = 0, tint: V = RUBBER) => s.draw(kit => { kit.ring('plain', 0.42, 0.15, [x, y + 0.15 + Math.sin(Math.abs(tilt)) * 0.4, z], [Math.PI / 2 + tilt, 0, turn], 16, tint) })
/** Turned on a lathe: outline from the bottom up, and what colour each height of it is */
export function spun(outline: readonly (readonly [number, number])[], sides: number, tint: (t: number) => V, place: (v: Vector3) => Vector3) {
  const g = new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y)), sides), at = g.getAttribute('position'), uv = g.getAttribute('uv'), shades = new Float32Array(at.count * 3), q = new Vector3()
  for (let i = 0; i < at.count; i++) { shades.set(tint(uv.getY(i)), i * 3); uv.setXY(i, uv.getX(i) * sides * 0.16, uv.getY(i) * 1.4); q.fromBufferAttribute(at, i); place(q); at.setXYZ(i, q.x, q.y, q.z) }
  g.setAttribute('color', new BufferAttribute(shades, 3)); g.computeVertexNormals(); return g
}
/** A steel drum of water, bigger than a van, with pipes in and out of it */
export function filter<Id extends string>(s: Site<Id>, x: number, z: number, r: number, high: number, tint: string, hatch: number) {
  s.drum('rust', tint, x, z, r, 0.35, high, 'o').drum('bunker', '#a9a496', x, z, r + 0.25, 0, 0.35, 'ot').unseen({ x, z, hx: r * 0.7, hz: r * 0.7, round: true, bottom: high, top: high + 0.45 })
  s.draw((kit, own) => {
    own('rust', spun([[r + 0.01, high], [r * 0.9, high + 0.26], [r * 0.6, high + 0.47], [0.001, high + 0.56]], 18, () => [0.72, 0.66, 0.6], v => v.add(new Vector3(x, 0, z))))
    for (const y of [0.9, high * 0.55, high - 0.12]) kit.ring('rust', r + 0.02, 0.05, [x, y, z], [Math.PI / 2, 0, 0], 22, WORN)
    const a = hatch * DEG, dx = Math.sin(a), dz = Math.cos(a); kit.rod('rust2', [0.42, 0.42, 0.14], [x + dx * (r + 0.04), 1.5, z + dz * (r + 0.04)], [Math.PI / 2, 0, -a], 14, RUSTED); kit.ring('rust', 0.24, 0.025, [x + dx * (r + 0.2), 1.5, z + dz * (r + 0.2)], [0, a, 0], 12, WORN)
    kit.cord('rust', [[x + dx * 0.4, high + 0.5, z + dz * 0.4], [x + dx * 0.4, high + 1.1, z + dz * 0.4], [x + dx * (r + 0.5), high + 1.1, z + dz * (r + 0.5)], [x + dx * (r + 0.5), 0.2, z + dz * (r + 0.5)]], 0.11, RUSTED, 7)
  })
}
/** Steel racking, the shelves of it far enough apart to get in at, and strong enough to be climbed */
export function racking<Id extends string>(s: Site<Id>, x0: number, x1: number, z0: number, z1: number, shelves: readonly number[], high: number) {
  const long = x1 - x0 > z1 - z0, n = Math.max(1, Math.round((long ? x1 - x0 : z1 - z0) / 2.7))
  for (const [i, y] of shelves.entries()) s.box('plank', ['#a18e72', '#8f7e66', '#ab987c'][i % 3], x0, x1, z0, z1, y - 0.06, y, 'tbxXzZ')
  for (let i = 0; i <= n; i++) for (const e of [0, 1]) { const x = long ? x0 + (x1 - x0) * i / n : e ? x1 : x0, z = long ? e ? z1 : z0 : z0 + (z1 - z0) * i / n; s.box('hazard', '#a8896a', x - 0.05, x + 0.05, z - 0.05, z + 0.05, 0, high, 'xXzZ') }
}
