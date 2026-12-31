/** How far a player's eyes start above the ground, on screen and in a headset. */
export const EYE_HEIGHT = 0.85
/** Ducking never puts the eyes lower than this, so nobody looks through the floor. */
const LOWEST_EYES = 0.3

/** How far to raise the ground so someone whose real eyes are at `realEyes` starts close to it. */
export const standingLift = (realEyes: number) => Math.max(0, realEyes - EYE_HEIGHT)

/** The lift to use right now: the standing lift, eased off while the player ducks. */
export const currentLift = (standing: number, realEyes: number) => Math.min(standing, Math.max(0, realEyes - LOWEST_EYES))
