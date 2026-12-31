import type { Pen, YardSkin } from './yard'
import type { Color } from 'three'
import { dice, DUSK, small, tiles, trim, WARZONE, yard, type Pair, type Rect, type Triple } from './warGround'
import { WarLight } from './warLight'
import { CRATER } from './warPlaces'
import { STOREY, TOWER_SPAWNS, TOWERS } from './warTowers'
export { DUSK, WARZONE } from './warGround'

/**
 * THE WAR ZONE. A town with a front line through the bottom of it, at the end of a day neither side won. Downtown is at the
 * north end and is where the living start: seven towers, all of them leaning (`warTowers`). South of that is the mud, with a
 * trench across it and a bunker each side, each with a button in it that fills the trench with smoke. Past that are a church, a
 * hospital, a railway, and everything else that was hit (`warPlaces`). It is on the same map as the rest of BTM, out past the
 * arcade, and takes turns with the silo.
 */
export const inWarzone = (z: number) => z < -900 && z > -1100
const MUD = '#c2ad8c', OLIVE = '#7d8460', { deep, east, south } = WARZONE

// ---- The trench ----------------------------------------------------------------------------------
/** The front line goes along, across, and along again, so nobody can see from one end of it to the other. One way out of it goes up to the town, and another goes back to where the soup came from. */
export const TRENCH: readonly { x: Pair; z: Pair }[] = [{ x: [-62, -13], z: [-6.4, -3] }, { x: [-13, -9.6], z: [-6.4, 6.4] }, { x: [-9.6, 9.6], z: [3, 6.4] }, { x: [9.6, 13], z: [-6.4, 6.4] }, { x: [13, 60], z: [-6.4, -3] }, { x: [-44, -40.6], z: [-30, -6.4] }, { x: [30, 33.4], z: [-3, 32.6] }, { x: [-26, 33.4], z: [32.6, 36] }]
export const inTrench = (x: number, z: number) => TRENCH.some(t => x > t.x[0] && x < t.x[1] && z > t.z[0] && z < t.z[1])
/** Which way each way up goes, and where from */
export const WAYS_UP: readonly (readonly [x: number, z: number, yaw: number])[] = [[-28.5, -3.6, Math.PI / 2], [-16.6, -5.8, -Math.PI / 2], [-3.4, 5.8, Math.PI / 2], [5.6, 3.6, -Math.PI / 2], [18, -3.6, Math.PI / 2], [31, -5.8, -Math.PI / 2], [-56, -3.6, Math.PI / 2], [54, -5.8, -Math.PI / 2], [-43.4, -25.4, Math.PI], [-41.2, -14, 0], [30.6, 6, 0], [32.8, 27, Math.PI], [-19, 35.4, -Math.PI / 2], [6, 33.2, Math.PI / 2], [22, 35.4, -Math.PI / 2]]
for (const [x, z, yaw] of WAYS_UP) yard.steps('planks', '#a38d70', [x, deep, z], yaw, 1.15, -deep)
/** Doors, mostly, laid across the top of it */
export const BRIDGES: readonly (readonly [x: number, z: number, yaw?: number])[] = [[-23, -4.7], [0.4, 4.7], [25, -4.7], [-50, -4.7], [46, -4.7], [-42.3, -20, Math.PI / 2], [31.7, 18, Math.PI / 2], [-10, 34.3], [14, 34.3]]
for (const [x, z, yaw = 0] of BRIDGES) yard.crate('planks', '#ae9470', [x, -0.06, z], [1.7, 0.12, 4.4], { yaw })
/** Every edge of it that has earth behind it: from and to, and which way the trench is from there */
const EDGES = TRENCH.flatMap((t, n) => ([['x', t.z[0], t.x, 1], ['x', t.z[1], t.x, -1], ['z', t.x[0], t.z, 1], ['z', t.x[1], t.z, -1]] as const).flatMap(([on, line, [from, to], face]) => {
  let left: Pair[] = [[from, to]]; for (const [m, o] of TRENCH.entries()) { if (m === n) continue; const across = on === 'x' ? o.z : o.x, along = on === 'x' ? o.x : o.z, beyond = line - face * 0.1; if (beyond > across[0] && beyond < across[1]) left = left.flatMap(([a, b]): Pair[] => ([[a, Math.min(b, along[0])], [Math.max(a, along[1]), b]] as Pair[]).filter(([p, q]) => q - p > 0.05)) }
  return left.map(([a, b]) => ({ on, line, a, b, face }))
}))
yard.draw(pen => { pen.stand(0, 0, 0); for (const { on, line, a, b, face } of EDGES) { const along: Triple = on === 'x' ? [(b - a) * face, 0, 0] : [0, 0, (a - b) * face], s = face > 0 === (on === 'x') ? a : b; pen.sheet('mud', on === 'x' ? [s, deep, line] : [line, deep, s], along, [0, -deep, 0], '#7d6b55', undefined, 1.6) } for (const { x, z } of TRENCH) pen.sheet('mud', [x[0], deep, z[1]], [x[1] - x[0], 0, 0], [0, 0, z[0] - z[1]], '#6e5e4b', undefined, 1.7) })
/** Boards up the sides of it, with gaps nobody ever got round to */
for (const { on, line, a, b, face } of EDGES) trim(pen => {
  const r = dice(Math.round(a * 7 + line * 13)), put = (at: number, y: number, long: number, h: number, thick: number, out: number, tint: string, roll = 0) => on === 'x' ? pen.box('planks', [long, h, thick], [at, y, line + face * out], tint, [0, 0, roll], face > 0 ? 'Zb' : 'zb') : pen.box('planks', [thick, h, long], [line + face * out, y, at], tint, [roll, 0, 0], face > 0 ? 'Xb' : 'xb'); pen.stand(0, deep, 0)
  for (let y = 0; y < 5; y++) for (let s = a; s < b - 0.2; s += 2.2) { const long = Math.min(2.2, b - s); if (r() > 0.13) put(s + long / 2, 0.24 + y * 0.42, long - 0.04, 0.34, 0.05, 0.03, ['#937e66', '#7e6c58', '#9f8769'][Math.floor(r() * 3)], (r() - 0.5) * 0.03) }
  for (let s = a + 0.5; s < b; s += 2.2) put(s, 1.2, 0.12, 2.5, 0.1, 0.09, '#665747')
})
trim(pen => { for (const { x, z } of TRENCH) { const long = x[1] - x[0] > z[1] - z[0], [a, b] = long ? x : z, mid = long ? (z[0] + z[1]) / 2 : (x[0] + x[1]) / 2; for (let s = a + 0.3; s < b; s += 0.46) { if (long) pen.stand(s, deep, mid).box('planks', [0.28, 0.05, 1.2], [0, 0.05, 0], '#a08767', [0, 0, 0], 'b'); else pen.stand(mid, deep, s).box('planks', [1.2, 0.05, 0.28], [0, 0.05, 0], '#a08767', [0, 0, 0], 'b') } } })
// Along the top of it, on the side they were expecting somebody
small(() => { for (const { on, line, a, b, face } of EDGES) if (on === 'x' && face > 0 && b - a > 9) for (let s = a + 3; s < b - 3; s += 7.3) if (!BRIDGES.some(([x, z]) => Math.abs(x - s) < 4 && Math.abs(z - line) < 4) && !WAYS_UP.some(([x, z]) => Math.abs(x - s) < 5 && Math.abs(z - line) < 2) && Math.abs(s + 42.3) > 4.5) yard.bags([s, 0, line - 0.45], 3.6, 2, (s % 3) * 0.02) })

