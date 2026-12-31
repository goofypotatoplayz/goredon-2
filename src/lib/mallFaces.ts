import { BufferAttribute, BufferGeometry, Path, Shape, ShapeGeometry } from 'three'
import type { Block, Bore, Plane, Skin } from './blocks'
import { MALL, WAITING } from './mall'
import { inLiner, LINER } from './liner'
import { groundAt, inPark, PARK, within } from './park'
import { roomAt } from './parkPlan'
import { inSilo, SILO } from './silo'
import { roundTo } from './solids'

/**
 * Every wall, floor and step somebody can see, one flat (or bent) piece at a time, and where the light on each is kept.
 * Drawn by the game and lit by scripts/bake-mall.ts. Both lay the pieces out with this, so the light always lands on the right wall.
 */
type V = [number, number, number]
type Line = readonly (readonly [number, number])[]
export interface Face {
  skin: Skin; tint: string
  /** A fan is the top or bottom of part of a ring. A bore is the lining of a tunnel. */
  kind: 'flat' | 'round' | 'fan' | 'bore'
  /** Flat: one corner, the two edges leaving it, and which way it faces. A hole is cut round the middle of the map; a disc is only its middle. */
  at: V; u: V; v: V; n: V; wide: number; tall: number; hole?: number; disc?: number; fine?: number
  /** Only what is inside this line, and none of what is inside those: metres from its corner, along its two edges */
  outline?: Line; cuts?: readonly Line[]
  /** Round: the middle of its foot, and whether it is seen from inside */
  r?: number; inside?: boolean
  /** Only part of the way round, in radians from +z towards +x. On a bore, from straight up. On a fan, `r0` is how far out it starts and `r` where it stops. */
  from?: number; to?: number; r0?: number
  /** Its place on the light sheet, in dots */
  lx: number; ly: number; lw: number; lh: number
}
type Piece = Omit<Face, 'lx' | 'ly' | 'lw' | 'lh'>
/** Metres of wall or floor one repeat of each picture covers: the size it really was when somebody photographed it */
export const SPAN: Record<Skin, number> = { plaster: 2.4, pink: 2.4, brick: 2.6, concrete: 2.6, terrazzo: 2.2, tile: 4.2, slate: 4, checker: 6, lino: 1.6, carpet: 1.4, boards: 2, screed: 2.6, ceiling: 4.8, step: 1.2, metal: 1.8, wood: 1.6, plank: 2, glass: 2.4, bamboo: 1.7, cane: 1.3, deck: 1.9, thatch: 1.6, sand: 3, painted: 1.6, formwork: 3.4, bunker: 3, oilfloor: 3, tread: 1.6, grate: 0.9, hull: 3.2, army: 1.8, hazard: 1.6, rust: 0.8, mahogany: 2.4, oak: 1.4, parquet: 2, teak: 2.2, marble: 3.2, runner: 1.6, damask: 1.9, velvet: 1.2, plating: 4, shipwhite: 4, boiler: 2.6, brass: 0.9, pooltile: 2.7, paving: 3, fibre: 2.2 }

