import type { MediaConnection, Peer } from 'peerjs'
import { getAudio, speakers } from './audioOutput'
import type { NetworkPlayer } from './multiplayer'
import { decodeVoice, encodeVoice, VOICE_FRAME, VOICE_RATE, type VoicePacket } from './voiceCodec'
import { VoiceMemory } from './voiceMemory'

/** Someone who turned up in our calls but not in the room gets this long to be introduced. */
const STRANGER_MS = 10000
/** Wait before ringing someone again after a call dropped. */
const REDIAL_MS = 3000
/** A call still not through after this long is given up and tried again. */
const RING_MS = 15000
/** Nobody is heard past this many metres, or on another map at all */
export const EARSHOT = 28
/** Voices sit above the music and the ship's hum. */
const BOOST = 1.7
/** Relayed voice: quieter than this is silence and is not sent. */
const GATE = 0.004
const GATE_HOLD_MS = 700
/** While nobody talks, a frame this often keeps "who can hear me" up to date. */
const KEEP_ALIVE_MS = 2000
const HEARD_MS = 5000

/** Full volume within arm's reach of a chat, then dying away to nothing at the end of earshot, as a voice does */
export const voiceVolume = (metres: number) => Math.min(1, Math.max(0, (EARSHOT - metres) / (EARSHOT - 3))) ** 1.7

export interface Room {
  players: Map<string, NetworkPlayer>
  localId: string
  blocked: Set<string>
  muted: Set<string>
  /** Nobody here but this player and whoever they gave the code to */
  inPrivate?: boolean
  /** Out of the game, and not allowed to say anything about it */
  silent?: (id: string) => boolean
  /** How somebody's voice is bent on its way out of the speakers */
  voiceKind?: (id: string) => VoiceKind
}

/** As they are, or as they sound in BTM: Mr. Peanut to the people he hunts, and those people to Mr. Peanut */
export type VoiceKind = 'plain' | /** Whoever has swallowed them, from the inside */ 'belly' | /** Somebody in a space suit, on the other side of an inch of glass */ 'helmet' | 'deep' | 'high' | /** Molten: down a hot pipe with something boiling in it */ 'molten' | /** Dredge: through a helmet full of water */ 'drowned' | /** Coil: a dry throat nobody has used in years */ 'sprung' | /** The Gantry: somebody shouting out of a torn arcade speaker */ 'torn' | /** Colossal: from ten times higher up, and from ten times lower down */ 'giant' | 'tiny'
/** How much higher or lower each comes out, how hard it is driven into distortion, and how loud it is after that. All of them follow whoever is talking up and down: nothing here reads anybody out on one note. */
/** Hertz: nothing much above this gets out through the glass of a space helmet */
export const HELMET_HZ = 800
export const BENDS: Record<Exclude<VoiceKind, 'plain' | 'helmet'>, { ratio: number; drive: number; level: number; /** How much of a second voice there is, an octave under the first */ under?: number; /** How much breath and gravel */ rasp?: number; /** How hard it is boiling */ boil?: number; /** How far under water it is */ water?: number; /** How much it catches in his throat */ dry?: number; /** How badly the speaker is torn */ torn?: number }> = {
  deep: { ratio: 0.62, drive: 2.4, level: 1, under: 0.55, rasp: 0.3 }, high: { ratio: 1.7, drive: 0, level: 1 },
  molten: { ratio: 0.72, drive: 7, level: 0.62, boil: 1 }, drowned: { ratio: 0.52, drive: 2.1, level: 1.7, water: 1 },
  sprung: { ratio: 0.8, drive: 1.7, level: 1.1, rasp: 0.75, dry: 0.5 }, torn: { ratio: 0.68, drive: 3, level: 1, rasp: 0.2, torn: 1 },
  giant: { ratio: 0.65, drive: 1.2, level: 1.15, under: 0.3 }, tiny: { ratio: 1.55, drive: 0, level: 1 },
  belly: { ratio: 0.6, drive: 1.4, level: 1.7, under: 0.45 },
}
/** Hertz: what gets through somebody, from the outside of them to whoever is in there. And how often it comes back off the walls, how long that takes each time, and how much of it does. */
export const BELLY = { hz: 520, back: [0.083, 0.137, 0.211], keeps: 0.46, wet: 0.7 } as const
/**
 * Bends the pitch of a voice without slowing it down. Two readers follow the voice through a short loop of the last moments
 * at the wrong speed; as one runs out of tape it fades into the other, which has just started again. Where it starts again is
 * wherever the tape looks most like what the other is reading, so the two of them never argue: that warble is most of what
 * makes a bent voice sound like a machine.
 */
