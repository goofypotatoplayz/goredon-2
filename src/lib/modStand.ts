import { BUS } from './bus'
import { THEME } from './theme'

/** Where the keypad stands: upstairs on Jerry's bus, past the Monsters, with its back to the window. Shared with its collision. */
export const MOD_STAND = { x: BUS.x + 1.62, y: BUS.deck, z: BUS.z + 3.2, yaw: -Math.PI / 2, scale: 0.4, width: 1.7 * 0.4, top: BUS.deck + 1.36 } as const
/** The one next to it, which works the once */
export const OWNER_STAND = { ...MOD_STAND, z: MOD_STAND.z + 0.84 } as const

/** What is on both of them, and what colour the two that are not numbers are */
export const PAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'enter'] as const
export type PadKey = typeof PAD[number]
export const FACES: Record<string, { cap: string; ink: string }> = { clear: { cap: THEME.warnDim, ink: '#ffb3a6' }, enter: { cap: '#1d5a35', ink: '#c9f7d4' } }
