import { hiss, play, voice } from './gameSounds'

/** Eight claws going into sheet steel, and holding */
export const playClawSound = (volume: number) => play(volume, ctx => {
  for (const at of [0, 0.022, 0.05]) hiss(ctx, { at, length: 0.05, from: 4200, to: 1500, volume: 0.22 * volume, q: 2.4, attack: 0.0008 })
  voice(ctx, { length: 0.2, from: 128, to: 58, volume: 0.42 * volume, type: 'triangle', attack: 0.001 })
  for (const pitch of [412, 688]) voice(ctx, { length: 0.42, from: pitch, to: pitch * 0.99, volume: 0.05 * volume, type: 'triangle', attack: 0.001 })
})
/** Letting go of it, all at once, in your direction */
export const playLeapSound = (volume: number) => play(volume, ctx => {
  hiss(ctx, { length: 0.42, from: 480, to: 2600, volume: 0.42 * volume, q: 0.9, attack: 0.05 })
  voice(ctx, { length: 0.5, from: 118, to: 232, volume: 0.3 * volume, rasp: 31, attack: 0.03 })
  hiss(ctx, { length: 0.05, from: 2600, to: 500, volume: 0.4 * volume, attack: 0.001 })
})
