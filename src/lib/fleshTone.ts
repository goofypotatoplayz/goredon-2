/**
 * WHAT COLOUR EVERYBODY IS INSIDE. Blue, because none of them were ever real people, unless this player would rather it were red.
 * Everything wet in the game asks here, so a wound, whatever comes out of it, and the floor under it always match. It is
 * settled as the page loads, since most of it is baked into shapes by the time anybody sees any.
 */
const KEY = 'ap3x-blood'
export type BloodColour = 'red' | 'blue'
export const bloodColour: BloodColour = (() => { try { return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === 'red' ? 'red' : 'blue' } catch { return 'blue' } })()
/** Keeps it, and starts the page again, because half of it is already made */
export function setBloodColour(to: BloodColour) { try { localStorage.setItem(KEY, to) } catch { /* This visit only, then, which is no visit at all */ } if (typeof location !== 'undefined') location.reload() }

/** 0 to 1 each way */
type Rgb = [number, number, number]
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
/** Clotted, venous, arterial, muscle, membrane, fat: by how light it is */
const RAMP: readonly [number, Rgb][] = [[0, [0.05, 0.006, 0.008]], [0.16, [0.24, 0.018, 0.022]], [0.32, [0.44, 0.035, 0.032]], [0.5, [0.63, 0.085, 0.065]], [0.68, [0.76, 0.25, 0.2]], [0.84, [0.86, 0.5, 0.42]], [1, [0.95, 0.83, 0.7]]]
const ramp = (t: number): Rgb => { for (let i = 1; i < RAMP.length; i++) if (t <= RAMP[i][0]) return mix(RAMP[i - 1][1], RAMP[i][1], (t - RAMP[i - 1][0]) / (RAMP[i][0] - RAMP[i - 1][0])); return RAMP[RAMP.length - 1][1] }
/** What a blue somebody mixed for a wet thing is, on somebody with red in them */
export function gore(blue: string, colour: BloodColour = bloodColour): string {
  if (colour === 'blue') return blue
  const [r, g, b] = [1, 3, 5].map(i => parseInt(blue.slice(i, i + 2), 16) / 255), light = Math.min(1, b * 0.6 + g * 0.42 + r * 0.12)
  return `#${ramp(light).map(n => Math.round(n * 255).toString(16).padStart(2, '0')).join('')}`
}
/** The same for a colour written the way a shader wants it, in straight light. Those are all blood, and blood is darker than meat. */
export function goreLight(blue: string, colour: BloodColour = bloodColour): string {
  if (colour === 'blue') return `vec3(${blue})`
  const [r, g, b] = blue.split(',').map(Number); return `vec3(${[b * 0.98 + r * 0.2, g * 0.16 + r * 0.3, g * 0.13 + r * 0.3].map(n => n.toFixed(5)).join(', ')})`
}
/** One thing or the other, for what was mixed by eye */
export const either = <T,>(red: T, blue: T): T => bloodColour === 'blue' ? blue : red