// ---- The ground ----------------------------------------------------------------------------------
{
  const pit: Rect = [CRATER.x - CRATER.r, CRATER.x + CRATER.r, CRATER.z - CRATER.r, CRATER.z + CRATER.r], holes: Rect[] = [...TRENCH.map(({ x, z }): Rect => [x[0], x[1], z[0], z[1]]), pit]
  for (const [x0, x1, z0, z1] of tiles([-east - 2, east + 2, -south - 2, south + 2], holes)) yard.solid({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, bottom: deep - 0.6, top: 0 })
  // The hole is round and the piece cut out for it is square
  const { x: cx, z: cz, r } = CRATER; yard.solid({ x: cx, z: cz, hx: r, hz: r, bottom: deep - 0.6, top: 0, hole: r - 0.4 }); yard.draw(pen => { pen.stand(cx, 0, cz); const N = 24, at = (i: number, m: number): Triple => { const a = i / N * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), k = m || r / Math.max(Math.abs(x), Math.abs(z)); return [x * k, 0.002, z * k] }; for (let i = 0; i < N; i++) pen.plate('mud', [at(i, 0), at(i + 1, 0), at(i + 1, r * 0.98), at(i, r * 0.98)], '#b49e7e', p => [p[0] / 3.2, p[2] / 3.2]) })
  /** What is underfoot. It changes a little early in some places and a little late in others. */
  const under = (x: number, z: number, k: () => number): readonly [YardSkin, string] => {
    const off = (Math.sin(x * 0.7 + z * 0.31) + Math.sin(z * 0.9 - x * 0.23)) * 0.8 + (k() - 0.5) * 1.6, a = x + off, b = z + off
    if (z < -88) return ['mud', '#8f7c64']
    if (b > -69.6 && b < -55.4 && Math.abs(x) < 78) return ['asphalt', ['#8c8a86', '#868480', '#94918b'][Math.floor(k() * 3)]]
    if (a > 15 && a < 24 && b > -56 && b < -9) return ['asphalt', ['#8c8a86', '#7f7c76'][Math.floor(k() * 2)]]
    if (z < -37.5 && b < -38.5) return x > 1 && x < 43 && z > -57 ? ['tile', ['#a49c8a', '#988f7e', '#aca491'][Math.floor(k() * 3)]] : ['concrete', ['#9b9484', '#8f8878', '#a49c8b'][Math.floor(k() * 3)]]
    if (b > 72.4 && b < 80) return ['asphalt', ['#857a6c', '#7a7064'][Math.floor(k() * 2)]]
    if (b > 38 && Math.sin(x * 0.21) + Math.sin(z * 0.27 + x * 0.09) + k() * 0.9 > 0.05) return ['turf', ['#d6a68a', '#cc9d84', '#dcae92'][Math.floor(k() * 3)]]
    return ['mud', [MUD, '#bda888', '#c6b190', '#bba584'][Math.floor(k() * 4)]]
  }
  yard.draw(pen => {
    pen.stand(0, 0, 0); const k = dice(301), line = (from: number, to: number, at: readonly number[]) => { const out = Array.from({ length: Math.round((to - from) / 2.5) + 1 }, (_, i) => from + i * 2.5); return [...new Set([...out, ...at])].sort((p, q) => p - q) }, xs = line(-east, east, holes.flatMap(h => [h[0], h[1]])), zs = line(-south, south, holes.flatMap(h => [h[2], h[3]]))
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) { const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2; if (holes.some(h => x > h[0] && x < h[1] && z > h[2] && z < h[3]) || TOWERS.some(t => Math.abs(x - t.plan.x) < t.plan.half - 1.2 && Math.abs(z - t.plan.z) < t.plan.half - 1.2)) continue; const w = xs[i + 1] - xs[i], d = zs[j + 1] - zs[j], put = (a: number, b: number, w: number, d: number) => { const [skin, tint] = under(a + w / 2, b + d / 2, k); pen.sheet(skin, [a, 0, b + d], [w, 0, 0], [0, 0, -d], tint, undefined, 2.6, [a, -b - d]) }
      // Nothing ends in a straight line, so wherever one thing turns into another it is done in small pieces
      const all = [0, 1, 2, 3].map(n => under(xs[i] + w * (n % 2), zs[j] + d * (n >> 1), () => 0.5)[0]); if (all.every(s => s === all[0]) || w < 0.8 || d < 0.8) put(xs[i], zs[j], w, d); else for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) put(xs[i] + w * a / 3, zs[j] + d * b / 3, w / 3, d / 3)
    }
    // And a long way past the end of it, for whoever gets to the top of something
    for (let x = -260; x < 260; x += 26) for (let z = -270; z < 270; z += 27) { if (Math.abs(x + 13) < 78 && Math.abs(z + 13.5) < 88) continue; pen.sheet('mud', [x, -0.5, z + 27], [26, 0, 0], [0, 0, -27], ['#6f604e', '#7b6a55', '#645747'][Math.floor(k() * 3)], undefined, 14) }
  })
}

