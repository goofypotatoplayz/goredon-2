import { BufferAttribute, BufferGeometry, CapsuleGeometry, ConeGeometry, Euler, MathUtils, Matrix4, Shape, ShapeGeometry, SphereGeometry, Vector3 } from 'three'
import { dice } from './cargoTextures'
import { Joiner, type Surface } from './mallLook'

/**
 * MR. PEANUT, twice. Once in fibreglass, in the middle of the mall, where he has been waving since it opened. And once as
 * whatever was inside the other one. Both are built from the same shell. Everything faces +Z, in real metres.
 */
type V = readonly [number, number, number]
export type Parts = { skin: Surface; shape: BufferGeometry }[]
const STEEL: V = [1, 1, 1], BLACK: V = [0.03, 0.029, 0.027], TOOTH: V = [0.62, 0.52, 0.31]
/** How red something is says how much of it is wet: all of it, a good deal of it, a little of it */
const SOAKED: V = [0.9, 0.24, 0.24], WET: V = [0.85, 0.36, 0.36], SPLASHED: V = [0.85, 0.48, 0.48]

/** Half the width of the peanut at a height, 0 at the bottom of him and 1 at the top: two bulges and a waist */
export const girth = (t: number) => {
  const low = Math.sqrt(Math.max(0, 1 - ((t - 0.29) / 0.29) ** 2)) * 1.02, high = Math.sqrt(Math.max(0, 1 - ((t - 0.74) / 0.262) ** 2)) * 0.86
  return Math.cbrt(low ** 3 + high ** 3 + (t > 0.3 && t < 0.72 ? 0.34 * Math.sin((t - 0.3) / 0.42 * Math.PI) ** 2 : 0))
}
/** The same ridges the picture of the shell has, so what sticks out is what is painted to */
const ridge = (u: number, v: number) => { let h = 0; for (let i = -1; i <= 14; i++) { const d = u - ((i + 0.5) / 14 + 0.012 * Math.sin(Math.PI * 6 * v + i * 2.1) + 0.006 * Math.sin(Math.PI * 14 * v + i)); if (Math.abs(d) < 0.06) h = Math.max(h, Math.exp(-((d / 0.017) ** 2))) } return h }
interface Shell {
  tall: number; wide: number; bottom: number; cols: number; rows: number; thick: number
  /** How far inside a hole a place is, in metres: round him from the front, and up. Below nothing is still there. */
  gone: (angle: number, y: number, r: number) => number
  /** How the paint is, there */
  colour: (angle: number, y: number) => V
  /** How far from an edge anybody could still see the inside of it */
  lining: number
}
function shell({ tall, wide, bottom, cols, rows, thick, gone, colour, lining }: Shell): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], paint: number[] = [], index: number[] = [], cell = Math.PI * 2 * wide / cols, spots: { a: number; t: number }[][] = []
  const round = (a: number) => MathUtils.euclideanModulo(a + Math.PI, Math.PI * 2) - Math.PI, radius = (a: number, t: number) => girth(t) * wide * (1 + ridge(a / (Math.PI * 2) + 0.5, 1 - t) * 0.035 + Math.sin(a * 2 + t * 5) * 0.012 + Math.sin(a * 3 - t * 9) * 0.01), miss = (a: number, t: number) => gone(round(a), bottom + t * tall, girth(t) * wide)
  // Corners near the edge of a hole are pulled on to it, so it breaks along a line and not along the grid
  for (let j = 0; j <= rows; j++) { const row: { a: number; t: number }[] = []; for (let i = 0; i <= cols; i++) { let a = (i / cols) * Math.PI * 2 - Math.PI, t = 0.0025 + j / rows * 0.995; for (let k = 0; k < 2; k++) { const d = miss(a, t), r = Math.max(0.02, girth(t) * wide); if (Math.abs(d) > cell * 0.75 || i === 0 || i === cols) break; const e = 0.004, da = (miss(a + e / r, t) - miss(a - e / r, t)) / (2 * e), dt = (miss(a, t + e / tall) - miss(a, t - e / tall)) / (2 * e), g = da * da + dt * dt; if (g < 0.05) break; a -= d * da / g / r; t = MathUtils.clamp(t - d * dt / g / tall, 0.0025, 0.9975) } row.push({ a, t }) } spots.push(row) }
  const put = (a: number, t: number, off: number, c: V) => { const r = Math.max(0.0005, radius(a, t) - off); pos.push(Math.sin(a) * r, bottom + t * tall, Math.cos(a) * r); uv.push(a / (Math.PI * 2) + 0.5, t); paint.push(...c); return pos.length / 3 - 1 }
  for (const row of spots) for (const { a, t } of row) put(a, t, 0, colour(round(a), bottom + t * tall))
  const at = (i: number, j: number) => j * (cols + 1) + i, kept: boolean[][] = [], deep: number[][] = []
  for (let j = 0; j < rows; j++) { kept.push([]); deep.push([]); for (let i = 0; i < cols; i++) { const c = [spots[j][i], spots[j][i + 1], spots[j + 1][i], spots[j + 1][i + 1]], d = miss(c.reduce((s, p) => s + p.a, 0) / 4, c.reduce((s, p) => s + p.t, 0) / 4); kept[j].push(d <= 0); deep[j].push(d); if (d <= 0) index.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1)) } }
  // What it is like on the other side: bare fibreglass, which never sees any light
  const inner = new Map<number, number>(), INSIDE: V = [0.34, 0.31, 0.26], RAW: V = [1.25, 1.22, 1.15], lined = (i: number, j: number) => { const k = at(i, j), known = inner.get(k); if (known !== undefined) return known; const { a, t } = spots[j][i], n = put(a, t, thick, INSIDE); inner.set(k, n); return n }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (!kept[j][i]) continue
    if (deep[j][i] > -lining) index.push(lined(i, j), lined(i + 1, j + 1), lined(i + 1, j), lined(i, j), lined(i, j + 1), lined(i + 1, j + 1))
    for (const [ni, nj, p, q] of [[i - 1, j, [i, j + 1], [i, j]], [i + 1, j, [i + 1, j], [i + 1, j + 1]], [i, j - 1, [i, j], [i + 1, j]], [i, j + 1, [i + 1, j + 1], [i, j + 1]]] as const) {
      if (nj < 0 || nj >= rows || kept[nj][(ni + cols) % cols]) continue
      const e = spots[p[1]][p[0]], f = spots[q[1]][q[0]], a = put(e.a, e.t, 0, RAW), b = put(f.a, f.t, 0, RAW), c = put(e.a, e.t, thick, RAW), d = put(f.a, f.t, thick, RAW); index.push(a, c, b, b, c, d)
    }
  }
  const out = new BufferGeometry(); for (const [name, data, n] of [['position', pos, 3], ['uv', uv, 2], ['color', paint, 3]] as const) out.setAttribute(name, new BufferAttribute(Float32Array.from(data), n))
  out.setIndex(index); out.computeVertexNormals()
  // No seam up his back
  const n = out.getAttribute('normal'); for (let j = 0; j <= rows; j++) { const a = at(0, j), b = at(cols, j), m = new Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z) }
  return out
}
/** Rough at the edges, the way fibreglass goes */
const ragged = (round: number, seed: number) => 1 + 0.17 * Math.sin(round * 3 + seed) + 0.12 * Math.sin(round * 7 + seed * 2.3) + 0.07 * Math.sin(round * 13 + seed * 3.7) + 0.04 * Math.sin(round * 29 + seed)
const hole = (a: number, y: number, r: number, [at, up, size, tall = 1]: readonly [number, number, number, number?], seed: number, rough = 1) => { const dx = (a - at) * r, dy = (y - up) / tall; return size * (1 + (ragged(Math.atan2(dy, dx), seed) - 1) * rough) - Math.hypot(dx, dy) }
/** Adds a shape that already knows its own colours */
const own = (parts: Parts, skin: Surface, shape: BufferGeometry) => { parts.push({ skin, shape }); return parts }
/** Splashes it about: `how` says how wet each place is, 0 to 1 */
function bleed(parts: Parts, how: (x: number, y: number, z: number) => number) { for (const { skin, shape } of parts) { if (skin === 'plain' || skin === 'enamel') continue; const at = shape.getAttribute('position'), colour = shape.getAttribute('color'); for (let i = 0; i < at.count; i++) { const wet = MathUtils.clamp(how(at.getX(i), at.getY(i), at.getZ(i)), 0, 1); if (wet > 0) { colour.setY(i, colour.getY(i) * (1 - wet)); colour.setZ(i, colour.getZ(i) * (1 - wet)) } } } return parts }
/** A toothed wheel */
function cog(kit: Joiner, skin: Surface, r: number, thick: number, teeth: number, at: V, turn: V, tint: V = STEEL) {
  const shape = new Shape(); for (let i = 0; i < teeth * 4; i++) { const a = i / (teeth * 4) * Math.PI * 2, k = i % 4 < 2 ? r : r * 0.84; if (i) shape.lineTo(Math.cos(a) * k, Math.sin(a) * k); else shape.moveTo(k, 0) }
  const face = new ShapeGeometry(shape), uv = face.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.6, uv.getY(i) / 0.6)
  const back = face.clone(); face.translate(0, 0, thick / 2); back.rotateY(Math.PI); back.translate(0, 0, -thick / 2)
  kit.shape(skin, face, at, turn, tint); kit.shape(skin, back, at, turn, tint); return kit.rod(skin, [r * 0.86, r * 0.86, thick * 0.98], at, new Euler().setFromRotationMatrix(new Matrix4().makeRotationFromEuler(new Euler(...turn)).multiply(new Matrix4().makeRotationX(Math.PI / 2))).toArray().slice(0, 3) as unknown as V, teeth, tint)
}
const bolt = (kit: Joiner, at: V, turn: V = [Math.PI / 2, 0, 0], r = 0.009) => kit.rod('rust', [r, r, 0.012], at, turn, 6, 0.75)
/** The hat he wore behind the counter: folded paper once, a boat upside down */
function cap(long: number, wide: number, tall: number, crushed: number): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [], N = 28, rows = 5
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, t = j / rows, slim = 1 - t * 0.55, dent = crushed * Math.sin(a * 2 + 1) * t; pos.push(Math.sin(a) * long * (1 - t * 0.06), t * tall * (1 + 0.24 * Math.abs(Math.sin(a)) ** 2) + dent * tall, Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 1.25 * wide * slim); uv.push(i / N * 1.2, t * 0.3); if (i < N && j < rows) { const n = j * (N + 1) + i; index.push(n, n + 1, n + N + 2, n, n + N + 2, n + N + 1) } }
  // The fold along the top, pushed in
  const top = rows * (N + 1); for (let i = 0; i < N / 2; i++) index.push(top + i, top + i + 1, top + N - i - 1, top + i, top + N - i - 1, top + N - i)
  const s = new BufferGeometry(); s.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); s.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); s.setIndex(index); s.computeVertexNormals(); return s
}
const lump = (size: V, detail = 14) => { const s = new SphereGeometry(1, detail, Math.round(detail * 0.75)); s.scale(...(size as [number, number, number])); s.computeVertexNormals(); const uv = s.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(...size) * 4, uv.getY(i) * Math.max(...size) * 3); return s }

