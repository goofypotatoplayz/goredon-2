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

// ---- This player's own --------------------------------------------------------------------------
const KEY = 'ap3x-face-v1'
interface Mine { /** Wearing it, rather than the face they came with */ on: boolean; frames: FaceFrames | null; id: string | null }
let mine: Mine | null = null
const listeners = new Set<() => void>()
const NOTHING: Mine = { on: false, frames: null, id: null }
function load(): Mine {
  if (typeof localStorage === 'undefined') return NOTHING
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { on?: unknown; frames?: unknown } | null, frames = readFrames(saved?.frames)
    return frames ? { on: saved?.on === true, frames, id: faceId(frames) } : NOTHING
  } catch { return NOTHING }
}
export const myFace = {
  get: () => mine ??= load(),
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  /** What everybody sees, or null for the plain face */
  worn: () => { const { on, frames } = myFace.get(); return on ? frames : null },
  /** Gives false when the browser would not keep it past this visit */
  set(change: { on?: boolean; frames?: FaceFrames }): boolean {
    const now = myFace.get(), frames = change.frames ?? now.frames
    mine = { on: (change.on ?? now.on) && !!frames, frames, id: change.frames ? faceId(change.frames) : now.id }
    listeners.forEach(listener => listener())
    try { localStorage.setItem(KEY, JSON.stringify({ on: mine.on, frames })); return true } catch { return false }
  },
}

// ---- Drawing -----------------------------------------------------------------------------------
type Pen = CanvasRenderingContext2D
/** Everybody's eyes, as shares of the radius of a head. Paint goes round them: they belong to the head, not to the picture, so nothing here can draw, cover or rub them out. */
export const EYE = { x: 0.28, y: 0.12, r: 0.265, white: 0.246, pupil: 0.042 } as const
/** Everyone blinks together, for a moment every two seconds. `t` is in seconds. */
export const isBlinking = (t: number) => t % 2 < 0.14
/** The eyes as they sit over a picture, for wherever one is painted on something flat */
export function drawEyes(pen: Pen) {
  const mid = FACE_SIZE / 2, unit = mid / Math.sin(FACE_REACH)
  for (const side of [-1, 1]) for (const [colour, r] of [['#090909', EYE.r], ['#ffffff', EYE.white], ['#090909', EYE.pupil]] as const) {
    // They turn a little way round the head, which narrows them
    pen.fillStyle = colour; pen.beginPath(); pen.ellipse(mid + side * unit * EYE.x, mid - unit * EYE.y, unit * r * 0.96, unit * r, 0, 0, Math.PI * 2); pen.fill()
  }
}
export const LIDS = '/images/faces/lids.png'
/** What everybody starts from: the face the crew has always had, shut, talking and shouting, drawn for the head it goes on. */
const STARTERS = FRAMES.map(frame => `/images/faces/${frame}.png`)
let starters: Promise<HTMLImageElement[]> | null = null
const loadStarters = () => starters ??= Promise.all(STARTERS.map(address => new Promise<HTMLImageElement>((done, failed) => {
  const image = new Image()
  image.onload = () => done(image); image.onerror = failed; image.src = address
}))).catch(error => { starters = null; throw error })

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

/** The table faces are painted at. The page and the headset both draw through it, on the same three pictures. */
export class FaceStudio {
  readonly canvases = FRAMES.map(() => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = FACE_SIZE; return canvas })
  frame = 0
  tool: Tool = 'brush'
  color: string = PALETTE[0]
  size = 12
  /** Goes up whenever a picture changes, for whoever is showing it */
  version = 0
  private last: { x: number; y: number } | null = null
  private before: { frame: number; picture: ImageData }[] = []
  private listeners = new Set<() => void>()
  /** Settles once whatever was saved last time is back on the table */
  readonly ready: Promise<void>

  private originals: HTMLImageElement[] = []

  constructor(saved: FaceFrames | null) {
    const originals = loadStarters().then(images => { this.originals = images }).catch(() => { /* Then they start from bare skin */ })
    this.ready = (saved
      ? Promise.all(saved.map((address, i) => new Promise<void>(done => {
        const image = new Image()
        image.onload = () => { this.lay(i, image); done() }
        image.onerror = () => done()
        image.src = address
      }))).then(() => originals)
      // Anything painted in the moment before they arrive is left alone
      : originals.then(() => this.originals.forEach((image, i) => { if (!this.before.some(step => step.frame === i)) this.lay(i, image) }))
    ).then(() => this.changed())
  }
  private lay(frame: number, picture: CanvasImageSource) { const pen = this.pen(frame); pen.clearRect(0, 0, FACE_SIZE, FACE_SIZE); pen.drawImage(picture, 0, 0, FACE_SIZE, FACE_SIZE) }
  private pen(frame = this.frame) { return this.canvases[frame].getContext('2d', { willReadFrequently: true })! }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  getVersion = () => this.version
  private changed() { this.version++; this.listeners.forEach(listener => listener()) }
  set(change: Partial<Pick<FaceStudio, 'frame' | 'tool' | 'color' | 'size'>>) { this.lift(); Object.assign(this, change); this.changed() }
  private remember() { this.before.push({ frame: this.frame, picture: this.pen().getImageData(0, 0, FACE_SIZE, FACE_SIZE) }); if (this.before.length > DEEPEST) this.before.shift() }
  get canUndo() { return this.before.length > 0 }

  /** Puts the brush down, or drags it on from where it was. Pixels from the top left. */
  touch(x: number, y: number) {
    const pen = this.pen(), first = !this.last
    if (first) this.remember()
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
  undo() { const step = this.before.pop(); if (!step) return; this.frame = step.frame; this.pen().putImageData(step.picture, 0, 0); this.last = null; this.changed() }
  /** Bare skin */
  wipe() { this.remember(); this.pen().clearRect(0, 0, FACE_SIZE, FACE_SIZE); this.changed() }
  /** Back to the face this frame came with */
  restore() { const image = this.originals[this.frame]; if (!image) return; this.remember(); this.lay(this.frame, image); this.changed() }
  /** Starts this frame from another one, so markings only need drawing once */
  copyFrom(frame: number) { if (frame === this.frame) return; this.remember(); this.lay(this.frame, this.canvases[frame]); this.changed() }
  frames(): FaceFrames { const [quiet, talking, screaming] = this.canvases.map(canvas => canvas.toDataURL('image/png')); return [quiet, talking, screaming] }
}
let studio: FaceStudio | null = null
/** One table for the whole visit, so half a face is still there after closing the menu */
export const faceStudio = () => studio ??= new FaceStudio(myFace.get().frames)
