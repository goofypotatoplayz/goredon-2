import { BufferAttribute, BufferGeometry, Color, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Cutter } from './arcadeKit'
import { dice, sheet } from './cargoTextures'
import { CHESTS, COUNTER_AT, HATCH_AT, HOOPS, isle, RACK_AT, RESET_AT, type Stood } from './clouds'

/** Everything that somebody has carried up here, or down here, and nailed to something. All of it is what washed off the outside of ships. */
type V = readonly [number, number, number]
type Pen = Cutter<'flat'>
const WOOD = ['#75674f', '#6a5c47', '#80725a', '#5f5544', '#786b57'], IRON = '#4b4a46', RUST = '#6f4a33', ROPE = '#968565', TIN = '#7e827d'
const stood = (p: Pen, s: Stood) => p.stand(s.x, s.y, s.z, s.yaw)
/** Nothing up here has a straight edge that has not been sat on */
const plank = (p: Pen, r: () => number, size: V, at: V, turn: V = [0, 0, 0]) => p.box('flat', [size[0] * (0.97 + r() * 0.06), size[1] * (0.9 + r() * 0.2), size[2] * (0.92 + r() * 0.16)], at, WOOD[Math.floor(r() * WOOD.length)], [turn[0] + (r() - 0.5) * 0.03, turn[1] + (r() - 0.5) * 0.03, turn[2] + (r() - 0.5) * 0.03])
const lashed = (p: Pen, at: V, r: number, up = 3) => { for (let i = 0; i < up; i++) p.rod('flat', [at[0], at[1] + i * 0.022, at[2]], [at[0] + 0.004, at[1] + i * 0.022 + 0.018, at[2] - 0.003], r, ROPE, 7) }

