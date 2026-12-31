import { CAMS, doorSolids } from './nuthouse'
import type { OfficeButton } from './nutNews'

export { BUTTONS, type OfficeButton } from './nutNews'

/**
 * NIGHTS. Two doors, two hall lights, four cameras and a tape of children laughing, all of it off one battery that somebody has
 * already had a go at. Everything costs, including nothing. One player's game keeps this and the rest are told: see lib/nutCrewAI.ts.
 */
/** Percent a second: for the building, and then for each thing that is on. A shift with everything shut is about ninety seconds. */
export const DRAIN = { idle: 0.16, door: 0.3, light: 0.3, monitor: 0.2 } as const
/** Percent, all at once: one go of the tape, Wally into a shut door, and Pip into the other one */
export const COSTS = { lure: 3, bang: 4, nip: 2 } as const
export const LURE = { lasts: 10, wait: 8 } as const
/** Seconds of the lights being out: until he starts, and until he has finished the tune. And how long the office is empty before somebody changes the battery. */
export const OUTAGE = { quiet: 2.2, tune: 9.5, most: 26 } as const
const EMPTY = 5

export interface OfficeState {
  /** 0 to 100 */
  power: number
  /** Shut, and lit: left and then right */
  doors: [boolean, boolean]; lights: [boolean, boolean]
  /** Which picture is up: 1 to 4, or 0 for off */
  cam: number
  /** Which camera it is playing at, seconds of it to go, and seconds until it can again */
  lure: { cam: number; left: number; wait: number }
  /** Seconds since it all went off, or -1 */
  dark: number
}
export const freshOffice = (): OfficeState => ({ power: 100, doors: [false, false], lights: [false, false], cam: 0, lure: { cam: 0, left: 0, wait: 0 }, dark: -1 })

export class GalleySecurityOffice {
  state = freshOffice()
  private empty = 0

  get lit() { return this.state.dark < 0 }
  /** Percent a second, at the moment */
  get draw() { const s = this.state; return DRAIN.idle + DRAIN.door * +s.doors[0] + DRAIN.door * +s.doors[1] + DRAIN.light * +s.lights[0] + DRAIN.light * +s.lights[1] + (s.cam ? DRAIN.monitor : 0) }

  /** Says whether it did anything */
  press(button: OfficeButton): boolean {
    const s = this.state; if (!this.lit) return false
    const which = Number(button.slice(-1))
    if (button.startsWith('door')) s.doors[which] = !s.doors[which]
    else if (button.startsWith('light')) s.lights[which] = !s.lights[which]
    else if (button.startsWith('cam')) s.cam = s.cam === which ? 0 : which
    else { if (!s.cam || s.lure.wait > 0) return false; s.lure = { cam: s.cam, left: LURE.lasts, wait: LURE.lasts + LURE.wait }; this.spend(COSTS.lure) }
    this.shut(); return true
  }
  spend(percent: number) { if (this.lit && (this.state.power = Math.max(0, this.state.power - percent)) <= 0) this.fail() }
  private fail() { Object.assign(this.state, { power: 0, doors: [false, false], lights: [false, false], cam: 0, lure: { cam: 0, left: 0, wait: 0 }, dark: 0 }); this.shut() }
  /** He has been and gone, or nobody was there for him */
  restore() { this.state = freshOffice(); this.shut() }
  /** Another game has been keeping it, up to now */
  adopt(state: OfficeState) { this.state = structuredClone(state); this.empty = 0; this.shut() }
  private shut() { shutDoors(this.state) }

  step(dt: number, /** Whether there is anybody up there to waste it */ staffed: boolean) {
    const s = this.state
    this.empty = staffed ? 0 : this.empty + dt
    if (this.empty > EMPTY) { if (s.power < 100 || s.doors[0] || s.doors[1] || s.cam || s.lights[0] || s.lights[1] || !this.lit) this.restore(); return }
    if (!this.lit) { s.dark += dt; if (s.dark > OUTAGE.most) this.restore(); return }
    s.lure.left = Math.max(0, s.lure.left - dt); s.lure.wait = Math.max(0, s.lure.wait - dt)
    if (staffed) this.spend(this.draw * dt)
  }
}
/** Puts the doors where this says they are, for everything that walks into things */
export function shutDoors(s: Pick<OfficeState, 'doors'>) { doorSolids[0].gone = !s.doors[0]; doorSolids[1].gone = !s.doors[1] }

const pair = (v: unknown): v is [boolean, boolean] => Array.isArray(v) && v.length === 2 && v.every(b => typeof b === 'boolean')
const upTo = (v: unknown, most: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= most
const camera = (v: unknown): v is number => Number.isInteger(v) && upTo(v, CAMS.length)
/** Somebody else's word for it, or nothing */
export function readOffice(value: unknown): OfficeState | null {
  const v = value as Partial<OfficeState> | null | undefined
  if (!v || typeof v !== 'object' || !upTo(v.power, 100) || !pair(v.doors) || !pair(v.lights) || !camera(v.cam) || !v.lure || !camera(v.lure.cam) || !upTo(v.lure.left, LURE.lasts) || !upTo(v.lure.wait, LURE.lasts + LURE.wait) || !(v.dark === -1 || upTo(v.dark, 60))) return null
  return { power: v.power, doors: [...v.doors], lights: [...v.lights], cam: v.cam, lure: { cam: v.lure.cam, left: v.lure.left, wait: v.lure.wait }, dark: v.dark }
}
