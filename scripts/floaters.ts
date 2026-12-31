/**
 * Walks round one of BTM's maps looking for anything that is not touching anything, which is how you find out what is
 * hanging in mid-air. And, with `solid`, for anything that stops somebody where there is nothing to be seen.
 *   bun scripts/floaters.ts mall|beach|silo|liner|park [solid|loose] [from,to]
 * `from,to` is a stretch of it, south from its middle: the liner takes a minute to a quarter.
 */
import { readFileSync } from 'node:fs'
import { Mesh, Vector3, type BufferGeometry } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'meshoptimizer'
import { propMatrix, solidProps, type Block, type Plane, type Prop } from '../src/lib/blocks'
import { mallBlocks, mallPlanes, mallProps, mallSolids, PLINTH, waitingBlocks, waitingPlanes, waitingProps } from '../src/lib/mall'
import { SILO, siloBlocks, siloBores, siloPlanes, siloProps } from '../src/lib/silo'
import { siloParts } from '../src/lib/siloKit'
import { LINER, linerBlocks, linerPlanes, linerProps, linerSolids } from '../src/lib/liner'
import { linerParts } from '../src/lib/linerKit'
import { PARK, parkBlocks, parkPlanes, parkProps, parkSolids } from '../src/lib/park'
import { parkParts } from '../src/lib/parkKit'
import { statueParts } from '../src/lib/peanut'
import type { Solid } from '../src/lib/solids'

