import { hiss, play, voice } from './gameSounds'

/** A choir, or what is left of one, held down with a horn on top of it. Starts together. Does not stay together. */
export const playChoirHornSound = (volume: number) => play(volume, ctx => {
  for (const [i, note] of [98, 116.5, 146.8, 155.6, 233, 293.6].entries()) for (const off of [0.994, 1.007]) voice(ctx, { at: i * 0.012, length: 3, from: note * off, to: note * off * (i % 2 ? 0.94 : 0.89), volume: 0.055 * volume, rasp: 5 + i * 0.7, attack: 0.28, type: i > 3 ? 'triangle' : 'sawtooth' })
  for (const [note, loud] of [[49, 0.34], [73.4, 0.22], [98.6, 0.16]]) voice(ctx, { at: 0.08, length: 2.7, from: note * 1.04, to: note * 0.86, volume: loud * volume, rasp: 27, attack: 0.09 })
  // Vowels, or something doing them
  hiss(ctx, { at: 0.1, length: 2.6, from: 720, to: 460, volume: 0.17 * volume, q: 7, attack: 0.5, rasp: 6 }); hiss(ctx, { at: 0.1, length: 2.6, from: 1180, to: 880, volume: 0.1 * volume, q: 9, attack: 0.6, rasp: 5 })
})
/** Stone, coming apart along a line somebody has drawn on it */
export const playRiftSound = (volume: number) => play(volume, ctx => {
  hiss(ctx, { length: 0.5, from: 420, to: 60, volume: 0.9 * volume, q: 0.6, attack: 0.004 }); voice(ctx, { length: 1.3, from: 62, to: 26, volume: 0.6 * volume, attack: 0.01, type: 'sine' })
  for (let i = 0; i < 9; i++) hiss(ctx, { at: 0.06 + i * 0.07 + Math.random() * 0.05, length: 0.05, from: 2600 - i * 160, to: 500, volume: 0.24 * volume, q: 1, attack: 0.001 })
})
/** A lot of feet, none of them wearing anything */
export const playScuttleSound = (volume: number) => play(volume, ctx => { for (let i = 0; i < 5; i++) hiss(ctx, { at: i * 0.045 + Math.random() * 0.012, length: 0.024, from: 1900 + Math.random() * 1500, to: 700, volume: 0.13 * volume, q: 1.6, attack: 0.001 }) })
/** What one says when it has hold of somebody */
export const playLatchSound = (volume: number) => play(volume, ctx => { voice(ctx, { length: 0.6, from: 620, to: 190, volume: 0.18 * volume, rasp: 43, attack: 0.02 }); hiss(ctx, { length: 0.7, from: 3400, to: 900, volume: 0.22 * volume, q: 1.4, attack: 0.05, rasp: 31 }) })
/** And what it says on its way back where it came from */
export const playPuffSound = (volume: number, burnt = false) => play(volume, ctx => { hiss(ctx, { length: burnt ? 0.9 : 0.5, from: burnt ? 5200 : 1500, to: 300, volume: 0.2 * volume, q: 0.9, attack: 0.01 }); voice(ctx, { length: 0.4, from: 880, to: 1500, volume: 0.05 * volume, rasp: 60, attack: 0.03 }) })
/** Gold, and then a great deal of light */
export const playBrazierSound = (volume: number) => play(volume, ctx => { hiss(ctx, { length: 0.8, from: 260, to: 1500, volume: 0.42 * volume, q: 0.7, attack: 0.05 }); for (const [i, note] of [523, 659, 784, 1046].entries()) voice(ctx, { at: 0.05 + i * 0.05, length: 2.1, from: note, to: note * 1.002, volume: 0.045 * volume, attack: 0.3, type: 'sine' }) })
/** Oak on an iron pin that has not been oiled since it was put in */
export const playBookcaseSound = (volume: number) => play(volume, ctx => { hiss(ctx, { length: 0.03, from: 2200, to: 700, volume: 0.4 * volume, q: 1, attack: 0.001 }); voice(ctx, { at: 0.05, length: 0.62, from: 96, to: 168, volume: 0.16 * volume, rasp: 21, attack: 0.08 }); hiss(ctx, { at: 0.04, length: 0.66, from: 380, to: 240, volume: 0.4 * volume, q: 0.9, attack: 0.1, rasp: 17 }) })
/** Half a ton of it, on a chain, and then not on a chain */
export const playPortcullisSound = (volume: number) => play(volume, ctx => { for (let i = 0; i < 7; i++) hiss(ctx, { at: i * 0.045, length: 0.03, from: 3600, to: 1500, volume: 0.22 * volume, q: 2, attack: 0.001 }); hiss(ctx, { at: 0.34, length: 0.5, from: 900, to: 70, volume: 1 * volume, q: 0.5, attack: 0.002 }); voice(ctx, { at: 0.34, length: 0.9, from: 74, to: 40, volume: 0.55 * volume, attack: 0.004, type: 'sine' }); for (const k of [312, 487, 731]) voice(ctx, { at: 0.34, length: 1.2, from: k, to: k * 0.99, volume: 0.05 * volume, attack: 0.002, type: 'triangle' }) })
export const playWinchUpSound = (volume: number) => play(volume, ctx => { for (let i = 0; i < 11; i++) hiss(ctx, { at: i * 0.11, length: 0.035, from: 1700, to: 800, volume: 0.24 * volume, q: 2.4, attack: 0.001 }) })
/** Two tons of bronze with a crack in it. Everything in the building looks round. */
export const playTowerBellSound = (volume: number) => play(volume, ctx => { hiss(ctx, { length: 0.05, from: 1900, to: 500, volume: 0.4 * volume, q: 0.7, attack: 0.001 }); for (const [k, loud, long] of [[0.5, 0.3, 5.5], [1, 0.3, 4.6], [1.19, 0.17, 3.6], [1.5, 0.12, 3], [2.03, 0.12, 2.2], [2.74, 0.07, 1.4], [3.9, 0.05, 0.8]]) for (const off of [1, 1.004]) voice(ctx, { length: long, from: 131 * k * off, to: 130.4 * k * off, volume: loud * 0.6 * volume, attack: 0.002, type: 'sine' }) })
/** The clock has stopped being polite */
export const playOvertimeSound = () => play(1, ctx => { for (const at of [0, 0.5, 1]) for (const k of [58, 87.5, 117.6]) voice(ctx, { at, length: 0.42, from: k, to: k * 0.96, volume: 0.2, rasp: 31, attack: 0.02 }); voice(ctx, { at: 0, length: 2.3, from: 40, to: 118, volume: 0.24, rasp: 11, attack: 0.9 }) })
