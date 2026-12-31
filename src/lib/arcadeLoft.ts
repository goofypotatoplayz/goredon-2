import type { Pattern } from './arcadeSheets'
import type { Block } from './arcadeWings'
import type { Lamp } from './blocks'
import type { Solid } from './solids'

/**
 * THE PALAIS. What the Last Quarter was from 1931 until he bought it: a dance hall, with a gallery to look down on everybody
 * from. He put a false ceiling in underneath it so that he would only have to heat half, and never said a word. The ceiling is
 * mostly on the floor now, and swept up, and everything that was over it is still over it: the gallery, the lighting bridge,
 * the ball, four trusses, the banners from the last night, and pigeons.
 *
 * Measured from the middle of the big room, the same as src/lib/arcade.ts, which moves it into place. Drawn by
 * src/lib/arcadeLoftKit.ts. Nothing up here comes lower than the top of a doorway.
 */
export const LOFT = 3.7
export const LOFT_BLOCKS: Block[] = []
export const LOFT_SOLIDS: Solid[] = []
const stop = (x: number, z: number, hx: number, hz: number, bottom: number, top: number, yaw = 0, more: Partial<Solid> = {}) => { LOFT_SOLIDS.push({ x, z, hx, hz, bottom, top, ...(yaw && { yaw }), ...more }) }
const block = (skin: Pattern, tint: string, x: number, z: number, hx: number, hz: number, bottom: number, top: number, yaw = 0) => { LOFT_BLOCKS.push({ skin, tint, x, z, hx, hz, bottom, top, yaw }); stop(x, z, hx, hz, bottom, top, yaw) }
const span = (skin: Pattern, tint: string, x0: number, x1: number, z0: number, z1: number, bottom: number, top: number) => block(skin, tint, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, bottom, top)

// ---- The gallery ---------------------------------------------------------------------------------
/** Down one side, across the back, and up the other as far as the money went. There is a hole in the back of it that has been there since the band. */
export const DECKS = [[12.35, 13.85, -8.85, 5.6], [-2.7, 13.85, -10.35, -8.85], [-13.85, -5.4, -10.35, -8.85], [-13.85, -12.4, -8.85, 9.2]] as const
for (const [x0, x1, z0, z1] of DECKS) span('laminate', '#9a8468', x0, x1, z0, z1, LOFT - 0.16, LOFT)
/** The front of it. Some of the boards have gone, and somebody has put a rail across where they were. The gaps are where the bridge comes in. */
export const FRONTS = [
  ['x', 12.4, -8.85, -3.5, 4.62], ['x', 12.4, -1.7, 0.9, 4.62], ['x', 12.4, 2.2, 5.6, 4.56],
  ['z', -8.9, -2.7, 1.9, 4.6], ['z', -8.9, 3.3, 12.35, 4.62], ['z', -8.9, -12.4, -7.2, 4.6],
  ['x', -12.45, -8.85, -4.4, 4.6], ['x', -12.45, -3, 5.4, 4.62], ['x', -12.45, 7.3, 9.2, 4.6],
] as const
for (const [on, line, from, to, top] of FRONTS) { const tint = '#a88078'; if (on === 'x') span('panel', tint, line - 0.05, line + 0.05, from, to, LOFT, top); else span('panel', tint, from, to, line - 0.05, line + 0.05, LOFT, top) }
/** One rail each, where the boards went: something to hold on to, and nothing at all to lean on */
export const RAILS = [[12.4, 0.9, 12.4, 2.2], [1.9, -8.9, 3.3, -8.9], [-12.45, -4.4, -12.45, -3], [-13.85, 9.15, -12.45, 9.15], [12.4, 5.55, 13.85, 5.55]] as const
for (const [x0, z0, x1, z1] of RAILS) stop((x0 + x1) / 2, (z0 + z1) / 2, Math.max(0.04, (x1 - x0) / 2), Math.max(0.04, (z1 - z0) / 2), LOFT + 0.78, LOFT + 0.86)
// Up there still: a booth with the decks on it, two trunks of somebody's costumes, a row of tip-up seats. All of it is at one dead end or another: he is a metre across, and has to be able to get along here.
export const BOOTH = { x: -1.5, z: -9.8, hx: 1, hz: 0.32 } as const
block('panel', '#a07868', BOOTH.x, BOOTH.z, BOOTH.hx, BOOTH.hz, LOFT, LOFT + 0.92, 0.04); stop(-0.1, -9.95, 0.35, 0.25, LOFT, LOFT + 1.22); block('laminate', '#8a7058', -6.2, -9.9, 0.6, 0.32, LOFT, LOFT + 0.56, -0.12); block('laminate', '#a08a66', 13.4, 5, 0.34, 0.42, LOFT, LOFT + 0.62, 0.2)
export const TIP_UPS = { x: -9.2, z: -9.9, n: 6 } as const
stop(TIP_UPS.x, TIP_UPS.z, TIP_UPS.n * 0.27, 0.26, LOFT, LOFT + 0.46)

