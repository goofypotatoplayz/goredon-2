let audioContext: AudioContext | null = null
let buses: { speakers: GainNode; tape: GainNode; water: BiquadFilterNode; dull: BiquadFilterNode; heard: GainNode; ears: BiquadFilterNode; duck: GainNode; ring: GainNode } | null = null

/** Browsers keep sound off until the player does something, so every press gives it another try. */
if (typeof window !== 'undefined') for (const press of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(press, () => { getAudio() }, { passive: true, capture: true })

/** The game's one audio output, shared by every effect and voice. A headset struggles to feed several at once. */
export function getAudio(): AudioContext | null {
  try {
    // The default asks for the shortest buffer there is, which runs dry and crackles whenever the game is busy drawing
    audioContext ??= new AudioContext({ latencyHint: 'balanced' })
    if (audioContext.state === 'suspended') {
      void audioContext.resume().catch(() => {})
    }
    return audioContext
  } catch {
    return null
  }
}

/** Straight up to 80%, then rounded off: a peak the limiter was too slow for bends instead of snapping */
export const softEdge = (v: number) => { const size = Math.abs(v); return size <= 0.8 ? v : Math.sign(v) * (0.8 + 0.18 * Math.tanh((size - 0.8) / 0.18)) }

const OPEN = 21000, DROWNED = 430
let drowned = false
/** Puts every sound there is on the far side of a lot of water, or takes it out again. Louder underneath, because what gets through is all chest. */
export function setDrowned(value: boolean) {
  if (drowned === value) return
  drowned = value
  if (!audioContext) return
  const { water, dull, heard } = getBuses(audioContext), now = audioContext.currentTime, quick = value ? 0.035 : 0.06
  water.frequency.setTargetAtTime(value ? DROWNED : OPEN, now, quick); dull.frequency.setTargetAtTime(value ? DROWNED * 2.2 : OPEN, now, quick); water.Q.setTargetAtTime(value ? 1.4 : 0.5, now, quick); heard.gain.setTargetAtTime(value ? 1.25 : 1, now, quick)
}

/** Seconds of ringing after something goes off close by, how quiet everything else goes, and the two notes it rings on, which do not agree */
export const RINGING = { lasts: 4, ducks: 0.16, dull: 520, notes: [5900, 6140] as const, loud: 0.05 } as const
let ringing: { stop: () => void } | null = null
/** How hard is 0 to 1. Music, voices and everything else goes a long way off, and comes back over four seconds. */
export function ringEars(hard: number) {
  const ctx = getAudio(); if (!ctx || hard < 0.05) return; const { ears, duck, ring } = getBuses(ctx), now = ctx.currentTime, k = Math.min(1, hard), low = 1 - (1 - RINGING.ducks) * k, held = now + RINGING.lasts * 0.3, end = now + RINGING.lasts
  ringing?.stop(); for (const [what, down, back] of [[duck.gain, low, 1], [ears.frequency, OPEN * (RINGING.dull / OPEN) ** k, OPEN]] as const) { what.cancelScheduledValues(now); what.setValueAtTime(what.value, now); what.linearRampToValueAtTime(down, now + 0.05); what.setValueAtTime(down, held); what.exponentialRampToValueAtTime(back, end) }
  ring.gain.cancelScheduledValues(now); ring.gain.setValueAtTime(0.0001, now); ring.gain.exponentialRampToValueAtTime(RINGING.loud * k, now + 0.12); ring.gain.setValueAtTime(RINGING.loud * k, held); ring.gain.exponentialRampToValueAtTime(0.0001, end)
  const tones = RINGING.notes.map(note => { const one = ctx.createOscillator(); one.frequency.value = note; one.connect(ring); one.start(now); one.stop(end + 0.05); one.onended = () => one.disconnect(); return one }); const mine = ringing = { stop: () => { for (const one of tones) { try { one.stop() } catch { /* Already has */ } one.disconnect() } } }; tones[0].addEventListener('ended', () => { if (ringing === mine) ringing = null })
}

function getBuses(ctx: AudioContext) {
  if (buses) return buses
  const speakers = ctx.createGain(), tape = ctx.createGain(), limit = ctx.createDynamicsCompressor(), level = ctx.createGain(), edge = ctx.createWaveShaper()
  // Everything meets here. A gun, a scream and four voices at once add up to far more than full volume, so this holds the total down.
  limit.threshold.value = -9; limit.knee.value = 8; limit.ratio.value = 14; limit.attack.value = 0.002; limit.release.value = 0.18
  // It adds its own boost, taken back off here
  level.gain.value = 0.72
  const curve = new Float32Array(4097)
  for (let i = 0; i < curve.length; i++) curve[i] = softEdge(i / 2048 - 1)
  edge.curve = curve
  // Wide open, unless whoever is listening has their head under water
  const water = ctx.createBiquadFilter(), dull = ctx.createBiquadFilter(), heard = ctx.createGain()
  water.type = dull.type = 'lowpass'; water.frequency.value = dull.frequency.value = OPEN; water.Q.value = dull.Q.value = 0.5
  // And wide open here as well, unless something has just gone off next to them. The ringing goes round all of that: it is not in the room.
  const ears = ctx.createBiquadFilter(), duck = ctx.createGain(), ring = ctx.createGain()
  ears.type = 'lowpass'; ears.frequency.value = OPEN; ears.Q.value = 0.5; ring.gain.value = 0; ring.connect(limit)
  speakers.connect(water).connect(dull).connect(heard).connect(ears).connect(duck).connect(limit).connect(level).connect(edge)
  edge.connect(ctx.destination); edge.connect(tape)
  return buses = { speakers, tape, water, dull, heard, ears, duck, ring }
}

/** Where sounds go to be heard. Anything sent here also ends up in recorded videos. */
export function speakers(ctx: BaseAudioContext): AudioNode {
  return ctx === audioContext ? getBuses(audioContext).speakers : ctx.destination
}

/** What a recorded video hears: everything on the speakers, plus sounds only the video should have. */
export const tape = (ctx: AudioContext): GainNode => getBuses(ctx).tape
