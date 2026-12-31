import { BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, LatheGeometry, TorusGeometry, Vector2, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dice } from './cargoTextures'
import { Joiner, type Surface } from './mallLook'
import { SPAN } from './mallFaces'
import { BRIDGES, COLLARS, DECKS, DOORS, FLIGHTS, FRAMES, GAP, HOLES, INNER, LADDERS, LEAF, LEVEL, LINES, MISSILE, NOSE, onScaffold, RAILS, RIM, round, SCAFFOLD, SILO, SILO_LAMPS, STEP, TUNNELS, WINCH } from './silo'

/**
 * The silo's ironwork: everything too thin, too bent or too round to be a block. Rails, scaffolding, what is left of the
 * missile, the doors, every length of cable. Measured from the bottom of the shaft, like ./silo. scripts/bake-mall.ts works
 * out the light on every corner of it, in the order it comes out of here, so nothing in here may be left to chance.
 */
type V = readonly [number, number, number]
const D = Math.PI / 180, on = (deg: number, r: number, y: number): V => { const p = round(deg, r); return [p.x, y, p.z] }
const RUSTED: V = [1, 0.96, 0.9], WORN: V = [0.72, 0.69, 0.64], RUBBER: V = [0.028, 0.027, 0.026]
/** Sheet metal, bent round part of a circle, with a back to it */
function plate(r: number, from: number, to: number, low: number, high: number, span: number, flare = 0) {
  const steps = Math.max(2, Math.ceil((to - from) / 12)), sides = [0, 1].map(k => {
    const shape = new CylinderGeometry(r - k * 0.025 + flare, r - k * 0.025, high - low, steps, 2, true, from * D, (to - from) * D), uv = shape.getAttribute('uv'), n = shape.getAttribute('normal')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (to - from) * D * r / span, uv.getY(i) * (high - low) / span)
    if (k) { for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); const ix = shape.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a) } }
    return shape
  }), one = mergeGeometries(sides)
  sides.forEach(s => s.dispose()); return one
}
/** Turned on a lathe, given its outline from the bottom up */
function lathe(outline: readonly (readonly [number, number])[], span: number, sides = 20) { const shape = new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y)), sides), uv = shape.getAttribute('uv'), r = Math.max(...outline.map(p => p[0])), at = shape.getAttribute('position'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 6.28 / span, at.getY(i) / span); return shape }

