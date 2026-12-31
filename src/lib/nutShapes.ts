import { BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, LatheGeometry, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Kit } from './cargoKit'
import type { NutKind } from './nutNews'
import { girth } from './peanut'

/**
 * The four of them, in pieces that move: a body, two arms and two legs that bend in the middle, a jaw, and a pair of eyes with lids
 * on. Fibreglass over a frame, with cloth over some of that, and in more than one place it is only the frame. All of them face +Z,
 * stood on the floor, in metres. What each bit is made of goes along with it, and components/NutFigure.tsx makes it look like that.
 */
type V = [number, number, number]
/** Down to the elbow, or the knee, and from there on. The second half is drawn from the joint. */
export interface NutLimb { upper: BufferGeometry; lower: BufferGeometry; /** How far down the joint is */ joint: number }
export interface NutBody {
  body: BufferGeometry; /** Drawn from the shoulder, hanging straight down */ arm: [NutLimb, NutLimb]; /** From the hip */ leg: NutLimb; /** From its hinge */ jaw: BufferGeometry
  shoulder: V; hip: V; hinge: V; /** The middle of one, to one side of the middle; the other one is opposite */ eye: V; /** How big that is */ ball: number; /** What its eyelids are painted */ lid: string; iris: number; /** How high its face is, for when it is the last thing you see */ face: number; glow: string
}
/** What something is made of, for the shader: painted fibreglass, bare metal, cloth, something wet, tooth, and rubber */
export const MADE_OF = { shell: 0, metal: 1, cloth: 2, wet: 3, tooth: 4, rubber: 5 } as const
type Stuff = keyof typeof MADE_OF
const DARK = '#1c1916', IRON = '#8f9496', STEEL = '#b4b8ba', BRASS = '#b8923c', TOOTH = '#e2d6b0', GAP = '#080706', OIL = '#120d0a', GUM = '#4a1a1c', WIRES = ['#8a2018', '#1d1d20', '#a87a1c', '#1f3f6a'] as const
/** A kit that remembers what it is cutting out of */
class NutKit extends Kit {
  private stuff: Stuff = 'shell'
  of(stuff: Stuff) { this.stuff = stuff; return this }
  private mark(shape: BufferGeometry) { shape.setAttribute('surface', new BufferAttribute(new Float32Array(shape.getAttribute('position').count).fill(MADE_OF[this.stuff]), 1)); return shape }
  override shape(geometry: BufferGeometry, colour: string, at: V, turn: V = [0, 0, 0]) { return super.shape(this.mark(geometry), colour, at, turn) }
  override painted(geometry: BufferGeometry, at: V = [0, 0, 0], turn: V = [0, 0, 0]) { return super.painted(this.mark(geometry), at, turn) }
  soft(size: V, r: number, colour: string, at: V, turn?: V) { return this.shape(new RoundedBoxGeometry(...size, 2, Math.min(r, ...size.map(n => n / 2 - 1e-4))), colour, at, turn) }
  /** Between two places, with round ends */
  bone(a: V, b: V, r: number, colour: string, sides = 8) { const from = new Vector3(...a), to = new Vector3(...b), way = to.clone().sub(from), long = way.length(), g = new CapsuleGeometry(r, long, 3, sides), up = new Vector3(0, 1, 0); g.applyQuaternion(quat.setFromUnitVectors(up, way.divideScalar(long || 1))); return this.shape(g, colour, from.add(to).multiplyScalar(0.5).toArray() as V) }
  wire(points: readonly V[], r: number, colour: string) { return this.of('rubber').shape(new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p))), points.length * 5, r, 5), colour, [0, 0, 0]) }
  /** A bolt, or its head, looking along `turn` from straight up */
  bolt(at: V, r = 0.009, turn?: V) { return this.of('metal').tube([r, r, r * 0.9], IRON, at, turn, 6).tube([r * 1.5, r * 1.5, r * 0.35], '#6d7274', at, turn, 10) }
}
const quat = new Quaternion()