export const BEND = `registerProcessor('ap3x-bend', class extends AudioWorkletProcessor {
  constructor({ processorOptions: { ratio, drive, under, rasp, boil, water, dry, torn } }) {
    super()
    this.drive = drive; this.on = true; this.write = 0; this.low = 0; this.reach = Math.round(sampleRate * 0.0125)
    this.main = this.reader(ratio); this.under = under || 0; this.second = this.under ? this.reader(ratio / 2) : null
    this.tape = new Float32Array(Math.round(sampleRate * 0.085) * 2 + this.reach + 8)
    this.rasp = rasp || 0; this.dry = dry || 0; this.loud = 0; this.grit = 0; this.fry = 0; this.long = 1; this.drag = 0
    this.boil = boil || 0; this.water = water || 0; this.pop = 0; this.next = 0; this.bub = 0; this.bubAt = 0; this.bubTo = 0; this.f1 = 0; this.f2 = 0; this.f3 = 0; this.sway = 0; this.seed = 7
    this.room = new Float32Array(this.water ? Math.round(sampleRate * 0.034) : 1); this.back = 0; this.damp = 0
    this.torn = torn || 0; this.bass = 0; this.cone = 0; this.cone2 = 0; this.gone = 0; this.cut = 1
    this.port.onmessage = () => { this.on = false }
  }
  chance() { this.seed = this.seed * 16807 % 2147483647; return this.seed / 2147483647 }
  reader(ratio) { return { ratio, window: Math.round(sampleRate * (ratio < 1 ? 0.085 : 0.05)), phase: 0, off: [0, 0] } }
  read(back) {
    const n = this.tape.length, at = (this.write - back + n * 2) % n, i = Math.floor(at), t = at - i
    return this.tape[i] * (1 - t) + this.tape[(i + 1) % n] * t
  }
  /** Where to start reading again, so that it lines up with what is already being read */
  match(from, against) {
    const n = this.tape.length, w = this.write + n * 2, a = Math.round(from), b = Math.round(against); let most = 0, best = 0
    for (let off = 0; off < this.reach; off += 3) { let sum = 0, size = 1e-6; for (let k = 0; k < 700; k += 9) { const x = this.tape[(w - a - off - k) % n]; sum += x * this.tape[(w - b - k) % n]; size += x * x } const like = sum / Math.sqrt(size); if (like > most) { most = like; best = off } }
    return best
  }
  follow(r) {
    const was = r.phase, half = was < 0.5; r.phase = (was + (1 - r.ratio) / r.window + 1) % 1
    const other = (r.phase + 0.5) % 1, one = r.phase * r.window + 2, two = other * r.window + 2
    if (Math.abs(r.phase - was) > 0.5) r.off[0] = this.match(one, two + r.off[1])
    else if (half !== r.phase < 0.5) r.off[1] = this.match(two, one + r.off[0])
    const a = Math.sin(Math.PI * r.phase), b = Math.sin(Math.PI * other)
    return this.read(one + r.off[0]) * a * a + this.read(two + r.off[1]) * b * b
  }
  process(inputs, outputs) {
    const from = inputs[0][0], to = outputs[0][0]
    for (let i = 0; i < to.length; i++) {
      this.tape[this.write] = from ? from[i] : 0
      let v = this.follow(this.main)
      // Something bigger saying it at the same time, an octave down
      if (this.second) v = v * 0.85 + this.follow(this.second) * this.under
      if (this.drive) {
        // Torn up, with the fizz taken off the top
        v = Math.tanh(v * this.drive + 0.12) - 0.119427
        this.low += (v - this.low) * Math.min(1, 9000 / sampleRate); v = this.low * 0.85 + v * 0.3
      }
      if (this.dry) {
        // It catches at the bottom of his throat, and never twice the same distance apart
        if ((this.fry += 33 * this.long / sampleRate) >= 1) { this.fry -= 1; this.long = 0.45 + this.chance() * 1.3; this.drag = this.chance() }
        v *= 1 - this.dry * 0.6 * this.drag * Math.sin(Math.PI * this.fry)
      }
      if (this.rasp) {
        // Breath, which is only there when there is a voice on it
        const size = Math.abs(v), noise = this.chance() * 2 - 1; this.loud += (size - this.loud) * (size > this.loud ? 0.02 : 0.0009)
        this.grit += (noise - this.grit) * 0.3; v += (this.grit * 1.2 + (noise - this.grit) * 0.3) * this.loud * 0.6 * this.rasp; v = Math.tanh(v)
      }
      if (this.torn) {
        // A speaker the size of a saucer with a rip in it: no bottom, no top, a rattle whenever it is pushed, and a wire that
        // lets go for a moment now and then
        this.bass += (v - this.bass) * Math.min(1, 6.28 * 210 / sampleRate); v -= this.bass * 0.8
        this.cone += (v - this.cone) * Math.min(1, 6.28 * 2700 / sampleRate); this.cone2 += (this.cone - this.cone2) * Math.min(1, 6.28 * 3400 / sampleRate); v = this.cone2 * 1.7
        if (v > 0.3) v += (this.chance() - 0.5) * 0.45 * (v - 0.3) * this.torn
        if (--this.next <= 0) { this.next = sampleRate * (0.5 + this.chance() * 2.2); this.gone = sampleRate * (0.012 + this.chance() * 0.04) }
        this.cut += ((--this.gone > 0 ? 0.25 : 1) - this.cut) * 0.006; v = Math.tanh(v * this.cut * 1.1)
      }
      if (this.boil) {
        // Bubbles come up through it and burst, a few every second, each one closing it off and letting it go. It crackles
        // where it is loudest, and the pipe it is in only lets the bottom out.
        if (--this.next <= 0) { this.next = sampleRate * (0.05 + this.chance() * 0.13); this.pop = 1 }
        this.pop *= 1 - 26 / sampleRate; const shut = 1 - this.boil * 0.72 * Math.sin(Math.PI * Math.min(1, this.pop))
        v *= shut; if (Math.abs(v) > 0.28 && this.chance() < 0.02) v += (this.chance() - 0.5) * 0.9 * Math.abs(v) * this.boil
        this.f1 += (v - this.f1) * Math.min(1, 6.28 * 1500 / sampleRate); v = Math.tanh(this.f1 * 1.25 + (v - this.f1) * 0.25)
      }
      if (this.water) {
        // Water takes the top off everything, and moves about. Bubbles of his own breath ring as they go past. The only wall
        // is the inside of his helmet: it answers once, quietly, before he has finished the word.
        this.sway = (this.sway + 0.7 / sampleRate) % 1
        const open = Math.min(1, 6.28 * (430 + 110 * Math.sin(6.2832 * this.sway)) / sampleRate)
        this.f1 += (v - this.f1) * open; this.f2 += (this.f1 - this.f2) * open; this.f3 += (this.f2 - this.f3) * Math.min(1, 6.28 * 900 / sampleRate)
        if (--this.next <= 0) { this.next = sampleRate * (0.09 + this.chance() * 0.3); this.bub = 1; this.bubTo = 190 + this.chance() * 260 }
        this.bub *= 1 - 17 / sampleRate; this.bubAt = (this.bubAt + this.bubTo * (1.5 - this.bub * 0.5) / sampleRate) % 1
        const loud = Math.abs(this.f3); v = this.f3 * (2.1 + 0.35 * Math.sin(6.2832 * this.bubAt) * this.bub) + Math.sin(6.2832 * this.bubAt) * this.bub * loud * 0.7
        this.damp += (this.room[this.back] * 0.16 - this.damp) * Math.min(1, 6.28 * 500 / sampleRate)
        this.room[this.back] = v; this.back = (this.back + 1) % this.room.length; v = Math.tanh(v + this.damp * this.water)
      }
      to[i] = v
      this.write = (this.write + 1) % this.tape.length
    }
    return this.on
  }
})`

