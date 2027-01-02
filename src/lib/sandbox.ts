import { Vector3, type Color } from 'three'
import { BEAST_IDS, type Beast } from './beasts'
import type { Switch, ThingKind, ThingNews } from './playNews'
import { CHUTES, DAY, gangway, HALL, hallLight, line, lounge, roofAt, shell, SIGNS, wreckage } from './sandHall'
import { Bay, INK, type Pair, type V } from './sandKit'
import type { Solid } from './solids'
import { inWhite, WHITE_LIGHT, whiteRoom } from './whiteRoom'

/**
 * THE SANDBOX. Bay 4 of the ship: a hangar with a button for everything. There is no clock, and nobody stays dead. There is a
 * line painted across the floor. On the side with the sofa nothing can hurt anybody. On the other side everything can. It has
 * a map to itself, but it is put up on the same ground as BTM, a long way out, so everything that knows how to stand on that
 * knows how to stand on this. The building, and what is lying about in it, is in ./sandHall.
 */
export const SANDBOX = { x: 0, z: -1300, half: HALL.half } as const
export const inSandbox = (z: number) => z < -1200 && z > -1400
type Triple = V
/** What the light in here is like, for whatever only wants to know which way it comes from */
export const NOON = DAY

const yard = new Bay(SANDBOX.x, SANDBOX.z), H = SANDBOX.half
shell(yard); line(yard); lounge(yard); gangway(yard); wreckage(yard); whiteRoom(yard)

// ---- The line ---------------------------------------------------------------------------------------
/** Where it is, along the world's own z */
export const LINE_Z = SANDBOX.z + HALL.line
/** Whether somewhere is past it. Nothing on this side of it can hurt anybody, whatever it is and whoever is holding it. */
export const canDie = (at: { x: number; z: number }): boolean => at.z < LINE_Z
/** The same thing, for anybody who used to ask about the ropes */
export const inPen = (x: number, z: number) => canDie({ x, z })