// ---- What gets up when the lights go out -------------------------------------------------------
/** Its head: where its eyes are is nothing, and it faces +Z */
const HEAD = { tall: 0.74, wide: 0.21, bottom: -0.53 }
export const SOCKET = { x: 0.078, y: 0, z: 0.152, r: 0.043 }
/** Where its jaw turns */
export const HINGE: V = [0, -0.235, 0.01]
export const SHOULDER = { x: 0.5, y: 0.2, z: -0.02 }
const JAW = { half: 1.02, low: -0.43 }, lip = (a: number) => -0.212 - 0.032 * Math.cos(a * 1.5) + 0.012 * Math.sin(a * 5 + 1)
function buildHead() {
  const openings = (a: number, y: number, r: number) => Math.max(
    hole(a, y, r, [-0.45, 0, 0.05], 1, 0.35), hole(a, y, r, [0.45, 0, 0.054], 2, 0.6), hole(a, y, r, [0.98, 0.055, 0.112, 0.9], 4.1), hole(a, y, r, [2.75, -0.3, 0.1, 1.2], 7), hole(a, y, r, [-1.9, 0.14, 0.05, 0.8], 9),
    // Everything his jaw used to be part of
    Math.min(JAW.half * r - Math.abs(a) * r, y - JAW.low, lip(a) - y))
  const grime = (a: number, y: number): V => { const mouth = Math.exp(-(((a * 0.8) ** 2) + ((y + 0.24) / 0.1) ** 2)), low = MathUtils.smoothstep(-y, 0.1, 0.5), k = 0.95 - low * 0.25, wet = Math.min(0.62, mouth * 0.55 + (Math.abs(a) < 1.3 && y < -0.24 ? 0.2 : 0) + Math.max(0, Math.sin(a * 9 + 1)) * 0.22 * Math.exp(-(((y + 0.33) / 0.12) ** 2))); return [k, k * (1 - wet), k * (1 - wet)] }
  const face = own([], 'shell', shell({ ...HEAD, cols: 116, rows: 84, thick: 0.013, gone: openings, colour: grime, lining: 0.16 }))
  const chin = shell({ ...HEAD, cols: 116, rows: 84, thick: 0.013, gone: (a, y, r) => -Math.min(JAW.half * r * 0.97 - Math.abs(a) * r, y - JAW.low - 0.006, lip(a) - 0.036 + 0.014 * Math.sin(a * 9) - y), colour: (a, y) => { const k = 0.8, wet = MathUtils.clamp(0.4 + (y + 0.3) * 2 + Math.sin(a * 7) * 0.22, 0, 0.66); return [k, k * (1 - wet), k * (1 - wet)] }, lining: 0.12 })
  chin.translate(-HINGE[0], -HINGE[1], -HINGE[2])
  const works = new Joiner(31), jawKit = new Joiner(37)
  // A post, a plate, and everything bolted to it
  works.rod('rust', [0.03, 0.036, 0.52], [0, -0.22, -0.02], undefined, 12).box('rust', [0.2, 0.014, 0.17], [0, -0.075, 0.0], [0.08, 0, 0.03]).box('rust2', [0.03, 0.2, 0.05], [0, 0.04, -0.03]).box('rust', [0.21, 0.03, 0.02], [0, 0.0, 0.085]).rod('rust', [0.013, 0.013, 0.3], [0, HINGE[1], HINGE[2]], [0, 0, Math.PI / 2], 8)
  works.box('rust', [0.055, 0.05, 0.075], [0.08, 0.075, 0.0], [0.1, 0.3, 0.1]).rod('rust2', [0.02, 0.02, 0.03], [0.1, 0.106, 0.012], undefined, 10).box('rust', [0.05, 0.06, 0.06], [-0.075, 0.07, -0.02], [0, -0.2, 0]).box('rust2', [0.045, 0.045, 0.06], [0.105, -0.13, 0.02])
  cog(works, 'rust2', 0.05, 0.012, 12, [0.115, 0.035, -0.04], [0, Math.PI / 2, 0]); cog(works, 'rust', 0.03, 0.012, 9, [0.12, 0.09, 0.015], [0, Math.PI / 2, 0.2]); cog(works, 'rust', 0.045, 0.012, 11, [0.13, HINGE[1], HINGE[2]], [0, Math.PI / 2, 0]); cog(works, 'rust', 0.045, 0.012, 11, [-0.13, HINGE[1], HINGE[2]], [0, Math.PI / 2, 0])
  // The eye with nothing round it: a ring on two arms
  works.ring('rust', 0.045, 0.007, [SOCKET.x + 0.004, 0, SOCKET.z + 0.004], [0, 0.4, 0], 24).ring('rust', 0.036, 0.005, [SOCKET.x, 0, SOCKET.z - 0.02], [0, 0.4, 0], 20).between('rust', [0.09, 0, 0.09], [0.115, 0.02, 0.15], 0.007).between('rust', [0.06, -0.03, 0.09], [0.055, -0.035, 0.155], 0.006).ball('plain', 0.034, [SOCKET.x, 0, SOCKET.z - 0.012], 14, [0.02, 0.018, 0.016])
  works.strap('rust', [[0.05, 0.13, 0.05], [0.11, 0.135, 0.06], [0.15, 0.08, 0.05], [0.158, 0, 0.03], [0.14, -0.09, 0.0]], 0.022, 0.005, [0, 0, 1])
  // The top of his mouth
  works.strap('rust', [[0.17, -0.2, 0.02], [0.135, -0.212, 0.12], [0, -0.218, 0.178], [-0.135, -0.212, 0.12], [-0.17, -0.2, 0.02]], 0.02, 0.012)
  const bite = (kit: Joiner, y: number, up: 1 | -1, off: V, gaps: readonly number[]) => { for (let i = 0; i < 13; i++) { if (gaps.includes(i)) continue; const a = (i - 6) / 6 * 1.02, r = dice(i * 11 + (up > 0 ? 3 : 40)), long = 0.03 + r() * 0.022, w = 0.024 + r() * 0.005, tooth = new ConeGeometry(w * 0.72, long * 2.1, 4, 1); tooth.rotateY(Math.PI / 4); tooth.scale(1, 1, 0.62); if (up < 0) tooth.rotateZ(Math.PI); kit.shape('plain', tooth, [Math.sin(a) * 0.183 - off[0], y + up * long * 0.75 - off[1], Math.cos(a) * 0.178 - 0.004 - off[2]], [0, a, (r() - 0.5) * 0.36], [TOOTH[0] * (0.6 + r() * 0.6), TOOTH[1] * (0.55 + r() * 0.6), TOOTH[2] * (0.4 + r() * 0.7)]) } }
  bite(works, -0.222, -1, [0, 0, 0], [3, 9]); bite(jawKit, -0.292, 1, HINGE, [5, 10])
  jawKit.strap('rust', [[0.15, 0.0, 0.0], [0.155, -0.045, 0.07], [0.11, -0.062, 0.13], [0, -0.066, 0.168], [-0.11, -0.062, 0.13], [-0.155, -0.045, 0.07], [-0.15, 0.0, 0.0]], 0.026, 0.01).between('rust', [0.05, -0.09, 0.05], [0.09, -0.06, 0.13], 0.008).between('rust', [-0.05, -0.09, 0.05], [-0.09, -0.06, 0.13], 0.008)
  // Wires, some of them still going somewhere
  const r = dice(57), wires: V[] = [BLACK, [0.15, 0.022, 0.017], [0.2, 0.14, 0.045], [0.06, 0.075, 0.09]]
  for (let i = 0; i < 11; i++) { const y = 0.12 - i * 0.022, end = r() < 0.55; works.cord('plain', [[0.03, y, 0], [0.09 + r() * 0.04, y + 0.03 - r() * 0.05, 0.03 + r() * 0.06], end ? [0.19 + r() * 0.035, y - 0.03 - r() * 0.04, 0.05 + r() * 0.08] : [0.12, y - 0.09, 0.0], end ? [0.2 + r() * 0.05, y - 0.1 - r() * 0.13, 0.07 + r() * 0.08] : [0.05, y - 0.16, 0.02]], 0.0035 + r() * 0.0025, wires[i % 4], 5) }
  for (const [x, y] of [[-0.05, -0.16], [0.02, -0.18], [0.06, -0.17]]) works.cord('plain', [[x, y, 0.0], [x * 1.2, y - 0.05, 0.1], [x * 0.8, y - 0.14, 0.06], [x, y - 0.24, 0.0]], 0.007, BLACK)
  // One eye the way they made it. It has not looked at anything for years.
  const eye = new Joiner(3), L: V = [-SOCKET.x, SOCKET.y, SOCKET.z - 0.008]; eye.shape('enamel', lump([SOCKET.r, SOCKET.r, SOCKET.r], 20), L, undefined, [0.62, 0.55, 0.42])
  for (const [size, k, c] of [[0.62, 1.012, [0.34, 0.3, 0.22]], [0.4, 1.02, [0.1, 0.085, 0.06]], [0.2, 1.03, [0.33, 0.33, 0.3]]] as const) { const disc = new SphereGeometry(SOCKET.r * k, 18, 5, 0, Math.PI * 2, 0, size); disc.rotateX(Math.PI / 2); eye.shape('plain', disc, L, [0.1, -0.2, 0], c) }
  const lid = new SphereGeometry(SOCKET.r * 1.09, 20, 8, 0, Math.PI * 2, 0, 1.25); eye.shape('enamel', lid, L, [-0.12, 0, 0.26], [0.66, 0.47, 0.27])
  // Still wearing the hat
  const hat = new Joiner(5); hat.shape('enamel', cap(0.165, 0.092, 0.085, 0.14), [-0.03, 0.165, -0.012], [0.05, 0.12, 0.2], [0.72, 0.66, 0.54])
  return { shell: face, works: [...bleed(works.build(), (_, y, z) => y < -0.17 ? 0.5 + z * 2 : 0.12), ...eye.build(), ...hat.build()], jaw: [...bleed(jawKit.build(), () => 0.6), { skin: 'shell' as const, shape: chin }] }
}

