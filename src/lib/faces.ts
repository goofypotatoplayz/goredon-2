/**
 * THE FACES THE CREW CAME WITH. Each was drawn by hand, in a dozen lines, and is kept as those lines, so nothing in it goes soft up close. The eyes and
 * the mouth are not part of the picture: the eyes look at whoever is looking, and the mouth opens along whatever line it was drawn as.
 * Everything is in shares of the radius of a head, from the tip of the nose, across to their left and up.
 */
export const FACE_IDS = ['og', 'goof', 'puppy', 'blank'] as const
export type PresetId = typeof FACE_IDS[number]
export const isPreset = (value: unknown): value is PresetId => FACE_IDS.some(id => id === value)
export type Point = readonly [number, number]
export type Line = readonly Point[]
export interface EyeShape { x: number; y: number; /** Half as wide, and half as tall */ rx: number; ry: number; /** The pupil: the same again, and where it was drawn, from the middle */ px: number; py: number; restX: number; restY: number }
export interface MouthShape {
  /** Shut. Left to right, and the one line both lips open from. */
  line: Line
  /** Little marks at the corners, which stay where they are */
  ticks: readonly Line[]
  /** Under the lower lip, and goes down with it */
  chin: readonly Line[]
  /** How far it opens, wide open, and how far of that is upwards */
  opens: number; up: number
  /** How much narrower it is by then. Less than nothing is wider. */
  pinch: number
  teeth: boolean
  /** Something that hangs off the lower lip, and what colour it is */
  drool?: { shape: readonly Line[]; colour: string; /** How far along the lip */ at: number }
}
export interface FaceShape { id: PresetId; name: string; eyes: readonly [EyeShape, EyeShape]; marks: readonly Line[]; mouth: MouthShape; /** Of a line */ thick: number }

/** From dots on one of the drawings to shares of a head */
const from = (mx: number, my: number, unit: number) => {
  const p = (x: number, y: number): Point => [(x - mx) / unit, (my - y) / unit]
  return { p, line: (...xy: number[]): Line => Array.from({ length: xy.length / 2 }, (_, i) => p(xy[i * 2], xy[i * 2 + 1])), eye: (x: number, y: number, rx: number, ry: number, px: number, py: number, pr: number, pt: number): EyeShape => ({ x: (x - mx) / unit, y: (my - y) / unit, rx: rx / unit, ry: ry / unit, px: pr / unit, py: pt / unit, restX: (px - x) / unit, restY: (y - py) / unit }) }
}
/** Round the edge of a head, a bit before it goes out of sight */
const round = (wide: number, tall: number): Line => Array.from({ length: 73 }, (_, i) => { const a = i / 72 * Math.PI * 2; return [Math.cos(a) * wide, Math.sin(a) * tall] })
const drawn = from(278, 276, 314), old = from(200, 200, 209.4)

export const FACES: Record<PresetId, FaceShape> = {
  og: {
    id: 'og', name: 'Original', thick: 0.021, eyes: [{ x: -0.28, y: 0.12, rx: 0.255, ry: 0.255, px: 0.042, py: 0.042, restX: 0, restY: 0 }, { x: 0.28, y: 0.12, rx: 0.255, ry: 0.255, px: 0.042, py: 0.042, restX: 0, restY: 0 }],
    marks: [round(0.745, 0.707), old.line(118, 112, 140, 112, 158, 121, 172, 128, 188, 130, 192, 123), old.line(152, 125, 164, 131, 176, 133), old.line(198, 122, 203, 131, 222, 127, 240, 119, 258, 115, 277, 115), old.line(219, 131, 235, 130, 242, 124)],
    mouth: { line: old.line(158, 282, 178, 278, 210, 277, 237, 276.5, 243, 280), ticks: [], chin: [old.line(183, 300, 205, 299, 226, 301)], opens: 0.33, up: 0.34, pinch: 0.08, teeth: false },
  },
  goof: {
    id: 'goof', name: 'Goof', thick: 0.018, eyes: [drawn.eye(117.5, 230, 38, 31.5, 101, 225, 8.5, 5.5), drawn.eye(432, 321, 50, 37, 454, 322, 11.5, 7)],
    marks: [round(0.93, 0.857), drawn.line(61, 263, 62, 273, 73, 283, 87, 286, 102, 287), drawn.line(124, 264, 149, 261), drawn.line(426, 382, 450, 381, 480, 375, 490, 370, 499, 362)],
    mouth: {
      line: drawn.line(152, 284, 165, 297, 185, 308, 208, 318, 245, 325, 300, 325, 340, 326, 369, 327), ticks: [drawn.line(134, 292, 152, 283, 171, 271), drawn.line(366, 321, 371, 333, 387, 348)], chin: [drawn.line(200, 326, 220, 340, 240, 346, 265, 346, 306, 339)], opens: 0.34, up: 0.12, pinch: 0.03, teeth: true,
      drool: { at: 0.8, colour: '#00b7c3', shape: [drawn.line(314, 326, 322, 336, 326, 350, 322, 365, 323, 379, 330, 381, 337, 379, 338, 368, 333, 352, 335, 338, 342, 334, 342, 346, 348, 348, 354, 345, 354, 334, 357, 327)] },
    },
  },
  puppy: {
    id: 'puppy', name: 'Puppy', thick: 0.018, eyes: [drawn.eye(176, 231, 61.5, 51.5, 164, 230, 43, 38), drawn.eye(368, 226, 59.5, 48, 385, 226, 40, 34)],
    marks: [round(0.93, 0.857), drawn.line(153, 172, 163, 163, 177, 160, 187, 165, 192, 172), drawn.line(346, 172, 358, 163, 374, 160, 386, 168)],
    mouth: { line: drawn.line(231, 304, 254, 303, 284, 297, 333, 292), ticks: [drawn.line(231, 299, 230, 310), drawn.line(331, 287, 333, 293, 337, 299)], chin: [drawn.line(266, 323, 282, 319, 297, 309)], opens: 0.3, up: 0.2, pinch: 0.12, teeth: true },
  },
  blank: {
    id: 'blank', name: 'Blank', thick: 0.018, eyes: [drawn.eye(128, 241, 21, 17, 126, 244, 5, 4.4), drawn.eye(378.5, 233, 19, 15.5, 379, 234, 6, 5)],
    marks: [round(0.93, 0.857), drawn.line(236, 244, 258, 243, 280, 243), drawn.line(234, 238, 236, 249), drawn.line(278, 238, 281, 249)],
    mouth: { line: drawn.line(226, 297, 243, 298, 256, 299, 268, 297, 282, 291), ticks: [], chin: [], opens: 0.27, up: 0.3, pinch: -0.35, teeth: false },
  },
}