// ---- Where you come in: two consoles, and somewhere for things to land -----------------------------
export interface Panel { x: number; z: number; yaw: number; wide: number; tall: number }
export const PANELS = { morph: { x: -6.2, z: 21.6, yaw: 0.5, wide: 5, tall: 2.5 }, make: { x: 5.7, z: 21.4, yaw: -0.5, wide: 3.7, tall: 2.35 } } as const satisfies Record<string, Panel>
/** The third is over the line, next to what it is for (lib/sandBricks.ts) */
export const BRICK_PANEL: Panel = { x: 14.7, z: -3.6, yaw: -Math.PI / 2, wide: 5, tall: 2.35 }
for (const { x, z, yaw, wide: w, tall: h } of [...Object.values(PANELS), BRICK_PANEL]) {
  yard.block([x, 0, z], [w, h, 0.24], { yaw, handsPass: true }).cut(pen => {
    pen.stand(x, 0, z, yaw).bevel('worn', [w, h - 0.28, 0.22], [0, h / 2 + 0.12, 0], '#34332b', 0.07).bevel('worn', [w - 0.24, h - 0.62, 0.02], [0, h / 2 + 0.02, 0.112], '#24241e', 0.008)
    // A frame bent out of one length of pipe, and a hood to keep the light off it
    pen.pipe('worn', [[-w / 2 - 0.09, 0, 0], [-w / 2 - 0.09, h + 0.1, 0], [w / 2 + 0.09, h + 0.1, 0], [w / 2 + 0.09, 0, 0]], 0.075, INK.yellow, 8, 0.34); for (const s of [-1, 1]) pen.turned('worn', [[0.26, 0], [0.26, 0.04], [0.12, 0.1], [0.1, 0.24]], [s * (w / 2 + 0.09), 0, 0], INK.dark, 10).pipe('worn', [[s * (w / 2 + 0.09), 0.9, -0.05], [s * (w / 2 - 0.1), 0.05, -0.75]], 0.045, INK.dark, 6)
    pen.bevel('worn', [w * 0.86, 0.06, 0.46], [0, h + 0.03, 0.2], INK.dark, 0.02, [0.22, 0, 0]).pipe('glow', [[-w * 0.36, h - 0.045, 0.24], [w * 0.36, h - 0.045, 0.24]], 0.022, '#ffd894', 5)
    // Round the back, where the work is
    pen.bevel('worn', [w * 0.34, h * 0.4, 0.3], [-w * 0.2, h * 0.62, -0.22], INK.olive, 0.06).bevel('worn', [w * 0.2, h * 0.26, 0.24], [w * 0.22, h * 0.5, -0.2], INK.rust, 0.05).turned('worn', [[0.17, 0], [0.19, 0.1], [0, 0.12]], [w * 0.24, h * 0.8, -0.1], INK.steel, 10, [-Math.PI / 2, 0, 0]); for (let i = 0; i < 5; i++) pen.bevel('flat', [w * 0.26, 0.03, 0.02], [-w * 0.2, h * 0.5 + i * 0.1, -0.375], '#12120e', 0.004)
    for (const [a, b, tint] of [[-0.3, -0.9, INK.black], [-0.12, -0.5, INK.rust], [0.2, 0.7, INK.black], [0.3, 1.3, '#5b7470']] as const) pen.pipe('worn', [[w * a, h * 0.45, -0.3], [w * a, 0.03, -0.42], [w * a + b * 0.5, 0.03, -1.2], [w * a + b, 0.03, -1.7 - Math.abs(b) * 0.4]], 0.026, tint, 5, 0.18)
  }); yard.lamp([x + Math.sin(yaw) * 0.9, h + 0.1, z + Math.cos(yaw) * 0.9], [1.1, 0.74, 0.36], 4.2)
}
/** Which part of the first one is pictures, from its middle: left, right, bottom, top */
const FACES = { x: [-2.36, 0.98] as Pair, y: [-0.62, 0.82] as Pair } as const
/** Everybody it can turn somebody into, then themselves again, and where the button for each is. However many of them there turn out to be. */
export const MORPHS: readonly { id: Beast | null; x: number; y: number; wide: number; tall: number }[] = [...BEAST_IDS, null].map((id, i, all) => {
  const [x0, x1] = FACES.x, [y0, y1] = FACES.y, across = Math.ceil(Math.sqrt(all.length * (x1 - x0) / (y1 - y0) / 1.25)), rows = Math.ceil(all.length / across), w = (x1 - x0) / across, h = (y1 - y0) / rows
  return { id, x: x0 + (i % across + 0.5) * w, y: y1 - (Math.floor(i / across) + 0.5) * h, wide: w - 0.05, tall: h - 0.05 }
})
/** Where whatever anybody asks for turns up */
export const PAD = { x: 0, z: 14.6, r: 2.9 } as const
/** The same for carts, and the button for one */
export const CART_PAD = { pad: { x: SANDBOX.x + 17, z: SANDBOX.z + 22 }, yaw: 0, button: { x: SANDBOX.x + 13.6, z: SANDBOX.z + 23, yaw: -Math.PI / 2 } } as const
yard.cut(pen => { const ring = (r: number, y: number): Triple[] => Array.from({ length: 28 }, (_, i) => [Math.sin(i / 28 * Math.PI * 2) * r, y, Math.cos(i / 28 * Math.PI * 2) * r]); pen.stand(PAD.x, 0, PAD.z).turned('worn', [[PAD.r + 0.5, 0], [PAD.r + 0.42, 0.02]], [0, 0, 0], INK.dark, 28).plate('hazard', ring(PAD.r + 0.42, 0.02), '#cdbd92', p => [p[0] / 1.2, p[2] / 1.2]).plate('plate', ring(PAD.r, 0.026), '#77725f', p => [p[0] / 1.6, p[2] / 1.6]); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; pen.ball('worn', [0.06, 0.03, 0.06], [Math.sin(a) * (PAD.r - 0.25), 0.026, Math.cos(a) * (PAD.r - 0.25)], INK.black) } })

