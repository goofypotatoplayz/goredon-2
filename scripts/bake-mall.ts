/**
 * Works out how light really gets about in the mall and the beach shop, and writes it down: moonlight through the ribs of the
 * dome, every steady lamp, the shadow under every bench, and light off one wall colouring the next. Run it again whenever
 * src/lib/mall.ts moves anything (a test says so when it has been forgotten).
 *   bun scripts/bake-mall.ts <node_modules with sharp> [mall|beach|silo|liner|park] [quick]
 * `quick` is speckled, and good enough to see whether a lamp is in the right place
 * The liner is done twice: once as it is, and once with nothing but lightning, which goes on a sheet of its own.
 * Writes public/textures/btm/{mall,beach,silo,liner}-light.webp, liner-flash.webp, {statue,silo,liner}-light.bin and src/lib/bakedLight.json
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { cpus } from 'node:os'
import { join, resolve } from 'node:path'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { BufferGeometry, Color, DoubleSide, Ray, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LAMPS, mallBlocks, mallPlanes, mallProps, MOONBEAM, PLINTH, ROTUNDA, SUNBEAM, WAITING, waitingBlocks, waitingPlanes, waitingProps } from '../src/lib/mall'
import { propBox, sizeOf, type Plane, type Prop, type PropKind } from '../src/lib/blocks'
import { GAP, PROBES, SILO, SILO_BEAM, SILO_LAMPS, siloBlocks, siloBores, siloPlanes, siloProps } from '../src/lib/silo'
import { siloParts } from '../src/lib/siloKit'
import { EMPTY, packLight } from '../src/lib/cornerLight'
import { DOME, FLASH_BEAM, LINER, LINER_BEAM, LINER_LAMPS, LINER_PROBES, linerBlocks, linerPlanes, linerProps } from '../src/lib/liner'
import { linerParts } from '../src/lib/linerKit'
import { domeGone, HALL, LIGHTS, paneGone, PARK, PARK_BEAM, PARK_LAMPS, PARK_PROBES, PARK_SHADE, parkBlocks, parkPlanes, parkProps, within } from '../src/lib/park'
import { parkParts } from '../src/lib/parkKit'
import { roomAt, ROOMS, SKYLIGHTS } from '../src/lib/parkPlan'
import { skyGone } from '../src/lib/parkShell'
import { MeshBVH } from 'three-mesh-bvh'
import { statueParts } from '../src/lib/peanut'
import { layFaces, layoutPrint, onCurve, onFace, SHEETS, type Face } from '../src/lib/mallFaces'

type Name = 'mall' | 'beach' | 'silo' | 'liner' | 'park'
/** How much light each surface gives back, roughly what its photograph averages */
const GIVES: Record<string, [number, number, number]> = { plaster: [0.2, 0.18, 0.13], pink: [0.28, 0.16, 0.13], brick: [0.3, 0.25, 0.21], concrete: [0.24, 0.24, 0.18], terrazzo: [0.3, 0.27, 0.2], tile: [0.26, 0.21, 0.17], slate: [0.17, 0.14, 0.11], checker: [0.15, 0.13, 0.13], lino: [0.18, 0.14, 0.09], carpet: [0.045, 0.04, 0.035], boards: [0.09, 0.07, 0.06], screed: [0.18, 0.15, 0.11], ceiling: [0.4, 0.37, 0.32], step: [0.12, 0.12, 0.12], metal: [0.13, 0.09, 0.07], wood: [0.12, 0.05, 0.02], plank: [0.14, 0.11, 0.09], glass: [0.05, 0.05, 0.05], pooltile: [0.34, 0.38, 0.34], paving: [0.2, 0.19, 0.15], fibre: [0.4, 0.42, 0.4], bamboo: [0.46, 0.34, 0.22], cane: [0.44, 0.34, 0.23], deck: [0.34, 0.25, 0.17], thatch: [0.42, 0.33, 0.2], sand: [0.45, 0.36, 0.25], painted: [0.12, 0.14, 0.15], formwork: [0.14, 0.135, 0.123], bunker: [0.131, 0.125, 0.087], oilfloor: [0.167, 0.133, 0.094], tread: [0.114, 0.072, 0.034], grate: [0.063, 0.047, 0.038], hull: [0.181, 0.13, 0.068], army: [0.075, 0.07, 0.024], hazard: [0.085, 0.041, 0.01], rust: [0.102, 0.073, 0.056], mahogany: [0.12, 0.055, 0.032], oak: [0.13, 0.085, 0.05], parquet: [0.14, 0.09, 0.055], teak: [0.17, 0.14, 0.11], marble: [0.26, 0.24, 0.2], runner: [0.08, 0.035, 0.03], damask: [0.13, 0.11, 0.075], velvet: [0.07, 0.02, 0.02], plating: [0.1, 0.075, 0.06], shipwhite: [0.3, 0.28, 0.235], boiler: [0.075, 0.055, 0.045], brass: [0.16, 0.12, 0.06] }
/** Things full of holes only stop some of the light. Things that hang stop none worth having. */
const SOLID: Partial<Record<PropKind, number>> = { cart: 0.35, rail: 0.7, railBare: 0.3, rack: 0.55, shelving: 0.5, cubbies: 0.7, wheelchair: 0.35, chair: 0.5, stool: 0.35, table: 0.45, ladder: 0.4, handtruck: 0.3, shrub: 0.35, shrubSmall: 0.25, fern: 0.35, nettle: 0.3, floorVine: 0.4, mallBench: 0.7, rubbleBig: 0.75, rubbleSmall: 0.6, palm: 0.2, aroid: 0.3, calathea: 0.35, barstool: 0.5, bench: 0.6, dummy: 0.4, dummyHeadless: 0.4, dummyBust: 0.5, duct: 0.9, fan: 0, fanBlades: 0, heap: 0.8, heapSmall: 0.7, tiki: 0.8, boardA: 0.9, boardB: 0.9, boardC: 0.9, bed: 0.4, storagecart: 0.5, toolcart: 0.7, swivel: 0.4, throne: 0.5, carver: 0.55, roundTable: 0.6, smallTable: 0.7, longTable: 0.7, lowTable: 0.7, console: 0.6, barrow: 0.3, armchair: 0.9 }
const NOTHING = new Set<PropKind>(['vineLong', 'vineShort', 'cables', 'wallVine', 'tubelight', 'cagelight', 'pendant', 'can', 'weed', 'weedSmall', 'twig', 'rat', 'fusebox', 'camera', 'hat', 'shell', 'ukulele', 'bananas', 'bowl', 'camcorder', 'dummyArm', 'nettleSmall', 'fernSmall', 'jacket', 'lifebuoy', 'anthurium', 'books', 'chain', 'cablesLong', 'papers', 'phone', 'wallLamp', 'alarm', 'gasmask', 'mic', 'clipboard', 'binder', 'pipeC', 'pipeValve', 'ductFan', 'boots', 'chandelier', 'chandelierShaded', 'hallLamp', 'candelabra', 'candelabraLow', 'goblet', 'pot', 'vase', 'vaseBrass', 'horse', 'bust', 'lion', 'landscape', 'townscape', 'oval', 'mirror', 'mantelClock', 'teaset', 'bottles', 'bottle', 'compass', 'oilLamp', 'stormLamp', 'staves', 'bucket', 'basket', 'telephone', 'spade', 'wrench', 'bulkhead', 'pipeS', 'pipeT', 'setting', 'silverware', 'ropeCoil', 'coalSpill', 'barnacles', 'barnaclesSmall', 'stand'])

