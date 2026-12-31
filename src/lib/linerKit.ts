import { BufferAttribute, BufferGeometry, LatheGeometry, Vector2 } from 'three'
import { dice } from './cargoTextures'
import { Joiner, type Surface } from './mallLook'
import { SPAN } from './mallFaces'
import { BOATS, BOILER, BOILERS, CANOPIES, CAPSTANS, COWLS, DAVIT, DECK, deckAt, DOME, FALLEN, FUNNEL, FUNNELS, GRATINGS, HEARTHS, HELM, NEWELS, PORTHOLES, HOLES, LADDERWAYS, LEAN, MASTS, onDome, PIANOS, POSTS, RAILS, ROOMS, ROPES, SCONCES, STAIR, STANCHIONS, TELEGRAPHS, THICK, TORN, TRUNK, WELL, wide, WINDLASS, WIRES, type Room } from './liner'

/**
 * The liner's joinery and ironwork: everything carved, turned, riveted or rigged. Measured from the middle of the ship, like
 * ./liner. scripts/bake-mall.ts works out the light on every corner of it, in the order it comes out of here, so nothing in
 * here may be left to chance.
 */
type V = readonly [number, number, number]
const D = Math.PI / 180, { d: DD, c: C, a: A, boat: B } = DECK, HIGH = 4.05
const OAK: V = [0.8, 0.74, 0.66], DARK: V = [0.52, 0.47, 0.42], BRASS: V = [0.72, 0.66, 0.52], RUSTED: V = [1, 0.95, 0.88], WORN: V = [0.7, 0.66, 0.6], WHITE: V = [0.78, 0.75, 0.68], HEMP: V = [0.62, 0.54, 0.4], KELP: V = [0.62, 0.68, 0.44], BLACK: V = [0.03, 0.029, 0.027]
/** Turned on a lathe, given its outline from the bottom up */
export function lathe(outline: readonly (readonly [number, number])[], skin: Surface, sides = 12) { const span = skin in SPAN ? SPAN[skin as keyof typeof SPAN] : 0.8, shape = new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y)), sides), uv = shape.getAttribute('uv'), r = Math.max(...outline.map(p => p[0])), at = shape.getAttribute('position'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(0.15, r * 6.28 / span), at.getY(i) / span); return shape }
/** A sheet of something, bent whichever way it is told: `at` gives a place for 0 to 1 across and 0 to 1 along. It has a back. */
function bent(across: number, along: number, at: (u: number, v: number) => V, size: readonly [number, number], both = true) {
  const pos: number[] = [], uv: number[] = [], index: number[] = [], sides = both ? 2 : 1
  for (let s = 0; s < sides; s++) { const base = pos.length / 3; for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) { pos.push(...at(i / across, j / along)); uv.push(i / across * size[0], j / along * size[1]) } for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const a = base + j * (across + 1) + i, b = a + across + 1; index.push(...(s ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1])) } }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setIndex(index); shape.computeVertexNormals(); return shape
}
/** How a lifeboat is shaped: half its width and the height of its edge, this far from the middle of it (-1 to 1) */
export const BOAT = { half: 3.75, beam: 1.08, deep: 0.98 } as const