// ---- Things that ought to have a guard on them -----------------------------------------------------
/** Something comes down, has a rest, and goes back up again. The lever sets it off once. */
export const PRESS = { x: -25.5, z: 1.4, half: 1.35, bed: 0.3, high: 3.9, lever: [-22.3, 4.6] as Pair } as const
yard.bevel('plate', '#6e6956', [PRESS.x, 0, PRESS.z], [3.5, PRESS.bed, 3.5], { c: 0.08 }).bevel('hazard', '#cdbd92', [PRESS.x, 0, PRESS.z + 2], [3.3, 0.16, 0.5], { c: 0.05 })
for (const a of [-1, 1]) for (const b of [-1, 1]) yard.drum('worn', INK.steel, [PRESS.x + a * 1.62, 0, PRESS.z + b * 1.62], [[0.17, 0], [0.17, 5.2], [0, 5.2]], 10).cut(pen => { pen.stand(PRESS.x + a * 1.62, 0, PRESS.z + b * 1.62).turned('worn', [[0.3, 0.3], [0.3, 0.5], [0.22, 0.6]], [0, 0, 0], INK.dark, 8).turned('worn', [[0.22, 4.7], [0.3, 4.8], [0.3, 5.35]], [0, 0, 0], INK.dark, 8).turned('hazard', [[0.185, 0.9], [0.185, 1.7]], [0, 0, 0], '#cdbd92', 10) })
yard.bevel('worn', INK.yellow, [PRESS.x, 5.25, PRESS.z], [4, 0.66, 4], { c: 0.18 }).drum('worn', INK.dark, [PRESS.x, 5.9, PRESS.z], [[0.8, 0], [0.8, 0.2], [0.55, 0.28], [0.55, 1.2], [0.4, 1.32], [0, 1.34]], 14).cut(pen => { pen.stand(PRESS.x, 0, PRESS.z).pipe('worn', [[0.5, 6.7, 0], [1.5, 6.9, 0.1], [2.2, 5.6, 0.2], [2.15, 2.4, 0.4], [2.3, 1.1, 0.6], [2.3, 0, 0.6]], 0.06, INK.black, 6, 0.5).pipe('worn', [[-0.4, 6.8, 0.3], [-1.3, 7.2, 0.4], [-2.2, 5.7, 0.4], [-2.2, 0, 0.4]], 0.06, INK.rust, 6, 0.6).loaf('worn', [0.7, 1.15, 0.6], [2.4, 0, 0.6], INK.olive, 0.1).ball('glow', [0.05, 0.05, 0.05], [2.4, 1.0, 0.92], '#ff6a34') }).block([PRESS.x + 2.4, 0, PRESS.z + 0.6], [0.7, 1.15, 0.6])
/** How far off the bed the plate is, so long after it was let go */
export function pressAt(ms: number): number { const s = ms / 1000, up = PRESS.high - PRESS.bed; return s < 0 || s > 4.6 ? up : s < 0.5 ? up - 0.12 * Math.sin(s * 40) * s : s < 0.86 ? up * (1 - ((s - 0.5) / 0.36) ** 2) : s < 2 ? 0 : up * (s - 2) / 2.6 }
export const PRESS_FALLS: Pair = [500, 900]
/** Up the steps and in. Two rollers with teeth, going towards each other. */
export const GRINDER = { x: -14.6, z: -6.4, half: 1.5, high: 1.5, rollers: 0.62 } as const
for (const [x0, x1, z0, z1] of [[-1.75, 1.75, -1.75, -1.5], [-1.75, 1.75, 1.5, 1.75], [-1.75, -1.5, -1.5, 1.5], [1.5, 1.75, -1.5, 1.5]]) yard.bevel('worn', '#7d3a2a', [GRINDER.x + (x0 + x1) / 2, 0, GRINDER.z + (z0 + z1) / 2], [x1 - x0, GRINDER.high, z1 - z0], { c: 0.04 })
yard.cut(pen => {
  const w = 1.76, h = GRINDER.high; pen.stand(GRINDER.x, 0, GRINDER.z).pipe('worn', [[0, h, w], [w, h, w], [w, h, -w], [-w, h, -w], [-w, h, w], [0, h, w]], 0.1, INK.yellow, 7, 0.3).sheet('flat', [-1.5, 0.02, 1.5], [3, 0, 0], [0, 0, -3], '#1c0f0b')
  // Ribs down the outside, a motor on each end, and the belt that has been meaning to come off
  for (const x of [-1.2, -0.4, 0.4, 1.2]) for (const s of [-1, 1]) pen.bevel('worn', [0.14, h - 0.12, 0.14], [x, h / 2, s * (w + 0.04)], '#6e2a1d', 0.04); for (const s of [-1, 1]) pen.turned('worn', [[0.44, 0], [0.5, 0.06], [0.5, 0.42], [0.4, 0.55], [0.14, 0.6], [0, 0.6]], [s * 0.7, GRINDER.rollers, -w - 0.06], s > 0 ? INK.dark : INK.olive, 14, [-Math.PI / 2, 0, 0]); pen.pipe('worn', [[-0.7, GRINDER.rollers + 0.3, -w - 0.68], [0.7, GRINDER.rollers + 0.3, -w - 0.68], [1.05, GRINDER.rollers, -w - 0.68], [0.7, GRINDER.rollers - 0.3, -w - 0.68], [-0.7, GRINDER.rollers - 0.3, -w - 0.68], [-1.05, GRINDER.rollers, -w - 0.68], [-0.7, GRINDER.rollers + 0.3, -w - 0.68]], 0.045, INK.black, 5, 0.25).pipe('worn', [[-1.8, 0, 1.3], [-1.8, 2.9, 1.3], [-1.8, 2.9, 0]], 0.05, INK.dark, 6, 0.2).pipe('worn', [[-1.8, 2.9, 0], [-1.8, 2.9, -0.5]], 0.05, INK.dark, 6)
}).block([GRINDER.x, 0, GRINDER.z - 2.08], [2.5, 1.15, 0.62])
SIGNS.push({ id: 'inhere', at: [GRINDER.x - 1.75, 2.5, GRINDER.z + 0.35], wide: 1.5, tall: 0.68, yaw: Math.PI / 2 }, { id: 'press', at: [PRESS.x, 5.58, PRESS.z + 2.012], wide: 2.1, tall: 0.86, yaw: 0, roll: 0.012 })
stairs([GRINDER.x + 3.95, 0, GRINDER.z], -Math.PI / 2, 1.5, GRINDER.high, 0.44)
/** Up to something, in steps low enough to walk. Open treads, two rails, and nothing at the top but the thing itself. */
function stairs([x, y, z]: Triple, yaw: number, wide: number, up: number, deep: number, tint: string = INK.yellow) {
  const n = Math.ceil(up / 0.3), rise = up / n, s = Math.sin(yaw), c = Math.cos(yaw), long = n * deep; for (let i = 0; i < n; i++) { const far = (i + 0.5) * deep; yard.block([x + s * far, y, z + c * far], [wide, rise * (i + 1), deep], { yaw }) }
  yard.cut(pen => { pen.stand(x, y, z, yaw); for (let i = 0; i < n; i++) pen.bevel('plate', [wide - 0.1, 0.07, deep + 0.05], [0, rise * (i + 1) - 0.035, (i + 0.5) * deep], '#7c7763', 0.015); for (const e of [-1, 1]) pen.pipe('worn', [[e * (wide / 2 - 0.02), 0, 0], [e * (wide / 2 - 0.02), up - 0.12, long]], 0.075, INK.dark, 6).pipe('worn', [[e * wide / 2, 0.1, 0.1], [e * wide / 2, 0.95, 0.1], [e * wide / 2, up + 0.8, long - 0.1], [e * wide / 2, up - 0.1, long - 0.1]], 0.032, tint, 6, 0.14); for (const e of [-1, 1]) pen.pipe('worn', [[e * (wide / 2 - 0.05), 0, long - 0.15], [e * (wide / 2 - 0.05), up - 0.1, long - 0.15]], 0.06, INK.dark, 6) })
}
/** Three blades that go up and down a slot in the floor, each at its own pace */
export const SAWS = { z: -9.4, reach: 4.2, r: 1.05, blades: [{ x: -28.4, pace: 1.1, phase: 0 }, { x: -25.8, pace: 1.7, phase: 2 }, { x: -23.2, pace: 1.35, phase: 4 }], lever: [-19.6, -3.4] as Pair } as const
for (const { x } of SAWS.blades) { const long = SAWS.reach * 2 + 2.4; yard.cut(pen => { pen.stand(x, 0, SAWS.z).box('hazard', [0.78, 0.012, long + 0.4], [0, 0.007, 0], '#cdbd92').box('flat', [0.18, 0.012, long], [0, 0.012, 0], '#0c0c09'); for (const s of [-1, 1]) pen.pipe('worn', [[s * 0.13, 0.015, -long / 2], [s * 0.13, 0.015, long / 2]], 0.028, INK.steel, 5).bevel('worn', [0.7, 0.34, 0.5], [0, 0.17, s * (long / 2 + 0.36)], INK.yellow, 0.12); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) pen.ball('worn', [0.035, 0.02, 0.035], [s * 0.31, 0.014, (i - 4) * long / 9], INK.black) }) }
export const sawAt = (i: number, now: number) => SAWS.z + Math.sin(now / 1000 * SAWS.blades[i].pace + SAWS.blades[i].phase) * SAWS.reach
export const FAN = { x: -31.4, z: -24.2, y: 2.75, r: 2.5, reach: 24, lever: [-27.6, -18.2] as Pair } as const
yard.block([FAN.x - 0.9, 0, FAN.z], [1.3, 0.4, 5]).block([FAN.x - 1.3, 0.4, FAN.z], [0.5, 4.6, 0.7]).block([FAN.x, 5.3, FAN.z], [0.8, 0.35, 5.95]); for (const s of [-1, 1]) yard.block([FAN.x, 0, FAN.z + s * 2.8], [0.8, 5.5, 0.35])
yard.cut(pen => {
  // A ring as deep as an arm is long, a cage on the front of it, and the motor out of something that used to fly
  pen.stand(FAN.x, FAN.y, FAN.z).turned('worn', [[2.62, -0.42], [2.8, -0.4], [2.84, -0.1], [2.84, 0.22], [2.94, 0.36], [2.86, 0.44], [2.68, 0.4]], [0, 0, 0], INK.moss, 26, [0, 0, -Math.PI / 2]).turned('worn', [[2.68, 0.4], [2.6, 0.1], [2.62, -0.42]], [0, 0, 0], '#4a4736', 26, [0, 0, -Math.PI / 2]).turned('hazard', [[2.85, -0.05], [2.85, 0.18]], [0, 0, 0], '#cdbd92', 26, [0, 0, -Math.PI / 2]).turned('worn', [[0, -1.3], [0.4, -1.25], [0.5, -1.1], [0.5, -0.4], [0.34, -0.25]], [0, 0, 0], INK.dark, 12, [0, 0, -Math.PI / 2])
  for (const r of [0.6, 1.25, 1.9, 2.5]) pen.pipe('worn', Array.from({ length: 25 }, (_, i): V => [0.42, Math.sin(i / 12 * Math.PI) * r, Math.cos(i / 12 * Math.PI) * r]), 0.022, INK.steel, 4, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pen.pipe('worn', [[0.44, Math.sin(a) * 0.6, Math.cos(a) * 0.6], [0.43, Math.sin(a) * 2.7, Math.cos(a) * 2.7]], 0.024, INK.steel, 4) } for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; pen.pipe('worn', [[-0.8, 0, 0], [-0.3, Math.sin(a) * 2.66, Math.cos(a) * 2.66]], 0.07, INK.dark, 6) }
  pen.stand(FAN.x, 0, FAN.z); for (const s of [-1, 1]) pen.pipe('worn', [[-0.2, 0.1, s * 2.3], [-0.2, 1.2, s * 2.45]], 0.16, INK.dark, 8).pipe('worn', [[-0.9, 0.2, s * 1.5], [-0.3, 1, s * 2.3]], 0.09, INK.dark, 6); pen.bevel('worn', [1.9, 0.36, 5.4], [-0.5, 0.18, 0], INK.dark, 0.1).pipe('worn', [[-1.1, FAN.y, 0], [-1.7, FAN.y, 0], [-1.7, 0.3, 0.6], [-1.7, 0.1, 2.6]], 0.08, INK.black, 6, 0.4)
})
/** Metres a second, every second, that it pushes anything standing here. Nothing, unless it is in the way of it. */
export function windAt(x: number, y: number, z: number): number { const out = x - SANDBOX.x - FAN.x, side = Math.hypot(z - SANDBOX.z - FAN.z, y - FAN.y); return out < 0 || out > FAN.reach || side > FAN.r + 0.6 + out * 0.06 ? 0 : 34 * (1 - out / FAN.reach) ** 0.8 }