interface Thing { x: number; z: number; hx: number; hz: number; lo: number; hi: number; cos: number; sin: number; round: boolean; hole: number; dense: number; faces: Int32Array; /** Part of a ring, and the lining of a tunnel, which is only ever hit from inside */ arc?: readonly [number, number]; bore?: { along: 'x' | 'z'; y: number; r: number; floor: number }; /** 1 for a floor or ceiling with nothing in it but itself */ sheet: boolean; /** Which parts of a floor with pools in it are there */ solid?: (x: number, z: number) => boolean }
const CELL = 2, OFF = 64, SPREAD = 160
/** Asked about by every ray there is, so it is worked out once for every few inches */
function mask(p: Plane, shift: number) {
  const EACH = 0.12, w = Math.ceil((p.x1 - p.x0) / EACH) + 1, h = Math.ceil((p.z1 - p.z0) / EACH) + 1, there = new Uint8Array(w * h), mx = (p.x0 + p.x1) / 2, mz = (p.z0 + p.z1) / 2
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const x = p.x0 + i * EACH, z = p.z0 + j * EACH; there[j * w + i] = !(p.outline && !within(p.outline, x, z)) && !p.cuts?.some(c => within(c, x, z)) ? 1 : 0 }
  return (x: number, z: number) => there[Math.min(h - 1, Math.max(0, Math.round((z + mz - p.z0) / EACH))) * w + Math.min(w - 1, Math.max(0, Math.round((x + mx - p.x0) / EACH)))] === 1
}
function world(name: Name, alone = false, flash = false) {
  const liner = name === 'liner', park = name === 'park', silo = name === 'silo' || liner || park, blocks = park ? parkBlocks : liner ? linerBlocks : silo ? siloBlocks : name === 'mall' ? mallBlocks : waitingBlocks, planes = park ? parkPlanes : liner ? linerPlanes : silo ? siloPlanes : name === 'mall' ? mallPlanes : waitingPlanes, props = park ? parkProps : liner ? linerProps : silo ? siloProps : name === 'mall' ? mallProps : waitingProps, faces = layFaces(blocks, planes, SHEETS[name], name === 'silo' ? siloBores : []), things: Thing[] = []
  const shift = name === 'beach' ? WAITING.z : park ? PARK.z : liner ? LINER.z : silo ? SILO.z : 0, where = new Map<string, number>(), key = (x: number, y: number, z: number, n: readonly number[]) => [x, y, z].map(v => v.toFixed(2)).join() + n.map(v => Number.isInteger(v) ? v : v.toFixed(3)).join()
  const curved = (kind: string, x: number, y: number, z: number, r: number, from: number, inside: boolean) => [kind, ...[x, y, z, r, from].map(v => v.toFixed(3)), inside].join()
  // Each side of each box, by where its middle is and which way it looks
  faces.forEach((f, i) => { if (f.from !== undefined) where.set(curved(f.kind, f.at[0], f.kind === 'fan' ? f.at[1] * f.n[1] : f.at[1], f.at[2], f.r!, f.from, !!f.inside), i); else if (f.kind === 'flat') where.set(key(f.at[0] + f.u[0] * f.wide / 2 + f.v[0] * f.tall / 2, f.at[1] + f.v[1] * f.tall / 2, f.at[2] + f.u[2] * f.wide / 2 + f.v[2] * f.tall / 2, f.n), i); else where.set(`${f.at.map(v => v.toFixed(2)).join()}${f.r!.toFixed(2)}${!!f.inside}`, i) })
  for (const b of blocks) {
    if (b.unseen || b.skin === 'glass') continue
    const y = (b.bottom + b.top) / 2, find = (x: number, h: number, z: number, n: readonly number[]) => where.get(key(x, h, z, n)) ?? -1, foot = `${[b.x, b.bottom, b.z].map(v => v.toFixed(2)).join()}`
    if (b.arc || b.yaw || silo && b.round) {
      const from = b.arc?.[0] ?? 0, got = (kind: string, h: number, r: number, inside: boolean) => where.get(curved(kind, b.x, h, b.z, r, from, inside)) ?? -1, end = (t: number, k: number) => { const r = (b.hx + b.hole!) / 2; return find(b.x + Math.sin(t) * r, y, b.z + Math.cos(t) * r, [k * Math.cos(t), 0, -k * Math.sin(t)]) }, c = Math.cos(b.yaw ?? 0), s = Math.sin(b.yaw ?? 0), side = (nx: number, nz: number, half: number) => { const wx = nx * c + nz * s, wz = -nx * s + nz * c; return find(b.x + wx * half, y, b.z + wz * half, [wx, 0, wz]) }
      things.push({ x: b.x, z: b.z - shift, hx: b.hx, hz: b.hz, lo: b.bottom, hi: b.top, cos: c, sin: b.round ? 0 : s, round: !!b.round, hole: b.hole ?? 0, dense: b.skin === 'grate' ? 0.45 : 1, sheet: false, ...(b.arc && { arc: b.arc }), faces: Int32Array.from(b.round ? [got('round', b.bottom, b.hx, false), got('round', b.bottom, b.hole ?? 0, true), b.arc ? end(b.arc[0], -1) : -1, b.arc ? end(b.arc[1], 1) : -1, got('fan', b.top, b.hx, false), got('fan', -b.bottom, b.hx, false)] : [side(1, 0, b.hx), side(-1, 0, b.hx), side(0, 1, b.hz), side(0, -1, b.hz), find(b.x, b.top, b.z, [0, 1, 0]), find(b.x, b.bottom, b.z, [0, -1, 0])]) })
      continue
    }
    things.push({ x: b.x, z: b.z - shift, hx: b.hx, hz: b.hz, lo: b.bottom, hi: b.top, cos: 1, sin: 0, round: !!b.round, hole: b.hole ?? 0, dense: 1, sheet: false, faces: Int32Array.from(b.round ? [where.get(`${foot}${b.hx.toFixed(2)}false`) ?? -1, where.get(`${foot}${(b.hole ?? 0).toFixed(2)}true`) ?? -1, -1, -1, find(b.x, b.top, b.z, [0, 1, 0]), -1] : [find(b.x + b.hx, y, b.z, [1, 0, 0]), find(b.x - b.hx, y, b.z, [-1, 0, 0]), find(b.x, y, b.z + b.hz, [0, 0, 1]), find(b.x, y, b.z - b.hz, [0, 0, -1]), find(b.x, b.top, b.z, [0, 1, 0]), find(b.x, b.bottom, b.z, [0, -1, 0])]) })
  }
  planes.forEach((p, i) => things.push({ x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 - shift, hx: (p.x1 - p.x0) / 2, hz: (p.z1 - p.z0) / 2, lo: p.down ? p.y : p.y - 0.004, hi: p.down ? p.y + 0.004 : p.y, cos: 1, sin: 0, round: false, hole: p.hole ?? 0, dense: 1, sheet: true, ...((p.outline || p.cuts) && { solid: mask(p, shift) }), faces: Int32Array.from([-1, -1, -1, -1, p.down ? -1 : i, p.down ? i : -1]) }))
  if (park && !alone) for (const s of PARK_SHADE) things.push({ x: s.x, z: s.z - shift, hx: s.hx, hz: s.hz, lo: s.bottom, hi: s.top, cos: Math.cos(s.yaw ?? 0), sin: Math.sin(s.yaw ?? 0), round: false, hole: 0, dense: 1, sheet: false, faces: new Int32Array(6).fill(-1) })
  if (name === 'silo') for (const b of siloBores) { const x = b.along === 'x', mid = (b.from + b.to) / 2, half = (b.to - b.from) / 2; things.push({ x: x ? mid : b.at, z: (x ? b.at : mid) - shift, hx: x ? half : b.r, hz: x ? b.r : half, lo: b.y, hi: b.y + b.up + b.r, cos: 1, sin: 0, round: false, hole: 0, dense: 1, sheet: true, bore: { along: b.along, y: b.y + b.up, r: b.r, floor: b.y }, faces: Int32Array.from([where.get(curved('bore', x ? b.from : b.at, b.y + b.up, x ? b.at : b.from, b.r, -(Math.PI - Math.acos(b.up / b.r)), false)) ?? -1, -1, -1, -1, -1, -1]) }) }
  for (const p of props) {
    const dense = SOLID[p.k] ?? (NOTHING.has(p.k) ? 0 : 1)
    if (!dense) continue
    const b = propBox(p, 0.86)
    things.push({ x: b.x, z: b.z - shift, hx: b.hx, hz: b.hz, lo: b.bottom + 0.01, hi: b.top, cos: Math.cos(b.yaw ?? 0), sin: Math.sin(b.yaw ?? 0), round: false, hole: 0, dense, sheet: false, faces: new Int32Array(6).fill(-1) })
  }
  // Mr. Peanut, more or less
  if (name === 'mall' && !alone) for (const [r, lo, hi] of [[0.55, PLINTH.top, 2.3], [1.0, 2.3, 4.6], [0.75, 4.6, 5], [0.95, 5, 7]]) things.push({ x: 0, z: 0, hx: r, hz: r, lo, hi, cos: 1, sin: 0, round: true, hole: 0, dense: 1, sheet: false, faces: new Int32Array(6).fill(-1) })
  const cells: number[][] = Array.from({ length: SPREAD * SPREAD }, () => [])
  things.forEach((t, i) => { const far = t.sin ? Math.hypot(t.hx, t.hz) : 0, hx = far || t.hx, hz = far || t.hz; for (let a = Math.floor((t.x - hx) / CELL) + OFF; a <= Math.floor((t.x + hx) / CELL) + OFF; a++) for (let b = Math.floor((t.z - hz) / CELL) + OFF; b <= Math.floor((t.z + hz) / CELL) + OFF; b++) if (a >= 0 && b >= 0 && a < SPREAD && b < SPREAD) cells[a * SPREAD + b].push(i) })
  const lamps = flash ? [] : name !== 'beach' ? (silo ? (park ? PARK_LAMPS : liner ? LINER_LAMPS : SILO_LAMPS).map(l => ({ ...l, z: l.z - shift })) : LAMPS).filter(l => !l.flicker).map(l => ({ x: l.x, y: l.y, z: l.z, c: new Color(l.colour).toArray().map(v => v * l.power), kind: l.kind, yaw: l.yaw ?? 0, reach: Math.sqrt(l.power / (silo ? 0.013 : 0.0022)) })) : [-3, 3].map(x => ({ x, y: WAITING.height - 1.3, z: -2, c: new Color('#ffca85').toArray().map(v => v * 2.2), kind: 'bare', yaw: 0, reach: 12 }))
  return { faces, things, cells, lamps, props, probes: park ? PARK_PROBES : liner ? LINER_PROBES : silo ? PROBES : [], shift, roof: park ? 33 : liner ? 38 : silo ? SILO.top + 0.5 : 16, flash }
}
type World = ReturnType<typeof world>

