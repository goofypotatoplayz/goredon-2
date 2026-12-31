import { ConeGeometry, IcosahedronGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three'
import { dice } from './cargoTextures'
import { Joiner } from './mallLook'
import { Pix } from './pixels'

/**
 * FIRST PRIZE. The biggest teddy bear in the arcade hung over the counter for thirty years and nobody ever won it. The Gantry
 * did. There is still a machine in there: the bulbs are where the buttons were, and the teeth are its own. Faces +Z, and goes
 * on the end of the same three rods the skull was on.
 */
type V = readonly [number, number, number]
const FUR: V = [0.86, 0.6, 0.36], PALE: V = [1.02, 0.84, 0.6], GRIME: V = [0.4, 0.27, 0.17], STUFFING: V = [1.12, 1.06, 0.92], BLACK: V = [0.035, 0.03, 0.032], BONE: V = [0.98, 0.92, 0.8], DARK: V = [0.36, 0.32, 0.31], RAW: V = [0.86, 0.8, 0.76], THREAD: V = [0.1, 0.07, 0.06], RIBBON: V = [0.36, 0.045, 0.04], PATCH: V = [0.34, 0.4, 0.5]
/** The middle of it, and how big it is each way */
const MID = new Vector3(0, 0.105, -0.01), WIDE = new Vector3(0.215, 0.19, 0.188)
/** The bulbs behind each eye. One side is what shows round a button and through the holes in it. The other is only a hole. */
export const EYES: readonly { at: V; late: number; dead?: boolean }[] = [-1, 1].flatMap(side => [[0, 0], [0.8, 0.8], [-0.8, 0.8], [-0.8, -0.8], [0.8, -0.8]].map(([x, y], i) => ({ at: [side * 0.083 + x * 0.0115, 0.142 + y * 0.0115, side > 0 ? 0.199 - (i ? 0 : 0.004) : 0.187] as V, late: i * 0.83 + (side > 0 ? 2.7 : 0), dead: side > 0 && i === 2 })))

/** Plush that has been up a wall for thirty years, a dot at a time: worn to the backing in places, and matted in the rest */
export function furSheet() {
  const p = new Pix(64, 64, '#c9b8a4'), r = dice(909)
  for (let i = 0; i < 1500; i++) { const x = r() * 64, y = r() * 64, long = 2 + r() * 3, lean = r() - 0.5, tint = ['#b39f8a', '#ddcdb8', '#9c8873', '#efe0cc'][Math.floor(r() * 4)]; for (let k = 0; k < long; k++) p.dot((x + lean * k + 64) % 64, (y + k) % 64, tint) }
  for (let i = 0; i < 9; i++) { const x = r() * 64, y = r() * 64, size = 2 + r() * 4; for (let k = 0; k < size * size * 3; k++) { const a = r() * 6.3, d = Math.sqrt(r()) * size; p.dot((x + Math.cos(a) * d + 64) % 64, (y + Math.sin(a) * d + 64) % 64, i % 3 ? '#7d6a57' : (Math.floor(x + k) % 2 ? '#a99a86' : '#94836e')) } }
  return p
}
const lump = (r: number, sx = 1, sy = 1, sz = 1, detail = 1) => { const s = new IcosahedronGeometry(r, detail); s.scale(sx, sy, sz); return s }
/** Where on the outside of its head a direction comes out */
const onHead = (way: Vector3, out = 1): V => { const k = 1 / Math.hypot(way.x / WIDE.x, way.y / WIDE.y, way.z / WIDE.z); return [MID.x + way.x * k * out, MID.y + way.y * k * out, MID.z + way.z * k * out] }
/** Knocks a round thing about a bit, the same way every time, or it would look bought */
function lumpy(shape: BufferGeometry, seed: number, by: number) { const r = dice(seed), at = shape.getAttribute('position'), seen = new Map<string, number>(); for (let i = 0; i < at.count; i++) { const key = `${at.getX(i).toFixed(3)},${at.getY(i).toFixed(3)},${at.getZ(i).toFixed(3)}`, k = seen.get(key) ?? 1 + (r() - 0.5) * by; seen.set(key, k); at.setXYZ(i, at.getX(i) * k, at.getY(i) * k, at.getZ(i) * k) } shape.computeVertexNormals(); return shape }
/** Big stitches, the sort somebody does once and in a hurry */
function sewn(kit: Joiner, path: readonly V[], out: (at: V) => V) { kit.cord('plain', path, 0.0035, THREAD, 4); for (let i = 0; i < path.length; i++) { const [x, y, z] = out(path[i]), next = path[Math.min(path.length - 1, i + 1)], was = path[Math.max(0, i - 1)], way = new Vector3(next[0] - was[0], next[1] - was[1], next[2] - was[2]).normalize(), across = way.cross(new Vector3(x, y, z).sub(MID).normalize()).multiplyScalar(0.02); kit.between('plain', [x - across.x, y - across.y, z - across.z], [x + across.x * (0.8 + (i % 3) * 0.2), y + across.y, z + across.z], 0.0042, 4, 0.0042, THREAD) } }

export function bearHead() {
  const shell = new Joiner(1601), works = new Joiner(1607), jaw = new Joiner(1613), r = dice(1619)
  const skull = new SphereGeometry(1, 14, 10); skull.scale(WIDE.x, WIDE.y, WIDE.z); shell.shape('fur', lumpy(skull, 31, 0.07), [MID.x, MID.y, MID.z], undefined, FUR)
  // Cheeks, a brow that was never cross until somebody sat on it, and a muzzle
  for (const s of [-1, 1]) shell.shape('fur', lumpy(lump(0.082, 1.05, 0.9, 0.85), 37 + s, 0.1), [s * 0.115, 0.05, 0.105], undefined, FUR).shape('fur', lumpy(lump(0.05, 1.5, 0.62, 0.8), 43 + s, 0.1), [s * 0.088, 0.196, 0.132], [0.2, s * 0.35, s * (s > 0 ? -0.3 : -0.12)], FUR)
  const snout = new SphereGeometry(0.1, 12, 8, 0, 6.283, 0, Math.PI * 0.56); snout.scale(1.08, 0.86, 0.9); shell.shape('fur', lumpy(snout, 53, 0.06), [0, 0.036, 0.172], undefined, PALE)
  works.shape('plain', lump(0.034, 1.25, 0.82, 0.8), [0.003, 0.098, 0.248], [0.1, 0, 0.06], BLACK).box('plain', [0.018, 0.006, 0.02], [-0.02, 0.116, 0.262], [0.3, 0, 0.5], RAW)
  sewn(works, [[0, 0.076, 0.262], [0, 0.056, 0.266], [0.001, 0.036, 0.262]], at => at)
  // Matted all over. It breaks up the edge of it, which is what makes it look like a bear and not a ball.
  for (let i = 0; i < 120; i++) {
    const way = new Vector3(r() - 0.5, r() - 0.42, r() - 0.62).normalize(), at = onHead(way, 0.985), long = 0.026 + r() * 0.03, tuft = new ConeGeometry(0.01 + r() * 0.007, long, 3, 1); tuft.translate(0, long * 0.35, 0)
    const flat = new Vector3(way.x, way.y - 0.75, way.z).normalize(), yaw = Math.atan2(flat.x, flat.z), dip = Math.acos(Math.max(-1, Math.min(1, flat.y))); tuft.rotateX(dip); tuft.rotateY(yaw); shell.shape('fur', tuft, at, undefined, r() < 0.3 ? GRIME : FUR)
  }
  // One ear where it was put
  const ear = (sx: number) => { const e = new SphereGeometry(0.082, 10, 7); e.scale(sx, 1, 0.42); return lumpy(e, 61 + Math.round(sx * 10), 0.08) }
  shell.shape('fur', ear(1), [-0.168, 0.268, -0.02], [0, 0.25, 0.3], FUR).shape('fur', lump(0.052, 1, 1, 0.34), [-0.164, 0.264, 0.012], [0, 0.25, 0.3], [0.72, 0.42, 0.36])
  // And one on its last three threads, with most of the inside of it outside
  shell.shape('fur', ear(0.92), [0.232, 0.2, -0.015], [0.15, -0.3, -1.25], FUR).shape('fur', lump(0.046, 1, 1, 0.34), [0.234, 0.196, 0.018], [0.15, -0.3, -1.25], [0.72, 0.42, 0.36])
  for (let i = 0; i < 6; i++) works.shape('fur', lump(0.019 + r() * 0.013, 1.1, 0.8, 1, 0), [0.142 + (r() - 0.4) * 0.06, 0.262 + r() * 0.03, -0.03 + (r() - 0.5) * 0.06], [r() * 3, r() * 3, 0], STUFFING)
  for (let i = 0; i < 3; i++) works.cord('plain', [[0.148 + i * 0.012, 0.268, 0.01 - i * 0.02], [0.186, 0.268 - i * 0.006, 0.006 - i * 0.02], [0.206 + i * 0.008, 0.234, 0.004 - i * 0.02]], 0.0028, THREAD, 3)
  // Split at the back of the crown, and there it is, still in there
  works.shape('plain', lump(0.07, 1.35, 0.32, 0.8), [0.055, 0.284, -0.05], [-0.18, 0, -0.26], BLACK); for (let i = 0; i < 4; i++) works.between('scrap', [0.0 + i * 0.034, 0.306 - i * 0.008, -0.1], [0.012 + i * 0.034, 0.312 - i * 0.012, 0.0], 0.0075, 5, 0.0075, RAW)
  works.rod('scrap', [0.02, 0.026, 0.05], [0.07, 0.31, -0.055], [0.3, 0, -0.4], 7, DARK); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; works.shape('fur', lump(0.015 + r() * 0.012, 1.2, 0.8, 1, 0), [0.055 + Math.sin(a) * 0.098, 0.286 - Math.sin(a) * 0.024, -0.05 + Math.cos(a) * 0.06], [r() * 3, r() * 3, 0], STUFFING) }
  // Its left eye: a button, still sewn on, with something bright behind it
  works.rod('plain', [0.035, 0.037, 0.012], [0.083, 0.142, 0.184], [Math.PI / 2 - 0.1, 0, -0.36], 12, [0.17, 0.085, 0.05]).ring('plain', 0.031, 0.0055, [0.0845, 0.1425, 0.1915], [-0.1, 0.36, 0], 12, [0.3, 0.17, 0.1])
  // Its right eye: where one was, and where that has got to
  works.shape('plain', lump(0.044, 1, 1.05, 0.55), [-0.083, 0.142, 0.158], [0, -0.36, 0], BLACK); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; works.shape('fur', lump(0.012 + r() * 0.007, 1.2, 1, 1, 0), [-0.083 + Math.sin(a) * 0.043, 0.142 + Math.cos(a) * 0.044, 0.169 - Math.sin(a) * 0.012], [r() * 3, 0, r() * 3], i % 3 ? GRIME : STUFFING) }
  works.cord('plain', [[-0.085, 0.118, 0.176], [-0.1, 0.07, 0.212], [-0.107, 0.012, 0.21], [-0.11, -0.03, 0.204]], 0.0032, THREAD, 4).rod('plain', [0.034, 0.036, 0.012], [-0.111, -0.062, 0.205], [Math.PI / 2 - 0.3, 0, 0.5], 12, [0.17, 0.085, 0.05]).ring('plain', 0.03, 0.005, [-0.109, -0.06, 0.212], [-0.3, -0.5, 0], 12, [0.3, 0.17, 0.1])
  // Mended more than once, by more than one person
  shell.box('fur', [0.088, 0.075, 0.012], [-0.05, 0.252, 0.107], [-0.68, -0.14, 0.12], PATCH); for (let i = 0; i < 10; i++) { const side = i % 4, t = (Math.floor(i / 4) + 0.5) / 3 - 0.5, x = side < 2 ? t * 0.08 : (side === 2 ? -0.044 : 0.044), y = side < 2 ? (side ? 0.038 : -0.038) : t * 0.07; works.box('plain', side < 2 ? [0.005, 0.02, 0.006] : [0.02, 0.005, 0.006], [-0.05 + x, 0.252 + y * 0.78, 0.115 - y * 0.62], [-0.68, -0.14, 0.12], THREAD) }
  sewn(works, [0.0, 0.2, 0.4, 0.6, 0.8, 1].map(t => onHead(new Vector3(0.45 + t * 0.55, 0.75 - t * 0.85, 0.62 - t * 0.3), 1.012)), at => at)
  // Everything it has had its face in
  for (let i = 0; i < 16; i++) { const a = (i / 16 - 0.5) * 2.7, drop = 0.018 + r() * 0.05; works.shape('flesh', lump(0.013 + r() * 0.009, 1.1, 0.9 + drop * 18, 0.35, 0), [Math.sin(a) * 0.109, 0.022 - drop * 0.35, 0.166 + Math.cos(a) * 0.088], [0, a, 0], [0.34, 0.03, 0.028]) }
  // Its own teeth, top row, behind where a smile was sewn
  works.box('scrap', [0.17, 0.02, 0.05], [0, 0.018, 0.176], undefined, DARK); for (let i = 0; i < 9; i++) if (i !== 2) { const x = (i - 4) * 0.0205; works.box('plain', [0.0155, 0.042 + (i % 3) * 0.008, 0.014], [x, -0.008, 0.232 - Math.abs(x) * 0.62], [0.08, x * -5, (i % 3 - 1) * 0.07], BONE) }
  works.shape('plain', lump(0.08, 1, 0.55, 0.8), [0, 0.0, 0.14], undefined, BLACK)
  // Three rods, a collar on one bolt, and what is left of a bow
  for (const [x, z] of [[-0.035, -0.02], [0.035, -0.02], [0, -0.075]]) works.rod('scrap', [0.014, 0.014, 0.26], [x, -0.19, z], undefined, 5, RAW)
  works.rod('scrap', [0.075, 0.08, 0.03], [0, -0.3, -0.04], [0.05, 0, 0.08], 8, [0.98, 0.62, 0.42]).cord('plain', [[-0.09, -0.12, -0.05], [-0.11, -0.13, 0.05], [0, -0.14, 0.115], [0.11, -0.13, 0.05], [0.09, -0.12, -0.05]], 0.016, RIBBON, 5)
  for (const s of [-1, 1]) { const loop = new ConeGeometry(0.052, 0.12, 5, 1); loop.scale(1, 1, 0.42); loop.rotateZ(s * Math.PI / 2); works.shape('plain', loop, [s * 0.062, -0.14 - (s > 0 ? 0.014 : 0), 0.128], [0, s * -0.2, s > 0 ? -0.35 : 0.1], RIBBON); works.strap('plain', [[s * 0.012, -0.15, 0.13], [s * 0.03, -0.22, 0.14], [s * (s > 0 ? 0.05 : 0.024), s > 0 ? -0.34 : -0.27, 0.125]], 0.034, 0.005, [1, 0, 0], RIBBON, 5) }
  works.shape('plain', lump(0.024, 1, 1.1, 0.8, 0), [0, -0.144, 0.134], undefined, [0.36, 0.04, 0.036])
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; works.shape('fur', lump(0.022 + r() * 0.015, 1, 1.5, 1, 0), [Math.sin(a) * 0.088, -0.07 - r() * 0.03, -0.02 + Math.cos(a) * 0.075], [r(), r() * 3, 0], i % 4 ? GRIME : STUFFING) }
  // The other half of the muzzle, on the hinge
  const chin = new SphereGeometry(0.094, 12, 5, 0, 6.283, Math.PI * 0.54, Math.PI * 0.46); chin.scale(1.02, 0.72, 0.94); jaw.shape('fur', lumpy(chin, 71, 0.06), [0, 0.022, 0.146], undefined, PALE).shape('plain', lump(0.08, 1, 0.3, 0.9), [0, 0.0, 0.142], undefined, [0.2, 0.03, 0.028])
  for (const s of [-1, 1]) jaw.box('scrap', [0.014, 0.022, 0.16], [s * 0.088, 0.008, 0.064], [0.06, s * -0.1, 0], RAW)
  for (let i = 0; i < 8; i++) if (i !== 5) { const x = (i - 3.5) * 0.0208; jaw.box('plain', [0.0155, 0.036 + (i % 2) * 0.012, 0.013], [x, 0.02, 0.216 - Math.abs(x) * 0.62], [-0.06, x * -5, (i % 3 - 1) * 0.08], BONE) }
  for (let i = 0; i < 7; i++) jaw.shape('flesh', lump(0.012 + r() * 0.008, 1, 1.7, 0.4, 0), [(i - 3) * 0.026, -0.02 - r() * 0.014, 0.225 - Math.abs(i - 3) * 0.014], [0.3, (i - 3) * 0.25, 0], [0.34, 0.03, 0.028])
  return { shell: shell.build(), works: works.build(), jaw: jaw.build() }
}