// ---- The cannon, and what it is pointing at --------------------------------------------------------
export const CANNON = { x: 25.6, z: 3.2, /** Where it is pointing, and how far up. Not so far up as to find the roof. */ lands: [-13.6, -25] as Pair, tilt: 0.66 } as const
export const CANNON_YAW = Math.atan2(CANNON.lands[0] - CANNON.x, CANNON.lands[1] - CANNON.z)
/** The mouth of it, from the middle of the yard */
export const MUZZLE: Triple = [CANNON.x + Math.sin(CANNON_YAW) * Math.cos(CANNON.tilt) * 2.3, 1.75 + Math.sin(CANNON.tilt) * 2.3, CANNON.z + Math.cos(CANNON_YAW) * Math.cos(CANNON.tilt) * 2.3]
/** How fast, and which way, somebody has to leave it to come down on the mats */
export const cannonKick = (gravity = 9.81): Triple => { const far = Math.hypot(CANNON.lands[0] - MUZZLE[0], CANNON.lands[1] - MUZZLE[2]), slope = Math.tan(CANNON.tilt), flat = Math.sqrt(gravity * far * far / 2 / (far * slope + MUZZLE[1] - 0.5)); return [Math.sin(CANNON_YAW) * flat, flat * slope, Math.cos(CANNON_YAW) * flat] }
/** Sat in the back of it */
export const inCannon = (x: number, y: number, z: number) => Math.hypot(x - SANDBOX.x - CANNON.x, z - SANDBOX.z - CANNON.z) < 1.15 && y < 1.5
yard.drum('worn', INK.dark, [CANNON.x, 0, CANNON.z], [[1.75, 0], [1.75, 0.22], [1.6, 0.4], [0, 0.4]], 18); stairs([CANNON.x + 3.5, 0, CANNON.z], -Math.PI / 2, 1.3, 1.3, 0.42)
yard.cut(pen => {
  pen.stand(CANNON.x, 0.4, CANNON.z, CANNON_YAW).turned('hazard', [[1.3, 0.005], [1.2, 0.05]], [0, 0, 0], '#cdbd92', 18)
  for (const s of [-1, 1]) { pen.loaf('worn', [0.24, 1.75, 1.5], [s * 0.98, 0, 0], INK.red, 0.1, [0, 0, 0], 0.09).turned('worn', [[0.66, 0], [0.7, 0.05], [0.7, 0.16], [0.6, 0.2], [0.2, 0.22], [0.16, 0.3], [0, 0.31]], [s * 1.08, 0.66, 0], INK.black, 14, [0, 0, -s * Math.PI / 2]); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; pen.pipe('worn', [[s * 1.3, 0.66, 0], [s * 1.28, 0.66 + Math.sin(a) * 0.62, Math.cos(a) * 0.62]], 0.035, INK.yellow, 5) } pen.turned('worn', [[0.2, 0], [0.2, 0.2], [0, 0.22]], [s * 1.06, 1.35, 0], INK.steel, 10, [0, 0, -s * Math.PI / 2]) }
  // The barrel of it: a boiler, once
  pen.tip([Math.PI / 2 - CANNON.tilt, 0, 0], [0, 1.35, 0]).turned('worn', [[0, -1.56], [0.34, -1.5], [0.62, -1.3], [0.8, -1.02], [0.84, -0.8], [0.84, -0.2], [0.78, 0.2], [0.75, 1.9], [0.88, 2.06], [0.92, 2.3], [0.84, 2.38], [0.72, 2.36]], [0, 0, 0], '#6b6a50', 18).turned('worn', [[0.72, 2.36], [0.68, 1.4], [0.68, 0.6]], [0, 0, 0], '#2b2a22', 16).turned('flat', [[0.68, 1.5], [0, 1.5]], [0, 0, 0], '#0b0b08', 14)
  for (const [y, r] of [[-0.8, 0.86], [-0.15, 0.85], [0.7, 0.78], [1.5, 0.77]]) pen.turned('worn', [[r - 0.02, -0.06], [r + 0.06, -0.04], [r + 0.06, 0.04], [r - 0.02, 0.06]], [0, y, 0], INK.dark, 18); pen.turned('hazard', [[0.925, 2.12], [0.93, 2.28]], [0, 0, 0], '#cdbd92', 18).pipe('worn', [[0, -1.5, 0], [0, -1.8, 0]], 0.09, INK.steel, 8).ball('worn', [0.17, 0.14, 0.17], [0, -1.86, 0], INK.yellow, 1)
})
for (let i = 0; i < 25; i++) { const a = i % 5 - 2, b = Math.floor(i / 5) - 2; yard.loaf('padded', ['#8a4030', '#9a7c3a', '#59665a', '#6d6f4a'][(i * 3 + b + 8) % 4], [CANNON.lands[0] + a * 1.9, 0, CANNON.lands[1] + b * 1.9], [1.87, 0.28 + ((i * 7) % 5) * 0.11, 1.87], { c: 0.16 }) }