// ---- Two bunkers ---------------------------------------------------------------------------------
/** Where the button is in each, which way it faces, and which way out of it the trench is */
export const BUTTONS: readonly { at: Triple; yaw: number }[] = [{ at: [-17.7, 1.32, -27.7], yaw: 0 }, { at: [17.7, 1.32, 27.7], yaw: Math.PI }]
function bunker(cx: number, cz: number, front: 1 | -1) {
  const C = '#a49d8b', wall = (x: Pair, y: Pair, z: Pair, more = {}) => yard.slab('concrete', C, [Math.min(cx + x[0] * front, cx + x[1] * front), Math.max(cx + x[0] * front, cx + x[1] * front)], y, [Math.min(cz + z[0] * front, cz + z[1] * front), Math.max(cz + z[0] * front, cz + z[1] * front)], { every: 1.2, ...more })
  // A long slit to look out of, a door at each end, and a roof a metre thick
  wall([-5, 5], [0, 1.15], [2.7, 3.3]); wall([-5, 5], [1.75, 2.7], [2.7, 3.3]); for (const x of [-5, -1.8, 1.4, 4.4]) wall([x, x + 0.6], [1.15, 1.75], [2.75, 3.25])
  wall([-5, 5], [0, 2.7], [-3.3, -2.7]); for (const s of [-1, 1]) { const a = s < 0 ? -5 : 4.4; wall([a, a + 0.6], [0, 2.7], [-2.7, -0.9]); wall([a, a + 0.6], [0, 2.7], [0.6, 2.7]); wall([a, a + 0.6], [2.2, 2.7], [-0.9, 0.6]) }
  wall([-5.5, 5.5], [2.7, 3.35], [-3.8, 3.8], { every: 1.2 })
  yard.bags([cx, 3.35, cz + front * 3.2], 7.4, 3).bags([cx - 4.6, 3.35, cz + front * 0.6], 4, 2, Math.PI / 2).bags([cx + 4.6, 3.35, cz - front * 0.4], 4, 2, Math.PI / 2)
  yard.steps('concrete', '#978f7e', [cx - front * 8.8, 0, cz - front * 3.05], front > 0 ? Math.PI / 2 : -Math.PI / 2, 1.3, 3.35, 0.36)
  yard.crate('planks', '#8a7152', [cx + front * 2.9, 0, cz - front * 1.9], [1.7, 0.8, 0.8]).crate('rust', OLIVE, [cx + front * 1.5, 0, cz + front * 1.9], [0.9, 0.5, 0.5]).crate('rust', OLIVE, [cx + front * 1.55, 0.5, cz + front * 1.9], [0.8, 0.4, 0.45], { yaw: 0.2 })
  yard.draw(pen => { pen.stand(cx + front * 2.9, 0.8, cz - front * 1.9).box('flat', [1.1, 0.012, 0.6], [0, 0.008, 0], '#d8cba4', [0, 0.2, 0]).box('flat', [0.34, 0.2, 0.18], [-0.6, 0.1, 0], '#49513a').rod('flat', [-0.72, 0.2, 0.05], [-0.72, 0.75, 0.05], 0.008, '#22241f', 4); pen.stand(cx, 2.35, cz).rod('flat', [0, 0, 0], [0, 0.35, 0], 0.012, '#1d1b18', 4).rod('flat', [0, -0.05, 0], [0, 0.05, 0], 0.17, '#3b4038', 8, 0.05).ball('flat', [0.055, 0.055, 0.055], [0, -0.07, 0], '#ffffff') })
  yard.lamp([cx, 2.1, cz], [1.7, 1.15, 0.55], 7)
}
bunker(-19, -25.2, 1); bunker(19, 25.2, -1)