const inside = (b: Block, x: number, y: number, z: number) => {
  if (b.unseen || b.skin === 'glass' || y < b.bottom - 1e-4 || y > b.top + 1e-4) return false
  if (b.round) { const d = Math.hypot(x - b.x, z - b.z); if (b.arc) { const a = roundTo(x - b.x, z - b.z, (b.arc[0] + b.arc[1]) / 2); if (a < b.arc[0] - 1e-4 || a > b.arc[1] + 1e-4) return false } return d < b.hx + 1e-4 && d > (b.hole ?? 0) - 1e-4 }
  if (b.yaw) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c - dz * s) < b.hx + 1e-4 && Math.abs(dx * s + dz * c) < b.hz + 1e-4 }
  return Math.abs(x - b.x) < b.hx + 1e-4 && Math.abs(z - b.z) < b.hz + 1e-4 && !(b.hole && Math.hypot(x - b.x, z - b.z) < b.hole)
}
/** Where on something curved a place is, and which way it faces there: `a` round it and `b` up, out or along it, each 0 to 1 */
export function onCurve(f: Pick<Face, 'kind' | 'at' | 'u' | 'n' | 'wide' | 'tall' | 'r' | 'r0' | 'from' | 'to' | 'inside'>, a: number, b: number, out: { p: V; n: V }) {
  const t = f.from! + (f.to! - f.from!) * a, s = Math.sin(t), c = Math.cos(t), { p, n } = out
  if (f.kind === 'fan') { const r = f.r0! + (f.r! - f.r0!) * b; p[0] = f.at[0] + s * r; p[1] = f.at[1]; p[2] = f.at[2] + c * r; n[0] = 0; n[1] = f.n[1]; n[2] = 0 }
  else if (f.kind === 'bore') { const x = f.u[0]; p[0] = f.at[0] + (x ? b * f.tall : s * f.r!); p[1] = f.at[1] + c * f.r!; p[2] = f.at[2] + (x ? s * f.r! : b * f.tall); n[0] = x ? 0 : -s; n[1] = -c; n[2] = x ? -s : 0 }
  else { const k = f.inside ? -1 : 1; p[0] = f.at[0] + s * f.r!; p[1] = f.at[1] + b * f.tall; p[2] = f.at[2] + c * f.r!; n[0] = s * k; n[1] = 0; n[2] = c * k }
  return out
}
const curve = { p: [0, 0, 0] as V, n: [0, 0, 0] as V }
function pieces(blocks: readonly Block[], planes: readonly Plane[], bores: readonly Bore[]): Piece[] {
  const out: Piece[] = [], afloat = blocks.some(b => inLiner(b.z)), park = blocks.some(b => inPark(b.z)), silo = afloat || blocks.some(b => inSilo(b.z)), room = park ? { x: 106, z0: PARK.z - 96, z1: PARK.z + 96 } : afloat ? { x: 24, z0: LINER.z - 80, z1: LINER.z + 80 } : silo ? { x: 60, z0: SILO.z - 60, z1: SILO.z + 60 } : blocks.some(b => b.z > 100) ? { x: WAITING.hx, z0: WAITING.z - WAITING.hz, z1: WAITING.z + WAITING.hz } : { x: MALL.x, z0: -MALL.z, z1: MALL.z }
  /** Where the ground stops, for places that go down into it */
  const ground = (x: number, z: number) => park ? groundAt(x, z) : silo && !afloat && Math.hypot(x - SILO.x, z - SILO.z) < SILO.pit.r ? -SILO.pit.deep : 0
  // Only what is within a few metres can be against anything
  const CELL = 6, near = new Map<number, Block[]>(), cell = (x: number, z: number) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL), NONE: Block[] = []
  for (const b of blocks) { const far = b.yaw ? Math.hypot(b.hx, b.hz) : 0, hx = far || b.hx, hz = far || (b.round ? b.hx : b.hz); for (let i = Math.floor((b.x - hx) / CELL); i <= Math.floor((b.x + hx) / CELL); i++) for (let j = Math.floor((b.z - hz) / CELL); j <= Math.floor((b.z + hz) / CELL); j++) { const key = i * 4096 + j, has = near.get(key); if (has) has.push(b); else near.set(key, [b]) } }
  // A face pressed against something else is never seen
  const buried = (p: Piece, mine: Block) => p.from !== undefined ? [0.02, 0.2, 0.4, 0.6, 0.8, 0.98].every(a => [0.06, 0.5, 0.94].every(b => { const { p: at, n } = onCurve(p, a, b, curve), x = at[0] + n[0] * 0.012, y = at[1] + n[1] * 0.012, z = at[2] + n[2] * 0.012; return y < ground(x, z) || (near.get(cell(x, z)) ?? NONE).some(o => o !== mine && inside(o, x, y, z)) })) : [[0.04, 0.04], [0.96, 0.04], [0.04, 0.96], [0.96, 0.96], [0.5, 0.5], [0.5, 0.06], [0.5, 0.94]].every(([a, b]) => {
    const x = p.at[0] + p.u[0] * a * p.wide + p.v[0] * b * p.tall + p.n[0] * 0.012, y = p.at[1] + p.u[1] * a * p.wide + p.v[1] * b * p.tall + p.n[1] * 0.012, z = p.at[2] + p.u[2] * a * p.wide + p.v[2] * b * p.tall + p.n[2] * 0.012
    return y < ground(x, z) || y > (room.z0 > 0 ? WAITING.height : park ? 60 : afloat ? 60 : silo ? SILO.top : 40) || Math.abs(x) > room.x || z < room.z0 || z > room.z1 || (near.get(cell(x, z)) ?? NONE).some(o => o !== mine && inside(o, x, y, z))
  })
  for (const p of planes) {
    const wide = p.x1 - p.x0, tall = p.z1 - p.z0, own = (line: Line): Line => line.map(([x, z]) => [x - p.x0, p.down ? z - p.z0 : p.z1 - z] as const)
    out.push({ skin: p.skin, tint: p.tint, kind: 'flat', at: [p.x0, p.y, p.down ? p.z0 : p.z1], u: [1, 0, 0], v: [0, 0, p.down ? 1 : -1], n: [0, p.down ? -1 : 1, 0], wide, tall, hole: p.hole, fine: p.fine, ...(p.outline && { outline: own(p.outline) }), ...(p.cuts && { cuts: p.cuts.map(own) }) })
  }
  for (const b of blocks) {
    if (b.unseen) continue
    const { skin, tint } = b, tall = b.top - b.bottom, want = (side: string) => b.faces === undefined || b.faces.includes(side)
    if (b.arc || b.yaw || (silo || park) && b.round) {
      // The faces of anything that is not square to the map, one by one
      const base = { skin, tint }, from = b.arc?.[0] ?? 0, to = b.arc?.[1] ?? Math.PI * 2, keep = (side: string, piece: Piece) => { if (want(side) && piece.wide > 0.003 && piece.tall > 0.003 && !buried(piece, b)) out.push(piece) }
      if (b.round) {
        const round = (r: number, inside: boolean): Piece => ({ ...base, kind: 'round', at: [b.x, b.bottom, b.z], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 0], wide: (to - from) * r, tall, r, inside, from, to }), fan = (up: boolean): Piece => ({ ...base, kind: 'fan', at: [b.x, up ? b.top : b.bottom, b.z], u: [1, 0, 0], v: [0, 0, 1], n: [0, up ? 1 : -1, 0], wide: (to - from) * b.hx, tall: b.hx - (b.hole ?? 0), r: b.hx, r0: b.hole ?? 0, from, to })
        keep('o', round(b.hx, false)); if (b.hole) keep('i', round(b.hole, true)); keep('t', fan(true)); keep('b', fan(false))
        if (b.arc) for (const [t, k] of [[from, -1], [to, 1]]) { const s = Math.sin(t), c = Math.cos(t), r = k > 0 ? b.hx : b.hole!; keep('e', { ...base, kind: 'flat', at: [b.x + s * r, b.bottom, b.z + c * r], u: [-k * s, 0, -k * c], v: [0, 1, 0], n: [k * c, 0, -k * s], wide: b.hx - b.hole!, tall }) }
      } else {
        const c = Math.cos(b.yaw!), s = Math.sin(b.yaw!), turn = (x: number, z: number): [number, number] => [x * c + z * s, -x * s + z * c]
        for (const [side, nx, nz, half, off] of [['X', 1, 0, b.hz, b.hx], ['x', -1, 0, b.hz, b.hx], ['Z', 0, 1, b.hx, b.hz], ['z', 0, -1, b.hx, b.hz]] as const) { const [ux, uz] = turn(nz, -nx), [wx, wz] = turn(nx, nz); keep(side, { ...base, kind: 'flat', at: [b.x + wx * off - ux * half, b.bottom, b.z + wz * off - uz * half], u: [ux, 0, uz], v: [0, 1, 0], n: [wx, 0, wz], wide: half * 2, tall }) }
        const [ux, uz] = turn(1, 0), [vx, vz] = turn(0, 1)
        keep('t', { ...base, kind: 'flat', at: [b.x - ux * b.hx + vx * b.hz, b.top, b.z - uz * b.hx + vz * b.hz], u: [ux, 0, uz], v: [-vx, 0, -vz], n: [0, 1, 0], wide: b.hx * 2, tall: b.hz * 2 }); keep('b', { ...base, kind: 'flat', at: [b.x - ux * b.hx - vx * b.hz, b.bottom, b.z - uz * b.hx - vz * b.hz], u: [ux, 0, uz], v: [vx, 0, vz], n: [0, -1, 0], wide: b.hx * 2, tall: b.hz * 2 })
      }
      continue
    }
    if (b.round) {
      out.push({ skin, tint, kind: 'round', at: [b.x, b.bottom, b.z], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 0], wide: Math.PI * 2 * b.hx, tall, r: b.hx })
      if (b.hole) out.push({ skin, tint, kind: 'round', at: [b.x, b.bottom, b.z], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 0], wide: Math.PI * 2 * b.hole, tall, r: b.hole, inside: true })
      const lid: Piece = { skin, tint, kind: 'flat', at: [b.x - b.hx, b.top, b.z + b.hx], u: [1, 0, 0], v: [0, 0, -1], n: [0, 1, 0], wide: b.hx * 2, tall: b.hx * 2, disc: b.hx, hole: b.hole }
      if (!buried(lid, b) || b.hole) out.push(lid)
      continue
    }
    const { x, z, hx, hz, bottom, top } = b, sides: [string, Piece][] = [
      ['X', { skin, tint, kind: 'flat', at: [x + hx, bottom, z + hz], u: [0, 0, -1], v: [0, 1, 0], n: [1, 0, 0], wide: hz * 2, tall }], ['x', { skin, tint, kind: 'flat', at: [x - hx, bottom, z - hz], u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0], wide: hz * 2, tall }],
      ['Z', { skin, tint, kind: 'flat', at: [x - hx, bottom, z + hz], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], wide: hx * 2, tall }], ['z', { skin, tint, kind: 'flat', at: [x + hx, bottom, z - hz], u: [-1, 0, 0], v: [0, 1, 0], n: [0, 0, -1], wide: hx * 2, tall }],
      ['t', { skin, tint, kind: 'flat', at: [x - hx, top, z + hz], u: [1, 0, 0], v: [0, 0, -1], n: [0, 1, 0], wide: hx * 2, tall: hz * 2 }], ['b', { skin, tint, kind: 'flat', at: [x - hx, bottom, z - hz], u: [1, 0, 0], v: [0, 0, 1], n: [0, -1, 0], wide: hx * 2, tall: hz * 2 }],
    ]
    for (const [side, piece] of sides) if (want(side) && !buried(piece, b)) out.push(piece)
  }
  for (const b of bores) { const low = Math.PI - Math.acos(b.up / b.r); out.push({ skin: b.skin, tint: b.tint, kind: 'bore', at: b.along === 'x' ? [b.from, b.y + b.up, b.at] : [b.at, b.y + b.up, b.from], u: b.along === 'x' ? [1, 0, 0] : [0, 0, 1], v: [0, 1, 0], n: [0, 0, 0], wide: low * 2 * b.r, tall: b.to - b.from, r: b.r, from: -low, to: low }) }
  return out
}
export interface LightSheet { width: number; height: number; /** Dots of light to a metre */ density: number }
export const SHEETS: Record<'mall' | 'beach' | 'silo' | 'liner' | 'park', LightSheet> = { park: { width: 2048, height: 2048, density: 6 }, liner: { width: 2048, height: 1536, density: 8 }, silo: { width: 2048, height: 1024, density: 9 }, mall: { width: 2048, height: 1536, density: 5.2 }, beach: { width: 1024, height: 512, density: 23 } }
/** Round the outside of the waterpark there is four times as much wall, and half as many dots to the metre of it */
const WING = 2.6
const dots = (p: Piece, density: number) => { if (p.fine) return p.fine; if (!inPark(p.at[2])) return density; const x = p.at[0] + (p.u[0] * p.wide + p.v[0] * p.tall) / 2 + p.n[0] * 0.3 - PARK.x, z = p.at[2] + (p.u[2] * p.wide + p.v[2] * p.tall) / 2 + p.n[2] * 0.3 - PARK.z, room = roomAt(x, z); return room === 'old' || room === 'hall' ? density : WING }
/** Finds every piece a place on the sheet, tallest first, in rows */
export function layFaces(blocks: readonly Block[], planes: readonly Plane[], { width, height, density }: LightSheet, bores: readonly Bore[] = []): Face[] {
  const faces = pieces(blocks, planes, bores).map(p => ({ ...p, lx: 0, ly: 0, lw: Math.min(width - 2, Math.max(2, Math.ceil(p.wide * dots(p, density)) + 1)), lh: Math.max(2, Math.ceil(p.tall * dots(p, density)) + 1) }))
  let x = 1, y = 1, row = 0
  for (const f of [...faces].sort((a, b) => b.lh - a.lh || b.lw - a.lw)) {
    if (x + f.lw + 1 > width) { x = 1; y += row + 1; row = 0 }
    f.lx = x; f.ly = y; x += f.lw + 1; row = Math.max(row, f.lh)
  }
  if (y + row + 1 > height) throw new Error(`The light needs ${y + row + 1} rows and has ${height}`)
  return faces
}
/** Changes whenever anything moved, so a test can say the light is out of date */
export function layoutPrint(faces: readonly Face[]) {
  let h = 2166136261
  for (const f of faces) for (const v of [...f.at, f.wide, f.tall, f.r ?? 0, f.hole ?? 0, f.lx, f.ly, ...(f.from !== undefined ? [f.from, f.to!] : []), ...[f.outline ?? [], ...f.cuts ?? []].flat(2)]) h = Math.imul(h ^ Math.round(v * 1000), 16777619) >>> 0
  return h.toString(16)
}
/** Whether a place on a face is part of it, or near enough to its edge to be worth lighting */
export function onFace(f: Face, u: number, v: number, slack = 0) {
  const close = (line: Line) => slack > 0 && line.some(([ax, ay], i) => { const [bx, by] = line[(i + 1) % line.length], dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(ax + dx * t - u, ay + dy * t - v) < slack })
  return !(f.outline && !within(f.outline, u, v) && !close(f.outline)) && !f.cuts?.some(c => within(c, u, v) && !close(c))
}
/** From a face's own 0 to 1, to the middle of the right dot */
const spot = (f: Face, a: number, b: number, sheet: LightSheet): [number, number] => [(f.lx + 0.5 + a * (f.lw - 1)) / sheet.width, (f.ly + 0.5 + b * (f.lh - 1)) / sheet.height]