export function siloParts(): { skin: Surface; shape: BufferGeometry }[] {
  const kit = new Joiner(97, true), random = dice(733), jog = (n: number) => (random() - 0.5) * n
  /** A length of tube round the middle */
  const bend = (skin: Surface, r: number, from: number, to: number, y: number, y2: number, thick: number, tint: V = RUSTED, dent = 0) => {
    const n = Math.max(2, Math.ceil(Math.abs(to - from) / 13)), at = (i: number) => on(from + (to - from) * i / n, r + (i > 0 && i < n ? jog(dent) : 0), y + (y2 - y) * i / n + (i > 0 && i < n ? jog(dent) : 0))
    kit.cord(skin, Array.from({ length: n + 1 }, (_, i) => at(i)), thick, tint, 5)
  }
  // ---- Rails
  for (const [k, rail] of RAILS.entries()) {
    const { from, to, y, y2, line, r } = rail, skin: Surface = k % 3 === 1 ? 'rust2' : 'rust', slope = y !== y2
    if (line) { const [a, b, c, d] = line, long = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(long / 1.3)); for (const h of [0.5, 0.98]) kit.between(skin, [a, y + h, b], [c, y + h, d], h > 0.6 ? 0.024 : 0.017, 6, undefined, RUSTED); for (let i = 0; i <= n; i++) { const x = a + (c - a) * i / n, z = b + (d - b) * i / n; kit.between(skin, [x, y - 0.12, z], [x, y + 0.98, z], 0.021, 5, undefined, WORN) } continue }
    bend(skin, r!, from, to, y + 0.98, y2 + 0.98, 0.024, RUSTED, slope ? 0 : 0.035); bend(skin, r!, from, to, y + 0.5, y2 + 0.5, 0.017, RUSTED, slope ? 0 : 0.05)
    const n = Math.max(1, Math.round((to - from) * D * r! / 1.35)); for (let i = 0; i <= n; i++) { const t = i / n, a = from + (to - from) * t, base = y + (y2 - y) * t, lean = !slope && random() < 0.16 ? jog(0.16) : 0; kit.between(skin, on(a, r!, base - (slope ? 0.3 : 0.14)), on(a, r! + lean, base + 0.98), 0.021, 5, undefined, WORN) }
    // Kick plates, where there are any left
    if (!slope && r! > 8 && to - from > 12) for (let a = from; a < to - 6; a += 14) if (random() < 0.62) kit.strap('tread', [on(a, r!, y + 0.06), on(a + 6.5, r!, y + 0.06), on(Math.min(to, a + 13), r! - (random() < 0.15 ? 0.12 : 0), y + 0.05)], 0.12, 0.012, [0, 1, 0], WORN, 4)
  }
  // ---- Stairs: a plate up either side, hung off the catwalk above
  for (const f of FLIGHTS) {
    const end = f.foot + f.way * STEP * (f.steps - 1), n = 9
    for (const r of [INNER, RIM - 0.06]) kit.strap('tread', Array.from({ length: n }, (_, i) => on(f.foot + (end - f.foot) * i / (n - 1), r, f.low + (f.high - f.low) * i / (n - 1) + 0.06)), 0.26, 0.02, [0, 1, 0], WORN, 26)
    for (const t of [0.35, 0.7]) { const a = f.foot + (end - f.foot) * t, h = f.low + (f.high - f.low) * t; kit.between('rust', on(a, RIM - 0.06, h - 0.08), on(a, SILO.r, h - 1.1), 0.035, 6, undefined, WORN); kit.between('rust', on(a, INNER, h - 0.08), on(a, RIM - 0.06, h - 0.7), 0.03, 6, undefined, WORN) }
  }
  // ---- What holds the catwalks up, and what hangs off the ends of them
  for (const { y, from, to } of DECKS) {
    const parts = Math.max(1, Math.round((to - from) / 24)), each = (to - from) / parts
    for (let i = 0; i <= parts; i++) { const a = from + i * each; kit.between('tread', on(a, RIM + 0.12, y - 0.2), on(a, SILO.r - 0.02, y - 1.35), 0.045, 5, undefined, WORN); kit.box('tread', [0.3, 0.42, 0.03], on(a, SILO.r - 0.02, y - 1.35), [0, a * D, 0], WORN) }
    for (const [a, way] of [[from, -1], [to, 1]]) for (let i = 0; i < 4; i++) { const r = RIM + 0.2 + i * 0.66 + jog(0.3), long = 0.4 + random() * 0.9; kit.strap('rust2', [on(a, r, y - 0.05), on(a + way * 1.6, r + jog(0.1), y - 0.16), on(a + way * (2 + random() * 2), r + jog(0.3), y - long)], 0.05 + random() * 0.06, 0.016, [Math.sin(a * D), 0, Math.cos(a * D)], RUSTED, 6) }
  }
  for (const b of BRIDGES) for (const s of [-0.66, 0.66]) { const off = round(b.deg + 90, s), mid = (b.from + b.to) / 2, a = on(b.deg, b.to - 0.1, b.y - 0.2), c = on(b.deg, mid - 0.4, b.y - 0.2), d = on(b.deg, b.to + 1.4, b.y - 1.9); kit.between('tread', [c[0] + off.x, c[1], c[2] + off.z], [d[0] + off.x, d[1], d[2] + off.z], 0.045, 6, undefined, WORN); kit.between('tread', [a[0] + off.x, a[1], a[2] + off.z], [a[0] + off.x, a[1] - 0.95, a[2] + off.z], 0.03, 5, undefined, WORN) }
  // Collars hang off the missile on struts
  for (const c of COLLARS) for (let a = c.from + 8; a < c.to; a += 32) kit.between('tread', on(a, c.r1 - 0.1, c.y - 0.12), on(a, c.r0 + 0.02, c.y - 1.2), 0.035, 6, undefined, WORN)

  // ---- The missile
  const { r: fat, bare, neck, end, thin } = MISSILE
  const bell = lathe([[0.24, 1.35], [0.27, 1.1], [0.36, 0.75], [0.47, 0.35], [0.53, 0], [0.5, 0.01], [0.43, 0.36], [0.32, 0.76], [0.23, 1.1], [0.02, 1.2]], 0.8, 18)
  for (const deg of [45, 135, 225, 315]) { const p = on(deg, 0.62, 3.95 + (deg === 135 ? -0.14 : 0)); kit.shape('rust2', bell.clone(), p, [deg === 135 ? 0.12 : 0, 0, 0], [0.7, 0.62, 0.56]); for (const h of [0.5, 0.9]) kit.ring('rust', 0.45 - h * 0.14, 0.016, [p[0], p[1] + h, p[2]], [Math.PI / 2, 0, 0], 18, WORN); kit.between('rust', [p[0], 5.2, p[2]], [p[0], 5.75, p[2]], 0.16, 10, undefined, WORN) }
  bell.dispose()
  for (let i = 0; i < 14; i++) { const a = i * 25.7 + 9; kit.cord('plain', [on(a, 0.9 + jog(0.4), 5.72), on(a + 12, 0.75 + jog(0.3), 5.1 + jog(0.3)), on(a + 30, 0.6, 4.95 + jog(0.4))], 0.018 + random() * 0.02, i % 3 ? RUBBER : [0.16, 0.13, 0.08], 5) }
  // Straps round it where the plates meet, and the channel the wiring went up
  for (const y of [5.76, 8.4, 11.2, 13.8, 16.16, 19.66, 22.2, 24.8, 27.16]) { kit.ring('tread', fat + 0.006, 0.028, [0, y, 0], [Math.PI / 2, 0, 0], 44, WORN) }
  for (const [y0, y1] of [[5.8, 8.36], [8.44, 11.16], [11.24, 13.76], [13.84, 16.1], [19.72, 22.16], [22.24, 24.76], [24.84, 27.1]]) kit.box('army', [0.26, y1 - y0, 0.12], on(28, fat + 0.05, (y0 + y1) / 2), [0, 28 * D, 0], [0.7, 0.68, 0.6])
  // Bare ribs, with the plates off them. Two of the plates never got as far as the floor.
  for (let i = 0; i < 20; i++) { if (i % 7 === 3) continue; const a = i * 18 + 4; for (const [y0, y1] of [[bare[0], 17.35], [17.35, 18.55], [18.55, bare[1]]]) kit.box('tread', [0.05, y1 - y0, 0.09], on(a, fat - 0.07, (y0 + y1) / 2), [0, a * D, 0], WORN) }
  kit.shape('hull', plate(fat, 196, 258, 0, 3.2, SPAN.hull), [Math.sin(227 * D) * 0.16, 17.9, Math.cos(227 * D) * 0.16], [-0.05, 0, 0.06], [0.82, 0.78, 0.7])
  kit.shape('hull', plate(fat, 58, 102, 0, 1.9, SPAN.hull, 0.35), [Math.sin(80 * D) * 0.3, 17.1, Math.cos(80 * D) * 0.3], [0.1, 0, -0.18], [0.78, 0.74, 0.66])
  for (let i = 0; i < 11; i++) { const a = i * 33 + 11, r = 1.24; kit.cord(i % 3 ? 'plain' : 'rust', [on(a, r, bare[0] + 0.1), on(a + jog(20), r + 0.06, 17.4 + jog(0.4)), on(a + jog(26), r + 0.04, 18.4 + jog(0.5)), on(a + jog(20), r, bare[1] - 0.1)], 0.02 + random() * 0.028, i % 3 ? [[0.03, 0.03, 0.03], [0.2, 0.05, 0.035], [0.22, 0.17, 0.06]][i % 3] as unknown as V : WORN, 6) }
  for (const y of [28.1, 29.0]) kit.ring('tread', thin + 0.005, 0.022, [0, y, 0], [Math.PI / 2, 0, 0], 34, WORN)
  for (let i = 0; i < 12; i++) { const a = i * 30 + 5; if (a > 60 && a < 285 && i % 2) continue; kit.box('tread', [0.045, end - 29.95 - (i % 3) * 0.3, 0.07], on(a, thin - 0.09, (end + 29.95 - (i % 3) * 0.3) / 2), [jog(0.05), a * D, 0], WORN) }
  for (const y of [30.4, 31]) kit.ring('tread', thin - 0.09, 0.026, [0, y, 0], [Math.PI / 2 + jog(0.02), 0, 0], 30, WORN)
  for (let i = 0; i < 9; i++) kit.cord('plain', [on(i * 40, 0.4, 30.6), on(i * 40 + 20, 0.8, 31 + random() * 0.7), on(i * 40 + 34, 1.14, 31.2 + jog(0.5)), on(i * 40 + 38, 1.3, 30.4 - random() * 1.4)], 0.014 + random() * 0.014, i % 4 === 1 ? [0.2, 0.05, 0.04] : RUBBER, 5)
  // Umbilicals, gone slack
  for (const [a, y, b, y2, sag, thick] of [[84, 14.8, 96, 17.2, 2.4, 0.06], [92, 14.6, 101, 17.1, 2.9, 0.05], [318, 23.6, 306, 28.6, 2, 0.06], [322, 23.4, 312, 28.7, 1.4, 0.045], [150, 9.6, 156, 11.1, 2.2, 0.055]]) kit.cord('plain', [on(a, fat, y), on(a, fat + 0.7, y - 0.3), on((a + b) / 2, 5, Math.min(y, y2) - sag), on(b, RIM - 1, y2 - 1.1), on(b, RIM + 0.02, y2)], thick, RUBBER, 7)
  // The nose, on its chain
  const nose = on(NOSE.deg, NOSE.r, NOSE.y), { tall, wide } = NOSE
  kit.shape('hull', lathe([[0.02, 0], [wide * 0.9, 0], [wide, 0.05], [wide * 0.9, tall * 0.34], [wide * 0.68, tall * 0.62], [wide * 0.36, tall * 0.88], [wide * 0.13, tall * 0.98], [0, tall]], SPAN.hull, 24), nose, [0.13, 0.6, -0.09], [0.86, 0.8, 0.7]); kit.ring('tread', wide, 0.03, [nose[0], nose[1] + 0.05, nose[2]], [Math.PI / 2 + 0.13, 0, 0.09], 28, WORN)
  const hook: V = [nose[0] + 0.2, NOSE.y + tall + 1.5, nose[2] - 0.1]; for (const s of [0, 1, 2]) { const p = on(NOSE.deg + s * 40 - 40, NOSE.r + (s - 1) * 0.4, NOSE.y + 1.5); kit.between('rust', p, hook, 0.013, 5, undefined, WORN) }
  const pulley: V = [-2.9, SILO.doors - 0.55, -5.2]; kit.cord('rust2', [hook, [(hook[0] + pulley[0]) / 2, (hook[1] + pulley[1]) / 2 - 0.05, (hook[2] + pulley[2]) / 2], pulley], 0.018, WORN, 5).ring('rust', 0.17, 0.045, pulley, [0, 0.9, 0], 16, WORN).cord('rust2', [pulley, [-1.8, 38.2, -8.4], [-0.6, LEVEL.f + 1.9, -11.6], [WINCH.x, LEVEL.f + 0.86, WINCH.z + 0.1]], 0.018, WORN, 5)

  // ---- The winch it was done with
  kit.stand(WINCH.x, LEVEL.f, WINCH.z).box('tread', [1.7, 0.1, 1], [0, 0.05, 0], undefined, WORN).rod('rust', [0.27, 0.27, 1], [0, 0.62, 0], [0, 0, Math.PI / 2], 18, WORN)
  for (const s of [-1, 1]) kit.rod('rust', [0.42, 0.42, 0.04], [s * 0.52, 0.62, 0], [0, 0, Math.PI / 2], 22, WORN).box('army', [0.07, 0.9, 0.6], [s * 0.64, 0.52, 0], undefined, [0.75, 0.72, 0.6]); kit.box('army', [0.34, 0.42, 0.5], [0.72 + 0.12, 0.36, 0.1], undefined, [0.7, 0.67, 0.55]); for (let i = 0; i < 9; i++) kit.ring('rust2', 0.285, 0.014, [-0.42 + i * 0.1, 0.62, 0], [0, Math.PI / 2, 0], 20, WORN); kit.stand(0, 0, 0)

  // ---- Scaffolding: tube, couplers, and braces that miss each other
  const { hx, hz, lifts, top } = SCAFFOLD, pole = (u: number, v: number, y: number): V => { const p = onScaffold(u, v); return [p.x, y, p.z] }
  for (const u of [-hx, 0, hx]) for (const v of [-hz, hz]) { const high = top - (u === 0 ? 1 : v > 0 ? 0.3 : 0), stops = [-SILO.pit.deep, ...lifts.filter(y => y < high), high]; for (let i = 0; i < stops.length - 1; i++) { kit.between(i % 4 === 2 ? 'rust' : 'metal', pole(u, v, stops[i]), pole(u, v, stops[i + 1]), 0.027, 7, undefined, i % 4 === 2 ? RUSTED : [0.66, 0.63, 0.58]); kit.rod('rust', [0.045, 0.045, 0.09], pole(u, v, stops[i] + 0.1), [0.3, u, 0.2], 7, WORN) } }
  lifts.forEach((y, i) => { if (!i) return; for (const v of [-hz, hz]) { kit.between('metal', pole(-hx - 0.24, v, y - 0.035), pole(hx + 0.18, v, y - 0.035), 0.026, 6, undefined, WORN); if (i % 2) kit.between('rust', pole(-hx - 0.1, v, y + 0.98), pole(hx + 0.22, v, y + 0.98), 0.024, 6, undefined, RUSTED); if ((i + (v > 0 ? 1 : 0)) % 2) kit.between('metal', pole(-hx, v, lifts[i - 1] + 0.2), pole(hx, v, y - 0.25), 0.023, 6, undefined, WORN) } for (const u of [-hx, 0, hx]) kit.between('metal', pole(u, -hz - 0.2, y - 0.08), pole(u, hz + 0.16, y - 0.08), 0.026, 6, undefined, WORN) })
  for (const v of [-hz, hz]) for (const u of [-hx, 0, hx]) kit.box('plank', [0.3, 0.05, 0.3], pole(u, v, 0.025), [0, u, 0], 0.5)
  // Netting somebody hung on it once
  for (let i = 0; i < 4; i++) kit.strap('plain', [pole(-hx + 0.2 + i * 0.9, hz + 0.04, 19.7), pole(-hx + 0.3 + i * 0.9, hz + 0.14, 18.6), pole(-hx + 0.1 + i * 0.9 + jog(0.3), hz + 0.07, 17.2 + random())], 0.5, 0.01, on(SCAFFOLD.deg + 90, 1, 0), [0.1, 0.105, 0.075], 6)

  // ---- Ladders
  for (const l of LADDERS) {
    const side = round(l.deg + 90, 1), at = (s: number, y: number, r: number = l.r): V => { const p = round(l.deg, r); return [p.x + side.x * s, y, p.z + side.z * s] }, wall = l.r > 10
    for (const s of [-0.24, 0.24]) for (let y = l.low - 0.2; y < l.high; y += 2.4) kit.between('rust', at(s, y), at(s, Math.min(l.high + 0.1, y + 2.4)), 0.022, 6, undefined, WORN)
    for (let y = l.low, i = 0; y < l.high; y += 0.36, i++) kit.between(i % 5 ? 'rust' : 'rust2', at(-0.24, y), at(0.24, y + (i % 9 === 4 ? -0.05 : 0)), 0.016, 6, undefined, RUSTED)
    if (wall) for (let y = l.low + 0.5; y < l.high; y += 2.1) for (const s of [-0.24, 0.24]) kit.between('tread', at(s, y), at(s, y, SILO.r), 0.02, 5, undefined, WORN)
    // And the ones off the edge of a catwalk are bolted to the edge of it
    else for (const d of DECKS) if (d.y > l.low - 0.2 && d.y < l.high + 0.3 && [0, 360, -360].some(o => l.deg + o > d.from && l.deg + o < d.to)) for (const s of [-0.24, 0.24]) for (const h of [-0.12, 0.9]) kit.between('tread', at(s, d.y + h), at(s, d.y + h, RIM + 0.1), 0.02, 5, undefined, WORN)
  }
  // ---- Cables. Straight enough that a hand finds them where they look to be.
  // The ones that go all the way up are caught in the doors. The rest come off the end of a jib.
  const under = (l: (typeof LINES)[number]) => { const x = round(l.deg, l.r).x; return l.high > 39 && (x < GAP[0] || x > GAP[1]) }
  for (const [i, l] of LINES.entries()) {
    if (!under(l)) { const y = l.high + 0.03, wall = SILO.r + 0.05; kit.between('rust', on(l.deg, l.r - 0.12, y), on(l.deg, wall, y), 0.05, 7, undefined, WORN).between('rust', on(l.deg, l.r + 0.5, y), on(l.deg, wall, y + (l.high > 39 ? -1.2 : 1.6)), 0.026, 6, undefined, RUSTED).ring('rust', 0.07, 0.022, on(l.deg, l.r, y), [0, l.deg * D, 0], 12, WORN) }
    const n = Math.max(3, Math.round((l.high - l.low) / 3)), points = Array.from({ length: n + 1 }, (_, k) => { const p = on(l.deg, l.r, k || !under(l) ? l.high + (l.low - l.high) * k / n : SILO.doors + 0.14); return [p[0] + (k ? jog(0.07) : 0), p[1], p[2] + (k ? jog(0.07) : 0)] as V })
    kit.cord(i % 3 === 1 ? 'rust2' : 'plain', points, l.thick * 0.72, i % 3 === 1 ? WORN : i % 5 === 2 ? [0.1, 0.085, 0.05] : RUBBER, 7)
    // Frayed at the end
    const [x, y, z] = points[n]; for (let k = 0; k < 5; k++) kit.cord('rust', [[x, y + 0.05, z], [x + jog(0.1), y - 0.1, z + jog(0.1)], [x + jog(0.4), y - 0.18 - random() * 0.2, z + jog(0.4)]], 0.006, [0.5, 0.36, 0.26], 4)
  }
  for (const [a, y, b, y2, sag] of [[20, 38.6, 212, 37.2, 3], [70, 34, 296, 33.4, 2.2], [346, 28.2, 238, 26.8, 2.4], [40, 22, 196, 20.4, 2], [310, 12.4, 210, 10.4, 1.6]]) { const p = on(a, SILO.r, y), q = on(b, SILO.r, y2); kit.cord('plain', [p, ...[0.25, 0.5, 0.75].map((t): V => [p[0] + (q[0] - p[0]) * t + (t === 0.5 ? 2.1 * Math.cos(a * D) : 1.6 * Math.cos(a * D)), p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t - 1.7 * Math.sin(a * D)]), q], 0.028, RUBBER, 6) }

  // ---- Doors, and the steel they used to close against
  for (const [i, d] of DOORS.entries()) {
    const mid = LEAF.wide / 2, paint: V = [[0.86, 0.84, 0.74], [0.7, 0.68, 0.6], [0.8, 0.76, 0.66]][i % 3] as unknown as V, skin: Surface = i % 4 === 2 ? 'rust' : 'army'
    // Turned so the leaf runs along z from the hinge
    kit.stand(d.x, d.y, d.z, d.yaw * D).box(skin, [0.07, LEAF.tall - 0.1, LEAF.wide - 0.04], [0, LEAF.tall / 2 + 0.03, mid], undefined, paint)
    for (const s of [-1, 1]) { for (const y of [0.14, 0.8, 1.52, LEAF.tall - 0.08]) kit.box(skin, [0.035, 0.09, LEAF.wide - 0.08], [s * 0.05, y, mid], undefined, paint); for (const z of [0.05, mid, LEAF.wide - 0.06]) kit.box(skin, [0.035, LEAF.tall - 0.16, 0.08], [s * 0.05, LEAF.tall / 2 + 0.03, z], undefined, paint) }
    for (const s of [-1, 1]) { kit.ring('rust', 0.19, 0.016, [s * 0.15, 1.18, mid + 0.04], [0, Math.PI / 2, 0], 22, WORN).rod('rust', [0.03, 0.03, 0.12], [s * 0.1, 1.18, mid + 0.04], [0, 0, Math.PI / 2], 8, WORN); for (const a of [0.4, 2.5, 4.6]) kit.between('rust', [s * 0.15, 1.18, mid + 0.04], [s * 0.15, 1.18 + Math.sin(a) * 0.19, mid + 0.04 + Math.cos(a) * 0.19], 0.011, 5, undefined, WORN) }
    for (const y of [0.4, LEAF.tall - 0.4]) kit.rod('rust', [0.05, 0.05, 0.26], [0, y, -0.02], undefined, 10, WORN).box('rust', [0.05, 0.12, 0.3], [0, y, 0.12], undefined, WORN)
    for (const y of [0.55, 1.75]) kit.rod('metal', [0.028, 0.028, 0.16], [0, y, LEAF.wide + 0.03], [Math.PI / 2, 0, 0], 8, WORN)
  }
  kit.stand(0, 0, 0)
  const frame = (x: number, y: number, z: number, deg: number, half: number, tall: number) => { kit.stand(x, y, z, deg * D); for (const s of [-1, 1]) { kit.box('tread', [0.13, tall + 0.12, 0.07], [s * (half + 0.055), tall / 2 + 0.05, 0.03], undefined, WORN); for (let k = 0; k < 6; k++) kit.rod('rust', [0.016, 0.018, 0.03], [s * (half + 0.055), 0.2 + k * 0.42, 0.075], [Math.PI / 2, 0, 0], 6, WORN) } kit.box('tread', [half * 2 + 0.24, 0.13, 0.07], [0, tall + 0.06, 0.03], undefined, WORN).box('tread', [half * 2, 0.02, 0.2], [0, 0.008, 0.05], undefined, WORN); kit.stand(0, 0, 0) }
  for (const f of FRAMES) frame(f.x, f.y, f.z, f.deg, f.half, f.tall)
  for (const h of HOLES) if (h.high - h.low > 2) { const half = Math.sin(h.half * D) * SILO.r, p = round(h.at, Math.cos(h.half * D) * SILO.r - 0.03); frame(p.x, h.low, p.z, h.at + 180, half, h.high - h.low) }

  // ---- Tunnels: steel ribs, and pipes along one side
  for (const [i, t] of TUNNELS.entries()) {
    const r = t.big ? 2.6 : 1.7, up = t.big ? 1.6 : 1.15, open = Math.acos(up / r), arc = Math.PI * 2 - open * 2, long = t.to - t.from, n = Math.max(1, Math.round(long / 2.7)), put = (a: number, b: number, h: number): V => t.along === 'x' ? [a, t.y + up + h, t.at + b] : [t.at + b, t.y + up + h, a]
    for (let k = 0; k < n; k++) { if (n > 3 && (k * 5 + i) % 7 === 3) continue; const shape = new TorusGeometry(r - 0.035, t.big ? 0.075 : 0.05, 5, 26, arc), uv = shape.getAttribute('uv'); for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * arc * r / 1.6, uv.getY(j) * 0.3); shape.rotateZ(-Math.PI / 2 + open); if (t.along === 'x') shape.rotateY(Math.PI / 2); kit.shape(t.big ? 'rust' : 'tread', shape, put(t.from + long * (k + 0.5) / n, 0, 0), undefined, WORN) }
    for (const [b, h, thick, skin, tint] of (t.big ? [[2.12, 1.1, 0.1, 'rust', RUSTED], [2.3, 0.7, 0.05, 'metal', WORN]] : [[-1.28, 0.84, 0.06, 'rust', RUSTED], [-1.4, 0.62, 0.035, 'army', [0.7, 0.66, 0.5]], [1.32, 0.76, 0.028, 'plain', RUBBER], [1.36, 0.68, 0.022, 'plain', RUBBER]]) as [number, number, number, Surface, V][]) { const steps = Math.max(1, Math.round(long / 2.2)); for (let k = 0; k < steps; k++) kit.between(skin, put(t.from + long * k / steps, b, h), put(t.from + long * (k + 1) / steps, b, h), thick, 7, undefined, tint); if (thick > 0.05) for (let k = 0.5; k < steps; k += 1.5) kit.ring('rust', thick + 0.012, 0.014, put(t.from + long * k / steps, b, h), t.along === 'x' ? [0, Math.PI / 2, 0] : undefined, 12, WORN) }
  }

  // ---- The pit: something to turn the blast aside, and the rams that worked the doors overhead
  {
    const w = 2.52, h = 2.12, t = 0.18, z = 1.76, slope = Math.hypot(w - t, h), pos: number[] = [], uv: number[] = [], nor: number[] = [], index: number[] = [], quad = (corners: readonly V[], n: V, a: number, b: number) => {
      // Cut up small enough for a shadow to land on
      const N = 6, from = pos.length / 3
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const s = i / N, u = j / N, p = [0, 1, 2].map(k => (corners[0][k] * (1 - s) + corners[1][k] * s) * (1 - u) + (corners[3][k] * (1 - s) + corners[2][k] * s) * u); pos.push(...p); nor.push(...n); uv.push(s * a / 3, u * b / 3); if (i < N && j < N) { const q = from + i * (N + 1) + j; index.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2) } }
    }
    for (const s of [-1, 1]) quad(s > 0 ? [[w, 0, z], [w, 0, -z], [t, h, -z], [t, h, z]] : [[-w, 0, -z], [-w, 0, z], [-t, h, z], [-t, h, -z]], [s * h / slope, (w - t) / slope, 0], z * 2, slope)
    for (const s of [-1, 1]) quad(s > 0 ? [[-w, 0, z], [w, 0, z], [t, h, z], [-t, h, z]] : [[w, 0, -z], [-w, 0, -z], [-t, h, -z], [t, h, -z]], [0, 0, s], w * 2, h)
    quad([[-t, h, z], [t, h, z], [t, h, -z], [-t, h, -z]], [0, 1, 0], t * 2, z * 2)
    const wedge = new BufferGeometry(); for (const [name, data, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]] as const) wedge.setAttribute(name, new BufferAttribute(Float32Array.from(data), n)); wedge.setIndex(index); kit.shape('bunker', wedge, [0, 0, 0], undefined, [0.62, 0.58, 0.52])
  }
  for (const [x, z, way] of [[GAP[0] - 3.4, -6.4, -1], [GAP[0] - 3.4, 6, -1], [GAP[1] + 3.6, -6, 1], [GAP[1] + 3.6, 6.6, 1]] as const) { const a: V = [way * Math.sqrt(121 - z * z) * 0.985, 36.6, z], b: V = [x, SILO.doors - 0.3, z], m: V = [(a[0] * 0.45 + b[0] * 0.55), a[1] * 0.45 + b[1] * 0.55, z]; kit.between('army', a, m, 0.17, 12, undefined, [0.75, 0.72, 0.6]).between('metal', m, b, 0.085, 10, undefined, [0.9, 0.88, 0.84]).box('tread', [0.5, 0.6, 0.6], [a[0], a[1], z], undefined, WORN).box('tread', [0.5, 0.2, 0.5], [b[0], SILO.doors - 0.1, z], undefined, WORN) }

  // ---- The generators: everything that goes on top of a block that size
  for (const [x, z, y, long, i] of [[-2.6, -22.5, LEVEL.c + 1.65, 2.6, 0], [3.9, -23.5, LEVEL.c + 1.5, 1.7, 1]] as const) {
    for (let k = 0; k < 4; k++) { const at = -long / 2 + 0.3 + k * (long - 0.6) / 3; kit.box('army', [0.62, 0.2, 0.42], [x, y + 0.1, z + at], undefined, [0.8, 0.74, 0.56]).rod('metal', [0.05, 0.05, 0.1], [x, y + 0.24, z + at], undefined, 10, WORN); for (const s of [-1, 1]) kit.cord('rust', [[x + s * 0.3, y + 0.05, z + at], [x + s * 0.7, y + 0.12, z + at], [x + s * 0.8, y + 0.42, z + at + 0.08]], 0.055, WORN, 7) }
    for (const s of [-1, 1]) kit.between('rust', [x + s * 0.8, y + 0.42, z - long / 2], [x + s * 0.8, y + 0.42, z + long / 2 + 0.1], 0.085, 10, undefined, RUSTED); kit.cord('rust', [[x + 0.8, y + 0.42, z - long / 2 + 0.1], [x + 0.8, y + 1.2, z - long / 2 - 0.2], [x + 0.75, y + 2.2, z - long / 2 - 0.2], [x + 0.75, LEVEL.c + 4.4, z - long / 2 - 0.2]], 0.11, RUSTED, 10)
    kit.rod('rust', [0.52, 0.52, 0.1], i ? [x - 1.55, y - 0.6, z] : [x, y - 0.6, z + long / 2 + 0.45 + 0.06], i ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], 26, WORN)
    for (let k = 0; k < 6; k++) kit.cord('plain', [[x + jog(1), y - 0.3, z + long / 2], [x + jog(2), LEVEL.c + 0.25, z + long / 2 + 0.7], [x + jog(3), LEVEL.c + 0.03, z + long / 2 + 1.4 + random()], [x + jog(4) - 2 * (i ? -0.4 : 1), LEVEL.c + 0.03, z + long / 2 + 2.6]], 0.02 + random() * 0.014, k % 3 ? RUBBER : [0.18, 0.05, 0.035], 5)
    // Louvres
    for (let k = 0; k < 9; k++) kit.box('tread', i ? [0.03, 0.05, 1.7] : [2.3, 0.05, 0.03], i ? [5.62, LEVEL.c + 0.45 + k * 0.15, -23.5] : [x, LEVEL.c + 0.45 + k * 0.16, -20.68], i ? [0, 0, 0.5] : [-0.5, 0, 0], WORN)
  }
  // ---- Pumps: from tank to tank, along the wall and down through the floor
  const run = (skin: Surface, points: readonly V[], thick: number, tint: V = RUSTED) => { for (let i = 0; i < points.length - 1; i++) { const [a, b] = [points[i], points[i + 1]], n = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2)); for (let k = 0; k < n; k++) kit.between(skin, [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * k / n) as unknown as V, [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * (k + 1) / n) as unknown as V, thick, 9, undefined, tint); if (i) kit.ball(skin, thick * 1.12, a, 9, tint) } }, wheel = (x: number, y: number, z: number, turn: V) => { kit.ring('hazard', 0.13, 0.013, [x, y, z], turn, 18, [0.5, 0.16, 0.12]) }
  const p = LEVEL.a
  run('rust', [[-21.9, p + 2, -2.6], [-20.6, p + 2, -2.6], [-20.6, p + 0.9, -2.6]], 0.09); run('army', [[-21.9, p + 1, -3.3], [-21.9, p + 1, -4.24], [-17.9, p + 1, -4.24], [-17.9, p + 3.2, -4.24]], 0.075, [0.75, 0.68, 0.48]); run('rust', [[-23.6, p + 2.6, -4], [-23.6, p + 2.6, 2.6], [-23.6, p, 2.6]], 0.1); run('rust', [[-18.4, p + 1.2, -2.6], [-16.4, p + 1.2, -2.6], [-16.4, p + 4.4, -2.6]], 0.07, WORN)
  wheel(-21.2, p + 2.22, -2.6, [Math.PI / 2, 0, 0]); wheel(-19.6, p + 1.2, -4.12, [0, 0, 0]); wheel(-23.44, p + 1.6, 2.6, [0, Math.PI / 2, 0]); wheel(-17.4, p + 1.27, -2.6, [Math.PI / 2, 0, 0])
  for (const [x, z, r, y0] of [[-21.9, -2.6, 0.7, p + 2.3], [-4.4, -19.6, 0.85, p + 2.6], [-2.3, -20.1, 0.7, p + 2.6]]) { kit.ball('rust', r * 0.98, [x, y0 - r * 0.62, z], 18, WORN); for (const h of [0.3, 1.2, 1.9]) kit.ring('tread', r + 0.01, 0.026, [x, p + h, z], [Math.PI / 2, 0, 0], 30, WORN) }
  run('rust', [[-4.4, p + 1.4, -20.4], [-4.4, p + 1.4, -21.3], [1.5, p + 1.4, -21.3]], 0.08); run('army', [[-2.3, p + 0.5, -19.4], [-1.1, p + 0.5, -19.4], [-1.1, p + 3.2, -19.4]], 0.07, [0.66, 0.66, 0.56]); wheel(-1.1, p + 1.5, -19.28, [0, 0, 0])
  // Trays of cable, along the ceiling of the gallery and down the back of it
  for (const z of [-15.6, -20.5]) { for (const s of [-0.22, 0.22]) kit.box('metal', [18, 0.07, 0.02], [3.2, p + 2.82, z + s], undefined, WORN); for (let x = -5.6; x < 12; x += 0.8) kit.box('metal', [0.04, 0.02, 0.44], [x, p + 2.79, z], undefined, WORN); for (let i = 0; i < 6; i++) kit.cord('plain', Array.from({ length: 8 }, (_, k): V => [-5.8 + k * 2.58, p + 2.83 + jog(0.03), z - 0.15 + i * 0.06 + jog(0.04)]), 0.018 + (i % 3) * 0.007, i % 4 === 1 ? [0.18, 0.14, 0.06] : RUBBER, 5) }
  // Bench seats, a leg at each end, bolted to the control room's floor; and wires pulled out of everything
  const e = LEVEL.e
  const loose = (points: readonly V[], thick: number, tint: V) => kit.cord('plain', new CatmullRomCurve3(points.map(p => new Vector3(...p)), false, 'catmullrom', 0.4).getPoints(points.length * 3).map((p): V => [p.x, Math.max(e + thick, p.y), p.z]), thick, tint, 5)
  for (let i = 0; i < 26; i++) { const x = -4 + random() * 6.6, back = random() < 0.5, x2 = x + jog(3.4), z = 13.1, z2 = back ? 17.1 : 13.4 + random() * 1.4, high = back ? 0.3 + random() * 0.6 : 0, along = (t: number, off: number): V => [x + (x2 - x) * t + jog(off), e + 0.02, z + 0.4 + (z2 - z - 0.65) * t + jog(off * 0.7)]; loose([[x, e + 0.45 + random() * 0.45, z], [x + jog(0.06), e + 0.3, z + 0.13], [x + jog(0.2), e + 0.03, z + 0.24], along(0.2, 0.5), along(0.45, 0.9), along(0.6, 1), along(0.85, 0.5), ...(back ? [[x2 + jog(0.1), e + 0.02, z2 - 0.16], [x2 + jog(0.06), e + high * 0.4, z2 - 0.05], [x2, e + high, z2]] as V[] : [])], 0.009 + random() * 0.007, ([[0.03, 0.03, 0.03], [0.24, 0.055, 0.04], [0.25, 0.19, 0.06], [0.13, 0.14, 0.13], [0.06, 0.09, 0.14]] as const)[i % 5]) }
  for (let i = 0; i < 9; i++) loose([[-4.4 + i * 0.7, e + 1.4 + jog(0.2), 17.2], [-4.2 + i * 0.7 + jog(0.4), e + 1.05, 16.95], [-3.9 + i * 0.7 + jog(0.5), e + 1.3 + jog(0.3), 17.2]], 0.008, ([[0.24, 0.055, 0.04], [0.25, 0.19, 0.06], [0.03, 0.03, 0.03]] as const)[i % 3])
  // Pipes up the escape stairs
  run('rust', [[11.28, LEVEL.c, -26.8], [11.28, LEVEL.c + 15, -26.8]], 0.07); run('army', [[8.12, LEVEL.c, -26.86], [8.12, LEVEL.c + 15, -26.86]], 0.055, [0.7, 0.68, 0.5])
  for (const lane of [0, 1]) { const x = lane ? 9.94 : 9.46, a = lane ? -25.4 : -17, b = lane ? -17.4 : -25, y = LEVEL.c + lane * 6; for (const h of [0.9]) for (let k = 0; k < 4; k++) kit.between('rust', [x + (lane ? 0.04 : -0.04), y + h + 6 * k / 4 + 0.3, a + (b - a) * k / 4], [x + (lane ? 0.04 : -0.04), y + h + 6 * (k + 1) / 4 + 0.3, a + (b - a) * (k + 1) / 4], 0.021, 6, undefined, RUSTED) }

  // ---- Lamps: a plate, a gasket and a cage each. The glass is lit separately.
  for (const l of SILO_LAMPS) {
    // Whatever ceiling it is under, it hangs down from that on a stalk
    const x = l.x - SILO.x, z = l.z - SILO.z, wall = Math.abs(Math.hypot(x, z) - (SILO.r - 0.24)) < 0.01, bars = 5
    // On a wall it looks out; anywhere else it hangs from the ceiling and looks down
    if (wall) { kit.stand(x, l.y, z, l.yaw).box('tread', [0.34, 0.34, 0.05], [0, 0, -0.2], undefined, WORN).rod('rust', [0.13, 0.15, 0.1], [0, 0, -0.13], [Math.PI / 2, 0, 0], 14, WORN); for (let k = 0; k < bars; k++) { const a = k / bars * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); kit.cord('rust', [[c * 0.125, s * 0.125, -0.09], [c * 0.125, s * 0.125, 0.05], [c * 0.07, s * 0.07, 0.14], [0, 0, 0.16]], 0.007, WORN, 4) } kit.ring('rust', 0.125, 0.007, [0, 0, 0.02], undefined, 16, WORN).cord('plain', [[0.1, 0.17, -0.2], [0.16, 0.7, -0.22], [0.12, 1.5, -0.21]], 0.014, RUBBER, 5) }
    else { kit.stand(x, l.y, z).box('tread', [0.3, 0.03, 0.3], [0, 0.17, 0], undefined, WORN).rod('tread', [0.045, 0.045, 0.26], [0, 0.3, 0], undefined, 8, WORN).rod('rust', [0.14, 0.12, 0.1], [0, 0.11, 0], undefined, 14, WORN); for (let k = 0; k < bars; k++) { const a = k / bars * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); kit.cord('rust', [[c * 0.115, 0.07, s * 0.115], [c * 0.115, -0.05, s * 0.115], [c * 0.06, -0.12, s * 0.06], [0, -0.14, 0]], 0.007, WORN, 4) } kit.ring('rust', 0.115, 0.007, [0, -0.02, 0], [Math.PI / 2, 0, 0], 16, WORN) }
  }
  kit.stand(0, 0, 0)
  return kit.build()
}