const back = (y: number) => -0.24 - Math.cos(y * 1.7) * 0.05
/** From the neck to where they never finished him. The middle of the chest is nothing. */
function buildTrunk() {
  const kit = new Joiner(11), tail = new Joiner(13), r = dice(29)
  // Spine: turned blocks on a threaded bar, with a plate between each and a fin down the back
  kit.rod('rust', [0.02, 0.02, 1.16], [0, -0.13, -0.275], [0.03, 0, 0], 8)
  for (let i = 0; i < 12; i++) { const y = 0.44 - i * 0.096, z = back(y); kit.rod('rust', [0.046, 0.052, 0.05], [0, y, z], undefined, 10).box('rust2', [0.13, 0.012, 0.085], [0, y - 0.04, z], [0, 0, (r() - 0.5) * 0.12]).box('rust', [0.014, 0.05, 0.075], [0, y, z - 0.07], [-0.3, 0, 0]); for (const s of [-1, 1]) bolt(kit, [s * 0.05, y - 0.03, z + 0.02], [0, 0, 0], 0.008) }
  // Ribs: flat bar, bent round by hand and bolted on. A few have been bent back the other way since.
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    const y = 0.3 - i * 0.098, wide = [0.21, 0.28, 0.33, 0.355, 0.35, 0.325, 0.285][i], deep = wide * 0.86, cut = i === 4 && s > 0 ? 0.52 : i === 6 && s < 0 ? 0.6 : i > 5 ? 0.8 : 0.965, drop = 0.075 + i * 0.013, bent = cut < 0.7 ? 0.09 : 0, points: V[] = []
    for (let k = 0; k <= 8; k++) { const t = k / 8 * cut, a = Math.PI * t; points.push([s * (Math.sin(a) * wide + 0.04 * (1 - t) + bent * (k / 8) ** 3), y - Math.sin(t * Math.PI * 0.62) * drop - bent * (k / 8) ** 4, back(y) + 0.02 + (1 - Math.cos(a)) / 2 * (deep * 2 - 0.1)]) }
    kit.strap(i % 3 === 1 ? 'rust2' : 'rust', points, 0.036, 0.0075, [0, 1, 0], STEEL, 18); bolt(kit, [s * 0.075, y - 0.004, back(y) + 0.032], [Math.PI / 2, 0, 0], 0.01)
  }
  // Breastplate, in two halves that no longer meet
  for (const s of [-1, 1]) { kit.box('rust', [0.062, 0.44, 0.012], [s * 0.05, 0.07, 0.318], [-0.06, s * 0.22, s * 0.05]); for (let k = 0; k < 5; k++) bolt(kit, [s * 0.05, 0.25 - k * 0.09, 0.328], [Math.PI / 2, 0, 0], 0.011) }
  kit.box('rust2', [0.17, 0.05, 0.016], [0.01, 0.2, 0.332], [-0.06, 0, 0.1])
  // Collar and shoulders: channel iron, and a barrel for each arm to turn in
  for (const s of [-1, 1]) {
    kit.between('rust', [s * 0.03, 0.31, 0.29], [s * 0.42, 0.29, 0.04], 0.022, 6).between('rust2', [s * 0.05, 0.36, -0.24], [s * 0.44, 0.26, -0.06], 0.024, 6).strap('rust', [[s * 0.06, 0.4, -0.2], [s * 0.26, 0.4, -0.12], [s * 0.45, 0.31, -0.03]], 0.05, 0.008, [0, 0, 1])
    kit.rod('rust', [0.082, 0.082, 0.13], [s * SHOULDER.x, SHOULDER.y, SHOULDER.z], [0, 0, Math.PI / 2], 18).ring('rust2', 0.082, 0.014, [s * (SHOULDER.x + 0.062), SHOULDER.y, SHOULDER.z], [0, Math.PI / 2, 0], 22).rod('rust', [0.03, 0.03, 0.17], [s * SHOULDER.x, SHOULDER.y, SHOULDER.z], [0, 0, Math.PI / 2], 6, 0.7)
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; bolt(kit, [s * (SHOULDER.x + 0.07), SHOULDER.y + Math.sin(a) * 0.055, SHOULDER.z + Math.cos(a) * 0.055], [0, 0, Math.PI / 2], 0.009) }
    kit.box('rust2', [0.19, 0.25, 0.01], [s * 0.24, 0.12, -0.335], [0.1, s * 0.3, s * 0.12])
    // A ram from the collar down to the ribs, to lift each arm with
    kit.between('rust', [s * 0.36, 0.24, 0.07], [s * 0.27, 0.0, 0.17], 0.024, 10).between('plain', [s * 0.27, 0.0, 0.17], [s * 0.235, -0.1, 0.2], 0.011, 8, 0.011, [0.16, 0.15, 0.135])
  }
  // What it runs on: a motor off something bigger, a box of cogs, a car battery
  kit.rod('rust2', [0.092, 0.092, 0.25], [0.02, 0.05, 0.02], [0, 0, Math.PI / 2 + 0.08], 18); for (let k = 0; k < 7; k++) kit.ring('rust', 0.095, 0.006, [-0.08 + k * 0.032, 0.042 + k * 0.0026, 0.02], [0, Math.PI / 2, 0.08], 22)
  cog(kit, 'rust', 0.11, 0.018, 18, [0.17, 0.06, 0.03], [0, Math.PI / 2, 0]); cog(kit, 'rust2', 0.055, 0.018, 11, [0.175, -0.095, 0.075], [0, Math.PI / 2, 0.1]); kit.box('rust', [0.17, 0.12, 0.14], [-0.04, -0.17, -0.02], [0, 0.1, 0.05]).box('plain', [0.19, 0.13, 0.12], [0.02, -0.33, -0.06], [0.05, -0.2, 0.1], [0.045, 0.045, 0.042]).rod('plain', [0.012, 0.012, 0.03], [0.07, -0.26, -0.04], undefined, 8, [0.2, 0.19, 0.17]).rod('plain', [0.012, 0.012, 0.03], [-0.03, -0.27, -0.06], undefined, 8, [0.2, 0.19, 0.17])
  const loom: V[] = [BLACK, [0.15, 0.022, 0.017], [0.2, 0.14, 0.045], BLACK, [0.055, 0.07, 0.085]]
  for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, y = 0.24 - i * 0.03, x = 0.08 + r() * 0.16; kit.cord('plain', [[s * 0.03, y + 0.1, -0.2], [s * x, y + 0.03, -0.1 + r() * 0.14], [s * (x + 0.05 - r() * 0.1), y - 0.1 - r() * 0.08, 0.02 + r() * 0.14], [s * 0.04, y - 0.22, -0.12]], 0.0045 + r() * 0.005, loom[i % 5], 5) }
  for (const s of [-1, 1]) kit.cord('plain', [[s * 0.05, -0.12, -0.1], [s * 0.2, 0.0, 0.1], [s * 0.3, 0.2, 0.12], [s * 0.42, 0.29, 0.02], [s * 0.47, 0.22, -0.02]], 0.014, BLACK, 7)
  // His bow tie. Somebody pinned it on him. It is through the metal.
  for (const s of [-1, 1]) { const wing = new ConeGeometry(0.062, 0.13, 10, 3); wing.scale(1, 1, 0.42); kit.shape('enamel', wing, [s * 0.066, 0.292, 0.352], [0.12, s * 0.25, s * (Math.PI / 2 + 0.12)], [0.36, 0.07, 0.055]) }
  kit.shape('enamel', lump([0.026, 0.03, 0.024], 10), [0, 0.292, 0.36], undefined, [0.26, 0.05, 0.04])
  // Where his other half came away
  kit.box('rust2', [0.2, 0.02, 0.15], [0, -0.64, -0.2], [0.2, 0, 0.18]).strap('rust', [[-0.1, -0.62, -0.18], [-0.13, -0.7, -0.13], [-0.09, -0.79, -0.15]], 0.04, 0.008, [1, 0, 0.4]).strap('rust', [[0.1, -0.62, -0.18], [0.12, -0.72, -0.2], [0.17, -0.76, -0.16]], 0.036, 0.008, [1, 0, 0])
  // Wire, flex and hose, cut through and left hanging. It swings from the top.
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2 + r() * 0.3, d = 0.03 + r() * 0.1, long = 0.2 + r() ** 1.5 * 0.62, x = Math.sin(a) * d, z = -0.08 + Math.cos(a) * d * 0.8, thick = i % 6 === 0 ? 0.019 : i % 5 === 1 ? 0.012 : 0.004 + r() * 0.004, sway = (r() - 0.5) * 0.24, end: V = [x * 1.5 + sway, -long, z - 0.1 - r() * 0.1]
    tail.cord('plain', [[x, 0.06, z], [x * 1.4, -long * 0.35, z + 0.03], [x * 1.1 + sway * 0.7, -long * 0.72, z - 0.05], end], thick, loom[(i * 3) % 5], thick > 0.01 ? 8 : 5)
    if (thick > 0.015) { for (let k = 1; k < 9; k++) tail.ring('plain', thick * 1.02, 0.0035, [x * 1.4 + sway * (k / 9) ** 2 * 0.5, -long * k / 9.5, z + 0.02 - 0.09 * (k / 9) ** 2], [Math.PI / 2, 0, 0], 10, BLACK); tail.shape('rust', lump([thick * 1.05, 0.02, thick * 1.05], 8), end, undefined, SOAKED).cord('rust', [end, [end[0] + 0.006, end[1] - 0.07, end[2]], [end[0], end[1] - 0.13, end[2]]], 0.004, SOAKED, 5) }
    else for (let k = 0; k < 3; k++) tail.between('plain', end, [end[0] + (r() - 0.5) * 0.035, end[1] - 0.02 - r() * 0.02, end[2] + (r() - 0.5) * 0.035], 0.0013, 3, 0.0008, [0.3, 0.13, 0.05])
  }
  for (let i = 0; i < 4; i++) tail.rod('rust', [0.04 - i * 0.003, 0.044 - i * 0.003, 0.05], [0, -0.03 - i * 0.082, -0.1 - i * i * 0.008], [i * 0.1, 0, 0], 10).box('rust2', [0.09, 0.01, 0.06], [0, -0.07 - i * 0.082, -0.1 - i * i * 0.009], [i * 0.1, 0, i * 0.07])
  return { trunk: bleed(kit.build(), (x, y, z) => z > 0.12 ? Math.max(0, 0.62 - Math.abs(x) * 1.7) * MathUtils.smoothstep(y, -0.45, 0.3) + 0.1 : y < -0.55 ? 0.55 : 0.05), tail: bleed(tail.build(), (_, y) => y < -0.05 ? 0.4 : 0.1) }
}

