import type { Color } from 'three'
import { dice } from './cargoTextures'
import { barrel, INK, type Bay, type Pair, type SandPen, type V } from './sandKit'
import type { SandSign } from './sandSigns'
import type { Loft } from './hangings'
import { shaded, type Mood } from './yard'

/**
 * BAY 4, which is where the sandbox is. Two hundred feet of the same ship as the crew deck, with the same plates on the floor
 * and the same pipe along the wall, and a roof high enough to fire somebody across. Everything in this file is the building
 * and what people have dragged into it. What it does to them is in ./sandbox. All of it is measured from the middle of the floor.
 */
export const HALL = { /** Half of it, each way */ half: 34, /** Where the walls stop and the roof starts, and the top of the roof */ spring: 8, crown: 16.5, /** The paint across the floor. The same way as -z from it, anything goes. */ line: 9 } as const
const { half: H, spring: SPRING, crown: CROWN, line: LINE } = HALL
/** How high the roof is over a place. It is the same all the way along. */
export const roofAt = (x: number) => SPRING + (CROWN - SPRING) * Math.sqrt(Math.max(0, 1 - (x / H) ** 2))
export const RIBS: readonly number[] = [33, 25, 17, LINE, 1, -7, -15, -23, -31]
/** Panes in the west wall: how far along each is. The last has boards over it, and nobody has said why. */
export const PANES = { at: [21, 13, -3, -11] as const, half: 2.7, y: [3, 6.9] as Pair, boarded: 13 } as const
export const BAY_DOOR = { x: [-19, 3] as Pair, top: SPRING, /** Where it stuck */ gap: [-12.4, -5.2] as Pair } as const
/** Along the wall, over the line and down the far end */
export const WALK = { x: [31.7, 33.7] as Pair, y: 5.6, z: [-14, 17.1] as Pair } as const

export interface Sign { id: SandSign; at: V; yaw?: number; wide: number; tall: number; /** On the floor, the right way up for somebody walking the way `yaw` faces away from */ flat?: boolean; roll?: number }
export const SIGNS: Sign[] = []
const sign = (id: SandSign, at: V, wide: number, tall: number, yaw = 0, more: Pick<Sign, 'flat' | 'roll'> = {}) => { SIGNS.push({ id, at, wide, tall, yaw, ...more }) }
/** Where there is a bit of a glow in the air: round a lamp, mostly */
export const GLOWS: { at: V; size: number; colour: string; power: number }[] = []
/** Dishes on chains, pointing down. One of them has been out since it was put up. */
export const DISHES: readonly { at: V; warm: boolean; dead?: boolean }[] = [
  { at: [-23, 7.4, 24.5], warm: true }, { at: [-5.5, 8.6, 27.5], warm: true }, { at: [7.5, 8.4, 19.5], warm: true }, { at: [24.5, 8.8, 22.5], warm: true }, { at: [-9, 8.4, 14.5], warm: true },
  { at: [-25, 8.4, 1.5], warm: false }, { at: [-10, 9, -3], warm: false }, { at: [8, 9.4, 0.5], warm: false }, { at: [24, 8.8, -8], warm: false }, { at: [-24.5, 8.2, -12], warm: false }, { at: [14, 6.8, -22], warm: false }, { at: [-13.5, 9.4, -24], warm: false }, { at: [3, 9, -14], warm: false, dead: true }, { at: [24.5, 8.6, -27], warm: false },
]
const arc = (from: number, to: number, n: number, off = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = from + (to - from) * i / n, x = Math.cos(a), y = Math.sin(a), nx = -x / H, ny = -y / (CROWN - SPRING), l = Math.hypot(nx, ny), inward: V = [nx / l, ny / l, 0]; return { at: [x * H + inward[0] * off, SPRING + y * (CROWN - SPRING) + inward[1] * off, 0] as V, inward } })
const BRACE = [INK.steel, '#726c58'] as const

