/**
 * Procedural Web Audio Cricket Chorus for Nighttime Ambiance
 * Synthesizes authentic field crickets and cicadas into a seamless looping stereo buffer.
 */
export class NightCrickets {
  private ctx: AudioContext | null = null
  private source: AudioBufferSourceNode | null = null
  private gainNode: GainNode | null = null
  private isStarted = false

  constructor(externalCtx?: AudioContext | null) {
    if (externalCtx) {
      this.init(externalCtx)
    }
  }

  init(ctx: AudioContext) {
    if (this.ctx === ctx && this.isStarted) return
    this.ctx = ctx
    try {
      const buffer = this.generateCricketBuffer(ctx)
      this.gainNode = ctx.createGain()
      this.gainNode.gain.setValueAtTime(0, ctx.currentTime)
      this.gainNode.connect(ctx.destination)

      this.source = ctx.createBufferSource()
      this.source.buffer = buffer
      this.source.loop = true
      this.source.connect(this.gainNode)
      this.source.start()
      this.isStarted = true
    } catch {
      // AudioContext not ready or blocked
    }
  }

  private generateCricketBuffer(ctx: AudioContext): AudioBuffer {
    const duration = 8.0 // 8-second seamless loop
    const sampleRate = ctx.sampleRate
    const length = Math.floor(sampleRate * duration)
    const buffer = ctx.createBuffer(2, length, sampleRate)
    const left = buffer.getChannelData(0)
    const right = buffer.getChannelData(1)

    // Configuration for distinct individual crickets and ambient cicada trills
    const crickets = [
      // Left dominant, ~4650 Hz, 3-pulse chirps every 1.15s
      { freq: 4650, period: 1.15, pulses: 3, pulseDur: 0.02, pulseGap: 0.012, offset: 0.1, panL: 0.85, panR: 0.15, amp: 0.18 },
      // Right dominant, ~4850 Hz, 4-pulse chirps every 0.95s
      { freq: 4850, period: 0.95, pulses: 4, pulseDur: 0.018, pulseGap: 0.011, offset: 0.45, panL: 0.15, panR: 0.85, amp: 0.16 },
      // Center-left, ~4350 Hz, 3-pulse chirps every 1.4s
      { freq: 4350, period: 1.4, pulses: 3, pulseDur: 0.022, pulseGap: 0.014, offset: 0.8, panL: 0.65, panR: 0.35, amp: 0.15 },
      // Center-right, ~5100 Hz, 4-pulse chirps every 1.25s
      { freq: 5100, period: 1.25, pulses: 4, pulseDur: 0.017, pulseGap: 0.01, offset: 0.25, panL: 0.3, panR: 0.7, amp: 0.14 },
      // Distant tree cricket (soft continuous fast trill ~14 pulses/sec at 4200 Hz)
      { freq: 4200, period: 0.075, pulses: 1, pulseDur: 0.035, pulseGap: 0.04, offset: 0.0, panL: 0.5, panR: 0.5, amp: 0.05 },
    ]

    for (const c of crickets) {
      let chirpTime = c.offset
      while (chirpTime < duration) {
        for (let p = 0; p < c.pulses; p++) {
          const pStart = chirpTime + p * (c.pulseDur + c.pulseGap)
          const pStartSample = Math.floor(pStart * sampleRate)
          const pSamples = Math.floor(c.pulseDur * sampleRate)

          for (let i = 0; i < pSamples; i++) {
            const idx = (pStartSample + i) % length
            const t = i / sampleRate
            // Shaped envelope with quick attack and smooth decay
            const env = Math.sin((t / c.pulseDur) * Math.PI) ** 1.6
            // Rich fundamental plus subtle harmonic
            const wave = (Math.sin(2 * Math.PI * c.freq * t) * 0.82 + Math.sin(4 * Math.PI * c.freq * t) * 0.18) * env
            const val = wave * c.amp

            left[idx] += val * c.panL
            right[idx] += val * c.panR
          }
        }
        chirpTime += c.period
      }
    }

    // Add very faint, warm pink noise night air / distant rustle
    let b0 = 0, b1 = 0, b2 = 0
    for (let i = 0; i < length; i++) {
      const white = (Math.random() * 2 - 1) * 0.015
      b0 = 0.99765 * b0 + white * 0.0990460
      b1 = 0.96300 * b1 + white * 0.2965164
      b2 = 0.57000 * b2 + white * 1.0526913
      const pink = (b0 + b1 + b2 + white * 0.5362) * 0.008
      left[i] += pink
      right[i] += pink
    }

    return buffer
  }

  setNightVolume(nightFactor: number) {
    if (!this.gainNode || !this.ctx) return
    // Target volume: silent during day (nightFactor = 0), gentle immersion at night (max ~0.022)
    const targetVolume = Math.max(0, Math.min(1, nightFactor)) * 0.022
    this.gainNode.gain.setTargetAtTime(targetVolume, this.ctx.currentTime, 0.3)
  }

  dispose() {
    try {
      this.source?.stop()
      this.source?.disconnect()
      this.gainNode?.disconnect()
    } catch {
      // Ignore cleanup errors
    }
    this.source = null
    this.gainNode = null
    this.ctx = null
    this.isStarted = false
  }
}
