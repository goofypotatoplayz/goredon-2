import { BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, MathUtils, Shape, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { dice } from './cargoTextures'
import { Joiner } from './mallLook'
import type { MonsterPart, Parts } from './peanut'

/**
 * THE OUTLAW. They hanged a man outside his own bank. The bank had him built again out of the vault door, so that he could stand
 * guard over what was left in it, and they never got as far as legs. A steel skull with one long lamp across it, ribs you can see
 * straight through, a burner where his boots would be, and a revolver bolted on where a hand would only have been in the way.
 * Faces +Z, in real metres.
 */
type V = readonly [number, number, number]
const NIGHT: V = [0.025, 0.02, 0.018], DUST: V = [0.46, 0.3, 0.185], INNER: V = [0.2, 0.12, 0.075], FELT: V = [0.23, 0.165, 0.125], HEMP: V = [0.72, 0.56, 0.33], BELT: V = [0.24, 0.12, 0.065], WOOD: V = [0.3, 0.13, 0.06]
const STEEL: V = [0.74, 0.74, 0.78], BLUED: V = [0.33, 0.34, 0.4], GILT: V = [1, 0.86, 0.5], /** The inside of a ram: the only part of him anybody polishes */ BRIGHT: V = [1.05, 1.06, 1.1], HOSE: V = [0.055, 0.05, 0.05]
const lump = (r: number, sx = 1, sy = 1, sz = 1, detail = 1) => { const s = new IcosahedronGeometry(r, detail); s.scale(sx, sy, sz); return s }
/**
 * Something thin with two sides to it: cloth, felt, a hat brim. `at` says where any of it is, going from 0 to 1 both ways, and what
 * is behind it is `thick` further in. Its edges are closed, so nobody ever sees through the end of a
 * coat. `closed` is something that goes all the way round, like a hat.
 */
function sheet(wide: number, long: number, at: (u: number, v: number) => V, thick = 0.008, span = 0.9, closed = false): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [], p = new Vector3(), du = new Vector3(), dv = new Vector3(), e = 1e-3, row = wide + 1, one = row * (long + 1)
  const out = (u: number, v: number) => { const a = at(closed ? u + e : Math.min(1, u + e), v), b = at(closed ? u - e : Math.max(0, u - e), v), c = at(u, Math.min(1, v + e)), d = at(u, Math.max(0, v - e)); du.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); dv.set(c[0] - d[0], c[1] - d[1], c[2] - d[2]); return du.cross(dv).normalize() }
  for (const back of [0, 1]) for (let j = 0; j <= long; j++) for (let i = 0; i <= wide; i++) { const u = i / wide, v = j / long, n = out(u, v); p.set(...at(u, v)).addScaledVector(n, back ? -thick : 0); pos.push(p.x, p.y, p.z); uv.push(u * wide * 0.06 / span * 1.2, v * long * 0.06 / span * 1.2) }
  for (let j = 0; j < long; j++) for (let i = 0; i < wide; i++) { const a = j * row + i, b = a + 1, c = a + row, d = c + 1; index.push(a, b, c, b, d, c, a + one, c + one, b + one, b + one, c + one, d + one) }
  const edge = (a: number, b: number) => index.push(a, a + one, b, b, a + one, b + one)
  for (let i = 0; i < wide; i++) { edge(i + 1, i); edge(long * row + i, long * row + i + 1) } if (!closed) for (let j = 0; j < long; j++) { edge(j * row, (j + 1) * row); edge((j + 1) * row + wide, j * row + wide) }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setIndex(index); shape.computeVertexNormals()
  // All the way round and back to where it started: nobody is to see the join
  if (closed) { const n = shape.getAttribute('normal'); for (let j = 0; j < (long + 1) * 2; j++) { const a = j * row, b = a + wide; p.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, p.x, p.y, p.z); n.setXYZ(b, p.x, p.y, p.z) } }
  return shape
}
/** Darker the further down it has been dragged, and darker again on the inside. Goes over whatever colour a sheet was given. */
function weather(shape: BufferGeometry, many: number, inside: V, mud: (x: number, y: number, z: number) => number) { const c = shape.getAttribute('color'), p = shape.getAttribute('position'), half = p.count / 2; for (let i = 0; i < many; i++) { const k = 1 - 0.6 * MathUtils.clamp(mud(p.getX(i), p.getY(i), p.getZ(i)), 0, 1); if (i >= half) c.setXYZ(i, inside[0] * k, inside[1] * k, inside[2] * k); else c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k) } }
/** Hung on a joiner, and then made filthy */
function drape(kit: Joiner, shape: BufferGeometry, tint: V, at: V = [0, 0, 0], turn?: V, inside: V = INNER, mud: (x: number, y: number, z: number) => number = () => 0) { kit.shape('velvet', shape, at, turn, tint); weather(shape, shape.getAttribute('position').count, inside, mud); return kit }
const wave = (a: number, n: number, seed: number) => Math.sin(a * n + seed) * 0.6 + Math.sin(a * Math.round(n * 2.3) + seed * 1.7) * 0.4
/** A cartridge, standing up. The end that hurts is on top. */
function round(kit: Joiner, at: V, turn: V, size = 1) { const lead = new SphereGeometry(0.0115 * size, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2); lead.scale(1, 1.5, 1); lead.translate(0, 0.022 * size, 0); kit.rod('brass', [0.0115 * size, 0.0125 * size, 0.046 * size], at, turn, 8, GILT).shape('iron', lead, at, turn, [0.42, 0.42, 0.46]) }
/** Steel plate, bent round him from one angle to another, with a row of rivets down each side of it. Radii are across and front to back, at the top and then at the bottom. */
interface Plate { from: number; to: number; top: number; low: number; rx: readonly [number, number]; rz: readonly [number, number]; at?: V; tint?: V; thick?: number; /** Metres its bottom corners are cut off by */ cut?: number; rivets?: number }
function plate(kit: Joiner, { from, to, top, low, rx, rz, at = [0, 0, 0], tint = STEEL, thick = 0.011, cut = 0, rivets = 3 }: Plate) {
  const on = (u: number, v: number, off = 0): V => { const a = MathUtils.lerp(from, to, u), edge = Math.abs(u * 2 - 1), y = top + (low + cut * edge ** 3 - top) * v, belly = Math.sin(v * Math.PI) * 0.012 + off; return [at[0] + Math.sin(a) * (MathUtils.lerp(rx[0], rx[1], v) + belly), at[1] + y, at[2] + Math.cos(a) * (MathUtils.lerp(rz[0], rz[1], v) + belly)] }
  kit.shape('iron', sheet(Math.max(4, Math.round(Math.abs(to - from) * 7)), 6, (u, v) => on(1 - u, v), thick), [0, 0, 0], undefined, tint)
  for (const u of [0.07, 0.93]) for (let i = 0; i < rivets; i++) kit.shape('iron', lump(0.0085, 1, 1, 1, 0), on(u, (i + 0.5) / rivets, 0.001), undefined, BRIGHT)
}
/** A ram: a fat end, a bright end that slides in and out of it, and an eye on both */
function ram(kit: Joiner, a: V, b: V, r: number, share = 0.56, tint: V = BLUED) {
  const mid = a.map((n, i) => n + (b[i] - n) * share) as unknown as V, lip = a.map((n, i) => n + (b[i] - n) * (share - 0.07)) as unknown as V
  kit.between('iron', a, mid, r, 10, r, tint).between('iron', lip, mid, r * 1.28, 10, r * 1.28, STEEL).between('iron', mid, b, r * 0.52, 8, r * 0.52, BRIGHT); for (const p of [a, b]) kit.shape('iron', lump(r * 1.25, 1, 1, 1, 1), p, undefined, STEEL)
}

