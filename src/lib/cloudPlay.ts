/** What whoever moves the player and whatever is going on in the Clouds have to say to each other */
export const cloudGoing = {
  /** On their way in at the top, and not at a walk */
  falling: false,
  /** Coming down slowly, whatever they have or have not got on. It wears off when they land. */
  floats: false,
  /** Metres a second, on two wings. Nothing, otherwise. */
  speed: 0,
  /** On their way up, off something that went off. Wings are no help until they have finished going that way. */
  thrown: false,
  /** There is something right in front of them that a key would do something to, and whether they have pressed it */
  wants: false, asked: false,
  /** Down something's neck. Where the rest of them has got to, for everybody else: they are watching from somewhere else. Nothing they do makes any difference. */
  eaten: null as { x: number; y: number; z: number } | null,
  /** Round the outside of the big wind, and nothing to hold on to. Set by lib/skyTwister.ts */
  swept: false,
}