/** Floor, walls, roof and what holds it up */
export function shell(y: Bay) {
  y.cut(pen => {
    pen.stand(0, 0, 0)
    // Kept swept as far as the line. After that, nobody has bothered.
    pen.sheet('deck', [-H, 0, H], [H * 2, 0, 0], [0, 0, LINE - H], '#dcd0b4', undefined, 0.85); pen.sheet('deck', [-H, 0, LINE], [H * 2, 0, 0], [0, 0, -H - LINE], '#b9a78c', undefined, 0.85, [0, H - LINE])
    // Plates that were not the first ones there, and a drain or two
    for (const [x, z, w, d, tint] of [[-3, 24, 4, 2, '#7a7564'], [9, 27, 2, 4, '#6a5f4a'], [13, 15, 4, 4, '#6f6b5a'], [-13, 21, 2, 2, '#7a7564'], [-9, 5, 6, 2, '#5f5848'], [5, -9, 4, 2, '#6a5f4a'], [19, 1, 2, 4, '#5f5848'], [-3, -23, 4, 4, '#5a5445'], [23, -21, 4, 2, '#5f5848'], [-27, 27, 2, 2, '#6a5f4a']] as const) { pen.sheet('plate', [x - w / 2, 0.007, z + d / 2], [w, 0, 0], [0, 0, -d], tint, undefined, 1); for (const a of [-1, 1]) for (const b of [-1, 1]) pen.ball('worn', [0.05, 0.02, 0.05], [x + a * (w / 2 - 0.12), 0.008, z + b * (d / 2 - 0.12)], INK.black) }
    for (const [x, z] of [[4.4, 22.6], [-10, 11.8], [-2.2, -1.6], [11, -13]]) { pen.sheet('flat', [x - 0.55, 0.008, z + 0.55], [1.1, 0, 0], [0, 0, -1.1], '#0b0b08'); for (let i = 0; i < 9; i++) pen.bevel('worn', [0.05, 0.03, 1.12], [x - 0.52 + i * 0.13, 0.014, z], INK.steel, 0.008); for (const s of [-1, 1]) pen.bevel('worn', [1.22, 0.035, 0.07], [x, 0.015, z + s * 0.56], INK.dark, 0.01).bevel('worn', [0.07, 0.035, 1.22], [x + s * 0.58, 0.015, z], INK.dark, 0.01) }
    // The way from the hatch, as painted, and as much of it as is left
    const r = dice(29); for (const x of [-3.6, 3.6]) for (let z = H - 1; z > LINE + 1.4; z -= 0.62) if (r() < 0.8) pen.sheet('worn', [x - 0.06, 0.006, z], [0.12, 0, 0], [0, 0, -0.34 - r() * 0.14], INK.yellow)
    // The roof, in one sweep from wall to wall
    const over = arc(Math.PI, 0, 30), rows = Array.from({ length: 18 }, (_, j) => -H + j * 4); let run = 0; const far = over.map((p, i) => { if (i) run += Math.hypot(p.at[0] - over[i - 1].at[0], p.at[1] - over[i - 1].at[1]); return run }); pen.drape('over', '#d2c6a8', rows.map(z => over.map(({ at }): V => [at[0], at[1], z])), rows.map(() => over.map(p => p.inward)), (j, i) => [rows[j], far[i]])
    // Both ends of it: square up to where the walls stop, then whatever is left over
    const across = (z: number, a: number, b: number) => { if (z < 0) pen.sheet('wall', [a, 0, z], [b - a, 0, 0], [0, SPRING, 0], '#e2c69a', undefined, 1.1, [a, 0]); else pen.sheet('wall', [b, 0, z], [a - b, 0, 0], [0, SPRING, 0], '#e2c69a', undefined, 1.1, [-b, 0]) }
    across(H, -H, H); across(-H, -H, BAY_DOOR.x[0]); across(-H, BAY_DOOR.x[1], H)
    for (const z of [-H, H]) { const cols = Array.from({ length: 41 }, (_, i) => -H + i * H / 20), out: V = [0, 0, -Math.sign(z)]; pen.drape('wall', '#c9b088', [0, 0.33, 0.67, 1].map(t => cols.map((x): V => [x, SPRING + (roofAt(x) - SPRING) * t, z])), [0, 1, 2, 3].map(() => cols.map(() => out)), (j, i) => [cols[i], (roofAt(cols[i]) - SPRING) * j / 3]) }
    // The long ones. The west has windows in it.
    const long = (side: number, a: number, b: number, low: number, top: number) => { if (b - a < 0.01) return; if (side < 0) pen.sheet('wall', [-H, low, b], [0, 0, a - b], [0, top - low, 0], '#e2c69a', undefined, 1.1, [-b, low]); else pen.sheet('wall', [H, low, a], [0, 0, b - a], [0, top - low, 0], '#e2c69a', undefined, 1.1, [a, low]) }
    long(1, -H, H, 0, SPRING); let at = -H; for (const z of [...PANES.at].sort((a, b) => a - b)) { long(-1, at, z - PANES.half, 0, SPRING); long(-1, z - PANES.half, z + PANES.half, 0, PANES.y[0]); long(-1, z - PANES.half, z + PANES.half, PANES.y[1], SPRING); at = z + PANES.half } long(-1, at, H, 0, SPRING)
  })
  for (const z of RIBS) for (const s of [-1, 1]) y.block([s * (H - 0.2), 0, z], [0.44, SPRING, 0.46])
  y.cut(pen => {
    pen.stand(0, 0, 0)
    for (const z of RIBS) {
      const mark = z === LINE, foot = (s: number) => [0, 2.2, SPRING].map(h => ({ at: [s * H, h, 0] as V, inward: [-s, 0, 0] as V })), whole = [...foot(-1), ...arc(Math.PI, 0, 26).slice(1, -1), ...foot(1).reverse()]
      pen.girder(mark ? 'hazard' : 'worn', mark ? '#d8c9a0' : INK.dark, whole, z, 0.44, 0.34)
      // A second one inside it, and something to keep the two apart
      const inner = arc(Math.PI * 0.955, Math.PI * 0.045, 22, 1.25), outer = arc(Math.PI * 0.955, Math.PI * 0.045, 22, 0.3); pen.girder('worn', mark ? INK.yellow : BRACE[1], inner, z, 0.26, 0.16)
      for (let i = 0; i < 22; i++) { const [a, b] = i % 2 ? [inner[i], outer[i + 1]] : [outer[i], inner[i + 1]]; pen.pipe('worn', [[a.at[0], a.at[1], z], [b.at[0], b.at[1], z]], 0.055, INK.dark, 4) }
      for (const s of [-1, 1]) { pen.bevel('worn', [0.5, 0.5, 0.7], [s * (H - 0.28), 0.25, z], INK.dark, 0.08).bevel('worn', [0.62, 0.62, 0.62], [s * (H - 0.34), SPRING - 0.1, z], INK.rust, 0.14); if (!mark) pen.bevel('worn', [0.4, 0.5, 0.52], [s * (H - 0.2), 1.75, z], INK.yellow, 0.04) }
    }
    // Purlins, and what has been hung off them since
    for (const a of [0.2, 0.33, 0.45, 0.58, 0.7, 0.83]) { const [{ at: [x, h] }] = arc(Math.PI * a, 0, 1, 0.36); pen.pipe('worn', [[x, h, -H], [x, h, H]], 0.07, INK.dark, 5) }
    const duct = (x: number, r: number, tint: string, from: number, to: number) => { const h = roofAt(x) - 1.9 - r; pen.pipe('worn', [[x, h, from], [x, h, to]], r, tint, 12); for (let z = Math.min(from, to) + 1.4; z < Math.max(from, to); z += 3.2) pen.turned('worn', [[r, 0], [r + 0.07, 0.03], [r + 0.07, 0.13], [r, 0.16]], [x, h, z], INK.dark, 12, [Math.PI / 2, 0, 0]); for (const z of RIBS) if (z > Math.min(from, to) && z < Math.max(from, to)) for (const s of [-1, 1]) pen.pipe('worn', [[x + s * r, h, z], [x + s * r, h + r + 1, z]], 0.025, INK.black, 4) }
    duct(-15, 0.72, '#8d8872', H, -H); duct(17.5, 0.44, '#7c6a4e', H, -6)
    // Where the smaller one gives up on the roof and goes down the wall
    const h = roofAt(17.5) - 2.34; pen.pipe('worn', [[17.5, h, -5.5], [17.5, h, -8.6], [33.2, 9, -8.6], [33.2, 0, -8.6]], 0.44, '#7c6a4e', 10, 1.5)
    for (const [x, z, X, Z, sag] of [[-27, 25, -15, 17, 1.4], [-15, 1, 5, -7, 2.2], [5, 17, 20, 25, 1.6], [11, -15, 25, -7, 1.9], [-27, -15, -15, -23, 1.2]]) pen.slack([x, roofAt(x) - 1.2, z], [X, roofAt(X) - 1.2, Z], sag, 0.035, INK.black)
    // The pipe that runs round the crew deck comes through the wall and runs round here as well
    for (const [r, h, tint, off] of [[0.1, 1.18, INK.rust, 0.34], [0.06, 0.93, INK.steel, 0.32]] as const) { const e = H - off; pen.pipe('worn', [[-3.2, h, e], [-e, h, e], [-e, h, -e], [BAY_DOOR.x[0] - 0.6, h, -e]], r, tint, 7, 0.5).pipe('worn', [[3.2, h, e], [e, h, e], [e, h, -e], [BAY_DOOR.x[1] + 0.6, h, -e]], r, tint, 7, 0.5) }
    for (let z = -31; z < 33; z += 2.9) for (const s of [-1, 1]) pen.bevel('worn', [0.2, 0.44, 0.1], [s * (H - 0.26), 1.06, z], INK.dark, 0.03)
    // Windows: a frame, a gasket, and a bar up the middle
    for (const z of PANES.at) {
      const [a, b] = PANES.y, w = PANES.half, x = -H + 0.05, loop = (g: number): V[] => [[x, a - g, z], [x, a - g, z + w + g], [x, b + g, z + w + g], [x, b + g, z - w - g], [x, a - g, z - w - g], [x, a - g, z]]; pen.pipe('worn', loop(0.02), 0.2, INK.steel, 7, 0.55).pipe('worn', loop(-0.17), 0.07, INK.black, 5, 0.5).pipe('worn', [[x, a, z], [x, b, z]], 0.07, INK.steel, 6)
      if (z === PANES.boarded) for (const [h, tilt] of [[3.7, 0.05], [4.6, -0.07], [5.4, 0.03], [6.3, 0.1]]) pen.bevel('planks', [0.08, 0.5, 5.9], [-H + 0.28, h, z], '#9a7f58', 0.02, [tilt, 0, 0])
      for (let k = 0; k < 4; k++) pen.ball('worn', [0.05, 0.05, 0.05], [-H + 0.2, k % 2 ? a - 0.12 : b + 0.12, z + (k < 2 ? -1.4 : 1.4)], INK.black)
    }
    // Lamps
    for (const { at: [x, h, z], warm, dead } of DISHES) {
      pen.turned('worn', [[0.66, -0.06], [0.62, 0.02], [0.2, 0.2], [0.16, 0.34], [0.1, 0.42]], [x, h, z], warm ? INK.moss : INK.dark, 12).turned('worn', [[0, 0.17], [0.18, 0.16], [0.58, -0.04]], [x, h, z], dead ? '#3a382f' : '#e8dcb8', 12); pen.pipe('worn', [[x, h + 0.4, z], [x, roofAt(x) - 0.4, z]], 0.022, INK.black, 4)
      if (!dead) pen.ball('glow', [0.15, 0.17, 0.15], [x, h + 0.02, z], warm ? '#ffd48a' : '#ffe9c4', 1)
    }
  })
  for (const { at, warm, dead } of DISHES) if (!dead) { y.lamp(at, warm ? [1.5, 0.98, 0.5] : [1.75, 1.38, 0.92], warm ? 18 : 17.5); GLOWS.push({ at: [at[0], at[1] - 0.1, at[2]], size: 2.6, colour: warm ? '#ffc27a' : '#ffdcae', power: 0.3 }) }
  doors(y)
}
/** The one to the crew deck, and the one to outside */
function doors(y: Bay) {
  const [X0, X1] = BAY_DOOR.x, [G0, G1] = BAY_DOOR.gap, T = BAY_DOOR.top, z = -H + 0.3
  y.cut(pen => {
    pen.stand(0, 0, z)
    // Two leaves, corrugated, on rollers. The left one is not as far along as the right one thinks.
    for (const [a, b, lean] of [[X0 - 0.4, G0, 0.012], [G1, X1 + 0.4, 0]] as const) {
      const n = Math.round((b - a) / 0.62), w = (b - a) / n, edge = a < G0 ? b : a; pen.sheet('worn', [a, 0.1, 0], [b - a, 0, 0], [0, T, 0], '#5c5642', undefined, 1.2); for (let i = 0; i < n; i++) pen.pipe('worn', [[a + w * (i + 0.5), 0.35, 0], [a + w * (i + 0.5) + lean * 8, T - 0.2, 0]], 0.21, i % 5 === 2 ? '#8a6c2e' : '#6b6450', 6)
      for (const h of [1.4, 4.1, 6.8]) pen.bevel('worn', [b - a, 0.34, 0.16], [(a + b) / 2, h, 0.2], INK.dark, 0.05); pen.bevel('hazard', [0.5, T - 0.1, 0.5], [edge + (a < G0 ? -0.2 : 0.2), T / 2, 0.06], '#cdbd92', 0.12); pen.bevel('worn', [0.36, 1.3, 0.2], [edge + (a < G0 ? -0.9 : 0.9), 1.9, 0.26], INK.yellow, 0.06)
    }
    pen.pipe('worn', [[X0 - 0.5, T + 0.12, 0.25], [X1 + 0.5, T + 0.12, 0.25]], 0.17, INK.steel, 8); for (let x = X0; x < X1; x += 1.7) pen.turned('worn', [[0.16, 0], [0.19, 0.05], [0.16, 0.1], [0, 0.1]], [x, T - 0.05, 0.28], INK.dark, 8, [Math.PI / 2, 0, 0])
    pen.bevel('hazard', [X1 - X0 + 1.4, 0.16, 0.9], [(X0 + X1) / 2, 0.06, 0.3], '#b8a67e', 0.06); for (const x of [X0 - 0.45, X1 + 0.45]) pen.bevel('worn', [0.7, T + 0.6, 0.6], [x, T / 2 + 0.3, 0], INK.dark, 0.12)
    // What has been welded across the gap since
    for (const h of [0.6, 2.3, 4.2, 6.1]) pen.pipe('worn', [[G0 - 0.2, h, 0.16], [G1 + 0.2, h + 0.1, 0.16]], 0.09, INK.rust, 6); for (const t of [0.25, 0.5, 0.75]) pen.pipe('worn', [[G0 + (G1 - G0) * t, 0, 0.1], [G0 + (G1 - G0) * t, T, 0.1]], 0.07, INK.steel, 6)
    for (const [x, h, s] of [[G0 + 1.1, 3, 0.5], [G1 - 1.6, 5.2, -0.4]]) pen.bevel('rust', [2.2, 0.8, 0.07], [x, h, 0.24], '#a2795a', 0.02, [0, 0, s * 0.3])
    // Home
    pen.stand(0, 0, H - 0.14, Math.PI).bevel('worn', [4.3, 5.3, 0.24], [0, 2.65, 0], '#5a553f', 0.1); for (const x of [-1.85, 1.85]) pen.bevel('hazard', [0.36, 5.3, 0.26], [x, 2.65, 0.14], '#cdbd92', 0.08); pen.bevel('worn', [0.06, 4.7, 0.05], [0, 2.45, 0.13], INK.black, 0.01).bevel('worn', [4.5, 0.5, 0.42], [0, 5.35, 0.12], INK.dark, 0.12)
    pen.pipe('worn', Array.from({ length: 17 }, (_, i): V => [Math.cos(i / 8 * Math.PI) * 0.46, 1.75 + Math.sin(i / 8 * Math.PI) * 0.46, 0.38]), 0.045, INK.yellow, 6, 0); for (const a of [0.4, 2.5, 4.6]) pen.pipe('worn', [[0, 1.75, 0.32], [Math.cos(a) * 0.46, 1.75 + Math.sin(a) * 0.46, 0.38]], 0.032, INK.yellow, 5); pen.turned('worn', [[0.14, 0], [0.12, 0.2], [0, 0.22]], [0, 1.75, 0.16], INK.steel, 8, [Math.PI / 2, 0, 0])
  })
  sign('crew', [0, 6.05, H - 0.09], 5.4, 0.9, Math.PI); sign('stuck', [G1 + 2.6, 2.7, -H + 0.86], 1.7, 1.06, 0, { roll: -0.03 }); sign('bay', [15, 6.1, -H + 0.04], 8, 2); sign('bay', [H - 0.04, 6.4, 25], 8, 2, -Math.PI / 2)
}

