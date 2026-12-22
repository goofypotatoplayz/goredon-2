let audioContext: AudioContext | null = null

function getAudio(): AudioContext | null {
  try {
    audioContext ??= new AudioContext()
    if (audioContext.state === 'suspended') {
      void audioContext.resume().catch(() => {})
    }
    return audioContext
  } catch {
    return null
  }
}

/** Grass footstep sound: soft rustling grass crunch */
let lastGrassStep = 0
export function playGrassStep() {
  const now = performance.now()
  if (now - lastGrassStep < 310) return
  lastGrassStep = now
  const ctx = getAudio()
  if (!ctx) return
  try {
    const t = ctx.currentTime
    // Noise burst through bandpass filter for rustling blades
    const bufferSize = Math.floor(ctx.sampleRate * 0.11)
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      const progress = i / bufferSize
      const env = Math.sin(progress * Math.PI) ** 1.8
      data[i] = (Math.random() * 2 - 1) * env
    }
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1150 + Math.random() * 200, t)
    filter.Q.setValueAtTime(1.6, t)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.042, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11)

    noise.connect(filter).connect(gain).connect(ctx.destination)
    noise.start(t)
    noise.stop(t + 0.12)

    // Subtle low thud for foot impact
    const osc = ctx.createOscillator()
    const oscGain = ctx.createGain()
    osc.frequency.setValueAtTime(80, t)
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.08)
    oscGain.gain.setValueAtTime(0.018, t)
    oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
    osc.connect(oscGain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.095)
    osc.onended = () => {
      osc.disconnect()
      oscGain.disconnect()
    }
  } catch {
    // Audio is optional
  }
}

/** Crisp Apple eating crunch sound */
export function playEatAppleSound() {
  const ctx = getAudio()
  if (!ctx) return
  try {
    const t = ctx.currentTime
    // Two rapid crunchy bites for a satisfying eating effect
    ;[0, 0.14].forEach((delay, idx) => {
      const startTime = t + delay
      const dur = 0.12
      const bufLen = Math.floor(ctx.sampleRate * dur)
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < bufLen; i++) {
        const p = i / bufLen
        const env = Math.sin(p * Math.PI) ** 2
        data[i] = (Math.random() * 2 - 1) * env
      }
      const noise = ctx.createBufferSource()
      noise.buffer = buf
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(idx === 0 ? 2300 : 2750, startTime)
      filter.Q.setValueAtTime(2.4, startTime)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.12, startTime)
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur)

      noise.connect(filter).connect(gain).connect(ctx.destination)
      noise.start(startTime)
      noise.stop(startTime + dur + 0.02)
    })
  } catch {
    // Audio is optional
  }
}

/** Explosion sound for suit destruction */
export function playExplosionSound() {
  const ctx = getAudio()
  if (!ctx) return
  try {
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(140, t)
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.6)
    gain.gain.setValueAtTime(0.25, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.7)

    const bufLen = Math.floor(ctx.sampleRate * 0.7)
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1) * ((bufLen - i) / bufLen) ** 1.5
    const noise = ctx.createBufferSource()
    noise.buffer = buf
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(450, t)
    const nGain = ctx.createGain()
    nGain.gain.setValueAtTime(0.3, t)
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.7)
    noise.connect(filter).connect(nGain).connect(ctx.destination)
    noise.start(t)
    noise.stop(t + 0.75)
  } catch {}
}

/** Campfire burn sizzle sound */
let lastBurnSound = 0
export function playBurnSound() {
  const now = performance.now()
  if (now - lastBurnSound < 220) return
  lastBurnSound = now
  const ctx = getAudio()
  if (!ctx) return
  try {
    const t = ctx.currentTime
    const bufLen = Math.floor(ctx.sampleRate * 0.16)
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < bufLen; i++) data[i] = (Math.random() * 2 - 1) * ((bufLen - i) / bufLen)
    const noise = ctx.createBufferSource()
    noise.buffer = buf
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.setValueAtTime(1800, t)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.12, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15)
    noise.connect(filter).connect(gain).connect(ctx.destination)
    noise.start(t)
    noise.stop(t + 0.17)
  } catch {}
}