type Name = 'mall' | 'beach' | 'silo' | 'liner' | 'park'
type Parts = { skin: string; shape: BufferGeometry }[]
const CELL = 0.03, STEP = 0.028, NEAR = 0.05
const maps: Record<Name, { blocks: Block[]; planes: Plane[]; props: Prop[]; parts: () => Parts; at: [number, number, number]; solids?: Solid[] }> = {
  mall: { blocks: mallBlocks, planes: mallPlanes, props: mallProps, parts: statueParts, at: [0, PLINTH.top, 0], solids: mallSolids }, beach: { blocks: waitingBlocks, planes: waitingPlanes, props: waitingProps, parts: () => [], at: [0, 0, 0] }, silo: { blocks: siloBlocks, planes: siloPlanes, props: siloProps, parts: siloParts, at: [SILO.x, 0, SILO.z] },
  liner: { blocks: linerBlocks, planes: linerPlanes, props: linerProps, parts: linerParts, at: [LINER.x, 0, LINER.z], solids: linerSolids }, park: { blocks: parkBlocks, planes: parkPlanes, props: parkProps, parts: parkParts, at: [PARK.x, 0, PARK.z], solids: parkSolids },
}
const name = (process.argv[2] ?? 'liner') as Name, map = maps[name]
/** Every prop there is a model of */
async function models(sheet: string) {
  const bytes = readFileSync(`public/models/${sheet}-props.glb`), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), out = new Map<string, Vector3[][]>()
  const scene = await new Promise<import('three').Group>((done, failed) => loader.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, '', g => done(g.scene), failed))
  scene.updateMatrixWorld(true); scene.traverse(o => { if (!(o instanceof Mesh)) return; const key = o.name, tris = triangles(o.geometry as BufferGeometry); for (const t of tris) for (const v of t) v.applyMatrix4(o.matrixWorld); /* one by one: packed numbers stop at one */ out.set(key, [...(out.get(key) ?? []), ...tris]) }); return out
}
const triangles = (g: BufferGeometry) => { const at = g.getAttribute('position'), ix = g.index, n = ix ? ix.count : at.count, out: Vector3[][] = []; for (let i = 0; i < n; i += 3) out.push([0, 1, 2].map(k => new Vector3().fromBufferAttribute(at, ix ? ix.getX(i + k) : i + k))); return out }
/** Everything of one piece */
function pieces(tris: Vector3[][]) {
  const parent: number[] = [], find = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }, ids = new Map<string, number>(), key = (v: Vector3) => `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`, id = (v: Vector3) => { const k = key(v); let i = ids.get(k); if (i === undefined) { i = parent.length; parent.push(i); ids.set(k, i) } return i }
  const first = tris.map(t => { const [a, b, c] = t.map(id); parent[find(b)] = find(a); parent[find(c)] = find(a); return a }), groups = new Map<number, Vector3[][]>()
  tris.forEach((t, i) => { const g = find(first[i]); let list = groups.get(g); if (!list) groups.set(g, list = []); list.push(t) }); return [...groups.values()]
}
const things: { label: string; tris: Vector3[][] }[] = []
for (const p of map.props) { const all = (await cache(p.sheet)).get(p.k); if (!all) { console.log('no model of', p.k); continue } const m = propMatrix(p); things.push({ label: `prop ${p.k} at ${p.x.toFixed(2)} ${p.y.toFixed(2)} ${(p.z - map.at[2]).toFixed(2)}${p.tip ? ' tipped' : ''}`, tris: all.map(t => t.map(v => v.clone().applyMatrix4(m))) }) }
async function cache(sheet: string) { const known = (cache as unknown as { m?: Map<string, Awaited<ReturnType<typeof models>>> }); known.m ??= new Map(); if (!known.m.has(sheet)) known.m.set(sheet, await models(sheet)); return known.m.get(sheet)! }
for (const { skin, shape } of map.parts()) for (const tris of pieces(triangles(shape.clone().translate(...map.at)))) things.push({ label: `part ${skin}`, tris })
const [FROM, TO] = (process.argv[4] ?? '-999,999').split(',').map(Number), zs = (t: { tris: Vector3[][] }) => { let lo = Infinity, hi = -Infinity; for (const c of t.tris) for (const v of c) { lo = Math.min(lo, v.z); hi = Math.max(hi, v.z) } return [lo - map.at[2], hi - map.at[2]] }
const inside = things.filter(t => { const [lo, hi] = zs(t); return hi > FROM && lo < TO }); things.length = 0; things.push(...inside)
// Clear glass holds things up, but nobody walking into it has seen it
const glass = (b: Block) => b.skin === 'glass', shown = map.blocks.filter(b => !b.unseen)
let looking = false
/** How far a place is from the building itself */
const grid = new Map<number, (Block | Plane)[]>(), G = 2, drawer = (x: number, z: number) => (Math.floor(x / G) + 4096) * 8192 + Math.floor(z / G) + 4096
const file = (o: Block | Plane, x0: number, x1: number, z0: number, z1: number) => { for (let a = Math.floor((x0 - 0.1) / G); a <= Math.floor((x1 + 0.1) / G); a++) for (let b = Math.floor((z0 - 0.1) / G); b <= Math.floor((z1 + 0.1) / G); b++) { const k = (a + 4096) * 8192 + b + 4096; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(o) } }
for (const b of shown) { const r = b.yaw ? Math.hypot(b.hx, b.hz) : 0; file(b, b.x - (r || b.hx), b.x + (r || b.hx), b.z - (r || b.hz), b.z + (r || b.hz)) }
for (const p of map.planes) file(p, p.x0, p.x1, p.z0, p.z1)
function onBuilding(v: Vector3, near: number) {
  for (const o of grid.get(drawer(v.x, v.z)) ?? []) {
    if (looking && 'bottom' in o && glass(o)) continue
    if ('y' in o) { if (Math.abs(v.y - o.y) < near && v.x > o.x0 - near && v.x < o.x1 + near && v.z > o.z0 - near && v.z < o.z1 + near && !(o.hole && Math.hypot(v.x - (o.x0 + o.x1) / 2, v.z - (o.z0 + o.z1) / 2) < o.hole - near)) return true; continue }
    if (v.y < o.bottom - near || v.y > o.top + near) continue
    let x = v.x - o.x, z = v.z - o.z; if (o.round) { const d = Math.hypot(x, z); if (d > o.hx + near || o.hole && d < o.hole - near) continue; if (o.arc) { const mid = (o.arc[0] + o.arc[1]) / 2; let t = Math.atan2(x, z) - mid; t -= Math.round(t / (Math.PI * 2)) * Math.PI * 2; if (Math.abs(t) > (o.arc[1] - o.arc[0]) / 2 + near / Math.max(0.3, d)) continue } return true }
    if (o.yaw) { const c = Math.cos(o.yaw), s = Math.sin(o.yaw), a = x * c - z * s; z = x * s + z * c; x = a }
    if (Math.abs(x) < o.hx + near && Math.abs(z) < o.hz + near) return true
  }
  if (name === 'silo') for (const b of siloBores) { const x = b.along === 'x' ? v.x : v.z, across = (b.along === 'x' ? v.z : v.x) - b.at, up = v.y - b.y - b.up; if (x > b.from - 0.1 && x < b.to + 0.1 && Math.abs(Math.hypot(across, up) - b.r) < 0.12) return true }
  return false
}
// A drawer for every three centimetres of anything
const SIZE = 1 << 25, keys = new Float64Array(SIZE).fill(-1), owner = new Int32Array(SIZE), slot = (k: number) => { let h = Math.floor((k * 0.6180339887498949 % 1) * SIZE); while (keys[h] !== -1 && keys[h] !== k) h = (h + 1) & (SIZE - 1); return h }, W = 1 << 14, cellOf = (x: number, y: number, z: number) => ((x + W / 2) * W + (z + W / 2)) * 4096 + y + 512
const parent = things.map((_, i) => i), GROUND = things.length; parent.push(GROUND)
const find = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }, join = (a: number, b: number) => { const p = find(a), q = find(b); if (p !== q) { if (p === find(GROUND)) parent[q] = p; else parent[p] = q } }
let used = 0
const spare = new Vector3()
things.forEach(({ tris }, me) => {
  // What goes on into the next stretch is somebody else's to worry about
  const [lo, hi] = zs(things[me]); let grounded = lo < FROM || hi > TO; if (grounded) join(GROUND, me)
  for (const [a, b, c] of tris) {
    const ab = b.distanceTo(a), ac = c.distanceTo(a), bc = c.distanceTo(b), n = Math.max(1, Math.ceil(Math.max(ab, ac, bc) / STEP))
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const u = i / n, v = j / n, x = a.x + (b.x - a.x) * u + (c.x - a.x) * v, y = a.y + (b.y - a.y) * u + (c.y - a.y) * v, z = a.z + (b.z - a.z) * u + (c.z - a.z) * v - map.at[2]
      const h = slot(cellOf(Math.round(x / CELL), Math.round(y / CELL), Math.round(z / CELL)))
      if (keys[h] === -1) { keys[h] = cellOf(Math.round(x / CELL), Math.round(y / CELL), Math.round(z / CELL)); owner[h] = me; if (++used > SIZE * 0.8) throw new Error('Too much of it') } else if (owner[h] !== me) join(owner[h], me)
      if (!grounded && (i + j) % 2 === 0 && onBuilding(spare.set(x, y, z + map.at[2]), NEAR)) { grounded = true; join(GROUND, me) }
    }
  }
})
// Next door counts as touching
for (let h = 0; h < SIZE; h++) { const k = keys[h]; if (k === -1) continue; const y = k % 4096, xz = Math.floor(k / 4096); for (let dx = 0; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) { if (dx === 0 && (dz < 0 || dz === 0 && dy <= 0)) continue; const t = slot((xz + dx * W + dz) * 4096 + y + dy); if (keys[t] !== -1 && owner[t] !== owner[h]) join(owner[t], owner[h]) } }
const loose = new Map<number, number[]>(); things.forEach((_, i) => { const r = find(i); if (r !== find(GROUND)) loose.set(r, [...(loose.get(r) ?? []), i]) })
console.log(name, things.length, 'things,', loose.size, 'of them hanging in the air')
/** How far it would fall, how far up whatever it ought to be hanging from is, and how far to the side the nearest wall is */
const gaps = (group: number[]) => {
  const mine = find(group[0]), best = [9, 9, 9], ways = [[[0, -1, 0]], [[0, 1, 0]], [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]], spots: Vector3[] = []; for (const i of group) for (const t of things[i].tris) for (const v of t) spots.push(v)
  const every = Math.max(1, Math.floor(spots.length / 500))
  for (let s = 0; s < spots.length; s += every) { const v = spots[s]; ways.forEach((dirs, w) => { for (const [dx, dy, dz] of dirs) for (let d = CELL; d < Math.min(best[w], 4); d += CELL) { const x = v.x + dx * d, y = v.y + dy * d, z = v.z + dz * d, k = keys[slot(cellOf(Math.round(x / CELL), Math.round(y / CELL), Math.round((z - map.at[2]) / CELL)))], o = k === -1 ? -1 : owner[slot(k)]; if (o >= 0 && find(o) !== mine || onBuilding(spare.set(x, y, z), 0.01)) { best[w] = d; break } } }) }
  return best.map(b => b > 4 ? '-' : b.toFixed(2)).join(' ')
}
for (const group of [...loose.values()].sort((a, b) => b.length - a.length)) { const lo = new Vector3(Infinity, Infinity, Infinity), hi = lo.clone().negate(); for (const i of group) for (const t of things[i].tris) for (const v of t) { lo.min(v); hi.max(v) } const f = (v: Vector3) => `${v.x.toFixed(2)} ${v.y.toFixed(2)} ${(v.z - map.at[2]).toFixed(2)}`; console.log(`  ${[...new Set(group.map(i => things[i].label))].slice(0, 4).join(' + ')} (${group.length})  ${f(lo)} -> ${f(hi)}  down/up/aside ${gaps(group)}`) }
if (process.argv[3] === 'solid' && map.solids) {
  // Anything that stops a hand has to have something drawn within reach of it
  const REACH = Math.round(0.24 / CELL), seen = (x: number, y: number, z: number) => { if (onBuilding(spare.set(x, y, z), 0.12)) return true; const a = Math.round(x / CELL), b = Math.round(y / CELL), c = Math.round((z - map.at[2]) / CELL); for (let i = -REACH; i <= REACH; i += 2) for (let j = -REACH; j <= REACH; j += 2) for (let k = -REACH; k <= REACH; k++) if (keys[slot(cellOf(a + i, b + k, c + j))] !== -1) return true; return false }
  looking = true
  const what = (s: Solid) => { const b = s as Block; if (b.skin) return `${b.skin}${b.unseen ? ', never drawn' : ''}`; let near = 1.5, k = '?'; for (const p of map.props) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < near && p.y > s.bottom - 1.5 && p.y < s.top + 0.5) { near = d; k = p.k + (p.tip ? ' tipped' : '') } } return k }
  for (const s of map.solids) {
    if (s.z - map.at[2] < FROM || s.z - map.at[2] > TO) continue
    let bad = 0, all = 0; const c = Math.cos(s.yaw ?? 0), n = Math.sin(s.yaw ?? 0), put = (x: number, y: number, z: number) => { all++; if (!seen(s.x + x * c + z * n, y, s.z - x * n + z * c)) bad++ }, mid = (s.bottom + s.top) / 2, tall = s.top - s.bottom
    for (const [u, y] of [[-0.8, mid], [0, mid], [0.8, mid], [0, s.bottom + tall * 0.1], [0, s.top - tall * 0.1]] as const) if (s.round) { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.1; if (s.arc) { const t = s.arc[0] + (s.arc[1] - s.arc[0]) * (k + 0.5) / 8; put(Math.sin(t) * s.hx, y, Math.cos(t) * s.hx) } else put(Math.sin(a) * s.hx, y, Math.cos(a) * s.hx) } } else { put(s.hx, y, s.hz * u); put(-s.hx, y, s.hz * u); put(s.hx * u, y, s.hz); put(s.hx * u, y, -s.hz) }
    if (bad / all > 0.3) console.log(`  unseen but solid ${what(s)} ${Math.round(bad / all * 100)}%: ${s.x.toFixed(2)} ${(s.z - map.at[2]).toFixed(2)} from ${s.bottom.toFixed(2)} to ${s.top.toFixed(2)}, half ${s.hx.toFixed(2)} by ${s.hz.toFixed(2)}${s.round ? ' round' : ''}`)
  }
}
