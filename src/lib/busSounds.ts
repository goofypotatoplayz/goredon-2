import { hiss, play, voice } from './gameSounds'

/** Two notes that were never meant to be next to each other, through a yard of bent brass */
export const playBusHorn = (volume: number) => play(volume, ctx => {
  for (const [hertz, loud] of [[185, 0.2], [233, 0.17], [92, 0.16], [371, 0.05]] as const) voice(ctx, { length: 1.05, from: hertz, to: hertz * 0.985, volume: loud * volume, attack: 0.05 })
  hiss(ctx, { length: 0.95, from: 900, to: 620, volume: 0.05 * volume, q: 0.8, attack: 0.06 }); hiss(ctx, { at: 1.0, length: 0.35, from: 2600, to: 700, volume: 0.06 * volume, q: 0.7 })
})
/** The chain, and the pole it is on */
export const playChainTug = (volume: number) => play(volume, ctx => { for (let i = 0; i < 4; i++) hiss(ctx, { at: i * 0.045, length: 0.05, from: 3800 + i * 500, to: 2400, volume: 0.09 * volume, q: 7, attack: 0.002 }) })
/** The same horn, off something you could step on */
export const playToyHonk = (volume: number) => play(volume, ctx => { for (const at of [0, 0.16]) for (const [hertz, loud] of [[622, 0.1], [784, 0.09]] as const) voice(ctx, { at, length: at ? 0.22 : 0.11, from: hertz, to: hertz * 0.98, volume: loud * volume, attack: 0.008, type: 'square' }) })
export const playToyMotor = (volume: number) => play(volume, ctx => { voice(ctx, { length: 0.14, from: 168 + Math.random() * 14, to: 176, volume: 0.05 * volume, rasp: 46, attack: 0.03, type: 'square' }) })
/** Down through the ticket, and back up off it */
export const playPuncher = (volume: number) => play(volume, ctx => {
  hiss(ctx, { length: 0.022, from: 4200, to: 1500, volume: 0.42 * volume, q: 1.6, attack: 0.001 }); voice(ctx, { length: 0.05, from: 1250, to: 640, volume: 0.09 * volume, attack: 0.001, type: 'triangle' })
  hiss(ctx, { at: 0.07, length: 0.03, from: 6200, to: 3000, volume: 0.2 * volume, q: 2.4, attack: 0.001 }); hiss(ctx, { at: 0.09, length: 0.22, from: 5200, to: 7800, volume: 0.045 * volume, q: 0.6, attack: 0.05 })
})
/** Small, and it means it */
export const playPetHiss = (volume: number) => play(volume, ctx => {
  hiss(ctx, { length: 0.85, from: 5200, to: 3300, volume: 0.17 * volume, q: 0.9, attack: 0.05, rasp: 31 }); hiss(ctx, { length: 0.7, from: 1500, to: 820, volume: 0.09 * volume, q: 2.2, attack: 0.08, rasp: 23 })
  voice(ctx, { at: 0.02, length: 0.4, from: 210, to: 95, volume: 0.05 * volume, rasp: 27, attack: 0.06 })
})
/** The big plastic button on the front of it */
export const playBoomboxButton = (on: boolean) => play(1, ctx => { hiss(ctx, { length: 0.03, from: on ? 1700 : 1200, to: 500, volume: 0.3, q: 1.4, attack: 0.001 }); voice(ctx, { length: 0.04, from: on ? 240 : 180, to: 90, volume: 0.12, attack: 0.001, type: 'triangle' }) })
/** The mirror, thinking about it */
export const playMirrorSound = (on: boolean) => play(1, ctx => { [0, 4, 7, 11].forEach((up, i) => voice(ctx, { at: i * 0.055, length: 0.42, from: 523 * 2 ** ((on ? up : 11 - up) / 12), to: 523 * 2 ** ((on ? up : 11 - up) / 12), volume: 0.045, attack: 0.01, type: 'sine' })) })