/** The rack, both posts with levers on, the counter's box and post, the boards: every bit of it that keeps still */
export function fixtures() {
  const p: Pen = new Cutter<'flat'>(), r = dice(77)
  // ---- The rack
  stood(p, RACK_AT); p.rod('flat', [-0.86, -0.5, 0], [-0.8, 2.02, -0.04], 0.062, WOOD[1], 7, 0.048).rod('flat', [0.84, -0.5, 0.03], [0.9, 1.66, 0.0], 0.058, WOOD[3], 7, 0.05).rod('flat', [-1.02, 1.3, 0.03], [1.07, 1.22, 0.02], 0.036, WOOD[2], 7).rod('flat', [0.1, -0.4, -0.75], [0.02, 1.27, -0.02], 0.04, WOOD[0], 6); lashed(p, [-0.82, 1.25, 0.0], 0.078, 4); lashed(p, [0.87, 1.18, 0.0], 0.072, 4); lashed(p, [0.02, 1.2, -0.01], 0.06, 3)
  for (const x of [-0.62, 0.62]) p.rod('flat', [x, 1.26, 0.02], [x * 1.01, 1.2, 0.2], 0.02, IRON, 6, 0.016).rod('flat', [x * 1.01, 1.2, 0.2], [x * 1.01, 1.29, 0.225], 0.015, IRON, 6, 0.012)
  plank(p, r, [1.02, 0.17, 0.03], [-0.02, 0.98, 0.06], [-0.1, 0, 0.03]); plank(p, r, [0.96, 0.17, 0.03], [0.03, 0.79, 0.065], [-0.1, 0, -0.02]); plank(p, r, [1.04, 0.15, 0.03], [0.0, 0.62, 0.07], [-0.1, 0, 0.015]); p.rod('flat', [-0.38, 0.5, 0.02], [-0.42, 1.28, 0.02], 0.018, WOOD[3], 5).rod('flat', [0.4, 0.5, 0.02], [0.38, 1.24, 0.02], 0.018, WOOD[3], 5)
  // A bucket, with something's spare poles in it
  p.rod('flat', [1.28, 0, 0.28], [1.28, 0.3, 0.28], 0.13, TIN, 10, 0.16); for (let i = 0; i < 4; i++) p.rod('flat', [1.24 + i * 0.03, 0.05, 0.26 + (i % 2) * 0.05], [1.1 + i * 0.13, 1.0 + r() * 0.45, 0.16 + r() * 0.2], 0.011, WOOD[i], 5)
  // ---- And everybody's own arms back
  for (const [s, tall] of [[RESET_AT, 0.86], [HATCH_AT, 0.92]] as const) { stood(p, s); p.box('flat', [0.34, tall, 0.3], [0, tall / 2 - 0.1, 0], WOOD[3], [0, 0.04, 0.015]); for (const y of [0.12, tall - 0.24]) p.box('flat', [0.365, 0.045, 0.325], [0, y, 0], RUST, [0, 0.04, 0.015]); plank(p, r, [0.62, 0.2, 0.025], [0.02, tall * 0.62, 0.17], [-0.06, 0, -0.03]); for (const x of [-0.2, 0.22]) p.rod('flat', [x, tall * 0.62, 0.18], [x, tall * 0.62, 0.19], 0.012, IRON, 6) }
  stood(p, HATCH_AT); p.rod('flat', [-0.5, -0.4, -0.3], [-0.42, 3.3, -0.34], 0.06, WOOD[0], 7, 0.045).rod('flat', [-0.5, 3.16, -0.34], [0.72, 3.34, -0.3], 0.045, WOOD[2], 7).wire([[0.6, 3.32, -0.3], [0.61, 1.6, -0.28], [0.58, 0.04, -0.3]], 0.016, ROPE, 5).rod('flat', [0.58, 3.22, -0.38], [0.58, 3.22, -0.22], 0.09, IRON, 9); for (let i = 0; i < 5; i++) p.rod('flat', [0.58, 0.0 + i * 0.03, -0.3], [0.58, 0.028 + i * 0.03, -0.3], 0.24 - i * 0.02, ROPE, 11)
  // ---- The counter
  stood(p, COUNTER_AT); p.rod('flat', [-0.3, -0.5, -0.04], [-0.27, 1.14, 0], 0.048, WOOD[2], 7).rod('flat', [0.34, -0.5, 0.0], [0.3, 1.18, -0.02], 0.052, WOOD[1], 7); plank(p, r, [1.08, 0.05, 0.3], [0, 1.12, 0], [0, 0, 0.02])
  // A tin box with a slot in the front of it
  p.box('flat', [0.98, 0.07, 0.24], [0, 1.18, 0.02], TIN, [0, 0, 0.02]).box('flat', [0.98, 0.07, 0.24], [0, 1.47, 0.02], TIN, [0, 0, 0.02]).box('flat', [0.1, 0.24, 0.24], [-0.44, 1.325, 0.02], TIN, [0, 0, 0.02]).box('flat', [0.1, 0.24, 0.24], [0.44, 1.325, 0.02], TIN, [0, 0, 0.02]).box('flat', [0.8, 0.24, 0.03], [0, 1.325, -0.09], '#22221f', [0, 0, 0.02])
  for (const [x, y] of [[-0.45, 1.19], [0.45, 1.2], [-0.45, 1.46], [0.45, 1.48]] as const) p.rod('flat', [x, y, 0.13], [x, y, 0.15], 0.014, RUST, 6)
  plank(p, r, [0.5, 0.15, 0.02], [-0.16, 1.6, 0.06], [-0.1, 0, 0.05])
  // And what the weather is going to do, off the bridge of something
  p.rod('flat', [0.3, 1.68, -0.03], [0.3, 1.68, 0.04], 0.15, '#6c5a38', 16).rod('flat', [0.3, 1.68, 0.03], [0.3, 1.68, 0.045], 0.128, '#c9c0a6', 16); for (let i = 0; i < 9; i++) { const a = -2.1 + i * 0.525; p.box('flat', [0.008, 0.026, 0.004], [0.3 + Math.sin(a) * 0.105, 1.68 + Math.cos(a) * 0.105, 0.047], i > 6 ? '#7a3027' : '#39352b', [0, 0, -a]) }
  // ---- Where the hoops start, and what they are for
  const j = isle('jetty'); p.stand(j.x - 1.2, j.top, j.z + 1.1, -0.9); p.rod('flat', [0, -0.5, 0], [0.05, 1.5, 0], 0.045, WOOD[2], 7); plank(p, r, [0.95, 0.19, 0.03], [0.04, 1.32, 0.05], [0, 0, 0.05]); plank(p, r, [0.88, 0.17, 0.03], [0.02, 1.12, 0.05], [0, 0, -0.03])
  return p.build()[0].shape
}
export interface Board { at: Vector3; yaw: number; wide: number; tall: number; turn: V; lines: readonly string[]; size: number }
const board = (s: Stood, x: number, y: number, z: number, wide: number, tall: number, turn: V, size: number, ...lines: string[]): Board => ({ at: new Vector3(s.x + x * Math.cos(s.yaw) + z * Math.sin(s.yaw), s.y + y, s.z - x * Math.sin(s.yaw) + z * Math.cos(s.yaw)), yaw: s.yaw, wide, tall, turn, lines, size })
/** Everything there is to know, in whatever paint there was */
export const BOARDS: readonly Board[] = [
  board(RACK_AT, 0, 0.805, 0.1, 1.0, 0.56, [-0.1, 0, 0.005], 44, 'ARMS OFF FIRST', 'ONE EACH SIDE', 'low to dive', 'one low to turn'),
  board(RESET_AT, 0.02, 0.537, 0.195, 0.58, 0.18, [-0.06, 0, -0.03], 62, 'ARMS BACK'), board(HATCH_AT, 0.02, 0.573, 0.195, 0.58, 0.18, [-0.06, 0, -0.03], 62, 'UP TO SHIP'), board(COUNTER_AT, -0.16, 1.602, 0.078, 0.46, 0.14, [-0.1, 0, 0.05], 62, 'D N A'),
  board({ x: isle('jetty').x - 1.2, y: isle('jetty').top, z: isle('jetty').z + 1.1, yaw: -0.9 }, 0.03, 1.225, 0.075, 0.9, 0.36, [0, 0, 0.01], 56, 'ALL EIGHT HOOPS', 'before it runs out', 'and his box opens'),
]
/** All of them on the one sheet, a strip each */
export function boardSheet() {
  return sheet(1024, BOARDS.length * 320, pen => {
    BOARDS.forEach((b, i) => {
      const r = dice(i * 7 + 3), high = 1024 * b.tall / b.wide, top = i * 320; pen.save(); pen.translate(0, top); pen.scale(1, 320 / high); pen.textAlign = 'center'; pen.textBaseline = 'middle'; const size = Math.min(high / b.lines.length * 0.86, 1024 / (Math.max(...b.lines.map(l => l.length)) * 0.5)), step = high / b.lines.length
      b.lines.forEach((line, n) => { pen.save(); pen.translate(512 + (r() - 0.5) * 40, step * (n + 0.52)); pen.rotate((r() - 0.5) * 0.035); pen.font = `${Math.round(size)}px Marker, sans-serif`; pen.fillStyle = n > 1 ? 'rgba(52,44,34,0.86)' : 'rgba(226,216,190,0.92)'; pen.fillText(line, 0, 0, 980); pen.restore() })
      // Worn off wherever it stuck up
      pen.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 240; k++) { pen.globalAlpha = 0.25 + r() * 0.6; pen.fillRect(r() * 1024, r() * high, 3 + r() * 46, 1 + r() * 3) } pen.restore()
    })
  }, false, true)
}
/** Ten figures round a drum, each on its side, so that the drum can lie on its */
export const drumSheet = () => sheet(640, 64, pen => { for (let i = 0; i < 10; i++) { const r = dice(i + 9); pen.fillStyle = i % 2 ? '#c8bea2' : '#c2b799'; pen.fillRect(i * 64, 0, 64, 64); pen.fillStyle = 'rgba(70,58,38,0.25)'; for (let k = 0; k < 14; k++) pen.fillRect(i * 64 + r() * 60, r() * 60, 1 + r() * 9, 1 + r() * 2); pen.save(); pen.translate(i * 64 + 32, 32); pen.rotate(Math.PI / 2); pen.font = '600 56px "Saira Condensed", sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = '#2b2620'; pen.fillText(String(i), 0, 3); pen.restore() } }, true, true)

/** A chest: what is stood on the cloud, and the lid, about its hinge. One of each does for all three. */
export function chestShapes() {
  const r = dice(23), body: Pen = new Cutter<'flat'>(), lid: Pen = new Cutter<'flat'>(), lock: Pen = new Cutter<'flat'>()
  for (let i = 0; i < 3; i++) { const y = 0.075 + i * 0.145; plank(body, r, [0.94, 0.138, 0.03], [0, y, 0.28]); plank(body, r, [0.94, 0.138, 0.03], [0, y, -0.28]); for (const s of [-1, 1]) plank(body, r, [0.03, 0.138, 0.55], [s * 0.455, y, 0]) } body.box('flat', [0.9, 0.02, 0.54], [0, 0.03, 0], '#2a241c')
  for (const x of [-0.33, 0.02, 0.35]) body.box('flat', [0.055, 0.45, 0.012], [x, 0.22, 0.302], x ? IRON : RUST).box('flat', [0.055, 0.45, 0.012], [x, 0.22, -0.302], IRON)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.box('flat', [0.06, 0.06, 0.06], [sx * 0.44, 0.02, sz * 0.27], RUST, [0, 0.1, 0]); for (const s of [-1, 1]) body.wire([[s * 0.475, 0.3, -0.1], [s * 0.52, 0.22, -0.06], [s * 0.52, 0.22, 0.07], [s * 0.475, 0.3, 0.1]], 0.013, ROPE, 5)
  // The lid hinges on the back edge, and it is not quite the size of the box
  const arch = [[0, 0.02], [0.13, 0.115], [0.31, 0.155], [0.49, 0.11], [0.6, 0.02]] as const; for (let i = 0; i < 4; i++) { const [z0, y0] = arch[i], [z1, y1] = arch[i + 1]; plank(lid, r, [0.97, 0.028, Math.hypot(z1 - z0, y1 - y0) + 0.01], [0, (y0 + y1) / 2, (z0 + z1) / 2], [-Math.atan2(y1 - y0, z1 - z0), 0, 0]); for (const x of [-0.33, 0.35]) lid.box('flat', [0.058, 0.012, Math.hypot(z1 - z0, y1 - y0) + 0.014], [x, (y0 + y1) / 2 + 0.018, (z0 + z1) / 2], IRON, [-Math.atan2(y1 - y0, z1 - z0), 0, 0]) }
  for (const s of [-1, 1]) lid.plate('flat', s > 0 ? [...arch].reverse().map(([z, y]): V => [s * 0.47, y, z]) : arch.map(([z, y]): V => [s * 0.47, y, z]), WOOD[3], p => [p[2], p[1]])
  lid.box('flat', [0.07, 0.13, 0.016], [0.02, -0.02, 0.612], RUST)
  lock.box('flat', [0.1, 0.105, 0.042], [0.02, 0.33, 0.335], '#5e5743', [0, 0, 0.09]).wire([[-0.012, 0.37, 0.335], [-0.014, 0.425, 0.33], [0.05, 0.43, 0.33], [0.055, 0.376, 0.335]], 0.01, IRON, 5).rod('flat', [0.02, 0.32, 0.355], [0.02, 0.32, 0.36], 0.013, '#1d1b17', 7)
  return { body: body.build()[0].shape, lid: lid.build()[0].shape, lock: lock.build()[0].shape }
}
/** What is left of a good many ropes, and a bag of something over each of them holding it up */
export function hoopShape() {
  const r = dice(61), all: BufferGeometry[] = [], tint = new Color(), rope = [new Color('#8f7f60'), new Color('#7b6c52'), new Color('#a08e6c')], dull = new Color(), cloth = ['#94826a', '#7d8378', '#86695a', '#9b907a'].map(c => new Color(c))
  const paint = (g: BufferGeometry, of: (i: number) => Color) => { const many = g.getAttribute('position').count, c = new Float32Array(many * 3); for (let i = 0; i < many; i++) { tint.copy(of(i)).multiplyScalar(0.92 + r() * 0.13); c.set([tint.r, tint.g, tint.b], i * 3) } g.setAttribute('color', new BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g }
  HOOPS.forEach((h, n) => {
    const turn = Math.atan2(h.way.x, h.way.z), ring = new TorusGeometry(h.r, 0.055, 5, 30), q = ring.getAttribute('position'); for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getY(i), q.getX(i)), k = 1 + Math.sin(a * 2 + n) * 0.035 + Math.sin(a * 5 + n * 3) * 0.012; q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) + Math.sin(a * 3 + n) * 0.05) }
    paint(ring, i => rope[(i * 7 + Math.floor(i / 3)) % 3]); ring.rotateY(turn); ring.translate(h.at.x, h.at.y, h.at.z); ring.computeVertexNormals(); all.push(ring.toNonIndexed())
    const p: Pen = new Cutter<'flat'>(); p.stand(h.at.x, h.at.y, h.at.z, turn); const top = h.r + 1.5 + r() * 0.5, lean = (r() - 0.5) * 0.7, c = cloth[n % 4]; for (const s of [-1, 1]) p.wire([[s * h.r * 0.55, h.r * 0.84, 0], [lean + s * 0.34, top - 0.5, 0]], 0.014, '#8f7f60', 4)
    // Somebody's old oilskins, sewn up in strips and blown into. Saggy underneath, with the net it is hung in.
    const sack = new SphereGeometry(0.66, 11, 9), at = sack.getAttribute('position'); for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i), a = Math.atan2(z, x), k = (1 - 0.085 * Math.abs(Math.sin(a * 5.5 + n)) * Math.max(0, 1 - Math.abs(y) * 1.3)) * (1 + Math.sin(a * 2 + y * 4 + n * 2) * 0.06), low = y < 0 ? 0.82 + 0.18 * Math.cos(y * 2.2) : 1; at.setXYZ(i, x * k * low, y * (y < 0 ? 1.28 : 1.02) + 0.05, z * k * low * 0.94) }
    paint(sack, i => { const strip = Math.floor(i % 12 / 2), dirt = at.getY(i) < -0.2 ? 0.72 : 1; return dull.copy(cloth[(strip + n) % 4]).multiplyScalar(dirt * (strip % 2 ? 0.94 : 1.03)) }); sack.rotateZ((r() - 0.5) * 0.3); sack.rotateY(turn); sack.translate(h.at.x + Math.cos(turn) * lean, h.at.y + top, h.at.z - Math.sin(turn) * lean); sack.computeVertexNormals(); all.push(sack.toNonIndexed())
    for (const k of [-0.24, 0.26]) p.wire(Array.from({ length: 13 }, (_, i): V => [lean + Math.cos(i / 6 * Math.PI) * 0.66 * Math.sqrt(1 - k * k), top + k, Math.sin(i / 6 * Math.PI) * 0.63 * Math.sqrt(1 - k * k)]), 0.012, '#6d5f48', 3)
    const bag = p.build()[0].shape; bag.deleteAttribute('uv'); all.push(bag.toNonIndexed())
  })
  return mergeGeometries(all)!
}
/** A crow: what is in the middle, and one wing, which does for both */
export function crowShapes() {
  const body: Pen = new Cutter<'flat'>(), wing: Pen = new Cutter<'flat'>()
  body.ball('flat', [0.105, 0.1, 0.23], [0, 0, 0.02], '#34332f', 1).ball('flat', [0.08, 0.078, 0.095], [0, 0.07, -0.22], '#3d3a33', 1, [0.3, 0, 0]).rod('flat', [0, 0.06, -0.29], [0, 0.03, -0.44], 0.032, '#86857c', 5, 0.006); for (const s of [-1, 1]) body.rod('flat', [s * 0.065, 0.095, -0.26], [s * 0.078, 0.098, -0.265], 0.017, '#b6ac92', 6).wire([[s * 0.04, -0.08, 0.05], [s * 0.05, -0.2, 0.09], [s * 0.05, -0.22, 0.0]], 0.006, IRON, 3)
  for (const [x, z, c] of [[-0.06, 0.42, '#2d2d2b'], [0.01, 0.47, '#45403a'], [0.07, 0.4, '#2d2d2b']] as const) body.plate('flat', [[x * 0.4 - 0.03, 0.01, 0.2], [x - 0.035, -0.02, z], [x + 0.03, -0.02, z - 0.03], [x * 0.4 + 0.03, 0.01, 0.2]], c, q => [q[0], q[2]]).plate('flat', [[x * 0.4 + 0.03, 0.008, 0.2], [x + 0.03, -0.022, z - 0.03], [x - 0.035, -0.022, z], [x * 0.4 - 0.03, 0.008, 0.2]], c, q => [q[0], q[2]])
  // Coat hanger, and five strips of whatever was hanging on it
  wing.wire([[0, 0, -0.06], [0.28, 0.05, -0.12], [0.62, 0.02, -0.02]], 0.009, '#77736a', 4); const rag = ['#38362f', '#2c2c2a', '#4a443a', '#33322e', '#2a2b2b']
  for (let i = 0; i < 5; i++) { const x0 = i * 0.118, x1 = x0 + 0.135, z0 = -0.07 - (i < 3 ? i * 0.02 : 0.05 - (i - 2) * 0.028), end = 0.2 + [0.06, 0.1, 0.03, 0.08, -0.04][i], a: V[] = [[x0, 0.02, z0], [x0 + 0.02, -0.01, end], [x1 - 0.01, -0.012, end - 0.05], [x1, 0.02, z0]]; wing.plate('flat', a, rag[i], q => [q[0], q[2]]).plate('flat', [...a].reverse().map(([x, y, z]): V => [x, y - 0.002, z]), rag[i], q => [q[0], q[2]]) }
  return { body: body.build()[0].shape, wing: wing.build()[0].shape }
}
export const chestAt = (id: string) => CHESTS.find(c => c.id === id)!