/** Pushes every corner of something in or out, and paints it to match */
function carved(shape: BufferGeometry, how: (at: Vector3) => { out: number; tint: string | Color }) {
  const at = shape.getAttribute('position'), n = shape.getAttribute('normal'), colours = new Float32Array(at.count * 3), p = new Vector3(), c = new Color()
  for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); const { out, tint } = how(p); c.set(tint); at.setXYZ(i, p.x + n.getX(i) * out, p.y + n.getY(i) * out, p.z + n.getZ(i) * out); c.toArray(colours, i * 3) }
  shape.setAttribute('color', new BufferAttribute(colours, 3)); shape.computeVertexNormals(); return shape
}
/** Takes a piece out of a shell, with an edge on it that nobody has filed down, and dirt round the edge of that. Before it is put anywhere. */
function broken(shape: BufferGeometry, holes: readonly { at: V; r: number; /** Taller than it is wide, by this much */ tall?: number; neat?: boolean }[]) {
  const at = shape.getAttribute('position'), paint = shape.getAttribute('color'), old = shape.index!.array, kept: number[] = [], p = new Vector3(), edge = (x: number, y: number, z: number) => { let least = 9; for (const h of holes) { const d = Math.hypot(x - h.at[0], (y - h.at[1]) / (h.tall ?? 1), z - h.at[2]) / h.r, rag = h.neat ? 0 : Math.sin(x * 71 + y * 53) * 0.13 + Math.sin(y * 97 - z * 61) * 0.11; least = Math.min(least, d + rag) } return least }
  for (let i = 0; i < old.length; i += 3) { p.set(0, 0, 0); for (let k = 0; k < 3; k++) p.x += at.getX(old[i + k]) / 3, p.y += at.getY(old[i + k]) / 3, p.z += at.getZ(old[i + k]) / 3; if (edge(p.x, p.y, p.z) > 1) kept.push(old[i], old[i + 1], old[i + 2]) }
  for (let i = 0; i < at.count; i++) { const d = edge(at.getX(i), at.getY(i), at.getZ(i)); if (d < 1.35) { const k = 0.28 + 0.72 * Math.max(0, (d - 1) / 0.35); paint.setXYZ(i, paint.getX(i) * k, paint.getY(i) * k, paint.getZ(i) * k) } } shape.setIndex(kept); return shape
}
/** How far forward something comes, about there */
const front = (shape: BufferGeometry, x: number, y: number) => { const at = shape.getAttribute('position'); let far = 0; for (let i = 0; i < at.count; i++) if (Math.hypot(at.getX(i) - x, at.getY(i) - y) < 0.03) far = Math.max(far, at.getZ(i)); return far }
const shade = (tint: string, by: number) => new Color(tint).multiplyScalar(by)
/** What there is in there: a frame, a wheel off something, and more wires than anybody has an explanation for. `yaw` is the way out. */
const works = (kit: NutKit, [x, y, z]: V, r: number, yaw: number) => {
  const c = Math.cos(yaw), s = Math.sin(yaw), off = (a: number, b: number, d: number): V => [x + a * c + d * s, y + b, z - a * s + d * c]
  kit.of('wet').shape(new SphereGeometry(r * 1.5, 12, 9).scale(1, 1.1, 0.5).rotateY(yaw), GAP, off(0, 0, -r * 1.05)); kit.of('metal'); for (const a of [-0.55, 0.5]) kit.bone(off(a * r, -r * 1.3, -r * 0.35), off(a * r * 0.8, r * 1.3, -r * 0.4), r * 0.1, IRON); kit.bone(off(-r, r * 0.35, -r * 0.3), off(r, r * 0.15, -r * 0.3), r * 0.08, STEEL)
  const gear = r * 0.42, at = off(r * 0.12, -r * 0.3, -r * 0.2); kit.shape(new CylinderGeometry(gear, gear, r * 0.16, 18).rotateX(Math.PI / 2).rotateY(yaw), BRASS, at); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; kit.box([gear * 0.24, gear * 0.24, r * 0.15], BRASS, off(r * 0.12 + Math.cos(a) * gear * 1.08, -r * 0.3 + Math.sin(a) * gear * 1.08, -r * 0.2), [0, yaw, 0]) } kit.shape(new CylinderGeometry(gear * 0.3, gear * 0.3, r * 0.3, 8).rotateX(Math.PI / 2).rotateY(yaw), IRON, at)
  WIRES.forEach((tint, i) => { const a = (i - 1.5) * r * 0.42; kit.wire([off(a, r * 1.1, -r * 0.4), off(a + r * 0.2, r * 0.5, -r * 0.02), off(a * 0.4 - r * 0.2, 0, r * (0.12 + i * 0.05)), off(a * 1.2, -r * 0.6, r * 0.04), off(a * 0.6, -r * 1.2, -r * 0.35)], r * 0.055, tint) }); kit.wire([off(-r * 0.3, r * 0.2, -r * 0.1), off(-r * 0.4, -r * 0.3, r * 0.5), off(-r * 0.34, -r * 1.15, r * 0.52)], r * 0.05, WIRES[0]); kit.of('metal').ball(r * 0.075, BRASS, off(-r * 0.34, -r * 1.18, r * 0.52)); kit.of('shell')
}
/** Strings of it, down from wherever it is coming out */
const leak = (kit: NutKit, at: V, long: number) => { kit.of('wet'); for (const [dx, k, r] of [[0, 1, 0.011], [0.022, 0.55, 0.008], [-0.018, 0.36, 0.007]] as const) kit.shape(new SphereGeometry(r, 7, 8).scale(1, long * k / (r * 2), 0.4), OIL, [at[0] + dx, at[1] - long * k / 2, at[2]]); kit.of('shell') }
/** Each of them somebody's, and set in gums. `y` is where they come out, and they go `down` or up from it. */
const teeth = (kit: NutKit, many: number, wide: number, y: number, z: number, down: 1 | -1, r = 0.019) => {
  const curve = (t: number): V => [t * wide, y, z - t * t * wide * 0.42]; kit.of('wet').shape(new TubeGeometry(new CatmullRomCurve3([-1.06, -0.6, 0, 0.6, 1.06].map(k => new Vector3(...curve(k)))), 18, r * 0.62, 7).scale(1, 1, 1), GUM, [0, down * r * 0.35, -r * 0.2]); kit.of('tooth')
  for (let i = 0; i < many; i++) { if (i === many - 2 && many > 6) continue; /* That one is on somebody */ const t = (i + 0.5) / many * 2 - 1, long = r * (1.9 + (i * 7 % 3) * 0.26), w = wide * 1.72 / many, eye = Math.abs(Math.abs(t) - 0.5) < 0.16, tooth = new CapsuleGeometry(w * 0.54, long * 0.62, 3, 8).scale(1, 1, 0.72); if (eye) { const at = tooth.getAttribute('position'); for (let k = 0; k < at.count; k++) if (at.getY(k) * -down > 0) at.setX(k, at.getX(k) * 0.55), at.setY(k, at.getY(k) * 1.22) } kit.shape(tooth, i % 4 === 2 ? '#9a7f44' : i % 5 === 3 ? '#c8b684' : TOOTH, [t * wide, y - down * long * 0.42, z - t * t * wide * 0.42], [(i * 3 % 4 - 1.5) * 0.05, t * 0.5, (i * 5 % 3 - 1) * 0.07]) }
  // And the ones behind those, which are the ones it was built with
  kit.of('metal'); for (let i = 0; i < many - 2; i++) { const t = (i + 0.5) / (many - 2) * 2 - 1; kit.cone(r * 0.4, r * 1.5, STEEL, [t * wide * 0.72, y - down * r * 0.5, z - r * 2.4 - t * t * wide * 0.3], [down > 0 ? Math.PI : 0, 0, 0], 5) } kit.of('shell')
}
/** Something fitted over a rod: wide at both ends, creased in the middle, and a hem on it */
const sleeved = (kit: NutKit, y0: number, y1: number, r0: number, r1: number, tint: string, seed: number, stuff: Stuff = 'cloth', z = 0) => {
  const long = y0 - y1, n = 16, shape = new LatheGeometry(Array.from({ length: n + 1 }, (_, i) => { const t = i / n, hem = i === 0 || i === n ? -0.004 : 0; return new Vector2(r0 + (r1 - r0) * t + hem + (stuff === 'cloth' ? Math.sin(t * 21 + seed) * 0.0022 : 0), y0 - t * long) }).reverse(), 18)
  kit.of(stuff).painted(carved(shape, p => { const a = Math.atan2(p.x, p.z), fold = stuff === 'cloth' ? Math.sin(p.y * 95 + Math.sin(a * 2 + seed) * 2.6) : 0; return { out: fold * 0.0028, tint: shade(tint, 0.78 + fold * 0.14 + 0.1 * Math.sin(a * 3 + p.y * 17 + seed)) } }), [0, 0, z]); kit.of('metal')
}
/** A knuckle, an elbow or a knee: a wheel on its side with a bolt through it */
const joint = (kit: NutKit, y: number, r: number, wide: number) => { kit.of('metal').tube([r, r, wide], IRON, [0, y, 0], [0, 0, Math.PI / 2], 18).tube([r * 0.62, r * 0.62, wide * 1.24], STEEL, [0, y, 0], [0, 0, Math.PI / 2], 14); for (const s of [-1, 1]) kit.bolt([s * wide * 0.66, y, 0], r * 0.3, [0, 0, Math.PI / 2]); kit.of('metal') }
/** Rods and a ram with cloth over the top of them, and a hand on the end. The glove has come off some of them. */
function arm(long: number, sleeve: string, glove: string, bare: boolean, holds?: (kit: NutKit, end: number) => void): NutLimb {
  const elbow = long * 0.5, up = new NutKit(), low = new NutKit()
  up.of('metal').ball(0.05, IRON, [0, 0, 0]).ring(0.05, 0.009, STEEL, [0, -0.012, 0], [Math.PI / 2, 0, 0]).tube([0.036, 0.03, 0.04], '#6d7274', [0, -0.05, 0], [0, 0, 0], 12); for (const s of [-1, 1]) up.bone([s * 0.018, -0.05, 0], [s * 0.017, -elbow, 0], 0.0095, STEEL); up.bone([0, -0.06, -0.026], [0, -elbow * 0.6, -0.03], 0.012, '#5e6365').bone([0, -elbow * 0.6, -0.03], [0, -elbow + 0.02, -0.024], 0.006, '#d5d8da')
  sleeved(up, -0.085, -elbow * 0.78, 0.047, 0.041, sleeve, long * 9); up.wire([[0.03, -0.02, 0.03], [0.05, -0.1, 0.038], [0.047, -elbow * 0.6, 0.03], [0.034, -elbow * 0.92, 0.03], [0.024, -elbow - 0.02, 0.026]], 0.0055, WIRES[1]).wire([[0.022, -0.02, 0.036], [0.034, -0.12, 0.048], [0.03, -elbow * 0.7, 0.042], [0.014, -elbow, 0.036]], 0.0045, WIRES[0]); joint(up, -elbow, 0.031, 0.048)
  const end = long * 0.47, wrist = -long * 0.39; for (const s of [-1, 1]) low.of('metal').soft([0.007, 0.06, 0.036], 0.003, STEEL, [s * 0.031, -0.022, 0]).bone([s * 0.02, -0.045, 0], [s * 0.014, wrist, 0.004], 0.0085, STEEL); low.bone([0, -0.03, -0.028], [0, wrist * 0.55, -0.022], 0.011, '#5e6365').bone([0, wrist * 0.55, -0.022], [0, wrist, -0.012], 0.0055, '#d5d8da')
  sleeved(low, -0.066, wrist * 0.86, 0.037, 0.04, sleeve, long * 5 + 2, 'cloth', 0.004); low.of('metal').tube([0.026, 0.026, 0.022], IRON, [0, wrist, 0.006], [0, 0, 0], 12); if (!bare) low.of('cloth').tube([0.046, 0.04, 0.045], glove, [0, wrist * 0.95, 0.006], [0, 0, 0], 16).ring(0.044, 0.007, glove, [0, wrist * 0.95 + 0.022, 0.006], [Math.PI / 2, 0, 0])
  // Four fingers with two bones in each, and one that goes the other way
  const tint = bare ? IRON : glove, thick = bare ? 0.0085 : 0.0145; low.of(bare ? 'metal' : 'cloth').soft(bare ? [0.078, 0.062, 0.02] : [0.092, 0.082, 0.05], bare ? 0.006 : 0.022, tint, [0, -end + 0.005, 0.01]); if (bare) for (let i = 0; i < 4; i++) low.bone([(i - 1.5) * 0.008, wrist, 0.006], [(i - 1.5) * 0.02, -end - 0.02, 0.01], 0.004, STEEL)
  const finger = (x: number, y: number, z: number, a: number, k: number, curl: number) => { const s = Math.sin(a), c = Math.cos(a), one = 0.05 * k, two = 0.046 * k, knuckle: V = [x + s * one, y - c * one, z + curl * 0.012], tip: V = [knuckle[0] + s * two * 0.8, knuckle[1] - c * two * 0.86, knuckle[2] + curl * 0.026]; low.of(bare ? 'metal' : 'cloth').bone([x, y, z], knuckle, thick, tint, 9).bone(knuckle, tip, thick * 0.88, tint, 9); if (bare) { low.ball(thick * 1.25, STEEL, [x, y, z]).ball(thick * 1.2, STEEL, knuckle) } else low.ball(thick * 1.12, tint, knuckle) }
  for (let i = 0; i < 4; i++) finger((i - 1.5) * 0.0235, -end - 0.032, 0.012, (i - 1.5) * 0.09, i === 0 || i === 3 ? 0.88 : 1.04, 1); finger(0.045, -end + 0.012, 0.016, 0.72, 0.9, 1.2)
  low.of('metal'); holds?.(low, end); return { upper: up.build(), lower: low.build(), joint: elbow }
}
function leg(long: number, trouser: string, shoe: string, wide = 0.036): NutLimb {
  const knee = long * 0.5, up = new NutKit(), low = new NutKit(), w = wide * 1.25; up.of('metal').ball(wide * 1.25, IRON, [0, 0, 0]).ring(wide * 1.25, 0.008, STEEL, [0, -0.01, 0], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) up.bone([s * wide * 0.5, -0.02, 0], [s * wide * 0.5, -knee, 0], wide * 0.26, STEEL); up.bone([0, -0.04, -wide * 0.75], [0, -knee + 0.02, -wide * 0.7], wide * 0.28, '#5e6365'); sleeved(up, -0.045, -knee * 0.8, w * 1.05, w * 0.96, trouser, long * 7); up.wire([[-w * 0.6, -0.02, w * 0.6], [-w * 1.1, -knee * 0.4, w * 0.6], [-w * 0.7, -knee * 0.85, w * 0.6], [-w * 0.4, -knee - 0.03, w * 0.4]], 0.0055, WIRES[3]); joint(up, -knee, wide * 0.86, wide * 1.45)
  const ankle = -long * 0.42; for (const s of [-1, 1]) low.of('metal').soft([0.007, 0.07, wide], 0.003, STEEL, [s * wide * 0.9, -0.025, 0]).bone([s * wide * 0.5, -0.05, 0], [s * wide * 0.36, ankle, 0], wide * 0.24, STEEL); low.bone([0, -0.04, -wide * 0.7], [0, ankle * 0.6, -wide * 0.62], wide * 0.3, '#5e6365').bone([0, ankle * 0.6, -wide * 0.62], [0, ankle, -wide * 0.3], wide * 0.16, '#d5d8da'); sleeved(low, -0.075, ankle * 0.9, w * 0.92, w * 1.08, trouser, long * 3 + 1); low.of('metal').ball(wide * 0.72, IRON, [0, ankle, 0])
  // A shoe, with a sole on it that has been round the block, and a welt, and somebody else's laces
  const floor = -long * 0.5, S = new SphereGeometry(1, 22, 14), at = S.getAttribute('position'); for (let i = 0; i < at.count; i++) { const y = at.getY(i), z = at.getZ(i); at.setY(i, y < 0 ? y * 0.35 : y * (z > 0 ? 1 - z * 0.34 : 1.18)); at.setX(i, at.getX(i) * (z > 0 ? 1.08 : 0.86)) } S.computeVertexNormals()
  low.of('wet').shape(S.scale(0.058, 0.062, 0.125), shoe, [0, floor + 0.036, 0.042]); low.of('rubber').shape(new CylinderGeometry(1, 1, 0.022, 30).scale(0.063, 1, 0.132), '#171412', [0, floor + 0.011, 0.043]).shape(new TorusGeometry(1, 0.05, 6, 30).rotateX(Math.PI / 2).scale(0.061, 0.06, 0.13), '#3a3128', [0, floor + 0.026, 0.043]); low.of('cloth').tube([0.044, 0.05, 0.03], shoe, [0, floor + 0.088, -0.004], [0, 0, 0], 14); for (let i = 0; i < 3; i++) low.bone([-0.022, floor + 0.092 - i * 0.008, 0.034 + i * 0.022], [0.022, floor + 0.09 - i * 0.008, 0.04 + i * 0.022], 0.0035, '#cfc7b2', 5)
  return { upper: up.build(), lower: low.build(), joint: knee }
}
/** Bolts, in a row, the way anything big enough to need a crane has them */
const row = (kit: NutKit, points: readonly { at: V; yaw: number }[], r = 0.007) => { for (const { at, yaw } of points) kit.bolt(at, r, [Math.PI / 2, 0, -yaw]); kit.of('shell') }
/** A rim round an eye, so that it is set in something and not stuck on */
const socket = (kit: NutKit, x: number, y: number, z: number, r: number, tint: string, yaw: number) => { kit.of('wet').shape(new SphereGeometry(r * 1.12, 14, 10).scale(1, 1, 0.8), GAP, [x, y, z - r * 0.42]); kit.of('shell').shape(new TorusGeometry(r * 1.2, r * 0.22, 9, 28).scale(1, 1.02, 1.3), tint, [x, y, z + r * 0.3], [0, yaw, 0]) }
const lathe = (line: [number, number][], sides = 30) => new LatheGeometry(new CatmullRomCurve3(line.map(([y, r]) => new Vector3(r, y, 0))).getPoints(line.length * 5).map(p => new Vector2(Math.max(0.0005, p.x), p.y)), sides)

