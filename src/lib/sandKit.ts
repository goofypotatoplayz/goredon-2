import { Vector3 } from 'three'
import { Cutter } from './arcadeKit'
import { YARD_REPEATS, Yard, type Extra, type Pen, type YardSkin } from './yard'

/**
 * What the sandbox is cut out of. The same as any other yard, with the crew deck's own plates to choose from, and tools for
 * things that were never square to begin with: chamfers, cushions, pipes that go round corners, and anything off a lathe.
 */
export const SAND_REPEATS = { ...YARD_REPEATS, /** The panels, tread plates and roof of the crew deck (./cargoTextures) */ wall: 3.2, deck: 2, over: 3, /** Plain painted steel, and the years it has had */ worn: 2.4, /** Whatever is lit from the inside */ glow: 1 } as const
export type SandSkin = YardSkin | 'wall' | 'deck' | 'over' | 'worn' | 'glow'
export type V = readonly [number, number, number]
export type Pair = readonly [number, number]
/** Paint. The first six are the crew deck's. */
export const INK = { steel: '#8a8470', dark: '#3d3b32', black: '#1d1e18', yellow: '#b98f2b', rust: '#7a4a2c', olive: '#5a5641', bone: '#b9b096', red: '#8e3524', slate: '#4e5a5c', moss: '#5d6440' } as const

