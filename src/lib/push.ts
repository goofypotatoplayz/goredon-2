import { MathUtils, Vector3 } from 'three'

/**
 * PUSHING OFF THINGS. A hand on a wall that goes back at three metres a second sends its owner forwards. How far is up to
 * how hard, and it is not shared out evenly: a tap on the floor barely lifts anybody, and a proper slam puts them on the roof.
 */
/** Metres a second, as the player's own arm goes: below the first it is a touch, past the second it is a shove */
export const TAP = 0.9, SHOVE = 3.4
/** The fastest a push sends anybody player-sized, in metres a second. Straight up, that is about eight metres. */
export const HARDEST = 12.6
/** Straight up on a keyboard, for anybody with nothing to push off with */
export const JUMP = 4.45
/** What a push is worth, for a hand going that fast, compared to simply being moved by it */
export const worth = (speed: number) => MathUtils.lerp(0.2, 3.1, MathUtils.smoothstep(speed, TAP, SHOVE))
const way = new Vector3()
/**
 * Adds to `velocity` for a hand moving at `hand` metres a second in the world, on something solid. `size` is how much bigger
 * than a player whoever it belongs to is, and `most` is the fastest a push sends anybody. Pushing again only tops it up:
 * a hand that stays put for five frames is one push, not five.
 */
export function pushOff(velocity: Vector3, hand: Vector3, size: number, most: number) {
  const speed = hand.length()
  if (!(speed > 1e-4) || !Number.isFinite(speed)) return velocity
  way.copy(hand).divideScalar(-speed)
  const wants = Math.min(most, speed * worth(speed / size)), has = velocity.dot(way)
  if (has < wants) velocity.addScaledVector(way, wants - has)
  return velocity.clampLength(0, Math.max(most, 0))
}