/** The lamp he sees by, from one side of his head to the other. src/components/EyeSlit.tsx lights it. */
export const VISOR: readonly V[] = Array.from({ length: 13 }, (_, i): V => { const a = (i / 12 - 0.5) * 2.1; return [Math.sin(a) * 0.113, 0.014 - Math.abs(Math.sin(a)) * 0.006, -0.004 + Math.cos(a) * 0.127] })
const arc = (rx: number, rz: number, y: number, wide: number, many = 9, z = 0): V[] => Array.from({ length: many }, (_, i) => { const a = (i / (many - 1) - 0.5) * wide; return [Math.sin(a) * rx, y, z + Math.cos(a) * rz] })

function head() {
  const shell = new Joiner(901, true), works = new Joiner(907), jaw = new Joiner(911), hat = new Joiner(919)
  // The pan of it is one pressing, with a weld down the middle and a plate on each side of that
  const pan = new SphereGeometry(0.122, 20, 14); pan.scale(0.94, 1.08, 1.12); shell.shape('iron', pan, [0, 0.082, -0.024], undefined, STEEL).strap('iron', [[0, 0.09, 0.118], [0, 0.17, 0.075], [0, 0.21, -0.03], [0, 0.15, -0.14], [0, 0.03, -0.168]], 0.03, 0.012, [1, 0, 0], BLUED, 20)
  // A brow like the edge of a shovel, and under it a slot as wide as he is
  shell.strap('iron', arc(0.119, 0.13, 0.056, 2.3, 9, -0.002), 0.042, 0.022, [0, 1, 0], STEEL, 22).strap('iron', arc(0.124, 0.139, 0.04, 2.1, 9, -0.002), 0.012, 0.016, [0, 1, 0], BLUED, 22); works.strap('plain', arc(0.107, 0.118, 0.012, 2.5, 11, -0.004), 0.054, 0.012, [0, 1, 0], NIGHT, 22)
  shell.strap('iron', arc(0.118, 0.131, -0.018, 2.2, 9, -0.004), 0.013, 0.018, [0, 1, 0], BLUED, 22)
  for (const s of [-1, 1]) {
    // What his head is screwed together by, and what works his jaw
    shell.shape('iron', new CylinderGeometry(0.036, 0.04, 0.028, 16), [s * 0.118, 0.004, -0.014], [0, 0, s * -Math.PI / 2], STEEL).shape('brass', new CylinderGeometry(0.021, 0.021, 0.012, 6), [s * 0.137, 0.004, -0.014], [0, 0, Math.PI / 2], GILT); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; shell.shape('iron', lump(0.0052, 1, 1, 1, 0), [s * 0.132, 0.004 + Math.sin(a) * 0.0295, -0.014 + Math.cos(a) * 0.0295], undefined, BRIGHT) }
    works.between('iron', [s * 0.113, -0.018, 0.012], [s * 0.103, -0.068, 0.036], 0.0115, 9, 0.0115, BLUED)
    // Cheekbones: two bits of plate at the angle that would hurt most
    shell.box('iron', [0.062, 0.026, 0.05], [s * 0.076, -0.036, 0.079], [0.32, s * 0.62, s * 0.36], STEEL).box('iron', [0.012, 0.062, 0.022], [s * 0.086, -0.066, 0.058], [0.24, s * 0.5, s * -0.2], STEEL).cord('plain', [[s * 0.105, -0.03, -0.04], [s * 0.098, -0.09, -0.052], [s * 0.05, -0.15, -0.062]], 0.0095, HOSE, 6)
    // Where a nose was going to go
    works.box('plain', [0.012, 0.034, 0.012], [s * 0.0105, -0.038, 0.117], [-0.1, s * 0.3, s * 0.24], NIGHT)
  }
  shell.box('iron', [0.009, 0.044, 0.02], [0, -0.036, 0.121], [-0.16, 0, 0], STEEL)
  // A top row, milled, and one of them is gold, since it was his and he asked
  shell.strap('iron', arc(0.077, 0.108, -0.062, 2.2, 9, 0.006), 0.026, 0.02, [0, 1, 0], STEEL, 20); works.strap('plain', arc(0.066, 0.094, -0.084, 2.2, 9, 0.006), 0.05, 0.01, [0, 1, 0], NIGHT, 16)
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.215; works.box(i === 6 ? 'brass' : 'iron', [0.0145, 0.03, 0.01], [Math.sin(a) * 0.073, -0.087, 0.006 + Math.cos(a) * 0.102], [0.04, a, 0], i === 6 ? GILT : BRIGHT) }
  // His neck is on a rod, with four rams to point it and all the wiring down the outside
  for (let i = 0; i < 8; i++) works.rod('iron', [0.034, 0.034, 0.017], [0, -0.084 - i * 0.032, -0.05 - i * 0.004], [0.12, 0, 0], 14, i % 2 ? STEEL : BLUED).rod('iron', [0.022, 0.022, 0.018], [0, -0.1 - i * 0.032, -0.052 - i * 0.004], [0.12, 0, 0], 10, BLUED)
  for (const [x, z] of [[-1, 0.7], [1, 0.7], [-0.85, -0.75], [0.85, -0.75]] as const) ram(works, [x * 0.086, -0.32, -0.062 + z * 0.062], [x * 0.052, -0.09, -0.04 + z * 0.05], 0.0155, 0.52)
  for (let i = 0; i < 5; i++) { const a = 2.2 + i * 0.47; works.cord('plain', [[Math.sin(a) * 0.05, -0.05, -0.046 + Math.cos(a) * 0.05], [Math.sin(a + 0.2) * 0.074, -0.16, -0.054 + Math.cos(a + 0.2) * 0.07], [Math.sin(a) * 0.058, -0.32, -0.074 + Math.cos(a) * 0.06]], 0.0082, i % 2 ? HOSE : [0.3, 0.07, 0.04], 6) }
  // The jaw is a bucket. There is a stub in the corner of it, which is lit, though he has nothing to breathe it in with.
  jaw.strap('iron', [[-0.098, 0.002, -0.01], [-0.093, -0.03, 0.034], [-0.062, -0.047, 0.098], [0, -0.053, 0.124], [0.062, -0.047, 0.098], [0.093, -0.03, 0.034], [0.098, 0.002, -0.01]], 0.036, 0.018, [0, 1, 0], STEEL, 30).box('iron', [0.062, 0.042, 0.026], [0, -0.056, 0.124], [0.16, 0, 0], BLUED).box('iron', [0.09, 0.012, 0.09], [0, -0.062, 0.07], [0.1, 0, 0], BLUED)
  for (const s of [-1, 1]) jaw.shape('iron', new CylinderGeometry(0.021, 0.021, 0.02, 12), [s * 0.1, 0.004, -0.008], [0, 0, Math.PI / 2], BLUED).between('iron', [s * 0.098, -0.022, 0.05], [s * 0.108, 0.036, 0.022], 0.006, 8, 0.006, BRIGHT).shape('iron', lump(0.0105, 1, 1, 1, 1), [s * 0.098, -0.024, 0.052], undefined, STEEL).shape('iron', lump(0.0075, 1, 1, 0.6, 0), [s * 0.02, -0.056, 0.138], undefined, BRIGHT)
  for (let i = 0; i < 8; i++) if (i !== 5) { const a = (i - 3.5) * 0.225; jaw.box('iron', [0.0145, 0.03, 0.0095], [Math.sin(a) * 0.069, -0.02, 0.006 + Math.cos(a) * 0.104], [-0.05, a, 0], BRIGHT) }
  jaw.rod('plain', [0.0078, 0.0068, 0.06], [...EMBER.stub], [...EMBER.turn], 8, [0.32, 0.17, 0.08]); jaw.rod('plain', [0.0082, 0.0078, 0.008], [...EMBER.ash], [...EMBER.turn], 8, [0.5, 0.48, 0.46])
  hats(hat); return { shell: shell.build(), works: works.build(), jaw: jaw.build(), hat: hat.build() }
}
/** The stub of a cigar, on the jaw, and the end of it that is lit */
export const EMBER = { stub: [0.04, -0.002, 0.144], ash: [0.0555, 0.0035, 0.1735], turn: [1.4, 0, -0.48], tip: [0.0575, 0.0042, 0.1775] } as const
/** From the middle of the band, so that it tips from there. It has been slept in, sat on, and shot at twice from the front. */
function hats(hat: Joiner) {
  const TAU = Math.PI * 2, droop = (a: number) => 0.052 * Math.cos(a) ** 2 * (Math.cos(a) > 0 ? 1.25 : 0.9), curl = (a: number) => Math.sin(a) ** 2
  const brim = (u: number, v: number): V => { const a = u * TAU, far = v, wide = 0.132 + far * (0.172 + 0.026 * Math.cos(a) + wave(a, 3, 1) * 0.012), y = 0.004 - far ** 1.6 * droop(a) + far ** 2.1 * curl(a) * 0.092 + wave(a, 5, 2) * 0.007 * far; return [Math.sin(a) * wide * (1 - curl(a) * far * 0.1), y, Math.cos(a) * wide * 1.08] }
  drape(hat, sheet(48, 7, (u, v) => brim(1 - u, v), 0.0085, 0.9, true), FELT, [0, 0, 0], undefined, [0.13, 0.09, 0.07], (x, _y, z) => (Math.hypot(x, z) - 0.24) * 5)
  const crown = (u: number, v: number): V => {
    // Up the side, over the shoulder of it and into the crease, with a thumb and a finger pushed into the front
    const a = u * TAU, t = Math.min(1, v / 0.68), top = MathUtils.clamp((v - 0.68) / 0.32, 0, 1), pinch = Math.exp(-(((Math.abs(((a + Math.PI) % TAU) - Math.PI) - 0.62) / 0.3) ** 2)) * t ** 1.5 * 0.03, r = (0.133 - t * 0.02 - pinch) * (1 - top), y = t * 0.158 + Math.sin(top * Math.PI / 2) * 0.012 - top ** 2 * 0.012, x = Math.sin(a) * r * 0.94, z = Math.cos(a) * r * 1.13
    return [x + wave(a, 2, 4) * 0.003, y - Math.exp(-((x / 0.036) ** 2)) * 0.044 * MathUtils.smoothstep(v, 0.62, 0.86) - z * t * 0.13, z - t * 0.006]
  }
  drape(hat, sheet(38, 14, crown, 0.004, 0.9, true), FELT, [0, 0, 0], undefined, INNER, (_x, y) => (0.05 - y) * 9)
  // A band with rounds in it, a card, and two holes with daylight in them
  hat.shape('velvet', new TorusGeometry(0.1325, 0.0075, 6, 36).scale(0.955, 1.13, 2.1), [0, 0.018, 0], [Math.PI / 2, 0, 0], [0.12, 0.055, 0.04]); for (const a of [0.52, 0.72, 0.92, 1.12, 2.4]) round(hat, [Math.sin(a) * 0.137, 0.022, Math.cos(a) * 0.154], [0, a, 0], 0.72)
  hat.box('bone', [0.046, 0.064, 0.0016], [-0.098, 0.05, 0.106], [-0.16, -0.72, 0.2], [0.95, 0.9, 0.76]).box('plain', [0.013, 0.013, 0.001], [-0.0986, 0.051, 0.1072], [-0.16, -0.72, 0.98], [0.42, 0.03, 0.03])
  for (const [x, y, z, turn] of [[0.045, 0.092, 0.121, 0.3], [-0.02, 0.123, 0.114, -0.15]] as const) hat.shape('plain', lump(0.0095, 1, 1, 0.35, 1), [x, y, z], [-0.1, turn, 0], NIGHT)
}
/** Where the hat sits on him, and how: down over one eye, the one that is money */
export const HAT = { at: [0, 0.112, -0.016], turn: [0.07, 0.1, 0.085] } as const