/** What the bottom half of a mouth hangs off, both sides */
const hinges = (jaw: NutKit, wide: number, back: number) => { for (const s of [-1, 1]) { jaw.of('metal').bone([s * wide * 0.96, -0.012, back], [s * wide * 0.8, 0, 0.02], 0.0075, STEEL).tube([0.014, 0.014, 0.012], IRON, [s * wide * 0.99, -0.012, back], [0, 0, Math.PI / 2], 12) } jaw.of('shell') }
function peanut(): NutBody {
  const kit = new NutKit(), low = 0.72, tall = 1.06, wide = 0.31
  const shell = new LatheGeometry(Array.from({ length: 92 }, (_, i) => { const t = 0.004 + i / 91 * 0.992; return new Vector2(Math.max(0.001, girth(t) * wide), low + t * tall) }), 108)
  carved(shell, p => { const a = Math.atan2(p.x, p.z), t = (p.y - low) / tall, rib = Math.cos(a * 13 + Math.sin(t * 19) * 0.5), dent = Math.min(1, Math.abs(Math.sin(t * 34 + Math.sin(a * 13) * 0.9)) * 1.7), dirt = 0.72 + 0.28 * Math.sin(a * 3 + t * 7) * Math.sin(t * 11 + 2); return { out: rib * 0.0075 + (1 - dent) * 0.006 * Math.max(0, 0.6 - rib), tint: shade(rib < -0.35 ? '#7d5222' : '#b98440', (0.98 - 0.36 * dent * Math.max(0, 0.5 - rib)) * dirt) } }); const EY = 1.56, EX = 0.094, BALL = 0.05, ez = front(shell, EX, EY) - BALL * 0.62; kit.painted(broken(shell, [{ at: [-0.185, 0.98, 0.2], r: 0.105 }, { at: [0.18, 1.5, -0.12], r: 0.07 }, { at: [0.2, 0.86, 0.12], r: 0.05 }, { at: [EX, EY, ez + 0.03], r: 0.058, neat: true }, { at: [-EX, EY, ez + 0.03], r: 0.058, neat: true }]))
  // A hat, a monocle, and a smile that goes further round than it should
  kit.of('cloth').shape(new LatheGeometry([[0, 0.31], [0.1, 0.318], [0.168, 0.312], [0.176, 0.3], [0.166, 0.2], [0.156, 0.06], [0.16, 0.012], [0.2, 0.002], [0.262, 0.018], [0.274, 0.012], [0.262, 0.002], [0.16, -0.014], [0, -0.014]].map(q => new Vector2(...q as [number, number])).reverse(), 40), DARK, [0, 1.735, 0], [0.04, 0, 0.09]).tube([0.162, 0.16, 0.055], '#6e1a14', [0.0, 1.785, 0], [0.04, 0, 0.09], 30).soft([0.05, 0.036, 0.02], 0.008, '#6e1a14', [-0.155, 1.8, 0.05], [0, -1.2, 0.09])
  for (const s of [-1, 1]) socket(kit, s * EX, EY, ez, BALL, '#8a5e2a', s * 0.34); kit.of('metal').ring(0.069, 0.0065, BRASS, [EX + 0.006, EY, ez + 0.052], [0, 0.32, 0]); for (let i = 0; i < 15; i++) kit.ring(0.0085, 0.0022, BRASS, [0.166 + Math.sin(i * 0.22) * 0.05, 1.53 - i * 0.021, 0.235 - i * 0.0035], [i % 2 ? 0 : Math.PI / 2, i * 0.3, 0])
  // A brow, which has been unscrewed at one end
  kit.of('shell'); for (const s of [-1, 1]) kit.soft([0.12, 0.02, 0.03], 0.009, '#5a3a18', [s * 0.098, 1.648 + (s > 0 ? 0.008 : -0.004), ez + 0.05], [0, s * 0.36, s * (s > 0 ? -0.12 : -0.34)])
  kit.of('wet').shape(new SphereGeometry(1, 22, 12).scale(0.175, 0.066, 0.075), GAP, [0, 1.36, 0.218]); kit.of('shell').shape(new TorusGeometry(1, 0.085, 9, 40).scale(0.176, 0.07, 0.11), '#8f6128', [0, 1.362, 0.262]); teeth(kit, 9, 0.142, 1.398, 0.301, 1, 0.019)
  for (const s of [-1, 1]) kit.of('shell').shape(new SphereGeometry(0.036, 14, 10).scale(1.2, 0.8, 0.4), '#8a3420', [s * 0.182, 1.43, 0.186], [0, s * 0.75, 0])
  works(kit, [-0.185, 0.98, 0.2], 0.095, -0.75); leak(kit, [-0.19, 0.9, 0.245], 0.2); works(kit, [0.18, 1.5, -0.12], 0.062, 2.2); works(kit, [0.2, 0.86, 0.12], 0.045, 1); leak(kit, [0.03, 1.31, 0.29], 0.12)
  // Where the two halves of him go together
  row(kit, [-1, 1].flatMap(s => Array.from({ length: 9 }, (_, i) => { const y = 0.84 + i * 0.105, R = girth((y - low) / tall) * wide + 0.006; return { at: [s * R, y, -0.012] as V, yaw: s * Math.PI / 2 } })), 0.0075)
  for (const s of [-1, 1]) kit.of('metal').tube([0.03, 0.045, 0.1], '#4a4e50', [s * 0.11, 0.74, 0], [0, 0, 0], 14).ring(0.05, 0.008, IRON, [s * 0.25, 1.36, 0], [0, Math.PI / 2, 0])
  const jaw = new NutKit(); jaw.shape(new SphereGeometry(1, 26, 14).scale(0.17, 0.05, 0.085), '#9c6c30', [0, -0.034, 0.192]); jaw.of('wet').shape(new SphereGeometry(1, 16, 9).scale(0.145, 0.03, 0.07), '#2a0e0e', [0, -0.008, 0.212]).shape(new SphereGeometry(1, 14, 9).scale(0.075, 0.018, 0.075), '#6e2426', [0, 0.012, 0.19]); hinges(jaw, 0.17, 0.12); teeth(jaw, 8, 0.13, 0.004, 0.274, -1, 0.018)
  return { body: kit.build(), jaw: jaw.build(), arm: [arm(0.82, DARK, '#cfc8b6', false, (k, end) => { k.of('wet').tube([0.014, 0.012, 0.95], '#2a1a10', [0, -end - 0.045, 0.06], [Math.PI / 2 - 0.35, 0, 0], 12); k.of('metal').ball(0.026, BRASS, [0, -end + 0.115, -0.37]).tube([0.0145, 0.0145, 0.04], BRASS, [0, -end - 0.2, 0.48], [Math.PI / 2 - 0.35, 0, 0], 12) }), arm(0.82, DARK, '#cfc8b6', true)], leg: leg(0.74, DARK, '#d8d2c2'), shoulder: [0.25, 1.36, 0], hip: [0.11, 0.74, 0], hinge: [0, 1.345, 0.02], eye: [EX, EY, ez], ball: BALL, lid: '#9a6c30', iris: 0.02, face: 1.5, glow: '#ffe9a8' }
}