// ---- What was in the way -------------------------------------------------------------------------
small(() => { yard.bags([-6, 0, 9.4], 5, 4).bags([3.4, 0, 9.4], 4, 4).bags([12, 0, 9.8], 4, 3, 0.5).bags([-15.6, 0, -9.6], 4.4, 4).bags([0, 0, -9.4], 6, 4).bags([14, 0, -9.6], 4, 4, -0.3).bags([-30, 0, 2.2], 4, 4, 0.2).bags([36, 0, 1.8], 4, 4, -0.2).bags([-4, 0, 18.6], 4.6, 4, 0.4).bags([5, 0, -28], 5, 4, -0.2).bags([-9, 0, -31.6], 4, 3, 1.1).bags([9.5, 0, 38.6], 4.4, 3, 0.8).bags([-46, 0, -9.8], 4.4, 4, 0.1).bags([-64, 0, 1], 5, 4, -0.2).bags([50, 0, -9.6], 5, 4, 0.1).bags([-49, 0, 13], 4, 4, 1.2).bags([26, 0, 38.8], 5, 3).bags([-72, 0, -26], 4, 4, 0.7).bags([44, 0, 30], 4.6, 4, 0.5).bags([-34, 0, 68], 5, 4, 0.1).bags([37, 0, 68.6], 5, 4, -0.1) })
/** Three lengths of railway line, which is all it takes to stop a tank */
const HEDGEHOGS: readonly Pair[] = [[-3, -14], [-7.5, -12.5], [4.5, -13], [13.4, -13], [-17, 9], [-12, 13], [2, 14], [7, 15.5], [29, -12], [-39, 14], [37, 24], [-2, -21], [-48, -13], [-52.6, -15], [38, -12], [50, -14.5], [-66, -7], [-27.6, 21], [-14, 40], [21, 40.6], [-26, -52], [-27, -67.8], [18, -67.8], [47, -69], [-72, -64], [41, -38], [-46, -39], [61, -40]]
for (const [x, z] of HEDGEHOGS) { yard.solid({ x, z, hx: 0.5, hz: 0.5, bottom: 0, top: 0.95, round: true }); yard.draw(pen => { pen.stand(x, 0.62, z, x * 2.1); for (const [a, b] of [[[-0.75, -0.6, -0.4], [0.75, 0.6, 0.4]], [[0.75, -0.6, -0.4], [-0.75, 0.6, 0.4]], [[0, -0.6, 0.85], [0, 0.6, -0.85]]] as const) pen.rod('rust', a, b, 0.075, '#80604c', 4) }) }
/** Coils of it, on stakes. It is only there to be looked at. */
const WIRE: readonly (readonly [number, number, number, number])[] = [[-38, -10.5, -24, -11.5], [-12, -17.5, -1, -17], [32, -24, 44, -22], [-32, 20.5, -14, 21], [6, 20.4, 12.5, 21], [36, 7.5, 40, -1], [-76, -16, -56, -14.6], [48, -17.6, 63, -16.4], [-46, 20, -44, 34], [-24, 39, -6, 40.4], [46, 38, 62, 36]]
for (const [x0, z0, x1, z1] of WIRE) trim(pen => { const long = Math.hypot(x1 - x0, z1 - z0), n = Math.round(long * 5), pts: Triple[] = Array.from({ length: n }, (_, i) => { const t = i / (n - 1), a = i * 1.25; return [x0 + (x1 - x0) * t, 0.4 + Math.cos(a) * 0.36, z0 + (z1 - z0) * t + Math.sin(a) * 0.36] }); pen.stand(0, 0, 0).wire(pts, 0.011, '#5b5550', 3); for (let i = 0; i <= long / 2.4; i++) { const t = Math.min(1, i * 2.4 / long); pen.stand(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t).box('planks', [0.08, 1, 0.08], [0, 0.45, 0], '#6d5a48', [0.1, i, 0.12]) } })
/** Trees, once */
const TREES: readonly (readonly [number, number, number])[] = [[-28, -34, 5.5], [-11, -21, 3.4], [35, -28, 6.2], [47, -26, 4.4], [-29, 38, 5], [38, 41, 5.8], [12, 18, 2.9], [-16, 28.6, 4.2], [-32, -22, 4.6], [16, 38, 3.6], [-74, -32, 6], [-70, -20, 4.1], [-50, -21, 5.2], [-75, 4, 5.6], [-46, 11, 3.3], [-40, 37, 6.4], [-64, 38, 5.7], [-73, 60, 6.6], [-59, 69, 4.8], [-27, 47, 5.4], [-22, 66, 6.1], [14, 67, 5], [31, 45, 4.2], [55, 46, 6.3], [59, 62, 5.2], [36, 65, 3.9], [59, 31, 4.6], [30, -53, 4.8], [37, -47, 5.6], [18.6, -53, 3.8], [75, 12, 5.2], [61, 7, 4]]
for (const [x, z, h] of TREES) { yard.solid({ x, z, hx: 0.24, hz: 0.24, bottom: 0, top: h * 0.85, round: true }); yard.draw(pen => { const r = dice(Math.round(x * 17 + z)), lean = (r() - 0.5) * 0.5; pen.stand(x, 0, z, r() * 6).rod('char', [0, -0.1, 0], [lean, h, 0], 0.27, '#8d8071', 6, 0.09); for (let i = 0; i < 5; i++) { const y = h * (0.4 + i * 0.12), a = r() * 6, long = 0.7 + r() * 1.3, end: Triple = [lean * y / h + Math.sin(a) * long, y + long * 0.6, Math.cos(a) * long]; pen.rod('planks', [lean * y / h, y, 0], end, 0.075, '#6b5f53', 4, 0.03); if (r() < 0.6) pen.rod('planks', end, [end[0] + (r() - 0.5), end[1] + 0.6, end[2] + (r() - 0.5)], 0.03, '#6b5f53', 3, 0.01) } }) }
/** Holes in it. The ground is flat; it only looks as if it is not. */
const HOLES: readonly (readonly [number, number, number])[] = [[-4, -26, 2.6], [30, -18.5, 2], [-29, -30, 2.4], [12, -31, 1.8], [8, 24, 2.4], [-20, 27.6, 2.2], [44, 26, 2.6], [-39, 5, 1.8], [-9, 16, 1.7], [-1.5, 39, 1.9], [14, -16.6, 1.5], [-52, -31, 2.7], [-67, -34, 2], [-73, -8, 2.4], [-37, -13, 1.7], [41, 3.6, 2.2], [57, -12, 2.4], [48, -33, 2.8], [35, -34, 1.7], [-38, 20, 2.3], [-32, 50, 2.1], [26, 68, 2.6], [-14, 69, 2.2], [58, 55, 2.3], [-74, 71, 2.2], [0, -53.6, 1.8], [31, -58.5, 2.1], [-31, -65.6, 1.9], [-64, -66, 2.3], [23, 19, 1.9], [-14, 2.2, 1.6], [53, 5, 2]]
for (const [x, z, r] of HOLES) yard.draw((pen: Pen) => { const n = 11, k = dice(Math.round(x * 5 + z * 3)), edge = (m: number, y: number, ring: number): Triple[] => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, d = r * m * (1 + 0.12 * Math.sin(i * 2.7 + ring)); return [Math.sin(a) * d, y, Math.cos(a) * d] }), rings = [edge(1.25, 0.01, 0), edge(1, 0.15, 0), edge(0.8, 0.02, 1), edge(0.02, 0.012, 1)], tints = ['#b39f82', '#75654f', '#4c4137']; pen.stand(x, 0, z); for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const m = (i + 1) % n; pen.plate('mud', [rings[j][i], rings[j][m], rings[j + 1][m], rings[j + 1][i]], tints[j], p => [p[0] / 3, p[2] / 3]) } for (let i = 0; i < 9; i++) { const a = k() * 6, d = r * (1.1 + k() * 0.6), s = 0.08 + k() * 0.17; pen.ball('mud', [s, s * 0.8, s], [Math.sin(a) * d, s * 0.4, Math.cos(a) * d], '#8f7b60') } })
for (const [x, z, y] of [[-26, -8.9, 0.3], [9, 11.2, 0.8], [23, -9.6, 1.4], [-14.2, 38.6, 0.1], [13.4, -35, 0.7], [-31.6, -3.6, 0.2], [-58, 8.6, 0.5], [47, -10, 0.3], [-36, 42, 1.1], [40, 45, 0.2], [29, 41, 0.9], [-5, -40.4, 0.4], [-29, -57.6, 1]] as const) if (!inTrench(x, z)) yard.crate('planks', '#a88f69', [x, 0, z], [1, 0.9, 1], { yaw: y }).crate('planks', '#98835a', [x + 0.1, 0.9, z], [0.8, 0.7, 0.8], { yaw: y + 0.4 })
for (const [x, z] of [[-12.6, -27.5], [-12, -27.2], [12.6, 27.4], [-26.4, 30], [36.6, -8.6], [1.4, 10.6], [-22.6, -57.8], [-48, -57], [40, -65.4], [57, -9], [-65, 9.4], [30.4, 47.4], [-2.4, 70]] as const) yard.post('rust', Math.round(x) % 2 ? '#94705a' : '#74826a', [x, 0, z], 0.31, 0.92, 10)
/** Where it is on fire, and how badly */
export const FIRES: readonly (readonly [x: number, y: number, z: number, size: number])[] = [[-24.2, 0.9, 13.6, 1.5], [8.4, 2, -17.4, 1], [-12.3, 0.9, -27.4, 0.55], [25.9, 0.9, -30.6, 1.3], [12.6, 0.92, 27.4, 0.5], [36.6, 0.92, -8.6, 0.5], [-45, 1, -66.5, 1.3], [12, 0.9, -58, 1.2], [-22.6, 0.92, -57.8, 0.6], [40, 0.92, -65.4, 0.6], [50, 1.5, 12, 1.7], [-2.6, 1.4, 81.5, 1.4], [26.6, 1, 60.8, 1.3], [-65, 0.92, 9.4, 0.5], ...([[2, 6, 3.4, 3.4, 1.7], [2, 7, -3.4, 4.2, 1.5], [6, 5, -3, 3, 1.6], [0, 6, 4.6, 0.4, 1.2]] as const).map(([t, i, a, b, size]) => { const y = i * STOREY, [x, z] = TOWERS[t].place(a, b, y); return [x, y + 0.1, z, size] as const })]
for (const [x, y, z, size] of FIRES) yard.lamp([x, y + 0.7, z], [2.1 * size, 0.95 * size, 0.3 * size], 6 + size * 4)
// Somebody left the odd lamp on
for (const [t, i, a, b] of [[0, 1, -3, 2], [1, 0, 0, 2], [1, 3, 3, 2], [1, 6, -3, 3], [2, 2, 3, 3], [2, 4, -2, 3], [3, 1, 2, 3], [3, 5, 2, 2], [4, 0, 0, 3], [4, 2, 0, 3], [4, 5, 3, 2], [5, 1, -2, 3], [5, 3, 1, 2], [6, 1, 2, 3], [6, 3, -2, 3]] as const) { const y = i * STOREY + 2.2, [x, z] = TOWERS[t].place(a, b, y), h = 6.6; yard.lamp([x, y, z], [1.25, 0.78, 0.34], 8, [x - h - a, x + h - a, z - h - b, z + h - b]) }

