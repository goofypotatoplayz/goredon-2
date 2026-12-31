import type { Solid } from './solids'

/** Abaddon in stone, on something to stand on. He does nothing. He is not going to do anything. */
export const PEDESTAL = { width: 1.5, depth: 1.15, height: 1.05 }
export const INSCRIPTION = 'To stop his slaughter and prevent him from usurping the throne to rule Heaven, the celestial host bound Abaddon’s soul in the deepest pit of the Abyss—leaving his beasts behind to finish the purge on Earth alone.'
/** The back left corner of the crew deck, facing whoever comes aboard */
export const DECK_STATUE = { x: -7, z: 14.1, yaw: Math.PI * 0.72 }
export const statueSolid = ({ x, z, yaw }: { x: number; z: number; yaw: number }): Solid => ({ x, z, yaw, hx: PEDESTAL.width / 2, hz: PEDESTAL.depth / 2, bottom: 0, top: PEDESTAL.height + 2.3 })
