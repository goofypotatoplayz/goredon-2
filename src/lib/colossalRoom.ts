import { Vector3 } from 'three'
import type { Solid } from './solids'
import { BOARD, FLAT, HALF, PLAIN, WORKING } from './colossalBricks'
import { EXTRA_SOLIDS } from './extraRoom'

/** THE BEDROOM. It is 1986, it is always about seven in the evening, and there are forty-eight studs each way. All of it round the middle of the board. */
export const ROOM = { x: 7, z: 6, up: 4.2 } as const
/** Half of each of them, where they stand, how high they go, and what they are */
export interface Piece { what: 'sofa' | 'seat' | 'table' | 'shelf' | 'desk' | 'bench' | 'pouf' | 'planter' | 'lamp' | 'cabinet' | 'rules'; x: number; z: number; hx: number; hz: number; bottom?: number; top: number; yaw?: number; round?: boolean }
export const PIECES: readonly Piece[] = [
  { what: 'sofa', x: 0.4, z: 5.1, hx: 1.35, hz: 0.48, top: 0.42 }, { what: 'sofa', x: 0.4, z: 5.46, hx: 1.35, hz: 0.14, top: 0.82 }, { what: 'sofa', x: -0.87, z: 5.1, hx: 0.12, hz: 0.48, top: 0.6 }, { what: 'sofa', x: 1.67, z: 5.1, hx: 0.12, hz: 0.48, top: 0.6 },
  { what: 'table', x: 0.4, z: 3.75, hx: 0.55, hz: 0.55, bottom: 0.32, top: 0.37, round: true }, { what: 'table', x: 0.4, z: 3.75, hx: 0.16, hz: 0.16, top: 0.32, round: true },
  { what: 'seat', x: 3.1, z: 4.4, hx: 0.42, hz: 0.42, top: 0.4, yaw: -0.6 }, { what: 'seat', x: 3.34, z: 4.75, hx: 0.4, hz: 0.1, top: 0.86, yaw: -0.6 },
  { what: 'shelf', x: -6.76, z: -2.2, hx: 0.22, hz: 1.7, top: 2.3 }, { what: 'cabinet', x: -6.7, z: 2.6, hx: 0.28, hz: 1.2, top: 0.72 },
  { what: 'desk', x: 6.5, z: -3.6, hx: 0.42, hz: 1.05, bottom: 0.7, top: 0.75 }, { what: 'desk', x: 6.5, z: -4.58, hx: 0.38, hz: 0.03, top: 0.7 }, { what: 'desk', x: 6.5, z: -2.62, hx: 0.38, hz: 0.03, top: 0.7 },
  { what: 'bench', x: -1.6, z: -5.62, hx: 2.3, hz: 0.3, top: 0.44 }, { what: 'pouf', x: -3.4, z: 3.7, hx: 0.36, hz: 0.36, top: 0.38, round: true }, { what: 'pouf', x: -4.2, z: 4.3, hx: 0.28, hz: 0.28, top: 0.32, round: true },
  { what: 'planter', x: 6.35, z: 5.3, hx: 0.3, hz: 0.3, top: 0.52, round: true }, { what: 'planter', x: -6.35, z: 5.3, hx: 0.34, hz: 0.34, top: 0.46, round: true }, { what: 'planter', x: 6.4, z: -0.4, hx: 0.24, hz: 0.24, top: 0.44, round: true }, { what: 'planter', x: -6.4, z: -5.3, hx: 0.3, hz: 0.3, top: 0.5, round: true },
  { what: 'lamp', x: -1.5, z: 5.4, hx: 0.03, hz: 0.03, top: 1.7, round: true },
  { what: 'rules', x: 2.95, z: -0.35, hx: 0.44, hz: 0.04, top: 1.34, yaw: -0.74 },
]
/** The machine the bricks come out of: where it stands, which way it faces, and where on the front of it each button is */
export const MACHINE = { x: -2.95, z: 0, hx: 0.34, hz: 0.98, top: 1.38, yaw: Math.PI / 2, /** Where they land */ tray: [-2.42, 0.36, 0] as const } as const
/** In its own terms: right along the front of it, and up */
export const BUTTONS = [...PLAIN, ...FLAT].map((kind, i) => ({ kind, x: -0.78 + i % 6 * 0.312, y: 1.232 - Math.floor(i / 6) * 0.17 })), COLOUR_BUTTON = { x: 0.78, y: 0.722 } as const
/** The other machine. It came from a different catalogue, it is louder, and everything that comes out of it has a motor in it. */
export const WORKSHOP = { x: -2.95, z: -2.02, hx: 0.32, hz: 0.78, top: 1.06, yaw: Math.PI / 2, tray: [-2.46, 0.34, -2.02] as const } as const
export const WORK_BUTTONS = WORKING.map((kind, i) => ({ kind, x: -0.54 + (i < 3 ? i * 0.54 : 0.27 + (i - 3) * 0.54), y: i < 3 ? 0.87 : 0.645 }))
/** The big one that makes everybody small, and the small one on the corner of the board that puts them back */
export const SHRINK = { x: 2.7, z: 1.1, top: 0.86 } as const, GROW = { x: 1.72, z: 1.72, top: 0.085 } as const
export const LIP = 0.09
/** Everything that does not move */
export const ROOM_SOLIDS: readonly Solid[] = [
  { x: 0, z: 0, hx: HALF, hz: HALF, bottom: 0, top: BOARD }, { x: 0, z: 0, hx: HALF + LIP, hz: HALF + LIP, bottom: 0, top: BOARD / 2 },
  ...PIECES.map(({ x, z, hx, hz, bottom = 0, top, yaw, round }): Solid => ({ x, z, hx, hz, bottom, top, ...(yaw && { yaw }), ...(round && { round }) })),
  { x: MACHINE.x, z: MACHINE.z, hx: MACHINE.hx, hz: MACHINE.hz, bottom: 0, top: MACHINE.top }, { x: -2.44, z: 0, hx: 0.18, hz: 0.42, bottom: 0, top: 0.26 },
  { x: WORKSHOP.x, z: WORKSHOP.z, hx: WORKSHOP.hx, hz: WORKSHOP.hz, bottom: 0, top: WORKSHOP.top }, { x: -2.46, z: WORKSHOP.z, hx: 0.18, hz: 0.36, bottom: 0, top: 0.24 },
  { x: 2.72, z: -1.5, hx: 0.2, hz: 0.2, bottom: 0, top: 0.8 }, { x: 0.95, z: 1.76, hx: 0.07, hz: 0.014, bottom: BOARD, top: BOARD + 0.13 }, { x: -1.2, z: -1.8, hx: 0.07, hz: 0.014, bottom: BOARD, top: BOARD + 0.13 },
  { x: -6.7, z: 3.1, hx: 0.24, hz: 0.36, bottom: 0.72, top: 1.3 }, { x: -2.42, z: -5.56, hx: 0.27, hz: 0.08, bottom: 0.44, top: 0.74 }, { x: 0.62, z: 3.62, hx: 0.05, hz: 0.05, bottom: 0.37, top: 0.74, round: true },
  { x: SHRINK.x, z: SHRINK.z, hx: 0.19, hz: 0.19, bottom: 0, top: SHRINK.top, round: true }, { x: GROW.x, z: GROW.z, hx: 0.032, hz: 0.032, bottom: BOARD, top: BOARD + GROW.top, round: true },
  ...EXTRA_SOLIDS,
]
/** Where people turn up at their proper size, and where on the board they turn up when they are not */
export const BIG_SPOTS = [[0, 2.75, 0], [1.3, 2.8, 0.4], [-1.3, 2.8, -0.4], [0.65, 2.7, 0.2], [-0.65, 2.7, -0.2], [2.1, 2.6, 0.68], [-2.1, 2.6, -0.68]] as const
export const TINY_SPOTS = [[1.3, 1.62], [0.6, 1.72], [-0.2, 1.72], [1.72, 0.9], [1.72, 0.1], [-0.8, -1.72], [0.2, -1.72], [-1.72, -0.5], [-1.72, 0.5], [0, 0.4]] as const

