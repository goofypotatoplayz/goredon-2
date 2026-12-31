import { deckUnder, HALL, MALL, shopAt } from './mall'

/** Where somebody is looking at the mall from. Which floor they are on is whatever is under them, not how tall they are. */
export interface View { x: number; z: number; /** Which way they face, along the ground, or nothing at all if they are looking at their feet or the sky */ ax: number; az: number; up: boolean; /** The shop they are in, or -1 */ inside: number; /** Under a ceiling with no way to see the other floor */ hidden: boolean; /** How much further somebody tall can see over the top of things */ tall: number }
export const newView = (): View => ({ x: 0, z: 0, ax: 0, az: 0, up: false, inside: -1, hidden: false, tall: 1 })
type At = { x: number; y: number; z: number }
export function lookOut(eye: At, way: At, view: View): View {
  const floor = deckUnder(eye.x, eye.y, eye.z), flat = Math.hypot(way.x, way.z), inside = shopAt(eye.x, floor + 0.5, eye.z)
  return Object.assign(view, { x: eye.x, z: eye.z, ax: flat > 0.5 ? way.x / flat : 0, az: flat > 0.5 ? way.z / flat : 0, up: floor > 0, inside, hidden: inside >= 0 || Math.abs(eye.x) > HALL + 1, tall: Math.min(1.8, Math.max(1, (eye.y - floor) / 1.7)) })
}
export interface Seen { p: { x: number; y: number; z: number; shop?: number }; /** As far off as it is worth drawing at all */ far: number; size: number }
/** Whether something in the mall is worth drawing from here. Anything this says no to is invisible, so it only says no when it is sure. */
export function propSeen({ p, far, size }: Seen, view: View): boolean {
  const dx = p.x - view.x, dz = p.z - view.z, d = Math.hypot(dx, dz), up = p.y > MALL.upper - 1
  if (d > far * view.tall) return false
  // The other floor is seen through the wells and over the balconies, shop windows and all
  if (up !== view.up && (view.hidden || d > 34)) return false
  if (p.shop !== undefined && p.shop !== view.inside && d > (size > 0.9 ? 26 : 14) * view.tall) return false
  // Behind somebody, allowing for how fast a head can turn
  return d <= 3.5 * view.tall || !view.ax && !view.az || (dx * view.ax + dz * view.az) / d > -0.25
}