let seed = 1
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
const seen = new Int32Array(40000); let stamp = 0
/** Not in the list of things: he is only ever a shadow, and a little brown light */
const HIM = -2
const hit = { t: 0, thing: -1, side: 0 }
/** Him, when it is his turn: he throws shadows on himself */
let statue: MeshBVH | null = null
const ray = new Ray()
/** What got past the shelves and railings on the last `any` ray. Worked out rather than left to chance, which came out as mottling behind every shelf. */
let veil = 1
/** The first thing a ray meets within `most`. `any` stops at the first thing nothing gets through. */
function trace(w: World, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, most: number, any: boolean): boolean {
  stamp++; hit.t = most; hit.thing = -1; veil = 1
  if (statue && Math.hypot(ox, oz) < 4) { ray.origin.set(ox, oy, oz); ray.direction.set(dx, dy, dz); const met = statue.raycastFirst(ray, DoubleSide); if (met && met.distance > 1e-3 && met.distance < most) { if (any) return true; hit.t = met.distance; hit.side = 0; hit.thing = HIM } }
  let a = Math.floor(ox / CELL) + OFF, b = Math.floor(oz / CELL) + OFF
  const sa = dx > 0 ? 1 : -1, sb = dz > 0 ? 1 : -1, ta = dx ? Math.abs(CELL / dx) : Infinity, tb = dz ? Math.abs(CELL / dz) : Infinity
  let na = dx ? ((a - OFF + (dx > 0 ? 1 : 0)) * CELL - ox) / dx : Infinity, nb = dz ? ((b - OFF + (dz > 0 ? 1 : 0)) * CELL - oz) / dz : Infinity, from = 0
  while (a >= 0 && b >= 0 && a < SPREAD && b < SPREAD && from <= hit.t) {
    if (oy + dy * from > w.roof && dy > 0) break
    const to = Math.min(na, nb), ha = oy + dy * from, hb = to === Infinity ? dy > 0 ? 1e9 : -1e9 : oy + dy * to, least = Math.min(ha, hb) - 0.01, highest = Math.max(ha, hb) + 0.01
    for (const i of w.cells[a * SPREAD + b]) {
      if (seen[i] === stamp) continue
      const s = w.things[i]
      if (s.lo > highest || s.hi < least) continue
      seen[i] = stamp
      let x = ox - s.x, z = oz - s.z, ex = dx, ez = dz
      if (s.sin) { const u = x * s.cos - z * s.sin, v = x * s.sin + z * s.cos, p = ex * s.cos - ez * s.sin, q = ex * s.sin + ez * s.cos; x = u; z = v; ex = p; ez = q }
      const y0 = (s.lo - oy) / dy, y1 = (s.hi - oy) / dy, yn = Math.min(y0, y1), yf = Math.max(y0, y1)
      let t = -1, side = 0
      if (s.bore) {
        // Out through the lining, from inside. Its floor is somebody else's business.
        const g = s.bore, across = g.along === 'x' ? z : x, ea = g.along === 'x' ? ez : ex, up = oy - g.y, A = ea * ea + dy * dy, B = across * ea + up * dy, C = across * across + up * up - g.r * g.r, D = B * B - A * C
        if (D <= 0) continue
        t = (-B + Math.sqrt(D)) / A
        if (oy + dy * t < g.floor - 0.01 || Math.abs((g.along === 'x' ? x + ex * t : z + ez * t)) > (g.along === 'x' ? s.hx : s.hz)) continue
      } else if (s.arc) {
        // Every surface it has, nearest first
        const [f, g] = s.arc, mid = (f + g) / 2, half = (g - f) / 2, A = ex * ex + ez * ez, B = x * ex + z * ez, CC = x * x + z * z, best = { t: Infinity, side: 0 }
        const offer = (at: number, k: number) => { if (at < 1e-4 || at >= best.t) return; const px = x + ex * at, pz = z + ez * at, h = oy + dy * at; if (h < s.lo - 1e-5 || h > s.hi + 1e-5) return; const d = px * px + pz * pz; if (d < s.hole * s.hole - 1e-4 || d > s.hx * s.hx + 1e-4) return; let turn = Math.atan2(px, pz) - mid; turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2; if (Math.abs(turn) > half + 1e-5) return; best.t = at; best.side = k }
        for (const [r, k] of [[s.hx, 0], [s.hole, 1]]) { const D = B * B - A * (CC - r * r); if (D > 0) { const q = Math.sqrt(D); offer((-B - q) / A, k); offer((-B + q) / A, k) } }
        offer(y1, 4); offer(y0, 5)
        for (const [a, k] of [[f, 2], [g, 3]]) { const nx = Math.cos(a), nz = -Math.sin(a), n = ex * nx + ez * nz; if (Math.abs(n) > 1e-7) offer(-(x * nx + z * nz) / n, k) }
        if (best.t === Infinity) continue
        t = best.t; side = best.side
      } else if (s.round) {
        const A = ex * ex + ez * ez, B = x * ex + z * ez, C = x * x + z * z - s.hx * s.hx, D = B * B - A * C
        if (D < 0) continue
        const q = Math.sqrt(D), r0 = (-B - q) / A, r1 = (-B + q) / A
        const near = Math.max(r0, yn), far = Math.min(r1, yf)
        if (near > far || far < 1e-4) continue
        if (!s.hole) { t = near; side = near === r0 ? 0 : dy < 0 ? 4 : 5 }
        else {
          const E = B * B - A * (x * x + z * z - s.hole * s.hole), e = E > 0 ? Math.sqrt(E) : 0, h0 = E > 0 ? (-B - e) / A : Infinity, h1 = E > 0 ? (-B + e) / A : -Infinity
          if (near > 1e-4 && (near < h0 || near > h1)) { t = near; side = near === r0 ? 0 : dy < 0 ? 4 : 5 } else if (h1 > 1e-4 && h1 < far && h1 >= near) { t = h1; side = 1 }
        }
      } else {
        const x0 = (-s.hx - x) / ex, x1 = (s.hx - x) / ex, z0 = (-s.hz - z) / ez, z1 = (s.hz - z) / ez, xn = Math.min(x0, x1), zn = Math.min(z0, z1), near = Math.max(xn, yn, zn), far = Math.min(Math.max(x0, x1), yf, Math.max(z0, z1))
        if (near > far || far < 1e-4) continue
        t = near; side = near === xn ? ex > 0 ? 1 : 0 : near === zn ? ez > 0 ? 3 : 2 : dy < 0 ? 4 : 5
        if (s.hole && t > 0 && Math.hypot(x + ex * t, z + ez * t) < s.hole || s.solid && !s.solid(x + ex * t, z + ez * t)) continue
      }
      if (t < 1e-4 || t >= hit.t) continue
      if (s.dense < 1) { if (any) { veil *= 1 - s.dense; if (veil < 0.02) return true; continue } if (rnd() > s.dense) continue }
      if (any) return true
      hit.t = t; hit.thing = i; hit.side = side
    }
    if (na < nb) { from = na; na += ta; a += sa } else { from = nb; nb += tb; b += sb }
  }
  return hit.thing !== -1
}
/** What the outside is worth in one direction, once nothing in the building is in the way */
function outside(name: Name, x: number, y: number, z: number, dx: number, dy: number, dz: number, out: number[]) {
  if (name === 'beach') { const up = dy > 0 ? 1.0 : 0; if (up) { const k = 2.1 - dy * 0.8; out[0] = 0.78 * k; out[1] = 0.94 * k; out[2] = 1.2 * k } else { out[0] = 1.5; out[1] = 1.26; out[2] = 0.94 } return true }
  if (name === 'liner') {
    // Cloud, with a moon somewhere behind it; and under that a sea with nothing to say for itself. By lightning, all of it.
    if (dy < 0 || !skylight(x, y, z, dx, dy, dz)) { out[0] = 0.0022; out[1] = 0.003; out[2] = 0.0042; if (lightning) out[0] = out[1] = out[2] = 0.05; return true }
    if (lightning) { out[0] = out[1] = out[2] = 0.34 + 0.3 * Math.max(0, -(dx * FLASH_BEAM.x + dy * FLASH_BEAM.y + dz * FLASH_BEAM.z)); return true }
    out[0] = 0.0165; out[1] = 0.0225; out[2] = 0.033; return true
  }
  if (name === 'park') {
    // A clear night. Over the wall there is a bit of a glow from a town, and nothing else.
    if (dy < 0) { out[0] = 0.002; out[1] = 0.0026; out[2] = 0.003; return true }
    const k = overhead(x, y, z, dx, dy, dz) * (0.75 + 0.5 * dy) * 2.6; out[0] = (0.0135 + 0.008 * (1 - dy)) * k; out[1] = 0.0205 * k; out[2] = 0.034 * k; return true
  }
  if (dy <= 0.02 || !(name === 'silo' ? open(x, y, z, dx, dy, dz) : glazed(x, y, z, dx, dy, dz))) { out[0] = out[1] = out[2] = 0; return false }
  out[0] = 0.034; out[1] = 0.046; out[2] = 0.07
  return true
}
let lightning = false
/** Whether a ray that goes out over the grand staircase gets between the ribs. Most of the glass has gone; what is left lets it by. */
function skylight(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
  if (y > DOME.foot || dy <= 0) return true
  const at = (DOME.foot - y) / dy, px = x + dx * at, pz = z + dz * at - DOME.z, R = DOME.r
  if (Math.hypot(px, pz) > R) return true
  const ey = dy * R / DOME.tall, A = dx * dx + ey * ey + dz * dz, B = px * dx + pz * dz, C = px * px + pz * pz - R * R, t = (-B + Math.sqrt(Math.max(0, B * B - A * C))) / A, qx = px + dx * t, qz = pz + dz * t, flat = Math.hypot(qx, qz), round = Math.atan2(qx, qz) / (Math.PI * 2) * DOME.ribs, up = Math.asin(Math.min(1, ey * t / R)) / (Math.PI / 2) * (DOME.rings + 1)
  const torn = [2, 3, 4, 11].includes((Math.round(round) + DOME.ribs) % DOME.ribs) && up > 1.6
  return flat > 0.55 && (torn || Math.abs(round - Math.round(round)) * Math.PI * 2 / DOME.ribs * flat > 0.07) && (torn || Math.abs(up - Math.round(up)) * Math.PI / 2 / (DOME.rings + 1) * R > 0.06)
}
/** How much of the light along a ray gets in under the big roof: by one of the long lights in it, or by a window */
function roofed(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
  if (y > PARK.roof) return 1
  const at = (PARK.roof + 0.6 - y) / dy, px = x + dx * at, pz = z + dz * at, light = LIGHTS.at.findIndex(l => Math.abs(px - l) < LIGHTS.half)
  if (dy <= 0 || light < 0 || pz < LIGHTS.from || pz > LIGHTS.to) return 0.62
  const bay = (pz - LIGHTS.from) / LIGHTS.bay; if (Math.abs(bay - Math.round(bay)) * LIGHTS.bay < 0.05 || Math.abs(px - LIGHTS.at[light]) < 0.05) return 0
  return paneGone(light, Math.floor(bay), px < LIGHTS.at[light] ? -1 : 1) ? 1 : 0.5
}
/** How much of the light along a ray gets into the waterpark at all, from wherever in it that is */
function overhead(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
  const id = roomAt(x, z)
  if (id === 'old' || id === 'hall') return paned(x, y, z, dx, dy, dz)
  // The palm house is all glass, and most of that is green. Everywhere else has holes in its lid, or a window with bars on it.
  if (id === 'palms') return 0.5
  const at = (ROOMS[id].high + 0.75 - y) / dy, px = x + dx * at, pz = z + dz * at, n = dy > 0 ? SKYLIGHTS.findIndex(k => k.room === id && px > k.x0 && px < k.x1 && pz > k.z0 && pz < k.z1) : -1
  if (n < 0) return 0.62
  const k = SKYLIGHTS[n], wide = k.x1 - k.x0, long = k.z1 - k.z0, across = Math.max(1, Math.round(wide / 1.6)), down = Math.max(1, Math.round(long / 2))
  return skyGone(n, Math.floor((px - k.x0) / wide * across), Math.floor((pz - k.z0) / long * down)) ? 1 : 0.5
}
/** How much of the light along a ray gets through what is left of the dome over the wave pool */
function paned(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
  const { foot, r: R, tall, ribs, rings } = HALL.dome
  if (y > foot || dy <= 0 || z > HALL.z1 || Math.abs(x) > HALL.x1) return z < HALL.z1 && Math.abs(x) < HALL.x1 ? 1 : roofed(x, y, z, dx, dy, dz)
  const at = (foot - y) / dy, px = x + dx * at, pz = z + dz * at - HALL.dome.z
  if (Math.hypot(px, pz) > R) return roofed(x, y, z, dx, dy, dz)
  const ey = dy * R / tall, A = dx * dx + ey * ey + dz * dz, B = px * dx + pz * dz, C = px * px + pz * pz - R * R, t = (-B + Math.sqrt(Math.max(0, B * B - A * C))) / A, qx = px + dx * t, qz = pz + dz * t, flat = Math.hypot(qx, qz), round = (Math.atan2(qx, qz) / (Math.PI * 2) + 1) % 1, up = Math.asin(Math.min(1, ey * t / R)) / (Math.PI / 2)
  if (domeGone(round, up)) return 1
  const rib = round * ribs, ring = up * rings
  if (Math.abs(rib - Math.round(rib)) * Math.PI * 2 / ribs * flat < 0.09 || Math.abs(ring - Math.round(ring)) * Math.PI / 2 / rings * R < 0.07) return 0
  // Some panes have gone, and the rest have not been washed
  const pane = (Math.floor(rib) * 31 + Math.floor(ring) * 17) % 10; return pane < 3 ? 1 : 0.28 + pane * 0.03
}
/** Whether a ray leaves by the gap between the silo's doors */
function open(x: number, y: number, z: number, dx: number, dy: number, dz: number) { const t = (SILO.top - y) / dy, px = x + dx * t, pz = z + dz * t; return px > GAP[0] && px < GAP[1] && Math.hypot(px, pz) < SILO.r + SILO.wall }
/** Whether a ray leaves by the dome, and gets between its ribs */
function glazed(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
  const R = ROTUNDA.r, k = ROTUNDA.r / ROTUNDA.dome, cy = ROTUNDA.drum, at = (cy - y) / dy, px = x + dx * at, pz = z + dz * at
  if (Math.hypot(px, pz) > R) {
    // Not that high up: out through the straight sides, if there is a pane there
    const A = dx * dx + dz * dz, B = x * dx + z * dz, t = (-B + Math.sqrt(Math.max(0, B * B - A * (x * x + z * z - R * R)))) / A, h = y + dy * t, round = Math.atan2(x + dx * t, z + dz * t) / (Math.PI * 2) * ROTUNDA.panes, tall = (cy - ROTUNDA.glass) / 3, row = (h - ROTUNDA.glass) / tall
    return h > ROTUNDA.glass + 0.16 && Math.abs(round - Math.round(round)) * Math.PI * 2 / ROTUNDA.panes * R > 0.07 && Math.abs(row - Math.round(row)) * tall > 0.06
  }
  // On to the dome itself, squashed back into a ball
  const ey = dy * k, A = dx * dx + ey * ey + dz * dz, B = px * dx + pz * dz, C = px * px + pz * pz - R * R, t = (-B + Math.sqrt(Math.max(0, B * B - A * C))) / A, qx = px + dx * t, qz = pz + dz * t, qy = ey * t, round = Math.atan2(qx, qz) / (Math.PI * 2) * ROTUNDA.panes, high = Math.asin(Math.min(1, qy / R)) / (Math.PI / 2) * ROTUNDA.rows, flat = Math.hypot(qx, qz)
  const rib = Math.abs(round - Math.round(round)) * Math.PI * 2 / ROTUNDA.panes * flat, ring = Math.abs(high - Math.round(high)) * Math.PI / 2 / ROTUNDA.rows * R
  return rib > 0.1 && ring > 0.09 && flat > 0.7
}
const MOON = [0.62, 0.78, 1.12].map(v => v * 0.35), MOON_DOWN = MOON.map(v => v * 1.9), MOON_THIN = MOON.map(v => v * 0.5), MOON_CLEAR = MOON.map(v => v * 1.15), BOLT = [1.15, 1.15, 1.15], SUN = [3.6, 2.75, 1.7].map(v => v * 1.55)
/** Light straight from anything that makes it */
function direct(w: World, name: Name, x: number, y: number, z: number, nx: number, ny: number, nz: number, tries: number, out: number[], ball = false) {
  out[0] = out[1] = out[2] = 0
  const beam = name === 'park' ? PARK_BEAM : name === 'liner' ? lightning ? FLASH_BEAM : LINER_BEAM : name === 'mall' ? MOONBEAM : name === 'silo' ? SILO_BEAM : SUNBEAM, sun = name === 'park' ? MOON_CLEAR : name === 'liner' ? lightning ? BOLT : MOON_THIN : name === 'beach' ? SUN : name === 'silo' ? MOON_DOWN : MOON, soft = name === 'beach' ? 0.02 : 0.0045, facing = ball ? 0.4 : -(beam.x * nx + beam.y * ny + beam.z * nz)
  if (facing > 0) for (let i = 0; i < tries; i++) {
    const dx = -beam.x + (rnd() - 0.5) * soft * 2, dy = -beam.y + (rnd() - 0.5) * soft * 2, dz = -beam.z + (rnd() - 0.5) * soft * 2
    if (name === 'mall' && !glazed(x, y, z, dx, dy, dz) || name === 'silo' && !open(x, y, z, dx, dy, dz) || name === 'liner' && !skylight(x, y, z, dx, dy, dz)) continue
    const past = name === 'park' ? overhead(x, y, z, dx, dy, dz) : 1; if (past && !trace(w, x, y, z, dx, dy, dz, 60, true)) for (let k = 0; k < 3; k++) out[k] += sun[k] * facing * veil * past / tries
  }
  for (const l of w.lamps) {
    const ax = l.x - x, ay = l.y - y, az = l.z - z, far = Math.hypot(ax, ay, az)
    if (far > l.reach) continue
    const cos = ball ? 0.4 : (ax * nx + ay * ny + az * nz) / far
    if (cos <= -0.1) continue
    let shape = 1
    if (l.kind === 'tube') shape = ay > -0.05 ? 0.35 + 0.65 * Math.max(0, ay / far) : 0.12
    else if (l.kind === 'spot') { const tx = -l.x, ty = 4.6 - l.y, tz = -l.z, tl = Math.hypot(tx, ty, tz), aim = -(ax * tx + ay * ty + az * tz) / far / tl; shape = Math.max(0, Math.min(1, (aim - 0.8) / 0.12)) ** 1.5 + 0.012 }
    else if (l.kind === 'exit' || l.kind === 'sign') shape = 0.8
    if (shape < 0.01) continue
    let got = 0
    for (let i = 0; i < Math.min(3, tries); i++) {
      const along = l.kind === 'tube' ? (rnd() - 0.5) * 1.3 : 0, bx = ax + Math.cos(l.yaw) * 0 + (l.yaw ? along : 0) + (rnd() - 0.5) * 0.08, by = ay + (l.kind === 'tube' ? -0.02 : (rnd() - 0.5) * 0.08), bz = az + (l.yaw ? 0 : along) + (rnd() - 0.5) * 0.08, d = Math.hypot(bx, by, bz)
      if (!trace(w, x, y, z, bx / d, by / d, bz / d, d - 0.1, true)) got += veil
    }
    const e = got / Math.min(3, tries) * Math.max(0, cos) * shape / Math.max(0.12, far * far) * (1 - (far / l.reach) ** 4)
    for (let k = 0; k < 3; k++) out[k] += l.c[k] * e
  }
}
const bent = { p: [0, 0, 0] as [number, number, number], n: [0, 0, 0] as [number, number, number] }
const texel = (f: Face, i: number, j: number, p: number[], n: number[], lift = 0.015) => {
  const a = i / (f.lw - 1), b = j / (f.lh - 1)
  if (f.from !== undefined) { const e = Math.min(0.03 / f.wide, 0.4), g = Math.min(0.03 / f.tall, 0.4), on = onCurve(f, Math.min(1 - e, Math.max(e, a)), Math.min(1 - g, Math.max(g, b)), bent); for (let k = 0; k < 3; k++) { n[k] = on.n[k]; p[k] = on.p[k] + n[k] * lift } return true }
  if (f.kind === 'round') { const t = a * Math.PI * 2, s = f.inside ? -1 : 1; n[0] = Math.sin(t) * s; n[1] = 0; n[2] = Math.cos(t) * s; const r = f.r! + s * lift; p[0] = f.at[0] + Math.sin(t) * r; p[1] = f.at[1] + Math.min(0.995, Math.max(0.005, b)) * f.tall; p[2] = f.at[2] + Math.cos(t) * r; return true }
  // Kept a hair inside its own edges, or a corner sees nothing but the wall it is touching
  const e = Math.min(0.03 / f.wide, 0.4), g = Math.min(0.03 / f.tall, 0.4), u = Math.min(1 - e, Math.max(e, a)) * f.wide, v = Math.min(1 - g, Math.max(g, b)) * f.tall
  for (let k = 0; k < 3; k++) { n[k] = f.n[k]; p[k] = f.at[k] + f.u[k] * u + f.v[k] * v + f.n[k] * lift }
  if ((f.outline || f.cuts) && !onFace(f, u, v, 0.4)) return false
  if (f.disc || f.hole) { const d = Math.hypot(u - f.wide / 2, v - f.tall / 2); if (f.disc && d > f.disc + 0.35 || f.hole && d < f.hole - 0.35) return false; if (f.hole && d < f.hole + 0.02 && d > 1e-3) { const k = (f.hole + 0.03) / d; p[0] = f.at[0] + f.u[0] * (f.wide / 2 + (u - f.wide / 2) * k) + f.v[0] * (f.tall / 2 + (v - f.tall / 2) * k); p[2] = f.at[2] + f.u[2] * (f.wide / 2 + (u - f.wide / 2) * k) + f.v[2] * (f.tall / 2 + (v - f.tall / 2) * k) } }
  return true
}
function buried(w: World, x: number, y: number, z: number) {
  const a = Math.floor(x / CELL) + OFF, b = Math.floor(z / CELL) + OFF
  if (a < 0 || b < 0 || a >= SPREAD || b >= SPREAD) return true
  for (const i of w.cells[a * SPREAD + b]) { const s = w.things[i]; if (s.sheet || s.dense < 1 || s.sin || y <= s.lo || y >= s.hi) continue; const dx = x - s.x, dz = z - s.z; if (s.round) { const d = Math.hypot(dx, dz); if (d < s.hx && d > s.hole) { if (!s.arc) return true; const mid = (s.arc[0] + s.arc[1]) / 2; let turn = Math.atan2(dx, dz) - mid; turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2; if (Math.abs(turn) < (s.arc[1] - s.arc[0]) / 2) return true } } else if (Math.abs(dx) < s.hx && Math.abs(dz) < s.hz) { if (s.hole && Math.hypot(dx, dz) < s.hole) continue; return true } }
  return false
}
/** Light arriving off everything else, from what is already known to be landing on it */
function gather(w: World, name: Name, lit: Float32Array, W: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, rays: number, out: number[], ball = false) {
  out[0] = out[1] = out[2] = 0
  const s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a, tx = 1 + s * nx * nx * a, ty = s * b, tz = -s * nx, bx = b, by = s + ny * ny * a, bz = -ny, turn = rnd(), sky = [0, 0, 0]
  for (let i = 0; i < rays; i++) {
    let dx: number, dy: number, dz: number
    const r1 = (i + rnd()) / rays, r2 = (i * 0.61803398875 + turn) % 1 * Math.PI * 2
    if (ball) { dy = 1 - r1 * 2; const q = Math.sqrt(1 - dy * dy); dx = Math.cos(r2) * q; dz = Math.sin(r2) * q }
    else { const r = Math.sqrt(r1), u = Math.cos(r2) * r, v = Math.sin(r2) * r, h = Math.sqrt(1 - r1); dx = tx * u + bx * v + nx * h; dy = ty * u + by * v + ny * h; dz = tz * u + bz * v + nz * h }
    if (!dx) dx = 1e-6; if (!dy) dy = 1e-6; if (!dz) dz = 1e-6
    if (!trace(w, x, y, z, dx, dy, dz, 90, false)) { if (outside(name, x, y, z, dx, dy, dz, sky)) for (let k = 0; k < 3; k++) out[k] += sky[k]; continue }
    if (hit.thing === HIM) { out[0] += 0.02; out[1] += 0.015; out[2] += 0.009; continue }
    const face = w.things[hit.thing].faces[hit.side]
    if (face < 0) continue
    const f = w.faces[face], px = x + dx * hit.t, py = y + dy * hit.t, pz = z + dz * hit.t + w.shift
    let u: number, v: number
    if (f.from !== undefined) { const qx = px - f.at[0], qy = py - f.at[1], qz = pz - f.at[2], mid = (f.from + f.to!) / 2, bore = f.kind === 'bore', turn = (bore ? Math.atan2(f.u[0] ? qz : qx, qy) : Math.atan2(qx, qz)) - mid; u = 0.5 + (turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2) / (f.to! - f.from); v = f.kind === 'fan' ? (Math.hypot(qx, qz) - f.r0!) / f.tall : bore ? (f.u[0] ? qx : qz) / f.tall : qy / f.tall }
    else if (f.kind === 'round') { u = (Math.atan2(px - f.at[0], pz - f.at[2]) / (Math.PI * 2) + 1) % 1; v = (py - f.at[1]) / f.tall } else { const qx = px - f.at[0], qy = py - f.at[1], qz = pz - f.at[2]; u = (qx * f.u[0] + qy * f.u[1] + qz * f.u[2]) / f.wide; v = (qx * f.v[0] + qy * f.v[1] + qz * f.v[2]) / f.tall }
    const at = ((f.ly + Math.round(Math.min(1, Math.max(0, v)) * (f.lh - 1))) * W + f.lx + Math.round(Math.min(1, Math.max(0, u)) * (f.lw - 1))) * 3, g = GIVES[f.skin]
    for (let k = 0; k < 3; k++) out[k] += lit[at + k] * g[k]
  }
  for (let k = 0; k < 3; k++) out[k] /= rays
}