// ---- Something to throw things at -------------------------------------------------------------------
/** Where the two in the lane go up and down, and the lever that starts and stops them */
export const LANE = { x: 14, z: [-25, -28.5] as Pair, half: 5.5, lever: [6.2, -19] as Pair } as const
yard.bevel('planks', '#b5a68a', [LANE.x, 0.83, -19], [14, 0.12, 0.78], { c: 0.03 }).block([LANE.x, 0, -19], [13.8, 0.83, 0.5]).bevel('planks', '#a89a80', [LANE.x, 0, -31.2], [17, 3.4, 0.3], { c: 0.06 })
yard.cut(pen => {
  pen.stand(LANE.x, 0, -19); for (let i = 0; i < 12; i++) pen.bevel('worn', [1.1, 0.74, 0.1], [-6.35 + i * 1.155, 0.44, 0.2], [INK.olive, INK.moss, INK.olive, INK.rust][(i * 5) % 4], 0.03); for (let i = 0; i < 7; i++) pen.pipe('worn', [[-6.6 + i * 2.2, 0, -0.15], [-6.6 + i * 2.2, 0.83, -0.15]], 0.05, INK.dark, 6); pen.pipe('worn', [[-6.9, 0.16, 0.42], [6.9, 0.16, 0.42]], 0.045, INK.steel, 6)
  // A roof over the far end, off a market somewhere, and tyres down both sides
  pen.stand(LANE.x, 0, -31); for (const x of [-8.3, 8.3]) pen.pipe('worn', [[x, 0, 0], [x, 4.1, 0], [x, 3.6, 2.2]], 0.07, INK.dark, 6, 0.2); for (let i = 0; i < 12; i++) pen.sheet('bags', [-8.3 + i * 1.3833, 3.6, 2.2], [1.3833, 0, 0], [0, 0.5, -2.2], i % 2 ? '#b8a676' : '#7c3626', undefined, 1.2).sheet('bags', [-8.3 + i * 1.3833, 4.1, 0], [1.3833, 0, 0], [0, -0.5, 2.2], i % 2 ? '#8d7f5a' : '#5e2a1e', undefined, 1.2).sheet('bags', [-8.3 + i * 1.3833, 3.28 + (i * 7 % 3) * 0.05, 2.2], [1.3833, 0, 0], [0, 0.32 - (i * 7 % 3) * 0.05, 0], i % 2 ? '#b8a676' : '#7c3626')
  const tyre: Pair[] = [[0.24, 0], [0.4, 0.02], [0.46, 0.09], [0.46, 0.17], [0.4, 0.24], [0.24, 0.26]]; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (let k = 0; k < 4 + (i * 5 + (s > 0 ? 1 : 0)) % 3; k++) pen.stand(LANE.x + s * 7.7, k * 0.25, -29.6 + i * 1).turned('worn', tyre, [Math.sin(k * 2 + i) * 0.04, 0, Math.cos(k * 3) * 0.04], (i + k) % 4 ? '#2b2a24' : '#3a372d', 12)
  // Rails, and the three they are meant to be aiming at when they miss
  for (const z of LANE.z) { pen.stand(LANE.x, 0, z); for (const s of [-0.12, 0.12]) pen.pipe('worn', [[-LANE.half - 0.8, 0.03, s], [LANE.half + 0.8, 0.03, s]], 0.03, INK.steel, 5); for (const s of [-1, 1]) pen.bevel('worn', [0.3, 0.3, 0.5], [s * (LANE.half + 0.95), 0.15, 0], INK.yellow, 0.08) }
  for (const [x, y, r] of [[10.5, 2.1, 0.6], [14.2, 2.4, 0.45], [18, 1.9, 0.7]]) for (let i = 0; i < 4; i++) { const k = r * (1 - i / 4); pen.stand(x, y, -31.04 + i * 0.012).plate('worn', Array.from({ length: 16 }, (_, n): Triple => [Math.sin(n / 16 * Math.PI * 2) * k, Math.cos(n / 16 * Math.PI * 2) * k, 0]).reverse(), i % 2 ? '#d6cba6' : INK.red, p => [p[0], p[1]]) }
}); for (const s of [-1, 1]) yard.block([LANE.x + s * 7.7, 0, -27.1], [0.86, 1.25, 5.9]); SIGNS.push({ id: 'lane', at: [LANE.x + 4.6, 0.46, -18.735], wide: 1.6, tall: 0.61, roll: -0.02 })

