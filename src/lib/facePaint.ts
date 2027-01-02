import { FACE_IDS, FACES, inkLines, inkMouth, isPreset, type PresetId } from './faces'

/** Faces players draw for themselves: one picture for each thing a mouth does. */
export const FACE_SIZE = 256
export const FRAMES = ['quiet', 'talking', 'screaming'] as const
export type FrameId = typeof FRAMES[number]
/** Three PNGs as data addresses, in the order of FRAMES. Clear wherever nothing was painted. */
export type FaceFrames = readonly [string, string, string]
/** How far round the head a painted face reaches from the tip of the nose, in radians. The whole front of it. */
export const FACE_REACH = 1.27
/** Louder than the first and the mouth is open; louder than the second and it is a scream. The same steps the plain face uses. */
export const frameFor = (speaking: number) => speaking > 0.45 ? 2 : speaking > 0.015 ? 1 : 0

// ---- Checking what other people send ------------------------------------------------------------
const PNG = 'data:image/png;base64,'
const LONGEST = 120_000
/** A picture of exactly the right size and nothing else. A tiny file can claim to be a picture big enough to stop the game. */
export function isFrame(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > LONGEST || !value.startsWith(PNG) || !/^[A-Za-z0-9+/]+={0,2}$/.test(value.slice(PNG.length))) return false
  try {
    const head = atob(value.slice(PNG.length, PNG.length + 32)), at = (i: number) => (head.charCodeAt(i) << 24 | head.charCodeAt(i + 1) << 16 | head.charCodeAt(i + 2) << 8 | head.charCodeAt(i + 3)) >>> 0
    return head.slice(0, 8) === '\x89PNG\r\n\x1a\n' && head.slice(12, 16) === 'IHDR' && at(16) === FACE_SIZE && at(20) === FACE_SIZE
  } catch { return false }
}
export const readFrames = (value: unknown): FaceFrames | null => Array.isArray(value) && value.length === 3 && value.every(isFrame) ? [value[0], value[1], value[2]] : null
/** A short name for a face, so games can tell whether they already have it */
export function faceId(frames: FaceFrames): string {
  let hash = 2166136261
  for (const frame of frames) for (let i = 0; i < frame.length; i++) hash = Math.imul(hash ^ frame.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(36)
}
export const isFaceId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-z]{1,8}$/.test(value)

// ---- What somebody's face is made of --------------------------------------------------------------
/** The mouth of one of the faces, or three pictures of one that they drew */
export type MouthId = PresetId | 'drawn'
/** Whose eyes, whose mouth, and whatever was painted round them. With no paint it is one of the faces everybody starts with. */
export interface FaceLook { eyes: PresetId; mouth: MouthId; frames: FaceFrames | null }
/** The eyes and the mouth, small enough to go out with everything else twenty times a second */
export const lookCode = ({ eyes, mouth }: Pick<FaceLook, 'eyes' | 'mouth'>) => `${FACE_IDS.indexOf(eyes)}${mouth === 'drawn' ? 'd' : FACE_IDS.indexOf(mouth)}`
export function readLook(code: unknown): Pick<FaceLook, 'eyes' | 'mouth'> | null {
  if (typeof code !== 'string' || !/^[0-9][0-9d]$/.test(code)) return null
  const eyes = FACE_IDS[Number(code[0])], mouth = code[1] === 'd' ? 'drawn' : FACE_IDS[Number(code[1])]
  return eyes && mouth ? { eyes, mouth } : null
}

