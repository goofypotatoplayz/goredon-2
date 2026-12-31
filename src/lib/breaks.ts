/**
 * WHERE HE IS. One to every map, sat down out of the way with his back to something, having a cigarette. The arcade, the war
 * zone, the sandbox and the lift shaft keep their own, along with everything else of theirs.
 */
export interface Break { at: readonly [x: number, y: number, z: number]; /** Which way he is facing */ yaw: number }
export const BREAKS = {
  /** Round the back of a shop nobody has been in since */
  mall: { at: [20.56, 0, 52.54], yaw: Math.PI },
  /** Partway along the escape tunnel. He did not escape. */
  silo: { at: [10.94, 17, -212.88], yaw: -Math.PI / 2 },
  /** In somebody's cabin, on the way down */
  liner: { at: [-6.67, 12.5, -393.2], yaw: Math.PI },
  /** In with the pumps, where it is dry */
  park: { at: [31.35, 0, -653.99], yaw: Math.PI / 2 },
  cargo: { at: [-26.85, 0, -32.04], yaw: 0 },
  /** Behind everything, at the far end of the crew deck */
  ship: { at: [8.28, 0, -17.55], yaw: 0 },
} as const satisfies Record<string, Break>