/** Limbs run up their own Y from -0.5 at the end nearest its body to 0.5, and are stretched to fit */
function buildArm() {
  const upper = new Joiner(19), fore = new Joiner(23), elbow = new Joiner(27)
  for (const s of [-1, 1]) { upper.box('rust', [0.024, 0.94, 0.044], [s * 0.05, 0, 0], [0, 0, s * 0.006]).box('rust2', [0.012, 0.2, 0.09], [s * 0.066, -0.4, 0]).box('rust2', [0.012, 0.16, 0.08], [s * 0.066, 0.42, 0]); fore.box('rust', [0.02, 0.92, 0.034], [s * 0.042, 0.0, -0.01], [0, 0, s * 0.024]).box('rust2', [0.01, 0.15, 0.075], [s * 0.056, -0.42, 0]) }
  for (const y of [-0.24, 0.02, 0.26]) upper.box('rust2', [0.12, 0.022, 0.05], [0, y, 0]); for (const y of [-0.2, 0.12]) fore.box('rust2', [0.095, 0.02, 0.04], [0, y, -0.01])
  // Rams, with what is left of the shine on the rods
  upper.rod('rust', [0.029, 0.029, 0.46], [0, -0.17, 0.07], undefined, 12).rod('plain', [0.013, 0.013, 0.36], [0, 0.22, 0.07], undefined, 8, [0.17, 0.16, 0.145]).rod('rust', [0.023, 0.023, 0.4], [0.01, 0.12, -0.066], undefined, 10).rod('plain', [0.01, 0.01, 0.36], [0.01, -0.24, -0.066], undefined, 8, [0.16, 0.15, 0.135])
  fore.rod('rust', [0.024, 0.024, 0.42], [0, -0.17, 0.052], undefined, 12).rod('plain', [0.011, 0.011, 0.4], [0, 0.22, 0.046], undefined, 8, [0.17, 0.16, 0.145])
  upper.cord('plain', [[0.03, -0.48, 0.03], [0.085, -0.25, 0.05], [0.07, 0.05, 0.07], [0.09, 0.3, 0.02], [0.03, 0.48, 0]], 0.011, BLACK).cord('plain', [[-0.03, -0.48, 0.02], [-0.085, -0.2, -0.04], [-0.07, 0.1, -0.05], [-0.05, 0.48, 0]], 0.007, [0.15, 0.022, 0.017])
  fore.cord('plain', [[0.03, -0.48, 0.02], [0.075, -0.2, 0.03], [0.06, 0.15, 0.04], [0.03, 0.46, 0.02]], 0.009, BLACK).cord('plain', [[-0.02, -0.45, 0.03], [-0.08, -0.12, 0.02], [-0.045, 0.2, 0.03], [-0.02, 0.46, 0.02]], 0.0055, [0.2, 0.14, 0.045])
  // A bit of guttering for a cuff
  fore.strap('rust2', Array.from({ length: 9 }, (_, i): V => { const a = -2.1 + i / 8 * 4.2; return [Math.sin(a) * 0.066, 0.3, Math.cos(a) * -0.062] }), 0.17, 0.005, [0, 1, 0]); fore.ring('rust', 0.045, 0.012, [0, 0.46, 0], [Math.PI / 2, 0, 0], 18)
  elbow.rod('rust', [0.062, 0.062, 0.12], [0, 0, 0], [0, 0, Math.PI / 2], 16).rod('rust2', [0.074, 0.074, 0.03], [0, 0, 0], [0, 0, Math.PI / 2], 16).rod('rust', [0.024, 0.024, 0.17], [0, 0, 0], [0, 0, Math.PI / 2], 6, 0.7)
  return { upper: bleed(upper.build(), () => 0.08), fore: bleed(fore.build(), (_, y) => MathUtils.smoothstep(y, -0.05, 0.45) * 0.72), elbow: bleed(elbow.build(), () => 0.25) }
}