/** Lever posts face whoever is walking up to them, and are lettered to match */
export function postYaw(x: number) { return x < -26 ? Math.PI / 2 : x > 0 ? 0 : 0.6 }
for (const [x, z] of [PRESS.lever, SAWS.lever, FAN.lever, LANE.lever]) yard.block([x, 0, z], [0.42, 0.95, 0.42], { handsPass: true, yaw: postYaw(x) }).cut(pen => { pen.stand(x, 0, z, postYaw(x)).turned('worn', [[0.36, 0], [0.36, 0.05], [0.2, 0.13], [0.13, 0.2], [0.13, 0.5]], [0, 0, 0], INK.dark, 12).loaf('worn', [0.46, 0.5, 0.42], [0, 0.46, 0], INK.dark, 0.07, [0, 0, 0], 0.04).bevel('worn', [0.38, 0.2, 0.02], [0, 0.7, 0.206], '#23221b', 0.006).pipe('worn', [[0, 0.6, -0.2], [0, 0.5, -0.34], [0.05, 0.03, -0.36], [0.4, 0.03, -0.9]], 0.03, INK.black, 5, 0.12) })

// ---- A board, five times as big as it ought to be --------------------------------------------------
/** The same bricks as upstairs in the bedroom, for people who are their proper size (lib/sandBricks.ts). `scale` is metres to one of theirs, and there are that many studs each way. */
export const BRICK_YARD = { x: 21.5, z: -4.5, scale: 5, studs: 24, half: 4.8, top: 0.25 } as const
yard.bevel('worn', '#3f8a45', [BRICK_YARD.x, 0, BRICK_YARD.z], [BRICK_YARD.half * 2, BRICK_YARD.top, BRICK_YARD.half * 2], { c: 0.03 })
/** Whatever has been built since, and whatever that has driven off to. Asked by everything that wants to know what it is stood on. */
export const built = { near: (_: Vector3): readonly Solid[] => NOTHING }
const NOTHING: readonly Solid[] = []

