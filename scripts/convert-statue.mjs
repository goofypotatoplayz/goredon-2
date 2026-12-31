/**
 * The fallen angel the player sent in, turned to stone. Reads the unpacked folder with FallenAngel.obj in it.
 *   node scripts/convert-statue.mjs <folder> public/models/abaddon.glb <path to the sharp package>
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { Vector3 } from 'three'
import { writePlain } from './lib/plainGlb.mjs'

const [folder, output, sharpPath] = process.argv.slice(2), TALL = 2.5
const sharp = createRequire(import.meta.url)(resolve(sharpPath))
const v = [], vt = [], vn = [], corners = new Map(), positions = [], normals = [], uvs = [], indices = []
let skin = 0
for (const line of readFileSync(join(folder, 'FallenAngel.obj'), 'utf8').split('\n')) {
  const [word, ...rest] = line.trim().split(/\s+/)
  if (word === 'v') v.push(rest.map(Number))
  else if (word === 'vt') vt.push(rest.map(Number))
  else if (word === 'vn') vn.push(rest.map(Number))
  // Body on the left half of one picture, wings on the right half
  else if (word === 'usemtl') skin = rest[0].endsWith('chibang') ? 1 : 0
  else if (word === 'f') {
    const face = rest.map(corner => {
      const key = `${skin}/${corner}`
      if (!corners.has(key)) {
        const [a, b, c] = corner.split('/').map(n => Number(n) - 1), [tu, tw] = vt[b]
        corners.set(key, positions.length / 3)
        positions.push(...v[a]); normals.push(...(vn[c] ?? [0, 1, 0]))
        const wrap = n => { const f = n - Math.floor(n); return f === 0 && n > 0 ? 1 : f }
        uvs.push((skin + Math.min(0.998, Math.max(0.002, wrap(tu)))) / 2, 1 - wrap(tw))
      }
      return corners.get(key)
    })
    for (let i = 1; i + 1 < face.length; i++) indices.push(face[0], face[i], face[i + 1])
  }
}
const low = [0, 1, 2].map(k => { let m = Infinity; for (let i = k; i < positions.length; i += 3) m = Math.min(m, positions[i]); return m }), high = [0, 1, 2].map(k => { let m = -Infinity; for (let i = k; i < positions.length; i += 3) m = Math.max(m, positions[i]); return m })
console.log('as it came', low, high, 'body and wings', new Set(indices).size)
const scale = TALL / (high[1] - low[1]), p = Float32Array.from(positions, (value, i) => i % 3 === 1 ? (value - low[1]) * scale : value * scale)
const n = Float32Array.from(normals), one = new Vector3()
for (let i = 0; i < n.length; i += 3) one.set(n[i], n[i + 1], n[i + 2]).normalize().toArray(n, i)

/** Paint becomes stone: no colour, less contrast, and grain. The pictures' alpha says how shiny the armour was, not where it ends, so it goes. */
async function stone(file) {
  const SIZE = 1024, { data } = await sharp(join(folder, file)).resize(SIZE, SIZE).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < data.length; i += 4) {
    const light = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255, grain = (random() - 0.5) * 0.09
    const shade = 0.36 + Math.sqrt(light) * 0.46 + grain
    data[i] = 255 * Math.min(1, shade * 0.98); data[i + 1] = 255 * Math.min(1, shade * 0.97); data[i + 2] = 255 * Math.min(1, shade * 0.92); data[i + 3] = 255
  }
  return sharp(data, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toBuffer()
}
const [body, wings] = await Promise.all([stone('e07_201.png'), stone('e07_201_chibang.png')])
const base = await sharp({ create: { width: 2048, height: 1024, channels: 3, background: '#777777' } }).composite([{ input: body, left: 0, top: 0 }, { input: wings, left: 1024, top: 0 }]).webp({ quality: 80 }).toBuffer()
writePlain(output, { name: 'Abaddon', extras: { source: 'Supplied by the owner of GORE-DON as fallen-angel.zip', changes: 'Turned to stone, resized, one texture' }, positions: p, normals: n, uvs: Float32Array.from(uvs), indices, images: { base }, material: { doubleSided: true, pbr: { metallicFactor: 0.02, roughnessFactor: 0.88 } } })
