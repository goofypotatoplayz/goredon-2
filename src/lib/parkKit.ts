import { BufferAttribute, BufferGeometry, LatheGeometry, Vector2, Vector3, type Vector3Tuple } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dice } from './cargoTextures'
import { SPAN } from './mallFaces'
import { Joiner, type Surface } from './mallLook'
import { BANISTERS, BANKS, BASINS, BRACES, BRACKETS, BREACH, BRIDGES, CHANGING, domeGone, FLIGHT, FLOORS, GALLERY, GLAZING, GUARD, HALL, HIGH_BAYS, LAGOON, LIGHTS, LOUNGERS, onDome, paneGone, PARK, PARK_LAMPS, POLES, POSTS, RAILS, RIG, RIVER, SHACK, SLIDES, SPLASH, TIN, TOADSTOOLS, TOWER_RAILS, TRUSSES, TURNSTILES, WATER, WINDOWS } from './park'
import { bank, chute, cradle, framed, trim, finish, start } from './parkMould'
import { lounger, VINYL } from './parkPieces'
import { wingParts, type Part } from './parkWingKit'
import { WINGS } from './parkWings'

/**
 * Everything at the waterpark that is too thin, too bent or too round to be a block: the slides, what holds them up, the ribs
 * of the dome, the sides of the river, and the furniture. Measured from the foot of the tower, like ./park. The light on
 * every corner of it is worked out by scripts/bake-mall.ts, in the order it comes out of here, so nothing here is left to chance.
 */