// ---- The edge of it ------------------------------------------------------------------------------
/** Earth, thrown up higher than anybody can climb, with wire along the top */
yard.draw(pen => {
  const r = dice(97), rows = [[-0.3, 0], [0.9, 1.6], [2, 3.1], [3.6, 4.1], [6.5, 4.4], [11, -0.6]] as const, side = (n: number, at: (t: number, out: number) => Pair) => { const lump = Array.from({ length: n + 1 }, () => rows.map(() => r() - 0.5)), p = (i: number, j: number): Triple => { const [x, z] = at(i / n, rows[j][0] + (j && lump[i][j] * 0.5)); return [x, rows[j][1] + (j && j < 5 ? lump[i][j] * 0.9 : 0), z] }; pen.stand(0, 0, 0); for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) pen.plate('mud', [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], ['#8f7c62', '#9a866b', '#877459', '#7b6951', '#6f604e'][j], q => [(q[0] + q[2]) / 3.2, q[1] / 3.2]) }
  side(54, (t, o) => [east + 11 - t * (east + 11) * 2, south + o]); side(54, (t, o) => [-east - 11 + t * (east + 11) * 2, -south - o]); side(60, (t, o) => [east + o, -south - 11 + t * (south + 11) * 2]); side(60, (t, o) => [-east - o, south + 11 - t * (south + 11) * 2])
})
/** Where somebody is still having a cigarette through all of it: in the corner of the trench, out of the wind */
export const WAR_BREAK = { at: [WARZONE.x - 61.3, deep + 0.02, WARZONE.z - 5.9] as const, yaw: 0.9 }