// ---- This player's own --------------------------------------------------------------------------
const KEY = 'ap3x-face-v2', OLD_KEY = 'ap3x-face-v1'
interface Mine extends FaceLook { /** Wearing the paint, rather than the face that is under it */ on: boolean; id: string | null; look: FaceLook }
let mine: Mine | null = null
const listeners = new Set<() => void>()
const settle = (m: Omit<Mine, 'look' | 'id'>): Mine => { const on = m.on && !!m.frames; return { ...m, on, id: m.frames ? faceId(m.frames) : null, look: { eyes: m.eyes, mouth: m.mouth === 'drawn' && !on ? m.eyes : m.mouth, frames: on ? m.frames : null } } }
const NOTHING = settle({ on: false, frames: null, eyes: 'og', mouth: 'og' })
const keep = ({ on, frames, eyes, mouth }: Mine) => { try { localStorage.setItem(KEY, JSON.stringify({ on, eyes, mouth, frames })); return true } catch { return false } }
function load(): Mine {
  if (typeof localStorage === 'undefined') return NOTHING
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { on?: unknown; frames?: unknown; eyes?: unknown; mouth?: unknown } | null
    if (saved && isPreset(saved.eyes)) { const frames = readFrames(saved.frames); return settle({ on: saved.on === true, frames, eyes: saved.eyes, mouth: isPreset(saved.mouth) || saved.mouth === 'drawn' ? saved.mouth : saved.eyes }) }
    // Somebody who painted one back when there was only the one face to paint over keeps it exactly as it was
    const before = JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null') as { on?: unknown; frames?: unknown } | null, frames = readFrames(before?.frames)
    const made = before?.on === true && frames ? settle({ on: true, frames, eyes: 'og', mouth: 'drawn' }) : (face => settle({ on: false, frames, eyes: face, mouth: face }))(dealt(Math.random()))
    keep(made); return made
  } catch { return NOTHING }
}
/** Which face somebody gets the first time they turn up. It is theirs after that, until they change it. */
export const dealt = (roll: number): PresetId => FACE_IDS[Math.min(FACE_IDS.length - 1, Math.floor(roll * FACE_IDS.length))]
export const myFace = {
  get: () => mine ??= load(),
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  /** What everybody sees */
  worn: (): FaceLook => myFace.get().look,
  /** Gives false when the browser would not keep it past this visit */
  set(change: Partial<Pick<Mine, 'on' | 'eyes' | 'mouth'>> & { frames?: FaceFrames }): boolean {
    const now = myFace.get()
    mine = settle({ on: change.on ?? now.on, frames: change.frames ?? now.frames, eyes: change.eyes ?? now.eyes, mouth: change.mouth ?? now.mouth })
    listeners.forEach(listener => listener())
    return keep(mine)
  },
}

// ---- Drawing -----------------------------------------------------------------------------------
type Pen = CanvasRenderingContext2D
/** Everybody's eyes, as shares of the radius of a head. Paint goes round them: they belong to the head, not to the picture, so nothing here can draw, cover or rub them out. */
export const EYE = { x: 0.28, y: 0.12, r: 0.265, white: 0.246, pupil: 0.042 } as const
/** Everyone blinks together, for a moment every two seconds. `t` is in seconds. */
export const isBlinking = (t: number) => t % 2 < 0.14
/** Dots to the radius of a head, on a picture of a face */
export const FACE_UNIT = FACE_SIZE / 2 / Math.sin(FACE_REACH)
/** How far open a mouth is in each of the three pictures, for starting them off */
const OPEN = [0, 0.45, 1] as const
export const LIDS = '/images/faces/lids.png'

/** Pours a colour into everything joined to one spot that looks like it. `rgba` is written straight in, so 0 alpha rubs out. */
export function pour(data: Uint8ClampedArray, wide: number, tall: number, x: number, y: number, rgba: readonly [number, number, number, number], slack = 60) {
  x = Math.floor(x); y = Math.floor(y)
  if (x < 0 || y < 0 || x >= wide || y >= tall) return 0
  const start = (y * wide + x) * 4, from = [data[start], data[start + 1], data[start + 2], data[start + 3]]
  // Clear is clear, whatever colour it is hiding
  const same = (i: number) => from[3] < 8 && data[i + 3] < 8 + slack ? true : Math.abs(data[i + 3] - from[3]) <= slack && Math.abs(data[i] - from[0]) <= slack && Math.abs(data[i + 1] - from[1]) <= slack && Math.abs(data[i + 2] - from[2]) <= slack
  const seen = new Uint8Array(wide * tall), queue = [y * wide + x]
  let filled = 0
  seen[queue[0]] = 1
  while (queue.length) {
    const at = queue.pop()!, px = at % wide, i = at * 4
    if (!same(i)) continue
    data[i] = rgba[0]; data[i + 1] = rgba[1]; data[i + 2] = rgba[2]; data[i + 3] = rgba[3]; filled++
    for (const other of [px > 0 ? at - 1 : -1, px < wide - 1 ? at + 1 : -1, at - wide, at + wide]) if (other >= 0 && other < seen.length && !seen[other]) { seen[other] = 1; queue.push(other) }
  }
  return filled
}

