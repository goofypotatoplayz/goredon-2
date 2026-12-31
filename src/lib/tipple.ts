import { Vector3 } from 'three'

/** A bottle, a cup, and what gets from one to the other. All of it is in metres, and none of it does anybody any harm. */
const DOWN = new Vector3(0, -1, 0), G = 9.81
/** Degrees off straight down at which it starts coming out */
export const POURS = 55
/** Seconds to fill the cup, and how full it has to be before anybody would bother */
export const FILLS = 2.4, ENOUGH = 0.5
/** From the bottom of each of them to the top */
export const BOTTLE_TALL = 0.31, CUP_TALL = 0.16
/** How far off the middle of the cup it can come down and still have gone in */
const RIM = 0.085
export const tipped = (up: Vector3) => up.angleTo(DOWN) * 180 / Math.PI < POURS
/** An open cup, the wrong way up, does not stay full */
export const spilt = (up: Vector3) => up.angleTo(DOWN) * 180 / Math.PI < 75
/** How fast it leaves, which is not very */
export const leaving = (up: Vector3, out: Vector3) => out.copy(up).multiplyScalar(0.42)
/**
 * Whether what is coming out of `mouth` comes down in the cup. It falls in a curve like anything else, so somebody pouring from higher up
 * has to aim.
 */
export function lands(mouth: Vector3, going: Vector3, rim: Vector3, up: Vector3) {
  const drop = mouth.y - rim.y
  if (drop < -0.02 || drop > 0.9 || up.y < 0.55) return false
  const t = (going.y + Math.sqrt(Math.max(0, going.y ** 2 + 2 * G * Math.max(0, drop)))) / G
  return Math.hypot(mouth.x + going.x * t - rim.x, mouth.z + going.z * t - rim.z) < RIM
}