function walnut(): NutBody {
  const kit = new NutKit(), at: V = [0, 1.05, 0], r = 0.47
  const wrinkle = (p: Vector3) => { const a = Math.atan2(p.x, p.z), t = p.y / r; return Math.sin(a * 6 + Math.sin(t * 7) * 1.8) * Math.sin(t * 9 + Math.sin(a * 4) * 1.5) }
  const shell = carved(new SphereGeometry(r, 120, 84), p => { const w = wrinkle(p) * 0.72 + Math.sin(p.x * 61 + Math.sin(p.y * 47) * 1.6) * Math.sin(p.y * 53 + Math.sin(p.z * 44) * 1.4) * 0.28, seam = Math.exp(-((p.x / 0.022) ** 2)); return { out: w * 0.02 + seam * 0.026 - 0.01 - (p.z > 0.28 && Math.abs(p.y + 0.06) < 0.13 && Math.abs(p.x) < 0.24 ? 0.06 : 0), tint: seam > 0.4 ? '#7a4d26' : shade('#8f6238', 0.4 + 0.58 * (w * 0.5 + 0.5)) } }).scale(1, 1.05, 0.92), BALL = 0.066, EX = 0.14, EY = 1.2, ez = front(shell, EX, EY - at[1]) - BALL * 0.5; kit.painted(broken(shell, [{ at: [0.33, 0.23, 0.21], r: 0.115 }, { at: [-0.36, -0.12, 0.2], r: 0.06 }, { at: [0.2, 0.36, -0.2], r: 0.08 }, { at: [EX, EY - at[1], ez + 0.03], r: 0.076, neat: true }, { at: [-EX, EY - at[1], ez + 0.03], r: 0.076, neat: true }]), at)
  // The band has gone home. He has kept the hat, and the drum.
  kit.of('cloth').tube([0.15, 0.16, 0.14], '#6a1a14', [0, 1.6, 0], [0.05, 0, -0.1], 32).tube([0.02, 0.045, 0.13], '#c8bf9e', [0.02, 1.72, 0.02], [0, 0, -0.1], 16); kit.of('metal').tube([0.165, 0.165, 0.02], BRASS, [0.005, 1.54, 0], [0.05, 0, -0.1], 32).tube([0.153, 0.153, 0.012], BRASS, [0.008, 1.668, 0.004], [0.05, 0, -0.1], 32).ball(0.022, BRASS, [0.0, 1.61, 0.156]); kit.of('wet').soft([0.18, 0.012, 0.1], 0.006, DARK, [0, 1.545, 0.18], [0.3, 0, 0])
  for (const s of [-1, 1]) { socket(kit, s * EX, EY, ez, BALL, '#6b4726', s * 0.34); kit.soft([0.18, 0.046, 0.055], 0.018, '#4a2e16', [s * 0.148, 1.292, ez + 0.055], [0, s * 0.3, s * -0.38]) }
  kit.of('wet').shape(new SphereGeometry(1, 22, 12).scale(0.21, 0.09, 0.09), GAP, [0, 0.98, 0.345]); kit.of('shell').shape(new TorusGeometry(1, 0.09, 9, 40).scale(0.212, 0.094, 0.13), '#6f4926', [0, 0.982, 0.395]); teeth(kit, 7, 0.17, 1.045, 0.438, 1, 0.027)
  const drum: V = [0, 0.68, 0.44]; kit.of('shell').tube([0.2, 0.2, 0.2], '#7a2018', drum, [0.35, 0, 0], 36); kit.of('metal').tube([0.206, 0.206, 0.022], BRASS, [0, 0.774, 0.474], [0.35, 0, 0], 36).tube([0.206, 0.206, 0.022], BRASS, [0, 0.586, 0.406], [0.35, 0, 0], 36); kit.of('cloth').tube([0.19, 0.19, 0.006], '#cfc4a4', [0, 0.788, 0.479], [0.35, 0, 0], 32); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2, up = i % 2 ? 1 : -1, on = (q: number, h: number): V => { const X = Math.sin(q) * 0.204, Z = Math.cos(q) * 0.204; return [X, drum[1] + h * Math.cos(0.35) - Z * Math.sin(0.35), drum[2] + h * Math.sin(0.35) + Z * Math.cos(0.35)] }; kit.bone(on(a, up * 0.088), on(b, -up * 0.088), 0.004, '#d8cfae', 5) }
  for (const s of [-1, 1]) kit.of('cloth').shape(new TubeGeometry(new CatmullRomCurve3([[s * 0.16, 0.78, 0.5], [s * 0.27, 0.98, 0.44], [s * 0.33, 1.2, 0.33], [s * 0.3, 1.4, 0.13], [s * 0.2, 1.5, -0.1]].map(q => new Vector3(...q))), 22, 0.013, 6), '#8a6a34', [0, 0, 0])
  works(kit, [0.32, 1.28, 0.2], 0.105, 1.0); leak(kit, [0.335, 1.18, 0.275], 0.24); works(kit, [-0.35, 0.92, 0.18], 0.055, -1.1); works(kit, [0.2, 1.4, -0.19], 0.075, 2.3)
  // The seam a walnut has anyway, with something to make sure of it
  row(kit, [0.62, 0.36, 0.1].map(a => ({ at: [0.034, 1.05 + Math.cos(a) * r * 1.07, Math.sin(a) * r * 0.99] as V, yaw: 0 })), 0.008); kit.of('metal'); for (const s of [-1, 1]) kit.ring(0.058, 0.01, IRON, [s * 0.45, 1.16, 0.05], [0, Math.PI / 2, 0]); kit.of('shell')
  const jaw = new NutKit(); jaw.shape(new SphereGeometry(1, 26, 14).scale(0.22, 0.075, 0.1), '#734a28', [0, -0.045, 0.33]); jaw.of('wet').shape(new SphereGeometry(1, 16, 9).scale(0.18, 0.035, 0.075), '#2a0e0e', [0, -0.01, 0.352]).shape(new SphereGeometry(1, 14, 9).scale(0.09, 0.024, 0.08), '#6e2426', [0, 0.014, 0.33]); hinges(jaw, 0.215, 0.24); teeth(jaw, 6, 0.15, 0.0, 0.422, -1, 0.026)
  const stick = (k: NutKit, end: number) => k.of('shell').tube([0.013, 0.011, 0.36], '#b8945a', [0, -end - 0.14, 0.085], [-0.53, 0, 0], 10).ball(0.024, '#d8cfb4', [0, -end - 0.3, 0.177])
  return { body: kit.build(), jaw: jaw.build(), arm: [arm(0.62, '#6a1a14', '#cfc8b6', true, stick), arm(0.62, '#6a1a14', '#cfc8b6', false, stick)], leg: leg(0.62, '#1d2430', '#2c1a10', 0.05), shoulder: [0.45, 1.16, 0.05], hip: [0.17, 0.62, 0], hinge: [0, 0.96, 0.03], eye: [EX, EY, ez], ball: BALL, lid: '#7a5230', iris: 0.026, face: 1.13, glow: '#ff9a3c' }
}