export type Tool = 'brush' | 'eraser' | 'fill'
export const PALETTE = ['#090909', '#ffffff', '#ff2233', '#ff8800', '#ffd700', '#39c614', '#05cdff', '#2b4bff', '#9b3cf0', '#ff4fa0', '#7a4a26', '#f2b48c'] as const
const DEEPEST = 24
interface Step { frame: number; eyes: PresetId; mouth: MouthId; painted: boolean; pictures: (ImageData | null)[] }

/** The table faces are painted at. The page and the headset both draw through it, on the same pictures. */
export class FaceStudio {
  readonly canvases = FRAMES.map(() => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = FACE_SIZE; return canvas })
  frame = 0
  tool: Tool = 'brush'
  color: string = PALETTE[0]
  size = 12
  /** Whose eyes are in it, and whose mouth */
  eyes: PresetId
  mouth: MouthId
  /** Anything on it that was not there when it was handed over */
  painted = false
  /** Goes up whenever a picture changes, for whoever is showing it */
  version = 0
  private last: { x: number; y: number } | null = null
  private before: Step[] = []
  private listeners = new Set<() => void>()
  /** Settles once whatever was saved last time is back on the table */
  readonly ready: Promise<void>

  constructor(saved: FaceLook) {
    this.eyes = saved.eyes; this.mouth = saved.mouth; this.painted = !!saved.frames
    if (!saved.frames) { this.canvases.forEach((_, i) => this.ink(i)); this.ready = Promise.resolve(); return }
    this.ready = Promise.all(saved.frames.map((address, i) => new Promise<void>(done => {
      const image = new Image()
      image.onload = () => { this.lay(i, image); done() }
      image.onerror = () => done()
      image.src = address
    }))).then(() => this.changed())
  }
  /** Everything about a face that is only a drawing: all of it but the eyes, and but the mouth, if that is going to move */
  private ink(frame: number) {
    const pen = this.pen(frame), face = FACES[this.eyes]; pen.clearRect(0, 0, FACE_SIZE, FACE_SIZE); inkLines(pen, face.marks, face.thick, FACE_SIZE / 2, FACE_UNIT)
    if (this.mouth === 'drawn') inkMouth(pen, face, OPEN[frame], FACE_SIZE / 2, FACE_UNIT)
  }
  private lay(frame: number, picture: CanvasImageSource) { const pen = this.pen(frame); pen.clearRect(0, 0, FACE_SIZE, FACE_SIZE); pen.drawImage(picture, 0, 0, FACE_SIZE, FACE_SIZE) }
  private pen(frame = this.frame) { return this.canvases[frame].getContext('2d', { willReadFrequently: true })! }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  getVersion = () => this.version
  private changed() { this.version++; this.listeners.forEach(listener => listener()) }
  set(change: Partial<Pick<FaceStudio, 'frame' | 'tool' | 'color' | 'size'>>) { this.lift(); Object.assign(this, change); this.changed() }
  private remember(all = false) {
    this.before.push({ frame: this.frame, eyes: this.eyes, mouth: this.mouth, painted: this.painted, pictures: this.canvases.map((_, i) => all || i === this.frame ? this.pen(i).getImageData(0, 0, FACE_SIZE, FACE_SIZE) : null) })
    if (this.before.length > DEEPEST) this.before.shift()
  }
  get canUndo() { return this.before.length > 0 }
  /** One of the faces everybody starts with, on a clean head */
  pick(face: PresetId) { this.lift(); this.remember(true); this.eyes = face; this.mouth = face; this.frame = 0; this.painted = false; this.canvases.forEach((_, i) => this.ink(i)); this.changed() }
  /** A mouth that moves by itself, or three that do not and are theirs to draw */
  setMouth(mouth: MouthId) {
    if (mouth === this.mouth) return
    this.lift(); this.remember(true); const was = this.mouth; this.mouth = mouth; this.frame = 0
    if (!this.painted) { this.canvases.forEach((_, i) => this.ink(i)); this.painted = mouth === 'drawn' }
    // All three start from the one they have been painting, with the mouth it had put in
    else if (mouth === 'drawn') for (const i of [2, 1, 0]) { if (i) this.lay(i, this.canvases[0]); inkMouth(this.pen(i), FACES[was === 'drawn' ? this.eyes : was], OPEN[i], FACE_SIZE / 2, FACE_UNIT) }
    this.changed()
  }

  /** Puts the brush down, or drags it on from where it was. Pixels from the top left. */
  touch(x: number, y: number) {
    const pen = this.pen(), first = !this.last
    if (first) { this.remember(); this.painted = true }
    else if (this.tool === 'fill') return // Once per press
    if (this.tool === 'fill') {
      const picture = pen.getImageData(0, 0, FACE_SIZE, FACE_SIZE), n = parseInt(this.color.slice(1), 16)
      pour(picture.data, FACE_SIZE, FACE_SIZE, x, y, [n >> 16, n >> 8 & 255, n & 255, 255]); pen.putImageData(picture, 0, 0)
    } else {
      const from = this.last ?? { x, y }
      pen.save(); pen.globalCompositeOperation = this.tool === 'eraser' ? 'destination-out' : 'source-over'
      pen.strokeStyle = this.color; pen.lineWidth = this.size; pen.lineCap = pen.lineJoin = 'round'
      pen.beginPath(); pen.moveTo(from.x, from.y); pen.lineTo(x + 0.01, y); pen.stroke(); pen.restore()
    }
    this.last = { x, y }; this.changed()
  }
  lift() { this.last = null }
  undo() {
    const step = this.before.pop(); if (!step) return
    this.frame = step.frame; this.eyes = step.eyes; this.mouth = step.mouth; this.painted = step.painted; step.pictures.forEach((picture, i) => { if (picture) this.pen(i).putImageData(picture, 0, 0) }); this.last = null; this.changed()
  }
  /** Bare skin */
  wipe() { this.remember(); this.painted = true; this.pen().clearRect(0, 0, FACE_SIZE, FACE_SIZE); this.changed() }
  /** Back to how this one was drawn to begin with */
  restore() { this.remember(); this.ink(this.frame); if (this.mouth !== 'drawn') this.painted = false; this.changed() }
  /** Starts this frame from another one, so markings only need drawing once */
  copyFrom(frame: number) { if (frame === this.frame) return; this.remember(); this.painted = true; this.lay(this.frame, this.canvases[frame]); this.changed() }
  /** With a mouth of its own there is only the one picture, and it does for all three */
  frames(): FaceFrames { const live = this.mouth !== 'drawn', [quiet, talking, screaming] = this.canvases.map((canvas, i) => live && i ? '' : canvas.toDataURL('image/png')); return live ? [quiet, quiet, quiet] : [quiet, talking, screaming] }
  look(): FaceLook { return { eyes: this.eyes, mouth: this.mouth, frames: this.painted ? this.frames() : null } }
}
let studio: FaceStudio | null = null
/** One table for the whole visit, so half a face is still there after closing the menu */
export const faceStudio = () => studio ??= new FaceStudio(myFace.get().look)