/** Paint, and something overhead for anybody not looking at their feet */
export function line(y: Bay) {
  const z = LINE, at = 6.35, top = 7.35
  for (const x of [-13.5, 13.5]) { y.solid({ x, z, hx: 0.17, hz: 0.17, bottom: 0, top, round: true }); y.drum('worn', INK.dark, [x, 0, z], [[0.42, 0], [0.42, 0.1], [0.3, 0.2], [0.24, 0.55], [0.17, 0.6]], 10, true) }
  y.cut(pen => {
    pen.stand(0, 0, z)
    for (const x of [-13.5, 13.5]) { pen.rod('hazard', [x, 0.5, 0], [x, 2.6, 0], 0.17, '#d8c9a0', 10, 0.17, false).rod('worn', [x, 2.6, 0], [x, top, 0], 0.15, INK.dark, 8, 0.15, false); for (const s of [-1, 1]) pen.pipe('worn', [[x, at - 0.9, 0], [x + s * 1.3, at + 0.05, 0]], 0.06, INK.dark, 5); pen.turned('worn', [[0.15, 0], [0.16, 0.05], [0, 0.06]], [x, 2.92, 0.16], INK.black, 8, [Math.PI / 2, 0, 0]).ball('glow', [0.1, 0.1, 0.07], [x, 2.92, 0.24], '#ff5a2c', 1).ball('glow', [0.1, 0.1, 0.07], [x, 2.92, -0.24], '#7fae62', 1) }
    // Two chords, a lot of bracing, and hangers up to the ribs
    for (const h of [at, top]) for (const s of [-0.22, 0.22]) pen.pipe('worn', [[-H + 0.4, h, s], [H - 0.4, h, s]], 0.065, INK.yellow, 6); for (let i = 0; i < 50; i++) { const x = -H + 0.8 + i * 1.32; pen.pipe('worn', [[x, i % 2 ? at : top, i % 4 < 2 ? 0.2 : -0.2], [x + 1.32, i % 2 ? top : at, i % 4 < 2 ? 0.2 : -0.2]], 0.034, BRACE[i % 2], 4) } for (const x of [-22, -7.5, 7.5, 22]) pen.pipe('worn', [[x, top, 0], [x * 0.94, roofAt(x) - 1.4, 0]], 0.03, INK.black, 4)
    // Three plates on it, not quite level, and a lamp over each to read them by
    for (const [x, w, h, roll] of [[0, 15.4, 2.05, 0], [-23.6, 7.4, 1.2, 0.014], [23, 7.4, 1.2, -0.018]]) {
      pen.bevel('worn', [w, h, 0.12], [x, at - 0.35, 0], '#d3a83a', 0.05, [0, 0, roll]); for (const e of [-1, 1]) pen.bevel('hazard', [0.62, h, 0.14], [x + e * (w / 2 - 0.3), at - 0.35 + e * roll * w / 2, 0], '#e0cf9e', 0.04, [0, 0, roll]); for (const e of [-1, 1]) pen.bevel('worn', [0.12, h + 0.4, 0.2], [x + e * (w / 2 - 1), at - 0.1, 0], INK.dark, 0.03)
      for (const e of w > 9 ? [-1.6, 0, 1.6] : [0]) for (const s of [-1, 1]) { const X = x + e * 3; pen.pipe('worn', [[X, top, s * 0.2], [X, top + 0.25, s * 0.55], [X, at + 0.95, s * 0.95]], 0.03, INK.black, 5, 0.2).turned('worn', [[0.17, 0], [0.05, 0.16]], [X, at + 0.85, s * 0.96], INK.dark, 8, [s * -0.6, 0, 0]).ball('glow', [0.07, 0.07, 0.07], [X, at + 0.86, s * 0.94], '#ffe2a8') }
    }
  })
  for (const s of [-1, 1]) { for (const x of [-5, 0, 5]) y.lamp([x, at + 0.5, z + s * 1.7], [2.3, 1.9, 1.3], 5.5); for (const x of [-23.6, 23]) y.lamp([x, at + 0.5, z + s * 1.7], [2.2, 1.8, 1.2], 5.5); for (const x of [-13.5, 13.5]) { y.lamp([x, 2.92, z + s * 0.5], s > 0 ? [1.5, 0.34, 0.1] : [0.3, 0.8, 0.25], 4.5); GLOWS.push({ at: [x, 2.92, z + s * 0.26], size: 1.1, colour: s > 0 ? '#ff5a2c' : '#8fce6a', power: 0.5 }) } }
  sign('die', [0, at - 0.35, z + 0.072], 13, 1.8); sign('live', [0, at - 0.35, z - 0.072], 13, 1.8, Math.PI)
  for (const [x, roll] of [[-23.6, 0.014], [23, -0.018]]) { sign('warned', [x, at - 0.35, z + 0.072], 5, 0.95, 0, { roll }); sign('home', [x, at - 0.35, z - 0.072], 5, 0.95, Math.PI, { roll: -roll }) }
  for (const x of [-21, -7.2, 7.2, 21]) { sign('floorDie', [x, 0.016, z - 1.75], 5.2, 1.3, 0, { flat: true }); sign('floorSafe', [x, 0.016, z + 1.75], 5.2, 1.3, Math.PI, { flat: true }) }
}