// ---- One of several, each doing every so many rows -----------------------------------------------
if (!isMainThread) {
  const { flash, name, share, of, lit, next, known, propLight, him } = workerData as { flash: boolean; him: Float32Array; name: Name; share: number; of: number; lit: Float32Array; next: Float32Array; known: Uint8Array; propLight: Float32Array }, w = world(name, false, flash), W = SHEETS[name].width, p = [0, 0, 0], n = [0, 0, 0], got = [0, 0, 0]
  lightning = flash
  parentPort!.on('message', ({ pass, rays }: { pass: 'direct' | 'gather' | 'props' | 'statue'; rays: number }) => {
    seed = 7919 * (share + 1) + rays
    if (pass === 'statue') {
      const silo = name === 'silo' || name === 'liner' || name === 'park', bare = name === 'park' ? world(name, true) : silo ? w : world('mall', true), shapes = (name === 'park' ? parkParts() : name === 'liner' ? linerParts() : silo ? siloParts() : statueParts()).map(s => { const g = new BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, s.shape.getAttribute(k)); g.setIndex(s.shape.index ?? Array.from({ length: s.shape.getAttribute('position').count }, (_, i) => i)); return g }), one = mergeGeometries(shapes), at = one.getAttribute('position'), nor = one.getAttribute('normal'), v = new Vector3()
      if (!silo) { one.translate(0, PLINTH.top, 0); statue = new MeshBVH(one) }
      const off = silo ? 0.05 : 0.02
      for (let i = share; i < at.count; i += of) { v.fromBufferAttribute(nor, i); const x = at.getX(i) + v.x * off, y = at.getY(i) + v.y * off, z = at.getZ(i) + v.z * off; direct(bare, name, x, y, z, v.x, v.y, v.z, 3, got); for (let k = 0; k < 3; k++) him[i * 3 + k] = got[k]; gather(bare, name, lit, W, x, y, z, v.x, v.y, v.z, rays, got); for (let k = 0; k < 3; k++) him[i * 3 + k] += got[k] }
      statue = null
    } else if (pass === 'props') w.props.forEach((prop: Prop, i) => {
      if (i % of !== share) return
      const b = propBox(prop), hangs = b.bottom > 2.4, y = hangs ? Math.max(b.bottom - 0.1, (b.bottom + b.top) / 2) : b.bottom + Math.min(0.9, (b.top - b.bottom) * 0.6) + 0.14, sum = [0, 0, 0], tries = sizeOf(prop.sheet, prop.k) ? 5 : 0
      // From a few places round it, since the middle of it is inside it
      let good = 0
      for (let t = 0; t < tries; t++) { const a = t / 5 * Math.PI * 2 + 0.4, r = Math.max(b.hx, b.hz) * 0.5 + 0.16, x = b.x + Math.cos(a) * r, z = b.z - w.shift + Math.sin(a) * r; if (buried(w, x, y, z)) continue; good++; direct(w, name, x, y, z, 0, 1, 0, 2, got, true); for (let k = 0; k < 3; k++) sum[k] += got[k]; gather(w, name, lit, W, x, y, z, 0, 1, 0, 90, got, true); for (let k = 0; k < 3; k++) sum[k] += got[k] }
      for (let k = 0; k < 3; k++) propLight[i * 3 + k] = good ? sum[k] / good : 0
    }), w.probes.forEach((p, i) => { if (i % of !== share) return; const z = p.z - w.shift; direct(w, name, p.x, p.y, z, 0, 1, 0, 4, got, true); const to = (w.props.length + i) * 3; for (let k = 0; k < 3; k++) propLight[to + k] = got[k]; gather(w, name, lit, W, p.x, p.y, z, 0, 1, 0, 200, got, true); for (let k = 0; k < 3; k++) propLight[to + k] += got[k] })
    else w.faces.forEach((f, at) => {
      for (let j = 0; j < f.lh; j++) {
        if ((at * 7 + j) % of !== share) continue
        for (let i = 0; i < f.lw; i++) {
          const to = (f.ly + j) * W + f.lx + i
          if (pass === 'gather' && !known[to]) continue
          if (!texel(f, i, j, p, n)) continue
          p[2] -= w.shift
          if (pass === 'direct') { if (buried(w, p[0], p[1], p[2])) continue; known[to] = 1; direct(w, name, p[0], p[1], p[2], n[0], n[1], n[2], rays, got) } else gather(w, name, lit, W, p[0], p[1], p[2], n[0], n[1], n[2], rays, got)
          for (let k = 0; k < 3; k++) next[to * 3 + k] = got[k]
        }
      }
    })
    parentPort!.postMessage('done')
  })
} else {
  const [modules, only, hurry] = process.argv.slice(2), sharp = createRequire(join(resolve(modules), 'x.js'))('sharp'), file = resolve('src/lib/bakedLight.json'), kept = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  for (const name of (only ? [only] : ['beach', 'mall', 'silo', 'liner', 'park']) as Name[]) for (const flash of name === 'liner' ? [false, true] : [false]) {
    const began = Date.now(), w = world(name, false, flash), parts = name === 'silo' ? siloParts : name === 'liner' ? linerParts : name === 'park' ? parkParts : statueParts, { width: W, height: H } = SHEETS[name], shared = (n: number) => new Float32Array(new SharedArrayBuffer(n * 4)), lit = shared(W * H * 3), next = shared(W * H * 3), propLight = shared((w.props.length + w.probes.length) * 3), known = new Uint8Array(new SharedArrayBuffer(W * H)), him = shared(name !== 'beach' ? parts().reduce((n, s) => n + s.shape.getAttribute('position').count * 3, 0) : 0), of = Math.max(1, cpus().length)
    const crew = Array.from({ length: of }, (_, share) => new Worker(new URL(import.meta.url), { workerData: { flash, name, share, of, lit, next, known, propLight, him } }))
    const run = (order: object) => Promise.all(crew.map(one => new Promise<void>((done, failed) => { one.once('message', () => done()); one.once('error', failed); one.postMessage(order) })))
    /** Corners inside a wall take after whatever is next to them */
    const spread = (data: Float32Array) => { const have = known.slice(); for (let round = 0; round < 6; round++) { const before = have.slice(); for (const f of w.faces) for (let j = 0; j < f.lh; j++) for (let i = 0; i < f.lw; i++) { const at = (f.ly + j) * W + f.lx + i; if (before[at]) continue; let count = 0; const sum = [0, 0, 0]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= f.lw || y >= f.lh) continue; const from = (f.ly + y) * W + f.lx + x; if (!before[from]) continue; count++; for (let k = 0; k < 3; k++) sum[k] += data[from * 3 + k] } if (count) { have[at] = 1; for (let k = 0; k < 3; k++) data[at * 3 + k] = sum[k] / count } } } }
    /** Takes the speckle out without letting light through a wall */
    const smooth = (data: Float32Array) => { const was = data.slice(); for (const f of w.faces) for (let j = 0; j < f.lh; j++) for (let i = 0; i < f.lw; i++) { const at = (f.ly + j) * W + f.lx + i; if (!known[at]) continue; let weight = 0; const sum = [0, 0, 0]; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= f.lw || y >= f.lh) continue; const from = (f.ly + y) * W + f.lx + x; if (!known[from]) continue; const k = 1 / (1 + (a * a + b * b) * 0.45); weight += k; for (let c = 0; c < 3; c++) sum[c] += was[from * 3 + c] * k } for (let c = 0; c < 3; c++) data[at * 3 + c] = sum[c] / weight } }
    await run({ pass: 'direct', rays: hurry ? 1 : name === 'beach' ? 10 : 5 }); spread(next)
    const straight = next.slice(); lit.set(straight); console.log(name, w.faces.length, 'faces', w.things.length, 'things, straight light', Date.now() - began)
    for (const rays of flash ? hurry ? [6, 10] : [16, 28] : hurry ? [6, 10, 14] : name === 'silo' || name === 'liner' || name === 'park' ? [16, 24, 32, 72] : name === 'mall' ? [16, 24, 72] : [32, 64, 220]) { await run({ pass: 'gather', rays }); smooth(next); spread(next); for (let i = 0; i < lit.length; i++) lit[i] = straight[i] + next[i]; console.log(name, rays, 'rays each', Date.now() - began) }
    await run({ pass: 'props', rays: 1 }); if (name !== 'beach') { await run({ pass: 'statue', rays: hurry ? name === 'liner' ? 3 : 6 : name === 'liner' ? 14 : name === 'silo' || name === 'park' ? 24 : 40 }); console.log('him', him.length / 3, 'corners', Date.now() - began) } crew.forEach(one => one.terminate())
    // Kept as square roots, so eight bits are enough for the dark end
    const values = Array.from(lit).filter(v => v > 0).sort((a, b) => a - b), top = Math.min(values[values.length - 1], values[Math.floor(values.length * 0.9995)], /** Past this it is white whatever it was, and the dark end can use the room */ name === 'silo' || name === 'liner' || name === 'park' ? 2.5 : Infinity), code = (v: number) => Math.round(Math.sqrt(Math.min(1, v / top)) * 255), dots = Buffer.alloc(W * H * 3)
    for (let i = 0; i < dots.length; i++) dots[i] = code(lit[i])
    // Lightning is all one colour, so one number does, and it goes in beside what is there already
    if (flash) {
      const one = Buffer.alloc(W * H); for (let i = 0; i < one.length; i++) one[i] = Math.round(Math.sqrt(Math.min(1, lit[i * 3])) * 255)
      await sharp(one, { raw: { width: W, height: H, channels: 1 } }).webp({ quality: 84, effort: 6 }).toFile(resolve('public/textures/btm/liner-flash.webp'))
      const seen = (v: number) => Math.round(Math.sqrt(Math.min(1, v)) * 255), bin = resolve('public/textures/btm/liner-light.bin'), was = readFileSync(bin).subarray(EMPTY), four = new Uint8Array(him.length / 3 * 4)
      for (let i = 0; i < him.length / 3; i++) { four.set(was.subarray(i * 3, i * 3 + 3), i * 4); four[i * 4 + 3] = seen(him[i * 3]) }
      writeFileSync(bin, packLight(four)); kept.liner.flash = Array.from({ length: propLight.length / 3 }, (_, i) => seen(propLight[i * 3]).toString(16).padStart(2, '0')).join(''); writeFileSync(file, `${JSON.stringify(kept)}\n`)
      console.log(name, 'lightning done', Date.now() - began, 'ms'); continue
    }
    await sharp(dots, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 92, smartSubsample: true, effort: 6 }).toFile(resolve(`public/textures/btm/${name}-light.webp`))
    if (name !== 'beach') writeFileSync(resolve(`public/textures/btm/${name === 'mall' ? 'statue' : name}-light.bin`), packLight(Uint8Array.from(him, code)))
    kept[name] = { print: layoutPrint(w.faces), top: +top.toFixed(4), props: Array.from(propLight, v => code(v).toString(16).padStart(2, '0')).join('') }
    // Somebody else may have done theirs since this began
    writeFileSync(file, `${JSON.stringify({ ...(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}), [name]: kept[name] })}\n`)
    console.log(name, 'done', Date.now() - began, 'ms, brightest', top.toFixed(3), 'middle', values[values.length >> 1].toFixed(4))
  }
  process.exit(0)
}
