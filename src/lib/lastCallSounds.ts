import { getAudio, speakers } from './audioOutput'
import { hiss, play, voice } from './gameSounds'

/** A silver bell of the sort nobody has ever rung politely. The partials do not agree, which is what makes it carry. */
export const playBellSound = (volume: number) => play(volume, ctx => {
  hiss(ctx, { length: 0.02, from: 5200, to: 2600, volume: 0.34 * volume, q: 0.8, attack: 0.0005 })
  for (const [pitch, loud, long] of [[2093, 0.2, 1.7], [2110, 0.12, 1.5], [4310, 0.09, 0.9], [6890, 0.05, 0.45], [9240, 0.03, 0.25]]) voice(ctx, { length: long, from: pitch, to: pitch * 0.999, volume: loud * volume, type: 'sine', attack: 0.0008 })
  voice(ctx, { length: 0.07, from: 210, to: 120, volume: 0.3 * volume, type: 'sine', attack: 0.001 })
})
/** Two feet of pewter going round each other on old oak */
export const playSwapSound = (volume: number) => play(volume, ctx => {
  for (const [at, from] of [[0, 640], [0.12, 520]]) hiss(ctx, { at, length: 0.95, from, to: from * 1.5, volume: 0.2 * volume, q: 2.2, attack: 0.12, rasp: 34 })
})
/** A small brass thing leaving the table for good */
export const playTokenSound = (volume: number) => play(volume, ctx => [0, 0.055, 0.1].forEach((at, i) => { for (const k of [1, 1.51, 2.34]) voice(ctx, { at, length: 0.34 - i * 0.07, from: 3150 * k, to: 3130 * k, volume: 0.075 / k / (1 + i * 0.5) * volume, type: 'sine', attack: 0.0008 }) }))

/** What a room sounds like when there are two people left in it: a floor of a note, and something underneath it with a pulse. */
export class Bass {
  private out: GainNode | null = null
  private tones: OscillatorNode[] = []
  private beat = 0
  get on() { return !!this.out }
  /** Once a frame. `quick` is how hurried it is, 0 to 1. */
  step(dt: number, on: boolean, quick: number) {
    if (!on) { this.stop(); return }
    const ctx = getAudio(); if (!ctx) return
    if (!this.out) {
      const out = this.out = ctx.createGain(), low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 190
      out.gain.setValueAtTime(0, ctx.currentTime); out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.4); low.connect(out).connect(speakers(ctx))
      // The top one is only there for speakers that cannot reach the other two
      this.tones = ([[36.7, 'sine', 0.3], [55.4, 'sine', 0.2], [73.8, 'triangle', 0.13], [110.6, 'triangle', 0.05]] as const).map(([pitch, type, loud]) => { const tone = ctx.createOscillator(), level = ctx.createGain(); tone.type = type; tone.frequency.value = pitch; level.gain.value = loud; tone.connect(level).connect(low); tone.start(); return tone })
      this.beat = 0.6
    }
    if ((this.beat -= dt) > 0) return
    this.beat = 1.25 - Math.min(1, Math.max(0, quick)) * 0.62
    play(1, now => [0, 0.2].forEach((at, i) => { voice(now, { at, length: 0.26, from: 82, to: 34, volume: (i ? 0.34 : 0.55), type: 'sine', attack: 0.004 }); voice(now, { at, length: 0.09, from: 170, to: 80, volume: 0.12, type: 'triangle', attack: 0.002 }) }))
  }
  stop() {
    const { out, tones } = this; if (!out) return
    this.out = null; this.tones = []
    const now = out.context.currentTime; out.gain.cancelScheduledValues(now); out.gain.setTargetAtTime(0, now, 0.35)
    tones.forEach(tone => tone.stop(now + 2)); if (tones[0]) tones[0].onended = () => out.disconnect()
  }
}