/** Fingers point down -Z, the way a controller points. Each is hung from its own knuckle so it can curl. */
export const FINGERS = [{ x: -0.1, z: -0.075, turn: 0.22, size: 0.95 }, { x: -0.036, z: -0.105, turn: 0.07, size: 1.12 }, { x: 0.036, z: -0.105, turn: -0.07, size: 1.14 }, { x: 0.1, z: -0.075, turn: -0.22, size: 0.98 }] as const
export const FINGER_JOINT = 0.15
function buildHand() {
  const palm = new Joiner(43), finger = new Joiner(47), claw = new Joiner(53)
  palm.rod('rust', [0.05, 0.05, 0.075], [0, 0, 0.095], [Math.PI / 2, 0, 0], 16, WET).ring('rust', 0.05, 0.012, [0, 0, 0.07], undefined, 20).box('rust', [0.19, 0.018, 0.07], [0, 0.012, 0.03], undefined, WET).box('rust', [0.23, 0.02, 0.03], [0, 0.0, -0.05], undefined, SOAKED).box('rust2', [0.12, 0.012, 0.12], [0, -0.022, 0.0], undefined, WET)
  for (const { x, z } of FINGERS) { palm.between('rust', [x * 0.6, 0.012, 0.06], [x, 0.008, z + 0.02], 0.016, 8, 0.013, WET).rod('rust', [0.026, 0.026, 0.042], [x, 0.004, z], [0, 0, Math.PI / 2], 12, SOAKED).cord('plain', [[x * 0.35, 0.035, 0.08], [x * 0.8, 0.045, 0.01], [x, 0.032, z]], 0.005, BLACK, 5) }
  palm.rod('rust', [0.028, 0.028, 0.05], [0.1, -0.012, 0.02], [0, 0, Math.PI / 2], 12, SOAKED)
  for (const s of [-1, 1]) finger.box('rust', [0.009, 0.032, FINGER_JOINT - 0.01], [s * 0.017, 0, -FINGER_JOINT / 2], undefined, WET)
  finger.rod('rust', [0.011, 0.011, FINGER_JOINT - 0.02], [0, 0.004, -FINGER_JOINT / 2], [Math.PI / 2, 0, 0], 8, SPLASHED).rod('rust', [0.023, 0.023, 0.05], [0, 0, -FINGER_JOINT], [0, 0, Math.PI / 2], 12, SOAKED).box('rust2', [0.03, 0.007, 0.06], [0, 0.02, -0.07], undefined, WET).cord('plain', [[0, 0.026, 0], [0, 0.034, -0.07], [0, 0.026, -FINGER_JOINT]], 0.004, BLACK, 5)
  // Ground down to a point, a long time ago, on something hard
  const blade = new ConeGeometry(0.023, 0.215, 6, 9), at = blade.getAttribute('position'); blade.scale(0.85, 1, 1.2); blade.rotateX(-Math.PI / 2)
  for (let i = 0; i < at.count; i++) { const d = -(at.getZ(i) - 0.1075); at.setZ(i, -d - 0.004); at.setY(i, at.getY(i) - d * d * 1.15) } blade.computeVertexNormals(); claw.shape('rust', blade, [0, 0, 0], undefined, WET)
  claw.box('rust', [0.034, 0.03, 0.045], [0, 0, -0.022], undefined, SOAKED)
  // It has not dried
  const drip = (kit: Joiner, x: number, y: number, z: number, long: number, r: number) => { kit.shape('rust', lump([r * 2.6, r * 1.5, r * 3.2], 8), [x, y, z], undefined, SOAKED).cord('rust', [[x, y, z], [x + 0.002, y - long * 0.5, z], [x, y - long, z]], r * 0.6, SOAKED, 5); kit.shape('rust', lump([r, r * 1.7, r], 7), [x, y - long, z], undefined, SOAKED) }
  drip(palm, 0.05, -0.03, -0.03, 0.1, 0.006); drip(palm, -0.06, -0.028, 0.02, 0.06, 0.005); drip(palm, -0.02, -0.03, -0.055, 0.15, 0.0045); drip(claw, 0, -0.018, -0.06, 0.055, 0.004); palm.shape('rust', lump([0.1, 0.014, 0.075], 14), [0, -0.024, -0.005], undefined, SOAKED)
  return { palm: palm.build(), finger: finger.build(), claw: bleed(claw.build(), (_, __, z) => z > -0.15 ? 0.75 : 0.2) }
}
export type MonsterPart = 'shell' | 'works' | 'jaw' | 'trunk' | 'tail' | 'upper' | 'fore' | 'elbow' | 'palm' | 'finger' | 'claw'
let monster: Record<MonsterPart, Parts> | null = null
/** Built once, for every match there ever is */
export const monsterParts = (): Record<MonsterPart, Parts> => monster ??= { ...buildHead(), ...buildTrunk(), ...buildArm(), ...buildHand() }