/** Searchlights on posts, just inside the edge, where a searchlight is no use to anybody */
export const BEAMS: readonly { at: Triple; swing: number; phase: number; tilt: number }[] = [{ at: [-76, 5.4, -40], swing: 0.9, phase: 0, tilt: 0.72 }, { at: [76, 5.4, 70], swing: 1.1, phase: 2.1, tilt: 0.62 }, { at: [62, 5.4, -70], swing: 0.8, phase: 4, tilt: 0.85 }, { at: [-76, 5.4, 82], swing: 1.2, phase: 5.2, tilt: 0.7 }]
for (const { at: [x, y, z] } of BEAMS) { yard.solid({ x, z, hx: 1, hz: 1, bottom: 0, top: 4.6 }); yard.draw(pen => { pen.stand(x, 0, z); for (const a of [-1, 1]) for (const b of [-1, 1]) pen.rod('planks', [a * 1.05, 0, b * 1.05], [a * 0.8, 4.5, b * 0.8], 0.09, '#6e5c49', 4); for (const h of [1.2, 2.6]) for (const s of [-1, 1]) pen.rod('planks', [-1, h, s], [1, h + 1, s], 0.05, '#5d4f3f', 4).rod('planks', [s, h, 1], [s, h + 1, -1], 0.05, '#5d4f3f', 4); pen.box('planks', [2, 0.12, 2], [0, 4.55, 0], '#836d55').rod('rust', [0, 4.6, 0], [0, y - 0.1, 0], 0.08, '#4b4e45', 6) }) }

