/**
 * Works out the light on every corner in the arcade, and writes it down: from each lamp and each machine that still works, past
 * everything that is in the way, and once or twice more off whatever it lands on. Run it again whenever src/lib/arcade.ts or
 * src/lib/arcadeKit.ts moves anything (a test says so when it has been forgotten).
 *   bun scripts/bake-arcade.ts [quick]
 * Writes public/textures/btm/arcade-light.bin and the arcade's part of src/lib/bakedLight.json
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { resolve } from 'node:path'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Ray, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { ARCADE, ARCADE_LAMPS, ARCADE_PROBES, CABINETS } from '../src/lib/arcade'
import { arcadeParts, arcadePrint, takesLight } from '../src/lib/arcadeKit'
import { machineSheet, noticeSheet, pattern, screenAt, type Pattern } from '../src/lib/arcadeSheets'
import { packLight } from '../src/lib/cornerLight'

const parts = arcadeParts(), lit = parts.filter(p => takesLight(p.skin)), corners = lit.reduce((n, p) => n + p.shape.getAttribute('position').count, 0), probes = ARCADE_PROBES.map(p => new Vector3(p.x - ARCADE.x, p.y, p.z - ARCADE.z))
/** How much of a lamp gets anywhere. An eye that has been in here a minute sees by less than this. */
const WHOLE = 0.42
interface Source { x: number; y: number; z: number; nx: number; ny: number; nz: number; c: number[]; failing: boolean; reach: number; tube: number; yaw: number }
/** How bright a piece of a picture is on the whole, in daylight numbers */
const average = (data: Uint8Array, w: number, x0: number, y0: number, wide: number, tall: number) => { const sum = [0, 0, 0], c = new Color(); let n = 0; for (let y = y0; y < y0 + tall; y += 2) for (let x = x0; x < x0 + wide; x += 2) { const i = (y * w + x) * 4; c.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, 'srgb'); sum[0] += c.r; sum[1] += c.g; sum[2] += c.b; n++ } return sum.map(v => v / n) }
const sources = (() => {
  const out: Source[] = ARCADE_LAMPS.map(l => ({ x: l.x - ARCADE.x, y: l.y, z: l.z - ARCADE.z, nx: 0, ny: 0, nz: 0, c: new Color(l.colour).toArray().map(v => v * l.power), failing: l.flicker > 0, reach: Math.sqrt(l.power / 0.02), tube: l.kind === 'tube' ? 0.7 : 0, yaw: l.yaw ?? 0 }))
  // Every machine that is on lights up whoever is standing at it, and not much else
  const sheet = machineSheet(); for (const m of CABINETS) if (!m.dead && !m.down) { const [u0, , , v1] = screenAt(m.screen), glow = average(sheet.data, sheet.w, Math.round(u0 * sheet.w), Math.round((1 - v1) * sheet.h), 64, 64), s = Math.sin(m.yaw), k = Math.cos(m.yaw), most = Math.max(...glow, 0.01), p = 1.1 * Math.min(1, 0.35 + most) / most; out.push({ x: m.x + s * 0.3, y: 1.36, z: m.z + k * 0.3, nx: s, ny: 0.15, nz: k, c: glow.map(v => v * p), failing: false, reach: 5, tube: 0, yaw: 0 }) }
  return out
})()
const pos = new Float32Array(corners * 3), nor = new Float32Array(corners * 3), shade = new Float32Array(corners * 3)
const solid = (() => {
  // What it is made of, pulled a little way in from its own edges so a corner does not see the inside of the next wall
  const index: number[] = [], sheets = { machine: machineSheet(), notice: noticeSheet() }; let from = 0
  for (const { skin, shape } of lit) {
    const p = shape.getAttribute('position') as BufferAttribute, n = shape.getAttribute('normal') as BufferAttribute, c = shape.getAttribute('color') as BufferAttribute, uv = shape.getAttribute('uv') as BufferAttribute, ix = shape.index!, mid = new Float32Array(p.count * 3), count = new Uint16Array(p.count), one = skin === 'machine' || skin === 'notice' ? null : (() => { const s = pattern(skin as Pattern); return average(s.data, s.w, 0, 0, s.w, s.h) })()
    for (let t = 0; t < ix.count; t += 3) { const [a, b, d] = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)]; for (const v of [a, b, d]) { mid[v * 3] += (p.getX(a) + p.getX(b) + p.getX(d)) / 3; mid[v * 3 + 1] += (p.getY(a) + p.getY(b) + p.getY(d)) / 3; mid[v * 3 + 2] += (p.getZ(a) + p.getZ(b) + p.getZ(d)) / 3; count[v]++ } index.push(from + a, from + b, from + d) }
    for (let i = 0; i < p.count; i++) {
      const at = (from + i) * 3, x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = count[i] || 1, dx = mid[i * 3] / k - x, dy = mid[i * 3 + 1] / k - y, dz = mid[i * 3 + 2] / k - z, in_ = Math.min(0.35, 0.05 / Math.max(0.001, Math.hypot(dx, dy, dz)))
      pos[at] = x + dx * in_; pos[at + 1] = y + dy * in_; pos[at + 2] = z + dz * in_; nor[at] = n.getX(i); nor[at + 1] = n.getY(i); nor[at + 2] = n.getZ(i)
      const own = one ?? (() => { const s = sheets[skin as 'machine'], q = (Math.min(s.h - 1, Math.floor((1 - uv.getY(i)) * s.h)) * s.w + Math.min(s.w - 1, Math.floor(uv.getX(i) * s.w))) * 4, c = new Color().setRGB(s.data[q] / 255, s.data[q + 1] / 255, s.data[q + 2] / 255, 'srgb'); return [c.r, c.g, c.b] })()
      shade[at] = c.getX(i) * own[0]; shade[at + 1] = c.getY(i) * own[1]; shade[at + 2] = c.getZ(i) * own[2]
    }
    from += p.count
  }
  const all = new Float32Array(corners * 3); let at = 0; for (const { shape } of lit) { all.set(shape.getAttribute('position').array as Float32Array, at); at += shape.getAttribute('position').array.length }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(all, 3)); g.setIndex(index); return g
})()

