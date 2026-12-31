import { Vector3 } from 'three'

/** What other people and machines do to where this player is, for whatever moves them to pick up on its next go */
export const pushed = {
  /** Metres a second to be added to whatever they are doing already */
  by: new Vector3(),
  /** Out of a cannon, or out of somebody's hand: this fast, and from here if it matters */
  launch: null as { at: Vector3 | null; going: Vector3 } | null,
  /** Still in the air from it. Nobody can walk, and nothing slows them down but the ground. */
  flying: false,
}