// ---- The end that is lived in ------------------------------------------------------------------------
/** Somebody's sofa, facing the line, so they can watch */
export function lounge(y: Bay) {
  const X = -24.4, SEAT = '#9a7436', DARKER = '#80602c', MUD = '#74402e', r = dice(61), GREENS = ['#5f7a3c', '#4c6a34', '#7c8a44'], pot = (x: number, z: number, k: number, tint: string, n: number, long: number) => { y.drum('worn', tint, [x, 0, z], [[0.2 * k, 0], [0.24 * k, 0.05], [0.32 * k, 0.5 * k], [0.36 * k, 0.52 * k], [0.36 * k, 0.6 * k], [0.3 * k, 0.6 * k], [0.29 * k, 0.54 * k], [0, 0.55 * k]], 11).cut(pen => { pen.stand(x, 0.54 * k, z).leaves([0, 0, 0], n, long, 0.42, r, GREENS) }) }
  sign('rug', [X + 0.2, 0.018, 25.6], 6.4, 4.4, 0.05, { flat: true })
  // The long one
  y.block([X, 0, 29.4], [3.7, 0.46, 1.1]).block([X, 0.46, 29.86], [3.7, 0.56, 0.3]).cut(pen => {
    pen.stand(X, 0, 29.4, Math.PI).loaf('bags', [3.5, 0.3, 1.02], [0, 0.1, 0], DARKER, 0.1); for (const i of [-1, 0, 1]) pen.loaf('bags', [1.04, 0.22, 0.86], [i * 1.05, 0.33 + (i ? 0 : -0.03), 0.06], SEAT, 0.12, [0, i * 0.03, 0], 0.1).loaf('bags', [1.04, 0.24, 0.6], [i * 1.05, 0.52, -0.3], SEAT, 0.12, [-1.32, 0, i * 0.04], 0.11)
    pen.loaf('bags', [3.6, 0.95, 0.26], [0, 0.1, -0.5], DARKER, 0.12); for (const s of [-1, 1]) pen.loaf('bags', [0.3, 0.66, 1.06], [s * 1.74, 0.06, 0], DARKER, 0.14).turned('worn', [[0.05, 0], [0.035, 0.12]], [s * 1.6, 0, 0.4], INK.black, 6); pen.loaf('bags', [0.46, 0.16, 0.46], [-1.3, 0.56, -0.05], INK.red, 0.14, [-0.9, 0.3, 0.2], 0.08)
    // Thrown over one arm of it
    pen.drape('bags', '#5f6f6a', [[0.6, 0.735], [0.2, 0.745], [-0.35, 0.735]].map(([z, h]) => [[1.4, 0.42, z], [1.56, h, z], [1.92, h, z], [1.93, 0.28 + z * 0.12, z]] as V[]), [0, 1, 2].map(() => [[-1, 0.2, 0], [-0.4, 1, 0], [0.4, 1, 0], [1, 0.1, 0]] as V[]), (j, i) => [i * 0.4, j * 0.5])
  })
  // One for whoever got here first
  y.block([-29.6, 0, 25.2], [1.05, 0.46, 1.1], { yaw: 0.2 }).cut(pen => { pen.stand(-29.6, 0, 25.2, Math.PI / 2 + 0.2).loaf('bags', [1.05, 0.32, 0.95], [0, 0.09, 0], '#5c3226', 0.12).loaf('bags', [0.7, 0.2, 0.75], [0, 0.36, 0.08], MUD, 0.12).loaf('bags', [1, 1.02, 0.26], [0, 0.1, -0.44], MUD, 0.14, [-0.12, 0, 0]); for (const s of [-1, 1]) pen.loaf('bags', [0.22, 0.62, 0.95], [s * 0.47, 0.08, 0], '#5c3226', 0.1) })
  y.cut(pen => { pen.stand(-19.7, 0, 25.4).turned('bags', [[0.5, 0], [0.68, 0.12], [0.72, 0.28], [0.6, 0.46], [0.34, 0.56], [0, 0.5]], [0, 0, 0], '#59655a', 12, [0.07, 0.4, -0.05]) }).solid({ x: -19.7, z: 25.4, hx: 0.62, hz: 1, bottom: 0, top: 0.42, round: true })
  // A cable drum, on its side, which is all a table is
  y.drum('planks', '#c0b196', [X + 0.3, 0, 26.1], [[0.8, 0], [0.8, 0.07], [0.34, 0.07], [0.34, 0.42], [0.8, 0.42], [0.8, 0.5], [0, 0.5]], 16).cut(pen => {
    pen.stand(X + 0.3, 0.5, 26.1); for (const [x, z, tint] of [[0.3, 0.2, INK.bone], [-0.42, -0.1, INK.red], [0.1, -0.5, INK.slate]] as const) pen.turned('worn', [[0.05, 0], [0.055, 0.11], [0.045, 0.11], [0.04, 0.02], [0, 0.02]], [x, 0, z], tint, 8).pipe('worn', [[x + 0.05, 0.09, z], [x + 0.1, 0.08, z], [x + 0.1, 0.03, z], [x + 0.05, 0.02, z]], 0.01, tint, 4, 0.03)
    pen.turned('worn', [[0.1, 0], [0.12, 0.03], [0.1, 0.03], [0.09, 0.015], [0, 0.015]], [-0.1, 0, 0.35], INK.steel, 9); for (let i = 0; i < 7; i++) pen.bevel('worn', [0.09, 0.004, 0.13], [-0.24 + i * 0.05 + r() * 0.05, 0.004 + i * 0.002, -0.05 + r() * 0.2], i % 3 ? '#d9d0b8' : '#b9b096', 0.001, [0, r() * 3, 0])
  })
  // Light to read by. Nobody reads.
  const lamp: V = [-27.6, 0, 30.4]; y.drum('worn', INK.black, lamp, [[0.24, 0], [0.24, 0.04], [0.05, 0.08]], 10, true).cut(pen => { pen.stand(...lamp).pipe('worn', [[0, 0.04, 0], [0, 2.1, 0], [0.75, 2.25, -0.35], [0.85, 1.95, -0.4]], 0.022, INK.yellow, 6, 0.35).turned('bags', [[0.31, -0.12], [0.17, 0.2]], [0.85, 1.85, -0.4], '#d2a45c', 10).turned('glow', [[0.165, 0.19], [0.3, -0.115]], [0.85, 1.85, -0.4], '#7a4a1e', 10).ball('glow', [0.07, 0.09, 0.07], [0.85, 1.84, -0.4], '#ffd694', 1) })
  y.lamp([-26.75, 1.8, 30], [2.1, 1.2, 0.5], 7); GLOWS.push({ at: [-26.75, 1.82, 30], size: 1.6, colour: '#ffb465', power: 0.5 })
  // Along the back wall: something cold, something to read, and something growing
  y.block([-32.5, 0, 31.6], [1, 1.9, 1]).cut(pen => { pen.stand(-32.5, 0, 31.6, Math.PI / 2).loaf('worn', [0.96, 1.84, 0.9], [0, 0.06, 0], '#a9ab93', 0.2, [0, 0, 0], 0.2).bevel('worn', [0.86, 0.02, 0.02], [0, 1.28, 0.45], INK.black, 0.004).pipe('worn', [[-0.34, 1.02, 0.44], [-0.34, 1.02, 0.54], [-0.34, 0.72, 0.54], [-0.34, 0.72, 0.44]], 0.02, INK.steel, 5, 0.04); for (const [x, h, tint] of [[0.1, 1.5, INK.red], [0.24, 1.42, INK.yellow], [-0.05, 1, INK.bone]] as const) pen.bevel('worn', [0.09, 0.09, 0.02], [x, h, 0.455], tint, 0.006, [0, 0, x]) }); sign('fridge', [-32.02, 1.5, 31.5], 0.4, 0.3, Math.PI / 2, { roll: 0.1 })
  y.block([-29.4, 0, 33.3], [2.5, 2.1, 0.5]).cut(pen => {
    pen.stand(-29.4, 0, 33.3, Math.PI); for (const s of [-1, 0, 1]) pen.pipe('worn', [[s * 1.2, 0, 0.18], [s * 1.2, 2.1, 0.18]], 0.025, INK.black, 5).pipe('worn', [[s * 1.2, 0, -0.2], [s * 1.2, 2.1, -0.2]], 0.025, INK.black, 5); for (const h of [0.3, 0.88, 1.46, 2.06]) pen.bevel('planks', [2.5, 0.05, 0.48], [0, h, 0], '#a89a80', 0.012)
    for (const h of [0.33, 0.91, 1.49]) for (let x = -1.08; x < 1.05;) { const k = r(); if (k < 0.55) { const n = 2 + Math.floor(r() * 5); for (let i = 0; i < n && x < 1.1; i++) { const w = 0.035 + r() * 0.04, tall = 0.24 + r() * 0.14; pen.bevel('worn', [w, tall, 0.24], [x + w / 2, h + tall / 2, 0.02], [INK.red, INK.slate, INK.olive, INK.bone, '#8a6a34'][Math.floor(r() * 5)], 0.006, [0, 0, i === n - 1 ? 0.16 : 0]); x += w + 0.006 } x += 0.1 } else if (k < 0.8) { const q = 0.07 + r() * 0.04; pen.turned('worn', [[q, 0], [q, 0.2], [q * 0.7, 0.24], [q * 0.7, 0.28], [0, 0.28]], [x + q, h, 0.02], ['#7d8a78', '#9a6a44', INK.steel][Math.floor(r() * 3)], 8); x += q * 2 + 0.08 } else { const w = 0.26 + r() * 0.12; pen.loaf('worn', [w, 0.22, 0.3], [x + w / 2, h, 0], [INK.rust, '#6d6a52'][Math.floor(r() * 2)], 0.03); x += w + 0.08 } }
    // The wireless
    pen.loaf('worn', [0.56, 0.34, 0.24], [-0.5, 2.09, 0], '#6a3b28', 0.08).turned('worn', [[0.1, 0], [0.11, 0.02], [0, 0.03]], [-0.62, 2.27, 0.12], INK.bone, 10, [Math.PI / 2, 0, 0]).ball('glow', [0.05, 0.03, 0.012], [-0.38, 2.32, 0.13], '#ffb84e').pipe('worn', [[-0.3, 2.42, 0], [-0.06, 2.95, -0.05]], 0.006, INK.steel, 3).leaves([0.7, 2.1, 0], 11, 0.5, 0.95, r, GREENS)
  })
  pot(-32.7, 28.4, 1.05, '#8a5138', 15, 1.25); pot(-19.3, 32.6, 1.25, '#6d6a52', 17, 1.6); pot(-32.7, 17.8, 0.85, INK.slate, 11, 0.9)
  // Between two posts that were holding something else up
  for (const x of [-20.9, -16.9]) y.post('worn', INK.dark, [x, 0, 19.6], 0.09, 2.5, 8); y.cut(pen => {
    const n = 9, ring = (t: number, deep: number): V => [-20.7 + 3.6 * t, 1.75 - Math.sin(t * Math.PI) * deep, 19.6], rows = Array.from({ length: n + 1 }, (_, i) => { const t = 0.12 + 0.76 * i / n, w = 0.52 * Math.sin(Math.PI * (0.12 + 0.76 * i / n)) ** 0.6, [x, h] = ring(t, 1.02); return [-1, -0.5, 0, 0.5, 1].map((s): V => [x, h + s * s * 0.3, 19.6 + s * w]) }); pen.stand(0, 0, 0); for (const f of [1, -1]) pen.drape('bags', f > 0 ? '#a99567' : '#8d7a52', rows, rows.map(row => row.map((): V => [0, f, 0])), (j, i) => [j * 0.4, i * 0.3])
    for (const [end, row] of [[[-20.86, 1.95, 19.6], rows[0]], [[-16.94, 1.95, 19.6], rows[n]]] as const) for (const p of row) pen.pipe('worn', [end, p], 0.008, INK.bone, 3)
  })
  // Little ones, on a wire somebody ran without asking
  const run: V[] = [[-33.5, 4.3, 25.3], [-28.5, 3.5, 21.2], [-20.9, 2.5, 19.6]]; y.cut(pen => { pen.stand(0, 0, 0); run.slice(1).forEach((b, k) => { const a = run[k]; pen.slack(a, b, 0.35, 0.012, INK.black, 8, 3); for (let i = 1; i < 8; i++) { const t = i / 8; pen.ball('glow', [0.045, 0.06, 0.045], [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.35 * 4 * t * (1 - t) - 0.06, a[2] + (b[2] - a[2]) * t], ['#ffcf7a', '#ffb35c', '#ffe0a0'][i % 3]) } }) }); y.lamp([-28.5, 3.2, 21.6], [0.7, 0.42, 0.18], 6); y.lamp([-22.5, 2.5, 20], [0.6, 0.36, 0.15], 5)
  // ---- Along from there: lockers, the board, and somewhere to mend things
  for (let i = 0; i < 6; i++) { const x = -14.6 + i * 0.68, open = i === 3; y.cut(pen => { pen.stand(x, 0, 33.42, Math.PI).bevel('worn', [0.64, 2.05, 0.56], [0, 1.1, 0], [INK.moss, '#565b46', INK.moss, INK.olive, INK.rust, '#565b46'][i], 0.03); if (open) pen.bevel('flat', [0.54, 1.86, 0.02], [0, 1.1, 0.281], '#0f0f0c', 0.002).bevel('worn', [0.03, 1.9, 0.56], [0.3, 1.1, 0.54], INK.olive, 0.01, [0, 0.35, 0]).loaf('bags', [0.3, 0.7, 0.1], [-0.05, 0.9, 0.3], '#7a6a44', 0.05); else { for (const h of [1.72, 1.79, 1.86]) pen.bevel('flat', [0.34, 0.025, 0.01], [0, h, 0.282], '#12120e', 0.001); pen.bevel('worn', [0.04, 0.16, 0.05], [-0.22, 1.1, 0.3], INK.steel, 0.01) } }) } y.block([-12.9, 0, 33.42], [4.1, 2.1, 0.58])
  y.cut(pen => { pen.stand(-12.2, 2.12, 33.42, Math.PI).loaf('bags', [0.8, 0.34, 0.46], [0.4, 0, 0], '#6d6746', 0.14).turned('worn', barrel(0.16, 0.3), [-0.5, 0, 0], INK.red, 10).stand(-6.9, 2.35, 33.86, Math.PI).bevel('planks', [3.9, 1.9, 0.08], [0, 0, 0], '#a59680', 0.02); for (const h of [-0.97, 0.97]) pen.bevel('worn', [4.05, 0.1, 0.14], [0, h, 0.02], INK.dark, 0.03); for (const x of [-1.97, 1.97]) pen.bevel('worn', [0.1, 2.02, 0.14], [x, 0, 0.02], INK.dark, 0.03) })
  sign('days', [-5.7, 2.5, 33.8], 1.3, 0.98, Math.PI, { roll: 0.02 }); sign('rules', [-7.35, 2.42, 33.8], 1.05, 1.4, Math.PI, { roll: -0.03 }); sign('bob', [-8.3, 2.3, 33.8], 0.62, 0.83, Math.PI, { roll: 0.07 }); y.lamp([-7, 3.6, 32.4], [1.2, 0.8, 0.4], 4.5); y.cut(pen => { pen.stand(-6.9, 3.7, 33.8, Math.PI).pipe('worn', [[0, 0.1, 0], [0, 0.2, 0.5], [0, 0.02, 0.8]], 0.03, INK.black, 5, 0.2).turned('worn', [[0.2, 0], [0.06, 0.14]], [0, -0.1, 0.82], INK.moss, 9, [-0.3, 0, 0]).ball('glow', [0.08, 0.08, 0.08], [0, -0.08, 0.83], '#ffdf9e') })
  y.bevel('planks', '#b5a68a', [11.5, 0.86, 33.1], [4.6, 0.09, 1.1], { c: 0.02 }).cut(pen => {
    pen.stand(11.5, 0, 33.1, Math.PI); for (const x of [-2.1, 0, 2.1]) for (const z of [-0.4, 0.4]) pen.pipe('worn', [[x, 0, z], [x, 0.86, z]], 0.04, INK.dark, 6); pen.bevel('worn', [4.3, 0.04, 0.9], [0, 0.22, 0], INK.dark, 0.01).bevel('planks', [4.4, 1.5, 0.05], [0, 1.95, -0.7], '#988a74', 0.01)
    for (let i = 0; i < 9; i++) { const x = -1.9 + i * 0.47, long = 0.3 + r() * 0.4; pen.pipe('worn', [[x, 2.45, -0.64], [x + (r() - 0.5) * 0.1, 2.45 - long, -0.63]], 0.018 + r() * 0.01, [INK.steel, INK.rust, INK.red][i % 3], 5); if (i % 3 === 0) pen.bevel('worn', [0.2, 0.09, 0.06], [x, 2.45, -0.62], INK.steel, 0.02); else if (i % 3 === 1) pen.turned('worn', [[0.03, 0], [0.09, 0.01], [0.09, 0.03], [0.03, 0.04]], [x, 2.47, -0.62], INK.steel, 8, [Math.PI / 2, 0, 0]) }
    // A vice, a kettle that has been mended more than once, and Bob's spare arm
    pen.bevel('worn', [0.2, 0.2, 0.3], [-1.6, 1, 0.3], INK.slate, 0.05).bevel('worn', [0.24, 0.16, 0.06], [-1.6, 1.12, 0.52], INK.steel, 0.02).pipe('worn', [[-1.6, 1.08, 0.5], [-1.6, 1.08, 0.72]], 0.02, INK.steel, 5).pipe('worn', [[-1.75, 1.08, 0.7], [-1.45, 1.08, 0.7]], 0.012, INK.steel, 4).turned('worn', [[0.13, 0], [0.15, 0.05], [0.12, 0.18], [0.05, 0.22], [0.02, 0.26], [0, 0.26]], [1.5, 0.95, 0], INK.steel, 10).pipe('worn', [[1.38, 1.1, 0], [1.4, 1.32, 0], [1.6, 1.32, 0], [1.62, 1.1, 0]], 0.012, INK.black, 4, 0.06).pipe('bags', [[-0.4, 1, 0.1], [0.05, 1.02, 0.3], [0.45, 0.98, 0.1]], 0.055, '#b59a66', 7, 0.2).ball('bags', [0.09, 0.07, 0.08], [0.52, 0.98, 0.06], '#a58a58', 1).loaf('worn', [0.62, 0.24, 0.3], [0.2, 0.24, 0.1], INK.red, 0.05)
  }); y.block([11.5, 0, 33.5], [4.6, 2.7, 0.3]); y.drum('worn', INK.rust, [10.4, 0, 31.9], [[0.24, 0], [0.22, 0.04], [0.05, 0.08], [0.05, 0.56], [0.2, 0.6], [0.2, 0.66], [0, 0.67]], 10)
  y.cut(pen => { pen.stand(11.5, 3.3, 33.8, Math.PI).pipe('worn', [[0, 0, 0], [0, 0.1, 0.6], [0, -0.12, 0.9]], 0.03, INK.black, 5, 0.2).turned('worn', [[0.24, 0], [0.06, 0.16]], [0, -0.26, 0.92], INK.dark, 9).ball('glow', [0.09, 0.09, 0.09], [0, -0.24, 0.92], '#ffdf9e') }); y.lamp([11.5, 2.95, 32.6], [1.7, 1.15, 0.6], 6); GLOWS.push({ at: [11.5, 3, 32.9], size: 1.2, colour: '#ffca84', power: 0.4 }, { at: [-6.9, 3.6, 32.95], size: 1, colour: '#ffca84', power: 0.35 })
  // Two big ones that used to change the air
  y.cut(pen => { for (const [x, turn] of [[-20.6, 0.3], [17.2, 0.9]]) { pen.stand(x, 6.3, 33.95, Math.PI).turned('worn', [[1.62, 0], [1.62, 0.16], [1.5, 0.26], [1.3, 0.24], [1.24, 0.1], [1.24, 0]], [0, 0, 0], INK.steel, 20, [Math.PI / 2, 0, 0]).turned('flat', [[1.26, 0.02], [0, 0.02]], [0, 0, 0], '#0c0b09', 16, [Math.PI / 2, 0, 0]).turned('worn', [[0.3, 0], [0.3, 0.18], [0.2, 0.26], [0, 0.27]], [0, 0, 0.02], INK.dark, 10, [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) { const a = turn + i / 6 * Math.PI * 2; pen.bevel('worn', [0.94, 0.42, 0.03], [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.12], i === 4 ? INK.rust : INK.olive, 0.01, [0.5, 0, a]) } for (const e of [-0.45, 0, 0.45]) pen.pipe('worn', [[-1.45, e, 0.27], [1.45, e, 0.27]], 0.02, INK.black, 4) } })
  // Freight that was only ever going to be here for a day
  for (const [x, z, w, h, tint, yaw, text] of [[-31.9, 14.2, 1.7, 1.15, INK.rust, 0.08, 'spares'], [-30, 13.3, 1.3, 0.9, '#6b5530', -0.25, null], [-31.7, 14.3, 1.2, 0.8, INK.olive, 0.3, null], [19.2, 31.6, 1.6, 1.2, '#6b5530', -0.12, 'bobs'], [21.1, 32.3, 1.2, 0.9, INK.rust, 0.3, null]] as const) crate(y, [x, z === 14.3 ? 1.15 : 0, z], w, h, tint, yaw, text)
}
/** The crew deck's own sort: banded, and stencilled with something that is not in it */
export function crate(y: Bay, [x, at, z]: V, w: number, h: number, tint: string, yaw: number, text: SandSign | null = null) {
  y.block([x, at, z], [w, h, w * 0.92], { yaw }).cut(pen => { pen.stand(x, at, z, yaw).bevel('worn', [w - 0.06, h - 0.06, w * 0.92 - 0.06], [0, h / 2, 0], tint, 0.05); for (const a of [-1, 1]) { for (const b of [-1, 1]) pen.bevel('worn', [0.14, h, 0.14], [a * (w / 2 - 0.07), h / 2, b * (w * 0.46 - 0.07)], INK.dark, 0.04); pen.bevel('worn', [w + 0.02, 0.1, w * 0.92 + 0.02], [0, h / 2 + a * (h / 2 - 0.05), 0], INK.dark, 0.03).pipe('worn', [[a * (w / 2), h * 0.42, -0.14], [a * (w / 2 + 0.07), h * 0.42, -0.12], [a * (w / 2 + 0.07), h * 0.42, 0.12], [a * (w / 2), h * 0.42, 0.14]], 0.014, INK.steel, 4, 0.03) } })
  if (text) sign(text, [x + Math.sin(yaw) * (w * 0.46 - 0.02), at + h / 2, z + Math.cos(yaw) * (w * 0.46 - 0.02)], w * 0.7, w * 0.35, yaw)
}

/** A gangway along the east wall, over the line, with stairs up to it from the dangerous end. The other end stops at a rail. */
export function gangway(y: Bay) {
  const [x0, x1] = WALK.x, [z0, z1] = WALK.z, mid = (x0 + x1) / 2, h = WALK.y
  for (let z = z0; z < z1 - 0.1; z += 4.4) { const end = Math.min(z1, z + 4.4); y.bevel('plate', '#7c7763', [mid, h - 0.12, (z + end) / 2], [x1 - x0, 0.12, end - z - 0.03], { c: 0.025 }) }
  y.cut(pen => {
    pen.stand(0, 0, 0); for (const x of [x0 + 0.05, x1 - 0.05]) pen.pipe('worn', [[x, h - 0.2, z0], [x, h - 0.2, z1]], 0.09, INK.dark, 6)
    for (const z of RIBS) if (z > z0 && z < z1) pen.pipe('worn', [[H - 0.4, h - 1.9, z], [x0 + 0.1, h - 0.25, z]], 0.07, INK.dark, 6).bevel('worn', [x1 - x0 + 0.3, 0.16, 0.16], [mid, h - 0.26, z], INK.dark, 0.03)
    for (const up of [0.5, 0.98]) pen.pipe('worn', [[x0 + 0.04, h + up, 16.4], [x0 + 0.04, h + up, z0], [x0 + 0.04, up, z0 - STAIR.n * STAIR.deep]], 0.035, INK.yellow, 6, 0.4); for (let z = 16.4; z > z0; z -= 2.2) pen.pipe('worn', [[x0 + 0.04, h - 0.1, z], [x0 + 0.04, h + 1, z]], 0.03, INK.yellow, 5)
    pen.bevel('hazard', [x1 - x0 + 0.04, 0.14, 1], [mid, h - 0.055, LINE], '#cdbd92', 0.02)
  }); y.solid({ x: x0 + 0.04, z: (z0 + 16.4) / 2, hx: 0.05, hz: (16.4 - z0) / 2, bottom: h, top: h + 1 }); y.cut(pen => { pen.stand(0, 0, 0); for (const up of [0.5, 0.98]) pen.pipe('worn', [[x0 + 0.04, h + up, 16.4], [x0 + 0.04, h + up, z1 - 0.05], [x1 - 0.05, h + up, z1 - 0.05]], 0.035, INK.yellow, 6, 0.2); for (const x of [x0 + 0.04, mid]) pen.pipe('worn', [[x, h - 0.1, z1 - 0.05], [x, h + 1, z1 - 0.05]], 0.03, INK.yellow, 5); for (const z of [z1 - 0.3, 10.5, 2]) pen.bevel('worn', [0.2, h - 0.2, 0.2], [x0 + 0.2, (h - 0.2) / 2, z], INK.dark, 0.03) }); y.solid({ x: mid, z: z1 - 0.05, hx: (x1 - x0) / 2, hz: 0.05, bottom: h, top: h + 1 })
  for (let i = 0; i < STAIR.n; i++) { const z = z0 - (i + 0.5) * STAIR.deep, top = h * (1 - (i + 1) / (STAIR.n + 1)); y.block([mid, Math.max(0, top - 0.5), z], [x1 - x0, Math.min(top, 0.5), STAIR.deep]).cut(pen => { pen.stand(mid, top - 0.04, z).bevel('plate', [x1 - x0 - 0.1, 0.07, STAIR.deep + 0.05], [0, 0, 0], '#7c7763', 0.015) }) }
  y.cut(pen => { pen.stand(0, 0, 0); for (const x of [x0 + 0.04, x1 - 0.04]) pen.pipe('worn', [[x, h - 0.3, z0 + 0.1], [x, -0.05, z0 - STAIR.n * STAIR.deep]], 0.1, INK.dark, 6) })
}
const STAIR = { n: 19, deep: 0.42 } as const

// ---- The other end -----------------------------------------------------------------------------------
/** Things to be behind, on the wrong side of the line, and what was here before anybody painted one */
export function wreckage(y: Bay) {
  // A lifeboat, which is why there was room for one more
  const [bx, bz, yaw] = [8.6, -5.4, 0.42]; y.block([bx, 0.3, bz], [6.4, 2.5, 2.5], { yaw }).cut(pen => {
    pen.stand(bx, 1.65, bz, yaw).turned('worn', [[0.5, -4], [0.9, -3.75], [1.28, -3.1], [1.42, -2.2], [1.45, 0.8], [1.36, 2], [1.02, 3.1], [0.5, 3.75], [0, 3.95]], [0, 0, 0], '#a39a7c', 16, [0, 0, -Math.PI / 2]).turned('worn', [[0.34, -4.3], [0.62, -4.36], [0.7, -4], [0.5, -3.9]], [0, 0, 0], INK.dark, 12, [0, 0, -Math.PI / 2]).turned('flat', [[0, -4.1], [0.5, -4.1]], [0, 0, 0], '#0d0d0a', 10, [0, 0, -Math.PI / 2])
    for (const x of [-2.3, -0.4, 1.5]) pen.turned('worn', [[1.4, -0.09], [1.52, -0.06], [1.52, 0.06], [1.4, 0.09]], [x, 0, 0], x < -1 ? INK.yellow : INK.rust, 16, [0, 0, -Math.PI / 2])
    // Portholes, a hatch, and somewhere it met something
    for (const s of [-1, 1]) for (const x of [0.2, 0.9, 2.2]) pen.turned('worn', [[0.2, 0], [0.24, 0.06], [0.17, 0.08], [0.16, 0.02], [0, 0.02]], [x, 0.42, s * (x > 2 ? 1.19 : 1.35)], INK.dark, 9, [s * (Math.PI / 2 - 0.3), 0, 0]); pen.bevel('worn', [1, 1.35, 0.12], [-1.3, -0.05, 1.43], '#8a7f62', 0.05).pipe('worn', [[-1.65, -0.1, 1.5], [-1.65, -0.1, 1.6], [-1.65, 0.3, 1.6], [-1.65, 0.3, 1.5]], 0.025, INK.yellow, 5, 0.05); for (const [x, h, z, t] of [[-0.9, 1.05, -0.95, 0.7], [1.1, 1.3, 0.5, -0.3]]) pen.bevel('rust', [0.9, 0.7, 0.05], [x, h, z], '#9a7050', 0.015, [z < 0 ? 0.85 : -1.2, 0, t])
    for (const x of [-2.2, 1.6]) { for (const s of [-1, 1]) pen.pipe('worn', [[x, -1.6, s * 1.5], [x, -0.75, s * 1.18], [x, -1.35, 0]], 0.09, INK.dark, 6, 0.2); pen.bevel('worn', [0.3, 0.16, 3.5], [x, -1.57, 0], INK.dark, 0.05) } for (const s of [-1, 1]) pen.drape('worn', INK.rust, [[[-3.6, 0, 0], [-2.2, 0, 0]], [[-4.2, s * 0.1, s * 2], [-3.4, s * 0.1, s * 2]]] as V[][], [[[0, 1, 0], [0, 1, 0]], [[0, 1, 0], [0, 1, 0]]], (j, i) => [i, j * 2])
  }); sign('boat', [bx + Math.sin(yaw) * 1.47, 2.02, bz + Math.cos(yaw) * 1.47], 1.7, 0.42, yaw)
  // Barriers off a road, on a ship
  for (const [x, z, turn, n] of [[-4.6, 2.2, 0.12, 2], [17.4, 2.8, -0.2, 1], [-7.8, -10.6, 1.2, 1], [20.8, -11.6, 0.35, 2]]) for (let i = 0; i < n; i++) { const X = x + Math.cos(turn) * 2.15 * i, Z = z - Math.sin(turn) * 2.15 * i; y.block([X, 0, Z], [2.05, 1.05, 0.5], { yaw: turn }).cut(pen => { const side: Pair[] = [[0.33, 0], [0.33, 0.12], [0.2, 0.34], [0.12, 0.98], [0.08, 1.05]], w = 1.02; pen.stand(X, 0, Z, turn); for (const s of [-1, 1]) for (let k = 1; k < side.length; k++) { const [[a, p], [b, q]] = [side[k - 1], side[k]]; pen.chip(k === 1 ? 'hazard' : 'concrete', k === 1 ? '#b8a67e' : '#8d8877', [[-w, p, s * a], [w, p, s * a], [w, q, s * b], [-w, q, s * b]], [0, a - b, s * (q - p)], g => [g[0], g[1]]) } pen.chip('concrete', '#9a9482', [[-w, 1.05, -0.08], [w, 1.05, -0.08], [w, 1.05, 0.08], [-w, 1.05, 0.08]], [0, 1, 0], g => [g[0], g[2]]); for (const e of [-1, 1]) pen.plate('concrete', [...side.map(([a, h]): V => [e * w, h, a]), ...[...side].reverse().map(([a, h]): V => [e * w, h, -a])], '#7d7867', g => [g[2] / 2.6, g[1] / 2.6]) }) }
  // Barrels, some of them standing
  for (const [x, z, tint, up = 0] of [[-1.6, -7.4, INK.rust], [-0.95, -7.9, INK.moss], [-1.75, -8.2, '#6d6a52'], [26.6, -13.4, INK.slate], [27.4, -13.9, INK.rust], [15.6, -12.8, INK.moss], [-19.6, -19.4, INK.rust], [-20.2, -20, '#6d6a52'], [-19.5, -20.2, INK.moss], [-19.75, -19.9, INK.yellow, 0.88]] as const) y.drum('worn', tint, [x, up, z], barrel(0.31, 0.88), 12)
  y.block([3.4, 0, -9.3], [0.95, 0.6, 0.6], { yaw: 0.7 }).cut(pen => { pen.stand(3.4, 0.32, -9.3, 0.7).turned('worn', barrel(0.31, 0.88), [-0.44, 0, 0], INK.yellow, 12, [0, 0, -Math.PI / 2]) }); sign('oil', [4.4, 0.012, -9.6], 2.8, 2.2, 0.7, { flat: true })
  // Lengths of pipe big enough to regret
  y.block([25.2, 0, -16.9], [4.6, 1.15, 2.3], { yaw: -0.08 }).block([25.2, 1.15, -16.9], [4.6, 0.85, 1.05], { yaw: -0.08 }).cut(pen => { pen.stand(25.2, 0, -16.9, -0.08); for (const [z, h, tint, off] of [[-0.58, 0.57, '#8a7a5c', 0], [0.58, 0.57, INK.rust, 0.12], [0, 1.57, '#736a54', -0.18]] as const) pen.turned('worn', [[0.46, -2.3], [0.57, -2.3], [0.57, 2.3], [0.46, 2.3]], [off, h, z], tint, 12, [0, 0, -Math.PI / 2]).turned('worn', [[0.46, 2.29], [0.46, -2.29]], [off, h, z], '#3a3428', 12, [0, 0, -Math.PI / 2]) })
  for (const [x, z, w, h, tint, turn, text] of [[-15.6, 4, 1.5, 1.1, INK.rust, 0.35, 'spares'], [-14, 3.2, 1.15, 0.85, INK.olive, -0.2, null], [1.6, -17.6, 1.5, 1.15, '#6b5530', 0.5, null], [0.1, -17.2, 1.2, 0.9, INK.rust, -0.1, null], [20.2, 6, 1.4, 1, INK.olive, 0.15, null], [-30.8, -16.9, 1.6, 1.2, INK.rust, 0.1, 'bobs']] as const) crate(y, [x, 0, z], w, h, tint, turn, text)
  // Two tanks of something, in the corner, with a gauge on each that says it is fine
  for (const [x, z, r, h, tint] of [[30.6, -29.4, 1.7, 6.4, '#8a7f5e'], [26.9, -31.4, 1.25, 4.8, INK.rust]] as const) y.drum('worn', tint, [x, 0, z], [[r * 0.8, 0], [r, 0.35], [r, h - 0.9], [r * 0.86, h - 0.4], [r * 0.5, h - 0.08], [0, h]], 18).cut(pen => { pen.stand(x, 0, z); for (const up of [0.9, h * 0.5, h - 1.2]) pen.turned('worn', [[r, -0.07], [r + 0.07, -0.05], [r + 0.07, 0.05], [r, 0.07]], [0, up, 0], INK.dark, 18); pen.stand(x, 1.7, z, -0.7).turned('worn', [[0.2, 0], [0.22, 0.08], [0.17, 0.1], [0, 0.09]], [0, 0, r], INK.bone, 10, [Math.PI / 2, 0, 0]).pipe('worn', [[0, 0, r + 0.1], [0.09, 0.1, r + 0.11]], 0.012, INK.red, 4) })
  y.cut(pen => { pen.stand(0, 0, 0).pipe('worn', [[26.9, 4.7, -31.4], [26.9, 5.9, -31.4], [30.6, 7.4, -31], [30.6, 7.4, -33.8]], 0.16, INK.steel, 8, 0.6).pipe('worn', [[29.2, 0.7, -28.3], [27.4, 0.7, -27.6], [27.4, 0.12, -27.6], [23.6, 0.12, -27.4]], 0.12, INK.yellow, 7, 0.35) })
  // Off the crane that went with the lifeboat
  const hx = 15.4, hz = -1.2; y.cut(pen => { pen.stand(hx, 0, hz); for (const s of [-0.09, 0.09]) pen.pipe('worn', [[s, 6.2, 0], [s * 3, roofAt(hx) - 1.6, 0]], 0.025, INK.black, 4); pen.loaf('worn', [0.62, 0.7, 0.34], [0, 5.6, 0], INK.yellow, 0.14).pipe('worn', [[0, 5.65, 0], [0, 5.2, 0], [0.26, 5.05, 0], [0.24, 4.72, 0], [-0.08, 4.62, 0], [-0.24, 4.84, 0]], 0.065, INK.steel, 7, 0.16) })
  // Whose, nobody has ever said
  for (const [id, x, z, size, turn] of [['blood', -23, -1.6, 3.2, 0.4], ['blood', -13.6, -0.4, 2.6, 2.2], ['scorch', 4.9, 3.3, 3.4, 0], ['scorch', 18.4, -7.6, 3.4, 1.4], ['blood', 12.4, 3.6, 2.2, 4], ['scorch', -4.6, -20.4, 3.8, 2.6], ['oil', -28.6, 6.2, 2.4, 1.1], ['blood', -20.6, -9.6, 3, 5.1], ['oil', 27.6, 7, 2, 0.3], ['scorch', 22.8, 0, 3, 0.9]] as const) sign(id, [x, 0.012, z], size, size * 0.85, turn, { flat: true })
  // Chutes, for whatever is on its way in
  for (const [x, z] of CHUTES) y.cut(pen => { const top = roofAt(x); pen.stand(x, top, z).turned('worn', [[0.62, -2.05], [0.62, -1.9], [0.5, -1.7], [0.5, 0]], [0, 0, 0], INK.rust, 12).turned('flat', [[0, -1.6], [0.48, -1.7], [0.6, -2.04]], [0, 0, 0], '#0b0b08', 12).rod('hazard', [0, -2.05, 0], [0, -1.86, 0], 0.65, '#cdbd92', 12, 0.65, false) })
}
/** Where shells come in */
export const CHUTES: readonly Pair[] = [[-17.5, -14.5], [-3.5, -13], [6, -20.5], [18.5, -3.5], [-9.5, -1.5]]

// ---- What gets in, and what comes off the lamps --------------------------------------------------------
const slope = Math.hypot(0.8, 0.5, 0.33)
/** Whatever they are parked next to is a good deal brighter than they are. It comes in at the windows, on a slant. */
export const DAY: Mood = { sky: [0.2, 0.19, 0.175], ground: [0.34, 0.285, 0.21], sun: [-0.8 / slope, 0.5 / slope, 0.33 / slope], bright: [1.7, 1.8, 1.95] }
const soft = (v: number, from: number, to: number) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t) }
/** How much of it reaches a place: back along the slant to the west wall, and whether that was a window */
export function daylight(x: number, y: number, z: number): number {
  const [sx, sy, sz] = DAY.sun, t = (x + H) / -sx, h = y + t * sy, w = z + t * sz; if (t < 0 || h < PANES.y[0] - 0.3 || h > PANES.y[1] + 0.3) return 0
  const [a, b] = PANES.y; for (const at of PANES.at) if (Math.abs(w - at) < PANES.half + 0.3) { const k = soft(h, a - 0.3, a + 0.3) * (1 - soft(h, b - 0.3, b + 0.3)) * (1 - soft(Math.abs(w - at), PANES.half - 0.3, PANES.half + 0.3)) * (0.3 + 0.7 * soft(Math.abs(w - at), 0.05, 0.4)); return at === PANES.boarded ? k * 0.3 : k }
  return 0
}
/**
 * How much light there is at a place, on something facing `n`, or on something with no particular side to it. A dish lights
 * what is under it and leaves the roof alone. `fussy` is for the floor, where it is worth asking what is in the way.
 */