/**
 * Runs beside the page: shrinks the microphone to 16 kHz and hands it over 60 ms at a time. Everything too high for that
 * rate is filtered out first by a proper sharp filter; what is left in comes back as a metallic chirp on every S.
 */
export const TAP = `registerProcessor('ap3x-mic', class extends AudioWorkletProcessor {
  constructor() {
    super()
    this.step = sampleRate / ${VOICE_RATE}; this.due = 0
    const taps = 63, cut = Math.min(0.45, 7000 / sampleRate); let sum = 0
    this.shape = Float32Array.from({ length: taps }, (_, i) => { const x = i - (taps - 1) / 2, v = (x ? Math.sin(2 * Math.PI * cut * x) / (Math.PI * x) : 2 * cut) * (0.54 - 0.46 * Math.cos(2 * Math.PI * i / (taps - 1))); sum += v; return v })
    for (let i = 0; i < taps; i++) this.shape[i] /= sum
    this.past = new Float32Array(taps); this.now = 0
    this.frame = new Float32Array(${VOICE_FRAME}); this.at = 0; this.on = true
    this.port.onmessage = () => { this.on = false }
  }
  process(inputs) {
    const samples = inputs[0][0]
    if (samples) for (let i = 0; i < samples.length; i++) {
      this.past[this.now] = samples[i]; this.now = (this.now + 1) % this.past.length
      if (++this.due < this.step) continue
      this.due -= this.step
      let total = 0
      for (let k = 0, j = this.now; k < this.shape.length; k++) { total += this.past[j] * this.shape[k]; if (++j === this.past.length) j = 0 }
      this.frame[this.at++] = total
      if (this.at === ${VOICE_FRAME}) { this.port.postMessage(this.frame.slice()); this.at = 0 }
    }
    return this.on
  }
})`
/**
 * Plays a relayed voice as one unbroken stream. Packets arrive unevenly, so it keeps a little in hand: more after it has been
 * caught out, less when all is well. If it runs dry anyway it fades instead of stopping dead, and it catches up by talking a
 * shade faster, never by dropping words.
 */