// ---- Something to wear ---------------------------------------------------------------------------
/** Where his eyes ended up, on whoever has him on. The origin is the top of their head. */
export const HAT_EYES = [{ x: -0.185, y: 0.13, z: 0.462, r: 0.098 }, { x: 0.195, y: 0.14, z: 0.45, r: 0.104 }] as const
/** The top of his head, from his lip up. Whoever it is looks out from under his teeth. */
export function hatParts(): Parts {
  const size = { tall: 2.1, wide: 0.6, bottom: -1.48 }, rim = (a: number) => -0.19 - 0.24 * MathUtils.smoothstep(Math.abs(a), 0.85, 1.7) + 0.02 * Math.sin(a * 5 + 1) + 0.013 * Math.sin(a * 17) - 0.02 * Math.cos(a * 1.5), kit = new Joiner(83), r = dice(91)
  const openings = (a: number, y: number, wide: number) => Math.max(rim(a) - y, hole(a, y, wide, [-0.385, 0.13, 0.108], 1, 0.3), hole(a, y, wide, [0.42, 0.14, 0.122], 2, 0.7), hole(a, y, wide, [1.12, 0.24, 0.17, 0.85], 4.1), hole(a, y, wide, [2.7, 0.05, 0.13, 1.2], 7))
  const grime = (a: number, y: number): V => { const lip = Math.exp(-(((y - rim(a)) / 0.075) ** 2)) * (Math.abs(a) < 1.2 ? 1 : 0.35), run = Math.max(0, Math.sin(a * 11 + 1)) * 0.3 * Math.exp(-(((y + 0.02) / 0.12) ** 2)) * (Math.abs(a) < 0.8 ? 1 : 0), wet = Math.min(0.6, lip * 0.6 + run), k = 1.08 - 0.16 * MathUtils.smoothstep(-y, 0.1, 0.45); return [k, k * (1 - wet), k * (1 - wet)] }
  const face = own([], 'shell', shell({ ...size, cols: 108, rows: 120, thick: 0.02, gone: openings, colour: grime, lining: 0.12 })), at = (a: number, y: number, off = 0): V => { const wide = girth((y - size.bottom) / size.tall) * size.wide - off; return [Math.sin(a) * wide, y, Math.cos(a) * wide] }
  // A band of iron inside his lip, and what is left of what he bit with
  kit.strap('rust', Array.from({ length: 13 }, (_, i): V => { const a = -1.15 + i / 12 * 2.3; return at(a, rim(a) + 0.045, 0.034) }), 0.05, 0.012, [0, 1, 0], WET, 40)
  for (let i = 0; i < 15; i++) { if (i === 4 || i === 11) continue; const a = (i - 7) / 7 * 1.06, long = 0.085 + r() * 0.05 - Math.abs(a) * 0.02, w = 0.047 + r() * 0.012, tooth = new ConeGeometry(w * 0.72, long * 2, 4, 1); tooth.rotateY(Math.PI / 4); tooth.scale(1, 1, 0.55); tooth.rotateZ(Math.PI); kit.shape('plain', tooth, at(a, rim(a) - long * 0.28, 0.03), [0, a, (r() - 0.5) * 0.34], [TOOTH[0] * (0.75 + r() * 0.55), TOOTH[1] * (0.7 + r() * 0.55), TOOTH[2] * (0.6 + r() * 0.7)]) }
  // Behind the holes: a dark plate, some works, and two cups for his eyes
  const lining = new SphereGeometry(1, 34, 20, 0, Math.PI * 2, 0, 1.72); lining.scale(0.485, 0.56, 0.475); kit.shape('plain', lining, [0, -0.02, 0], undefined, [0.03, 0.027, 0.024])
  cog(kit, 'rust2', 0.1, 0.022, 13, at(1.1, 0.27, 0.07), [Math.PI / 2, 0, -1.1]); cog(kit, 'rust', 0.062, 0.022, 10, at(1.3, 0.15, 0.06), [Math.PI / 2, 0, -1.3]); kit.rod('rust', [0.03, 0.03, 0.06], at(1.1, 0.27, 0.05), [Math.PI / 2, 0, -1.1], 8)
  HAT_EYES.forEach(({ x, y, z, r: wide }, i) => {
    const turn: V = [0, Math.atan2(x, z), 0]; kit.ball('plain', wide * 0.84, [x * 0.84, y, z * 0.84], 20, [0.05, 0.043, 0.036]).ring('rust', wide * 0.99, 0.014, [x * 1.01, y, z * 1.01], turn, 30, i ? 1 : SPLASHED)
    if (i) { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.3; kit.rod('rust', [0.012, 0.012, 0.02], [x * 1.03 + Math.cos(a) * wide * Math.cos(turn[1]), y + Math.sin(a) * wide, z * 1.03 - Math.cos(a) * wide * Math.sin(turn[1])], [Math.PI / 2, 0, -turn[1]], 6, 0.75) } }
    else { const lid = new SphereGeometry(wide * 1.12, 24, 9, 0, Math.PI * 2, 0, 1.12); kit.shape('enamel', lid, [x * 0.96, y, z * 0.96], [0.42, turn[1], 0.24], [0.72, 0.5, 0.27]) }
  })
  // Wires that used to go somewhere
  const wires: V[] = [BLACK, [0.15, 0.022, 0.017], [0.2, 0.14, 0.045], [0.06, 0.075, 0.09]]
  for (let i = 0; i < 9; i++) { const y = 0.34 - i * 0.035, a = 0.95 + r() * 0.45, [x0, , z0] = at(a, y, 0.06), [x1, , z1] = at(a + 0.1, y, -0.07 - r() * 0.07); kit.cord('plain', [[x0, y, z0], [x1, y + 0.03 - r() * 0.05, z1], [x1 * 1.03, y - 0.1 - r() * 0.1, z1 + 0.02], [x1 * 0.98, y - 0.2 - r() * 0.2, z1 + 0.03]], 0.006 + r() * 0.005, wires[i % 4], 5) }
  // Brows, and the paper hat they gave him the summer he started
  kit.cord('enamel', [at(-0.68, 0.27, -0.02), at(-0.42, 0.335, -0.035), at(-0.12, 0.27, -0.03)], 0.021, BLACK, 7).cord('enamel', [at(0.14, 0.275, -0.03), at(0.42, 0.345, -0.035), at(0.66, 0.29, -0.02)], 0.021, BLACK, 7)
  kit.shape('enamel', cap(0.41, 0.25, 0.22, 0.12), [-0.05, 0.48, -0.03], [-0.04, 0.12, 0.17], [0.78, 0.73, 0.62]).shape('enamel', cap(0.418, 0.258, 0.055, 0), [-0.05, 0.478, -0.03], [-0.04, 0.12, 0.17], [0.4, 0.07, 0.05])
  return [...face, ...kit.build()]
}