function cashew(): NutBody {
  const kit = new NutKit(), spine = new CatmullRomCurve3([[0, 0.5, 0.16], [0, 0.66, 0.05], [0, 0.88, -0.06], [0, 1.08, -0.03], [0, 1.24, 0.1], [0, 1.31, 0.24]].map(p => new Vector3(...p))), RADII = [0.05, 0.155, 0.2, 0.195, 0.2, 0.13]
  const tube = new TubeGeometry(spine, 72, 1, 48), pos = tube.getAttribute('position'), centre = new Vector3(), p = new Vector3()
  for (let i = 0; i <= 72; i++) { spine.getPointAt(i / 72, centre); const k = i / 72 * 5, a = Math.min(4, Math.floor(k)), f = k - a, ends = Math.min(1, Math.sqrt(Math.min(i, 72 - i) / 9.6)), size = (RADII[a] * (1 - f) + RADII[a + 1] * f) * Math.max(0.02, ends); for (let j = 0; j <= 48; j++) { const n = i * 49 + j; p.fromBufferAttribute(pos, n).sub(centre).multiplyScalar(size).add(centre); pos.setXYZ(n, p.x, p.y, p.z) } }
  tube.computeVertexNormals(); carved(tube, q => ({ out: Math.sin(q.y * 31 + q.x * 9) * 0.0025 + Math.sin(q.y * 74 + Math.sin(q.x * 40) * 2) * 0.0012, tint: shade('#c0a672', 0.72 + 0.24 * Math.sin(q.y * 5 + q.x * 7) * Math.sin(q.x * 13) - (q.z < -0.1 ? 0.1 : 0)) })); const BALL = 0.043, EX = 0.075, EY = 1.3, ez = front(tube, EX, EY) - BALL * 0.45; kit.painted(broken(tube, [{ at: [-0.17, 1.04, 0.06], r: 0.085 }, { at: [0.15, 0.94, -0.16], r: 0.06 }, { at: [EX, EY, ez + 0.02], r: 0.05, neat: true }, { at: [-EX, EY, ez + 0.02], r: 0.05, neat: true }]))
  // He has washed neither of these
  kit.of('cloth').tube([0.108, 0.1, 0.1], '#c4bca6', [0, 1.41, 0.14], [0.25, 0, 0.06], 28).ring(0.103, 0.007, '#a89f88', [0, 1.365, 0.128], [Math.PI / 2 + 0.25, 0, 0]); for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; kit.shape(new SphereGeometry(0.062, 14, 11).scale(1, 0.95 + (i % 3) * 0.12, 1), i % 4 === 1 ? '#a89c80' : '#c4bca6', [Math.sin(a) * 0.092, 1.488 + (i % 2) * 0.014, 0.165 + Math.cos(a) * 0.09]) } kit.shape(new SphereGeometry(0.12, 20, 12).scale(1, 0.55, 1), '#bfb7a0', [0, 1.532, 0.168])
  { const cloth = new CylinderGeometry(0.185, 0.225, 0.44, 84, 60, true, -0.95, 1.9), n = cloth.getAttribute('position'); for (let i = 0; i < n.count; i++) { const a = Math.atan2(n.getX(i), n.getZ(i)), low = 0.22 - n.getY(i); n.setX(i, n.getX(i) * (1 + Math.sin(a * 9) * 0.05 * low)); n.setZ(i, n.getZ(i) * (1 + Math.sin(a * 9) * 0.09 * low) + 0.004) } cloth.computeVertexNormals(); kit.painted(carved(cloth, q => { const stain = Math.sin(q.x * 31 + 1) * Math.sin(q.y * 23 + 2) + Math.sin(q.x * 67 + q.y * 41) * 0.35; return { out: 0, tint: stain > 0.62 ? '#4e130e' : stain > 0.45 ? '#7d4a36' : shade('#b9b098', 0.8 + 0.2 * Math.sin(q.y * 14)) } }), [0, 0.8, -0.012], [0.1, 0, 0]); for (const s of [-1, 1]) kit.bone([s * 0.13, 1.0, 0.13], [s * 0.05, 1.14, 0.262], 0.006, '#a89f88', 6) }
  for (const s of [-1, 1]) { socket(kit, s * EX, EY, ez, BALL, '#93804f', s * 0.42); kit.soft([0.078, 0.013, 0.022], 0.005, '#4a3a20', [s * 0.078, EY + 0.068, ez + 0.034], [0, s * 0.4, s * 0.3]) }
  kit.of('wet').shape(new SphereGeometry(1, 22, 12).scale(0.115, 0.06, 0.06), GAP, [0, 1.17, 0.275]); kit.of('shell').shape(new TorusGeometry(1, 0.09, 9, 36).scale(0.116, 0.063, 0.09), '#97824f', [0, 1.172, 0.31]); teeth(kit, 8, 0.1, 1.21, 0.334, 1, 0.015); works(kit, [-0.16, 1.04, 0.06], 0.075, -1.3); leak(kit, [-0.192, 0.98, 0.09], 0.18); works(kit, [0.14, 0.94, -0.15], 0.055, 2.3); kit.of('metal'); for (const s of [-1, 1]) kit.ring(0.054, 0.009, IRON, [s * 0.195, 1.08, 0.02], [0, Math.PI / 2, 0]); kit.of('shell')
  const jaw = new NutKit(); jaw.shape(new SphereGeometry(1, 24, 13).scale(0.115, 0.045, 0.065), '#a58d5a', [0, -0.03, 0.225]); jaw.of('wet').shape(new SphereGeometry(1, 14, 8).scale(0.095, 0.022, 0.05), '#2a0e0e', [0, -0.008, 0.236]).shape(new SphereGeometry(1, 12, 8).scale(0.05, 0.014, 0.05), '#6e2426', [0, 0.008, 0.222]); hinges(jaw, 0.112, 0.16); teeth(jaw, 7, 0.085, 0.004, 0.282, -1, 0.014)
  return { body: kit.build(), jaw: jaw.build(), arm: [arm(0.78, '#b4ab94', '#a89f88', false, (k, end) => { k.of('shell').soft([0.02, 0.03, 0.15], 0.008, '#3a2416', [0, -end - 0.05, 0.05]); k.bolt([0.011, -end - 0.05, 0.02], 0.004, [0, 0, Math.PI / 2]).bolt([0.011, -end - 0.05, 0.08], 0.004, [0, 0, Math.PI / 2]); k.of('metal').soft([0.007, 0.115, 0.23], 0.003, '#aab0b2', [0, -end - 0.075, 0.235]); k.of('wet').soft([0.0085, 0.036, 0.19], 0.004, '#4e100b', [0, -end - 0.118, 0.245]) }), arm(0.78, '#b4ab94', '#a89f88', true)], leg: leg(0.56, '#6c7480', '#2a2622', 0.032), shoulder: [0.2, 1.08, 0.02], hip: [0.075, 0.56, 0.06], hinge: [0, 1.15, 0.05], eye: [EX, EY, ez], ball: BALL, lid: '#a58e5c', iris: 0.018, face: 1.24, glow: '#c8ff9a' }
}