export const EAR = `registerProcessor('ap3x-ear', class extends AudioWorkletProcessor {
  constructor() {
    super()
    this.ring = new Float32Array(${VOICE_RATE} * 2); this.write = 0; this.read = 0; this.have = 0
    this.step = ${VOICE_RATE} / sampleRate; this.cushion = ${VOICE_RATE} * 0.13; this.playing = false; this.gain = 0; this.last = 0; this.calm = 0; this.on = true
    this.port.onmessage = ({ data }) => {
      if (data === 'stop') { this.on = false; return }
      for (const v of data) { this.ring[this.write] = v; this.write = (this.write + 1) % this.ring.length }
      this.have += data.length
      // Far behind after a hiccup: start again from what is newest
      const most = ${VOICE_RATE} * 1.2
      if (this.have > most) { const skip = this.have - this.cushion; this.read = (this.read + skip) % this.ring.length; this.have -= skip; this.gain = 0 }
    }
  }
  at(offset) { const n = this.ring.length; return this.ring[(Math.floor(this.read) + offset + n) % n] }
  process(_, outputs) {
    const out = outputs[0][0], fade = 1 / (sampleRate * 0.006)
    if (!this.playing && this.have >= this.cushion) this.playing = true
    const speed = this.have > this.cushion * 2.2 ? 1.06 : this.have > this.cushion * 1.5 ? 1.02 : 1
    for (let i = 0; i < out.length; i++) {
      // The last few thousandths of a second are spent fading
      const low = this.have < ${VOICE_RATE} * 0.008
      if (this.playing && this.have > 3) {
        this.gain = low ? Math.max(0, this.gain - fade) : Math.min(1, this.gain + fade)
        const t = this.read - Math.floor(this.read), a = this.at(-1), b = this.at(0), c = this.at(1), d = this.at(2)
        // A smooth curve through the four nearest samples
        this.last = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
        const step = this.step * speed
        this.read = (this.read + step) % this.ring.length; this.have -= step
      } else {
        if (this.playing) { this.playing = false; this.calm = 0; this.cushion = Math.min(${VOICE_RATE} * 0.36, this.cushion * 1.25) }
        this.gain = Math.max(0, this.gain - fade)
      }
      out[i] = this.last * this.gain
    }
    // Ten good seconds, and it dares to wait a little less
    if (this.playing && (this.calm += out.length / sampleRate) > 10) { this.calm = 0; this.cushion = Math.max(${VOICE_RATE} * 0.13, this.cushion * 0.9) }
    return this.on
  }
})`
let tapReady: Promise<void> | null = null
let earReady: Promise<void> | null = null
let bendReady: Promise<void> | null = null
async function teach(ctx: AudioContext, code: string) {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
  try { await ctx.audioWorklet.addModule(url) } finally { URL.revokeObjectURL(url) }
}

/**
 * What a call asks of the browser's voice codec. Left alone it settles for telephone quality and drops anything that gets
 * lost. This asks for a full-range voice, enough spare data to patch over gaps, and no switching off between words.
 */