/** Where the tails of his coat hang from. Where the burner does, which goes over on its own to push him about. And the door of the stove behind his ribs. */
export const TAILS = { y: -0.345 } as const, BURNER = { y: -0.53, z: -0.012, mouth: -0.262, wide: 0.112 } as const, STOVE = { at: [0, -0.165, 0.128] as V, wide: 0.05 } as const

function trunk() {
  const kit = new Joiner(929, true), tail = new Joiner(937), thruster = new Joiner(941), r = dice(947)
  // A backbone, all the way down, with nothing in front of it but what he runs on
  for (let i = 0; i < 13; i++) { const y = 0.36 - i * 0.064, z = -0.1 - Math.sin((i + 1) / 13 * Math.PI) * 0.035; kit.rod('iron', [0.043, 0.036, 0.04], [0, y, z], undefined, 12, i % 2 ? STEEL : BLUED).rod('iron', [0.024, 0.024, 0.03], [0, y - 0.033, z], undefined, 9, BLUED).box('iron', [0.018, 0.026, 0.05], [0, y - 0.006, z - 0.05], [0.4, 0, 0], STEEL); for (const s of [-1, 1]) kit.box('iron', [0.05, 0.015, 0.02], [s * 0.052, y, z - 0.012], [0, s * 0.4, s * 0.22], BLUED) }
  // Hoops for ribs. The bottom two stop short, for getting at the stove.
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 0.215 - i * 0.069, w = 0.232 + Math.sin((i + 1) / 7 * Math.PI) * 0.05, front = 0.178 - i * 0.004, open = i > 3 ? 0.42 : 0.12, line = Array.from({ length: 9 }, (_, k): V => { const a = MathUtils.lerp(Math.PI - 0.16, open, k / 8), low = (1 - Math.cos(a)) / 2; return [s * Math.sin(a) * w, y - (1 - low) * 0.05 - Math.sin(a) * 0.012, -0.016 + Math.cos(a) * (Math.cos(a) > 0 ? front : 0.112)] }); kit.strap('iron', line, 0.031, 0.013, [0, 1, 0], i % 2 ? BLUED : STEEL, 24); const end = line[8]; if (i > 3) kit.shape('iron', lump(0.018, 1, 1, 0.8, 1), end, undefined, STEEL); kit.shape('iron', lump(0.009, 1, 1, 1, 0), [line[7][0] * 1.01, line[7][1], line[7][2] + 0.008], undefined, BRIGHT) }
  // A breastplate in two halves, off a safe, bolted to a bar down the middle
  kit.box('iron', [0.052, 0.3, 0.028], [0, 0.085, 0.182], [-0.03, 0, 0], BLUED); for (let i = 0; i < 5; i++) kit.shape('iron', new CylinderGeometry(0.0115, 0.0115, 0.012, 6), [0, 0.205 - i * 0.058, 0.2], [Math.PI / 2, 0, 0], BRIGHT)
  for (const s of [-1, 1]) {
    plate(kit, { from: s * 0.2, to: s * 1.22, top: 0.292, low: 0.075, rx: [0.235, 0.292], rz: [0.158, 0.212], at: [0, 0, -0.012], cut: 0.045, rivets: 4 }); plate(kit, { from: s * 1.72, to: s * 2.86, top: 0.3, low: 0.02, rx: [0.245, 0.285], rz: [0.15, 0.19], at: [0, 0, -0.03], tint: BLUED, cut: 0.05, rivets: 3 })
    // Shoulders: a ball in a cup, a ram to lift it, and three plates over the top like something off a boiler
    kit.shape('iron', lump(0.082, 1, 1, 1, 2), [s * 0.352, 0.228, -0.02], undefined, BLUED).shape('iron', new TorusGeometry(0.076, 0.013, 7, 22), [s * 0.318, 0.23, -0.02], [0, Math.PI / 2, 0], STEEL).between('iron', [s * 0.06, 0.262, 0.15], [s * 0.3, 0.27, 0.03], 0.017, 9, 0.017, STEEL).between('iron', [s * 0.05, 0.27, -0.12], [s * 0.3, 0.262, -0.05], 0.017, 9, 0.017, STEEL); ram(kit, [s * 0.262, 0.03, 0.105], [s * 0.345, 0.182, 0.05], 0.018)
    for (let j = 0; j < 3; j++) { const cap = new SphereGeometry(0.134 - j * 0.008, 18, 6, 0, Math.PI * 2, 0, 0.98).scale(1.02, 0.74, 1.04); kit.shape('iron', cap, [s * (0.352 + j * 0.043), 0.236 - j * 0.047, -0.02], [0, 0, s * (-0.36 - j * 0.27)], j % 2 ? BLUED : STEEL) } for (let j = 0; j < 5; j++) { const a = -1.1 + j * 0.55; kit.shape('iron', lump(0.0095, 1, 1, 1, 0), [s * (0.36 + Math.cos(a) * 0.078), 0.292 - Math.abs(a) * 0.01, -0.02 + Math.sin(a) * 0.092], undefined, BRIGHT) }
    // Below his ribs there is only this to keep the top of him over the bottom
    ram(kit, [s * 0.11, -0.4, 0.085], [s * 0.172, -0.135, 0.105], 0.0225, 0.5); ram(kit, [s * 0.13, -0.4, -0.09], [s * 0.2, -0.12, -0.06], 0.0225, 0.5); kit.cord('plain', [[s * 0.05, -0.06, -0.05], [s * 0.115, -0.2, -0.015], [s * 0.075, -0.3, 0.03], [s * 0.05, -0.42, -0.03]], 0.0135, s > 0 ? HOSE : [0.3, 0.07, 0.04], 7).cord('plain', [[s * 0.03, -0.1, -0.06], [s * 0.07, -0.24, -0.09], [s * 0.04, -0.42, -0.07]], 0.011, HOSE, 6)
    // Hips, for legs nobody ever ordered. They were blanked off.
    kit.shape('iron', new CylinderGeometry(0.062, 0.07, 0.042, 18), [s * 0.196, -0.452, -0.012], [0, 0, s * -1.25], STEEL).shape('iron', new CylinderGeometry(0.042, 0.042, 0.014, 6), [s * 0.22, -0.46, -0.012], [0, 0, s * -1.25], BLUED); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; kit.shape('iron', lump(0.0085, 1, 1, 1, 0), [s * (0.217 + Math.cos(a) * 0.016), -0.458 + Math.cos(a) * 0.05, -0.012 + Math.sin(a) * 0.053], undefined, BRIGHT) }
  }
  // The stove. It has a door with bars, and you can see in.
  kit.rod('iron', [0.074, 0.082, 0.2], [0, -0.13, 0.03], undefined, 16, BLUED).shape('iron', lump(0.074, 1, 0.55, 1, 2), [0, -0.03, 0.03], undefined, BLUED).rod('iron', [0.086, 0.086, 0.016], [0, -0.07, 0.03], undefined, 16, STEEL).rod('iron', [0.09, 0.09, 0.016], [0, -0.228, 0.03], undefined, 16, STEEL).ring('iron', 0.062, 0.012, [STOVE.at[0], STOVE.at[1], STOVE.at[2] - 0.004], undefined, 24, STEEL).ring('brass', 0.0605, 0.0085, [STOVE.at[0], STOVE.at[1], STOVE.at[2] + 0.01], undefined, 24, GILT); for (const x of [-0.026, 0, 0.026]) kit.box('iron', [0.0085, 0.1, 0.008], [x, STOVE.at[1], STOVE.at[2] + 0.01], undefined, BLUED)
  kit.cord('brass', [[0.05, -0.02, 0.05], [0.09, 0.02, 0.03], [0.07, 0.09, -0.04], [0.02, 0.12, -0.09]], 0.0115, GILT, 7).cord('brass', [[-0.05, -0.02, 0.05], [-0.1, 0.04, 0.04], [-0.06, 0.12, -0.03], [-0.02, 0.17, -0.09]], 0.0115, GILT, 7)
  // The rope came with the job
  for (let i = 0; i < 2; i++) kit.shape('canvas', new TorusGeometry(0.118 + i * 0.008, 0.0165, 6, 26).scale(1, 0.95, 1), [0, 0.422 - i * 0.03, -0.034], [Math.PI / 2 + 0.1, 0.06 - i * 0.05, 0], HEMP); for (let i = 0; i < 13; i++) kit.shape('canvas', new TorusGeometry(0.026, 0.0098, 5, 10), [-0.108 - i * 0.0035, 0.398 - i * 0.0172, 0.066 + i * 0.0045], [Math.PI / 2 - 0.2, 0.18, 0], HEMP); kit.cord('canvas', [[-0.152, 0.18, 0.12], [-0.168, 0.09, 0.168], [-0.16, 0.0, 0.198], [-0.174, -0.12, 0.196], [-0.166, -0.22, 0.186]], 0.0155, HEMP, 7); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; kit.cord('canvas', [[-0.166, -0.21, 0.186], [-0.166 + Math.sin(a) * 0.012, -0.24, 0.186 + Math.cos(a) * 0.012], [-0.166 + Math.sin(a) * 0.027, -0.268 - (i % 3) * 0.009, 0.186 + Math.cos(a) * 0.022]], 0.0042, HEMP, 4) }
  // One side of a cape. The other side has been through a door.
  const hem = Array.from({ length: 60 }, () => r()), cape = (u: number, v: number): V => { const a = MathUtils.lerp(0.95, Math.PI + 0.5, u), side = Math.abs(Math.sin(a)), rag = hem[Math.round(u * 57)] * 0.13; return [0.03 + Math.sin(a) * (0.17 + v ** 0.6 * 0.3 + wave(a, 7, 1) * 0.016 * v), 0.372 - v ** 1.5 * (0.36 + rag * v + (1 - side) * 0.12), -0.035 + Math.cos(a) * (0.13 + v ** 0.7 * 0.16 + wave(a, 8, 3) * 0.014 * v)] }
  drape(kit, sheet(36, 9, (u, v) => cape(1 - u, v), 0.009), DUST, [0, 0, 0], undefined, INNER, (_x, y) => (0.12 - y) * 2)
  // One belt of rounds across him, and one round his middle with a buckle nobody could call modest
  { const line = Array.from({ length: 15 }, (_, i): V => { const t = i / 14, a = MathUtils.lerp(-0.95, 1.2, t); return [Math.sin(a) * (0.335 - t ** 2 * 0.11), 0.27 - t * 0.635, -0.02 + Math.cos(a) * (0.243 - t ** 2 * 0.05)] }); kit.strap('velvet', line, 0.046, 0.012, [0, 1, 0], BELT, 26); line.slice(1, 14).forEach((p, i) => { const n = new Vector3(p[0] * 0.55, 0, p[2] + 0.02).normalize(); round(kit, [p[0] + n.x * 0.018, p[1] + 0.004, p[2] + n.z * 0.018], [0, Math.atan2(n.x, n.z), 0.62], i === 4 || i === 9 ? 0.01 : 1.12) }) }
  const hips = Array.from({ length: 25 }, (_, i): V => { const a = i / 24 * Math.PI * 2; return [Math.sin(a) * 0.206, -0.378 - Math.sin(a) * 0.022, -0.012 + Math.cos(a) * 0.158] }); kit.strap('velvet', hips, 0.06, 0.016, [0, 1, 0], BELT, 40).shape('brass', new CylinderGeometry(0.052, 0.052, 0.016, 8), [0, -0.378, 0.162], [Math.PI / 2, Math.PI / 8, 0], GILT).ring('brass', 0.046, 0.0065, [0, -0.378, 0.171], undefined, 8, GILT); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, point = new ConeGeometry(0.0125, 0.034, 4, 1); point.translate(0, 0.017, 0); point.scale(1, 1, 0.4); kit.shape('iron', point, [0, -0.378, 0.173], [0, 0, a], BRIGHT) }
  // A pelvis, out of plate, and a holster with nothing in it, because it would not go back in
  kit.shape('iron', lump(0.2, 0.98, 0.46, 0.74, 2), [0, -0.43, -0.012], undefined, STEEL).rod('iron', [0.112, 0.094, 0.05], [0, -0.508, -0.012], undefined, 18, BLUED).box('iron', [0.07, 0.06, 0.02], [0, -0.45, 0.136], [0.35, 0, 0], BLUED)
  kit.shape('velvet', new CylinderGeometry(0.052, 0.034, 0.24, 9), [-0.262, -0.49, 0.03], [0.12, 0, -0.14], BELT).shape('velvet', new TorusGeometry(0.052, 0.009, 6, 16).scale(1, 1, 1.4), [-0.278, -0.374, 0.044], [Math.PI / 2 + 0.12, -0.14, 0], [0.32, 0.17, 0.09]).cord('velvet', [[-0.24, -0.6, 0.02], [-0.19, -0.62, 0.075], [-0.12, -0.61, 0.08]], 0.007, BELT, 5)
  // The tails of his coat: from the belt, at the back, and no further than they have to. Half of it, drawn twice, the second time in a mirror.
  const torn = Array.from({ length: 40 }, () => r()), skirt = (u: number, v: number): V => { const a = MathUtils.lerp(Math.PI * 0.6, Math.PI - 0.05, u), t = v * (1 - torn[Math.round(u * 26)] * 0.3 * MathUtils.smoothstep(v, 0.6, 1)), wide = 0.23 + t * 0.09 + wave(a, 9, 1.3) * 0.03 * t, deep = 0.182 + t * 0.14 + wave(a, 8, 0.4) * 0.034 * t; return [Math.sin(a) * wide + (1 - u) * 0.01, 0.0 - t * 0.44, -0.02 + Math.cos(a) * deep] }
  drape(tail, sheet(18, 11, (u, v) => skirt(1 - u, v), 0.01), DUST, [0, 0, 0], undefined, INNER, (_x, y) => (-0.16 - y) * 2.6)
  // And what holds him up. A gimbal, a bell with the enamel burnt off it, four fins, and a pair of little ones for corners.
  const bell = (u: number, v: number): V => { const a = u * Math.PI * 2, wide = 0.056 + v ** 1.7 * (BURNER.wide - 0.056); return [Math.sin(a) * wide, -0.098 + v * (BURNER.mouth + 0.098), Math.cos(a) * wide] }
  thruster.shape('iron', lump(0.07, 1, 0.8, 1, 2), [0, -0.018, 0], undefined, BLUED).ring('iron', 0.09, 0.0135, [0, -0.03, 0], [Math.PI / 2, 0, 0], 26, STEEL).rod('iron', [0.074, 0.06, 0.06], [0, -0.076, 0], undefined, 18, STEEL).shape('iron', sheet(26, 7, (u, v) => bell(1 - u, v), 0.008, 0.9, true), [0, 0, 0], undefined, BLUED); for (const v of [0.34, 0.62, 1]) { const [, y, wide] = bell(0, v); thruster.ring('iron', wide + 0.002, v === 1 ? 0.0085 : 0.0055, [0, y, 0], [Math.PI / 2, 0, 0], 28, v === 1 ? BRIGHT : STEEL) } thruster.shape('plain', new CylinderGeometry(0.066, 0.066, 0.004, 18), [0, -0.158, 0], undefined, NIGHT)
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); thruster.box('iron', [0.007, 0.1, 0.05], [s * 0.11, -0.152, c * 0.11], [0.32 * c, a, 0], STEEL); ram(thruster, [s * 0.09, -0.028, c * 0.09], [s * 0.084, -0.168, c * 0.084], 0.0095) }
  for (const s of [-1, 1]) thruster.cord('brass', [[s * 0.05, -0.05, 0.02], [s * 0.115, -0.045, 0.016], [s * 0.142, -0.08, 0]], 0.0105, GILT, 7).rod('iron', [0.0185, 0.034, 0.07], [s * 0.146, -0.118, 0], [0, 0, s * 0.12], 14, BLUED).ring('iron', 0.034, 0.005, [s * 0.15, -0.153, 0], [Math.PI / 2, 0, 0], 16, BRIGHT)
  return { trunk: kit.build(), tail: tail.build(), thruster: thruster.build() }
}