/** How many places along a lip anything is worked out at */
export const LIP = 24
/** A line with its corners taken off, as `many` points the same way apart */
export function even(line: Line, many: number): Point[] {
  const long = [0]; for (let i = 1; i < line.length; i++) long.push(long[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  const total = long[long.length - 1] || 1, at = (d: number): Point => { let i = 1; while (i < line.length - 1 && long[i] < d) i++; const k = (d - long[i - 1]) / Math.max(1e-6, long[i] - long[i - 1]), a = line[i - 1], b = line[i], p = line[Math.max(0, i - 2)], n = line[Math.min(line.length - 1, i + 1)], bend = (m: 0 | 1) => 0.5 * (2 * a[m] + (b[m] - p[m]) * k + (2 * p[m] - 5 * a[m] + 4 * b[m] - n[m]) * k * k + (3 * a[m] - p[m] - 3 * b[m] + n[m]) * k ** 3); return [bend(0), bend(1)] }
  return Array.from({ length: many }, (_, i) => at(total * i / (many - 1)))
}
export interface Lips { top: [number, number][]; bottom: [number, number][]; /** How far the middle of the lower lip has dropped */ drop: number }
export const newLips = (): Lips => ({ top: Array.from({ length: LIP }, () => [0, 0]), bottom: Array.from({ length: LIP }, () => [0, 0]), drop: 0 })
const shut = new Map<MouthShape, Point[]>()
/** How full a mouth is, `t` of the way across it: round at the ends, and most of it in the middle */
export const fullness = (t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.62
/**
 * Where both lips are. `open` is 0 to 1. At nothing they are both exactly the line it was drawn as; open, the upper one lifts a little, the lower one drops a
 * good deal more, and the whole thing keeps whatever lean and curl it had.
 */
export function lipsAt(mouth: MouthShape, open: number, lips: Lips): Lips {
  let line = shut.get(mouth); if (!line) shut.set(mouth, line = even(mouth.line, LIP))
  const k = Math.min(1, Math.max(0, open)), mid = (line[0][0] + line[LIP - 1][0]) / 2, squeeze = 1 - mouth.pinch * k
  for (let i = 0; i < LIP; i++) { const t = i / (LIP - 1), full = fullness(t) * mouth.opens * k, x = mid + (line[i][0] - mid) * squeeze, y = line[i][1]; lips.top[i][0] = lips.bottom[i][0] = x; lips.top[i][1] = y + full * mouth.up; lips.bottom[i][1] = y - full * (1 - mouth.up) }
  lips.drop = mouth.opens * (1 - mouth.up) * k
  return lips
}
/** Somebody's jaw: quick to open, slower to shut, and never quite still while they are at it. Gives how far open it is. */
export class Jaw {
  open = 0
  private wobble = 0
  step(speaking: number, dt: number) {
    const loud = Math.min(1, Math.max(0, speaking)); this.wobble += dt * (11 + loud * 9)
    const want = loud < 0.02 ? 0 : Math.min(1, (0.16 + loud ** 0.75 * 0.84) * (0.86 + 0.14 * Math.sin(this.wobble) + 0.09 * Math.sin(this.wobble * 2.3 + 1)))
    this.open += (want - this.open) * (1 - Math.exp(-(want > this.open ? 34 : 17) * Math.min(dt, 0.1)))
    if (!want && this.open < 0.006) this.open = 0
    return this.open
  }
}

/** Where a pupil goes to look at something `dx` across and `dy` up of its own eye and `dz` in front of it. It stops at the edge, and goes back to where it was drawn for anything behind them. */
export function gaze(eye: EyeShape, dx: number, dy: number, dz: number, out: { x: number; y: number }) {
  if (dz < 0.15) { out.x = eye.restX; out.y = eye.restY; return out }
  const far = Math.hypot(dx, dy, dz), x = dx / far * 1.7, y = dy / far * 1.7, k = 1 / Math.max(1, Math.hypot(x, y)), room = 0.9
  out.x = x * k * Math.max(0, eye.rx - eye.px) * room; out.y = y * k * Math.max(0, eye.ry - eye.py) * room
  return out
}

// ---- On paper: for painting over, and for showing on a page ------------------------------------------
type Pen = Pick<CanvasRenderingContext2D, 'beginPath' | 'moveTo' | 'lineTo' | 'stroke' | 'fill' | 'ellipse' | 'closePath'> & { strokeStyle: unknown; fillStyle: unknown; lineWidth: number; lineCap: string; lineJoin: string }
const INK = '#090909'
/** `mid` is the middle of the picture, and `unit` is how many dots there are to the radius of a head */
export function inkLines(pen: Pen, lines: readonly Line[], thick: number, mid: number, unit: number, down = 0) {
  pen.strokeStyle = INK; pen.lineWidth = thick * unit; pen.lineCap = pen.lineJoin = 'round'
  for (const line of lines) { pen.beginPath(); even(line, Math.max(12, line.length * 2)).forEach(([x, y], i) => { const px = mid + x * unit, py = mid - (y - down) * unit; if (i) pen.lineTo(px, py); else pen.moveTo(px, py) }); pen.stroke() }
}
/** `seen` is where each pupil has got to. Left out, they are wherever they were drawn. */
export function inkEyes(pen: Pen, face: FaceShape, mid: number, unit: number, seen?: readonly { x: number; y: number }[]) {
  for (const [i, e] of face.eyes.entries()) for (const [colour, x, y, rx, ry] of [[INK, 0, 0, e.rx + face.thick * 0.5, e.ry + face.thick * 0.5], ['#ffffff', 0, 0, e.rx - face.thick * 0.5, e.ry - face.thick * 0.5], [INK, seen?.[i].x ?? e.restX, seen?.[i].y ?? e.restY, e.px, e.py]] as const) { pen.fillStyle = colour; pen.beginPath(); pen.ellipse(mid + (e.x + x) * unit, mid - (e.y + y) * unit, rx * unit, ry * unit, 0, 0, Math.PI * 2); pen.fill() }
}
const flat = newLips()
export function inkMouth(pen: Pen, face: FaceShape, open: number, mid: number, unit: number) {
  const { mouth, thick } = face, lips = lipsAt(mouth, open, flat), x = (n: number) => mid + n * unit, y = (n: number) => mid - n * unit
  pen.fillStyle = INK; pen.beginPath(); lips.top.forEach((p, i) => i ? pen.lineTo(x(p[0]), y(p[1])) : pen.moveTo(x(p[0]), y(p[1]))); [...lips.bottom].reverse().forEach(p => pen.lineTo(x(p[0]), y(p[1]))); pen.closePath(); pen.fill()
  if (open > 0.1) { const a = lips.bottom[LIP >> 1], b = lips.top[LIP >> 1], deep = b[1] - a[1], wide = lips.top[LIP - 1][0] - lips.top[0][0]; pen.fillStyle = '#cc6876'; pen.beginPath(); pen.ellipse(x(a[0]), y(a[1] + deep * 0.24), wide * 0.22 * unit, deep * 0.16 * unit, 0, 0, Math.PI * 2); pen.fill() }
  inkLines(pen, [lips.top, lips.bottom, ...mouth.ticks], thick, mid, unit); inkLines(pen, mouth.chin, thick, mid, unit, lips.drop)
  if (mouth.drool) { const hang = lips.drop * fullness(mouth.drool.at); pen.fillStyle = mouth.drool.colour; for (const shape of mouth.drool.shape) { pen.beginPath(); shape.forEach((p, i) => i ? pen.lineTo(x(p[0]), y(p[1] - hang)) : pen.moveTo(x(p[0]), y(p[1] - hang))); pen.closePath(); pen.fill() } }
}