export function linerParts(): { skin: Surface; shape: BufferGeometry }[] {
  const kit = new Joiner(1912, true), random = dice(1911), jog = (n: number) => (random() - 0.5) * n
  const run = (skin: Surface, points: readonly V[], thick: number, tint: V = RUSTED, sides = 8) => { for (let i = 0; i < points.length - 1; i++) { const [a, b] = [points[i], points[i + 1]], n = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2.4)); for (let k = 0; k < n; k++) kit.between(skin, [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * k / n) as unknown as V, [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * (k + 1) / n) as unknown as V, thick, sides, undefined, tint); if (i) kit.ball(skin, thick * 1.14, a, 8, tint); if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 1.6) { const w = [0, 1, 2].map(j => (b[j] - a[j])), l = Math.hypot(...w); kit.between(skin, [0, 1, 2].map(j => a[j] + w[j] * 0.5 - w[j] / l * 0.04) as unknown as V, [0, 1, 2].map(j => a[j] + w[j] * 0.5 + w[j] / l * 0.04) as unknown as V, thick * 1.5, sides, undefined, tint) } } }
  const wheel = (x: number, y: number, z: number, turn: V, r = 0.15) => { kit.ring('rust', r, 0.016, [x, y, z], turn, 14, [0.62, 0.26, 0.18]) }

  // ---- Rails
  const spindle = [[0.02, 0], [0.034, 0.03], [0.018, 0.1], [0.036, 0.26], [0.02, 0.46], [0.028, 0.62], [0.017, 0.7], [0.03, 0.78]] as const
  for (const [k, { a, b, kind }] of RAILS.entries()) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], flat = Math.hypot(dx, dz), at = (t: number, up: number): V => [a[0] + dx * t, a[1] + dy * t + up, a[2] + dz * t]
    if (kind === 'oak') {
      kit.strap('mahogany', [at(0, 0.93), at(0.5, 0.93), at(1, 0.93)], 0.075, 0.12, [0, 1, 0], OAK, 2); kit.strap('mahogany', [at(0, 0.885), at(0.5, 0.885), at(1, 0.885)], 0.04, 0.08, [0, 1, 0], DARK, 2); kit.strap('mahogany', [at(0, 0.075), at(0.5, 0.075), at(1, 0.075)], 0.05, 0.09, [0, 1, 0], DARK, 2)
      const n = Math.max(1, Math.round(flat / 0.205)); for (let i = 0; i < n; i++) { if (random() < 0.09) continue; const p = at((i + 0.5) / n, 0.09); kit.shape('mahogany', lathe(spindle, 'mahogany', 6), p, random() < 0.05 ? [jog(0.3), 0, jog(0.3)] : [0, i, 0], [0.7 + random() * 0.14, 0.64 + random() * 0.1, 0.56]) }
      // A post at each end, with something carved on top of it
      for (const [t, end] of [[0, a], [1, b]] as const) { if (t && RAILS.slice(k + 1).some(o => Math.hypot(o.a[0] - end[0], o.a[1] - end[1], o.a[2] - end[2]) < 0.12)) continue; const big = Math.abs(Math.abs(end[0]) - STAIR.half) < 0.02 && end[2] > 0; kit.box('mahogany', [big ? 0.24 : 0.15, big ? 1.12 : 1.04, big ? 0.24 : 0.15], [end[0], end[1] + (big ? 0.46 : 0.5), end[2]], undefined, OAK).box('mahogany', [big ? 0.3 : 0.2, 0.05, big ? 0.3 : 0.2], [end[0], end[1] + 1.03, end[2]], undefined, DARK).shape('mahogany', lathe([[0.03, 0], [0.05, 0.02], [0.03, 0.05], [0.075, 0.11], [0.07, 0.16], [0.03, 0.2], [0, 0.23]], 'mahogany', 9), [end[0], end[1] + 1.05, end[2]], undefined, OAK) }
    } else if (kind === 'deck') {
      kit.strap('teak', [at(0, 1.04), at(0.5, 1.04 + jog(0.02)), at(1, 1.04)], 0.05, 0.13, [0, 1, 0], WORN, 2); for (const h of [0.4, 0.72]) kit.between('rust', at(0, h), at(1, h), 0.014, 5, undefined, WHITE)
      const n = Math.max(1, Math.round(flat / 1.7)); for (let i = 0; i <= n; i++) { const p = at(i / n, 0); kit.between('rust', p, [p[0], p[1] + 1.02, p[2]], 0.024, 6, 0.018, [0.86, 0.82, 0.74]); kit.rod('rust', [0.05, 0.06, 0.04], [p[0], p[1] + 0.02, p[2]], undefined, 7, WORN) }
    } else {
      for (const h of [0.5, 0.98]) kit.between(k % 2 ? 'rust' : 'rust2', at(0, h), at(1, h), h > 0.6 ? 0.024 : 0.017, 6, undefined, RUSTED)
      const n = Math.max(1, Math.round(flat / 1.35)); for (let i = 0; i <= n; i++) { const p = at(i / n, 0); kit.between('rust', [p[0], p[1] - 0.12, p[2]], [p[0] + (random() < 0.14 ? jog(0.12) : 0), p[1] + 0.98, p[2]], 0.021, 5, undefined, WORN) }
    }
  }
  // Lamps on the bottom posts: a stem, three arms that never held anything up, and a bowl
  for (const [k, n] of NEWELS.entries()) kit.stand(n.x, n.y, n.z, k * 1.3).shape('brass', lathe([[0.1, 0], [0.105, 0.02], [0.05, 0.05], [0.028, 0.12], [0.05, 0.2], [0.03, 0.26], [0.022, 0.46], [0.045, 0.54], [0.02, 0.6], [0.05, 0.7], [0.02, 0.72]], 'brass', 12), [0, 0, 0], k === 1 ? [0.3, 0, 0.2] : [0, 0, 0], BRASS).shape('bone', lathe([[0.03, 0.7], [0.12, 0.74], [0.17, 0.82], [0.175, 0.9], [0.165, 0.9], [0.158, 0.825], [0.11, 0.755], [0.02, 0.72]], 'bone', k === 1 ? 7 : 16), [0, 0, 0], k === 1 ? [0.3, 0, 0.2] : [0, 0, 0], [1.25, 1.1, 0.8]).cord('brass', [[0, 0.24, 0], [0.09, 0.34, 0], [0.11, 0.48, 0], [0.05, 0.56, 0]], 0.009, BRASS, 5).cord('brass', [[0, 0.24, 0], [-0.045, 0.34, 0.078], [-0.055, 0.48, 0.095], [-0.025, 0.56, 0.043]], 0.009, BRASS, 5).cord('brass', [[0, 0.24, 0], [-0.045, 0.34, -0.078], [-0.055, 0.48, -0.095], [-0.025, 0.56, -0.043]], 0.009, BRASS, 5)
  kit.stand(0, 0, 0)
  // ---- Columns: a block, a flare, sixteen flutes and somebody's idea of Corinth
  for (const p of POSTS) {
    const skin: Surface = p.z > 11 ? 'marble' : 'mahogany', tint = skin === 'marble' ? [0.76, 0.72, 0.64] as V : OAK, floors = p.high - p.low > 9 ? [DD, C, A] : [p.low], tops = floors.length > 1 ? [C - 0.4, A - 0.4, B - 0.45] : [p.high]
    floors.forEach((y, i) => {
      const r = p.r, h = tops[i] - y
      kit.box(skin, [r * 2.5, 0.12, r * 2.5], [p.x, y + 0.06, p.z], undefined, tint); const shape = lathe([[r * 1.2, 0.12], [r * 1.22, 0.2], [r * 1.02, 0.26], [r * 0.98, 0.3], [r * 0.94, h * 0.5], [r * 0.86, h - 0.52], [r * 0.98, h - 0.49], [r * 0.88, h - 0.44], [r * 1.24, h - 0.12]], skin, 16), at = shape.getAttribute('position')
      for (let k = 0; k < at.count; k++) { const u = k % 9; if (u > 2 && u < 6 && Math.floor(k / 9) % 2) { at.setX(k, at.getX(k) * 0.9); at.setZ(k, at.getZ(k) * 0.9) } } shape.computeVertexNormals()
      kit.shape(skin, shape, [p.x, y, p.z], undefined, tint).box(skin, [r * 2.7, 0.12, r * 2.7], [p.x, y + h - 0.06, p.z], undefined, tint)
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; kit.cord(skin === 'marble' ? 'marble' : 'brass', [[p.x + Math.sin(a) * r * 0.9, y + h - 0.46, p.z + Math.cos(a) * r * 0.9], [p.x + Math.sin(a) * r * 1.25, y + h - 0.24, p.z + Math.cos(a) * r * 1.25], [p.x + Math.sin(a) * r * 1.6, y + h - 0.13, p.z + Math.cos(a) * r * 1.6], [p.x + Math.sin(a) * r * 1.42, y + h - 0.2, p.z + Math.cos(a) * r * 1.42]], 0.028, BRASS, 5) }
    })
  }

  // ---- Woodwork, room by room: skirting, panels, a rail and a cornice, wherever there is no door in the way
  const FINE = new Set(['mahogany', 'oak', 'damask'])
  const panelled = (r: Room, base: number, high: number) => {
    const top = base + high, wood: Surface = r.dado?.[0] === 'oak' || r.wall === 'oak' ? 'oak' : 'mahogany', dado = r.dado ? r.y + r.dado[2] : null, tall = r.wall === 'damask' ? dado : null
    for (const side of ['x', 'X', 'z', 'Z'] as const) {
      const across = side === 'x' || side === 'X', at = { x: r.x0, X: r.x1, z: r.z0, Z: r.z1 }[side], into = side === 'x' || side === 'z' ? 1 : -1, [from, to] = across ? [r.z0, r.z1] : [r.x0, r.x1]
      const cuts = HOLES.filter(h => (h.from === r.id || h.to === r.id) && (across ? h.across === 'x' && Math.abs(h.x - (at - into * THICK)) < 0.02 : h.across === 'z' && Math.abs(h.z - (at - into * THICK)) < 0.02) && h.y < top - 0.05 && h.y + h.tall > base).map(h => ({ a: (across ? h.z : h.x) - h.half, b: (across ? h.z : h.x) + h.half, low: h.y, high: h.y + h.tall })).sort((p, q) => p.a - q.a)
      const put = (skin: Surface, a: number, b: number, y: number, h: number, proud: number, tint: V) => { if (b - a > 0.03) kit.box(skin, across ? [proud, h, b - a] : [b - a, h, proud], across ? [at + into * proud / 2, y + h / 2, (a + b) / 2] : [(a + b) / 2, y + h / 2, at + into * proud / 2], undefined, tint) }
      const clear = (low: number, up: number, pad = 0.15) => { const out: [number, number][] = []; let p = from; for (const c of cuts) { if (c.low >= up || c.high <= low) continue; if (c.a - pad > p) out.push([p, c.a - pad]); p = Math.max(p, c.b + pad) } if (to > p) out.push([p, to]); return out }
      for (const [a, b] of clear(base, base + 0.2)) { put(wood, a, b, base, 0.17, 0.035, DARK); put(wood, a, b, base + 0.17, 0.035, 0.02, OAK) }
      for (const [a, b] of clear(top - 0.3, top)) { put(wood, a, b, top - 0.12, 0.12, 0.13, OAK); put(wood, a, b, top - 0.19, 0.07, 0.07, DARK); put(wood, a, b, top - 0.3, 0.05, 0.03, OAK); if (high > 3.4 && r.id !== 'smoking') { const n = Math.round((b - a) / 0.26); for (let i = 0; i < n; i++) if (random() > 0.05) put(wood, a + (b - a) * (i + 0.28) / n, a + (b - a) * (i + 0.72) / n, top - 0.185, 0.06, 0.105, OAK) } }
      if (tall) for (const [a, b] of clear(tall - 0.05, tall + 0.05)) { put(wood, a, b, tall - 0.03, 0.06, 0.055, OAK); put(wood, a, b, tall - 0.06, 0.03, 0.035, DARK) }
      // Raised panels: a frame's worth of shadow round each
      const rows: [number, number][] = tall ? tall - base > 1.6 ? [[base + 0.26, base + 0.98], [base + 1.06, tall - 0.14]] : [[base + 0.25, tall - 0.12]] : high > 3 ? [[base + 0.26, base + 1.02], [base + 1.12, top - 0.42]] : [[base + 0.26, base + 1.02], [base + 1.12, top - 0.38]]
      for (const [low, up] of rows) for (const [a, b] of clear(low, up, 0.2)) { const n = Math.max(1, Math.round((b - a) / 0.92)), w = (b - a) / n; if (w < 0.3) continue; for (let i = 0; i < n; i++) { const p = a + w * i + 0.07, q = a + w * (i + 1) - 0.07; put(wood, p, q, low, up - low, 0.012, DARK); put(wood, p + 0.045, q - 0.045, low + 0.045, up - low - 0.09, 0.022, [0.74 + jog(0.12), 0.68 + jog(0.08), 0.6]) } }
    }
  }
  for (const r of ROOMS) {
    if (!FINE.has(r.wall)) continue
    if (r.id === 'hall') { panelled(r, DD, C - 0.4 - DD); panelled(r, C, A - 0.4 - C); panelled(r, A, B - 0.45 - A) } else panelled(r, r.y, r.h)
    // Paper letting go of the wall, a strip at a time
    if (r.wall === 'damask') for (let i = 0, n = Math.round((r.x1 - r.x0 + r.z1 - r.z0) / 3.2); i < n; i++) {
      const s = random() < 0.5 ? 1 : -1, long = random() < 0.5, u = random(), x = long ? s > 0 ? r.x1 : r.x0 : r.x0 + 0.5 + u * (r.x1 - r.x0 - 1), z = long ? r.z0 + 0.5 + u * (r.z1 - r.z0 - 1) : s > 0 ? r.z1 : r.z0
      if (HOLES.some(h => Math.hypot(h.x - x, h.z - z) < h.half + 0.6)) continue
      const top = r.y + Math.min(r.h, 4) - 0.4, down = 0.5 + random() * 1, w = 0.34 + random() * 0.2, curl = 0.12 + random() * 0.24
      kit.shape('damask', bent(1, 7, (a, b) => { const o = (a - 0.5) * w, d = Math.sin(b * Math.PI * 0.9) * curl * b + 0.01, y = top - down * (1 - Math.cos(b * Math.PI * 0.5)) * 1 - b * 0.12; return long ? [x - s * d, y, z + o] : [x + o, y, z - s * d] }, [w / 1.9, down / 1.9]), [0, 0, 0], undefined, [0.62, 0.58, 0.46])
    }
  }
  // Teeth under the edge of each gallery on the staircase
  for (const y of [C, A]) for (const [x0, z0, x1, z1] of [[-WELL.x, WELL.z0, WELL.x, WELL.z0], [-WELL.x, WELL.z1, WELL.x, WELL.z1], [-WELL.x, WELL.z0, -WELL.x, WELL.z1], [WELL.x, WELL.z0, WELL.x, WELL.z1], [-STAIR.outer, STAIR.back, STAIR.outer, STAIR.back]]) { const long = Math.hypot(x1 - x0, z1 - z0), n = Math.round(long / 0.32), ox = x0 === x1 ? -Math.sign(x0) * 0.03 : 0, oz = z0 === z1 ? (z0 === WELL.z1 ? -0.03 : 0.03) : 0; for (let i = 0; i < n; i++) if (random() > 0.06) kit.box('mahogany', [ox ? 0.05 : 0.17, 0.2, oz ? 0.05 : 0.17], [x0 + (x1 - x0) * (i + 0.5) / n + ox, y - 0.2, z0 + (z1 - z0) * (i + 0.5) / n + oz], undefined, DARK) }
  // A sunburst in the panel under the landing, and brass on the front of every other step
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.4; kit.box('mahogany', [0.05, 0.62, 0.03], [Math.sin(a) * 0.42, DD + 0.95 + Math.cos(a) * 0.42, STAIR.head - 0.38], [0, 0, -a], OAK) }
  for (const y of [DD, C]) for (let i = 0; i < 7; i++) if (random() > 0.2) kit.between('brass', [-1.52, y + 2.25 / 8 * (i + 1) - 0.27, STAIR.foot - 0.3625 * i + 0.022], [1.52 - (random() < 0.2 ? 0.7 : 0), y + 2.25 / 8 * (i + 1) - 0.27, STAIR.foot - 0.3625 * i + 0.022], 0.011, 5, undefined, BRASS)

  // ---- Round every opening
  for (const [n, h] of HOLES.entries()) {
    const yaw = h.across === 'x' ? Math.PI / 2 : 0, w = h.half
    for (const s of [-1, 1]) {
      const room = ROOMS.find(r => r.id === (s > 0 ? [h.from, h.to].find(id => { const r = ROOMS.find(q => q.id === id); return r && (h.across === 'x' ? (r.x0 + r.x1) / 2 > h.x : (r.z0 + r.z1) / 2 > h.z) }) : [h.from, h.to].find(id => { const r = ROOMS.find(q => q.id === id); return r && (h.across === 'x' ? (r.x0 + r.x1) / 2 < h.x : (r.z0 + r.z1) / 2 < h.z) })))
      const grand = room && FINE.has(room.wall), face = room ? THICK : 0.32
      kit.stand(h.x, h.y, h.z, yaw)
      if (h.kind === 'hatch') { const steel: Surface = room && ['boiler', 'lock', 'trunk'].includes(room.id) || !room ? 'tread' : 'mahogany', tint = steel === 'tread' ? WORN : DARK; for (const e of [-1, 1]) kit.box(steel, [0.09, h.tall, 0.04], [e * (w + 0.03), h.tall / 2, s * (face + 0.015)], undefined, tint); kit.box(steel, [w * 2 + 0.24, 0.09, 0.04], [0, h.tall + 0.03, s * (face + 0.015)], undefined, tint); if (steel === 'tread') for (let i = 0; i < 6; i++) for (const e of [-1, 1]) kit.rod('rust', [0.014, 0.014, 0.02], [e * (w + 0.03), 0.2 + i * (h.tall - 0.3) / 5, s * (face + 0.042)], [Math.PI / 2, 0, 0], 6, RUSTED); continue }
      const skin: Surface = grand ? (room!.wall === 'oak' || room!.dado?.[0] === 'oak' ? 'oak' : 'mahogany') : 'shipwhite', tint = grand ? OAK : WHITE, deep = grand ? 0.05 : 0.035, z = s * (face + deep / 2)
      const low = h.kind === 'window' ? -0.05 : 0
      for (const e of [-1, 1]) kit.box(skin, [0.13, h.tall - low, deep], [e * (w + 0.06), (h.tall + low) / 2, z], undefined, tint).box(skin, [0.035, h.tall - low, deep + 0.025], [e * (w + 0.012), (h.tall + low) / 2, z], undefined, tint)
      kit.box(skin, [w * 2 + 0.26, 0.14, deep], [0, h.tall + 0.07, z], undefined, tint).box(skin, [w * 2 + 0.36, 0.05, deep + 0.05], [0, h.tall + 0.165, z + s * 0.02], undefined, tint)
      if (h.kind === 'window') kit.box(skin, [w * 2 + 0.34, 0.045, deep + 0.1], [0, -0.06, z + s * 0.03], undefined, tint)
      // Over the ones people were meant to be impressed by, a broken pediment
      if (h.kind === 'arch' && grand && h.half > 1) { for (const e of [-1, 1]) kit.box(skin, [w * 0.95, 0.07, deep + 0.05], [e * (w * 0.62), h.tall + 0.36, z + s * 0.02], [0, 0, -e * 0.32], tint); kit.shape('mahogany', lathe([[0.05, 0], [0.09, 0.03], [0.04, 0.08], [0.11, 0.2], [0.08, 0.3], [0.02, 0.4], [0, 0.42]], 'mahogany', 10), [0, h.tall + 0.19, z + s * 0.05], undefined, OAK) }
    }
    if (h.kind === 'window') {
      // The sash: a frame, a bar across, and stubs where somebody has been through the rest of it
      const skin: Surface = h.from === 'wheelhouse' ? 'mahogany' : 'shipwhite', tint = skin === 'mahogany' ? DARK : WHITE; kit.stand(h.x, h.y, h.z, yaw)
      for (const e of [-1, 1]) kit.box(skin, [0.05, h.tall, 0.06], [e * (w - 0.025), h.tall / 2, 0], undefined, tint); for (const y of [0.025, h.tall - 0.025]) kit.box(skin, [w * 2, 0.05, 0.06], [0, y, 0], undefined, tint)
      if (h.tall > 1.5) { kit.box(skin, [w * 2, 0.045, 0.045], [0, h.tall - 0.46, 0], undefined, tint); for (const e of [-1, 0, 1]) kit.box(skin, [0.03, 0.42, 0.035], [e * w * 0.5, h.tall - 0.24, 0], undefined, tint); if (n % 3) { const stub = 0.16 + random() * 0.4; kit.box(skin, [0.035, stub, 0.035], [0, n % 2 ? 0.04 + stub / 2 : h.tall - 0.47 - stub / 2, 0], [0, 0, jog(0.05)], tint) } }
    } else if (h.kind === 'door') {
      // Hung on one side and pushed right back against the wall. The odd one has given up on its top hinge.
      const e = n % 2 ? 1 : -1, s = n % 4 < 2 ? 1 : -1, leaf = Math.min(w * 2, 1.5), slip = n % 5 === 2 ? 0.05 : 0, skin: Surface = n % 3 ? 'mahogany' : 'oak', tint: V = [0.66 + jog(0.1), 0.6, 0.53]
      if (h.half < 1.2) { kit.stand(h.x, h.y, h.z, yaw); const cx = e * (w + 0.16 + leaf / 2), z = s * (THICK + 0.1), H = h.tall - 0.05; kit.box(skin, [leaf, H, 0.045], [cx, H / 2 + 0.01, z], [0, 0, slip], tint); for (const [a, b] of [[0.14, 0.42], [0.47, 0.6], [0.65, 0.95]]) for (const k of [-1, 1]) for (const f of [-1, 1]) kit.box(skin, [leaf * 0.36, H * (b - a), 0.012], [cx + k * leaf * 0.22, H * (a + b) / 2, z + f * 0.026], [0, 0, slip], DARK); for (const f of [-1, 1]) kit.ball('brass', 0.032, [cx + e * leaf * 0.43, 1.02, z + f * 0.06], 8, BRASS); for (const y of [0.3, 1.1, 1.95]) kit.rod('brass', [0.014, 0.014, 0.1], [e * (w + 0.13), Math.min(y, H - 0.1), z], undefined, 6, BRASS) }
    }
  }
  kit.stand(0, 0, 0)

  // ---- The skylight. Iron, in the shape of an umbrella, and whatever has been hanging off it since.
  const dome = (a: number, up: number, out = 0): V => { const p = onDome(a, up); return [p.x * (1 + out), p.y + out, DOME.z + (p.z - DOME.z) * (1 + out)] }
  for (let i = 0; i < DOME.ribs; i++) { const a = i / DOME.ribs * Math.PI * 2, end = TORN.get(i) ?? 0.9, n = 7; const line = Array.from({ length: n }, (_, k) => dome(a, end * k / (n - 1))); if (end < 0.9) { const [x, y, z] = line[n - 1]; line.push([x * 0.86 + jog(0.3), y - 0.35, DOME.z + (z - DOME.z) * 0.86], [x * 0.78 + jog(0.4), y - 1.1 - random() * 0.8, DOME.z + (z - DOME.z) * 0.8]) } kit.strap('rust', line, 0.06, 0.045, [Math.cos(a), 0, -Math.sin(a)], WORN, 12); kit.strap('rust', line.map(([x, y, z]): V => [x, y + 0.045, z]), 0.022, 0.05, [Math.cos(a), 0, -Math.sin(a)], WORN, 12) }
  for (let r = 1; r <= DOME.rings; r++) { const up = r / (DOME.rings + 1); for (let i = 0; i < DOME.ribs; i++) { const end = Math.min(TORN.get(i) ?? 1, TORN.get((i + 1) % DOME.ribs) ?? 1); if (up > end) continue; const a = i / DOME.ribs * Math.PI * 2, b = (i + 1) / DOME.ribs * Math.PI * 2; kit.between('rust', dome(a, up), dome(b, up), 0.02, 5, undefined, WORN) } }
  kit.ring('rust', DOME.r * Math.cos(0.9 * Math.PI / 2), 0.05, [0, dome(0, 0.9)[1], DOME.z], [Math.PI / 2, 0, 0], 20, WORN).ball('rust', 0.16, [0, DOME.foot + DOME.tall + 0.06, DOME.z], 10, WORN).rod('rust', [0.02, 0.06, 0.7], [0, DOME.foot + DOME.tall + 0.4, DOME.z], undefined, 7, WORN); for (let i = 0; i < 4; i++) { const p = dome(i * Math.PI / 2, 0.9); kit.between('rust', p, [0, DOME.foot + DOME.tall, DOME.z], 0.03, 5, undefined, WORN) }
  // Chains for the chandeliers
  const chain = (x: number, y0: number, z: number, y1: number) => { const n = Math.ceil((y1 - y0) / 0.1); for (let i = 0; i < n; i++) kit.ring('brass', 0.032, 0.009, [x, y0 + i * 0.1, z], [0, i % 2 ? Math.PI / 2 : 0, 0], 7, BRASS) }
  chain(0, B - 0.62 + 3.9, DOME.z + 0.4, DOME.foot + DOME.tall - 0.1)

  // ---- Boilers
  for (const [k, b] of BOILERS.entries()) {
    const { r, half, y } = BOILER, shell = lathe([[0, -half], [0.6, -half - 0.05], [r - 0.16, -half], [r, -half + 0.16], [r + 0.012, -half * 0.36], [r + 0.03, -half * 0.35], [r + 0.03, -half * 0.29], [r + 0.012, -half * 0.28], [r + 0.012, half * 0.28], [r + 0.03, half * 0.29], [r + 0.03, half * 0.35], [r + 0.012, half * 0.36], [r, half - 0.16], [r - 0.16, half], [0.6, half + 0.05], [0, half]], 'boiler', 34)
    kit.shape('boiler', shell, [b.x, y, b.z], [Math.PI / 2, 0, 0], [0.86, 0.8, 0.74])
    for (const s of [-1, 1]) {
      const z = b.z + s * (half + 0.02), flip = s > 0 ? 0 : Math.PI
      kit.stand(b.x, y, z, flip)
      // Three furnaces to a face, each with a door nobody will ever shovel through again, and the ash pit under it
      for (const [i, x] of [-1.28, 0, 1.28].entries()) { const fy = i === 1 ? -1.1 : -0.62, open = (i + k + (s > 0 ? 1 : 0)) % 3 === 0; kit.rod('rust', [0.52, 0.56, 0.16], [x, fy, 0.05], [Math.PI / 2, 0, 0], 20, WORN).rod('plain', [0.42, 0.42, 0.02], [x, fy, 0.135], [Math.PI / 2, 0, 0], 18, BLACK); kit.box('tread', [0.8, 0.05, 0.1], [x, fy - 0.12, 0.16], undefined, WORN)
        const door: V = open ? [x + 0.42 + 0.06, fy + 0.16, 0.42] : [x, fy + 0.17, 0.17]; kit.box('rust2', [0.74, 0.46, 0.05], door, [0, open ? -1.35 : 0, 0], WORN).box('rust', [0.5, 0.04, 0.03], [door[0], door[1] + 0.08, door[2] + (open ? 0 : 0.04)], [0, open ? -1.35 : 0, 0], RUSTED); for (let j = 0; j < 5; j++) kit.box('rust', [0.03, 0.24, 0.03], [x - 0.3 + j * 0.15, fy - 0.3, 0.14], undefined, WORN) }
      // Smoke box, with its doors hanging any way they like
      kit.box('boiler', [3, 1.15, 0.42], [0, 1.05, 0.22], undefined, [0.7, 0.66, 0.6]); for (const e of [-1, 0, 1]) kit.box('rust2', [0.86, 0.9, 0.04], [e * 0.98, 1.05, 0.45 + (e === 1 && k % 2 ? 0.16 : 0)], [0, e === 1 && k % 2 ? 0.5 : 0, jog(0.02)], WORN).box('rust', [0.7, 0.05, 0.03], [e * 0.98, 1.2, 0.48], undefined, RUSTED).box('rust', [0.7, 0.05, 0.03], [e * 0.98, 0.85, 0.48], undefined, RUSTED)
      kit.rod('brass', [0.13, 0.13, 0.05], [-0.36, 0.12, 0.06], [Math.PI / 2, 0, 0], 14, BRASS).rod('brass', [0.1, 0.1, 0.05], [0.42, 0.16, 0.06], [Math.PI / 2, 0, 0], 14, BRASS); for (let j = 0; j < 26; j++) { const a = j / 26 * Math.PI * 2; kit.rod('rust', [0.024, 0.03, 0.03], [Math.sin(a) * (r - 0.22), Math.cos(a) * (r - 0.22), 0.01], [Math.PI / 2, 0, 0], 5, RUSTED) }
    }
    kit.stand(0, 0, 0)
    // Up from the smoke boxes, to join in a funnel that has not smoked for a hundred years
    const cx = b.x * 0.55; kit.box('boiler', [2.4, 0.6, BOILER.half * 1.5], [b.x, y + r + 0.42, b.z], undefined, [0.72, 0.67, 0.6]); kit.box('boiler', [1.9, 4.4, 1.9], [(b.x + cx) / 2 + 0.6 * Math.sign(b.x), y + r + 2.6, b.z], [0, 0, Math.sign(b.x) * 0.36], [0.66, 0.61, 0.55]); kit.box('boiler', [1.9, 2.6, 1.9], [cx, 10.5, b.z], undefined, [0.66, 0.61, 0.55])
    kit.box('tread', [2, 0.06, 2], [cx, 9.3, b.z], undefined, WORN); run('rust', [[b.x, y + r + 0.1, b.z + 1.9], [b.x, 7.1, b.z + 1.9], [Math.sign(b.x) * 7.7, 7.1, b.z + 1.9], [Math.sign(b.x) * 7.7, 10.8, b.z + 1.9]], 0.13); wheel(b.x, 6.3, b.z + 2.08, [0, 0, 0], 0.24); run('brass', [[b.x + 1.9 * Math.sign(b.x), y + 0.4, b.z - half + 0.1], [b.x + 1.9 * Math.sign(b.x), y + 0.4, b.z - half - 0.2], [b.x + 1.9 * Math.sign(b.x), 1, b.z - half - 0.3]], 0.03, BRASS, 6)
  }
  // Pipes along the sides, in ranks, sweating
  for (const s of [-1, 1]) for (const [i, [y, r, skin]] of ([[10.9, 0.17, 'rust'], [10.45, 0.11, 'plating'], [5.6, 0.14, 'rust'], [5.2, 0.09, 'brass'], [1.7, 0.12, 'plating'], [3.3, 0.07, 'rust2']] as const).entries()) { const x = s * (9.4 - r - 0.05), gap = 24 + i * 2.3; run(skin as Surface, [[x, y, 14], [x, y, gap], [x - s * 0.16, y, gap + 0.2], [x - s * 0.16, y, gap + 2.6], [x, y, gap + 2.8], [x, y, 41.9]], r, skin === 'brass' ? BRASS : i % 2 ? WORN : RUSTED, 9); wheel(x - s * (r + 0.12), y, gap + 1.4, [0, Math.PI / 2, 0], 0.17) }
  run('rust', [[-8.9, 0.3, 41.8], [-8.9, 9.6, 41.8], [-2, 9.6, 41.8], [-2, 11.6, 41.8]], 0.15); run('plating', [[1.6, 11.5, 41.75], [1.6, 9.4, 41.75], [6.4, 9.4, 41.75], [6.4, 4.8, 41.75], [8.8, 4.8, 41.75]], 0.12, WORN); run('rust', [[-7.9, 11.3, 14.1], [-7.9, 6.6, 14.1], [-2.6, 6.6, 14.1], [-2.6, 0.4, 14.1]], 0.16); run('brass', [[2.1, 11.3, 14.06], [2.1, 5, 14.06], [6, 5, 14.06], [6, 0.6, 14.06]], 0.07, BRASS); wheel(-5.2, 6.6, 14.36, [0, 0, 0], 0.26); wheel(2.1, 7.2, 14.24, [0, 0, 0], 0.18); wheel(6.4, 7.4, 41.5, [0, 0, 0], 0.24); wheel(-8.9, 5, 41.5, [0, 0, 0], 0.26)
  // A pump on the plates by the stairs, with its flywheel, and brackets under every walkway
  kit.box('boiler', [1.5, 0.5, 0.9], [-7.9, 0.25, 17.1 - 0.4], undefined, WORN).rod('rust', [0.3, 0.34, 1.1], [-7.9, 1.05, 16.6], undefined, 16, WORN).ring('rust', 0.62, 0.05, [-7.2, 0.9, 16.7], [0, Math.PI / 2, 0], 26, WORN); for (let i = 0; i < 6; i++) kit.between('rust', [-7.2, 0.9, 16.7], [-7.2, 0.9 + Math.sin(i * 1.047) * 0.6, 16.7 + Math.cos(i * 1.047) * 0.6], 0.022, 5, undefined, WORN)
  for (const g of GRATINGS) for (let z = g.z0 + 0.6; z < g.z1; z += 2.6) { const wall = Math.abs(g.x0) > 9 ? g.x0 : Math.abs(g.x1) > 9 ? g.x1 : NaN; if (Number.isNaN(wall)) { kit.between('tread', [(g.x0 + g.x1) / 2, g.y - 0.2, z], [(g.x0 + g.x1) / 2, Math.min(11.6, g.y + 3.6), z], 0.02, 5, undefined, WORN); continue } const far = wall < 0 ? Math.min(g.x1, wall + 1.5) : Math.max(g.x0, wall - 1.5); kit.between('tread', [far, g.y - 0.2, z], [wall, g.y - 1.4, z], 0.04, 5, undefined, WORN) }
  for (const s of [-1, 1]) kit.strap('tread', [[s * 1.02, DD - 0.1, 15.9], [s * 1.02, DD / 2, 20.4], [s * 1.02, 0, 24.94]], 0.28, 0.02, [0, 1, 0], WORN, 4)
  for (let x = -7; x <= 7; x += 3.5) kit.box('boiler', [0.22, 0.42, 28], [x, 11.38, 28], undefined, [0.6, 0.56, 0.5]); for (let z = 16; z < 42; z += 4.3) for (const s of [-1, 1]) kit.box('boiler', [0.2, 11.6, 0.26], [s * 9.32, 5.8, z], undefined, [0.62, 0.58, 0.52])
  // Rungs: up the trunk, up the foremast
  for (const [x, z, y0, y1] of [[TRUNK.x, 44.82, 0.4, A + 0.9], [0, MASTS[0].z + 0.36, A + 0.4, 33]]) { for (const s of [-1, 1]) kit.between('rust', [x + s * 0.24, y0 - 0.3, z], [x + s * 0.24, y1 + 0.2, z], 0.018, 5, undefined, WORN); for (let y = y0; y < y1; y += y1 > 20 ? 0.4 : 0.36) kit.between('rust', [x - 0.24, y, z], [x + 0.24, y, z], 0.016, 5, undefined, RUSTED) }

  // ---- Funnels
  for (const [i, f] of FUNNELS.entries()) {
    for (let y = B + 1.6; y < f.top; y += 1.72) kit.ring('rust', FUNNEL + 0.01, y > B + 11.5 && y < B + 12.3 ? 0.06 : 0.022, [0, y, f.z], [Math.PI / 2, 0, 0], 40, y > B + 12 ? [0.36, 0.34, 0.32] : [0.8, 0.7, 0.55])
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.2; kit.box('rust', [0.07, Math.min(f.top, B + 12) - B - 1.6, 0.025], [Math.sin(a) * (FUNNEL + 0.01), (Math.min(f.top, B + 12) + B + 1.6) / 2, f.z + Math.cos(a) * (FUNNEL + 0.01)], [0, a, 0], [0.76, 0.65, 0.5]) }
    // Steam pipes up the front
    for (const x of [-0.42, 0.42]) run('rust', [[x, B + 1.4, f.z - FUNNEL - 0.2], [x, f.top + (i === 3 ? -0.6 : 0.5), f.z - FUNNEL - 0.2]], 0.1, WORN, 8)
    for (const s of [-1, 1]) kit.box('tread', [0.04, 1.1, 0.8], [s * 2.73, B + 0.8, f.z + 0.4], undefined, WORN).box('rust', [0.05, 0.05, 0.3], [s * 2.76, B + 0.85, f.z + 0.1], undefined, RUSTED)
    if (i < 3) kit.ring('rust', FUNNEL + 0.02, 0.07, [0, f.top, f.z], [Math.PI / 2, 0, 0], 40, [0.3, 0.28, 0.27])
    else for (let k = 0; k < 15; k++) { const a = k / 15 * Math.PI * 2, h = 0.3 + random() * 1.1, w = 0.34; kit.shape('plating', bent(2, 2, (u, v) => { const t = a + (u - 0.5) * w * (1 - v * 0.8), r = FUNNEL - 0.03 + v * v * jog(0.02) + v * (0.1 + (k % 3) * 0.16); return [Math.sin(t) * r, f.top + v * h - 0.05, f.z + Math.cos(t) * r] }, [0.16, h / 4]), [0, 0, 0], undefined, [0.62, 0.5, 0.38]) }
  }
  // The rest of the fourth one
  { const { x, z, y, half, yaw } = FALLEN, r = FUNNEL - 0.1, tube = bent(30, 10, (u, v) => { const a = u * Math.PI * 2, dent = 1 - 0.22 * Math.max(0, -Math.cos(a)) * (0.5 + 0.5 * Math.sin(v * 5 + 1)) - 0.03 * Math.sin(a * 5 + v * 9), end = v < 0.02 ? 0.5 * Math.sin(a * 7) * Math.cos(a * 3) : v > 0.98 ? -0.2 : 0; return [Math.sin(a) * r * dent, Math.cos(a) * r * dent - 0.1, (v * 2 - 1) * half + end] }, [Math.PI * 2 * r / 4, half * 2 / 4]); kit.stand(x, y, z, yaw).shape('plating', tube, [0, 0, 0], undefined, [0.7, 0.57, 0.42]); for (let k = 0; k < 6; k++) kit.shape('rust', bent(24, 1, (u, v) => { const a = u * Math.PI * 2, dent = 1.012 - 0.2 * Math.max(0, -Math.cos(a)); return [Math.sin(a) * r * dent, Math.cos(a) * r * dent - 0.1, -half + 1.2 + k * 2.2 + v * 0.1] }, [12, 0.1]), [0, 0, 0], undefined, [0.75, 0.65, 0.5]); for (let k = 0; k < 7; k++) { const a = k * 0.9; kit.strap('rust2', [[Math.sin(a) * r * 0.95, Math.cos(a) * r * 0.9, -half + 0.2], [Math.sin(a) * r * 1.06, Math.cos(a) * r, -half - 0.5], [Math.sin(a) * r * (0.9 + random() * 0.4), Math.cos(a) * r, -half - 0.9 - random() * 0.6]], 0.18 + random() * 0.2, 0.012, [Math.cos(a), -Math.sin(a), 0], WORN, 5) } kit.stand(0, 0, 0) }

  // ---- Boats, and what they hang from
  const { half, beam, deep } = BOAT, hull = (u: number, v: number, inset = 0): V => {
    // `v` stem to stern, `u` one edge round to the other
    const z = v * 2 - 1, full = Math.max(0.02, 1 - Math.abs(z) ** 2.6), a = (u - 0.5) * Math.PI, sheer = 0.26 * z * z, w = beam * full ** 0.72 - inset, s = Math.sin(a), c = Math.cos(a)
    return [w * Math.sign(s) * Math.abs(s) ** 0.7, deep * (1 - Math.abs(c) ** 0.8) * (1 - 0.12 * z * z) + sheer * (1 - Math.abs(c)) + inset + 0.12 * z * z * 0.5, z * half * (1 - 0.05 * (1 - Math.abs(s)))]
  }
  const boat = (at: V, turn: V, n: number) => {
    const put = (skin: Surface, shape: BufferGeometry, tint: V) => kit.shape(skin, shape, at, turn, tint)
    put('shipwhite', bent(14, 18, (u, v) => hull(u, v), [0.7, 1.9]), WHITE); put('teak', bent(12, 16, (u, v) => hull(u, v, 0.035), [1.3, 3.4]), DARK)
    // Planks lap over each other: a line of shadow for each
    for (const u of [0.1, 0.2, 0.3, 0.7, 0.8, 0.9]) put('shipwhite', bent(1, 18, (k, v) => { const p = hull(u + (k - 0.5) * 0.012, v); return [p[0] * 1.012, p[1] - 0.004, p[2] * 1.002] }, [0.02, 1.9]), [0.42, 0.4, 0.36])
    for (const u of [0, 1]) put('teak', bent(1, 18, (k, v) => { const p = hull(u, v); return [p[0] + (k - 0.5) * 0.1, p[1] + 0.02, p[2]] }, [0.05, 3.4]), OAK), put('teak', bent(1, 18, (k, v) => { const p = hull(u, v); return [p[0] * 1.03, p[1] + 0.02 - k * 0.09, p[2]] }, [0.05, 3.4]), DARK)
    for (let i = 0; i < 5; i++) if ((i + n) % 6 !== 1) { const z = -2.3 + i * 1.15, w = beam * (1 - Math.abs(z / half) ** 2.6) ** 0.72; put('teak', bent(1, 1, (u, v) => [(u * 2 - 1) * w, 0.62 + 0.04 * i % 0.05, z + (v - 0.5) * 0.26], [1, 0.12]), WORN) }
    put('teak', bent(1, 12, (k, v) => { const z = v * 2 - 1; return [(k - 0.5) * 0.09, -0.05 + 0.3 * Math.max(0, Math.abs(z) - 0.86) / 0.14 * 2.6, z * half * 1.015] }, [0.05, 3.2]), DARK)
    if (n % 3 === 1) put('canvas', bent(8, 10, (u, v) => { const p = hull(u < 0.5 ? 0 : 1, 0.06 + v * 0.62), w = Math.abs(p[0]) + 0.05; return [(u * 2 - 1) * w, p[1] + 0.05 + 0.2 * (1 - (u * 2 - 1) ** 2) * (0.6 + 0.4 * Math.sin(v * 14)), p[2]] }, [2.4, 5]), [0.5, 0.47, 0.38])
  }
  BOATS.forEach((b, n) => {
    const s = b.side
    // Swung out over the side if that is where its boat is
    const arm = b.state === 'hung' ? -1.2 : 1
    for (const e of [-1, 1]) { const z = b.z + e * DAVIT.apart, top = B + DAVIT.high; kit.cord('rust', [[s * DAVIT.x, B, z], [s * DAVIT.x, B + 2.4, z], [s * (DAVIT.x - 0.08 * arm), B + 3.2, z], [s * (DAVIT.x - 0.5 * arm), top - 0.08, z], [s * (DAVIT.x - 1.1 * arm), top - 0.2, z]], 0.075, WHITE, 9); kit.rod('rust', [0.12, 0.17, 0.5], [s * DAVIT.x, B + 0.25, z], undefined, 10, WORN).ring('rust', 0.1, 0.03, [s * (DAVIT.x - 1.1 * arm), top - 0.34, z], [0, Math.PI / 2, 0], 12, WORN) }
    kit.between('rust', [s * (DAVIT.x - 0.45 * arm), B + DAVIT.high - 0.08, b.z - DAVIT.apart], [s * (DAVIT.x - 0.45 * arm), B + DAVIT.high - 0.08, b.z + DAVIT.apart], 0.014, 5, undefined, WORN)
    const fall = (x: number, y0: number, z: number, y1: number) => { for (const o of [-0.045, 0.045]) kit.between('canvas', [x + o, y0, z], [x + o + (y0 - y1) * LEAN.x, y1, z + (y0 - y1) * LEAN.z], 0.013, 5, undefined, HEMP); kit.box('mahogany', [0.12, 0.2, 0.1], [x + (y0 - y1) * LEAN.x, y1 - 0.05, z + (y0 - y1) * LEAN.z], undefined, DARK) }
    if (b.state === 'in') { boat([s * 8.35, B + 0.42, b.z], [0, jog(0.02), s * 0.04], n); for (const e of [-1, 1]) { kit.box('teak', [1.5, 0.4, 0.14], [s * 8.35, B + 0.2, b.z + e * 1.9], undefined, DARK); fall(s * (DAVIT.x - 1.1), B + DAVIT.high - 0.3, b.z + e * DAVIT.apart, B + 1.5) } }
    else if (b.state === 'hung') { boat([s * 10.9, B - 2.7, b.z + 0.5], [-0.72, 0, s * 0.1], n); fall(s * (DAVIT.x + 1.32), B + DAVIT.high - 0.3, b.z - DAVIT.apart, B - 0.2) }
    else for (const e of [-1, 1]) fall(s * (DAVIT.x - 1.1), B + DAVIT.high - 0.3, b.z + e * DAVIT.apart, B + 1 + (e > 0 ? 0.7 : 0))
  })
  // ---- Cowls
  for (const [i, [x, z, tall]] of COWLS.entries()) {
    const y = deckAt(z), turn = i * 1.3 + (i % 2 ? 2.4 : 0); kit.stand(x, y, z, turn).shape('shipwhite', lathe([[0.4, 0], [0.4, 0.08], [0.3, 0.16], [0.28, tall - 0.3]], 'shipwhite', 16), [0, 0, 0], undefined, WHITE).ring('rust', 0.3, 0.025, [0, tall - 0.34, 0], [Math.PI / 2, 0, 0], 18, WORN)
    const mouth = (r: number) => bent(16, 7, (u, v) => { const a = u * Math.PI * 2, bend = Math.min(1, v * 1.35) * Math.PI / 2, w = 0.28 + (r - 0.28) * v ** 1.7, cz = 0.42 * (1 - Math.cos(bend)) + Math.max(0, v - 0.74) * 0.6, cy = tall - 0.3 + 0.62 * Math.sin(bend), px = Math.cos(a) * w, q = Math.sin(a) * w; return [px, cy + q * Math.sin(bend), cz + q * Math.cos(bend)] }, [0.6, 0.35]); kit.shape(i % 3 ? 'shipwhite' : 'rust', mouth(0.55), [0, 0, 0], undefined, i % 3 ? WHITE : WORN).shape('rust', mouth(0.53), [0, 0, 0.012], undefined, [0.6, 0.24, 0.17])
  }
  kit.stand(0, 0, 0) // Or every mast, wire and rope she has goes up wherever the last cowl was
  // ---- Masts, wires and rope
  for (const m of MASTS) { kit.rod('teak', [0.13, 0.27, m.top - A], [0, (m.top + A) / 2, m.z], undefined, 14, [0.72, 0.6, 0.44]).ring('rust', 0.29, 0.04, [0, A + 0.1, m.z], [Math.PI / 2, 0, 0], 18, WORN); for (const y of [24, 30, 36]) kit.ring('rust', 0.27 - (y - A) * 0.005, 0.02, [0, y, m.z], [Math.PI / 2, 0, 0], 14, WORN); if (m.nest) { kit.rod('teak', [0.98, 0.88, 0.1], [0, m.nest - 0.05, m.z], undefined, 18, WORN).shape('plating', lathe([[0.9, 0], [0.94, 0.5], [0.96, 1]], 'plating', 18), [0, m.nest, m.z], undefined, WHITE).shape('plating', lathe([[0.94, 1], [0.92, 0.5], [0.88, 0]], 'plating', 18), [0, m.nest, m.z], undefined, WORN).ring('rust', 0.95, 0.03, [0, m.nest + 1, m.z], [Math.PI / 2, 0, 0], 22, WORN); kit.rod('brass', [0.05, 0.19, 0.26], [0, m.nest + 1.3, m.z - 0.36], undefined, 12, BRASS) } }
  for (const w of WIRES) { const n = w.sag ? 9 : 1, at = (t: number): V => [w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t - w.sag * 4 * t * (1 - t), w.a[2] + (w.b[2] - w.a[2]) * t]; for (let i = 0; i < n; i++) kit.between('metal', at(i / n), at((i + 1) / n), w.r, 5, undefined, [0.36, 0.33, 0.3]); if (w.r < 0.03) kit.between('rust', at(0.94), at(0.985), 0.045, 6, 0.03, WORN) }
  // Ratlines up the shrouds
  for (const m of MASTS) for (const s of [-1, 1]) for (let i = 1; i < 24; i++) { const t = 1 - i * 0.033, p = (e: number): V => [s * (wide(m.z + e) - 0.3) * t, m.top - 8 + (A + 1 - m.top + 8) * t, m.z + e * 1.6 * t]; if (random() > 0.12) kit.cord('canvas', [p(-1.4), [(p(-1.4)[0] + p(1.4)[0]) / 2, p(0)[1] - 0.05, m.z], p(1.4)], 0.009, HEMP, 4) }
  for (const r of ROPES) { const n = Math.max(3, Math.round((r.high - r.low) / 1.5)), at = (t: number): V => { const d = (r.high - r.low) * t; return [r.x + d * LEAN.x + (t > 0 && t < 1 ? jog(0.03) : 0), r.high - d, r.z + d * LEAN.z + (t > 0 && t < 1 ? jog(0.03) : 0)] }, line = Array.from({ length: n + 1 }, (_, i) => at(i / n)); kit.cord('canvas', line, r.r, HEMP, 7); const [x, y, z] = line[n]; kit.ball('canvas', r.r * 2.1, [x, y + 0.3, z], 7, HEMP); for (let i = 0; i < 7; i++) { const a = i * 0.9; kit.cord('canvas', [[x, y, z], [x + Math.sin(a) * 0.04, y - 0.09, z + Math.cos(a) * 0.04], [x + Math.sin(a) * 0.075, y - 0.2 - random() * 0.12, z + Math.cos(a) * 0.075]], 0.008, HEMP, 3) } }
  // Weed on the ropes and the wires, wherever the sea has been
  const weed = (x: number, y: number, z: number, long: number, n = 5) => { for (let i = 0; i < n; i++) { const a = random() * 7, d = random() * 0.09, l = long * (0.5 + random() * 0.5), w = 0.03 + random() * 0.05; kit.strap('weed', [[x + Math.sin(a) * d, y, z + Math.cos(a) * d], [x + Math.sin(a) * (d + 0.03) + l * 0.5 * LEAN.x + jog(0.05), y - l * 0.5, z + Math.cos(a) * (d + 0.03) + l * 0.5 * LEAN.z + jog(0.05)], [x + Math.sin(a) * d + l * LEAN.x + jog(0.1), y - l, z + Math.cos(a) * d + l * LEAN.z + jog(0.1)]], w, 0.004, [Math.cos(a), 0, -Math.sin(a)], KELP, 5) } }
  for (let i = 0; i < 44; i++) { const s = random() < 0.5 ? -1 : 1; weed(s * (WELL.x - 0.04), C - 0.42, WELL.z0 + random() * 5.4, 0.5 + random() * 1.3, 4) } for (let i = 0; i < 26; i++) weed(-WELL.x + random() * WELL.x * 2, C - 0.44, random() < 0.5 ? WELL.z0 : WELL.z1, 0.5 + random() * 1.2, 4)
  for (let i = 0; i < 30; i++) { const s = random() < 0.5 ? -1 : 1; weed(s * STAIR.outer, DD + 2.1 + (random() < 0.4 ? 2.2 : 0), STAIR.back + random() * 3.4, 0.4 + random() * 1, 4) } for (const g of GRATINGS) for (let i = 0; i < (g.x1 - g.x0 + g.z1 - g.z0) / 1.7; i++) weed(g.x0 + random() * (g.x1 - g.x0), g.y - 0.02, g.z0 + random() * (g.z1 - g.z0), 0.4 + random() * 1.3, 3)
  for (let i = 0; i < 22; i++) { const s = random() < 0.5 ? -1 : 1, z = -40 + random() * 80; weed(s * 9.86, A + 1, z, 0.4 + random() * 0.8, 4) } for (let i = 0; i < 26; i++) { const s = random() < 0.5 ? -1 : 1, z = 44 + random() * 13; weed(s * (wide(z) - 0.12), A + 1.1, z, 0.4 + random() * 0.9, 4) }

  // ---- Fore and aft: windlass, chain, capstans, bollards
  kit.stand(WINDLASS.x, A, WINDLASS.z); for (const s of [-1, 1]) { kit.box('rust', [0.18, 1.15, 1], [s * 0.7, 0.57, 0], undefined, WORN).rod('rust', [0.36, 0.36, 0.4], [s * 1.15, 0.62, 0], [0, 0, Math.PI / 2], 18, WORN).rod('rust', [0.5, 0.5, 0.07], [s * 0.92, 0.62, 0], [0, 0, Math.PI / 2], 20, RUSTED).rod('rust', [0.5, 0.5, 0.07], [s * 1.38, 0.62, 0], [0, 0, Math.PI / 2], 20, RUSTED) } kit.rod('rust', [0.12, 0.12, 2.9], [0, 0.62, 0], [0, 0, Math.PI / 2], 12, WORN).box('boiler', [1.2, 0.5, 0.8], [0, 0.25, 0], undefined, WORN).ring('rust', 0.4, 0.06, [0, 0.62, 0.1], [0, Math.PI / 2, 0], 22, WORN).stand(0, 0, 0)
  const links = (line: readonly V[], r: number) => { for (let j = 0; j < line.length - 1; j++) { const [a, b] = [line[j], line[j + 1]], long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.round(long / (r * 2.7)), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), up = Math.asin((b[1] - a[1]) / long); for (let i = 0; i < n; i++) { const t = i / n; kit.ring('rust', r, r * 0.3, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], [i % 2 ? Math.PI / 2 - up : 0, yaw + (i % 2 ? 0 : Math.PI / 2), 0], 9, WORN) } } }
  for (const s of [-1, 1]) { links([[s * 1.15, A + 1, -58.1], [s * 1.2, A + 0.12, -59.4], [s * 1, A + 0.12, -61.8], [s * 0.9, A - 0.05, -62.6]], 0.11); kit.ring('rust', 0.24, 0.07, [s * 0.9, A + 0.05, -62.6], [Math.PI / 2, 0, 0], 16, WORN); links([[s * 1.15, A + 0.9, -57.9], [s * 1.1, A + 0.1, -57], [s * 1.6, A + 0.1, -56], [s * 0.9, A + 0.1, -55.2]], 0.11) }
  for (const [x, z] of CAPSTANS) kit.shape('rust', lathe([[0.44, 0], [0.44, 0.1], [0.3, 0.18], [0.24, 0.5], [0.32, 0.78], [0.42, 0.84], [0.42, 0.98], [0, 1.02]], 'rust', 18), [x, A, z], undefined, WORN)
  for (const [x, z] of [[-5.4, -50.5], [5.4, -50.5], [-2.6, -60.4], [2.6, -60.4], [-7.2, 48.6], [7.6, 49], [-3.4, 56.4], [3.4, 56.4]]) for (const e of [-0.3, 0.3]) kit.shape('rust', lathe([[0.17, 0], [0.13, 0.06], [0.13, 0.42], [0.18, 0.46], [0.17, 0.54], [0, 0.56]], 'rust', 12), [x, A, z + e], undefined, WORN)
  // Beams under the boat deck, along both promenades, and what holds them up
  for (const z of STANCHIONS) for (const s of [-1, 1]) { kit.rod('shipwhite', [0.06, 0.07, HIGH], [s * 9.86, A + HIGH / 2, z], undefined, 10, WHITE); kit.box('shipwhite', [1.75, 0.16, 0.1], [s * 9, A + HIGH - 0.08, z], undefined, WHITE); kit.cord('rust', [[s * 9.84, A + HIGH - 0.8, z], [s * 9.68, A + HIGH - 0.32, z], [s * 9.2, A + HIGH - 0.12, z]], 0.02, WHITE, 5) }
  for (const l of LADDERWAYS) for (const s of [-1, 1]) kit.strap('tread', [[l.x + s * 0.76, A + 0.1, l.foot], [l.x + s * 0.76, (A + B) / 2, (l.foot + l.head) / 2], [l.x + s * 0.76, B - 0.08, l.head]], 0.26, 0.02, [0, 1, 0], WORN, 3)
  // Portholes, in rows, and rust running down from every one
  for (const s of [-1, 1]) for (const [y, step, off] of [[C + 1.75, 2.35, 0], [DD + 2.2, 2.9, 0.7]] as const) for (let z = -41 + off; z < 42; z += step) kit.rod('brass', [0.24, 0.27, 0.07], [s * 10.12, y, z], [0, 0, -s * Math.PI / 2], 14, WORN)
  for (const p of [...Array(40)].map((_, i) => i)) { const s = p % 2 ? 1 : -1, z = -40 + p * 2.05; kit.box('rust', [0.012, 0.6 + random() * 1.5, 0.05 + random() * 0.09], [s * 10.1, 13.4 - random() * 2.6, z + jog(0.7)], undefined, RUSTED) }

  // And from inside: a brass rim, four dogs to screw it down, and the night
  for (const [i, p] of PORTHOLES.entries()) { kit.stand(p.s * 9.6, p.y, p.z, -p.s * Math.PI / 2).shape('brass', lathe([[0.285, 0], [0.27, 0.045], [0.24, 0.06], [0.205, 0.05], [0.2, 0.012]], 'brass', 20), [0, 0, 0], [Math.PI / 2, 0, 0], BRASS).shape('plain', lathe([[0.21, 0.008], [0, 0.008]], 'plain', 14), [0, 0, 0], [Math.PI / 2, 0, 0], [0.012, 0.014, 0.016]); for (let k = 0; k < 4; k++) { if ((i + k) % 7 === 0) continue; const a = k * Math.PI / 2 + 0.7; kit.rod('brass', [0.016, 0.022, 0.07], [Math.sin(a) * 0.25, Math.cos(a) * 0.25, 0.07], [Math.PI / 2, 0, 0], 6, BRASS) } }
  kit.stand(0, 0, 0)
  // ---- The bridge
  { const { x, z } = HELM, y = B; kit.rod('mahogany', [0.13, 0.2, 0.95], [x, y + 0.48, z + 0.16], undefined, 12, OAK).box('mahogany', [0.5, 0.14, 0.5], [x, y + 0.07, z + 0.16], undefined, DARK).rod('brass', [0.09, 0.09, 0.36], [x, y + 0.95, z + 0.05], [Math.PI / 2, 0, 0], 12, BRASS)
    kit.stand(x, y + 0.95, z - 0.12, 0).ring('mahogany', 0.45, 0.036, [0, 0, 0], undefined, 30, OAK).ring('brass', 0.45, 0.02, [0, 0, 0.03], undefined, 30, BRASS).ring('mahogany', 0.14, 0.05, [0, 0, 0], undefined, 16, DARK); for (let i = 0; i < 8; i++) { if (i === 5) continue; const a = i * Math.PI / 4 + 0.2; kit.shape('mahogany', lathe([[0.016, 0.1], [0.03, 0.2], [0.018, 0.3], [0.026, 0.42], [0.018, 0.48], [0.028, 0.56], [0.014, 0.66], [0, 0.67]], 'mahogany', 7), [0, 0, 0], [0, 0, a], OAK) } kit.stand(0, 0, 0)
    for (const [i, tx] of TELEGRAPHS.entries()) { kit.shape('brass', lathe([[0.2, 0], [0.2, 0.05], [0.09, 0.12], [0.065, 0.3], [0.07, 0.72], [0.1, 0.82]], 'brass', 14), [tx, y, -41.4], undefined, BRASS).rod('brass', [0.21, 0.21, 0.16], [tx, y + 1, -41.4], [0, 0, Math.PI / 2], 22, BRASS).rod('shipwhite', [0.17, 0.17, 0.17], [tx, y + 1, -41.4], [0, 0, Math.PI / 2], 20, WHITE).between('brass', [tx + 0.12, y + 1, -41.4], [tx + 0.12, y + 1.3, -41.2 - i * 0.3], 0.016, 6, undefined, BRASS).ball('mahogany', 0.035, [tx + 0.12, y + 1.32, -41.2 - i * 0.3], 8, DARK) }
    kit.shape('mahogany', lathe([[0.26, 0], [0.26, 0.08], [0.2, 0.12], [0.2, 0.86], [0.25, 0.9]], 'mahogany', 10), [0, y, -41.9], undefined, OAK).shape('brass', lathe([[0.25, 0.9], [0.24, 1], [0.18, 1.14], [0.06, 1.24], [0, 1.25]], 'brass', 16), [0, y, -41.9], undefined, BRASS); for (const s of [-1, 1]) kit.ball('rust', 0.1, [s * 0.34, y + 0.92, -41.9], 12, [0.5, 0.2, 0.14]).between('brass', [s * 0.2, y + 0.92, -41.9], [s * 0.3, y + 0.92, -41.9], 0.02, 6, undefined, BRASS)
    kit.box('oak', [9.8, 0.05, 0.36], [0, y + 0.98, -42.8], undefined, OAK) }

  // ---- Chimney pieces
  for (const h of HEARTHS) {
    const w = h.wide, s: Surface = h.wide > 2.5 ? 'marble' : 'mahogany', tint: V = s === 'marble' ? [0.8, 0.76, 0.68] : OAK; kit.stand(h.x, h.y, h.z, h.yaw)
    for (const e of [-1, 1]) kit.box(s, [0.36, 1.02, 0.26], [e * (w / 2 - 0.2), 0.51, 0.13], undefined, tint).box(s, [0.42, 0.14, 0.32], [e * (w / 2 - 0.2), 0.07, 0.15], undefined, tint).box(s, [0.2, 0.66, 0.03], [e * (w / 2 - 0.2), 0.55, 0.27], undefined, DARK).shape(s, lathe([[0.05, 0], [0.09, 0.05], [0.05, 0.1], [0.07, 0.3], [0.03, 0.34], [0, 0.35]], s, 9), [e * (w / 2 - 0.2), 0.72, 0.29], undefined, tint)
    kit.box(s, [w - 0.04, 0.2, 0.28], [0, 1.1, 0.14], undefined, tint).box(s, [w + 0.12, 0.06, 0.4], [0, 1.23, 0.19], undefined, tint).box('brass', [w - 0.76, 0.05, 0.02], [0, 0.99, 0.2], undefined, BRASS)
    kit.box('plain', [w - 0.76, 1, 0.02], [0, 0.5, 0.012], undefined, BLACK); for (let i = 0; i < 9; i++) kit.between('rust', [(i / 8 - 0.5) * (w - 1.1), 0.06, 0.2], [(i / 8 - 0.5) * (w - 1.1), 0.34 + (i % 2) * 0.03, 0.24], 0.012, 5, undefined, WORN); for (const y of [0.1, 0.3]) kit.between('rust', [-(w - 1.1) / 2, y, 0.21], [(w - 1.1) / 2, y, 0.21], 0.014, 5, undefined, WORN); kit.box('marble', [w + 0.2, 0.03, 0.62], [0, 0.015, 0.31], undefined, [0.6, 0.57, 0.52]); for (let i = 0; i < 9; i++) kit.ball('plain', 0.05 + random() * 0.04, [jog(w - 1.2), 0.12 + random() * 0.08, 0.1 + jog(0.1)], 5, BLACK)
  }
  kit.stand(0, 0, 0)

  // ---- The gramophone. Nobody has wound it since 1912. It is still going.
  kit.stand(-3.9, A + 0.746, 18.5, 2.2).box('mahogany', [0.37, 0.15, 0.37], [0, 0.085, 0], undefined, OAK).box('mahogany', [0.42, 0.025, 0.42], [0, 0.013, 0], undefined, DARK).box('mahogany', [0.41, 0.02, 0.41], [0, 0.168, 0], undefined, DARK)
  kit.rod('brass', [0.148, 0.148, 0.012], [0, 0.186, 0.01], undefined, 26, BRASS).rod('plain', [0.142, 0.142, 0.006], [0, 0.195, 0.01], [0.012, 0, 0.008], 26, BLACK).rod('damask', [0.048, 0.048, 0.007], [0, 0.196, 0.01], undefined, 14, [0.6, 0.2, 0.14])
  kit.shape('brass', lathe([[0.016, 0], [0.02, 0.1], [0.032, 0.22], [0.058, 0.34], [0.11, 0.45], [0.19, 0.53], [0.262, 0.565], [0.27, 0.56], [0.19, 0.518], [0.105, 0.43], [0.05, 0.33]], 'brass', 22), [0, 0.27, -0.2], [0.72, 0, 0.05], BRASS)
  kit.between('brass', [0, 0.17, -0.2], [0, 0.29, -0.2], 0.018, 9, undefined, BRASS).cord('brass', [[0, 0.27, -0.2], [0.09, 0.27, -0.16], [0.13, 0.25, -0.04], [0.095, 0.215, 0.03]], 0.011, BRASS, 7).rod('brass', [0.024, 0.024, 0.014], [0.092, 0.209, 0.032], [Math.PI / 2, 0, 0], 12, BRASS)
  kit.between('rust', [0.185, 0.09, 0.05], [0.25, 0.09, 0.05], 0.008, 6, undefined, WORN).between('rust', [0.25, 0.09, 0.05], [0.25, 0.02, 0.09], 0.008, 6, undefined, WORN).ball('mahogany', 0.017, [0.268, 0.02, 0.09], 8, OAK); kit.stand(0, 0, 0)

  // ---- Pianos
  for (const [n, p] of PIANOS.entries()) {
    // Its outline from above: straight up the bass side, round the tail, and in and out again to the treble
    const side = [[-0.74, -0.86], [-0.74, 0.7], [-0.7, 0.98], [-0.52, 1.16], [-0.28, 1.2], [-0.06, 1.1], [0.1, 0.86], [0.2, 0.56], [0.4, 0.26], [0.64, 0.08], [0.74, -0.12], [0.74, -0.86]] as const, tint: V = [0.24, 0.17, 0.13]
    const lid = (y: number, up: boolean) => { const pos: number[] = [], uv: number[] = [], index: number[] = []; for (const [x, z] of side) { pos.push(x, y, z); uv.push(x / 1.6, z / 1.6) } for (let i = 1; i < side.length - 1; i++) index.push(...(up ? [0, i, i + 1] : [0, i + 1, i])); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); g.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); g.setIndex(index); g.computeVertexNormals(); return g }
    kit.stand(p.x, p.y, p.z, p.yaw)
    for (let i = 0; i < side.length - 1; i++) { const [a, b] = [side[i], side[i + 1]], long = Math.hypot(b[0] - a[0], b[1] - a[1]); kit.box('mahogany', [0.045, 0.34, long + 0.02], [(a[0] + b[0]) / 2, 0.8, (a[1] + b[1]) / 2], [0, Math.atan2(b[0] - a[0], b[1] - a[1]), 0], tint) }
    kit.shape('mahogany', lid(0.65, false), [0, 0, 0], undefined, tint).shape('brass', lid(0.84, true), [0, 0, 0], undefined, [0.5, 0.42, 0.26])
    // The lid, propped up; the strings under it, half of them sprung
    kit.shape('mahogany', lid(0, true), [-0.0, 0.98, 0], [0, 0, 0.0], tint); if (!n) { const open = 0.62; kit.shape('mahogany', lid(0, true), [-0.74 + 0.74 * Math.cos(open), 0.99 + 0.74 * Math.sin(open), 0], [0, 0, open], tint).shape('mahogany', lid(0, false), [-0.74 + 0.74 * Math.cos(open), 0.965 + 0.74 * Math.sin(open), 0], [0, 0, open], tint).between('mahogany', [0.6, 0.97, 0.05], [0.52, 1.72, 0.05], 0.014, 5, undefined, DARK) }
    kit.box('mahogany', [1.46, 0.1, 0.3], [0, 0.68, -1], undefined, tint).box('mahogany', [0.09, 0.2, 0.32], [-0.7, 0.78, -1], undefined, tint).box('mahogany', [0.09, 0.2, 0.32], [0.7, 0.78, -1], undefined, tint)
    for (let i = 0; i < 36; i++) { if ((i * 7 + n) % 11 === 0) continue; const x = -0.63 + i * 0.036, low = (i * 5) % 13 === 0 ? 0.014 : 0; kit.box('bone', [0.033, 0.018, 0.145], [x, 0.752 - low, -1.05], [low ? 0.1 : 0, 0, 0], [0.8, 0.74, 0.6]); if (![2, 6].includes(i % 7)) kit.box('plain', [0.018, 0.02, 0.09], [x + 0.018, 0.768 - (i % 9 === 4 ? 0.012 : 0), -1.02], undefined, BLACK) }
    for (const [x, z] of [[-0.6, -0.8], [0.6, -0.8], [-0.2, 0.9]]) kit.shape('mahogany', lathe([[0.03, 0], [0.05, 0.05], [0.035, 0.12], [0.05, 0.3], [0.08, 0.46], [0.06, 0.52], [0.09, 0.6], [0.09, 0.66]], 'mahogany', 9), [x, 0, z], undefined, tint)
    kit.box('mahogany', [0.12, 0.5, 0.05], [0, 0.35, -0.5], undefined, tint).box('mahogany', [0.3, 0.06, 0.08], [0, 0.1, -0.5], undefined, tint); for (const x of [-0.08, 0, 0.08]) kit.box('brass', [0.03, 0.015, 0.14], [x, 0.09, -0.58], undefined, BRASS); kit.box('mahogany', [0.72, 0.03, 0.34], [0.1, 0.46, -1.62], [0, 0.2, 0], tint); for (const [x, z] of [[-0.22, -1.7], [0.4, -1.56], [-0.18, -1.5], [0.36, -1.76]]) kit.between('mahogany', [x, 0, z], [x, 0.45, z], 0.022, 6, undefined, tint)
    for (let i = 0; i < 6; i++) kit.cord('brass', [[-0.5 + i * 0.2, 0.86, -0.3], [-0.4 + i * 0.2 + jog(0.2), 1.05 + random() * 0.2, 0.1 + jog(0.3)], [-0.3 + i * 0.16 + jog(0.4), 0.95 + random() * 0.3, 0.4 + jog(0.3)]], 0.0022, BRASS, 3)
  }
  kit.stand(0, 0, 0)

  // ---- Four-posters, and what the moths and the sea have left hanging on them
  for (const [n, c] of CANOPIES.entries()) {
    kit.stand(c.x, c.y, c.z, c.yaw); const x = 0.79, z = 1.05, top = 2.3
    for (const i of [-1, 1]) for (const j of [-1, 1]) kit.shape('mahogany', lathe([[0.05, 0], [0.05, 0.5], [0.03, 0.56], [0.055, 0.66], [0.032, 0.8], [0.042, 1.4], [0.026, 1.9], [0.045, 1.96], [0.03, 2.05], [0.03, top]], 'mahogany', 9), [i * x, 0, j * z], undefined, OAK)
    for (const i of [-1, 1]) kit.box('mahogany', [0.06, 0.12, z * 2 + 0.12], [i * x, top, 0], undefined, OAK).box('mahogany', [x * 2 + 0.12, 0.12, 0.06], [0, top, i * z], undefined, OAK)
    kit.shape('velvet', bent(6, 6, (u, v) => [(u * 2 - 1) * x, top - 0.02 - 0.24 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) - 0.03 * Math.sin(u * 13 + n), (v * 2 - 1) * z], [1.3, 1.7]), [0, 0, 0], undefined, [0.5, 0.4, 0.36])
    const drape = (cx: number, cz: number, w: number, along: boolean, long: number) => kit.shape('velvet', bent(12, 7, (u, v) => { const o = (u - 0.5) * w * (1 - v * 0.35), f = Math.sin(u * 22 + n) * 0.045 * (0.5 + v), end = v * long * (1 - 0.16 * Math.abs(Math.sin(u * 9 + cz * 5)) * v); return along ? [cx + f + end * LEAN.x, top - 0.05 - end, cz + o] : [cx + o, top - 0.05 - end, cz + f] }, [w / 0.7, long / 1.2]), [0, 0, 0], undefined, [0.52, 0.42, 0.38])
    drape(-x, -z + 0.3, 0.5, true, 1.9); drape(x, -z + 0.3, 0.5, true, 1.7); if (n % 2) drape(-x, z - 0.28, 0.46, true, 1.5); else drape(x, z - 0.3, 0.5, true, 1.2); for (const i of [-1, 1]) drape(0, i * z, x * 2, false, 0.24); for (const i of [-1, 1]) drape(i * x, 0, z * 2, true, 0.22)
  }
  kit.stand(0, 0, 0)

  // ---- Brackets for the lamps: a back plate, an arm, and a shade with a bite out of it
  for (const [n, s] of SCONCES.entries()) kit.stand(s.x, s.y, s.z, s.yaw).shape('brass', lathe([[0, 0], [0.07, 0.004], [0.075, 0.016], [0.04, 0.024], [0.03, 0.04], [0, 0.044]], 'brass', 12), [0, 0, 0], [Math.PI / 2, 0, 0], BRASS).cord('brass', [[0, 0, 0.03], [0, -0.05, 0.1], [0, -0.03, 0.17], [0, 0.03, 0.19]], 0.011, BRASS, 6).rod('brass', [0.035, 0.018, 0.04], [0, 0.04, 0.19], undefined, 10, BRASS).cord('brass', [[0, 0, 0.03], [0, 0.09, 0.07], [0, 0.12, 0.03], [0, 0.08, 0.02]], 0.007, BRASS, 5).shape('damask', bent(9, 1, (u, v) => { const a = (n % 5 === 2 ? 0.7 : 0.08) + u * (n % 5 === 2 ? 5 : 6.1), r = 0.1 - v * 0.045; return [Math.sin(a) * r, 0.05 + v * 0.14, 0.19 + Math.cos(a) * r] }, [0.2, 0.1]), [0, 0, 0], undefined, [0.9, 0.72, 0.5])
  kit.stand(0, 0, 0)
  // ---- Round the hole in the dining hall floor: what is left of the floor
  { const [x0, x1, z0, z1] = ROOMS.find(r => r.id === 'dining')!.pit!; for (let i = 0; i < 34; i++) { const e = i % 4, t = random(), long = 0.4 + random() * 1.1, x = e < 2 ? x0 + t * (x1 - x0) : e === 2 ? x0 : x1, z = e === 0 ? z0 : e === 1 ? z1 : z0 + t * (z1 - z0), dx = e === 2 ? 1 : e === 3 ? -1 : 0, dz = e === 0 ? 1 : e === 1 ? -1 : 0; const dip = 0.2 + random() * 0.7, deep = long / 2 * Math.cos(dip) - 0.05; /* Still nailed down at one end */ kit.box('plank', [dx ? long : 0.14, 0.03, dz ? long : 0.14], [x + dx * deep, C - 0.03 - long / 2 * Math.sin(dip), z + dz * deep], [dz * dip, 0, -dx * dip], [0.7 + jog(0.2), 0.62, 0.54]) } for (const k of [0.3, 0.72]) kit.box('boiler', [0.14, 0.3, z1 - z0 + 0.2], [x0 + (x1 - x0) * k, C - 0.3, (z0 + z1) / 2], [k > 0.5 ? 0.12 : 0, 0, 0], WORN)
    for (let i = 0; i < 12; i++) kit.box('plank', [0.14, 0.03, 0.8 + random()], [x0 + random() * (x1 - x0), DD + 0.018 + (i % 3) * 0.028, z0 + random() * (z1 - z0)], [0, random() * 6, 0], WORN) }

  return kit.build()
}