function arm() {
  const upper = new Joiner(983), fore = new Joiner(991), elbow = new Joiner(997), brace = new Joiner(1009)
  // No sleeves, and no reason for any. The far end of each is up, and each is a metre long, to be pulled to fit.
  upper.rod('iron', [0.032, 0.036, 0.98], [0, 0, 0], undefined, 12, BLUED); ram(upper, [0.062, -0.43, 0], [0.056, 0.42, 0], 0.03, 0.58, STEEL); ram(upper, [-0.032, -0.4, -0.05], [-0.028, 0.4, -0.046], 0.023, 0.5)
  for (const y of [-0.4, 0.36]) upper.rod('iron', [0.074, 0.074, 0.085], [0.008, y, -0.004], undefined, 16, STEEL); plate(upper, { from: -2.3, to: -0.15, top: 0.2, low: -0.36, rx: [0.076, 0.098], rz: [0.076, 0.098], cut: 0.05 }); upper.cord('plain', [[0.02, -0.46, 0.06], [0.05, -0.2, 0.074], [0.03, 0.1, 0.06], [0.05, 0.44, 0.05]], 0.0105, HOSE, 6).cord('plain', [[0.0, -0.46, 0.066], [0.02, -0.12, 0.082], [0.0, 0.2, 0.062], [0.02, 0.44, 0.056]], 0.0085, [0.3, 0.07, 0.04], 6)
  // Two bones, the way anybody has, and a ram up the middle of them for the fist
  for (const s of [-1, 1]) fore.rod('iron', [0.016, 0.022, 0.96], [s * 0.034, 0, -0.006], [0, 0, s * 0.012], 10, STEEL); ram(fore, [0, -0.4, 0.034], [0, 0.42, 0.024], 0.026, 0.6); for (const y of [-0.4, 0.1, 0.42]) fore.rod('iron', [y > 0.3 ? 0.052 : 0.06, y > 0.3 ? 0.052 : 0.06, y > 0 ? 0.045 : 0.08], [0, y, 0.002], undefined, 16, BLUED)
  plate(fore, { from: 1.75, to: 4.55, top: 0.33, low: -0.3, rx: [0.062, 0.088], rz: [0.062, 0.088], cut: 0.05, rivets: 4 }); fore.ring('brass', 0.055, 0.0075, [0, 0.455, 0.002], [Math.PI / 2, 0, 0], 18, GILT).cord('plain', [[0.05, -0.44, 0.02], [0.066, -0.1, 0.045], [0.044, 0.44, 0.03]], 0.0095, HOSE, 6)
  elbow.shape('iron', new CylinderGeometry(0.066, 0.066, 0.098, 20), [0, 0, 0], [0, 0, Math.PI / 2], BLUED).shape('iron', lump(0.07, 0.8, 1, 1, 2), [0, 0, 0], undefined, STEEL); for (const s of [-1, 1]) { elbow.shape('iron', new CylinderGeometry(0.05, 0.05, 0.02, 20), [s * 0.056, 0, 0], [0, 0, Math.PI / 2], STEEL).shape('brass', new CylinderGeometry(0.023, 0.023, 0.018, 6), [s * 0.071, 0, 0], [0, 0, Math.PI / 2], GILT); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; elbow.shape('iron', lump(0.0072, 1, 1, 1, 0), [s * 0.068, Math.sin(a) * 0.0365, Math.cos(a) * 0.0365], undefined, BRIGHT) } }
  // The other one has a revolver to swing. It is more of a crane.
  brace.rod('iron', [0.058, 0.064, 0.98], [0, 0, 0], undefined, 16, BLUED); for (let i = 0; i < 4; i++) { const a = 0.785 + i * 1.571, x = Math.sin(a), z = Math.cos(a); ram(brace, [x * 0.1, -0.4, z * 0.1], [x * 0.084, 0.4, z * 0.084], 0.0265, 0.56, i % 2 ? BLUED : STEEL) }
  for (const [y, r, long] of [[-0.42, 0.13, 0.1], [0.02, 0.122, 0.055], [0.41, 0.112, 0.07]] as const) brace.rod('iron', [r, r, long], [0, y, 0], undefined, 22, STEEL).ring('iron', r, 0.009, [0, y - long / 2, 0], [Math.PI / 2, 0, 0], 22, BLUED).ring('iron', r, 0.009, [0, y + long / 2, 0], [Math.PI / 2, 0, 0], 22, BLUED); brace.ring('brass', 0.112, 0.01, [0, 0.47, 0], [Math.PI / 2, 0, 0], 22, GILT)
  for (const at of [0.5, 2.6, 4.7]) plate(brace, { from: at, to: at + 1.35, top: 0.34, low: -0.34, rx: [0.13, 0.146], rz: [0.13, 0.146], cut: 0.05, rivets: 4 }); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.14; brace.cord('plain', [[Math.sin(a) * 0.09, -0.48, Math.cos(a) * 0.09], [Math.sin(a) * 0.14, -0.1, Math.cos(a) * 0.14], [Math.sin(a) * 0.126, 0.3, Math.cos(a) * 0.126], [Math.sin(a) * 0.08, 0.5, Math.cos(a) * 0.08]], 0.0125, i ? HOSE : [0.3, 0.07, 0.04], 6) }
  return { upper: upper.build(), fore: fore.build(), elbow: elbow.build(), brace: brace.build() }
}