// ---- The one in the fountain -------------------------------------------------------------------
/** How tall he is without his legs, and how far off his plinth the bottom of him is */
export const PEANUT = 3.5, FACE = 0.75
const LEGS = 0.62
/** Something laid over the curve of his face. Points are across and up from the middle of it. */
export function onFace(outline: readonly (readonly [number, number])[], lift: number, wide: number) {
  const shape = new Shape(); outline.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y))
  const flat = new ShapeGeometry(shape), at = flat.getAttribute('position'), uv = flat.getAttribute('uv')
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), r = girth(FACE + y / PEANUT) * wide + lift; at.setZ(i, Math.sqrt(Math.max(0.01, r * r - x * x))); uv.setXY(i, x, y) }
  flat.computeVertexNormals(); return flat
}
export const grin = (t: number) => Math.cos(t * Math.PI / 2)
/** Stands on whatever he is given and faces +Z. Built the way they build them: fibreglass over a steel frame, sprayed, bolted down. */
export function statueParts(): Parts {
  const kit = new Joiner(71), wide = 1.03, white: V = [0.96, 0.94, 0.9], red: V = [0.4, 0.07, 0.05], black: V = [0.075, 0.07, 0.065], cream: V = [0.92, 0.84, 0.62], tan: V = [0.8, 0.6, 0.36]
  const body = shell({ tall: PEANUT, wide, bottom: LEGS, cols: 132, rows: 112, thick: 0.045, lining: 0.75, gone: (a, y, r) => Math.max(hole(a, y, r, [-0.72, LEGS + 0.72, 0.34, 1.15], 3.3), hole(a, y, r, [1.9, LEGS + 2.9, 0.2], 5), hole(a, y, r, [0.55, LEGS + 0.42, 0.09, 1.6], 8)), colour: (a, y) => { const k = 1.04 - 0.3 * MathUtils.smoothstep(LEGS + 0.9 - y, 0, 0.9) - 0.12 * Math.abs(Math.sin(a * 2 + y)); return [k, k, k] } })
  // The frame inside him, for anybody who looks
  for (const [x, z] of [[-0.35, 0.3], [0.35, 0.3], [-0.35, -0.3], [0.35, -0.3]]) kit.between('rust', [x, LEGS + 0.1, z], [x * 0.8, LEGS + 3, z * 0.8], 0.028, 6); for (const y of [0.5, 1.1, 1.7]) kit.ring('rust', 0.62, 0.018, [0, LEGS + y, 0], [Math.PI / 2, 0.05, 0], 24)
  for (const s of [-1, 1]) {
    // Eyes: domes with the pupils painted on, one lid come down over the years
    const x = s * 0.275, y = LEGS + PEANUT * FACE + 0.27, turn: V = [-0.08, s * 0.24, 0]
    kit.shape('enamel', lump([0.245, 0.325, 0.15], 26), [x, y, 0.735], turn, white); kit.shape('enamel', lump([0.26, 0.342, 0.13], 24), [x, y, 0.722], turn, black)
    // Pupils with a slice out, laid over the dome a ring at a time so they follow it
    const px = 0.03 * -s + 0.02, py = -0.05, flat = new BufferGeometry(), pos: number[] = [], uv: number[] = [], index: number[] = []
    for (let k = 0; k <= 6; k++) for (let i = 0; i <= 20; i++) { const a = 0.95 + i / 20 * (Math.PI * 2 - 0.6), u = Math.cos(a) * 0.105 * k / 6 + px, v = Math.sin(a) * 0.16 * k / 6 + py; pos.push(u, v, 0.15 * Math.sqrt(Math.max(0.02, 1 - (u / 0.245) ** 2 - (v / 0.325) ** 2)) + 0.006); uv.push(u, v); if (k < 6 && i < 20) { const n = k * 21 + i; index.push(n, n + 21, n + 22, n, n + 22, n + 1) } }
    flat.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); flat.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); flat.setIndex(index); flat.computeVertexNormals(); kit.shape('enamel', flat, [x, y, 0.735], turn, black)
    if (s > 0) { const lid = new SphereGeometry(1, 24, 9, 0, Math.PI * 2, 0, 1.18); lid.scale(0.255, 0.336, 0.17); lid.rotateX(0.62); lid.computeVertexNormals(); kit.shape('enamel', lid, [x, y, 0.735], turn, tan) }
    kit.cord('enamel', [[s * 0.1, y + 0.4, 0.8], [s * 0.3, y + 0.5 + s * 0.03, 0.73], [s * 0.52, y + 0.4, 0.6]], 0.036, black, 8)
    // Shoes with a good deal of toe to them
    const toe = s * 0.5; kit.shape('enamel', lump([0.29, 0.25, 0.36], 22), [toe, 0.2, 0.52], undefined, red).shape('enamel', lump([0.25, 0.24, 0.3], 18), [toe, 0.23, 0.08], undefined, red).box('enamel', [0.52, 0.09, 1.02], [toe, 0.045, 0.3], undefined, cream).ring('enamel', 0.15, 0.045, [toe, 0.42, 0.06], [Math.PI / 2, 0, 0], 22); for (const l of [0, 1, 2]) kit.box('enamel', [0.26, 0.025, 0.05], [toe, 0.45 - l * 0.028, 0.2 + l * 0.12], [0.24, 0, 0], cream)
    kit.cord('enamel', [[s * 0.42, LEGS + 0.24, 0.05], [s * 0.5, 0.55, 0.1], [s * 0.5, 0.3, 0.06]], 0.085, black, 10)
    // Bow tie
    const wing = new ConeGeometry(0.2, 0.44, 14, 4); wing.scale(1, 1, 0.42); kit.shape('enamel', wing, [s * 0.215, LEGS + 1.78, 0.93], [0.05, s * 0.24, s * Math.PI / 2], red)
  }
  kit.shape('enamel', lump([0.09, 0.1, 0.08], 14), [0, LEGS + 1.78, 0.98], undefined, [0.36, 0.06, 0.045]); kit.shape('enamel', lump([0.12, 0.085, 0.09], 16), [0, LEGS + PEANUT * FACE + 0.0, 0.885], undefined, tan)
  // The grin: painted dark, a row of teeth across the top of it, and a line round the lot
  const y = LEGS + PEANUT * FACE, arc = (up: number, drop: number, from = -1, to = 1, N = 26) => Array.from({ length: N + 1 }, (_, i): [number, number] => { const t = from + (to - from) * i / N; return [t * 0.56, up - grin(t) * drop] }), edge = [...arc(-0.13, 0.08), ...arc(-0.13, 0.4).reverse()]
  kit.shape('enamel', onFace(edge, 0.018, wide), [0, y, 0], undefined, [0.13, 0.03, 0.025]); kit.shape('enamel', onFace([...arc(-0.135, 0.085, -0.93, 0.93), ...arc(-0.135, 0.205, -0.93, 0.93).reverse()], 0.028, wide), [0, y, 0], undefined, cream)
  const bent = edge.map(([x, v]): V => { const r = girth(FACE + v / PEANUT) * wide + 0.022; return [x, y + v, Math.sqrt(Math.max(0.01, r * r - x * x))] }); kit.cord('enamel', [...bent.slice(0, 27)].filter((_, i) => i % 3 === 0), 0.021, black, 7).cord('enamel', [...bent.slice(27)].filter((_, i) => i % 3 === 0), 0.021, black, 7)
  for (let i = -4; i <= 4; i++) { const t = i / 4.6, x = t * 0.56, r = girth(FACE - 0.05) * wide + 0.03; kit.box('enamel', [0.011, grin(t) * 0.12, 0.012], [x, y - 0.135 - grin(t) * 0.145, Math.sqrt(r * r - x * x)], [0, Math.asin(x / r), 0], [0.2, 0.17, 0.12]) }
  // One arm up. The other one stops at the elbow.
  kit.cord('enamel', [[0.72, 2.55, 0.1], [1.25, 2.4, 0.3], [1.62, 2.8, 0.38], [1.72, 3.32, 0.35]], 0.085, black, 10); kit.cord('enamel', [[-0.72, 2.5, 0.1], [-1.12, 2.42, 0.18], [-1.4, 2.2, 0.26]], 0.085, black, 10)
  for (const [dx, dy] of [[0, 0], [0.03, 0.02], [-0.02, 0.03]]) kit.cord('rust', [[-1.38 + dx, 2.21 + dy, 0.25], [-1.5 + dx, 2.09 + dy, 0.29], [-1.55 + dx * 3, 1.94 + dy * 3, 0.27 + dx]], 0.012, STEEL, 5)
  const glove = (at: V, turn: V) => {
    const place = new Matrix4().makeRotationFromEuler(new Euler(...turn)).setPosition(...at), put = (shape: BufferGeometry, c: V = white) => { shape.applyMatrix4(place); kit.shape('enamel', shape, [0, 0, 0], undefined, c) }, move = (s: BufferGeometry, x: number, y: number, z: number, rz = 0) => { s.rotateZ(rz); s.translate(x, y, z); return s }, roll = (s: BufferGeometry) => { s.rotateX(Math.PI / 2); return s }
    put(move(lump([0.215, 0.23, 0.13], 20), 0, 0, 0)); for (const [x, lean, long] of [[-0.14, 0.36, 0.2], [0, 0.0, 0.26], [0.14, -0.36, 0.2]]) put(move(new CapsuleGeometry(0.075, long, 6, 14), x + Math.sin(-lean) * 0.22, 0.2 + Math.cos(lean) * 0.1, 0.01, lean)); put(move(new CapsuleGeometry(0.072, 0.16, 6, 12), -0.25, -0.02, 0.04, 1.05)); const cuff = new SphereGeometry(1, 20, 12); cuff.scale(0.18, 0.065, 0.14); put(move(cuff, 0, -0.235, 0)); for (const x of [-0.075, 0, 0.075]) put(move(roll(new CapsuleGeometry(0.012, 0.03, 3, 6)), x, 0.02, 0.125), black)
  }
  glove([1.72, 3.58, 0.35], [0, -0.1, -0.12])
  // His other hand, in the bottom of the fountain, where it landed
  glove([-1.95, -0.71, 1.3], [-1.35, 0.3, 0.8])
  const hat = cap(0.66, 0.42, 0.34, 0.05); kit.shape('enamel', hat, [0.08, LEGS + PEANUT - 0.13, -0.02], [-0.06, 0.1, -0.12], white); const band = cap(0.675, 0.435, 0.085, 0); kit.shape('enamel', band, [0.08, LEGS + PEANUT - 0.13, -0.02], [-0.06, 0.1, -0.12], red)
  // Bolted down, so nobody walks off with him
  kit.box('rust', [1.7, 0.03, 1.35], [0, 0.012, 0.24]); for (const sx of [-1, 1]) for (const sz of [-0.32, 0.8]) kit.rod('rust', [0.04, 0.04, 0.05], [sx * 0.78, 0.045, sz], undefined, 6)
  return own(kit.build(), 'shell', body)
}
