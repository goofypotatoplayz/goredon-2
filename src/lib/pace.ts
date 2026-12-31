/** How the ship breathes between hunts. Monsters never cheat with this: it only changes which way they wander when they have nobody in sight. */
export const PACE = {
  /** After someone gets away, or a hunt has gone on too long, everything drifts off for this many seconds */
  breather: 20,
  /** Seconds of being hunted before that counts as too long */
  longHunt: 45,
  /** Left alone for this many seconds, they start drifting your way */
  tooQuiet: 75,
  /** Metres they keep away during a breather */
  berth: 24,
}