/** The revolver, in its own metres, pointing down -Z. It goes round on PIN, and the drum goes round on AXLE. */
export const PIN = [0, -0.078, 0.035] as const, AXLE = [0, 0.05, -0.062] as const, CRANE = [-0.05, -0.028, -0.062] as const, COCK = [0, 0.098, 0.062] as const, SIX_MUZZLE: V = [0, 0.05 + 0.044, -0.7]
const BORE = 0.094, FLUTED = 0.092
function gun() {
  const g = new Joiner(1019), drum = new Joiner(1021), hammer = new Joiner(1031), yoke = new Joiner(1033), sinew = new Joiner(1039), brass = new Joiner(1049), back = [Math.PI / 2, 0, 0] as V
  // Eight-sided, as long as his arm, and heavier than whoever is holding it needs it to be
  const tube = new CylinderGeometry(0.041, 0.045, 0.5, 8, 1); tube.rotateY(Math.PI / 8); g.shape('iron', tube, [0, BORE, -0.43], [-Math.PI / 2, 0, 0], BLUED).shape('iron', new CylinderGeometry(0.047, 0.047, 0.036, 16), [0, BORE, -0.682], back, STEEL).shape('iron', new TorusGeometry(0.033, 0.011, 8, 18), [0, BORE, -0.7], undefined, STEEL).shape('plain', new CylinderGeometry(0.026, 0.026, 0.01, 16), [0, BORE, -0.6985], back, NIGHT)
  g.box('iron', [0.03, 0.05, 0.36], [0, BORE - 0.052, -0.39], undefined, BLUED).rod('iron', [0.0145, 0.0145, 0.34], [0, BORE - 0.083, -0.4], back, 10, STEEL).rod('brass', [0.02, 0.02, 0.022], [0, BORE - 0.083, -0.575], back, 10, GILT).box('iron', [0.012, 0.034, 0.05], [0, BORE + 0.052, -0.655], [0.24, 0, 0], STEEL)
  for (const [z, long] of [[-0.24, 0.02], [-0.47, 0.014], [-0.62, 0.014]] as const) { const band = new CylinderGeometry(0.049, 0.049, long, 8, 1); band.rotateY(Math.PI / 8); g.shape('brass', band, [0, BORE, z], back, GILT) } for (const s of [-1, 1]) g.cord('brass', [[s * 0.0405, BORE + 0.012, -0.26], [s * 0.042, BORE - 0.014, -0.32], [s * 0.042, BORE + 0.014, -0.38], [s * 0.042, BORE - 0.012, -0.44]], 0.0038, GILT, 5)
  // A frame round the drum: over it, under it, behind it and in front
  g.box('iron', [0.05, 0.022, 0.26], [0, AXLE[1] + 0.106, -0.055], undefined, BLUED).box('iron', [0.058, 0.17, 0.03], [0, 0.068, -0.17], undefined, BLUED).box('iron', [0.046, 0.022, 0.24], [0, AXLE[1] - 0.104, -0.05], undefined, BLUED).shape('iron', new CylinderGeometry(0.094, 0.09, 0.03, 26), [0, AXLE[1], 0.052], back, BLUED).box('iron', [0.05, 0.1, 0.07], [0, 0.03, 0.09], [0.2, 0, 0], BLUED).box('iron', [0.012, 0.022, 0.016], [0, AXLE[1] + 0.12, 0.05], undefined, STEEL)
  for (const [y, z] of [[0.062, 0.075], [-0.024, -0.13], [-0.03, 0.05]] as const) for (const s of [-1, 1]) g.shape('brass', new CylinderGeometry(0.0085, 0.0085, 0.007, 8), [s * 0.0265, y, z], [0, 0, Math.PI / 2], GILT)
  // Round the trigger, and it wants to be big: there is a finger as thick as a chair leg going to live in there
  g.shape('brass', new TorusGeometry(0.056, 0.0125, 9, 26), [...PIN], [0, Math.PI / 2, 0], GILT).box('iron', [0.012, 0.045, 0.011], [0, -0.052, 0.048], [0.42, 0, 0], STEEL)
  // What he used to hold it by, before there was no need
  const grip = (kit: Joiner) => { for (const [y, z, turn, w, h, d] of [[-0.05, 0.128, -0.5, 0.036, 0.1, 0.078], [-0.135, 0.172, -0.36, 0.038, 0.14, 0.078]] as const) kit.box('iron', [w, h, d], [0, y, z], [turn, 0, 0], BLUED); for (const s of [-1, 1]) kit.shape('velvet', lump(0.05, 0.34, 1.75, 0.68, 2), [s * 0.017, -0.115, 0.163], [-0.38, 0, 0], WOOD).shape('brass', new CylinderGeometry(0.0095, 0.0095, 0.008, 8), [s * 0.033, -0.11, 0.162], [0, 0, Math.PI / 2], GILT) }
  grip(g); g.shape('brass', lump(0.044, 0.82, 0.42, 0.95, 1), [0, -0.214, 0.198], [-0.3, 0, 0], GILT).ring('iron', 0.018, 0.0045, [0, -0.245, 0.204], undefined, 12, STEEL)
  // The drum, about its own middle, with something in every hole of it
  const cut = new Shape(), at = (i: number) => { const a = i / 72 * Math.PI * 2, k = 1 - Math.max(0, Math.cos(a * 6)) ** 5 * 0.17; return [Math.sin(a) * FLUTED * k, Math.cos(a) * FLUTED * k] as const }; cut.moveTo(...at(0)); for (let i = 1; i < 72; i++) cut.lineTo(...at(i)); cut.closePath(); const body = new ExtrudeGeometry(cut, { depth: 0.128, bevelSize: 0.004, bevelThickness: 0.005, bevelSegments: 2 }); body.translate(0, 0, -0.088); drum.shape('iron', body, [0, 0, 0], undefined, STEEL).shape('iron', new CylinderGeometry(FLUTED + 0.003, FLUTED + 0.003, 0.042, 36), [0, 0, 0.062], back, STEEL).shape('brass', new CylinderGeometry(0.02, 0.02, 0.196, 12), [0, 0, -0.004], back, GILT)
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, x = Math.sin(a) * 0.044, y = Math.cos(a) * 0.044, nose = new SphereGeometry(0.0165, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2); nose.rotateX(-Math.PI / 2); drum.shape('plain', new CylinderGeometry(0.0205, 0.0205, 0.004, 14), [x, y, -0.0945], back, NIGHT).shape('iron', nose, [x, y, -0.0945], undefined, [0.34, 0.34, 0.38]); drum.box('iron', [0.012, 0.01, 0.022], [Math.sin(a + Math.PI / 6) * (FLUTED + 0.001), Math.cos(a + Math.PI / 6) * (FLUTED + 0.001), 0.064], [0, 0, -a - Math.PI / 6], NIGHT)
    brass.shape('brass', new CylinderGeometry(0.0225, 0.0225, 0.0075, 14), [x, y, 0.0865], back, GILT).shape('iron', new CylinderGeometry(0.0075, 0.0075, 0.0025, 8), [x, y, 0.0915], back, STEEL) }
  // The hammer, about the pin through the bottom of it
  hammer.box('iron', [0.022, 0.072, 0.026], [0, 0.028, 0.006], [0.12, 0, 0], STEEL).cord('iron', [[0, 0.058, 0.006], [0, 0.08, 0.026], [0, 0.082, 0.058], [0, 0.094, 0.078]], 0.0105, STEEL, 7).box('iron', [0.03, 0.007, 0.026], [0, 0.0935, 0.068], [-0.28, 0, 0], STEEL).box('iron', [0.0085, 0.0085, 0.022], [0, 0.048, -0.016], undefined, BLUED)
  // Where it joins on: the end of his arm, a bracket off the side of that, and one pin, which goes past the guard, turns in, and goes through
  yoke.shape('iron', new CylinderGeometry(0.066, 0.074, 0.07, 20), [0.03, -0.045, 0.262], [Math.PI / 2, 0, 0], STEEL).shape('iron', lump(0.058, 1, 1, 0.9, 2), [0.046, -0.05, 0.218], undefined, BLUED).shape('iron', new CylinderGeometry(0.03, 0.03, 0.05, 14), [0.094, -0.064, 0.196], [0, 0, Math.PI / 2], STEEL).shape('brass', new CylinderGeometry(0.017, 0.017, 0.012, 6), [0.124, -0.064, 0.196], [0, 0, Math.PI / 2], GILT)
  yoke.strap('iron', [[0.098, -0.064, 0.2], [0.116, -0.07, 0.13], [0.114, -0.078, 0.075], [0.102, PIN[1], PIN[2]]], 0.05, 0.02, [0, 1, 0], STEEL, 14).shape('iron', new CylinderGeometry(0.0225, 0.0225, 0.19, 16), [0.012, PIN[1], PIN[2]], [0, 0, Math.PI / 2], BRIGHT).shape('iron', new CylinderGeometry(0.034, 0.034, 0.024, 18), [0.106, PIN[1], PIN[2]], [0, 0, Math.PI / 2], BLUED).shape('brass', new CylinderGeometry(0.02, 0.02, 0.012, 6), [0.123, PIN[1], PIN[2]], [0, 0, Math.PI / 2], GILT).shape('iron', new CylinderGeometry(0.031, 0.031, 0.018, 6), [-0.087, PIN[1], PIN[2]], [0, 0, Math.PI / 2], STEEL)
  ram(yoke, [0.07, -0.002, 0.226], [0.108, -0.05, 0.085], 0.0135)
  // What holds it still the rest of the time: cables, and a clamp on the end of each. They let go when they are told, and take hold again.
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, x = Math.sin(a), y = Math.cos(a), end: V = [x * 0.036, 0.014 + y * 0.072, -0.2 - (i % 3) * 0.03]; sinew.cord('plain', [[0.03 + x * 0.05, -0.045 + y * 0.05, 0], [0.022 + x * 0.054, -0.03 + y * 0.062, -0.075], [0.006 + x * 0.05, 0.0 + y * 0.07, -0.135 - (i % 3) * 0.022], end], 0.0105, i % 3 ? HOSE : [0.3, 0.07, 0.04], 6).shape('iron', lump(0.0165, 1, 1, 1.3, 1), end, undefined, STEEL).ring('iron', 0.0125, 0.004, [0.022 + x * 0.054, -0.03 + y * 0.062, -0.075], undefined, 10, BRIGHT) }
  return { gun: g.build(), drum: drum.build(), hammer: hammer.build(), yoke: yoke.build(), sinew: sinew.build(), brass: brass.build() }
}
/** Where the cables start from, on the end of his arm */
export const ROOTS = [0, 0, 0.25] as const