const ground = yard.ground({ east, south, low: deep, roof: 60 })
export const warYard = yard, warzoneSolids = ground.solids, warzoneContact = ground.contact, warzoneFloor = ground.floor, collideWarzone = ground.collide, warzoneDeck = ground.deck
let lamp: WarLight | null = null
/** The light in the place, filed so that it can be asked about quickly. Not until somebody wants it. */
export const warLight = () => lamp ??= new WarLight(yard, DUSK)
/** What it is like to stand there, for anybody who is made of something */
export const warzoneLight = (x: number, y: number, z: number, out: Color) => warLight().at(x - WARZONE.x, y, z - WARZONE.z, null, out)

// ---- Where everybody starts ----------------------------------------------------------------------
/** The Monster comes up out of the middle of the trench, or out of one of the ways back from it */
const low = yard.spots([[-2, deep, 4.7, Math.PI / 2], [-11.3, deep, 0, 0], [11.3, deep, 0, Math.PI], [31.7, deep, 12, 0]])
/** Everybody else is up a tower, on whichever floor they were hiding on. How they get down is up to them. */
export const WARZONE_DEEP = low.length, WARZONE_SPAWNS = [...low, ...TOWER_SPAWNS]

// ---- What goes on over everybody's heads ---------------------------------------------------------
export interface Shell { /** Seconds into it */ at: number; x: number; z: number; big: number }
const SLOT = 7.5
/** Where the next lot comes down, worked out from the number of the match, so everybody in it sees the same ones: always over the edge, never on anybody */
export function shellIn(seed: number, slot: number): Shell | null {
  const r = dice(Math.imul(seed % 9973 + 1, 7919) + slot * 104729); for (let i = 0; i < 3; i++) r(); if (r() < 0.14) return null
  const a = r() * Math.PI * 2, off = 9 + r() * 34, reach = Math.min((east + off) / Math.max(1e-3, Math.abs(Math.sin(a))), (south + off) / Math.max(1e-3, Math.abs(Math.cos(a))))
  return { at: slot * SLOT + r() * (SLOT - 0.5), x: Math.sin(a) * reach, z: Math.cos(a) * reach, big: 1.2 + r() * 1.3 }
}
/** All those that come down after one moment and not after another */
export function shellsBetween(seed: number, from: number, to: number): Shell[] { const out: Shell[] = []; for (let slot = Math.max(0, Math.floor(from / SLOT)); slot <= Math.floor(to / SLOT); slot++) { const s = shellIn(seed, slot); if (s && s.at > from && s.at <= to) out.push(s) } return out }
export const SIREN_FROM = 30
/** How long the smoke lasts, and how long before the same button does anything again */
export const SMOKE = { lasts: 6, again: 24 } as const
/** Milliseconds: when the smoke in the trench was let off, by whoever did */
export const warSmoke = { since: -1e9, pressed: [-1e9, -1e9] as [number, number] }
export const smokeReady = (which: 0 | 1, now: number) => now - warSmoke.pressed[which] > SMOKE.again * 1000
export function letSmoke(which: 0 | 1, now: number) { warSmoke.pressed[which] = now; warSmoke.since = now }
/** How thick it is, from nothing to 1 */
export const smokeThick = (now: number) => { const t = (now - warSmoke.since) / 1000; return t < 0 || t > SMOKE.lasts ? 0 : Math.min(1, t / 0.7, (SMOKE.lasts - t) / 1.4) }