const ground = yard.ground({ east: H, south: H, roof: HALL.crown, also: p => built.near(p) }), under = (x: number) => roofAt(x - SANDBOX.x) - 0.35
export const playYard = yard, sandboxSolids = ground.solids, sandboxFloor = ground.floor, sandboxDeck = ground.deck
/** The roof comes down to meet the walls, so how high it is depends where you ask */
export const sandboxContact: typeof ground.contact = point => point.y > under(point.x) - 0.12 ? new Vector3(0, -1, 0) : ground.contact(point)
export const collideSandbox: typeof ground.collide = (position, previous, velocity, height, radius) => { const top = under(position.x) - height; if (position.y > top) { position.y = top; velocity.y = Math.min(0, velocity.y) } return ground.collide(position, previous, velocity, height, radius) }
export const SANDBOX_SPAWNS = yard.spots([[0, 0, 28, 0], [-2.4, 0, 28.6, 0], [2.4, 0, 28.6, 0], [-4.8, 0, 29.4, 0], [4.8, 0, 29.4, 0], [0, 0, 30.6, 0], [-2.4, 0, 31, 0], [2.4, 0, 31, 0]])
/** Round the back of the lane, where nobody is throwing anything */
export const SANDBOX_BREAK = { at: [SANDBOX.x + 6.6, 0, SANDBOX.z - 33.3] as const, yaw: 0.5 }