export function hallLight(y: Bay, px: number, py: number, pz: number, n: V | null, out: Color, fussy = false): Color {
  const up = n ? n[1] * 0.5 + 0.5 : 0.6, high = 1 - 0.45 * soft(py, 6, 15), c = [0, 1, 2].map(i => (DAY.sky[i] * up + DAY.ground[i] * (1 - up)) * high), day = daylight(px, py, pz), facing = n ? Math.max(0, n[0] * DAY.sun[0] + n[1] * DAY.sun[1] + n[2] * DAY.sun[2]) : 0.4
  if (day > 0 && facing > 0 && !(fussy && shaded(y.solids, px, py + 0.02, pz, DAY.sun, Math.max(0, (px + H) / -DAY.sun[0] - 0.8)))) for (let i = 0; i < 3; i++) c[i] += DAY.bright[i] * facing * day
  for (const { at, colour, reach } of y.lamps) {
    const dx = at[0] - px, dy = at[1] - py, dz = at[2] - pz, d = Math.hypot(dx, dy, dz) || 0.01; if (d >= reach) continue
    const dish = reach > 12, under = dish ? soft(dy / d, 0.3, 0.88) : 1; let k = (1 - d / reach) ** 2 * (n ? Math.max(0.07, (dx * n[0] + dy * n[1] + dz * n[2]) / d) : 0.62) * (0.07 + 0.93 * under) * (dish ? 9 : 1.35)
    if (k < 0.004) continue; if (fussy && dish && shaded(y.solids, px, py + 0.02, pz, [dx / d, dy / d, dz / d], d - 0.6)) k *= 0.2; for (let i = 0; i < 3; i++) c[i] += colour[i] * k
  }
  return out.setRGB(c[0], c[1], c[2])
}
/** Where things have come down from in here: off the ribs, which is where they were all hung, and down the two long walls and the back one */
export function hallLoft(): Loft {
  const r = dice(277), over: { x: number; y: number; z: number }[] = []
  for (const z of RIBS) for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 2 * (H - 5); over.push({ x, y: roofAt(x) - 0.5, z: z + (r() - 0.5) * 0.3 }); over.push({ x: x + (r() - 0.5) * 3, y: roofAt(x) - 0.5, z: z + (r() - 0.5) * 0.3 }) }
  const walls = [-1, 1].flatMap(side => Array.from({ length: 26 }, (_, i) => ({ x: side * (H - 0.08), z: -H + 2.2 + i * 2.5 + r() * 0.7, nx: -side, nz: 0, top: side > 0 ? WALK.y - 0.4 : 2.9 })))
  return { over, walls, clear: 7.2, seed: 6011, litter: false }
}