function pistachio(): NutBody {
  const kit = new NutKit(), mid = 0.76
  kit.painted(carved(lathe([[-0.3, 0], [-0.26, 0.11], [-0.1, 0.205], [0.08, 0.215], [0.22, 0.14], [0.31, 0]], 56), p => ({ out: Math.sin(p.y * 40) * 0.002, tint: shade('#8fae4a', 0.62 + 0.32 * Math.sin(Math.atan2(p.x, p.z) * 5 + p.y * 12) ** 2) })), [0, mid, 0.015])
  // Two halves of a shell that never did shut
  for (const s of [-1, 1]) { const half = new SphereGeometry(1, 52, 44, 0, Math.PI).rotateY(Math.PI / 2 * s).scale(0.24, 0.35, 0.235); kit.painted(carved(half, p => ({ out: Math.sin(p.y * 60 + p.z * 14) * 0.0014 + Math.sin(p.z * 90 + Math.sin(p.y * 30)) * 0.001, tint: shade('#d6c096', 0.7 + 0.3 * Math.sin(p.z * 16 + p.y * 3) ** 2) })), [s * 0.052, mid, -0.02], [0, s * 0.42, s * -0.16]) }
  const BALL = 0.06, EX = 0.068, EY = 0.87, ez = 0.158; for (const s of [-1, 1]) { socket(kit, s * EX, EY, ez, BALL, '#5f7a2e', s * 0.22); kit.of('metal').bone([s * 0.2, mid + 0.1, 0.02], [s * 0.12, mid + 0.02, 0.06], 0.008, STEEL).bone([s * 0.2, mid - 0.12, 0.02], [s * 0.12, mid - 0.06, 0.06], 0.008, STEEL); kit.bolt([s * 0.292, mid, 0.02], 0.012, [0, 0, Math.PI / 2]) } kit.of('shell')
  kit.of('wet').shape(new SphereGeometry(1, 20, 11).scale(0.1, 0.045, 0.05), GAP, [0, 0.71, 0.196]); kit.of('shell').shape(new TorusGeometry(1, 0.09, 8, 34).scale(0.101, 0.048, 0.07), '#5f7a2e', [0, 0.712, 0.226]); teeth(kit, 9, 0.088, 0.738, 0.244, 1, 0.012)
  kit.of('cloth'); for (const s of [-1, 1]) kit.cone(0.045, 0.085, '#6a1a14', [s * 0.045, 0.56, 0.2], [0, 0, s * Math.PI / 2], 14); kit.soft([0.034, 0.038, 0.03], 0.01, '#4e130f', [0, 0.56, 0.205]).tube([0.07, 0.09, 0.06], '#6a1a14', [0.02, 1.11, 0], [0, 0, -0.14], 26).ring(0.09, 0.008, '#c4bca6', [0.016, 1.082, 0], [Math.PI / 2, 0.14, 0]).ball(0.03, '#c4bca6', [0.03, 1.16, 0]); works(kit, [-0.12, 0.6, 0.165], 0.045, -0.6); leak(kit, [-0.13, 0.57, 0.2], 0.1)
  const jaw = new NutKit(); jaw.shape(new SphereGeometry(1, 22, 12).scale(0.1, 0.032, 0.05), '#66802f', [0, -0.022, 0.17]); jaw.of('wet').shape(new SphereGeometry(1, 14, 8).scale(0.082, 0.016, 0.04), '#2a0e0e', [0, -0.006, 0.18]).shape(new SphereGeometry(1, 12, 8).scale(0.044, 0.011, 0.04), '#6e2426', [0, 0.006, 0.17]); hinges(jaw, 0.098, 0.12); teeth(jaw, 8, 0.075, 0.003, 0.216, -1, 0.011)
  return { body: kit.build(), jaw: jaw.build(), arm: [arm(0.5, '#4e622a', '#cfc8b6', false), arm(0.5, '#4e622a', '#cfc8b6', true)], leg: leg(0.5, '#5a7030', '#7c1f18', 0.026), shoulder: [0.24, 0.84, 0], hip: [0.075, 0.5, 0], hinge: [0, 0.7, 0.03], eye: [EX, EY, ez], ball: BALL, lid: '#6f8c38', iris: 0.017, face: 0.82, glow: '#ffffff' }
}