export function tuneVoice(sdp: string): string {
  const pt = sdp.match(/a=rtpmap:(\d+) opus\/48000/i)?.[1]
  if (!pt) return sdp
  const wish: Record<string, string> = { minptime: '10', useinbandfec: '1', usedtx: '0', stereo: '0', maxplaybackrate: '48000', maxaveragebitrate: '56000' }
  const line = new RegExp(`a=fmtp:${pt} ([^\\r\\n]*)`), before = sdp.match(line)?.[1]
  const all = { ...Object.fromEntries((before ?? '').split(';').map(part => part.trim().split('=')).filter(([key, value]) => key && value !== undefined)), ...wish }
  const text = `a=fmtp:${pt} ${Object.entries(all).map(([key, value]) => `${key}=${value}`).join(';')}`
  return before === undefined ? sdp.replace(new RegExp(`(a=rtpmap:${pt} [^\\r\\n]*)(\\r?\\n)`), `$1$2${text}$2`) : sdp.replace(line, text)
}

/** One mixer for every voice. The limiter lets several people talk at once without crackling. */
let mixer: DynamicsCompressorNode | null = null
let heard: GainNode | null = null
function voiceOut(ctx: AudioContext) {
  if (mixer) return mixer
  mixer = ctx.createDynamicsCompressor()
  mixer.threshold.value = -16; mixer.knee.value = 12; mixer.ratio.value = 5; mixer.attack.value = 0.005; mixer.release.value = 0.25
  // The limiter adds its own boost, so bring the total back under full volume
  const level = ctx.createGain()
  level.gain.value = 0.55
  mixer.connect(level).connect(speakers(ctx))
  heard = level
  return mixer
}
/** The other players' voices as they leave the speakers, so the microphone can tell them from its owner's. */
export function voicesHeard(ctx: AudioContext): AudioNode {
  voiceOut(ctx)
  return heard!
}
function newGain(ctx: AudioContext) {
  const gain = ctx.createGain()
  gain.gain.value = 0 // Until the next look at the room says this person may be heard
  gain.connect(voiceOut(ctx))
  return gain
}
/** Sends a voice to the speakers straight or bent. While the bender is being fetched nobody is heard as they are: that would give Mr. Peanut away. */
function bend(ctx: AudioContext, gain: GainNode, kind: VoiceKind) {
  const was = bends.get(gain)
  if ((was?.kind ?? 'plain') === kind) return
  stop(was); gain.disconnect()
  if (kind === 'helmet') {
    // Twice over, or it only sounds a bit dull
    const [glass, foam] = [0, 1].map(() => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = HELMET_HZ; f.Q.value = 0.6; return f }), level = ctx.createGain(); level.gain.value = 1.5
    gain.connect(glass).connect(foam).connect(level).connect(voiceOut(ctx)); bends.set(gain, { kind, node: glass, level }); return
  }
  if (kind === 'plain' || !ctx.audioWorklet) { bends.delete(gain); gain.connect(voiceOut(ctx)); return }
  const entry: Bent = { kind, node: null, level: null }
  bends.set(gain, entry)
  bendReady ??= teach(ctx, BEND).catch(error => { bendReady = null; throw error })
  void bendReady.then(() => {
    if (bends.get(gain) !== entry) return // Changed its mind, or gone
    const { level, ...how } = BENDS[kind]
    const node = entry.node = new AudioWorkletNode(ctx, 'ap3x-bend', { outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit', processorOptions: how })
    entry.level = ctx.createGain(); entry.level.gain.value = level
    gain.connect(node); (kind === 'belly' ? through(ctx, node) : node).connect(entry.level).connect(voiceOut(ctx))
  }).catch(() => { if (bends.get(gain) === entry) { bends.delete(gain); gain.connect(voiceOut(ctx)) } })
}
/** Whoever has swallowed them, heard from inside: nothing left of it but chest, and it goes round and round in there */
function through(ctx: AudioContext, from: AudioNode): AudioNode {
  const wall = ctx.createBiquadFilter(), fat = ctx.createBiquadFilter(), out = ctx.createGain(); wall.type = fat.type = 'lowpass'; wall.frequency.value = BELLY.hz; fat.frequency.value = BELLY.hz * 1.6; wall.Q.value = 0.9; from.connect(wall).connect(fat).connect(out)
  for (const time of BELLY.back) { const wait = ctx.createDelay(0.5), keeps = ctx.createGain(), dull = ctx.createBiquadFilter(), wet = ctx.createGain(); wait.delayTime.value = time; keeps.gain.value = BELLY.keeps; dull.type = 'lowpass'; dull.frequency.value = BELLY.hz * 0.8; wet.gain.value = BELLY.wet / BELLY.back.length; fat.connect(wait).connect(dull).connect(keeps).connect(wait); dull.connect(wet).connect(out) }
  return out
}
interface Bent { kind: VoiceKind; node: AudioWorkletNode | BiquadFilterNode | null; level: GainNode | null }
const stop = (was: Bent | undefined) => { if (was?.node && 'port' in was.node) was.node.port.postMessage('stop'); was?.node?.disconnect(); was?.level?.disconnect() }
const bends = new WeakMap<GainNode, Bent>()
/** For good: whoever it belonged to has gone */
function unplug(gain: GainNode | null | undefined) {
  if (!gain) return
  const was = bends.get(gain)
  stop(was); bends.delete(gain); gain.disconnect()
}

interface Incoming { call: MediaConnection; since: number; answered: boolean; stream: MediaStream | null; pump: HTMLAudioElement | null; source: MediaStreamAudioSourceNode | null; gain: GainNode | null; /** Listens along for the Mimic */ tap?: AudioWorkletNode | null }
interface Relayed { gain: GainNode; ear: AudioWorkletNode | null; seq: number }

const isUp = (call: MediaConnection | undefined) => call?.peerConnection?.connectionState === 'connected'

/**
 * Whoever has their mic on calls every other player directly, and listeners answer without sending
 * anything back. So a call always means one voice going one way, and mics that are off send nothing.
 *
 * Plenty of home and school networks refuse direct calls. Until a call is through, and whenever it
 * drops, the voice travels through the room's own connection instead, which is known to work
 * because it is how the players see each other.
 */
export class VoiceChat {
  private peer: Peer | null = null
  private mic: MediaStream | null = null
  private room: Room | null = null
  private outgoing = new Map<string, { address: string; call: MediaConnection; since: number }>()
  private lastRang = new Map<string, number>()
  private incoming = new Map<string, Incoming>()
  private relayed = new Map<string, Relayed>()
  private distance = new Map<string, number>()
  private heardAt = new Map<string, number>()
  private stopTap: (() => void) | null = null
  private seq = 0
  /** For the Mimic, and only while the room is private. See VoiceMemory. */
  readonly memory = new VoiceMemory()
  private get remembering() { return !!this.room?.inPrivate }

  constructor(private relay: (packet: VoicePacket) => void) {}

  /** Use this connection for calls. Leaving the room or losing the connection detaches it. */
  public attach(peer: Peer) {
    this.detach()
    this.peer = peer
    peer.on('call', call => {
      if (this.peer !== peer) return call.close()
      this.hangUp(call.peer)
      const entry: Incoming = { call, since: Date.now(), answered: false, stream: null, pump: null, source: null, gain: null }
      this.incoming.set(call.peer, entry)
      call.on('stream', stream => {
        if (this.incoming.get(call.peer) !== entry || entry.stream) return
        entry.stream = stream
        // Chrome only delivers a call's sound to the mixer while some element is playing it
        entry.pump = new Audio()
        entry.pump.muted = true
        entry.pump.srcObject = stream
        void entry.pump.play().catch(() => {})
        if (this.room) this.update(this.room)
      })
      const gone = () => { if (this.incoming.get(call.peer) === entry) this.hangUp(call.peer) }
      call.on('close', gone)
      call.on('error', gone)
      if (this.room) this.update(this.room)
    })
  }

  public detach() {
    this.peer = null
    for (const id of [...this.outgoing.keys()]) this.stopCalling(id)
    for (const address of [...this.incoming.keys()]) this.hangUp(address)
    for (const id of [...this.relayed.keys()]) this.dropRelay(id)
    this.lastRang.clear()
  }

  /** Hand over the live microphone, or null when it is switched off. */
  public setMic(stream: MediaStream | null) {
    for (const id of [...this.outgoing.keys()]) this.stopCalling(id)
    this.lastRang.clear()
    this.stopTap?.()
    this.stopTap = null
    this.mic = stream
    if (stream) void this.tap(stream).catch(() => { /* Direct calls still work without it */ })
  }

  public setDistance(playerId: string, metres: number) { this.distance.set(playerId, metres) }

  /** Players whose microphone is reaching this device right now */
  public hears(): string[] {
    const now = Date.now()
    return [...this.heardAt].filter(([, at]) => now - at < HEARD_MS).map(([id]) => id)
  }

  /** Matches the calls to who is in the room right now. Cheap enough to run on every change. */
  public update(room: Room) {
    this.room = room
    const { players, localId, blocked, muted } = room, now = Date.now()
    this.memory.keepOnly(id => this.remembering && players.has(id) && !blocked.has(id) && !muted.has(id))

    // Hung up on, rather than turned down: a ghost's microphone never leaves their own machine
    const mic = room.silent?.(localId) ? null : this.mic
    for (const [id, { address, call, since }] of [...this.outgoing]) {
      const stuck = !isUp(call) && now - since > RING_MS
      if (!mic || stuck || blocked.has(id) || players.get(id)?.voice !== address) this.stopCalling(id)
    }
    if (mic && this.peer?.open && !this.peer.disconnected) {
      for (const player of players.values()) {
        if (player.id === localId || !player.voice || blocked.has(player.id) || this.outgoing.has(player.id)) continue
        if (now - (this.lastRang.get(player.id) ?? 0) < REDIAL_MS) continue
        this.lastRang.set(player.id, now)
        const call = this.peer.call(player.voice, mic, { sdpTransform: tuneVoice })
        if (!call) continue
        const id = player.id
        this.outgoing.set(id, { address: player.voice, call, since: now })
        const gone = () => { if (this.outgoing.get(id)?.call === call) this.stopCalling(id) }
        call.on('close', gone)
        call.on('error', gone)
      }
    }

    const ctx = this.incoming.size || this.relayed.size ? getAudio() : null
    const speakers = new Map([...players.values()].filter(p => p.id !== localId && p.voice).map(p => [p.voice, p]))
    for (const [address, entry] of [...this.incoming]) {
      const speaker = speakers.get(address)
      // Only people who are visibly in the room are ever put through
      if (!speaker) {
        if (entry.answered || now - entry.since > STRANGER_MS) this.hangUp(address)
        continue
      }
      if (!entry.answered) {
        if (blocked.has(speaker.id)) continue
        entry.answered = true
        entry.call.answer(undefined, { sdpTransform: tuneVoice }) // Whoever listens decides how it is sent
      }
      if (!entry.stream || !ctx) continue
      if (!entry.source) {
        entry.gain = newGain(ctx)
        entry.source = ctx.createMediaStreamSource(entry.stream)
        entry.source.connect(entry.gain)
      }
      entry.gain!.gain.setTargetAtTime(this.loudness(speaker.id), ctx.currentTime, 0.08); bend(ctx, entry.gain!, this.kindOf(speaker.id))
      if (this.remembering && !muted.has(speaker.id) && !blocked.has(speaker.id)) this.listenAlong(ctx, entry, speaker.id); else this.stopListening(entry)
      if (entry.pump?.paused) void entry.pump.play().catch(() => {})
      if (isUp(entry.call) && ctx.state === 'running') this.heardAt.set(speaker.id, now)
    }
    for (const [id, { gain }] of [...this.relayed]) {
      if (!players.has(id)) this.dropRelay(id)
      else if (ctx) { gain.gain.setTargetAtTime(this.loudness(id), ctx.currentTime, 0.08); bend(ctx, gain, this.kindOf(id)) }
    }
    for (const map of [this.distance, this.heardAt]) for (const id of map.keys()) if (!players.has(id)) map.delete(id)
  }

  /** Someone's voice arrived through the room instead of a direct call. */
  public receive(from: string, { seq, audio }: VoicePacket) {
    const speaker = this.room?.players.get(from)
    if (!speaker || this.room!.blocked.has(from)) return
    const ctx = getAudio()
    if (!ctx || ctx.state !== 'running') return
    let entry = this.relayed.get(from)
    if (!entry) this.relayed.set(from, entry = this.newEar(ctx))
    if (seq <= entry.seq) return
    entry.seq = seq
    this.heardAt.set(from, Date.now())
    const direct = speaker.voice ? this.incoming.get(speaker.voice) : undefined
    if (direct?.source && isUp(direct.call)) return // Already coming in the better way
    const samples = decodeVoice(audio)
    if (this.remembering && !this.room!.muted.has(from)) this.memory.hear(from, samples)
    entry.ear?.port.postMessage(samples, [samples.buffer])
    entry.gain.gain.setTargetAtTime(this.loudness(from), ctx.currentTime, 0.05); bend(ctx, entry.gain, this.kindOf(from))
  }
  /** The same worklet that thins out the microphone does it for a voice coming in, so both kinds of call are remembered alike */
  private listenAlong(ctx: AudioContext, entry: Incoming, id: string) {
    if (entry.tap !== undefined || !ctx.audioWorklet) return
    entry.tap = null
    tapReady ??= teach(ctx, TAP).catch(error => { tapReady = null; throw error })
    void tapReady.then(() => {
      if (entry.tap !== null || !entry.source || ![...this.incoming.values()].includes(entry)) return
      entry.tap = new AudioWorkletNode(ctx, 'ap3x-mic')
      entry.source.connect(entry.tap).connect(ctx.destination) // It puts out silence. Being connected keeps it running.
      entry.tap.port.onmessage = ({ data }: MessageEvent<Float32Array>) => { if (this.remembering) this.memory.hear(id, data) }
    }).catch(() => { /* Then it has nothing to say */ })
  }
  private stopListening(entry: Incoming) {
    if (!entry.tap) { entry.tap = undefined; return }
    entry.tap.port.onmessage = null; entry.tap.port.postMessage('stop'); entry.source?.disconnect(entry.tap); entry.tap.disconnect(); entry.tap = undefined
  }
  private newEar(ctx: AudioContext): Relayed {
    const entry: Relayed = { gain: newGain(ctx), ear: null, seq: -1 }
    earReady ??= teach(ctx, EAR).catch(error => { earReady = null; throw error })
    void earReady.then(() => {
      if (![...this.relayed.values()].includes(entry)) return // Gone before it was ready
      entry.ear = new AudioWorkletNode(ctx, 'ap3x-ear', { numberOfInputs: 0, outputChannelCount: [1] })
      entry.ear.connect(entry.gain)
    }).catch(() => { /* No worklets here: direct calls still work */ })
    return entry
  }

  private kindOf(id: string): VoiceKind { return this.room?.voiceKind?.(id) ?? 'plain' }
  private loudness(id: string) {
    const { players, localId, blocked, muted } = this.room!
    if (blocked.has(id) || muted.has(id) || this.room!.silent?.(id)) return 0
    // Until they have been seen here nobody knows how far off they are, so they wait
    return players.get(id)?.map === players.get(localId)?.map ? BOOST * voiceVolume(this.distance.get(id) ?? Infinity) : 0
  }

  /** Listens to the microphone and sends it through the room to anyone a call does not reach. */
  private async tap(stream: MediaStream) {
    const ctx = getAudio()
    if (!ctx?.audioWorklet) return
    tapReady ??= teach(ctx, TAP).catch(error => { tapReady = null; throw error })
    await tapReady
    if (this.mic !== stream) return
    const source = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, 'ap3x-mic')
    // The node itself outputs silence; being connected is what keeps it running
    source.connect(node).connect(ctx.destination)
    let openUntil = 0, lastSent = 0, previous: Float32Array | null = null
    node.port.onmessage = ({ data: frame }: MessageEvent<Float32Array>) => {
      const now = Date.now()
      let energy = 0
      for (const sample of frame) energy += sample * sample
      const wasOpen = now < openUntil
      if (Math.sqrt(energy / frame.length) > GATE) openUntil = now + GATE_HOLD_MS
      if (now < openUntil || now - lastSent > KEEP_ALIVE_MS) {
        lastSent = now
        const to = this.unreached()
        if (to.length) {
          // Include the moment before, so words do not lose their first letter
          if (!wasOpen && now < openUntil && previous) this.relay({ to, seq: ++this.seq, audio: encodeVoice(previous) })
          this.relay({ to, seq: ++this.seq, audio: encodeVoice(frame) })
        }
      }
      previous = frame
    }
    this.stopTap = () => { node.port.onmessage = null; node.port.postMessage('stop'); source.disconnect(); node.disconnect() }
  }

  /** Everyone who should hear this microphone but has no working call yet */
  private unreached(): string[] {
    if (!this.room) return []
    const { players, localId, blocked, silent } = this.room
    if (silent?.(localId)) return []
    return [...players.keys()].filter(id => id !== localId && !blocked.has(id) && !isUp(this.outgoing.get(id)?.call))
  }

  private dropRelay(id: string) {
    const entry = this.relayed.get(id)
    entry?.ear?.port.postMessage('stop'); entry?.ear?.disconnect(); unplug(entry?.gain)
    this.relayed.delete(id)
  }

  private stopCalling(playerId: string) {
    const entry = this.outgoing.get(playerId)
    this.outgoing.delete(playerId)
    entry?.call.close()
  }

  private hangUp(address: string) {
    const entry = this.incoming.get(address)
    this.incoming.delete(address)
    if (!entry) return
    this.stopListening(entry)
    if (entry.pump) { entry.pump.pause(); entry.pump.srcObject = null }
    entry.source?.disconnect()
    unplug(entry.gain)
    entry.call.close()
  }
}