/** The other one, which is a hand, more or less, and was meant for opening safes */
export const BONY = [{ x: -0.078, z: -0.082, turn: 0.2, size: 1.12 }, { x: -0.027, z: -0.108, turn: 0.06, size: 1.34 }, { x: 0.027, z: -0.108, turn: -0.06, size: 1.36 }, { x: 0.077, z: -0.082, turn: -0.2, size: 1.16 }] as const
function hand() {
  const palm = new Joiner(1051), finger = new Joiner(1061), claw = new Joiner(1063)
  palm.box('iron', [0.142, 0.022, 0.1], [0, 0.008, -0.028], undefined, STEEL).box('iron', [0.112, 0.034, 0.07], [0, -0.004, 0.038], undefined, BLUED).box('iron', [0.05, 0.028, 0.06], [0.064, -0.012, 0.022], [0, -0.5, 0], BLUED).shape('iron', new CylinderGeometry(0.043, 0.043, 0.05, 16), [0, 0, 0.09], [Math.PI / 2, 0, 0], STEEL).ring('brass', 0.044, 0.006, [0, 0, 0.074], undefined, 18, GILT).shape('iron', lump(0.036, 1, 1, 1, 2), [0, 0, 0.122], undefined, BLUED)
  for (const { x, z, turn } of BONY) { palm.shape('iron', new CylinderGeometry(0.0205, 0.0205, 0.036, 14), [x, 0.004, z], [0, 0, Math.PI / 2], BLUED).between('iron', [x * 0.62, 0.024, 0.05], [x * 0.98, 0.026, z + 0.026], 0.0068, 7, 0.0068, BRIGHT).box('iron', [0.03, 0.02, 0.04], [x, 0.0, z + 0.03], [0, turn, 0], STEEL); for (const s of [-1, 1]) palm.shape('iron', lump(0.0085, 0.6, 1, 1, 0), [x + s * 0.0195, 0.004, z], undefined, BRIGHT) }
  palm.shape('iron', new CylinderGeometry(0.026, 0.026, 0.008, 6), [0, 0.021, -0.022], undefined, BLUED).cord('plain', [[0.03, -0.022, 0.1], [0.036, -0.026, 0.03], [0.02, -0.018, -0.03]], 0.0075, HOSE, 6).cord('plain', [[-0.03, -0.022, 0.1], [-0.036, -0.026, 0.03], [-0.02, -0.018, -0.03]], 0.0075, HOSE, 6)
  finger.box('iron', [0.0225, 0.022, 0.104], [0, 0.002, -0.066], undefined, STEEL).box('iron', [0.026, 0.008, 0.07], [0, 0.0155, -0.064], undefined, BLUED).between('iron', [0, -0.013, -0.02], [0, -0.0135, -0.132], 0.0048, 7, 0.0048, BRIGHT).shape('iron', new CylinderGeometry(0.0172, 0.0172, 0.03, 12), [0, 0.002, -0.148], [0, 0, Math.PI / 2], BLUED).shape('brass', new CylinderGeometry(0.0082, 0.0082, 0.036, 6), [0, 0.002, -0.148], [0, 0, Math.PI / 2], GILT)
  claw.box('iron', [0.0195, 0.0185, 0.06], [0, 0, -0.036], undefined, STEEL); const nail = new ConeGeometry(0.0125, 0.11, 4, 2); nail.rotateY(Math.PI / 4); nail.rotateX(-Math.PI / 2); nail.scale(1, 0.75, 1); claw.shape('iron', nail, [0, 0.004, -0.112], [-0.16, 0, 0], BRIGHT)
  return { palm: palm.build(), finger: finger.build(), claw: claw.build() }
}
type OutlawPart = MonsterPart | 'gun' | 'brace' | 'hat' | 'thruster' | 'drum' | 'hammer' | 'yoke' | 'sinew' | 'brass'
let built: Record<OutlawPart, Parts> | null = null
export const outlawParts = () => built ??= { ...head(), ...trunk(), ...arm(), ...gun(), ...hand() }

