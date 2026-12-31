import { dice } from './cargoTextures'
import type { LabRoom, LabSign, Tank } from './laboratory'
import type { Pen, Yard, YardSkin } from './yard'
import { either } from './fleshTone'

/**
 * WHAT WAS BEHIND THE LABORATORY. The part with the corridors in it turned out to be the front desk. On either side of it is
 * where they grew things, and where they kept them once they had grown; at each end is what it took to keep that going. It is
 * a hundred and forty metres by ninety six, and nobody has ever seen both ends of it at once.
 */
type Triple = readonly [number, number, number]
type Pair = readonly [number, number]
export const WINGS = { east: 70, south: 48, /** The corridors round the old part */ ring: [24.3, 28] as Pair, /** Where the big rooms start */ far: 28.3, vats: 17, block: 12, freight: 9.5, stores: 9.5, /** Walkways: over the vats, and along the upstairs cells */ walk: 5.4, upstairs: 4 } as const
const { east: E, south: S, far: F, walk: W, upstairs: U } = WINGS
const SICK = '#54682c', AMBER = '#6e4e1c', MURK = '#36554a'
/** The great big ones. One a side for every two years they were at it, and the last of them is what it was all for. */
export const VATS: readonly Tank[] = [
  { x: -49, z: 0, r: 4.6, foot: 0.6, top: 11.5, open: [Math.PI / 2, 0.85] },
  ...([[-40, -20, SICK, 'long'], [-40, -9.5, MURK, 'spine'], [-40, 9.5, AMBER, 'many'], [-40, 20, SICK, 'head'], [-58, -20, AMBER, 'head'], [-58, -9.5, SICK, 'many'], [-58, 20, MURK, 'long']] as const).map(([x, z, water, holds]): Tank => ({ x, z, r: 2.3, foot: 0.6, top: 7.4, water, holds })),
  { x: -58, z: 9.5, r: 2.3, foot: 0.6, top: 7.4, open: [-0.4, 1.1] },
]
export interface WingKit {
  yard: Yard
  light: (x: number, z: number, more?: { kind?: 'tube' | 'cage' | 'big'; yaw?: number; colour?: Triple; k?: number; reach?: number; flicker?: number; y?: number }) => void
  cupboard: (x: number, z: number, w: number, d: number, h: number, tint: string, facing: 'x' | 'X' | 'z' | 'Z', doors: number, skin?: YardSkin) => void
  desk: (x: number, z: number, yaw: number, wide?: number, screens?: number) => void
  trolley: (x: number, z: number, yaw: number, over?: boolean) => void
}
const COLD: Triple = [0.98, 1.06, 0.88], WARM: Triple = [1.3, 0.95, 0.55], WARN: Triple = [1.15, 0.22, 0.12]