// ---- The bridge ----------------------------------------------------------------------------------
/** Corner to corner over everybody's heads, for whoever worked the lights. It has started to hang down in the middle. */
export const BRIDGE = { ax: -12.4, az: 6.4, bx: 12.4, bz: -2.6, half: 0.48, sag: [0, -0.07, -0.13, -0.15, -0.09, -0.02] } as const
export const BRIDGE_YAW = Math.atan2(BRIDGE.az - BRIDGE.bz, BRIDGE.bx - BRIDGE.ax), BRIDGE_LONG = Math.hypot(BRIDGE.bx - BRIDGE.ax, BRIDGE.bz - BRIDGE.az)
/** Somewhere along it: how far from one end to the other, and how far off the middle of it */
export const along = (t: number, off = 0) => [BRIDGE.ax + (BRIDGE.bx - BRIDGE.ax) * t + Math.sin(BRIDGE_YAW) * off, BRIDGE.az + (BRIDGE.bz - BRIDGE.az) * t + Math.cos(BRIDGE_YAW) * off] as const
for (const [i, down] of BRIDGE.sag.entries()) { const n = BRIDGE.sag.length, [x, z] = along((i + 0.5) / n), end = i === 0 || i === n - 1 ? 0.12 : 0; block('steel', i % 2 ? '#8a7a6c' : '#7c7068', x, z, BRIDGE_LONG / n / 2 + end, BRIDGE.half, LOFT - 0.1 + down, LOFT + down, BRIDGE_YAW) }

// ---- The roof ------------------------------------------------------------------------------------
/** What holds it up: how far back, and how high the bottom of each is */
export const TRUSSES = [{ z: -7.7, y: 7.5 }, { z: -2.7, y: 7.5 }, { z: 2.1, y: 7.42 }, { z: 7.3, y: 7.5 }] as const
export const TRUSS_HIGH = 1.25
for (const t of TRUSSES) { stop(0, t.z, 13.85, 0.1, t.y, t.y + 0.16); stop(0, t.z, 13.85, 0.08, t.y + TRUSS_HIGH - 0.14, t.y + TRUSS_HIGH) }
/** It went round for thirty years, and has been stopped for forty */
export const BALL = { x: 1.1, y: 6.3, z: -0.75, r: 0.66 } as const
stop(BALL.x, BALL.z, BALL.r * 0.86, BALL.r * 0.86, BALL.y - BALL.r * 0.8, BALL.y + BALL.r * 0.8, 0, { round: true })
/** His idea, over the change machine: a quarter, eight feet across. One of the chains has gone. */
export const COIN = { x: -4.9, y: 6, z: -5.95, r: 1.15, yaw: 0.35, roll: 0.42 } as const
stop(COIN.x, COIN.z, COIN.r * 0.9, 0.14, COIN.y - COIN.r * 0.85, COIN.y + COIN.r * 0.85, COIN.yaw)
/** Signs on chains, both sides painted: where it is, how big, which way it looks, and what it says */
export const HANGING = [{ x: 9.7, y: 5.05, z: -5.05, wide: 3.2, tall: 0.8, yaw: -0.62, id: 'prizes', roll: -0.05 }, { x: 0.9, y: 5.2, z: 6.2, wide: 2.7, tall: 0.68, yaw: 0.16, id: 'tickets', roll: 0.09 }, { x: -9.9, y: 5.1, z: -1.6, wide: 3.6, tall: 1.03, yaw: 0.5, id: 'under', roll: 0.03 }] as const
for (const s of HANGING) stop(s.x, s.z, s.wide / 2, 0.06, s.y - s.tall / 2, s.y + s.tall / 2, s.yaw)
/** What is left of the false ceiling: a grid on wires, and those of the tiles that nobody was standing under. It will take a weight, which it was never asked to. */
export const GRIDS = [{ x0: 4.8, x1: 11.6, z0: 5.6, z1: 10.3, y: 4.2, has: [[4.8, 7.2, 7.95, 10.3], [8.4, 11.6, 6.8, 9.15]] }, { x0: -11.6, x1: -7.4, z0: 6.8, z1: 10.3, y: 4.2, has: [[-11.6, -9.2, 7.95, 10.3]] }] as const
for (const g of GRIDS) for (const [x0, x1, z0, z1] of g.has) span('tiles', '#a49e9a', x0, x1, z0, z1, g.y - 0.03, g.y + 0.02)
/** Iron, let into the wall: up to the gallery, for whoever had to change the bulbs */
export const RUNGS = [{ x: 13.8, z: 6.15, from: 0.55, n: 11, on: 'z' }, { x: -13.8, z: 9.65, from: 0.55, n: 14, on: 'z' }] as const
for (const g of RUNGS) for (let i = 0; i < g.n; i++) stop(g.x, g.z, 0.09, 0.26, g.from + i * 0.32, g.from + i * 0.32 + 0.06)
/** Where the pigeons are: at the end of a truss, out of the draught */
export const NEST = { x: -8.3, y: TRUSSES[2].y + 0.16, z: TRUSSES[2].z } as const