export class SandPen extends Cutter<SandSkin> {
  constructor() { super(SAND_REPEATS) }
  /** Rows of corners with a skin over all of them. `out` is which way is outside, at each. */
  drape(skin: SandSkin, tint: string, rows: readonly (readonly V[])[], out: readonly (readonly V[])[], uv: (j: number, i: number) => Pair) {
    const to = this['pile'](skin), first = to.pos.length / 3, n = rows[0].length, size = SAND_REPEATS[skin], base = this['base'], facing = this['n'], a = new Vector3(), b = new Vector3(), c = new Vector3(); this['colour'].set(tint)
    rows.forEach((row, j) => row.forEach((p, i) => { facing.set(...out[j][i]).transformDirection(base); const [u, v] = uv(j, i); this['put'](to, p[0], p[1], p[2], u / size, v / size) }))
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) {
      const [p, q, r, s] = [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]], k = first + j * n + i
      // Whichever way round shows it from the outside
      a.set(...r).sub(b.set(...p)); c.set(...s).sub(b.set(...q)); const o = out[j][i], w = out[j + 1][i + 1], turned = a.cross(c).dot(b.set(o[0] + w[0], o[1] + w[1], o[2] + w[2])) < 0
      if (turned) to.index.push(k, k + n + 1, k + 1, k, k + n, k + n + 1); else to.index.push(k, k + 1, k + n + 1, k, k + n + 1, k + n)
    }
    return this
  }
  /** Three or four corners, all facing the one way */
  chip(skin: SandSkin, tint: string, at: readonly V[], out: V, uv: (p: V) => Pair) {
    const [p, q, r, s = r] = at; return this.drape(skin, tint, [[p, q], [s, r]], [[out, out], [out, out]], (j, i) => uv(j ? i ? r : s : i ? q : p))
  }
  /** A box with its edges knocked off */
  bevel(skin: SandSkin, size: V, at: V, tint: string, c = 0.05, turn: V = [0, 0, 0], leave = '') {
    const was = this['base'].clone(), half = size.map(s => s / 2), cut = Math.min(c, ...half.map(h => h * 0.8)); this.tip(turn, at)
    const corner = (sign: V, axis: number): V => [0, 1, 2].map(k => sign[k] * (half[k] - (k === axis ? 0 : cut))) as unknown as V, S = [-1, 1]
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, d = (a + 2) % 3, sign = (x: number, y: number, z: number): V => { const s = [0, 0, 0]; s[a] = x; s[b] = y; s[d] = z; return s as unknown as V }, flat = (p: V): Pair => a === 0 ? [p[2], p[1]] : a === 1 ? [p[0], p[2]] : [p[0], p[1]]
      for (const s of S) if (!(a === 1 && s < 0 && leave.includes('b'))) this.chip(skin, tint, [sign(s, -1, -1), sign(s, 1, -1), sign(s, 1, 1), sign(s, -1, 1)].map(g => corner(g, a)), sign(s, 0, 0), flat)
      // And the edges that run along `d`
      for (const s of S) for (const t of S) this.chip(skin, tint, [corner(sign(s, t, -1), a), corner(sign(s, t, 1), a), corner(sign(s, t, 1), b), corner(sign(s, t, -1), b)], sign(s, t, 0), flat)
    }
    for (const x of S) for (const y of S) for (const z of S) this.chip(skin, tint, [0, 1, 2].map(k => corner([x, y, z], k)), [x, y, z], p => [p[0], p[1]])
    this['base'].copy(was); return this
  }
  /** Rounded at the corners and over the top, as anything is that has been sat on. From the middle of its underneath. */
  loaf(skin: SandSkin, [w, h, d]: V, at: V, tint: string, r = 0.12, turn: V = [0, 0, 0], soft = r, n = 3) {
    const was = this['base'].clone(), ring: { x: number; z: number; nx: number; nz: number }[] = []; r = Math.min(r, w / 2, d / 2); soft = Math.min(soft, h, w / 2, d / 2); this.tip(turn, at)
    for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2, sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1; ring.push({ x: sx * (w / 2 - r), z: sz * (d / 2 - r), nx: Math.cos(a), nz: Math.sin(a) }) } ring.push(ring[0])
    const row = (inset: number, y: number): V[] => ring.map(p => { const k = r - inset; return k >= 0 ? [p.x + p.nx * k, y, p.z + p.nz * k] : [p.x + Math.sign(p.x) * k, y, p.z + Math.sign(p.z) * k] }), out = (up: number): V[] => ring.map(p => [p.nx * (1 - up), up, p.nz * (1 - up)]), K = [0, 0.4, 0.75, 1], sin = (k: number) => Math.sin(k * Math.PI / 2), round = K.map(k => row(soft * (1 - Math.cos(k * Math.PI / 2)), h - soft + soft * sin(k)))
    let long = 0; const along = ring.map((p, i) => { if (i) { const [a, b] = [round[0][i - 1], round[0][i]]; long += Math.hypot(a[0] - b[0], a[2] - b[2]) } return long })
    this.drape(skin, tint, [row(0, 0), ...round], [out(0), ...K.map(k => out(sin(k)))], (j, i) => [along[i], j ? h - soft + soft * K[j - 1] : 0]); this.plate(skin, round[3].slice(0, -1).reverse(), tint, p => [p[0] / SAND_REPEATS[skin], p[2] / SAND_REPEATS[skin]])
    this['base'].copy(was); return this
  }
  /** Off a lathe: how far out, and how high, from the bottom up */
  turned(skin: SandSkin, profile: readonly Pair[], at: V, tint: string, sides = 14, turn: V = [0, 0, 0]) {
    const was = this['base'].clone(); this.tip(turn, at); let up = 0
    for (let k = 1; k < profile.length; k++) {
      const [[r0, y0], [r1, y1]] = [profile[k - 1], profile[k]], long = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / long, ny = (r0 - r1) / long, wide = Math.max(r0, r1), from = up, ring = (r: number, y: number): V[] => Array.from({ length: sides + 1 }, (_, i) => { const a = i / sides * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r] }), out = ring(1, 0).map(([x, , z]): V => [x * nr, ny, z * nr]); up += long
      this.drape(skin, tint, [ring(r0, y0), ring(r1, y1)], [out, out], (j, i) => [i / sides * Math.PI * 2 * wide, j ? up : from])
    }
    this['base'].copy(was); return this
  }
  /** As many corners as it likes, and round every one of them */
  pipe(skin: SandSkin, points: readonly V[], r: number, tint: string, sides = 7, bend = r * 3.2) {
    const P = points.map(p => new Vector3(...p)), path: Vector3[] = [P[0]]
    for (let i = 1; i + 1 < P.length; i++) { const back = P[i - 1].clone().sub(P[i]), on = P[i + 1].clone().sub(P[i]), k = Math.min(bend, back.length() * 0.49, on.length() * 0.49), a = P[i].clone().addScaledVector(back.normalize(), k), b = P[i].clone().addScaledVector(on.normalize(), k); if (back.dot(on) < -0.985) { path.push(P[i]); continue } for (const t of [0, 0.33, 0.67, 1]) path.push(a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(P[i], 2 * t * (1 - t)).addScaledVector(b, t * t)) }
    path.push(P[P.length - 1]); const rows: V[][] = [], outs: V[][] = [], far: number[] = [], side = new Vector3(), way = new Vector3(), over = new Vector3(); let long = 0
    path.forEach((p, i) => {
      way.copy(path[Math.min(i + 1, path.length - 1)]).sub(path[Math.max(0, i - 1)]).normalize(); if (!i) side.set(Math.abs(way.y) > 0.9 ? 1 : 0, Math.abs(way.y) > 0.9 ? 0 : 1, 0); side.addScaledVector(way, -side.dot(way)).normalize(); over.crossVectors(way, side); if (i) long += p.distanceTo(path[i - 1]); far.push(long)
      const out = Array.from({ length: sides + 1 }, (_, k): V => { const a = k / sides * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return [side.x * c + over.x * s, side.y * c + over.y * s, side.z * c + over.z * s] }); outs.push(out); rows.push(out.map(([x, y, z]): V => [p.x + x * r, p.y + y * r, p.z + z * r]))
    })
    return this.drape(skin, tint, rows, outs, (j, i) => [i / sides * Math.PI * 2 * r, far[j]])
  }
  /** A cable, hanging as they do. `sag` is how far the middle of it comes down. */
  slack(a: V, b: V, sag: number, r: number, tint: string, n = 7, sides = 4) { return this.pipe('worn', Array.from({ length: n + 1 }, (_, i): V => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] }), r, tint, sides, 0) }
  /** A length of girder following a curve. `inward` is which way its depth goes at each place along it, and it is `wide` across z. */
  girder(skin: SandSkin, tint: string, path: readonly { at: V; inward: V }[], z: number, wide: number, deep: number) {
    const on = path.map(p => p.at), off = path.map(({ at, inward }): V => [at[0] + inward[0] * deep, at[1] + inward[1] * deep, 0]), put = (row: readonly V[], s: number) => row.map(([x, y]): V => [x, y, z + s * wide / 2]), way = (v: V) => path.map(() => v), flat = path.map(p => p.inward); let long = 0; const far = on.map((p, i) => { if (i) long += Math.hypot(p[0] - on[i - 1][0], p[1] - on[i - 1][1]); return long })
    this.drape(skin, tint, [put(off, -1), put(off, 1)], [flat, flat], (j, i) => [j * wide, far[i]]); for (const s of [-1, 1]) this.drape(skin, tint, [put(on, s), put(off, s)], [way([0, 0, s]), way([0, 0, s])], (j, i) => [j * deep, far[i]]); return this
  }
  /** Something green, in whatever it is planted in. Both sides of every leaf. */
  leaves(at: V, n: number, long: number, droop: number, random: () => number, tints: readonly string[]) {
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + random() * 0.6, reach = long * (0.6 + random() * 0.5), up = (0.5 + random() * 0.9) * reach, wide = reach * (0.1 + random() * 0.06), s = Math.sin(a), c = Math.cos(a), spine = [0, 0.4, 0.75, 1].map((t): V => [at[0] + s * reach * t * 0.8, at[1] + up * t - droop * reach * t * t * 1.4, at[2] + c * reach * t * 0.8]), w = [0.35, 1, 0.75, 0.04].map(q => q * wide), edge = (e: number) => spine.map(([x, y, z], i): V => [x + c * w[i] * e, y + Math.abs(e) * w[i] * 0.3, z - s * w[i] * e]), tint = tints[k % tints.length]
      for (const f of [1, -1]) { const o = spine.map((): V => [s * -0.4 * f, f, c * -0.4 * f]); this.drape('worn', tint, [edge(-1), edge(1)], [o, o], (j, i) => [j * wide, i * 0.2]) }
    } return this
  }
}