/** A hole in the skirting board, and what is behind it. Nobody big has ever been able to work out where they go. */
export const HOLE = { x: -ROOM.x, z: 0.45, /** Half of how wide it is, how high, and how thick a wall is */ half: 0.11, high: 0.21, deep: 0.1, den: { x0: -8.62, z0: -0.35, z1: 1.25, up: 0.5 } } as const
export const inHole = (x: number, z: number) => x < HOLE.x + 0.004 && z > HOLE.den.z0 && z < HOLE.den.z1
/** Where the knives and the guns are kept: on the corner of the board, by the window, and in there. Which way each faces, and where there is anything to take off it. */
export const RACKS = [{ x: 0.95, z: 1.76, y: BOARD, yaw: Math.PI }, { x: -1.2, z: -1.8, y: BOARD, yaw: 0 }, { x: -7.9, z: -0.28, y: 0, yaw: 0 }] as const
export const RACK = { hx: 0.07, hz: 0.018, high: 0.13, /** Across, for the knives and the guns */ knife: -0.034, gun: 0.034, up: 0.085, reach: 0.17 } as const
/** The box the robots come out of, and where on the board they land */
export const TOYBOX = { x: 2.72, z: -1.5, top: 0.8, drop: [1.76, BOARD + 0.35, -0.72] as const } as const
/** Where the noise comes out of. On the bench under the window, next to the tapes, with its aerial up. */
export const boombox = new Vector3(-2.42, 0.59, -5.56)
/** What else is in the bedroom, and where: the television, on a cabinet, facing in; a lava lamp, on the table; and the sign over the bed */
export const TELLY = { x: -6.68, y: 0.72, z: 3.1 } as const, LAVA = { x: 0.62, y: 0.37, z: 3.62 } as const
