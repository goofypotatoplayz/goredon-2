import type { Vector3 } from 'three'

/**
 * In a headset nobody stands on anything. The deck does not hold a body up; the hands pressed against it do.
 * Take both hands away and a player sinks until their chin is nearly on the floor.
 */
/** How far above a floor somebody's eyes come to rest with no hands under them */
export const CHIN = 0.4
/** How far above a surface the middle of a hand lies when it is holding someone up */
const PALM = 0.03
/** Metres a hand can lift its owner in one frame, so nobody is thrown when it lands deep inside something */
const LIFT_STEP = 0.12
const STEP = 0.01, DEEPEST = 0.45

/** The bit of a player between their eyes and the ground that is not really there. Everything about floors is worked out from below it. */
export const missingLegs = (eyes: number) => Math.max(0, eyes - CHIN)

/** How far to raise a player this frame so this hand rests on top of what it is pressed into, or 0 if it holds nothing up. */
export function handLift(contact: (point: Vector3) => Vector3 | null, hand: Vector3): number {
  const probe = hand.clone(), ontop = () => (contact(probe)?.y ?? 0) > 0.5
  if (!ontop()) return 0
  let sunk = 0
  while (sunk < DEEPEST && ontop()) { sunk += STEP; probe.y = hand.y + sunk }
  // Hands touch from a little way off; only what is deeper than a resting palm needs lifting out
  return Math.min(LIFT_STEP, Math.max(0, sunk - (HAND_REACH - PALM)))
}
/** From how far away a hand counts as touching */
const HAND_REACH = 0.12

const HIPS = 0.72, UPRIGHT = 0.13, FLAT = 0.24
/** How a body trails from a head this high off the deck: how much of it still hangs down, how much lies out behind, and how high it rests. */
export function lieBack(eyes: number): { down: number; out: number; rest: number } {
  const down = Math.min(1, Math.max(0.12, (eyes - UPRIGHT) / HIPS))
  return { down, out: Math.sqrt(1 - down * down), rest: UPRIGHT + (FLAT - UPRIGHT) * (1 - down) }
}
