import { getAudio, tape } from './audioOutput'
import { tapeMusic } from './gameMusic'

/** MP4 opens everywhere, the headset's own player included. WebM is for browsers that cannot make one. */
const FORMATS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4']
export const FRAME_RATE = 30
/** Videos are held in memory until they are saved, so they cannot go on forever. */
export const MAX_SECONDS = 300
const KEPT = { videos: 3, photos: 6 }
/** Formats this browser claimed to know but then made nothing with */
const broken = new Set<string>()

export interface Clip { name: string; url: string; /** Null for a photo */ seconds: number | null; megabytes: number }

let clips: Clip[] = []
const listeners = new Set<() => void>()
const setClips = (next: Clip[]) => { clips.filter(clip => !next.includes(clip)).forEach(clip => URL.revokeObjectURL(clip.url)); clips = next; listeners.forEach(fn => fn()) }
const keep = (clip: Clip) => {
  let videos = 0, photos = 0
  setClips([clip, ...clips].filter(c => c.seconds === null ? ++photos <= KEPT.photos : ++videos <= KEPT.videos))
}
/** The latest videos and photos, kept in case the browser held back a download, which a headset cannot ask about inside VR. */
export const videoClips = {
  get: () => clips,
  subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } },
  clear: () => setClips([]),
}

export function download(clip: Clip) {
  const link = document.createElement('a')
  link.href = clip.url; link.download = clip.name
  document.body.append(link)
  link.click()
  link.remove()
}

/** Copies a picture read back from the graphics card, which comes upside down and may be see-through in places. */
export function flipOpaque(from: Uint32Array, to: Uint32Array, width: number, height: number) {
  for (let y = 0; y < height; y++) {
    let read = (height - 1 - y) * width, write = y * width
    for (const end = write + width; write < end; write++, read++) to[write] = from[read] | 0xff000000
  }
}

const twoDigits = (n: number) => String(n).padStart(2, '0')
export function clipName(at: Date, type: string) {
  const [day, time] = [[at.getFullYear(), at.getMonth() + 1, at.getDate()], [at.getHours(), at.getMinutes(), at.getSeconds()]].map(part => part.map(twoDigits).join('-'))
  return `GORE-DON_${day}_${time}.${type.includes('jpeg') ? 'jpg' : type.includes('mp4') ? 'mp4' : 'webm'}`
}

/** Turns one picture read back from the graphics card into a photo and downloads it. Null when the browser could not make one. */
export async function savePhoto(from: Uint8Array, width: number, height: number): Promise<Clip | null> {
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  const pen = canvas.getContext('2d', { alpha: false })
  if (!pen) return null
  const image = pen.createImageData(width, height)
  flipOpaque(new Uint32Array(from.buffer, from.byteOffset, width * height), new Uint32Array(image.data.buffer), width, height)
  pen.putImageData(image, 0, 0)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.93))
  if (!blob?.size) return null
  const clip: Clip = { name: clipName(new Date(), blob.type), url: URL.createObjectURL(blob), seconds: null, megabytes: blob.size / 1e6 }
  keep(clip)
  download(clip)
  return clip
}

export interface Recording {
  width: number
  height: number
  /** Adds a frame: RGBA straight from the graphics card, bottom row first */
  frame: (pixels: Uint8Array) => void
  /** False once the browser has given up on it, which can happen at any time */
  running: () => boolean
  /** Ends the video and downloads it. Null when nothing usable was recorded. */
  stop: () => Promise<Clip | null>
}

/** Starts filming onto a hidden canvas. Throws when this browser cannot record. */
export function startRecording(width: number, height: number): Recording {
  const type = typeof MediaRecorder === 'undefined' ? undefined : FORMATS.find(format => !broken.has(format) && MediaRecorder.isTypeSupported(format))
  const canvas = document.createElement('canvas')
  canvas.width = width; canvas.height = height
  const pen = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
  if (!type || !pen || !canvas.captureStream) throw new Error('This browser cannot record video')
  const image = pen.createImageData(width, height), pixels = new Uint32Array(image.data.buffer)

  const chunks: Blob[] = [], cleanups: Array<() => void> = []
  let film: (MediaStreamTrack & { requestFrame?: () => void }) | null = null
  let recorder: MediaRecorder | null = null, finished = Promise.resolve()
  let started = new Date(), endedAt = 0, over = false

  /** Runs once the first picture is on the canvas, so no video opens on black. */
  const roll = () => {
    const stream = canvas.captureStream(FRAME_RATE)
    film = stream.getVideoTracks()[0]
    cleanups.push(() => stream.getTracks().forEach(track => track.stop()))
    // A video without sound is better than no video
    try {
      const ctx = getAudio()
      if (ctx) {
        const sound = ctx.createMediaStreamDestination(), reel = tape(ctx)
        reel.connect(sound)
        cleanups.push(() => { reel.disconnect(sound); sound.stream.getTracks().forEach(track => track.stop()) })
        cleanups.push(tapeMusic())
        stream.addTrack(sound.stream.getAudioTracks()[0])
      }
    } catch { /* Sound is optional */ }
    const machine = recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: Math.round(width * height * FRAME_RATE * 0.22), audioBitsPerSecond: 128000 })
    finished = new Promise(resolve => { machine.onstop = () => { endedAt ||= Date.now(); over = true; resolve() } })
    machine.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
    started = new Date()
    machine.start(1000)
  }

  return {
    width, height,
    running: () => !over,
    frame: from => {
      if (over) return
      flipOpaque(new Uint32Array(from.buffer, from.byteOffset, width * height), pixels, width, height)
      // Asks for this very picture: the browser's own timer runs late when the game keeps it busy
      film?.requestFrame?.()
      pen.putImageData(image, 0, 0)
      if (!recorder) try { roll() } catch { over = true }
    },
    stop: async () => {
      // It also stops by itself when the encoder gives up; what it made so far is still saved
      endedAt ||= Date.now()
      over = true
      if (recorder && recorder.state !== 'inactive') { recorder.stop(); await finished }
      cleanups.splice(0).forEach(fn => fn())
      const plain = type.split(';')[0], blob = new Blob(chunks, { type: plain })
      if (!blob.size) { if (recorder) broken.add(type); return null }
      const clip: Clip = { name: clipName(started, plain), url: URL.createObjectURL(blob), seconds: Math.round((endedAt - started.getTime()) / 1000), megabytes: blob.size / 1e6 }
      keep(clip)
      download(clip)
      return clip
    },
  }
}