const BUILT: Record<NutKind, () => NutBody> = { peanut, wally: walnut, sammy: cashew, pip: pistachio }, made: Partial<Record<NutKind, NutBody>> = {}
export const nutBody = (kind: NutKind): NutBody => made[kind] ??= BUILT[kind]()

/** An eye that has not been shut properly since they switched it on: wet, red round the edges, and a hole in the middle for the lamp */
export function globe(r: number, iris: number, glow: string) {
  const shape = new SphereGeometry(r, 44, 36).rotateX(Math.PI / 2), white = new Color('#d9cfb8'), red = new Color('#7c1a14'), dark = new Color('#0a0605'), ring = new Color(glow).multiplyScalar(0.34), out = Math.max(iris * 1.35, r * 0.46), c = new Color(), long = Math.asin(Math.min(0.9, out / r))
  carved(shape, p => { const a = Math.atan2(p.y, p.x), off = Math.acos(Math.min(1, p.z / r)), k = off / long; if (k < 0.5) return { out: 0, tint: dark }; if (k < 1) return { out: 0, tint: c.copy(ring).multiplyScalar(0.55 + 0.45 * Math.sin(a * 22) * Math.sin(a * 9 + 1) + k * 0.5) }; if (k < 1.14) return { out: 0, tint: dark }; const vein = Math.abs(Math.sin(a * 7 + Math.sin(off * 9) * 0.7)) < 0.13 + off * 0.07 ? 0.65 : 0; return { out: 0, tint: c.copy(white).lerp(red, Math.min(0.85, vein * Math.min(1, (k - 1.1) * 1.6) + Math.max(0, off - 0.75) * 0.7)) } })
  shape.setAttribute('surface', new BufferAttribute(new Float32Array(shape.getAttribute('position').count).fill(MADE_OF.wet), 1)); return shape
}
/** Half of what goes over one. The other half is this upside down. */
export function eyelid(r: number, tint: string) {
  const kit = new NutKit(); kit.of('shell').painted(carved(new SphereGeometry(r * 1.09, 26, 10, 0, Math.PI * 2, 0, Math.PI / 2), p => ({ out: 0, tint: shade(tint, p.y < r * 0.16 ? 0.4 : 0.8) }))).shape(new TorusGeometry(r * 1.075, r * 0.06, 6, 34).rotateX(Math.PI / 2), '#3a2214', [0, 0, 0]); return kit.build()
}
