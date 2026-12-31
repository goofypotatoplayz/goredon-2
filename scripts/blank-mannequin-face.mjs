/**
 * Wipes the head of the weathered Mannequin back to bare plastic: no eyes, no drips, no stained scalp. Only hairline cracks stay.
 *
 *   node scripts/blank-mannequin-face.mjs public/models/mannequin.glb <path to the sharp package>
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { openGlb } from './lib/glb.mjs'

const [path, sharpPath] = process.argv.slice(2)
const sharp = createRequire(import.meta.url)(resolve(sharpPath))
const { gltf, read } = openGlb(path), file = readFileSync(path), start = 28 + file.readUInt32LE(12)
const { attributes, indices } = gltf.meshes[0].primitives[0], points = read(attributes.POSITION), uvs = read(attributes.TEXCOORD_0), order = read(indices).map(i => i[0])
const picture = index => { const view = gltf.bufferViews[gltf.images[index].bufferView]; return file.subarray(start + (view.byteOffset ?? 0), start + (view.byteOffset ?? 0) + view.byteLength) }
const { data, info: { width, height } } = await sharp(picture(0)).removeAlpha().raw().toBuffer({ resolveWithObject: true })

// ---- How much of a head each texel is: nothing below the neck, everything above the jaw
const NECK = 1.5, JAW = 1.56, mask = new Float32Array(width * height)
for (let t = 0; t < order.length; t += 3) {
  const three = order.slice(t, t + 3), p = three.map(i => points[i]), q = three.map(i => [uvs[i][0] * width, uvs[i][1] * height])
  if (Math.max(...p.map(v => v[1])) < NECK || p.some(v => Math.abs(v[0]) > 0.16)) continue
  const area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1])
  if (Math.abs(area) < 1e-9) continue
  const [x0, x1, y0, y1] = [0, 1].flatMap(k => [Math.floor(Math.min(...q.map(v => v[k]))) - 2, Math.ceil(Math.max(...q.map(v => v[k]))) + 2])
  for (let y = Math.max(0, y0); y <= Math.min(height - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(width - 1, x1); x++) {
    const a = ((q[1][0] - x) * (q[2][1] - y) - (q[2][0] - x) * (q[1][1] - y)) / area, b = ((q[2][0] - x) * (q[0][1] - y) - (q[0][0] - x) * (q[2][1] - y)) / area, c = 1 - a - b
    if (Math.min(a, b, c) < -0.15) continue // A little past the edge, so no seam is left
    const up = a * p[0][1] + b * p[1][1] + c * p[2][1]
    mask[y * width + x] = Math.max(mask[y * width + x], Math.min(1, Math.max(0, (up - NECK) / (JAW - NECK))))
  }
}
// ---- Bare plastic: the middle of what its cleaner parts look like
const clean = []
for (let i = 0; i < mask.length; i++) if (mask[i] > 0.5) { const [r, g, b] = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]]; if (r > 120 && r > b) clean.push([r, g, b]) }
const plastic = [0, 1, 2].map(k => clean.map(c => c[k]).sort((a, b) => a - b)[clean.length >> 1])
const before = Buffer.from(data), wide = await sharp(before, { raw: { width, height, channels: 3 } }).blur(5).raw().toBuffer()
let seed = 9; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
for (let i = 0; i < mask.length; i++) if (mask[i]) {
  // A crack is much darker than what is around it. A stain is as dark as its surroundings.
  const at = k => before[i * 3 + k], around = (wide[i * 3] + wide[i * 3 + 1]) / 2, crack = around > 95 ? Math.min(0.55, Math.max(0, (around - (at(0) + at(1)) / 2 - 22) / 90)) : 0
  const grime = 0.93 + 0.07 * Math.sin(i % width * 0.021) * Math.sin(Math.floor(i / width) * 0.017) + (random() - 0.5) * 0.025
  for (let k = 0; k < 3; k++) data[i * 3 + k] = Math.round(before[i * 3 + k] * (1 - mask[i]) + plastic[k] * grime * (1 - crack) * mask[i])
}
const image = await sharp(data, { raw: { width, height, channels: 3 } }).webp({ quality: 84 }).toBuffer()

// ---- Put it back where the old one was
const target = gltf.images[0].bufferView, chunks = gltf.bufferViews.map((view, i) => i === target ? image : file.subarray(start + (view.byteOffset ?? 0), start + (view.byteOffset ?? 0) + view.byteLength))
let offset = 0
const body = Buffer.concat(chunks.flatMap((chunk, i) => { const pad = Buffer.alloc((4 - chunk.length % 4) % 4); Object.assign(gltf.bufferViews[i], { byteOffset: offset, byteLength: chunk.length }); offset += chunk.length + pad.length; return [chunk, pad] }))
gltf.buffers = [{ byteLength: body.length }]
let text = Buffer.from(JSON.stringify(gltf)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, ' ')])
const header = Buffer.alloc(20), binary = Buffer.alloc(8)
header.write('glTF'); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + text.length + body.length, 8); header.writeUInt32LE(text.length, 12); header.write('JSON', 16)
binary.writeUInt32LE(body.length, 0); binary.write('BIN\0', 4)
writeFileSync(path, Buffer.concat([header, text, binary, body]))
console.log(`${path}: head wiped to rgb(${plastic}), ${Math.round((28 + text.length + body.length) / 1024)} KB`)
