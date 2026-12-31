import { BufferAttribute, BufferGeometry, CylinderGeometry, LatheGeometry, TorusGeometry, Vector2 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Kit } from './cargoKit'

/**
 * WHAT IS PARKED DOWNTOWN. Rolled out of one sheet from the back bumper to the front one, with the arches cut out of it, a cabin
 * with pillars, and everything bolted on afterwards that a car has bolted on. The nose is towards +z, and nothing sticks out past
 * the box that people bump into: 1.84 across, 4.5 long, and as high as it always was.
 */
export type CarKind = 'saloon' | 'hatch' | 'van'
export const CAR_KINDS: readonly CarKind[] = ['saloon', 'hatch', 'van']
type P = [number, number, number]
/** Where the wheels are, how big, and how much room each one has got round it */
const AXLE = 1.42, TYRE = 0.33, ARCH = 0.4, WIDE = 0.92, LONG = 2.25, SILL = 0.22
const mix = (a: number, b: number, t: number) => a + (b - a) * t, step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Along a line of [where, how much] */
const along = (line: readonly (readonly [number, number])[], x: number) => { for (let i = 1; i < line.length; i++) if (x <= line[i][0]) return mix(line[i - 1][1], line[i][1], step(line[i - 1][0], line[i][0], x)); return line[line.length - 1][1] }
/** A sheet with rounded corners to it, from rows of places. It goes round to the left, seen from outside. */
export function sheet(rows: readonly (readonly P[])[]): BufferGeometry {
  const wide = rows[0].length, at = new Float32Array(rows.length * wide * 3), index: number[] = []; rows.forEach((row, j) => row.forEach((p, i) => at.set(p, (j * wide + i) * 3)))
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < wide; i++) { const a = j * wide + i, b = a + 1, c = a + wide, d = c + 1; index.push(a, b, d, a, d, c) }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(at, 3)); shape.setAttribute('uv', new BufferAttribute(new Float32Array(rows.length * wide * 2), 2)); shape.setIndex(index); shape.computeVertexNormals(); return shape
}
const PLAN: Record<CarKind, { /** How high the top of the body is, from the back to the front */ deck: readonly (readonly [number, number])[]; /** The cabin, from the side: back glass at the bottom and the top, then the windscreen at the top and the bottom */ cabin: readonly [number, number, number, number]; top: number; belt: number }> = {
  saloon: { deck: [[-2.25, 0.8], [-2.05, 0.9], [-1.5, 0.92], [0.9, 0.92], [1.5, 0.87], [2.05, 0.77], [2.25, 0.64]], cabin: [-1.5, -0.86, 0.36, 1.02], top: 1.46, belt: 0.9 },
  hatch: { deck: [[-2.25, 0.84], [-2.1, 0.92], [0.9, 0.92], [1.5, 0.89], [2.05, 0.8], [2.25, 0.66]], cabin: [-2.02, -1.5, 0.3, 1], top: 1.46, belt: 0.9 },
  van: { deck: [[-2.25, 0.86], [-2.18, 0.92], [1.3, 0.92], [1.75, 0.9], [2.1, 0.8], [2.25, 0.66]], cabin: [-2.12, -2.04, 0.92, 1.5], top: 1.95, belt: 0.92 },
}
/** How wide it is at a place along it: it comes in at the corners */
const girth = (z: number) => WIDE * (1 - 0.16 * Math.max(0, (Math.abs(z) - 1.82) / 0.43) ** 2.2)
/** The bottom edge of the side of it, which goes up and over each wheel */
const hem = (z: number) => { const off = Math.min(Math.abs(z - AXLE), Math.abs(z + AXLE)); return off < ARCH ? Math.max(SILL, TYRE + Math.sqrt(ARCH * ARCH - off * off)) : SILL + 0.05 * step(1.9, 2.25, Math.abs(z)) }
/** All of it in one piece. `rough` is for when it is a long way off. What each bit is goes in `coat`: how much it shines, and whether it was ever painted. */
export function carShape(kind: CarKind, rough = false): BufferGeometry {
  const { deck, cabin, top, belt } = PLAN[kind], paint = new Kit(), trim = new Kit(), glass = new Kit(), WHITE = '#ffffff'
  // ---- The body: sill, side, shoulder, and over the top of it
  const places: number[] = []; for (let i = 0; i <= (rough ? 10 : 44); i++) places.push(-LONG + i / (rough ? 10 : 44) * LONG * 2); for (const w of [-AXLE, AXLE]) for (const e of rough ? [-ARCH, -ARCH * 0.6, 0, ARCH * 0.6, ARCH] : [-ARCH, -ARCH * 0.96, ARCH * 0.96, ARCH]) places.push(w + e); places.sort((a, b) => a - b)
  const ring = (z: number): P[] => {
    const w = girth(z), low = Math.min(hem(z), 0.74), high = along(deck, z), waist = Math.max(low + 0.004, 0.62), crown = 0.03 * (1 - Math.abs(z) / 3)
    const half: [number, number][] = [[w * 0.965, low], [w, mix(low, waist, 0.35)], [w, waist], [w * 0.992, mix(waist, high, 0.45)], [w * 0.965, high - 0.045], [w * 0.92, high - 0.008], [w * 0.6, high + crown * 0.6], [0, high + crown]]
    return [...half.map(([x, y]): P => [x, y, z]), ...half.slice(0, -1).reverse().map(([x, y]): P => [-x, y, z])]
  }
  paint.shape(sheet(places.map(ring)).scale(1, 1, 1), WHITE, [0, 0, 0])
  // Closed off at both ends, with a bit of a curve to it
  for (const end of [-1, 1]) { const edge = ring(end * LONG), wall = [0, 0.4, 0.8, 1].map(t => edge.map(([x, y]): P => [x * (1 - t), mix(y, 0.5, t * 0.9), end * (LONG + 0.035 * Math.sin(t * Math.PI / 2))])); paint.shape(sheet(end > 0 ? wall : wall.map(r => [...r].reverse())), WHITE, [0, 0, 0]) }
  // Nothing in the arches but the dark, and something to stand on the ground
  trim.box([1.5, 0.3, 4.2], '#070809', [0, 0.4, 0]); for (const z of [-AXLE, AXLE]) trim.box([1.72, 0.42, 0.76], '#050506', [0, 0.52, z]); for (const s of [-1, 1]) trim.shape(new RoundedBoxGeometry(0.07, 0.11, 2, 2, 0.03), '#16181b', [s * (WIDE - 0.045), 0.25, 0])
  // ---- The cabin
  const [b0, b1, f1, f0] = cabin, inset = kind === 'van' ? 0.06 : 0.13, side = (y: number) => mix(WIDE - 0.085, WIDE - 0.085 - inset, (y - belt) / (top - belt)), heads = top - 0.05
  const outline = (y: number, out = 0): P[] => { const t = (y - belt) / (heads - belt), w = side(y) + out, back = mix(b0, b1, t) - out, front = mix(f0, f1, t) + out, r = 0.1; return [[w, y, back + r], [w, y, front - r], [w * 0.93, y, front - r * 0.25], [w * 0.5, y, front + 0.035], [0, y, front + 0.05], [-w * 0.5, y, front + 0.035], [-w * 0.93, y, front - r * 0.25], [-w, y, front - r], [-w, y, back + r], [-w * 0.93, y, back + r * 0.25], [0, y, back - 0.03], [w * 0.93, y, back + r * 0.25], [w, y, back + r]] }
  glass.shape(sheet([belt - 0.03, mix(belt, heads, 0.5), heads].map(y => outline(y).reverse())), kind === 'van' ? '#0c1013' : '#0b0f12', [0, 0, 0])
  // The roof, with a lip over the glass, and a bow in the middle of it
  const lid = (y: number, k: number, out: number): P[] => outline(heads, out).map(([x, , z]) => [x * k, y, (z - (b1 + f1) / 2) * k + (b1 + f1) / 2]); paint.shape(sheet([lid(heads - 0.015, 1, 0.012), lid(heads + 0.02, 1, 0.016), lid(top - 0.012, 0.965, 0.012), lid(top, 0.86, 0), lid(top, 0.4, 0), lid(top, 0.001, 0)].map(r => r.reverse())), WHITE, [0, 0, 0])
  /** A strip up the outside of the glass, from one place along it to another, straight or leaning */
  const pillar = (kit: Kit, z0: number, z1: number, w0: number, w1: number, tint: string) => { for (const s of [1, -1]) { const face = (y: number, z: number, w: number, o: number): P[] => [[s * (side(y) + o), y, z - w / 2], [s * (side(y) + o), y, z + w / 2]], rows = [face(belt - 0.02, z0, w0, 0.014), face(heads + 0.01, z1, w1, 0.014)]; kit.shape(sheet(s < 0 ? rows : rows.map(r => [...r].reverse())), tint, [0, 0, 0]) } }
  pillar(paint, f0 - 0.13, f1 - 0.09, 0.13, 0.1, WHITE); pillar(paint, b0 + (kind === 'van' ? 0.16 : 0.2), b1 + 0.14, 0.34, 0.2, WHITE); pillar(trim, mix(b0, f0, 0.55), mix(b1, f1, 0.52), 0.1, 0.08, '#101214'); if (kind === 'van') { pillar(paint, -1.2, -1.2, 1.5, 1.5, WHITE); pillar(trim, 0.0, 0.0, 0.07, 0.07, '#101214') }
  // Either side of the windscreen and of the back window, so that the roof is held up by something
  for (const s of [-1, 1]) for (const [z0, z1, e] of [[f0 - 0.02, f1 - 0.02, 1], [b0 + 0.02, b1 + 0.02, -1]] as const) { const long = Math.hypot(z1 - z0, heads - belt); paint.shape(new RoundedBoxGeometry(0.075, long + 0.03, 0.03, 2, 0.012), WHITE, [s * (side((belt + heads) / 2) - 0.05), (belt + heads) / 2, (z0 + z1) / 2 + e * 0.012], [Math.atan2(z1 - z0, heads - belt), 0, s * Math.atan2(inset, top - belt)]) }
  trim.shape(new RoundedBoxGeometry(1.5, 0.02, 0.06, 1, 0.008), '#0c0d0f', [0, belt + 0.015, f0 + 0.06]); for (const x of [-0.34, 0.26]) trim.box([0.56, 0.012, 0.016], '#0a0a0b', [x, belt + 0.05, f0 + 0.045], [0.2, 0.16, 0.06])
  if (!rough) {
  // ---- Where the doors are, and what you open them with
  const seam = (z: number, y0: number, y1: number, lean = 0) => { for (const s of [-1, 1]) trim.box([0.006, y1 - y0, 0.011], '#0b0b0c', [s * (girth(z) + 0.0005), (y0 + y1) / 2, z], [lean, 0, 0]) }
  const doors = kind === 'van' ? [0.98, 0.02, -1.0] : kind === 'hatch' ? [0.82, -0.62] : [0.84, -0.12, -0.96]; for (const z of doors) seam(z, SILL + 0.09, 0.88)
  for (const s of [-1, 1]) { trim.box([0.006, 0.011, doors[0] - doors[doors.length - 1]], '#0b0b0c', [s * (WIDE + 0.0005), SILL + 0.09, (doors[0] + doors[doors.length - 1]) / 2]).shape(new RoundedBoxGeometry(0.018, 0.045, 3.96, 1, 0.008), '#1c1e21', [s * (WIDE - 0.004), 0.53, 0]); for (const z of doors.slice(1)) trim.shape(new RoundedBoxGeometry(0.026, 0.028, 0.15, 2, 0.01), '#9aa0a4', [s * (WIDE + 0.002), 0.79, z + 0.14])
    // A mirror each, folded in, since nobody could be trusted
    paint.shape(new RoundedBoxGeometry(0.1, 0.12, 0.17, 3, 0.045), WHITE, [s * (WIDE - 0.055), belt + 0.115, f0 - 0.3]); trim.box([0.08, 0.03, 0.05], '#0d0e10', [s * (WIDE - 0.1), belt + 0.05, f0 - 0.3]); glass.box([0.07, 0.085, 0.006], '#5b6a74', [s * (WIDE - 0.055), belt + 0.115, f0 - 0.388]) }
  for (const z of kind === 'saloon' ? [1.06, -1.56] : [1.06]) trim.box([1.62, 0.006, 0.012], '#0b0b0c', [0, along(deck, z) + 0.02, z])
  }
  // ---- The front of it: lamps, a grille, a bumper, and who to complain about
  trim.shape(new RoundedBoxGeometry(1.0, 0.15, 0.05, 2, 0.02), '#08090a', [0, 0.585, LONG + 0.012]); if (!rough) for (let i = 0; i < 4; i++) trim.box([0.94, 0.009, 0.02], '#a9afb2', [0, 0.535 + i * 0.033, LONG + 0.036]); trim.shape(new CylinderGeometry(0.036, 0.036, 0.02, 14), '#c6cbce', [0, 0.587, LONG + 0.045], [Math.PI / 2, 0, 0])
  for (const s of [-1, 1]) {
    // A bowl, a bulb and a lens over the pair of them
    if (rough) trim.box([0.33, 0.14, 0.04], '#8d979c', [s * 0.66, 0.66, LONG], [0, s * 0.3, 0]); else trim.shape(new RoundedBoxGeometry(0.34, 0.15, 0.07, 3, 0.03), '#1a1c1e', [s * 0.66, 0.66, LONG - 0.03], [0, s * 0.3, 0]).shape(new LatheGeometry([[0, 0], [0.05, 0.012], [0.062, 0.045]].map(p => new Vector2(...p as [number, number])), 14), '#d7dbdc', [s * 0.61, 0.66, LONG - 0.012], [Math.PI / 2, 0, 0]).shape(new LatheGeometry([[0, 0], [0.04, 0.01], [0.05, 0.036]].map(p => new Vector2(...p as [number, number])), 12), '#d7dbdc', [s * 0.735, 0.66, LONG - 0.036], [Math.PI / 2, 0, 0]); if (!rough) glass.shape(new RoundedBoxGeometry(0.33, 0.14, 0.02, 2, 0.01), '#7f8a90', [s * 0.66, 0.66, LONG + 0.008], [0, s * 0.3, 0])
    trim.box([0.1, 0.05, 0.02], '#d98a20', [s * 0.81, 0.565, LONG - 0.065], [0, s * 0.6, 0]).shape(new RoundedBoxGeometry(0.3, 0.17, 0.05, 2, 0.02), '#8a1410', [s * 0.64, 0.7, -LONG - 0.028], [0, s * -0.05, 0]).box([0.28, 0.035, 0.052], '#c9b8b0', [s * 0.64, 0.665, -LONG - 0.03], [0, s * -0.05, 0])
  }
  for (const e of [-1, 1]) { trim.shape(new RoundedBoxGeometry(1.7, 0.17, 0.16, 3, 0.05), '#1b1d20', [0, 0.36, e * (LONG - 0.03)]).box([0.46, 0.012, 0.012], '#8d9396', [0, 0.45, e * (LONG + 0.05)]).box([0.52, 0.12, 0.012], e > 0 ? '#c9c7b8' : '#c8b24a', [0, e > 0 ? 0.37 : 0.62, e * (LONG + 0.056)]); if (!rough) for (let i = 0; i < 6; i++) trim.box([0.038, 0.07, 0.006], '#1a1c22', [-0.17 + i * 0.068, e > 0 ? 0.37 : 0.62, e * (LONG + 0.064)]) }
  trim.tube([0.032, 0.032, 0.24], '#6b6460', [-0.56, 0.24, -LONG + 0.05], [Math.PI / 2, 0, 0], 10).tube([0.004, 0.006, 0.5], '#0d0e0f', [0.5, top + 0.18, b1 + 0.2], [-0.5, 0, 0], 4)
  // ---- Four wheels
  for (const s of [-1, 1]) for (const [n, z] of [-AXLE, AXLE].entries()) {
    const flat: P = [0, 0, Math.PI / 2], x = s * 0.8; if (rough) { trim.shape(new CylinderGeometry(TYRE, TYRE, 0.21, 12), '#121314', [x, TYRE, z], flat).shape(new CylinderGeometry(0.2, 0.2, 0.22, 10), '#6d7274', [x, TYRE, z], flat); continue } trim.shape(new LatheGeometry([[0.2, -0.1], [0.3, -0.105], [0.325, -0.085], [TYRE, -0.05], [TYRE, 0.05], [0.325, 0.085], [0.3, 0.105], [0.2, 0.1]].map(p => new Vector2(...p as [number, number])), 26), '#121314', [x, TYRE, z], flat)
      .shape(new CylinderGeometry(0.15, 0.15, 0.03, 18), '#5a5450', [x + s * 0.02, TYRE, z], flat).shape(new TorusGeometry(0.2, 0.016, 6, 26), '#9aa0a3', [x + s * 0.1, TYRE, z], [0, Math.PI / 2, 0]).shape(new CylinderGeometry(0.045, 0.05, 0.05, 12), '#8d9396', [x + s * 0.085, TYRE, z], flat)
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + n * 0.5 + s; trim.shape(new RoundedBoxGeometry(0.026, 0.17, 0.052, 1, 0.01), '#9aa0a3', [x + s * 0.085, TYRE + Math.cos(a) * 0.115, z + Math.sin(a) * 0.115], [a, 0, 0]) }
  }
  const parts = ([[paint, 0.5, 1], [trim, 0.14, 0], [glass, 1, 0]] as const).map(([kit, shine, painted]) => { const made = kit.build(), piece = made.index ? made.toNonIndexed() : made, n = piece.getAttribute('position').count, coat = new Float32Array(n * 2); for (let i = 0; i < n; i++) { coat[i * 2] = shine; coat[i * 2 + 1] = painted } piece.setAttribute('coat', new BufferAttribute(coat, 2)); piece.deleteAttribute('uv'); return piece })
  const whole = mergeVertices(mergeGeometries(parts), 1e-4); parts.forEach(p => p.dispose()); return whole
}
