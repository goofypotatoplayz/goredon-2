import { dice as thrown } from './cargoTextures'
import { BOARDS, DOWNTOWN, fenceOn, towerOn } from './downtown'
import { Yard, type YardSkin } from './yard'

/**
 * EVERYTHING PAST THE END. The roads downtown used to stop dead, in a straight line, with nothing on the other side of it. Now they
 * carry on: more of the same buildings, more of the same lamps, and more people's cars, all the way out to where the fog has it.
 * None of it can be got to. There are roadworks across the end of every road, and a fence round whatever is in between.
 */
type Triple = readonly [number, number, number]
type Pair = readonly [number, number]
const { east: EAST, south: SOUTH } = DOWNTOWN, K = 0.15, dice = (seed: number) => thrown(Math.abs(Math.round(seed)) + 1)
/** Metres it carries on for. The fog is thicker than that. */
export const BEYOND = 74
/** Where each road leaves: across from it, and how wide. `along` is the way it is going. */
export const ROADS: readonly { along: 'x' | 'z'; from: number; to: number; ends: readonly (1 | -1)[] }[] = [
  { along: 'x', from: 11.4, to: 21.6, ends: [-1, 1] }, { along: 'x', from: 45.4, to: 55, ends: [-1, 1] }, { along: 'x', from: -51.6, to: -41.8, ends: [-1, 1] }, { along: 'z', from: -57, to: -47, ends: [-1, 1] }, { along: 'z', from: 28.6, to: 38, ends: [-1, 1] },
]
/** Every way out of town, and what is across it */
export const EXITS = ROADS.flatMap(road => road.ends.map(end => ({ ...road, end, mid: (road.from + road.to) / 2, wide: road.to - road.from, edge: (road.along === 'x' ? EAST : SOUTH) * end })))
export const CLOSED = ['ROAD CLOSED', 'NO WAY OUT', 'BRIDGE OUT', 'TURN BACK', 'ROAD CLOSED', 'SERIOUSLY', 'WET CEMENT', 'ROAD CLOSED', 'NOT THIS WAY', 'STILL CLOSED'] as const
/** How far in from the edge the roadworks are, so that there is always something to walk into before there is nothing to walk on */
export const WORKS = 1.5
/** Stood in the same place as the street is */
export const farYard = new Yard(0, -1500)
export interface FarCar { x: number; z: number; yaw: number; tint: string; van?: boolean }
export const FAR_CARS: FarCar[] = []
/** Where the bulbs are: x, y and z */
export const FAR_LAMPS: Triple[] = []
{
  const yard = farYard, tower = towerOn(yard), tints = ['#6a5c56', '#5a5c66', '#73605a', '#7a6c5e', '#64666e', '#6c6258', '#5c5c5a', '#5f5862', '#6e6a5c'], skins: readonly YardSkin[] = ['brick', 'stock', 'brick', 'concrete'], paints = ['#5c5f56', '#80302a', '#4a5a50', '#8a8470', '#46546a', '#2f3c50', '#6d7678', '#7a5a34']
  const ground = (skin: 'asphalt' | 'concrete', [x0, x1]: Pair, [z0, z1]: Pair, y: number, tint: string) => yard.draw(pen => { pen.stand(0, 0, 0).sheet(skin, [x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], tint, undefined, 3.4, [x0, -z1]) })
  /** From the edge outwards, whichever edge it is: how far out, and how far along it */
  const place = (along: 'x' | 'z', end: 1 | -1) => (out0: number, out1: number, a: number, b: number): { x: Pair; z: Pair } => { const edge = along === 'x' ? EAST : SOUTH, p = end * (edge + out0), q = end * (edge + out1), run: Pair = [Math.min(p, q), Math.max(p, q)]; return along === 'x' ? { x: run, z: [a, b] } : { x: [a, b], z: run } }
  let seed = 4000
  for (const { along, end, from, to, mid, edge } of EXITS) {
    const at = place(along, end), road = at(0, BEYOND, from, to), k = dice(seed += 17); ground('asphalt', road.x, road.z, 0, '#5d6066')
    for (const [a, b] of [[from - 3, from], [to, to + 3]] as const) { const side = at(0, BEYOND, a, b); ground('concrete', side.x, side.z, K, '#86868a'); const kerb = a < from ? from : to; yard.draw(pen => { const c = edge + end * BEYOND / 2; pen.stand(along === 'x' ? c : kerb, 0, along === 'x' ? kerb : c).box('concrete', along === 'x' ? [BEYOND, K, 0.14] : [0.14, K, BEYOND], [0, K / 2, 0], '#9a9a94', [0, 0, 0], 'b', 4) }) }
    yard.draw(pen => { pen.stand(0, 0, 0); for (let d = 2; d < BEYOND; d += 4) { const p = edge + end * d; pen.sheet('flat', along === 'x' ? [p - 0.9, 0.014, mid + 0.065] : [mid - 0.065, 0.014, p + 0.9], along === 'x' ? [1.8, 0, 0] : [0.13, 0, 0], along === 'x' ? [0, 0, -0.13] : [0, 0, -1.8], '#b89a3c') } })
    // Lamps down one side and then the other, and nobody under any of them
    for (let i = 0; i < 4; i++) {
      const d = 9 + i * 17, side = i % 2 ? 1 : -1, foot = side < 0 ? from - 0.8 : to + 0.8, over = foot - side * 1.75, p = edge + end * d, [x, z, lx, lz] = along === 'x' ? [p, foot, p, over] : [foot, p, over, p]
      yard.draw(pen => { pen.stand(0, 0, 0).rod('rust', [x, K, z], [x, 6.6, z], 0.09, '#5d6660', 7, 0.06).rod('rust', [x, 6.6, z], [lx, 6.7, lz], 0.05, '#5d6660', 5).box('rust', along === 'x' ? [0.3, 0.12, 0.7] : [0.7, 0.12, 0.3], [lx, 6.68, lz], '#6d7678') }); yard.lamp([lx, 6.4, lz], [2.5, 1.5, 0.62], 17); FAR_LAMPS.push([lx, 6.56, lz])
    }
    // Everybody who tried it, nose to tail
    for (let i = 0; i < 5; i++) { const d = 5.4 + i * 8.6 + k() * 2.4, lane = i % 2 ? 1 : -1, p = edge + end * d, q = mid + lane * (2.3 + k() * 0.5), out = along === 'x' ? Math.PI / 2 : 0, yaw = out + (end > 0 ? 0 : Math.PI) + (k() - 0.5) * 0.3; FAR_CARS.push({ x: along === 'x' ? p : q, z: along === 'x' ? q : p, yaw, tint: paints[Math.floor(k() * paints.length)], ...(k() < 0.25 && { van: true }) }) }
  }
  // ---- Blocks, between the roads and out past the corners
  const gaps = (along: 'x' | 'z'): Pair[] => { const across = along === 'x' ? SOUTH : EAST, roads = ROADS.filter(r => r.along === along).sort((a, b) => a.from - b.from), out: Pair[] = []; let at = -across - (along === 'z' ? 0 : BEYOND); for (const r of roads) { out.push([at, r.from - 3]); at = r.to + 3 } out.push([at, across + (along === 'z' ? 0 : BEYOND)]); return out }
  for (const along of ['x', 'z'] as const) for (const end of [-1, 1] as const) {
    const at = place(along, end), towards = along === 'x' ? end > 0 ? 'w' : 'e' : end > 0 ? 'n' : 's', sides = along === 'x' ? 'ns' : 'we'
    for (const [a, b] of gaps(along)) {
      const k = dice(seed += 31), pave = at(0, BEYOND, a, b); ground('concrete', pave.x, pave.z, K - 0.01, '#77777a')
      // Two rows of them, and the ones behind are taller
      for (const [row, [near, far]] of ([[3.4, 19], [23, 41], [45, 66]] as const).entries()) for (let p = a; p < b - 7;) {
        let wide = 12 + k() * 10; if (b - p - wide < 9) wide = b - p; const t = at(near + k() * 1.6, far, p + 0.4, p + wide - 0.4), first = p === a, last = p + wide >= b - 0.1, faces = towards + (first ? sides[0] : '') + (last ? sides[1] : ''), h = 9 + k() * 9 + row * 6
        tower(t.x, t.z, h, tints[Math.floor(k() * tints.length)], skins[Math.floor(k() * skins.length)], faces, seed += 1)
        // Tanks, and whatever else gets left on a roof
        if (k() < 0.6) { const x = (t.x[0] + t.x[1]) / 2 + (k() - 0.5) * 5, z = (t.z[0] + t.z[1]) / 2 + (k() - 0.5) * 5; yard.draw(pen => pen.stand(x, h, z).rod('planks', [0, 1.2, 0], [0, 3.6, 0], 1.3, '#5a4a3a', 10).rod('planks', [0, 3.6, 0], [0, 4.4, 0], 1.4, '#4a3c30', 10, 0.05).box('rust', [1.9, 1.2, 1.9], [0, 0.6, 0], '#4c5254')) }
        p += wide
      }
    }
  }
}
interface Tools { yard: Yard; lamp: (x: number, y: number, z: number, kind: 'caged', colour: Triple, reach: number, flicker?: number) => void }
/** What people can walk into: roadworks across every road, and a fence along any part of the edge that has nothing else on it */
export function closeOff({ yard, lamp }: Tools) {
  const fence = fenceOn(yard)
  for (const [i, { along, end, mid, wide, edge }] of EXITS.entries()) {
    const p = edge - end * WORKS, turned = along === 'x' ? Math.PI / 2 : 0, spot = (off: number, inwards = 0): [number, number] => along === 'x' ? [p - end * inwards, mid + off] : [mid + off, p - end * inwards]
    // Three-sided lumps of concrete, end to end from kerb to kerb
    const n = Math.round(wide / 2.5), w = wide / n; for (let j = 0; j < n; j++) { const [x, z] = spot((j - (n - 1) / 2) * w), lean = ((j * 7 + i * 3) % 5 - 2) * 0.02; yard.solid({ x, z, hx: along === 'x' ? 0.32 : w / 2, hz: along === 'x' ? w / 2 : 0.32, bottom: 0, top: 1.02 }); yard.draw(pen => pen.stand(x, 0, z, turned + lean).box('concrete', [w - 0.06, 0.26, 0.62], [0, 0.13, 0], '#a3a096', [0, 0, 0], 'b', 1.2).box('concrete', [w - 0.06, 0.3, 0.42], [0, 0.41, 0], '#a3a096', [0, 0, 0], 'b', 1.2).box('concrete', [w - 0.06, 0.46, 0.24], [0, 0.79, 0], '#aaa79c', [0, 0, 0], 'b', 1.2).box('hazard', [w - 0.2, 0.16, 0.26], [0, 0.86, 0], '#d0c49a', [0, 0, 0], 'tb', 1.2)) }
    // A trestle in front of that, with a lamp at each end that has not been told to stop
    const [bx, bz] = spot(0, 0.9), facing = along === 'x' ? -end * Math.PI / 2 : end > 0 ? Math.PI : 0; yard.solid({ x: bx, z: bz, hx: along === 'x' ? 0.12 : 2.7, hz: along === 'x' ? 2.7 : 0.12, bottom: 0, top: 1.5 })
    yard.draw(pen => { pen.stand(bx, 0, bz, facing); for (const y of [0.6, 1.02]) pen.box('hazard', [5.2, 0.28, 0.05], [0, y, 0], '#fff2c8', [0, 0, 0], '', 1.2); for (const s of [-1, 1]) for (const f of [-1, 1]) pen.box('rust', [0.07, 1.4, 0.06], [s * 2.3, 0.66, f * 0.16], '#6b716c', [f * 0.16, 0, 0]); for (const s of [-2.3, 2.3]) pen.rod('flat', [s, 1.28, 0], [s, 1.46, 0], 0.09, '#ff9a20', 8) })
    for (const s of [-2.3, 2.3]) { const [x, z] = spot(s, 0.9); lamp(x, 1.4, z, 'caged', [1.9, 0.95, 0.2], 6, 0.8) }
    const [sx, sz] = spot(0, 1.02); BOARDS.push({ text: CLOSED[i % CLOSED.length], at: [sx, 1.95, sz], yaw: facing, wide: 3.4, tall: 0.62, back: '#d9701c', ink: '#15130f', lit: true }); yard.draw(pen => { pen.stand(bx, 0, bz, facing); for (const s of [-1.5, 1.5]) pen.box('rust', [0.07, 2.4, 0.05], [s, 1.2, 0.03], '#5d6660') })
    // Cones, one of which has been hit
    for (const [off, inn, over] of [[-3.9, 2.1, 0], [-1.6, 2.8, 1], [1.7, 2.5, 0], [3.8, 2, 0]] as const) { const [x, z] = spot(off, inn); yard.draw(pen => { pen.stand(x, over ? 0.16 : 0, z, i + off).tip(over ? [Math.PI / 2 - 0.12, 0, 0] : [0, 0, 0]).box('flat', [0.38, 0.04, 0.38], [0, 0.02, 0], '#17181a').rod('flat', [0, 0.04, 0], [0, 0.34, 0], 0.14, '#e0561c', 9, 0.085).rod('flat', [0, 0.34, 0], [0, 0.46, 0], 0.085, '#e8e4d8', 9, 0.066).rod('flat', [0, 0.46, 0], [0, 0.68, 0], 0.066, '#e0561c', 9, 0.03) }) }
  }
  // Everywhere else that is not already the side of something
  const solids = [...yard.solids], walled = (x: number, z: number) => solids.some(s => s.top > 2.4 && s.bottom < 0.5 && Math.abs(x - s.x) < s.hx + 0.7 && Math.abs(z - s.z) < s.hz + 0.7), onRoad = (along: 'x' | 'z', a: number) => ROADS.some(r => r.along === along && a > r.from - 0.1 && a < r.to + 0.1)
  for (const along of ['x', 'z'] as const) for (const end of [-1, 1] as const) {
    const edge = end * ((along === 'x' ? EAST : SOUTH) - 0.25), most = along === 'x' ? SOUTH : EAST; let from: number | null = null
    for (let a = -most; a <= most + 0.01; a += 0.5) { const open = a < most && !onRoad(along, a) && !walled(along === 'x' ? edge : a, along === 'x' ? a : edge); if (open && from === null) from = a; if (!open && from !== null) { if (a - from > 0.9) { if (along === 'x') fence(edge, from, edge, a); else fence(from, edge, a, edge) } from = null } }
  }
}