// ---- Next door -----------------------------------------------------------------------------------
/** Up out of the workshop: ten steps and a landing, and a door that somebody has taken off */
for (let i = 0; i < 10; i++) span('laminate', i % 3 ? '#a08a6c' : '#8c785e', 19.9 - (i + 1) * 0.4, 19.9 - i * 0.4, -1.85, -0.5, 0, LOFT * (i + 1) / 11)
span('laminate', '#9a8468', 14.15, 15.9, -1.85, -0.3, LOFT - 0.14, LOFT); for (const x of [14.3, 15.8]) span('laminate', '#6a5a46', x - 0.07, x + 0.07, -0.5, -0.36, 0, LOFT - 0.14)
span('laminate', '#7a6850', 14.15, 15.9, -0.36, -0.3, LOFT + 0.8, LOFT + 0.9)
/** One machine that was going out for repair, on a chain hoist. It got as far as this. */
export const HOISTED = { x: 19.3, y: 3.3, z: 7.2, yaw: 0.7 } as const
stop(HOISTED.x, HOISTED.z, 0.36, 0.43, HOISTED.y, HOISTED.y + 1.92, HOISTED.yaw)
/** The climbing frame had another two storeys on the plans. This is one of them, and the plank to the gallery. */
export const HIGHER = [[-21.4, -19.5, 3, 6.6, 2.9], [-20.6, -14.15, 7, 8.2, LOFT]] as const
for (const [x0, x1, z0, z1, y] of HIGHER) span('laminate', y > 3 ? '#a08a66' : '#6a9a74', x0, x1, z0, z1, y - 0.12, y)
for (const [x, z] of [[-19.6, 3.1], [-19.6, 6.5], [-21.3, 3.1], [-20.4, 7.1], [-20.4, 8.1], [-17.3, 8.1]] as const) stop(x, z, 0.07, 0.07, 0, (z > 7 ? LOFT : 2.9) - 0.12, 0, { round: true })
/** And somewhere to be sniped at from: one more box, on top of the tower in the maze */
span('ply', '#b8b0a8', -20, -17.7, -35.4, -33, 4.4, 4.54); span('ply', '#ffffff', -20, -19.9, -35.4, -33, 4.54, 5.3); span('ply', '#ffffff', -19.9, -17.7, -33.1, -33, 4.54, 5.2); for (const [x, z] of [[-19.93, -35.33], [-17.77, -35.33], [-17.77, -33.07]] as const) span('laminate', '#6a5a4a', x - 0.07, x + 0.07, z - 0.07, z + 0.07, 2.6, 4.4)

// ---- Light ---------------------------------------------------------------------------------------
export const LOFT_LAMPS: Lamp[] = []
/** The street, or the moon, through a skylight nobody has cleaned: two of them, and one is boarded over. And a bulb somebody left on up in the booth. */
export const SKYLIGHTS = [{ x: -5.6, z: -0.3, hx: 1.5, hz: 1 }, { x: 7.8, z: -5.2, hx: 1.3, hz: 0.9 }] as const
const lamp = (x: number, z: number, y: number, colour: string, power: number, kind: Lamp['kind'], flicker = 0) => { LOFT_LAMPS.push({ x, y, z, colour, power, kind, flicker, yaw: 0 }) }
lamp(SKYLIGHTS[0].x, SKYLIGHTS[0].z, 9.05, '#7f9ad8', 16, 'sign'); lamp(SKYLIGHTS[1].x, SKYLIGHTS[1].z, 9.05, '#7f9ad8', 5, 'sign'); lamp(0.9, -9.5, 5.5, '#ffb060', 7, 'bare')
lamp(8.6, 6.6, 6.6, '#c84a80', 7, 'bare'); lamp(-10.4, 5, 6.7, '#ff9a5a', 6, 'bare'); lamp(36.4, 1.4, 3.7, '#ffc070', 7, 'bare')