// ---- What is switched on ------------------------------------------------------------------------------
/** What each lever in the place is set to, and when it was last moved. The same for everybody in it. */
export const levers = { on: { free: false, press: false, saws: false, fan: false, war: false, lane: true, hose: false } as Record<Switch, boolean>, since: { free: -1e9, press: -1e9, saws: -1e9, fan: -1e9, war: -1e9, lane: -1e9, hose: -1e9 } as Record<Switch, number>, revision: 0, listeners: new Set<() => void>(), subscribe(l: () => void) { levers.listeners.add(l); return () => { levers.listeners.delete(l) } } }
export function throwLever(which: Switch, on: boolean, now: number) { levers.on[which] = on; levers.since[which] = now; levers.revision++; levers.listeners.forEach(l => l()) }
export function resetLevers() { for (const which of Object.keys(levers.on) as Switch[]) { levers.on[which] = which === 'lane'; levers.since[which] = -1e9 } levers.revision++; levers.listeners.forEach(l => l()) }
/** What it does to all of that when the war comes over */
export const SIREN: Triple = [0.62, 0.3, 0.24]
export const sandboxLight = (x: number, y: number, z: number, out: Color) => { if (inWhite(x - SANDBOX.x, y, z - SANDBOX.z)) return out.setRGB(...WHITE_LIGHT); hallLight(yard, x - SANDBOX.x, y, z - SANDBOX.z, null, out); if (levers.on.war) { out.r *= SIREN[0]; out.g *= SIREN[1]; out.b *= SIREN[2] } return out }

export type Trap = 'press' | 'grinder' | 'saw'
/** Whatever has just got hold of something this wide and this tall, standing with its feet here */
export function trapAt(feet: { x: number; y: number; z: number }, wide: number, tall: number, now: number): Trap | null {
  const x = feet.x - SANDBOX.x, y = feet.y, z = feet.z - SANDBOX.z, since = now - levers.since.press
  if (since > PRESS_FALLS[0] && since < PRESS_FALLS[1] && Math.abs(x - PRESS.x) < PRESS.half + wide * 0.5 && Math.abs(z - PRESS.z) < PRESS.half + wide * 0.5 && PRESS.bed + pressAt(since) < y + tall && y < PRESS.high) return 'press'
  if (!levers.on.saws) return null
  if (Math.abs(x - GRINDER.x) < GRINDER.half && Math.abs(z - GRINDER.z) < GRINDER.half && y < GRINDER.rollers + 0.35) return 'grinder'
  for (let i = 0; i < SAWS.blades.length; i++) if (Math.abs(x - SAWS.blades[i].x) < wide + 0.06 && Math.hypot(z - sawAt(i, now), Math.max(0, y)) < SAWS.r + wide * 0.8) return 'saw'
  return null
}

/** What comes out for each button: where, and doing what */
export function makeThing(id: string, what: ThingKind, walks: ThingNews['walks'], random: () => number = Math.random): ThingNews {
  const a = random() * Math.PI * 2, r = Math.sqrt(random()) * (PAD.r - 0.8), tall = what === 'gordon' ? walks ? 1.1 : 1.3 : what === 'shell' ? 0.1 : what === 'boomer' || what === 'barrel' ? 0.46 : 0.7
  return { id, kind: what, at: [SANDBOX.x + PAD.x + Math.sin(a) * r, tall, SANDBOX.z + PAD.z + Math.cos(a) * r], turn: [0, Math.sin(a), 0, Math.cos(a)], going: [0, 0, 0], spin: [0, 0, 0], ...(what === 'gordon' && { colour: ['#7d8288', '#8a6f5c', '#5f7f8a', '#8a8258'][Math.floor(random() * 4)] }), ...(walks && { walks }) }
}
/** One that is already on its way down, out of whichever chute it was, and always the far side of the line */
export const incoming = (id: string, random: () => number = Math.random): ThingNews => { const [x, z] = CHUTES[Math.floor(random() * CHUTES.length)]; return { id, kind: 'shell', at: [SANDBOX.x + x + (random() - 0.5) * 0.3, roofAt(x) - 2.6, SANDBOX.z + z + (random() - 0.5) * 0.3], turn: [0, 0, 0, 1], going: [(random() - 0.5) * 5, -9, (random() - 0.5) * 5], spin: [0, 0, 0], live: true } }
export const LANE_GORDONS: ThingNews[] = LANE.z.map((z, i) => ({ id: `lane.${i}`, kind: 'gordon', at: [SANDBOX.x + LANE.x, 0.95, SANDBOX.z + z], turn: [0, 0, 0, 1], going: [0, 0, 0], spin: [0, 0, 0], colour: i ? '#c8553c' : '#d8a030', walks: 'lane' }))