/** One face as triangles, with its picture at life size and its light where it was put */
export function faceShape(f: Face, sheet: LightSheet): BufferGeometry {
  const span = SPAN[f.skin], pos: number[] = [], nor: number[] = [], uv: number[] = [], light: number[] = [], index: number[] = []
  if (f.from !== undefined) {
    // Bent one way only, so it is cut up that way and no other
    const turn = f.to! - f.from, steps = Math.max(1, Math.ceil(turn / (f.r! > 6 ? 0.055 : f.r! > 1 ? 0.2 : 0.5))), mid = (f.from + f.to!) / 2, ms = Math.sin(mid), mc = Math.cos(mid)
    for (let i = 0; i <= steps; i++) for (const b of [0, 1]) {
      const { p, n } = onCurve(f, i / steps, b, curve), dx = p[0] - f.at[0], dz = p[2] - f.at[2], round = turn * (i / steps) * f.r! / span * (f.inside ? -1 : 1)
      pos.push(...p); nor.push(...n); light.push(...spot(f, i / steps, b, sheet))
      // Flat plates keep their pattern straight, squared up to the middle of themselves
      if (f.kind === 'fan') uv.push((dx * mc - dz * ms) / span, (dx * ms + dz * mc) / span); else uv.push(round + (f.from * f.r! / span) % 1, f.kind === 'bore' ? b * f.tall / span : p[1] / span)
    }
    for (let i = 0; i < steps; i++) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
    // Checked against which way it says it faces, once, rather than reasoned about for every kind
    const [i, j, k] = index.slice(3), e = (q: number, w: number, o: number) => pos[q * 3 + o] - pos[w * 3 + o], cx = e(j, i, 1) * e(k, i, 2) - e(j, i, 2) * e(k, i, 1), cy = e(j, i, 2) * e(k, i, 0) - e(j, i, 0) * e(k, i, 2), cz = e(j, i, 0) * e(k, i, 1) - e(j, i, 1) * e(k, i, 0)
    if (cx * nor[i * 3] + cy * nor[i * 3 + 1] + cz * nor[i * 3 + 2] < 0) for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]]
  } else if (f.kind === 'round') {
    const r = f.r!, steps = Math.max(14, Math.min(72, Math.round(r * 14))), around = Math.max(1, Math.round(f.wide / span * 2) / 2)
    for (let i = 0; i <= steps; i++) for (const b of [0, 1]) {
      const t = i / steps, a = t * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), k = f.inside ? -1 : 1
      pos.push(f.at[0] + s * r, f.at[1] + b * f.tall, f.at[2] + c * r); nor.push(s * k, 0, c * k); uv.push(t * around * k, (f.at[1] + b * f.tall) / span); light.push(...spot(f, t, b, sheet))
    }
    for (let i = 0; i < steps; i++) { const a = i * 2; index.push(...(f.inside ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3])) }
  } else {
    const put = (a: number, b: number) => {
      const p = [0, 1, 2].map(k => f.at[k] + f.u[k] * a * f.wide + f.v[k] * b * f.tall)
      // Measured from the map, not from the face, so a floor carries on under a wall and out the other side
      pos.push(...p); nor.push(...f.n); uv.push((p[0] * f.u[0] + p[1] * f.u[1] + p[2] * f.u[2]) / span, (p[0] * f.v[0] + p[1] * f.v[1] + p[2] * f.v[2]) / span); light.push(...spot(f, a, b, sheet))
    }
    if (f.outline || f.cuts) {
      const shape = new Shape(), trace = (path: Path, line: Line) => { line.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y)); return path }
      trace(shape, f.outline ?? [[0, 0], [f.wide, 0], [f.wide, f.tall], [0, f.tall]]); for (const c of f.cuts ?? []) shape.holes.push(trace(new Path(), c))
      const flat = new ShapeGeometry(shape), at = flat.getAttribute('position')
      for (let i = 0; i < at.count; i++) put(at.getX(i) / f.wide, at.getY(i) / f.tall)
      index.push(...flat.index!.array); flat.dispose()
    } else if (f.hole || f.disc) {
      const shape = new Shape(), mx = f.wide / 2, my = f.tall / 2
      if (f.disc) shape.absarc(mx, my, f.disc, 0, Math.PI * 2); else shape.moveTo(0, 0).lineTo(f.wide, 0).lineTo(f.wide, f.tall).lineTo(0, f.tall)
      if (f.hole) shape.holes.push(new Path().absarc(mx, my, f.hole, 0, Math.PI * 2, true))
      const flat = new ShapeGeometry(shape, f.disc && f.disc < 3 ? 14 : 36), at = flat.getAttribute('position')
      for (let i = 0; i < at.count; i++) put(at.getX(i) / f.wide, at.getY(i) / f.tall)
      index.push(...flat.index!.array); flat.dispose()
    } else { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) put(a, b); index.push(0, 1, 2, 0, 2, 3) }
  }
  const shape = new BufferGeometry()
  for (const [name, data, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['uv1', light, 2]] as const) shape.setAttribute(name, new BufferAttribute(Float32Array.from(data), n))
  shape.setIndex(index)
  return shape
}