// ---- What the towers do about it -----------------------------------------------------------------
export interface Groan { /** Seconds into it */ at: number; /** Which of `TOWERS` */ tower: number; /** How far round it comes from, and from how high up */ side: number; from: number; big: number }
export const EACH_GROAN = 26
/** Every so often one of them settles, and something comes off it. The same one, at the same moment, in everybody's game. */
export function groanIn(seed: number, turn: number): Groan {
  const r = dice(Math.imul(seed % 9973 + 1, 6271) + turn * 92821); for (let i = 0; i < 3; i++) r()
  // The worst of them does it most
  const k = r(), tower = k < 0.3 ? 4 : k < 0.5 ? 3 : Math.floor(r() * TOWERS.length), { floors, lean } = TOWERS[tower].plan
  return { at: turn * EACH_GROAN + 7 + r() * (EACH_GROAN - 12), tower, side: /* The one that is being held up can only drop things into the street */ (tower === 3 ? 0.3 : Math.atan2(lean[0], lean[1])) + (r() - 0.5) * (tower === 3 ? 0.7 : 1.2), from: Math.max(2, floors - 1 - Math.floor(r() * 3)) * STOREY + 1, big: turn % 3 === 2 ? 1.6 : 0.8 + r() * 0.4 }
}
export function groansBetween(seed: number, from: number, to: number): Groan[] { const out: Groan[] = []; for (let turn = Math.max(0, Math.floor(from / EACH_GROAN)); turn <= Math.floor(to / EACH_GROAN); turn++) { const g = groanIn(seed, turn); if (g.at > from && g.at <= to) out.push(g) } return out }