export function buildWings({ yard, light, cupboard, desk, trolley }: WingKit) {
  /** Somewhere to walk that is not the floor, on legs, with something to hold on to */
  const deck = (x: Pair, z: Pair, y: number) => yard.slab('plate', '#8b8f86', x, [y - 0.16, y], z, { every: 2 })
  const rail = (on: 'x' | 'z', line: number, [a, b]: Pair, y: number) => {
    yard.solid(on === 'x' ? { x: (a + b) / 2, z: line, hx: (b - a) / 2, hz: 0.035, bottom: y, top: y + 1 } : { x: line, z: (a + b) / 2, hx: 0.035, hz: (b - a) / 2, bottom: y, top: y + 1 })
    yard.draw(pen => { const p = (s: number, up: number): Triple => on === 'x' ? [s, y + up, line] : [line, y + up, s], n = Math.max(1, Math.round((b - a) / 2.2)); pen.stand(0, 0, 0); for (const up of [0.52, 1]) pen.rod('rust', p(a, up), p(b, up), 0.028, '#8a7434', 5, 0.028, false); for (let i = 0; i <= n; i++) pen.rod('rust', p(a + (b - a) * i / n, 0), p(a + (b - a) * i / n, 1), 0.026, '#7d6a34', 4, 0.026, false) })
  }
  const legs = (at: readonly Pair[], y: number) => { for (const [x, z] of at) yard.post('rust', '#54584f', [x, 0, z], 0.13, y - 0.16, 7) }
  const pipe = (from: Triple, to: Triple, r: number, tint: string) => yard.draw(pen => { pen.stand(0, 0, 0).rod('rust', from, to, r, tint, 9, r, false); const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / 5)); for (let i = 1; i < n; i++) { const p = (k: number): Triple => [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k]; pen.rod('rust', p(i / n - 0.006), p(i / n + 0.006), r * 1.3, '#4b4338', 9) } })
  /** Steel, all the way across, so that there is something holding the roof up */
  const beams = (on: 'x' | 'z', [a, b]: Pair, at: readonly number[], y: number) => yard.draw(pen => { pen.stand(0, 0, 0); for (const s of at) pen.box('rust', on === 'x' ? [b - a, 0.7, 0.3] : [0.3, 0.7, b - a], on === 'x' ? [(a + b) / 2, y - 0.35, s] : [s, y - 0.35, (a + b) / 2], '#43463f', [0, 0, 0], 't', 6) })
  const pillar = (x: number, z: number, h: number) => { yard.crate('concrete', '#8d8b7e', [x, 0, z], [1, h, 1], { every: 1.6 }); yard.draw(pen => { pen.stand(x, 0, z).box('hazard', [1.03, 0.5, 1.03], [0, 1.2, 0], '#9b8d60', [0, 0, 0], 'tb', 1) }) }

  // ---- Where they grew them ---------------------------------------------------------------------
  // A walkway right round the edge, five and a half metres up, two bridges, and a ring round the big one
  deck([-E, -E + 3], [-30, 30], W); deck([-F - 3, -F], [-30, 30], W); deck([-E + 3, -F - 3], [-30, -27], W); deck([-E + 3, -F - 3], [27, 30], W); deck([-E + 3, -55], [-1.5, 1.5], W); deck([-43, -F - 3], [-1.5, 1.5], W)
  deck([-55, -43], [-6.6, -5], W); deck([-55, -43], [5, 6.6], W); deck([-55, -53.8], [-5, 5], W); deck([-44.2, -43], [-5, 5], W)
  yard.crate('plate', '#7f8378', [-43.8, 0, 0], [1, 0.3, 2.6], { every: 1 })
  const edge = (x: number, holes: readonly number[]) => { let from = -27; for (const h of [...holes, 27 + 1.5]) { const to = Math.min(27, h - 1.5); if (to > from) rail('z', x, [from, to], W); from = h + 1.5 } }
  edge(-E + 3, [0, 24]); edge(-F - 3, [-24, 0])
  rail('x', -27, [-E + 3, -F - 3], W); rail('x', 27, [-E + 3, -F - 3], W); for (const s of [-1.5, 1.5]) { rail('x', s, [-E + 3, -55], W); rail('x', s, [-43, -F - 3], W) }
  rail('x', -6.6, [-55, -43], W); rail('x', 6.6, [-55, -43], W); for (const x of [-55, -43]) { rail('z', x, [-6.6, -1.5], W); rail('z', x, [1.5, 6.6], W) }
  legs([...[-24, -16, -8, 8, 16, 24].flatMap((z): Pair[] => [[-E + 2.8, z], [-F - 2.8, z]]), ...[-60, -49, -38].flatMap((x): Pair[] => [[x, -27.2], [x, 27.2]]), [-55, -6.4], [-55, 6.4], [-43, -6.4], [-43, 6.4], [-61, 1.2], [-37, 1.2]], W)
  yard.steps('plate', '#7f8378', [-E + 3 + 18 * 0.45, 0, 24], -Math.PI / 2, 2.2, W, 0.45); yard.steps('plate', '#7f8378', [-F - 3 - 18 * 0.45, 0, -24], Math.PI / 2, 2.2, W, 0.45)
  beams('x', [-E, -F], [-24, -12, 0, 12, 24], WINGS.vats); for (const z of [-24, 24]) for (const x of [-49]) pillar(x, z, WINGS.vats)
  // Everything comes down out of the roof, and goes along to the next one
  for (const [x, r, tint] of [[-40, 0.34, '#77604a'], [-58, 0.34, '#6b6a58'], [-49, 0.5, '#5a6a62']] as const) { pipe([x, WINGS.vats - 1.4, -30], [x, WINGS.vats - 1.4, 30], r, tint); for (const t of VATS) if (t.x === x) pipe([x, t.top + 0.7, t.z], [x, WINGS.vats - 1.4, t.z], r * 0.8, tint) }
  for (const [y, z, tint] of [[1.1, -29.6, '#7a6a52'], [1.6, -29.6, '#8a5440'], [2.3, 29.6, '#5c6f66'], [2.7, 29.6, '#7c5a44']] as const) pipe([-E, y, z], [-F, y, z], 0.16, tint)
  // What the big one did on its way out
  yard.draw(pen => { const k = dice(907); for (let i = 0; i < 12; i++) { const a = Math.PI / 2 + (k() - 0.5) * 1.5, d = 5.4 + k() * 4, s = 0.3 + k() * 0.7; pen.stand(-49 + Math.sin(a) * d, 0.03, Math.cos(a) * d, k() * 6).tip([(k() - 0.5) * 0.3, 0, 0]).plate('flat', [[-s, 0, 0], [s * 0.4, 0, s], [s, 0, -s * 0.5]], ['#8fa39a', '#6d8078', '#a9bab1'][i % 3], () => [0, 0]) } for (let i = 0; i < 9; i++) { const a = 2.4 + i * 0.5, pts: Triple[] = []; for (let j = 0; j <= 8; j++) { const d = 4.8 + j * 0.9; pts.push([-49 + Math.sin(a + Math.sin(j * 0.8 + i) * 0.1) * d, j ? 0.07 : 0.5, Math.cos(a + Math.sin(j * 0.8 + i) * 0.1) * d]) } pen.stand(0, 0, 0).wire(pts, 0.07 + k() * 0.03, ['#1c1c1a', '#2a2622', '#3c2a20'][i % 3], 5) } })
  for (const [x, z, yaw] of [[-52.2, -24.8, 0], [-33.6, -15, -Math.PI / 2], [-33.6, 15, -Math.PI / 2], [-64.6, -15, Math.PI / 2], [-64.6, 4.6, Math.PI / 2]] as const) desk(x, z, yaw, 2.4, 3)
  cupboard(-35, 26, 3.6, 0.8, 2.2, '#5d6a62', 'Z', 4); cupboard(-66, -26, 3, 0.8, 2.2, '#66705f', 'z', 4); for (const [x, z] of [[-45.5, 13.2], [-46.6, 14.1], [-52.6, -14.6]] as const) yard.post('rust', '#7a6a2e', [x, 0, z], 0.36, 1.05, 10)

  // ---- Where they kept them ---------------------------------------------------------------------
  // Two floors of cells down each side, ten to a floor, and somewhere in the middle to watch all of them from
  const cells = 10, deep = 5, wide = 50 / cells
  for (const s of [-1, 1]) for (const up of [0, 1]) {
    const y0 = up * U, y1 = y0 + (up ? 3.4 : U - 0.16), back = s * 30, front = s * (30 - deep)
    if (up) yard.slab('concrete', '#7f7c72', [30, 68], [U - 0.16, U], s > 0 ? [front - 2.4, back] : [back, front + 2.4], { every: 2.2 })
    for (let i = 0; i <= 8; i++) { const x = 30 + i * 4.75; yard.slab('concrete', '#87837a', [x - 0.1, x + 0.1], [y0, y1], s > 0 ? [front, back] : [back, front], { every: 1.8 }) }
    if (up) yard.slab('concrete', '#75726a', [29.9, 68.1], [y1, y1 + 0.2], s > 0 ? [front - 0.2, back] : [back, front + 0.2], { every: 2.4 })
    for (let i = 0; i < 8; i++) {
      const a = 30.1 + i * 4.75, b = a + 4.55, gone = (i * 5 + up * 3 + (s > 0 ? 2 : 0)) % 8, door: Pair = gone < 6 ? [a + 1.5, a + 3.1] : [b, b]
      for (const [p, q] of [[a, door[0]], [door[1], b]]) if (q - p > 0.1) {
        yard.solid({ x: (p + q) / 2, z: front, hx: (q - p) / 2, hz: 0.05, bottom: y0, top: y1 })
        yard.draw(pen => { pen.stand(0, 0, front); for (let x = p + 0.08; x < q; x += 0.24) pen.rod('rust', [x, y0, 0], [x + (Math.sin(x * 9) > 0.93 ? 0.1 : 0), y1, 0], 0.026, '#4a4b44', 4, 0.026, false); for (const h of [0.05, 1.2, 2.5]) pen.box('rust', [q - p, 0.07, 0.06], [(p + q) / 2, y0 + h, 0], '#54564e') })
      }
      if (door[1] > door[0]) yard.slab('rust', '#54564e', [door[0], door[1]], [y0 + 2.6, y0 + 2.72], [front - 0.05, front + 0.05])
      const bed = s * (30 - 0.6); yard.crate('rust', '#5f635a', [a + 3.2, y0, bed], [1.9, 0.42, 0.8]); yard.draw(pen => { const k = dice(i * 31 + up * 7 + (s > 0 ? 400 : 100)); pen.stand(a + 3.2, y0 + 0.42, bed).box('padded', [1.8, 0.12, 0.74], [0, 0.05, 0], ['#7a7258', '#6a5c48', '#77725f'][i % 3], [0, k() * 0.1, 0]).box('padded', [0.4, 0.1, 0.5], [-0.68, 0.14, 0], '#8b856c', [0, k() * 0.5, 0.1]); if (k() < 0.5) pen.stand(a + 1 + k() * 2, y0 + 0.012, front + s * (1.4 + k() * 2), k() * 6).sheet('flat', [-0.5, 0, 0.4], [1, 0, 0], [0, 0, -0.8], either('#3a1511', '#111c48')) })
    }
  }
  // The walk along the front of the upstairs ones, joined up across both ends
  for (const s of [-1, 1]) { const z = s * 22.6; rail('x', z, s > 0 ? [30, 58] : [40, 68], U) ; legs([33, 41, 49, 57, 65].map((x): Pair => [x, s * 22.8]), U) }
  rail('x', 22.6, [60.4, 65], U); rail('x', -22.6, [33, 37.6], U)
  deck([65, 68], [-22.6, 22.6], U); deck([30, 33], [-22.6, 22.6], U); rail('z', 65, [-22.6, 22.6], U); for (const s of [-1, 1]) rail('z', 33, s > 0 ? [1.1, 22.6] : [-22.6, -1.1], U); rail('z', 68, [-22.6, 22.6], U); rail('z', 30, [-22.6, 22.6], U); legs([-15, -5, 5, 15].flatMap((z): Pair[] => [[65.2, z], [32.8, z]]), U)
  yard.steps('plate', '#7f8378', [59.2, 0, 22.6 - 14 * 0.45], 0, 2.2, U, 0.45); yard.steps('plate', '#7f8378', [38.8, 0, -22.6 + 14 * 0.45], Math.PI, 2.2, U, 0.45)
  // The watch tower, glass all round, and one way up
  yard.post('concrete', '#8b887c', [49, 0, 0], 1.5, 4.6, 14); yard.solid({ x: 49, z: 0, hx: 3.4, hz: 3.4, bottom: 4.6, top: 4.9, round: true }); yard.solid({ x: 49, z: 0, hx: 3.6, hz: 3.6, bottom: 8, top: 8.3, round: true }); yard.solid({ x: 49, z: 0, hx: 3.4, hz: 3.4, bottom: 4.9, top: 5.9, round: true, hole: 3.25, arc: [-Math.PI / 2 + 0.36, Math.PI * 1.5 - 0.36] })
  yard.draw(pen => { pen.stand(49, 0, 0).rod('plate', [0, 4.6, 0], [0, 4.9, 0], 3.4, '#8b8f86', 16).rod('rust', [0, 8, 0], [0, 8.3, 0], 3.6, '#5c5f55', 16).rod('rust', [0, 8.3, 0], [0, WINGS.block, 0], 0.4, '#4b4338', 8); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, b = (i + 1) / 16 * Math.PI * 2; pen.rod('rust', [Math.sin(a) * 3.33, 4.9, Math.cos(a) * 3.33], [Math.sin(a) * 3.33, 8, Math.cos(a) * 3.33], 0.05, '#5b5f55', 5, 0.05, false); if (i !== 11 && i !== 12) for (const out of [1, -1]) { const p: Triple[] = [[Math.sin(a) * 3.33, 4.9, Math.cos(a) * 3.33], [Math.sin(b) * 3.33, 4.9, Math.cos(b) * 3.33], [Math.sin(b) * 3.33, 5.9, Math.cos(b) * 3.33], [Math.sin(a) * 3.33, 5.9, Math.cos(a) * 3.33]]; pen.plate('rust', out > 0 ? p : p.reverse(), '#6c7165', q => [q[0], q[1]]) } } })
  deck([33, 45.8], [-1.1, 1.1], U + 0.9 - 0.02); yard.steps('plate', '#7f8378', [32.1, U, 0], Math.PI / 2, 2.2, 0.88, 0.42); for (const s of [-1.1, 1.1]) rail('x', s, [33.4, 45.8], U + 0.88); legs([[38, 0], [43, 0]], U + 0.88)
  beams('z', [-30, 30], [32, 40.5, 49, 57.5, 66], WINGS.block); for (const [x, z] of [[41, -12], [57, -12], [41, 12], [57, 12]] as const) pillar(x, z, WINGS.block)
  for (const [x, z, yaw] of [[44.6, 13, 0.4], [52, -14.4, 1.9], [36.4, 5.6, 2.6], [61.4, 8, 0.2]] as const) trolley(x, z, yaw, x > 50 && z > 0); cupboard(67.2, 12.5, 1, 4, 2.1, '#5f675c', 'X', 6); cupboard(67.2, -12.5, 1, 4, 2.1, '#5f675c', 'X', 6)

  // ---- What came in -----------------------------------------------------------------------------
  // A railway, four floors down. Two wagons, a lot of containers, and the end of the line at both ends.
  for (const [a, b] of [[-62, -24], [-20, 20], [24, 62]] as const) { yard.slab('concrete', '#8a877b', [a, b], [0, 1.1], [-36, -32.8], { every: 2.4 }); yard.draw(pen => pen.stand((a + b) / 2, 1.112, -35.85).sheet('hazard', [(a - b) / 2, 0, 0.15], [b - a, 0, 0], [0, 0, -0.3], '#a3966c', undefined, 3)) }
  yard.draw(pen => { pen.stand(0, 0, 0); for (let x = -69; x < 70; x += 1.1) pen.box('planks', [0.26, 0.09, 2.6], [x, 0.045, -39.6], '#4f4436'); for (const z of [-40.35, -38.85]) pen.box('rust', [140, 0.14, 0.09], [0, 0.15, z], '#7d6a58', [0, 0, 0], 'b', 4) })
  for (const s of [-1, 1]) yard.steps('concrete', '#8a877b', [s * (62 + 4 * 0.42), 0, -34.4], s > 0 ? -Math.PI / 2 : Math.PI / 2, 3.2, 1.1, 0.42)
  for (const s of [-1, 1]) yard.steps('concrete', '#8a877b', [s * (20 + 4 * 0.42), 0, -34.4], s > 0 ? -Math.PI / 2 : Math.PI / 2, 3.2, 1.1, 0.42)
  for (const x of [-52, -12, 12, 52]) yard.steps('concrete', '#8a877b', [x, 0, -37.7], 0, 2.4, 1.1, 0.42)
  const wagon = (x: number, tint: string, open: boolean) => {
    yard.crate('rust', '#3d3b35', [x, 0.75, -39.6], [15, 0.35, 2.5], { every: 2 }).crate('rust', tint, [x, 1.1, -40.8], [15, 2.8, 0.12], { every: 2 }); if (!open) yard.crate('rust', tint, [x, 1.1, -38.4], [15, 2.8, 0.12], { every: 2 }); else for (const s of [-1, 1]) yard.crate('rust', tint, [x + s * 5, 1.1, -38.4], [5, 2.8, 0.12], { every: 2 })
    for (const s of [-1, 1]) yard.crate('rust', tint, [x + s * 7.44, 1.1, -39.6], [0.12, 2.8, 2.5], { every: 2 }); yard.crate('rust', '#4c4a42', [x, 3.9, -39.6], [15.2, 0.14, 2.7], { every: 2 }); yard.draw(pen => { for (const a of [-5.6, -4, 4, 5.6]) for (const b of [-0.75, 0.75]) pen.stand(x + a, 0.55, -39.6 + b).rod('rust', [0, 0, -0.07], [0, 0, 0.07], 0.42, '#2c2a26', 10); pen.stand(x, 0, -39.6); for (let i = -6; i <= 6; i++) pen.box('rust', [0.1, 2.7, 0.06], [i * 1.15, 2.5, -1.29], '#3c3831') })
  }
  wagon(-30, '#6e4334', true); wagon(-13.6, '#4d5f58', false); wagon(34, '#7a6a38', true)
  /** The sort they come in on a boat. `on` is what it is stacked on. */
  const box = (x: number, z: number, y: number, yaw: boolean, tint: string, open = false) => {
    const [w, d] = yaw ? [2.5, 6.1] : [6.1, 2.5]; if (!open) yard.crate('rust', tint, [x, y, z], [w, 2.6, d], { every: 1.6 }); else { yard.crate('rust', tint, [x, y, z], [w, 0.12, d]).crate('rust', tint, [x, y + 2.48, z], [w, 0.12, d], { every: 1.6 }); if (yaw) for (const s of [-1, 1]) yard.crate('rust', tint, [x + s * 1.2, y + 0.12, z], [0.1, 2.36, d], { every: 1.6 }); else for (const s of [-1, 1]) yard.crate('rust', tint, [x, y + 0.12, z + s * 1.2], [w, 2.36, 0.1], { every: 1.6 }) }
    yard.draw(pen => { pen.stand(x, y, z, yaw ? Math.PI / 2 : 0); for (let i = 0; i < 15; i++) for (const s of [-1, 1]) pen.box('rust', [0.16, 2.3, 0.05], [-2.8 + i * 0.4, 1.3, s * 1.26], tint) })
  }
  for (const [x, z, y, yaw, tint, open] of [[-64, -45.6, 0, false, '#6e4334', false], [-57, -45.6, 0, false, '#46606a', true], [-60.4, -45.6, 2.6, false, '#7a6a38', false], [-44, -45.4, 0, false, '#5a6a4c', false], [-37, -45.6, 0, false, '#6e4334', false], [-20, -45.6, 0, false, '#46606a', true], [-9, -45.4, 0, false, '#7a6a38', false], [-9, -45.4, 2.6, false, '#5a6a4c', false], [8, -45.6, 0, false, '#6e4334', true], [15, -45.6, 0, false, '#46606a', false], [15, -45.6, 2.6, false, '#6e4334', false], [30, -45.4, 0, false, '#5a6a4c', false], [44, -45.6, 0, false, '#7a6a38', true], [51, -45.6, 0, false, '#46606a', false], [64, -45.4, 0, false, '#6e4334', false], [5, -39.6, 0, false, '#5a6a4c', false], [58, -39.4, 0, false, '#46606a', true]] as const) box(x, z, y, yaw, tint, open)
  for (const [x, z] of [[-46, -33.8], [-44.6, -33.6], [-38, -33.6], [-8, -33.6], [-6.7, -33.8], [6, -33.7], [33, -33.7], [34.4, -33.9], [46, -33.6]] as const) yard.crate('planks', ['#7a6a4c', '#857350'][Math.abs(Math.round(x)) % 2], [x, 1.1, z], [1.2, 1.1, 1.2], { yaw: (x % 3) * 0.1 })
  beams('z', [-S, -30.3], [-60, -45, -30, -15, 0, 15, 30, 45, 60], WINGS.freight); pipe([-E, 8, -30.8], [E, 8, -30.8], 0.3, '#77604a'); pipe([-E, 7.2, -30.7], [E, 7.2, -30.7], 0.18, '#5c6f66')
  // The crane that used to unload it, with the hook still down
  yard.slab('rust', '#8a7434', [20.6, 21.6], [7.4, 8.1], [-S, -30.3], { every: 2 }); yard.draw(pen => { pen.stand(21.1, 0, -43).box('rust', [1.6, 0.8, 1.6], [0, 7.1, 0], '#6b5a2c').rod('flat', [0, 6.7, 0], [0, 3.3, 0], 0.03, '#1c1c1a', 4).box('hazard', [0.4, 0.5, 0.3], [0, 3.1, 0], '#a3966c').wire([[0, 2.85, 0], [0.16, 2.6, 0], [0.05, 2.4, 0], [-0.13, 2.5, 0]], 0.05, '#5b5f58', 6) })

  // ---- What it all went on ----------------------------------------------------------------------
  // Shelves the height of a house, eight rows of them, and at the end of it the thing they put everything in when they were done
  for (let i = 0; i < 9; i++) { const x = -60 + i * 10.4, gap = i % 3; if (Math.abs(x) < 3) continue
    for (const [z0, z1] of gap === 0 ? [[33.6, 45]] : gap === 1 ? [[33.6, 37.6], [40.2, 45]] : [[33.6, 41.4], [43.8, 45]]) for (const a of [-0.1]) {
      yard.solid({ x: x + a, z: (z0 + z1) / 2, hx: 0.7, hz: (z1 - z0) / 2, bottom: 0, top: 6.4 })
      yard.draw(pen => { const k = dice(5000 + i * 61 + Math.round(z0)); pen.stand(x + a, 0, 0); const n = Math.max(1, Math.round((z1 - z0) / 2.6)); for (let j = 0; j <= n; j++) for (const s of [-0.65, 0.65]) pen.box('rust', [0.1, 6.4, 0.1], [s, 3.2, z0 + (z1 - z0) * j / n], '#46606a', [0, 0, 0], '', 2); for (const y of [0.1, 1.7, 3.3, 4.9]) { pen.box('rust', [1.4, 0.12, z1 - z0], [0, y, (z0 + z1) / 2], '#8a5a2c', [0, 0, 0], '', 2); for (let z = z0 + 0.7; z < z1 - 0.5; z += 1.3) if (k() > 0.22) { const h = 0.6 + k() * 0.75; pen.box(k() < 0.7 ? 'planks' : 'rust', [1.15, h, 1.05], [0, y + 0.06 + h / 2, z], ['#7a6a4c', '#857350', '#6e6a52', '#5d6b55'][Math.floor(k() * 4)], [0, (k() - 0.5) * 0.12, 0], 'b', 2) } } })
    } }
  for (const x of [48, 58]) { yard.crate('brick', '#8d7a6c', [x, 0, 44], [6, 5, 5.6], { every: 1.6 }); yard.post('brick', '#8d7a6c', [x, 5, 44], 1.1, WINGS.stores - 5, 12); yard.draw(pen => { pen.stand(x, 0, 41.2, Math.PI).box('rust', [2.6, 2.4, 0.16], [0, 1.6, 0.02], '#4b4338').box('flat', [2, 1.7, 0.05], [0, 1.6, 0.11], '#2a0f06').rod('rust', [-1.5, 0.4, 0.2], [1.5, 0.4, 0.2], 0.05, '#5b5f58', 6); for (let i = 0; i < 6; i++) pen.box('flat', [0.12, 1.7, 0.03], [-0.85 + i * 0.34, 1.6, 0.14], i % 2 ? '#d0601c' : '#7a2c0c') }) }
  yard.crate('rust', '#5f6b54', [53, 0, 37.6], [3.4, 1.1, 1.8], { yaw: 0.2, every: 1.2 }); for (const [x, z] of [[62.6, 34], [63.6, 34.8], [43.4, 46.6], [-66, 46], [-65, 46.6], [-66.4, 34]] as const) yard.post('rust', ['#7a6a2e', '#6b4632'][Math.abs(Math.round(z)) % 2], [x, 0, z], 0.36, 1.05, 10)
  desk(0, 45.6, Math.PI, 2.4, 2); cupboard(3.4, 47.2, 3, 0.8, 2.2, '#66705f', 'Z', 4); cupboard(-4, 47.2, 3, 0.8, 2.2, '#66705f', 'Z', 4)
  beams('z', [30.3, S], [-60, -45, -30, -15, 0, 15, 30, 45, 60], WINGS.stores); pipe([-E, 8.2, 31], [E, 8.2, 31], 0.26, '#8a5440'); pipe([-E, 7.5, 30.8], [E, 7.5, 30.8], 0.16, '#6b7468')

  // ---- Light, where there is any ----------------------------------------------------------------
  for (const s of [-1, 1]) for (const [i, z] of [-26, -18, -9, 0, 9, 18, 26].entries()) if (Math.abs(z - 12.4) > 3) light(s * 26.15, z, { flicker: i === 2 && s > 0 || i === 5 && s < 0 ? 0.7 : i === 4 ? 0.3 : 0 }); light(-26.15, -13.4, { kind: 'cage', colour: WARN, y: 3 }); light(26.15, 13.4, { kind: 'cage', colour: WARN, y: 3 })
  for (const [x, z, flicker] of [[-40, -15, 0], [-58, -15, 0.3], [-40, 15, 0], [-58, 15, 0], [-49, -9, 0], [-49, 9, 0.5]] as const) light(x, z, { kind: 'big', y: 13, k: 1.9, reach: 20, flicker, colour: COLD })
  for (const [x, z] of [[-68.5, -20], [-68.5, 0], [-68.5, 20], [-29.8, -15], [-29.8, 4], [-29.8, 20], [-49, -28.5], [-49, 28.5]] as const) light(x, z, { kind: 'cage', y: W - 0.34, k: 1.2, reach: 8.5, colour: COLD })
  for (const [x, z, flicker] of [[40, 0, 0], [58, 0, 0.35], [49, -14, 0], [49, 14, 0]] as const) light(x, z, { kind: 'big', y: 9.8, k: 1.9, reach: 19, flicker, colour: COLD })
  for (const s of [-1, 1]) for (const x of [34.8, 44.3, 53.8, 63.3]) { light(x, s * 23.8, { kind: 'cage', y: U - 0.36, k: 1.1, reach: 7.5, colour: x > 60 ? WARN : WARM }); light(x + 2.3, s * 27.4, { kind: 'cage', y: U + 3, k: 0.9, reach: 7, colour: WARM }) }
  for (const x of [-60, -42, -24, -6, 12, 30, 48, 64]) { light(x, -33, { kind: 'big', y: 6.6, k: 1.5, reach: 13, flicker: x === -6 || x === 48 ? 0.6 : 0, colour: COLD }); light(Math.min(66, x + 6), -43, { kind: 'big', y: 7, k: 1.25, reach: 13, flicker: x === 30 ? 0.8 : 0, colour: WARM }) }
  for (const x of [-64.8, -54.8, -44.4, -34, -23.6, -13.2, 0, 7.6, 18, 28.4, 40]) light(x, 39 + (Math.round(x) % 3) * 1.6, { kind: 'big', y: 7.2, k: 1.45, reach: 12.5, flicker: x === -34 || x === 18 ? 0.6 : 0, colour: COLD })
  for (const x of [48, 58]) yard.lamp([x, 1.7, 39.8], [2.6, 1.05, 0.3], 10, [42, 70, 30.4, 48])
}
const E2 = Math.PI / 2, sign = (id: LabSign['id'], x: number, y: number, z: number, yaw: number, wide: number, roll = 0): LabSign => ({ id, at: [x, y, z], yaw, wide, tall: id === 'smear' || id === 'hands' || id === 'claws' ? wide : wide / 2.5, ...(roll && { roll }) }), lies = (id: LabSign['id'], x: number, z: number, yaw: number, wide: number): LabSign => ({ id, at: [x, 0.014, z], yaw, wide, tall: wide, flat: true })
export const WING_SIGNS: readonly LabSign[] = [
  sign('subject', -28.32, 9.6, 0, -E2, 9), sign('level', 28.32, 8.6, 14, E2, 6), sign('level', -69.96, 9.6, 14, E2, 6), sign('mind', 69.96, 9.4, 0, -E2, 5), sign('exit', 0, 4, -47.94, 0, 4), sign('exit', -20, 4.4, 47.94, Math.PI, 4), sign('days', 24.8, 4, -30.34, Math.PI, 3, 0.03), sign('shut', -69.96, 3.4, -39.5, E2, 3.4), sign('shut', 69.96, 3.4, -39.5, -E2, 3.4, 0.03),
  sign('cells', 27.96, 3.1, 12.5, -E2, 1.5), sign('cells', 27.96, 3.1, -15.4, -E2, 1.5), sign('smoking', 53, 2.3, 47.94, Math.PI, 1.4),
  sign('claws', -27.96, 1.9, -5, E2, 2), sign('claws', 24.36, 2, 9.5, E2, 2), sign('hands', 24.36, 1.3, -9, E2, 1.2), sign('claws', -40, 3, 47.94, Math.PI, 3), sign('hands', -24.36, 1.3, 14, -E2, 1.2),
  lies('smear', -42.6, 1.4, 1.5, 3), lies('smear', -39.4, 1.7, 1.6, 3), lies('smear', -36, 2, 1.6, 3), lies('smear', -26.2, 11, 0.05, 2.6), lies('pool', -44.8, 0.4, 0.4, 3), lies('pool', 47, 9, 1.2, 2.4), lies('smear', 49.6, 10.4, 1.1, 2.6), lies('pool', 26, 22, 0.3, 2), lies('smear', -12, -42.4, 1.6, 2.8), lies('pool', -30, 43.6, 1, 2.2), lies('pool', 50, 39, 0.2, 2.2),
]
/** Two more of the doors that come down, one in each of the corridors on the outside, for whoever thought they were clear of them */
export const WING_STARTS = {
  kept: [[-49, 0.6, -0.4, Math.PI / 2], [49, 0, 8, Math.PI]] as const,
  staff: [[-66, 0, -21, Math.PI / 2], [-34, 0, 5.4, -Math.PI / 2], [-68.4, W, 10, Math.PI / 2], [-30, W, -12, -Math.PI / 2], [-49, 0, 21, 0], [31.6, 0, 18, Math.PI / 2], [63, 0, -18, -Math.PI / 2], [66.4, U, 6, -Math.PI / 2], [46, U, 23.9, Math.PI], [54, U, -23.9, 0], [62.5, 0, 16, Math.PI], [-26.2, 0, -6, 0], [26.2, 0, 5, Math.PI], [-56, 1.1, -34.4, 0], [-14, 1.1, -34.4, 0], [27, 1.1, -34.4, 0], [56, 1.1, -34.4, 0], [-30, 0, -43, 0], [37, 0, -43.4, 0], [-55, 0, 32, Math.PI], [-24, 0, 46.6, Math.PI], [26.6, 0, 40, Math.PI], [66, 0, 38, -Math.PI / 2], [0, 0, 41, Math.PI]] as const,
}
/** For the rooms, which have to exist before anything goes in them */
export type WingRoom = Omit<LabRoom, 'paint'>
export type { Pen }
