import { getAudio } from './audioOutput'
import { voicesHeard } from './voice'

const STORAGE_MIC = 'ap3x-mic'

/** Whether the mic should come on at launch. It does unless the player has switched it off. */
export const isMicWanted = () => typeof window === 'undefined' || localStorage.getItem(STORAGE_MIC) !== 'off'
export function saveMicWanted(wanted: boolean) { localStorage.setItem(STORAGE_MIC, wanted ? 'on' : 'off') }

export interface Mic {
  /** What the other players hear */
  stream: MediaStream
  /** The microphone itself, which ends if it is unplugged */
  track: MediaStreamTrack
  close: () => void
}

/**
 * Android headsets and phones treat a microphone with echo removal as a phone call, and then play
 * everything, music included, at phone-call quality. Without it they leave the sound alone.
 */
const playsLikeACall = () => /Android|OculusBrowser|Quest|iPhone|iPad/i.test(navigator.userAgent)

function record(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) return Promise.reject(new DOMException('No microphone support', 'NotSupportedError'))
  const clean = !playsLikeACall()
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: clean, noiseSuppression: clean, autoGainControl: clean, channelCount: { ideal: 1 }, sampleRate: { ideal: 48000 } } })
}

export async function openMic(): Promise<Mic> {
  const raw = await record()
  const track = raw.getAudioTracks()[0]
  let tidied: { stream: MediaStream; stop: () => void } | null = null
  if (playsLikeACall()) try { tidied = await tidy(raw) } catch { /* An untidied voice still beats none */ }
  return { stream: tidied?.stream ?? raw, track, close: () => { tidied?.stop(); raw.getTracks().forEach(t => t.stop()) } }
}

/**
 * Stands in for what the browser would have done: lets the player's voice through and holds back
 * the room, the game's own sound and other players' voices leaking from the speakers.
 * It looks 40 ms ahead, so words keep their first letter, and once open it takes much less to stay open: a voice
 * trailing off used to be chopped into pieces.
 */
export const GATE = `registerProcessor('ap3x-gate', class extends AudioWorkletProcessor {
  constructor() {
    super()
    this.ahead = new Float32Array(Math.ceil(sampleRate * 0.04)); this.at = 0
    this.near = 0; this.far = 0; this.room = 0.003; this.gain = 0.03; this.hold = 0; this.on = true
    this.port.onmessage = () => { this.on = false }
  }
  level(input) {
    if (!input || !input[0]) return 0
    let sum = 0
    for (const sample of input[0]) sum += sample * sample
    return Math.sqrt(sum / input[0].length)
  }
  process(inputs, outputs) {
    const out = outputs[0][0], mic = inputs[0][0], length = out.length, seconds = length / sampleRate
    const fade = time => Math.exp(-seconds / time)
    const near = this.level(inputs[0]), far = this.level(inputs[1])
    this.near = Math.max(near, this.near * fade(0.05))
    // Speakers are heard late, so remember what they played for a while
    this.far = Math.max(far, this.far * fade(0.35))
    // The quietest it gets between words is the sound of the room
    this.room += (this.near - this.room) * (1 - fade(this.near < this.room ? 0.1 : 12))
    const needed = Math.max(0.006, this.room * 2.5, this.far * 0.2), talking = this.near > (this.hold > 0 ? needed * 0.55 : needed)
    this.hold = talking ? 0.6 : Math.max(0, this.hold - seconds)
    // Opens before the word arrives, and sinks away slowly enough that the room never seems to switch off
    const target = this.hold > 0 ? 1 : 0.05, step = 1 / (sampleRate * (target > this.gain ? 0.02 : 0.35))
    for (let i = 0; i < length; i++) {
      this.gain = target > this.gain ? Math.min(target, this.gain + step) : Math.max(target, this.gain - step)
      out[i] = this.ahead[this.at] * this.gain
      this.ahead[this.at] = mic ? mic[i] : 0
      this.at = (this.at + 1) % this.ahead.length
    }
    return this.on
  }
})`
let gateReady: Promise<void> | null = null

async function tidy(raw: MediaStream) {
  const ctx = getAudio()
  if (!ctx?.audioWorklet) throw new Error('No audio worklet')
  gateReady ??= (async () => {
    const url = URL.createObjectURL(new Blob([GATE], { type: 'text/javascript' }))
    try { await ctx.audioWorklet.addModule(url) } catch (error) { gateReady = null; throw error } finally { URL.revokeObjectURL(url) }
  })()
  await gateReady
  const source = ctx.createMediaStreamSource(raw), rumble = ctx.createBiquadFilter(), clear = ctx.createBiquadFilter(), hush = ctx.createBiquadFilter(), even = ctx.createDynamicsCompressor(), out = ctx.createMediaStreamDestination()
  const gate = new AudioWorkletNode(ctx, 'ap3x-gate', { numberOfInputs: 2, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit' })
  const others = voicesHeard(ctx)
  rumble.type = 'highpass'; rumble.frequency.value = 90
  // A headset's microphone is boxy up close. A little lift where words are told apart, and the hiss above them taken down.
  clear.type = 'peaking'; clear.frequency.value = 3000; clear.Q.value = 0.7; clear.gain.value = 3
  hush.type = 'highshelf'; hush.frequency.value = 9000; hush.gain.value = -6
  // Lifts quiet talkers and holds back loud ones
  even.threshold.value = -26; even.knee.value = 14; even.ratio.value = 3.5; even.attack.value = 0.006; even.release.value = 0.28
  out.channelCount = 1
  source.connect(rumble).connect(clear).connect(hush).connect(gate).connect(even).connect(out)
  others.connect(gate, 0, 1)
  return { stream: out.stream, stop: () => { gate.port.postMessage('stop'); others.disconnect(gate); source.disconnect(); rumble.disconnect(); clear.disconnect(); hush.disconnect(); gate.disconnect(); even.disconnect() } }
}

/**
 * Headsets cannot show the browser's permission question once VR has started, so it has to be
 * answered before. Returns true if the player was asked just now.
 */
export async function askForMicBeforeVR(): Promise<boolean> {
  try {
    const { state } = await navigator.permissions.query({ name: 'microphone' as PermissionName })
    if (state !== 'prompt') return false
  } catch { /* This browser will not say, so just ask */ }
  try { (await record()).getTracks().forEach(track => track.stop()) } catch { /* Turning the mic on explains what went wrong */ }
  return true
}

/** What to tell a player whose mic would not start */
export function micProblem(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotFoundError') return 'No microphone was found. Plug one in, then turn the mic on again.'
  if (name === 'NotReadableError') return 'Another app is using your microphone. Close it, then turn the mic on again.'
  if (name === 'NotSupportedError') return 'This browser cannot use a microphone here.'
  if (window.self !== window.top) return 'The mic is blocked inside this preview window. Open the game in its own tab.'
  return 'Your browser is blocking it. Allow the microphone for this site in the browser settings, then turn it on again.'
}