type V = readonly [number, number, number]
const D = Math.PI / 180, RUSTED: V = [1, 0.95, 0.88], WORN: V = [0.7, 0.66, 0.6], RUBBER: V = [0.03, 0.03, 0.028], OLD: V = [0.62, 0.57, 0.48]
export function parkParts(): Part[] {
  const kit = new Joiner(411, true), random = dice(9071), jog = (n: number) => (random() - 0.5) * n
  /** Keeps the colours a shape came with, which `kit` would paint over */
  const own: { skin: Surface; shape: BufferGeometry }[] = []
  // ---- The slides, and what is under them
  SLIDES.forEach((s, k) => {
    for (const shape of chute(s, 31 + k * 17)) own.push({ skin: 'fibre', shape })
    trim(kit, s, random)
  })
  for (const p of POLES) {
    cradle(kit, SLIDES[p.slide], p)
  }
  // Stays across to the tower, since the poles on their own were never going to be enough
  for (const [k, far] of [[0, 11], [0, 26], [0, 41], [1, 12], [1, 44]] as const) { const s = SLIDES[k], i = Math.round(far / 0.25), p = s.at[i], y = p.y - s.r - 0.05, x = Math.max(-4.3, Math.min(4.3, p.x)), z = Math.max(-4.3, Math.min(4.3, p.z)); kit.between('rust', [p.x, y, p.z], [x, Math.min(FLOORS[3], y + 0.7), z], 0.05, 6, undefined, RUSTED) }

  // ---- The tower
  for (const [i, { a, b, y }] of [...TOWER_RAILS, ...RAILS].entries()) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / 1.35)), skin: Surface = i % 3 ? 'rust' : 'rust2'
    for (const h of [0.52, 1.02]) { const mid: V = [(a[0] + b[0]) / 2 + jog(0.07), y + h + jog(0.04), (a[1] + b[1]) / 2 + jog(0.07)]; kit.cord(skin, [[a[0], y + h, a[1]], mid, [b[0], y + h, b[1]]], h > 0.8 ? 0.026 : 0.019, RUSTED, 6) }
    for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; kit.between(skin, [x, y - 0.16, z], [x + jog(0.03), y + 1.03, z + jog(0.03)], 0.023, 5, undefined, WORN) }
    kit.box('tread', [Math.abs(b[0] - a[0]) || 0.012, 0.13, Math.abs(b[1] - a[1]) || 0.012], [(a[0] + b[0]) / 2, y + 0.07, (a[1] + b[1]) / 2], undefined, WORN)
  }
  for (const { from: a, to: b } of BANISTERS) {
    const along = (t: number, h: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t], n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.3)
    for (const h of [0.52, 1.02]) kit.between('rust', along(0, h), along(1, h), h > 0.8 ? 0.026 : 0.019, 6, undefined, RUSTED); for (let i = 0; i <= n; i++) kit.between('rust', along(i / n, i ? -0.12 : 0), along(i / n, 1.03), 0.023, 5, undefined, WORN)
  }
  for (const b of BRACES) { kit.between(random() < 0.3 ? 'rust2' : 'rust', b.from, b.to, 0.05, 7, undefined, RUSTED); for (const e of [b.from, b.to]) kit.box('rust', [0.22, 0.3, 0.22], e, undefined, WORN) }
  FLOORS.forEach((y, i) => {
    const low = i ? FLOORS[i - 1] : 0, { x0, steps, run, z0, z1 } = FLIGHT, x1 = x0 + steps * run, on = (t: number, h: number, z: number): V => [x0 + (x1 - x0) * t, low + (y - low) * t + h, z]
    for (const z of [z0 - 0.03, z1 + 0.03]) { kit.strap('tread', [on(0, 0.05, z), on(0.5, 0.05, z), on(1, 0.05, z)], 0.27, 0.03, [0, 1, 0], WORN, 4); kit.between('rust', on(0, 0.98, z), on(1, 0.98, z), 0.024, 6, undefined, RUSTED); for (let k = 0; k <= 4; k++) kit.between('rust', on(k / 4, 0, z), on(k / 4, 0.98, z), 0.02, 5, undefined, WORN) }
    // Where the grating has gone, the bars it lay on have not
    if (i === 1 || i === 2) for (const u of [2.7, 3.5]) kit.between('rust', i === 1 ? [-u, y - 0.08, 0] : [u, y - 0.08, 0], i === 1 ? [-u, y - 0.08, 4.4] : [u, y - 0.08, 4.4], 0.03, 5, undefined, WORN)
  })
  { const { y, rise, sheets } = TIN; for (const x of [-4.3, 4.3]) for (const z of [-4.3, 4.3]) kit.between('rust', [x, FLOORS[3], z], [x, y, z], 0.07, 8, undefined, WORN); for (const s of [-1, 1]) kit.between('rust', [-4.8, y, s * 4.4], [4.8, y, s * 4.4], 0.05, 6, undefined, WORN).between('rust', [s * 4.4, y, -4.8], [s * 4.4, y + 0, 4.8], 0.05, 6, undefined, WORN); kit.between('rust', [-4.8, y + rise, 0], [4.8, y + rise, 0], 0.05, 6, undefined, WORN)
    for (const [x, z] of sheets) for (let i = 0; i < 4; i++) { if (x < 0 && z > 0 && i === 3) continue; const a = Math.atan2(rise, 4.8); kit.box('metal', [1.22, 0.02, 4.92], [x * (0.62 + i * 1.18), y + rise / 2 + 0.05 + i % 2 * 0.015, z * 2.42], [z * a, 0, jog(0.03)], [0.8, 0.78, 0.74]) }
    kit.box('metal', [1.2, 0.02, 4.4], [2.2, FLOORS[3] + 1.5, 3.9], [1.1, 0.3, 0.1], [0.74, 0.7, 0.66]) }

  // ---- The river, and the edges of the round pools
  for (const [line, inward] of [[BANKS.outer, 1], [BANKS.inner, -1]] as const) { const { wall, top } = bank(line, inward, -RIVER.deep, 0.05, 0.34); own.push({ skin: 'pooltile', shape: wall }, { skin: 'paving', shape: top }) }
  { const { wall, top } = bank(LAGOON.line, 1, -LAGOON.deep, 0.05, 0.42, [49.4, 1]); own.push({ skin: 'pooltile', shape: wall }, { skin: 'paving', shape: top }) }
  for (const b of BASINS) { for (const s of [-1, 1]) { const a = b.x < 0 ? 2.2 : -0.9, x = b.x + Math.sin(a) * b.r, z = b.z + Math.cos(a) * b.r, tx = Math.cos(a) * 0.3 * s, tz = -Math.sin(a) * 0.3 * s, ix = -Math.sin(a), iz = -Math.cos(a); kit.cord('rust', [[x + tx - ix * 0.5, 0, z + tz - iz * 0.5], [x + tx - ix * 0.45, 0.8, z + tz - iz * 0.45], [x + tx + ix * 0.05, 0.92, z + tz + iz * 0.05], [x + tx + ix * 0.2, 0.3, z + tz + iz * 0.2], [x + tx + ix * 0.2, -1.6, z + tz + iz * 0.2]], 0.024, [0.86, 0.84, 0.8], 6) } }
  // ---- Bridges
  for (const [k, b] of BRIDGES.entries()) for (const s of [-1, 1]) {
    const at = (u: number, y: number, o = 0): V => [b.x + b.ox * u + b.oz * s * (b.wide - 0.05 + o), y, b.z + b.oz * u - b.ox * s * (b.wide - 0.05 + o)], hump = (u: number) => 0.1 + 0.26 * Math.cos(u / b.half * Math.PI / 2)
    kit.strap('plank', [-1, -0.5, 0, 0.5, 1].map(t => at(t * b.half, hump(t * b.half) - 0.16)), 0.2, 0.09, [0, 1, 0], OLD, 6)
    const posts = [-0.92, -0.32, 0.32, 0.92].map(t => t * b.half); for (const [i, u] of posts.entries()) kit.stand(0, 0, 0).between('plank', at(u, hump(u) - 0.3 - (Math.abs(u) < b.half * 0.8 ? 1.5 : 0)), at(u, hump(u) + 1.02, (i + k) % 4 === 2 ? 0.16 : jog(0.05)), 0.055, 6, undefined, OLD)
    for (const h of [0.55, 0.96]) if (h < 0.6 && (k + s) % 3 === 0) kit.between('plank', at(posts[0], hump(posts[0]) + h), at(posts[2], hump(posts[2]) - 0.1, 0.1), 0.035, 5, undefined, OLD); else kit.strap('plank', posts.map(u => at(u, hump(u) + h - 0.05 + jog(0.04))), 0.12, 0.035, [0, 1, 0], OLD, 6)
  }

  // ---- The dome: ribs, hoops, some of the glass, and what came down
  const { dome } = HALL, spot = (round: number, up: number): V => { const p = onDome(round, up); return [p.x, p.y, p.z] }
  for (let i = 0; i < dome.ribs; i++) {
    const a = i / dome.ribs; let end = 0.96; for (let u = 0.02; u < 0.96; u += 0.02) if (domeGone(a, u) && domeGone(a - 0.004, u)) { end = u; break }
    const n = Math.max(2, Math.ceil(end * 9)), line = Array.from({ length: n + 1 }, (_, k) => spot(a, end * k / n)); kit.cord('rust', line, 0.055, RUSTED, 5)
    // Bent in, where it was pulled
    if (end < 0.9) { const p = line[n], cx = -p[0], cz = dome.z - p[2], l = Math.hypot(cx, cz), dx = cx / l, dz = cz / l, d = 0.8 + random() * 2.2; kit.cord('rust', [p, [p[0] + dx * d * 0.5, p[1] + 0.05, p[2] + dz * d * 0.5], [p[0] + dx * d * 0.85 + jog(0.4), p[1] - d * 0.5, p[2] + dz * d * 0.85 + jog(0.4)], [p[0] + dx * d * 0.8 + jog(0.6), p[1] - d * (1 + random() * 0.6), p[2] + dz * d * 0.8 + jog(0.6)]], 0.045, WORN, 5) }
  }
  for (let k = 1; k < dome.rings; k++) for (let i = 0; i < dome.ribs; i++) { const up = k / dome.rings, a = i / dome.ribs, b = (i + 1) / dome.ribs; if (domeGone(a + 0.001, up) || domeGone(b - 0.001, up)) continue; kit.between('rust', spot(a, up), spot(b, up), 0.032, 5, undefined, WORN) }
  kit.ring('rust', dome.r, 0.09, [0, dome.foot, dome.z], [Math.PI / 2, 0, 0], 60, RUSTED); kit.ring('rust', 0.95, 0.07, [0, dome.foot + dome.tall - 0.02, dome.z], [Math.PI / 2, 0, 0], 18, RUSTED)
  const shard = (points: readonly V[]) => { const shape = new BufferGeometry(), at: number[] = [], uv: number[] = [], index: number[] = [], u = random(), v = random(); points.forEach((p, i) => { at.push(...p); uv.push(u + (i % 2) * 0.4, v + (i > 1 ? 0.4 : 0)) }); for (let i = 1; i < points.length - 1; i++) index.push(0, i, i + 1); shape.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setIndex(index); shape.computeVertexNormals(); kit.shape('glass', shape, [0, 0, 0], undefined, [0.8, 0.95, 0.9]) }
  // ---- What holds the big roof up: two rails with a zigzag between them, right across, over and over
  { const { west, east, roof } = PARK, { low, high } = RIG, n = 30, gap = (east - west) / n
    for (const z of TRUSSES) for (let i = 0; i < n; i++) {
      const x = west + i * gap, mid = x + gap / 2
      for (const y of [low, high]) kit.between('rust', [x, y, z], [x + gap, y, z], 0.085, 6, undefined, RUSTED)
      kit.between('rust', [x, low, z], [mid, high, z], 0.045, 5, undefined, WORN).between('rust', [mid, high, z], [x + gap, low, z], 0.045, 5, undefined, WORN)
      if (i % 2 === 0) kit.box('rust', [0.34, 0.26, 0.05], [mid, high - 0.06, z], undefined, WORN); else kit.box('rust', [0.34, 0.26, 0.05], [x, low + 0.06, z], undefined, WORN)
    }
    // Lamps like upturned buckets, two or three to a truss
    for (const [k, z] of TRUSSES.entries()) for (const x of [...[-34, -13, 9, 31, 54].map(x => x + (k % 2) * 3), ...HIGH_BAYS.filter(h => h[1] === z).map(h => h[0])].filter((x, i, all) => i > 4 || !all.slice(5).some(h => Math.abs(h - x) < 6))) kit.between('rust', [x, low, z], [x, low - 0.5, z], 0.03, 5, undefined, WORN).rod('enamel', [0.11, 0.4, 0.4], [x, low - 0.68, z], undefined, 14, [0.5, 0.53, 0.5])
    // Lights the whole length of it: rafters up to a ridge, and the panes that have stayed in
    const { at, half, from, to, bay, rise } = LIGHTS, sill = roof + 0.35
    for (const [k, x] of at.entries()) {
      const n = Math.round((to - from) / bay); for (let i = 0; i < n; i += 4) kit.between('rust', [x, sill + rise, from + i * bay], [x, sill + rise, Math.min(to, from + (i + 4) * bay)], 0.05, 5, undefined, WORN)
      for (let i = 0; i <= n; i++) for (const s of [-1, 1]) {
        const z = from + i * bay; kit.between('rust', [x + s * half, sill, z], [x, sill + rise, z], 0.032, 4, undefined, WORN)
        if (i === n) continue
        const m = (u: number, v: number): V => [x + s * half * (1 - u), sill + rise * u, z + 0.03 + v * (bay - 0.06)]; if (!paneGone(k, i, s)) shard([m(0, 0), m(0, 1), m(0.99, 1), m(0.99, 0)]); else if (random() < 0.5) { const c = random() * 0.5; shard([m(0.01, c), m(0.01, c + 0.35), m(0.25 + random() * 0.4, c + 0.3 * random())]) }
      }
    }
    // Tall windows, the same bars in all of them
    for (const g of GLAZING) {
      const cols = g.panes, rows = 4, p = (a: number, y: number): V => g.way === 'x' ? [a, y, g.at] : [g.at, y, a], w = (g.to - g.from) / cols, h = (g.high - g.low) / rows
      for (let i = 0; i <= cols; i++) kit.between('rust', p(g.from + i * w, g.low), p(g.from + i * w, g.high), i % 2 ? 0.035 : 0.055, 5, undefined, WORN); for (let j = 0; j <= rows; j++) kit.between('rust', p(g.from, g.low + j * h), p(g.to, g.low + j * h), 0.04, 5, undefined, WORN)
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = g.from + i * w + 0.04, b = a + w - 0.08, y = g.low + j * h + 0.04, t = y + h - 0.08, luck = random(); if (luck > 0.2) shard([p(a, y), p(b, y), p(b, t), p(a, t)]); else if (luck > 0.07) shard([p(a, y), p(b, y), p(a + (b - a) * random(), y + 0.3 + random() * (h - 0.6))]) }
    }
  }
  // Toadstools, a bucket the size of a car, and arms on the turnstiles
  const spun = (outline: readonly (readonly [number, number])[], sides: number, tint: (t: number, turn: number) => V, place: (v: Vector3) => Vector3) => { const g = new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y)), sides), at = g.getAttribute('position'), uv = g.getAttribute('uv'), shades = new Float32Array(at.count * 3), q = new Vector3(); for (let i = 0; i < at.count; i++) { shades.set(tint(uv.getY(i), uv.getX(i)), i * 3); uv.setXY(i, uv.getX(i) * sides * 0.16, uv.getY(i) * 1.4); q.fromBufferAttribute(at, i); place(q); at.setXYZ(i, q.x, q.y, q.z) } g.setAttribute('color', new BufferAttribute(shades, 3)); g.computeVertexNormals(); return g }
  for (const [k, t] of TOADSTOOLS.entries()) {
    const paint: V = [[0.8, 0.24, 0.17], [0.86, 0.62, 0.2], [0.24, 0.52, 0.56]][k] as unknown as V, spot = (turn: number, at: number) => Math.sin(turn * Math.PI * 2 * 6 + k) > 0.55 && at > 0.42 && at < 0.68
    own.push({ skin: 'fibre', shape: spun([[0.16, t.high - 0.02], [t.r * 0.6, t.high + 0.02], [t.r * 0.96, t.high - 0.14], [t.r, t.high - 0.1], [t.r * 0.97, t.high + 0.08], [t.r * 0.84, t.high + 0.34], [t.r * 0.6, t.high + 0.56], [t.r * 0.3, t.high + 0.68], [0.001, t.high + 0.72]], 28, (at, turn) => at < 0.3 ? [0.5, 0.48, 0.4] : spot(turn, at) ? [0.82, 0.8, 0.7] : paint, v => v.add(new Vector3(t.x, 0, t.z))) })
    kit.ring('rust', t.r * 0.8, 0.02, [t.x, t.high - 0.13, t.z], [Math.PI / 2, 0, 0], 24, WORN)
  }
  { const { x, z, axle, deck, half } = SPLASH, tip = 0.62, c = Math.cos(tip), s = Math.sin(tip), hung = (v: Vector3) => { const y = v.y, w = v.z; return v.set(v.x + x, y * c - w * s + axle, y * s + w * c + z) }
    own.push({ skin: 'fibre', shape: spun([[0.001, -0.95], [0.72, -0.95], [0.78, -0.9], [1.12, 0.86], [1.19, 0.86], [1.19, 0.95], [1.06, 0.95], [1.04, 0.84], [0.7, -0.84], [0.001, -0.84]], 30, t => t > 0.52 ? [0.3, 0.28, 0.2] : t > 0.3 ? [0.86, 0.66, 0.22] : [0.78, 0.28, 0.18], hung) })
    kit.between('rust', [x - 1.95, axle, z], [x - 0.86, axle, z], 0.07, 8, undefined, WORN).between('rust', [x + 0.86, axle, z], [x + 1.95, axle, z], 0.07, 8, undefined, WORN)
    for (const e of [-1, 1]) for (const b of [-1, 1]) kit.between('rust', [x + e * 1.75, deck, z + b * 1.3], [x + e * 1.75, axle - 0.7, z], 0.05, 6, undefined, RUSTED)
    // A pipe up one leg of it, to fill it from
    kit.cord('rust', [[x + half - 0.2, 0, z - half + 0.2], [x + half - 0.2, axle + 1.2, z - half + 0.2], [x + half - 0.5, axle + 1.7, z - half + 0.6], [x + 0.3, axle + 1.7, z - 0.9], [x, axle + 1.35, z - 0.5]], 0.06, RUSTED, 8) }
  for (const x of TURNSTILES) { if (x > 5) continue; kit.rod('enamel', [0.07, 0.07, 0.14], [x + 0.2, 0.84, 50.75], [0, 0, Math.PI / 2], 10, [0.6, 0.62, 0.58]); for (let i = 0; i < 3; i++) { const a = i * 2.094 + x * 0.7; kit.between('enamel', [x + 0.22, 0.84, 50.75], [x + 0.62 + 0.1 * Math.cos(a), 0.84 + Math.cos(a) * 0.36, 50.75 + Math.sin(a) * 0.36], 0.02, 6, undefined, [0.75, 0.76, 0.72]) } }
  for (let i = 0; i < dome.ribs; i++) for (let k = 0; k < dome.rings - 1; k++) {
    const a0 = i / dome.ribs, a1 = (i + 1) / dome.ribs, u0 = k / dome.rings, u1 = (k + 1) / dome.rings, pane = (i * 31 + k * 17) % 10; if (domeGone((a0 + a1) / 2, u1) || domeGone(a0 + 0.002, u1)) { if (random() < 0.5 && !domeGone((a0 + a1) / 2, u0 + 0.02)) shard([spot(a0 + 0.002, u0 + 0.01), spot(a1 - 0.002, u0 + 0.01), spot(a0 + (a1 - a0) * random(), u0 + (u1 - u0) * (0.3 + random() * 0.4))]); continue }
    if (pane >= 3) shard([spot(a0 + 0.001, u0 + 0.004), spot(a1 - 0.001, u0 + 0.004), spot(a1 - 0.001, u1 - 0.004), spot(a0 + 0.001, u1 - 0.004)]); else for (let t = 0; t < 2; t++) { const c = random() * 0.6, w = 0.25 + random() * 0.3, m = (p: number, q: number) => spot(a0 + (a1 - a0) * p, u0 + (u1 - u0) * q), low = t === 0; shard(low ? [m(c, 0.01), m(c + w, 0.01), m(c + w * random(), 0.3 + random() * 0.5)] : [m(0.01, c), m(0.01, c + w), m(0.3 + random() * 0.4, c + w * random())]) }
  }
  // On the tiles under the hole, and on the shelves of the shallow end
  for (let i = 0; i < 90; i++) { const a = random() * Math.PI, r = 4 + random() * 13, x = Math.sin(a) * r + 1, z = dome.z + Math.cos(a) * r + 2; if (Math.abs(x) > 20.4 || z > -26.6 || z < -57 || z < -31.4 && Math.abs(x) < 16.6) continue; const s = 0.08 + random() * 0.24, t = random() * 7; shard([0, 1, 2].map((k): V => [x + Math.sin(t + k * 2.1) * s * (0.6 + random() * 0.6), 0.012 + random() * 0.02, z + Math.cos(t + k * 2.1) * s])) }
  for (const [x, z, a, l] of [[-9.6, -29.2, 1.2, 4.2], [7.4, -29.6, 1.9, 3.4], [18.9, -43.6, 0.2, 3.8], [-13.2, -30.4, 0.6, 2.6]] as const) kit.cord('rust', [[x - Math.sin(a) * l / 2, 0.07, z - Math.cos(a) * l / 2], [x + 0.2, 0.32, z], [x + Math.sin(a) * l / 2, 0.06, z + Math.cos(a) * l / 2]], 0.05, RUSTED, 6)
  for (const [x, z, y, dx, dz] of [[3.2, -40.6, 1.4, 1.6, 0.9], [5.4, -47.6, 0.9, -1.2, 1.1], [-3.6, -44.8, 1.1, 0.9, -1.4]] as const) kit.cord('rust', [[x - dx * 2, WATER - 1.6, z - dz * 2], [x - dx, WATER + 0.1, z - dz], [x, y, z], [x + dx * 0.7, y - 0.3, z + dz * 0.7]], 0.05, WORN, 6)
  // Tall windows: bars, and teeth of glass
  for (const w of WINDOWS) { const mid = (w.low + w.high) / 2; for (let i = 0; i <= 3; i++) { const z = w.from + (w.to - w.from) * i / 3; kit.between('rust', [w.x, w.low, z], [w.x, w.high, z], i % 3 ? 0.028 : 0.045, 5, undefined, WORN) } for (const y of [w.low + 0.02, w.low + 1.5, w.low + 3, w.high - 0.02]) if (random() < 0.86) kit.between('rust', [w.x, y, w.from], [w.x, y, w.to], 0.028, 5, undefined, WORN); for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) { if (random() < 0.42) continue; const a = w.from + (w.to - w.from) * i / 3 + 0.03, b = a + (w.to - w.from) / 3 - 0.06, y = w.low + k * 1.5 + 0.03, whole = random() < 0.3 && y > mid - 1; shard(whole ? [[w.x, y, a], [w.x, y, b], [w.x, y + 1.42, b], [w.x, y + 1.42, a]] : [[w.x, y, a], [w.x, y, b], [w.x, y + 0.2 + random() * 0.9, a + (b - a) * random()]]) } }
  // A collar where the slide comes in through the wall, and the plaster round it
  { const b = BREACH, z = HALL.z1; for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1; kit.box('rust', i < 2 ? [0.09, 3.3, 0.6] : [3.9, 0.09, 0.6], i < 2 ? [b.x + s * b.half, b.y + 0.07, z + 0.25] : [b.x, b.y + 0.07 + s * 1.62, z + 0.25], undefined, WORN) } }
  // The machinery's grilles, and cables up the wall behind it
  for (const x of [-9, 0.4, 11.4]) kit.cord('plain', [[x, 7.4, -58.9], [x + 0.2, 5, -58.88], [x - 0.1, 2.35, -58.9]], 0.03, RUBBER, 5)

  // ---- Changing rooms: showers, pipes and hooks
  const shower = (x: number, z: number, deg: number, bent = 0) => { kit.stand(x, 0, z, deg * D); kit.cord('rust', [[0, 0.95, 0.04], [0, 1.9, 0.04], [bent, 2.12, 0.14], [bent * 1.6, 2.06, 0.34]], 0.014, [0.8, 0.8, 0.76], 6).rod('rust', [0.02, 0.075, 0.07], [bent * 1.6, 2.02, 0.37], [0.5, 0, 0], 10, WORN); for (const s of [-1, 1]) kit.rod('rust', [0.032, 0.032, 0.05], [s * 0.09, 0.98, 0.05], [Math.PI / 2, 0, 0], 8, WORN); kit.box('rust', [0.26, 0.05, 0.05], [0, 0.95, 0.03], undefined, WORN); kit.stand(0, 0, 0) }
  for (let i = 0; i < 5; i++) shower(-14.5 + i * 1.75, 42.98, 180, i === 2 ? 0.2 : 0); for (let i = 0; i < 2; i++) shower(-16.98, 36 + i * 1.75, 90); for (let i = 0; i < 5; i++) if (i !== 3) shower(8.3 + i * 1.75, 42.98, 180, i === 1 ? -0.16 : 0)
  for (const [x0, x1, z] of [[-16.8, -5.8, 42.955], [5.8, 16.8, 42.955]] as const) kit.cord('rust', [[x0, 2.5, z], [(x0 + x1) / 2, 2.44, z], [x1, 2.5, z]], 0.045, RUSTED, 7)
  for (const z of [29, 33.8, 40.6]) kit.between('rust', [-16.9, CHANGING.high - 0.18, z], [16.9, CHANGING.high - 0.18, z], 0.055, 7, undefined, WORN)
  // Half a shower curtain
  kit.strap('canvas', [[-11, 1.95, 41.31], [-10.96, 1.2, 41.34], [-11.05, 0.35, 41.24]], 0.5, 0.008, [1, 0, 0], [0.42, 0.46, 0.38], 7); kit.between('rust', [-15.4, 1.98, 41.31], [-5.7, 1.98, 41.31], 0.014, 5, undefined, WORN)

  // ---- The shack: a roof of palm leaves on poles
  { const mx = -33.6, mz = 12.7, hx = 4.6, hz = 4.9, y = SHACK.high, top = y + 2.5, long = 1.1
    for (const [ax, az, bx, bz, cx, cz, dx, dz] of [[-hx, hz, hx, hz, 0.02, long, -0.02, long], [hx, -hz, -hx, -hz, -0.02, -long, 0.02, -long], [hx, hz, hx, -hz, 0.02, -long, 0.02, long], [-hx, -hz, -hx, hz, -0.02, long, -0.02, -long]] as const) {
      const g = start(), n = 12, rows = 6
      for (let i = 0; i <= n; i++) for (let k = 0; k <= rows; k++) { const t = i / n, u = k / rows, x = (ax + (bx - ax) * t) * (1 - u) + (dx + (cx - dx) * t) * u, z = (az + (bz - az) * t) * (1 - u) + (dz + (cz - dz) * t) * u, hole = i > 7 && i < 10 && k > 1 && k < 4 && ax < 0 && az > 0 ? -0.35 : 0; g.pos.push(mx + x, y + (top - y) * u - 0.14 * Math.sin(u * Math.PI) + jog(0.07) + (k ? hole : -0.28 - random() * 0.22), mz + z); g.uv.push(t * Math.hypot(bx - ax, bz - az) / SPAN.thatch, u * 4.2 / SPAN.thatch); const c = 0.5 + random() * 0.24; g.tint.push(c, c * 0.94, c * 0.8) }
      for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) { const a = i * (rows + 1) + k, b = a + rows + 1; g.index.push(a, b, a + 1, a + 1, b, b + 1) }
      const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(g.pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(g.uv), 2)); shape.setAttribute('color', new BufferAttribute(Float32Array.from(g.tint), 3)); shape.setIndex(g.index); shape.computeVertexNormals(); own.push({ skin: 'thatch', shape })
    }
    kit.box('plank', [0.05, 0.62, 3.3], [-30.28, 2.5, 12.5], [0, 0, 0.16], [0.7, 0.62, 0.5]); for (const z of [11.3, 13.7]) kit.between('rust', [-30.3, 2.72, z], [-30.42, 3.3, z], 0.014, 5, undefined, WORN).between('cane', [-30.6, 2.66, z], [-30.3, 2.66, z], 0.03, 6, undefined, OLD); for (const z of [9.2, 16.2]) kit.between('cane', [-37.6, y - 0.03, z], [-29.4, y - 0.03, z], 0.06, 7, undefined, OLD) }

  // ---- Loungers: bent tube and vinyl straps, most of which have gone
  for (const [k, l] of LOUNGERS.entries()) lounger(kit, l, k)
  // ---- The lifeguard's chair
  { const { x, z, deg, lean, tall } = GUARD, white: V = [0.78, 0.77, 0.7]; kit.stand(x, -3.3, z, deg * D, [lean, 0.09]); const high = tall + 2, foot = 0.72, seat = 0.36
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.between('enamel', [sx * foot, 0, sz * foot], [sx * seat, high, sz * seat], 0.05, 6, undefined, white)
    for (let i = 1; i < 10; i++) { const t = i / 10, w = foot + (seat - foot) * t; if (i !== 6) kit.between('enamel', [-w, high * t, w], [w, high * t, w], 0.03, 5, undefined, white); if (i % 3 === 0) for (const s of [-1, 1]) kit.between('enamel', [s * w, high * t, -w], [s * w, high * t, w], 0.03, 5, undefined, white) }
    kit.box('plank', [0.95, 0.05, 0.85], [0, high, 0], undefined, [0.75, 0.72, 0.64]).box('plank', [0.95, 0.62, 0.04], [0, high + 0.5, -0.4], [-0.14, 0, 0], [0.75, 0.72, 0.64]); for (const s of [-1, 1]) kit.box('plank', [0.07, 0.04, 0.8], [s * 0.46, high + 0.34, 0], undefined, 0.7).between('enamel', [s * 0.46, high, 0.34], [s * 0.46, high + 0.34, 0.34], 0.025, 5, undefined, white)
    // What was an umbrella
    kit.between('rust', [0, high, -0.42], [0.1, high + 2, -0.5], 0.02, 6, undefined, WORN); for (let i = 0; i < 8; i++) { const a = i * 45 * D, r = 0.95, droop = i > 4 ? 0.75 : 0.34; kit.between('rust', [0.1, high + 1.95, -0.5], [0.1 + Math.sin(a) * r, high + 1.95 - droop, -0.5 + Math.cos(a) * r], 0.008, 4, undefined, WORN); if (i === 1 || i === 2 || i === 6) kit.strap('canvas', [[0.1, high + 1.93, -0.5], [0.1 + Math.sin(a + 0.35) * r * 0.5, high + 1.8 - droop * 0.4, -0.5 + Math.cos(a + 0.35) * r * 0.5], [0.1 + Math.sin(a + 0.35) * r, high + 1.95 - droop * 1.1, -0.5 + Math.cos(a + 0.35) * r]], 0.5, 0.006, [Math.cos(a), 0, -Math.sin(a)], [0.6, 0.24, 0.16], 5) }
    kit.stand(0, 0, 0) }

  // ---- Lamps: a cage over each, and the arm or the pole it is on
  for (const l of PARK_LAMPS.slice(0, PARK_LAMPS.length - WINGS.lamps.length)) { const x = l.x - PARK.x, z = l.z - PARK.z; if (l.y < 2) continue; kit.rod('rust', [0.04, 0.15, 0.13], [x, l.y + 0.14, z], undefined, 10, WORN); for (let i = 0; i < 5; i++) { const a = i * 72 * D; kit.cord('rust', [[x + Math.sin(a) * 0.12, l.y + 0.08, z + Math.cos(a) * 0.12], [x + Math.sin(a) * 0.13, l.y - 0.06, z + Math.cos(a) * 0.13], [x, l.y - 0.15, z]], 0.006, WORN, 4) } }
  for (const [x, y, z, onX, onZ] of BRACKETS) { const slab = x === onX && z === onZ; if (slab) kit.between('rust', [x, y + 0.2, z], [x, x > 57 ? GALLERY.y - 0.36 : 3, z], 0.022, 6, undefined, WORN); else { const l = Math.hypot(onX - x, onZ - z), dx = (onX - x) / l, dz = (onZ - z) / l; kit.cord('rust', [[onX, y + 0.02, onZ], [onX - dx * l * 0.3, y + 0.24, onZ - dz * l * 0.3], [x, y + 0.24, z], [x, y + 0.17, z]], 0.022, WORN, 6).box('rust', [0.12, 0.2, 0.12], [onX, y + 0.04, onZ], undefined, WORN) } }
  for (const [x, z] of POSTS) kit.cord('rust', [[x + 0.34, 3.8, z], [x + 0.3, 4.1, z], [x + 0.04, 4.08, z], [x, 3.86, z]], 0.035, WORN, 6)
  // Loudspeakers. They used to say when the waves were coming.
  for (const [x, y, z, deg] of [[-24.6, 0, 22.4, 120], [22.6, 0, -23.8, 300], [-19.4, 0, -20.4, 30]] as const) { kit.stand(x, y, z, deg * D).between('rust', [0, 0, 0], [0.04, 4.6, 0], 0.05, 7, undefined, WORN); for (const s of [-1, 1]) kit.rod('enamel', [0.05, 0.24, 0.42], [s * 0.1, 4.4, s * 0.26], [s * 1.45, 0, 0], 14, [0.5, 0.52, 0.46]); kit.stand(0, 0, 0) }
  // Bunting, strung up for a last day that nobody announced
  for (const [a, b] of [[[4.4, 7.4, 4.4], [24.9, 3.9, 22.8]], [[-4.4, 7.4, 4.4], [-22, 3.9, 30]]] as const) { const at = (t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 1.7, a[2] + (b[2] - a[2]) * t]; kit.cord('plain', Array.from({ length: 13 }, (_, i) => at(i / 12)), 0.009, [0.2, 0.19, 0.16], 4); for (let i = 1; i < 44; i++) { if (random() < 0.42) continue; const p = at(i / 44), l = 0.16 + random() * 0.1; kit.strap('canvas', [p, [p[0] + jog(0.06), p[1] - l * 0.5, p[2] + jog(0.06)], [p[0] + jog(0.1), p[1] - l, p[2] + jog(0.1)]], 0.12, 0.004, [b[0] - a[0], 0, b[2] - a[2]] as Vector3Tuple, VINYL[i % 3], 3) } }
  // One of each, since every one of them is another thing to draw
  const skins = [...new Set(own.map(o => o.skin))]
  return [...[...kit.build(), ...skins.map(skin => { const all = own.filter(o => o.skin === skin).map(o => o.shape), shape = all.length > 1 ? mergeGeometries(all) : all[0]; if (all.length > 1) all.forEach(s => s.dispose()); return { skin, shape } })].map(part => ({ ...part, rooms: ['old', 'hall'] as const })), ...wingParts()]
}