if (!isMainThread) {
  const { share, of, straight, failing, next, held, heldFailing } = workerData as { share: number; of: number; straight: Float32Array; failing: Float32Array; next: Float32Array; held: Float32Array; heldFailing: Float32Array }
  const tree = new MeshBVH(solid, { maxLeafTris: 6 }), index = solid.index!, ray = new Ray(), a = new Vector3(), b = new Vector3(); let seed = 991 * (share + 1)
  const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647
  const shut = (x: number, y: number, z: number, dx: number, dy: number, dz: number, most: number) => { ray.origin.set(x, y, z); ray.direction.set(dx, dy, dz); const met = tree.raycastFirst(ray, DoubleSide, 0.0005, most); return !!met }
  const direct = (x: number, y: number, z: number, nx: number, ny: number, nz: number, tries: number, on: number[], off: number[], ball: boolean) => {
    on[0] = on[1] = on[2] = off[0] = off[1] = off[2] = 0
    for (const s of sources) {
      const far = Math.hypot(s.x - x, s.y - y, s.z - z); if (far > s.reach) continue
      for (let i = 0; i < tries; i++) {
        const along = s.tube ? (rnd() * 2 - 1) * s.tube : 0, ax = s.x + Math.sin(s.yaw) * along + (rnd() - 0.5) * 0.1 - x, ay = s.y - 0.04 + (rnd() - 0.5) * 0.06 - y, az = s.z + Math.cos(s.yaw) * along + (rnd() - 0.5) * 0.1 - z, d = Math.hypot(ax, ay, az), cos = ball ? 0.4 : (ax * nx + ay * ny + az * nz) / d
        if (cos <= 0) continue
        let k = cos / Math.max(0.09, d * d) * (1 - (d / s.reach) ** 4); if (s.nx || s.nz) k *= Math.max(0, -(ax * s.nx + ay * s.ny + az * s.nz) / d) * 2
        if (k < 1e-4 || k < 0 || shut(x, y, z, ax / d, ay / d, az / d, d - 0.13)) continue
        const to = s.failing ? off : on; for (let c = 0; c < 3; c++) to[c] += s.c[c] * k * WHOLE / tries
      }
    }
  }
  const on = [0, 0, 0], off = [0, 0, 0]
  parentPort!.on('message', ({ pass, rays }: { pass: 'direct' | 'gather' | 'probes'; rays: number }) => {
    const gather = (x: number, y: number, z: number, nx: number, ny: number, nz: number, ball: boolean) => {
      on[0] = on[1] = on[2] = 0
      for (let i = 0; i < rays; i++) {
        // Mostly the way it faces
        const u = rnd() * 2 - 1, t = rnd() * 6.2832, r = Math.sqrt(1 - u * u); let dx = r * Math.cos(t) + (ball ? 0 : nx), dy = u + (ball ? 0 : ny), dz = r * Math.sin(t) + (ball ? 0 : nz); const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l
        ray.origin.set(x, y, z); ray.direction.set(dx, dy, dz); const met = tree.raycastFirst(ray, DoubleSide, 0.0005, 40); if (!met) continue
        const f = met.faceIndex! * 3, v = [index.getX(f), index.getX(f + 1), index.getX(f + 2)]; a.set(nor[v[0] * 3], nor[v[0] * 3 + 1], nor[v[0] * 3 + 2]); if (a.dot(b.set(dx, dy, dz)) > 0) continue // The back of something
        for (let c = 0; c < 3; c++) { let sum = 0; for (const k of v) sum += straight[k * 3 + c] * shade[k * 3 + c]; on[c] += sum / 3 / rays }
      }
    }
    if (pass === 'probes') for (let i = share; i < probes.length; i += of) { const p = probes[i], first = [0, 0, 0]; direct(p.x, p.y, p.z, 0, 1, 0, 6, first, off, true); gather(p.x, p.y, p.z, 0, 1, 0, true); for (let c = 0; c < 3; c++) { held[i * 3 + c] = first[c] + on[c]; heldFailing[i * 3 + c] = off[c] } }
    else for (let i = share; i < corners; i += of) {
      const n = i * 3, nx = nor[n], ny = nor[n + 1], nz = nor[n + 2], x = pos[n] + nx * 0.012, y = pos[n + 1] + ny * 0.012, z = pos[n + 2] + nz * 0.012
      if (pass === 'direct') { direct(x, y, z, nx, ny, nz, rays, on, off, false); for (let c = 0; c < 3; c++) { next[n + c] = on[c]; failing[n + c] = off[c] } } else { gather(x, y, z, nx, ny, nz, false); for (let c = 0; c < 3; c++) next[n + c] = on[c] }
    }
    parentPort!.postMessage('done')
  })
} else {
  const quick = process.argv[2] === 'quick', began = Date.now(), shared = (n: number) => new Float32Array(new SharedArrayBuffer(n * 4)), straight = shared(corners * 3), failing = shared(corners * 3), next = shared(corners * 3), held = shared(probes.length * 3), heldFailing = shared(probes.length * 3), of = Math.max(1, cpus().length), log = (...say: unknown[]) => console.log(...say, `${((Date.now() - began) / 1000).toFixed(1)} s`)
  const crew = Array.from({ length: of }, (_, share) => new Worker(new URL(import.meta.url), { workerData: { share, of, straight, failing, next, held, heldFailing } }))
  const run = (order: object) => Promise.all(crew.map(one => new Promise<void>((done, failed) => { one.once('message', () => done()); one.once('error', failed); one.postMessage(order) })))
  await run({ pass: 'direct', rays: quick ? 1 : 5 }); const first = next.slice(); straight.set(first); log(corners, 'corners,', sources.length, 'lights, straight there')
  for (const rays of quick ? [8, 12] : [28, 28, 72]) { await run({ pass: 'gather', rays }); for (let i = 0; i < straight.length; i++) straight[i] = first[i] + next[i]; log(rays, 'rays each') }
  await run({ pass: 'probes', rays: quick ? 40 : 300 }); crew.forEach(one => one.terminate())
  const top = 2.4, code = (v: number) => Math.round(Math.sqrt(Math.min(1, v / top)) * 255), out = new Uint8Array(corners * 6)
  for (let i = 0; i < corners; i++) for (let c = 0; c < 3; c++) { out[i * 6 + c] = code(straight[i * 3 + c]); out[i * 6 + 3 + c] = code(failing[i * 3 + c]) }
  writeFileSync(resolve('public/textures/btm/arcade-light.bin'), packLight(out))
  const file = resolve('src/lib/bakedLight.json'), kept = JSON.parse(readFileSync(file, 'utf8')); kept.arcade = { print: arcadePrint(), top, props: Array.from(held, (v, i) => code(v + heldFailing[i] * 0.4).toString(16).padStart(2, '0')).join('') }; writeFileSync(file, `${JSON.stringify(kept)}\n`)
  const sorted = Array.from(straight).filter(v => v > 0).sort((a, b) => a - b); log('done. Middle', sorted[sorted.length >> 1].toFixed(4), 'brightest', sorted[sorted.length - 1].toFixed(2)); process.exit(0)
}
