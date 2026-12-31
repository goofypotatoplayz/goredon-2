import type { Beast } from './beasts'
import { hiss, play, voice } from './gameSounds'

/**
 * THE NOISES THEY MAKE. Besides whoever is inside one talking, each Monster has two of its own: one it makes to itself while it
 * is standing about, and one it means. In the sandbox they never shut up.
 */
type Call = (volume: number) => void
const at = (times: readonly number[], sound: (t: number, i: number) => void) => times.forEach(sound)
export const MUTTERS: Record<Beast, Call> = {
  // Something laughing in a barrel
  peanut: v => play(v, ctx => at([0, 0.17, 0.33, 0.52, 0.74], (t, i) => { voice(ctx, { at: t, length: 0.15, from: 150 - i * 11, to: 96 - i * 7, volume: 0.17 * v, attack: 0.02, rasp: 24 }); hiss(ctx, { at: t, length: 0.12, from: 900, to: 420, volume: 0.07 * v, q: 2 }) })),
  // A pot that wants stirring
  molten: v => play(v, ctx => { hiss(ctx, { length: 2, from: 240, to: 150, volume: 0.26 * v, q: 0.8, attack: 0.6 }); at([0.2, 0.62, 0.8, 1.3], t => hiss(ctx, { at: t, length: 0.16, from: 180, to: 420, volume: 0.3 * v, attack: 0.04, q: 2.4 })) }),
  // Breathing, through a hose, through water
  dredge: v => play(v, ctx => { hiss(ctx, { length: 1.1, from: 420, to: 1300, volume: 0.13 * v, q: 3, attack: 0.5, rasp: 13 }); at([1.3, 1.42, 1.58, 1.7, 1.86], (t, i) => hiss(ctx, { at: t, length: 0.12, from: 260 + i * 60, to: 520 + i * 70, volume: 0.2 * v, attack: 0.03, q: 3 })) }),
  // Every spring in him settling
  coil: v => play(v, ctx => at([0, 0.24, 0.5, 0.95], (t, i) => { voice(ctx, { at: t, length: 0.5, from: 320 + i * 90, to: 190 + i * 30, volume: 0.085 * v, attack: 0.01, rasp: 17 + i * 4, type: 'triangle' }); hiss(ctx, { at: t, length: 0.05, from: 3400, to: 2100, volume: 0.08 * v, q: 7 }) })),
  // A motor that would like to go round, under a lot of wet fur. He used to have a music box.
  gantry: v => play(v, ctx => { at([0, 0.5, 0.94, 1.7], (t, i) => { voice(ctx, { at: t, length: 0.36, from: 62 + i * 3, to: 54, volume: 0.17 * v, attack: 0.06, rasp: 21 }); hiss(ctx, { at: t + 0.3, length: 0.05, from: 1900, to: 700, volume: 0.17 * v, q: 1.2 }) }); hiss(ctx, { length: 2.3, from: 640, to: 480, volume: 0.09 * v, q: 1.2, attack: 0.6, rasp: 8 }) }),
  // In through the filter, out through what is left of the other end
  gunner: v => play(v, ctx => { hiss(ctx, { length: 0.8, from: 1500, to: 2400, volume: 0.11 * v, q: 4, attack: 0.3 }); hiss(ctx, { at: 1, length: 1.1, from: 700, to: 300, volume: 0.15 * v, q: 2, attack: 0.25, rasp: 22 }); voice(ctx, { at: 1.05, length: 0.9, from: 84, to: 62, volume: 0.1 * v, attack: 0.3, rasp: 15 }) }),
  // Pressure, being let off, and a tick where the eyes ought to be
  subject09: v => play(v, ctx => { hiss(ctx, { length: 0.5, from: 5200, to: 2300, volume: 0.1 * v, q: 0.8, attack: 0.02, type: 'highpass' }); at([0.62, 0.7, 0.78, 0.98, 1.06], t => hiss(ctx, { at: t, length: 0.03, from: 2700, to: 1900, volume: 0.17 * v, q: 6 })); voice(ctx, { at: 1.1, length: 0.7, from: 120, to: 58, volume: 0.12 * v, rasp: 33 }) }),
  // Chain, being dragged, and something loose in the coin box
  enforcer: v => play(v, ctx => { at([0, 0.09, 0.2, 0.27, 0.41, 0.6, 0.66], (t, i) => hiss(ctx, { at: t, length: 0.07, from: 3100 - i * 170, to: 1500, volume: 0.13 * v, q: 5 })); hiss(ctx, { at: 0.9, length: 1.2, from: 420, to: 210, volume: 0.16 * v, q: 1.6, attack: 0.35, rasp: 19 }); voice(ctx, { at: 0.95, length: 1, from: 76, to: 58, volume: 0.13 * v, attack: 0.3, rasp: 13 }) }),
  // Three notes of something he used to whistle, through a neck that is not that shape any more, and a spur
  outlaw: v => play(v, ctx => { at([0, 0.46, 0.8], (t, i) => { const note = [587, 494, 440][i]; voice(ctx, { at: t, length: i === 2 ? 1.1 : 0.4, from: note, to: note * (i === 2 ? 0.94 : 0.99), volume: 0.045 * v, attack: 0.07, type: 'sine' }); hiss(ctx, { at: t, length: i === 2 ? 1.1 : 0.4, from: note * 2, to: note * 1.9, volume: 0.1 * v, q: 12, attack: 0.08 }) }); voice(ctx, { at: 1.5, length: 0.7, from: 71, to: 55, volume: 0.12 * v, attack: 0.2, rasp: 12 }); at([1.72, 1.79, 1.9], (t, i) => voice(ctx, { at: t, length: 0.14, from: 4300 - i * 160, to: 4260 - i * 160, volume: 0.022 * v, attack: 0.001, type: 'sine' })) }),
  // Matins, for one, by somebody with no lungs, and the chain keeping time
  guard: v => play(v, ctx => { at([0, 0.7, 1.25], (t, i) => { const note = [196, 233, 185][i]; for (const k of [1, 1.503]) voice(ctx, { at: t, length: i === 2 ? 1.4 : 0.62, from: note * k, to: note * k * (i === 2 ? 0.9 : 0.985), volume: 0.05 * v / k, attack: 0.16, type: 'triangle' }); hiss(ctx, { at: t, length: 0.6, from: 700, to: 460, volume: 0.05 * v, q: 5, attack: 0.2 }) }); at([0.3, 0.41, 0.93, 1.04, 1.1, 1.9], (t, i) => hiss(ctx, { at: t, length: 0.06, from: 3400 - i * 210, to: 1700, volume: 0.1 * v, q: 6 })) }),
}
export const ROARS: Record<Beast, Call> = {
  // The barrel, thrown down some stairs, still laughing
  peanut: v => play(v, ctx => { voice(ctx, { length: 1.5, from: 210, to: 74, volume: 0.3 * v, attack: 0.1, rasp: 29 }); voice(ctx, { at: 0.03, length: 1.4, from: 317, to: 118, volume: 0.13 * v, attack: 0.12, rasp: 37 }); hiss(ctx, { length: 1.5, from: 1300, to: 420, volume: 0.2 * v, q: 1.2, attack: 0.15, rasp: 26 }) }),
  // The furnace door, and what is behind it
  molten: v => play(v, ctx => { hiss(ctx, { length: 2.1, from: 180, to: 1100, volume: 0.4 * v, q: 0.7, attack: 0.5, rasp: 11 }); voice(ctx, { length: 1.9, from: 58, to: 97, volume: 0.32 * v, attack: 0.4, rasp: 19 }); hiss(ctx, { at: 1.5, length: 1, from: 4800, to: 1800, volume: 0.12 * v, q: 0.7, attack: 0.05 }) }),
  // A foghorn, with somebody in it
  dredge: v => play(v, ctx => { voice(ctx, { length: 2.4, from: 92, to: 81, volume: 0.36 * v, attack: 0.18 }); voice(ctx, { length: 2.4, from: 93.4, to: 82.6, volume: 0.24 * v, attack: 0.2 }); voice(ctx, { at: 0.3, length: 1.9, from: 184, to: 140, volume: 0.12 * v, attack: 0.5, rasp: 21 }); at([2, 2.12, 2.2, 2.36], t => hiss(ctx, { at: t, length: 0.12, from: 2500, to: 1700, volume: 0.13 * v, q: 6 })) }),
  // Let go of, all at once
  coil: v => play(v, ctx => { at([0, 0.07, 0.15, 0.24, 0.34, 0.45, 0.57, 0.7], (t, i) => voice(ctx, { at: t, length: 0.24, from: 190 + i * 74, to: 420 + i * 92, volume: 0.13 * v * 0.9 ** i, attack: 0.006, rasp: 31 + i * 3 })); voice(ctx, { at: 0.55, length: 1, from: 760, to: 240, volume: 0.13 * v, attack: 0.08, rasp: 43 }); hiss(ctx, { at: 0.5, length: 0.9, from: 3200, to: 1100, volume: 0.13 * v, q: 3, rasp: 39 }) }),
  // The growler they put in a bear's stomach, on a motor that is much too big for it
  gantry: v => play(v, ctx => { voice(ctx, { length: 0.5, from: 300, to: 420, volume: 0.17 * v, attack: 0.08, rasp: 19 }); voice(ctx, { at: 0.5, length: 1.3, from: 410, to: 118, volume: 0.27 * v, attack: 0.05, rasp: 23 }); voice(ctx, { at: 0.45, length: 1.4, from: 71, to: 48, volume: 0.27 * v, attack: 0.1, rasp: 31 }); at([0.9, 1.02, 1.31, 1.5], t => hiss(ctx, { at: t, length: 0.06, from: 5200, to: 2600, volume: 0.17 * v, q: 1 })) }),
  // Whatever the order was, he is still giving it
  gunner: v => play(v, ctx => { at([0, 0.42, 0.84], (t, i) => { voice(ctx, { at: t, length: i === 2 ? 1.2 : 0.34, from: 168 - i * 12, to: i === 2 ? 70 : 118, volume: 0.31 * v, attack: 0.03, rasp: 27 }); hiss(ctx, { at: t, length: i === 2 ? 1.1 : 0.3, from: 1500, to: 600, volume: 0.17 * v, q: 2.4, rasp: 24 }) }) }),
  // Two pistons and a throat that was not finished
  subject09: v => play(v, ctx => { voice(ctx, { length: 1.7, from: 560, to: 1020, volume: 0.12 * v, attack: 0.2, rasp: 47 }); voice(ctx, { length: 1.7, from: 140, to: 90, volume: 0.25 * v, attack: 0.08, rasp: 35 }); hiss(ctx, { length: 1.6, from: 2100, to: 4300, volume: 0.17 * v, q: 1.5, attack: 0.25, rasp: 41 }); hiss(ctx, { at: 1.65, length: 0.5, from: 6000, to: 2000, volume: 0.13 * v, type: 'highpass', q: 0.7 }) }),
  // A tow truck in the wrong gear, with him in it
  enforcer: v => play(v, ctx => { voice(ctx, { length: 1.9, from: 118, to: 52, volume: 0.32 * v, attack: 0.12, rasp: 21 }); voice(ctx, { at: 0.05, length: 1.7, from: 171, to: 79, volume: 0.15 * v, attack: 0.2, rasp: 29 }); hiss(ctx, { length: 1.8, from: 900, to: 320, volume: 0.24 * v, q: 1.1, attack: 0.1, rasp: 23 }); at([1.3, 1.38, 1.5, 1.58, 1.74], t => hiss(ctx, { at: t, length: 0.08, from: 2800, to: 1300, volume: 0.18 * v, q: 4 })) }),
  // He is laughing. It goes in as well as out, because there is a hole in the pipe.
  outlaw: v => play(v, ctx => { at([0, 0.2, 0.37, 0.52, 0.66, 0.79], (t, i) => { voice(ctx, { at: t, length: 0.17, from: 132 + i * 13, to: 88 + i * 9, volume: 0.27 * v, attack: 0.012, rasp: 23 + i * 2 }); hiss(ctx, { at: t + 0.09, length: 0.1, from: 1500 + i * 190, to: 2500 + i * 210, volume: 0.13 * v, q: 3, attack: 0.03 }) }); voice(ctx, { at: 0.98, length: 1.3, from: 236, to: 61, volume: 0.3 * v, attack: 0.05, rasp: 31 }); voice(ctx, { at: 1, length: 1.2, from: 355, to: 93, volume: 0.12 * v, attack: 0.09, rasp: 41 }); hiss(ctx, { at: 0.98, length: 1.4, from: 2300, to: 520, volume: 0.2 * v, q: 1.7, attack: 0.08, rasp: 17 }) }),
  // The whole choir at once, going down with the building
  guard: v => play(v, ctx => { for (const [i, note] of [147, 175, 208, 294].entries()) voice(ctx, { at: i * 0.035, length: 2.2, from: note, to: note * 0.62, volume: 0.15 * v / (1 + i * 0.3), attack: 0.09, rasp: i % 2 ? 0 : 33 + i }); voice(ctx, { length: 1.9, from: 74, to: 46, volume: 0.3 * v, attack: 0.12, rasp: 17 }); hiss(ctx, { length: 2.1, from: 1500, to: 380, volume: 0.22 * v, q: 1.1, attack: 0.1, rasp: 26 }) }),
}
/** Seconds from one to the next. Everybody works it out from the clock, so they all hear the same one at the same time. */
export const EVERY = 7
export function callAt(who: number, now: number): { n: number; roar: boolean } { const n = Math.floor(now / 1000 / EVERY + who * 0.37), h = Math.sin(n * 12.9898 + who * 78.233) * 43758.5453; return { n, roar: h - Math.floor(h) < 0.4 } }
