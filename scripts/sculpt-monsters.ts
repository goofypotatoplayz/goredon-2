/**
 * Sculpts every monster, and the bones in everybody else, and writes them down for the game to load: public/models/btm/<which>.bin
 *   bun scripts/sculpt-monsters.ts <node_modules with meshoptimizer> <molten|dredge|coil|bones|gunner|subject09|enforcer|gantry|peanut|outlaw|guard> [only these parts]
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { BufferGeometry, Vector3 } from 'three'
import { writeFar } from './sculpt-far'
import { Clay, open, clamp, type V } from './sculpt/clay'
import { molten } from './sculpt/molten'
import { dredge } from './sculpt/dredge'
import { coil } from './sculpt/coil'
import { bones } from './sculpt/bones'
import { soften } from './sculpt/soften'
import type { Surface } from '../src/lib/mallLook'

export interface Cast { skin: Surface; clay: Clay; /** Metres to a square before it is thinned out */ fine: number; /** Triangles to leave */ keep: number; /** How hot a place is, 0 to 1. Slag only. */ heat?: (x: number, y: number, z: number, n: V) => number; /** Metres one picture of its surface covers */ span?: number; /** Dirt, scorching, what a crack is full of: its colour is multiplied by this */ stain?: (x: number, y: number, z: number, n: V) => V }
export interface Model { [part: string]: { cast: Cast[]; hard?: { skin: Surface; shape: BufferGeometry }[] } }
const SPAN: Partial<Record<Surface, number>> = { slag: 0.75, brass: 0.7, bone: 0.4, canvas: 0.36, weed: 0.35, rust: 0.8, rust2: 0.8, iron: 0.6, porcelain: 0.55 }
const [modules, which, ...only] = process.argv.slice(2), { MeshoptSimplifier } = await import(join(resolve(modules), 'meshoptimizer/index.js'))
await MeshoptSimplifier.ready
/** Put together out of boxes in src/lib, and made again out of clay here */
const SOFT: Record<string, () => Promise<Model>> = {
  gunner: async () => soften((await import('../src/lib/gunner')).gunnerParts), subject09: async () => soften((await import('../src/lib/subject')).subjectParts), outlaw: async () => soften((await import('../src/lib/outlaw')).outlawParts, {}, { shell: 7200, trunk: 14000, palm: 3600, finger: 900 }, 0.3), enforcer: async () => soften((await import('../src/lib/enforcer')).enforcerParts), gantry: async () => soften((await import('../src/lib/gantry')).gantryParts), peanut: async () => soften((await import('../src/lib/peanut')).monsterParts), guard: async () => soften((await import('../src/lib/guard')).guardParts),
}
interface Out { skin: Surface; at: number[]; n: number[]; uv: number[]; c: number[]; index: number[] }
function cast({ skin, clay, fine, keep, heat, span, stain }: Cast, solids: ((x: number, y: number, z: number) => number)[]): Out {
  const { at, index } = clay.skin(fine)
  // Pulled onto the surface it was only near
  for (let i = 0; i < at.length; i += 3) for (let k = 0; k < 2; k++) { const d = clay.d(at[i], at[i + 1], at[i + 2]), n = clay.out(at[i], at[i + 1], at[i + 2]), m = clamp(d, -fine * 0.5, fine * 0.5); at[i] -= n[0] * m; at[i + 1] -= n[1] * m; at[i + 2] -= n[2] * m }
  const [thin] = MeshoptSimplifier.simplify(index, at, 3, Math.min(index.length, keep * 3), 0.03) as [Uint32Array]
  const out: Out = { skin, at: [], n: [], uv: [], c: [], index: [] }, known = new Map<string, number>(), looks = new Map<number, { n: V; c: V }>(), wide = span ?? SPAN[skin] ?? 0.8
  // Which way round its picture is put on goes by the neighbourhood, not by each triangle for itself, or it comes out as a quilt
  const many = thin.length / 3, beside: number[][] = Array.from({ length: many }, () => []), edges = new Map<string, number>(); let lean = new Float64Array(many * 3)
  for (let t = 0; t < many; t++) for (let e = 0; e < 3; e++) { const a = thin[t * 3 + e], b = thin[t * 3 + (e + 1) % 3], key = a < b ? `${a}/${b}` : `${b}/${a}`, other = edges.get(key); if (other === undefined) edges.set(key, t); else { beside[t].push(other); beside[other].push(t) } }
  for (let t = 0; t < many; t++) { const [a, b, c] = [0, 1, 2].map(k => { const i = thin[t * 3 + k] * 3; return new Vector3(at[i], at[i + 1], at[i + 2]) }), n = b.sub(a).cross(c.sub(a)); lean[t * 3] = Math.abs(n.x); lean[t * 3 + 1] = Math.abs(n.y); lean[t * 3 + 2] = Math.abs(n.z) }
  for (let round = 0; round < 14; round++) { const next = lean.slice(); for (let t = 0; t < many; t++) for (const o of beside[t]) for (let k = 0; k < 3; k++) next[t * 3 + k] += lean[o * 3 + k]; for (let t = 0; t < many; t++) { const w = 1 / (1 + beside[t].length); for (let k = 0; k < 3; k++) next[t * 3 + k] *= w } lean = next }
  for (let t = 0; t < thin.length; t += 3) {
    const p = [thin[t], thin[t + 1], thin[t + 2]], q = p.map(i => { let l = looks.get(i); if (!l) { const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2], n = clay.out(x, y, z), sky = open(solids, x, y, z, n), paint = clay.colour(x, y, z), dirt = stain?.(x, y, z, n) ?? [1, 1, 1], tint = [paint[0] * dirt[0], paint[1] * dirt[1], paint[2] * dirt[2]], k = 0.12 + 0.88 * sky ** 1.25; looks.set(i, l = { n, c: heat ? [tint[0] * k, tint[1] * k, heat(x, y, z, n)] : [tint[0] * k, tint[1] * k, tint[2] * k] }) } return l }), s = [lean[t], lean[t + 1], lean[t + 2]], axis = s[0] > s[1] && s[0] > s[2] ? 0 : s[1] > s[2] ? 1 : 2
    p.forEach((i, j) => { const key = `${i}/${axis}`; let v = known.get(key); if (v === undefined) { known.set(key, v = out.at.length / 3); const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2]; out.at.push(x, y, z); out.n.push(...q[j].n); out.c.push(...q[j].c); out.uv.push(...(axis === 0 ? [z / wide + 0.37, y / wide] : axis === 1 ? [x / wide, z / wide + 0.61] : [x / wide, y / wide])) } out.index.push(v) })
  }
  return out
}
function hard({ skin, shape }: { skin: Surface; shape: BufferGeometry }, solids: ((x: number, y: number, z: number) => number)[]): Out {
  const a = shape.getAttribute('position'), n = shape.getAttribute('normal'), uv = shape.getAttribute('uv'), c = shape.getAttribute('color'), out: Out = { skin, at: [...a.array], n: [...n.array], uv: uv ? [...uv.array] : new Array(a.count * 2).fill(0), c: [], index: shape.index ? [...shape.index.array] : Array.from({ length: a.count }, (_, i) => i) }
  for (let i = 0; i < a.count; i++) { const k = solids.length ? 0.15 + 0.85 * open(solids, a.getX(i), a.getY(i), a.getZ(i), [n.getX(i), n.getY(i), n.getZ(i)]) : 1; out.c.push(c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k) }
  return out
}
type Head = Record<string, { skin: string; verts: number; tris: number; lo: number[]; size: number[] }[]>
const started = Date.now(), model = await (async () => {
  if (which in SOFT) return SOFT[which]()
  return ({ molten, dredge, coil, bones } as Record<string, () => Model>)[which]()
})(), file = resolve(`public/models/btm/${which}.bin`), head: Head = {}, chunks: Record<string, Buffer> = {}
function pack(name: string) {
  const { cast: casts, hard: hards = [] } = model[name], solids = casts.map(c => c.clay.d), all = [...casts.map(c => cast(c, solids)), ...hards.map(h => hard(h, solids))].reduce<Out[]>((list, o) => {
    // One draw for each thing it is made of, however many bits of that there are
    const same = list.find(l => l.skin === o.skin); if (!same) return [...list, o]
    const from = same.at.length / 3; for (const k of ['at', 'n', 'uv', 'c'] as const) for (const v of o[k]) same[k].push(v); for (const i of o.index) same.index.push(i + from); return list
  }, [])
  const list: Head[string] = [], bits: Buffer[] = []
  for (const o of all) {
    const verts = o.at.length / 3, tris = o.index.length / 3, lo = [9, 9, 9], hi = [-9, -9, -9]
    if (verts > 65535) throw new Error(`${name} ${o.skin} has too many corners: ${verts}`)
    o.at.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v) })
    const size = hi.map((v, i) => Math.max(v - lo[i], 1e-5)), b = Buffer.alloc(verts * 16 + tris * 6 + tris % 2 * 2)
    for (let i = 0; i < verts; i++) for (let k = 0; k < 3; k++) { b.writeUInt16LE(Math.round((o.at[i * 3 + k] - lo[k]) / size[k] * 65535), i * 6 + k * 2); b.writeInt8(Math.round(clamp(o.n[i * 3 + k], -1, 1) * 127), verts * 10 + i * 3 + k); b.writeUInt8(Math.round(Math.sqrt(clamp(o.c[i * 3 + k])) * 255), verts * 13 + i * 3 + k) }
    for (let i = 0; i < verts * 2; i++) b.writeInt16LE(Math.round(clamp(o.uv[i] - Math.floor(o.uv[i & 1]), -7.9, 7.9) * 4096), verts * 6 + i * 2)
    o.index.forEach((v, i) => b.writeUInt16LE(v, verts * 16 + i * 2))
    bits.push(b); list.push({ skin: o.skin, verts, tris, lo: lo.map(v => +v.toFixed(5)), size: size.map(v => +v.toFixed(5)) })
  }
  return { list, bytes: Buffer.concat(bits) }
}
const names = only.length ? only : Object.keys(model)
if (process.env.SCULPT_OUT) {
  // One of several, doing its share
  for (const name of names) { const { list, bytes } = pack(name); writeFileSync(join(process.env.SCULPT_OUT, `${name}.json`), JSON.stringify(list)); writeFileSync(join(process.env.SCULPT_OUT, `${name}.bin`), bytes) }
  process.exit(0)
}
mkdirSync(resolve('public/models/btm'), { recursive: true })
// Parts that were not asked for stay as they were
if (existsSync(file)) { const old = readFileSync(file), long = old.readUInt32LE(0), was: Head = JSON.parse(old.subarray(4, 4 + long).toString()); let at = 4 + long; for (const [name, list] of Object.entries(was)) { let size = 0; for (const { verts, tris } of list) size += verts * 16 + tris * 6 + tris % 2 * 2; if (name in model) { head[name] = list; chunks[name] = Buffer.from(old.subarray(at, at + size)) } at += size } }
// Biggest first, three at a time
const spare = mkdtempSync(join(tmpdir(), 'sculpt-')), weight = (name: string) => model[name].cast.reduce((n, c) => n + c.keep, 0), queue = [...names].sort((a, b) => weight(b) - weight(a))
await Promise.all([0, 1, 2].map(async () => { for (let name = queue.shift(); name; name = queue.shift()) { const child = Bun.spawn(['bun', process.argv[1], modules, which, name], { env: { ...process.env, SCULPT_OUT: spare }, stdout: 'inherit', stderr: 'inherit' }); if (await child.exited) throw new Error(`${name} did not come out`); head[name] = JSON.parse(readFileSync(join(spare, `${name}.json`)).toString()); chunks[name] = readFileSync(join(spare, `${name}.bin`)) } }))
let words = JSON.stringify(head); while ((4 + words.length) % 4) words += ' '
const long = Buffer.alloc(4); long.writeUInt32LE(words.length)
writeFileSync(file, Buffer.concat([long, Buffer.from(words), ...Object.keys(head).map(name => chunks[name])]))
rmSync(spare, { recursive: true })
for (const name of names) console.log(name, head[name].map(h => `${h.skin} ${h.tris}`).join(', '))
console.log(file, `${Object.values(head).flat().reduce((n, h) => n + h.tris, 0)} triangles, ${((Date.now() - started) / 1000).toFixed(1)}s`)
if (which !== 'bones') await writeFar(which, modules)