interface Shape extends Omit<Extra, 'leave' | 'every'> { /** How much is knocked off its edges */ c?: number }
/** A yard that knows about all of that. Whatever is drawn round is still solid as a box, or as a post: hands do not notice. */
export class Bay extends Yard {
  /** Everything put up in here is drawn with the better pen */
  cut(drawing: (pen: SandPen) => void) { return this.draw(drawing as (pen: Pen) => void) }
  post(skin: SandSkin, tint: string, [x, y, z]: V, r: number, h: number, sides = 9, ghost = false) { if (!ghost) this.solid({ x, z, hx: r, hz: r, bottom: y, top: y + h, round: true }); return this.cut(pen => { pen.stand(x, y, z).turned(skin, [[r, 0], [r, h - 0.02], [r - 0.02, h], [0, h]], [0, 0, 0], tint, sides) }) }
  block([x, y, z]: V, [w, h, d]: V, { yaw = 0, handsPass }: Shape = {}) { this.solid({ x, z, hx: w / 2, hz: d / 2, bottom: y, top: y + h, ...(yaw && { yaw }), ...(handsPass && { handsPass }) }); return this }
  bevel(skin: SandSkin, tint: string, at: V, size: V, more: Shape = {}) { const { yaw = 0, c = 0.05, ghost, tilt = [0, 0, 0] } = more; if (!ghost) this.block(at, size, more); return this.cut(pen => { pen.stand(...at, yaw).bevel(skin, size, [0, size[1] / 2, 0], tint, c, tilt) }) }
  loaf(skin: SandSkin, tint: string, at: V, size: V, more: Shape = {}) { const { yaw = 0, c = 0.12, ghost, tilt = [0, 0, 0] } = more; if (!ghost) this.block(at, size, more); return this.cut(pen => { pen.stand(...at, yaw).loaf(skin, size, [0, 0, 0], tint, c, tilt) }) }
  drum(skin: SandSkin, tint: string, at: V, profile: readonly Pair[], sides = 14, ghost = false) { if (!ghost) this.solid({ x: at[0], z: at[2], hx: Math.max(...profile.map(p => p[0])), hz: 1, bottom: at[1], top: at[1] + Math.max(...profile.map(p => p[1])), round: true }); return this.cut(pen => { pen.stand(...at).turned(skin, profile, [0, 0, 0], tint, sides) }) }
}
/** A barrel: two hoops, and a lid somewhere below its rim */
export const barrel = (r: number, h: number): Pair[] => [[r * 0.94, 0], [r, 0.03], [r, h * 0.31], [r * 1.05, h * 0.34], [r, h * 0.37], [r, h * 0.63], [r * 1.05, h * 0.66], [r, h * 0.69], [r, h - 0.02], [r * 0.95, h], [r * 0.92, h - 0.04], [0, h - 0.04]]
