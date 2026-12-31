import type { Vector3 } from 'three'
import { ROOM } from './colossalRoom'

/**
 * THE BEDROOM, 1986. What in it can be opened, shut, pulled, turned on or put a brick through. All in room metres.
 *
 * Nobody owns a window. Whoever touched one last says how it is now, and everybody else believes them.
 */
/** The back wall is mostly window: three of them, each as wide as that, from the sill to the top */
export const WINDOW = { x: [-3.733, 0, 3.733], half: 1.8, low: 0.59, high: 3.46, /** Where the two halves of one meet */ meet: 2, /** Metres a second to go through the glass */ breaks: 2.2 } as const
/** Pulled right up; down, with the slats flat, which is where the stripes come from; and down and shut */
export type Slats = 0 | 1 | 2
export interface Pane { /** Where it has been told to go, and how far it has got: nothing is shut */ open: 0 | 1; slid: number; slats: Slats; drawn: number; tilt: number; broken: boolean }
const pane = (slats: Slats = 1): Pane => ({ open: 0, slid: 0, slats, drawn: slats ? 1 : 0, tilt: slats === 2 ? 1 : 0, broken: false })
export type HomeNews = { kind: 'home'; panes: [open: 0 | 1, slats: Slats, broken: 0 | 1][]; tape: number; tv: number }
/** How many tapes there are for the boombox (lib/radio.ts), and which one is in it. How many things there are on the television. */
export const TAPES = 6, SYNTH = 2, CHANNELS = 4
const near = (from: number, to: number, by: number) => from < to ? Math.min(to, from + by) : Math.max(to, from - by)
export const home = {
  panes: [pane(), pane(), pane()] as Pane[], /** Which tape is playing. Nothing is off. */ tape: 0, last: SYNTH, tv: 1,
  reset() { home.panes = [pane(), pane(), pane()]; home.tape = 0; home.last = SYNTH; home.tv = 1 },
  slide(i: number) { const p = home.panes[i]; if (p.broken) p.broken = false; else p.open = p.open ? 0 : 1 },
  cord(i: number) { const p = home.panes[i]; p.slats = ((p.slats + 1) % 3) as Slats },
  play() { if (home.tape) { home.last = home.tape; home.tape = 0 } else home.tape = home.last },
  next() { home.tape = home.last = (home.tape || home.last) % TAPES + 1 },
  channel() { home.tv = (home.tv + 1) % CHANNELS },
  news: (): HomeNews => ({ kind: 'home', panes: home.panes.map(p => [p.open, p.slats, p.broken ? 1 : 0]), tape: home.tape, tv: home.tv }),
  /** Which panes have just gone, for anybody who would like to hear it */
  learn(news: HomeNews): number[] { const gone: number[] = []; news.panes.forEach(([open, slats, broken], i) => { const p = home.panes[i]; if (!p) return; if (broken && !p.broken) gone.push(i); p.open = open; p.slats = slats; p.broken = !!broken }); home.tape = news.tape; if (news.tape) home.last = news.tape; home.tv = news.tv; return gone },
  step(dt: number) { for (const p of home.panes) { p.slid = near(p.slid, p.open, dt * 1.5); p.drawn = near(p.drawn, p.slats ? 1 : 0, dt * 1.4); p.tilt = near(p.tilt, p.slats === 2 ? 1 : 0, dt * 2.6) } },
  /** How much of outside is getting in, 0 to 1: air, and whatever is going on in the street */
  draught: () => home.panes.reduce((most, p) => Math.max(most, p.broken ? 1 : p.slid), 0),
  /** How much of the sun is getting through one */
  light: (i: number) => { const p = home.panes[i]; return 1 - p.drawn * (0.4 + p.tilt * 0.58) },
}
/** Other people's games send these */
export function readHome(v: Record<string, unknown>): HomeNews | null {
  const { panes, tape, tv } = v, count = (n: unknown, most: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < most
  if (!Array.isArray(panes) || panes.length !== WINDOW.x.length || !count(tape, TAPES + 1) || !count(tv, CHANNELS)) return null
  if (!panes.every(p => Array.isArray(p) && p.length === 3 && count(p[0], 2) && count(p[1], 3) && count(p[2], 2))) return null
  return { kind: 'home', panes: panes.map(p => [p[0], p[1], p[2]]) as HomeNews['panes'], tape, tv }
}
/** Which window a place is in front of, if it is in front of one */
export const paneAt = (x: number, y: number): number => y < WINDOW.low || y > WINDOW.high ? -1 : WINDOW.x.findIndex(at => Math.abs(x - at) < WINDOW.half)
/** Whether there is any glass in the way there. Slid up, the bottom half is only a hole. */
export const glazed = (i: number, y: number): boolean => { const p = home.panes[i]; return !p.broken && !(p.slid > 0.85 && y < WINDOW.meet - 0.08) }
/** What happens to something going that way that fast: nothing, straight out, or out by way of the glass */
export function throughWindow(at: Vector3, going: Vector3, dt: number): { pane: number; smash: boolean } | null {
  if (going.z > -0.4 || at.z + going.z * dt > -ROOM.z + 0.13) return null; const i = paneAt(at.x, at.y); if (i < 0) return null
  if (!glazed(i, at.y)) return { pane: i, smash: false }; return -going.z > WINDOW.breaks ? { pane: i, smash: true } : null
}
/** A fist, or anything else on the end of an arm. Which one it went through. */
export function punched(at: Vector3, fast: number): number { if (fast < WINDOW.breaks || at.z > -ROOM.z + 0.2) return -1; const i = paneAt(at.x, at.y); return i >= 0 && glazed(i, at.y) ? i : -1 }
