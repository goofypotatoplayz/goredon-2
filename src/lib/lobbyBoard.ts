/** Where the multiplayer board stands. Shared so the visible board and its collision always agree. */
export const LOBBY_BOARD = {
  x: -5.6,
  z: 1.2,
  yaw: 0.42,
  scale: 0.46,
  /** Height of the panel's centre; its lower edge sits just off the deck. */
  y: 0.68,
  width: 3.6 * 0.46,
  top: 0.68 + 1.25 * 0.46,
} as const