// ---- How he gets about -------------------------------------------------------------------------------
/** How far over the burner goes, in radians about his side and then about his front, to push him the way he is off to: it leans the other way */
export const pushing = (ahead: number, across: number): readonly [number, number] => [MathUtils.clamp(ahead * 0.1, -0.42, 0.42), MathUtils.clamp(-across * 0.1, -0.42, 0.42)]
/** How hard it is burning, from about 0.8 for keeping him where he is up to 1.7 flat out. `up` is metres a second, and coming down it is nearly off. */
export const burning = (t: number, speed: number, up = 0) => MathUtils.clamp(0.95 + Math.min(1, speed / 6) * 0.45 + MathUtils.clamp(up * 0.12, -0.35, 0.3), 0.55, 1.6) + Math.sin(t * 41) * 0.05 + Math.sin(t * 23 + 1) * 0.05
/** Every so often he touches his hat to somebody. 0 is on, 1 is as far down as it goes. */
export const hatTip = (t: number, who = 0) => { const k = ((t + who * 3.7) % 13.5) / 1.5; return k > 1 ? 0 : Math.sin(k * Math.PI) ** 2 }
/** One side of his coat. It is always a moment behind him, and there is usually some wind. */
export class Sway {
  fore = 0; over = 0
  private vf = 0; private vo = 0
  /** How fast he is going, forwards and sideways, in metres a second from where he is standing */
  step(dt: number, ahead: number, across: number, wind: number) {
    const d = Math.min(dt, 0.04), f = MathUtils.clamp(ahead * 0.17, -0.5, 1.05) + wind * 0.05, o = MathUtils.clamp(-across * 0.13, -0.6, 0.6) + wind * 0.022
    this.vf += ((f - this.fore) * 46 - this.vf * 5.2) * d; this.fore = MathUtils.clamp(this.fore + this.vf * d, -0.55, 1.25); this.vo += ((o - this.over) * 46 - this.vo * 5.2) * d; this.over = MathUtils.clamp(this.over + this.vo * d, -0.7, 0.7)
  }
}
