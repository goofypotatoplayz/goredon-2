/**
 * Turns the static Sketchfab goose into a rigged model: skeleton, skin weights and a jaw that can open.
 * Output is in metres, standing on y = 0, facing +Z.
 *
 *   node scripts/rig-goose.mjs <source.glb> public/models/goose.glb <path to the sharp package>
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const [source, output, sharpPath] = process.argv.slice(2)
const sharp = createRequire(import.meta.url)(resolve(sharpPath))

const file = readFileSync(source)
const jsonLength = file.readUInt32LE(12)
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString())
const bin = file.subarray(20 + jsonLength + 8)
const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }
function read(index) {
  const accessor = gltf.accessors[index], view = gltf.bufferViews[accessor.bufferView]
  const size = COMPONENTS[accessor.type], start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
  const wide = accessor.componentType !== 5123, step = view.byteStride ?? size * (wide ? 4 : 2)
  return Array.from({ length: accessor.count }, (_, i) => Array.from({ length: size }, (_, k) => {
    const at = start + i * step + k * (wide ? 4 : 2)
    return accessor.componentType === 5126 ? bin.readFloatLE(at) : wide ? bin.readUInt32LE(at) : bin.readUInt16LE(at)
  }))
}

// ---- Geometry, with the Sketchfab node transforms applied -------------------------------------
const multiply = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0))
let matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
for (let node = gltf.nodes[gltf.scenes[0].nodes[0]]; node; node = gltf.nodes[node.children?.[0]]) if (node.matrix) matrix = multiply(matrix, node.matrix)
const apply = ([x, y, z], w) => [0, 1, 2].map(i => matrix[i] * x + matrix[4 + i] * y + matrix[8 + i] * z + matrix[12 + i] * w)
const primitive = gltf.meshes[0].primitives[0]
const points = read(primitive.attributes.POSITION).map(p => apply(p, 1))
const normals = read(primitive.attributes.NORMAL).map(n => { const v = apply(n, 0), l = Math.hypot(...v) || 1; return v.map(x => x / l) })
const uvs = read(primitive.attributes.TEXCOORD_0)
const index = read(primitive.indices).map(i => i[0])

// ---- Skeleton, in the source model's units ----------------------------------------------------
const mirror = (name, parent, [x, y, z], [tx, ty, tz], radius) => [1, -1].map(side => ({ name: `${name}${side > 0 ? 'L' : 'R'}`, parent: parent.replace('*', side > 0 ? 'L' : 'R'), at: [x * side, y, z], tip: [tx * side, ty, tz], radius, side }))
const bones = [
  { name: 'hips', parent: null, at: [0, -6.2, -8.2], tip: [0, -4.6, -7.2], radius: 2.5 },
  { name: 'spine', parent: 'hips', at: [0, -3.6, -6.4], tip: [0, -2.4, -4.9], radius: 2.2 },
  { name: 'chest', parent: 'spine', at: [0, -1.9, -4], tip: [0, -2, -1.6], radius: 2.3 },
  { name: 'neck', parent: 'chest', at: [0, -1.5, -0.9], tip: [0, -0.4, -0.6], radius: 0.95 },
  { name: 'head', parent: 'neck', at: [0, 0, -0.4], tip: [0, 1.9, 0.4], radius: 1.7 },
  { name: 'jaw', parent: 'head', at: [0, 0.05, -0.3], tip: [0, -0.5, 1], radius: 0.001 },
  ...mirror('upperArm', 'chest', [2.3, -1.7, -1.9], [4.05, -9.4, -0.7], 0.85),
  ...mirror('foreArm', 'upperArm*', [4.05, -9.4, -0.7], [6.1, -19.6, 4.8], 0.8),
  ...mirror('thigh', 'hips', [2.2, -7, -8.2], [3.6, -12.9, -5.6], 1.5),
  ...mirror('shin', 'thigh*', [3.6, -12.9, -5.6], [4.9, -10.3, -12.9], 1.05),
  ...mirror('foot', 'shin*', [4.9, -10.3, -12.9], [5.3, -19.6, -13.1], 0.7),
]
const bone = name => bones.findIndex(b => b.name === name)

function segmentDistance(p, a, b) {
  const ab = b.map((v, i) => v - a[i]), ap = p.map((v, i) => v - a[i])
  const t = Math.min(1, Math.max(0, ap.reduce((s, v, i) => s + v * ab[i], 0) / ab.reduce((s, v) => s + v * v, 0)))
  return Math.hypot(...ap.map((v, i) => v - ab[i] * t))
}
/** Limbs may only claim skin on their own side and at their own end of the body. */
function allowed(b, [x, y, z]) {
  if (b.name === 'jaw') return false
  if (!b.side) return b.name === 'chest' || Math.abs(x) < 2.15 || z < -3.6 || y > -1.6
  if (x * b.side < 0.6) return false
  return /Arm/.test(b.name) ? z > -3.8 && Math.abs(x) > 2.05 && y < -1 : z < -4 && y < -5.5
}

// Weights are smoothed over the surface, so vertices duplicated along texture seams are welded first.
const welded = new Map(), weld = points.map(p => { const key = p.map(v => v.toFixed(3)).join(); if (!welded.has(key)) welded.set(key, welded.size); return welded.get(key) })
const skin = Array.from({ length: welded.size })
points.forEach((p, i) => {
  if (skin[weld[i]]) return
  let best = 0, nearest = Infinity
  bones.forEach((b, k) => { if (!allowed(b, p)) return; const d = segmentDistance(p, b.at, b.tip) / b.radius; if (d < nearest) { nearest = d; best = k } })
  skin[weld[i]] = bones.map((_, k) => Number(k === best))
})
const neighbours = skin.map(() => new Set())
for (let i = 0; i < index.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = weld[index[i + a]], q = weld[index[i + b]]; neighbours[p].add(q); neighbours[q].add(p) }
let weights = skin
for (let pass = 0; pass < 4; pass++) weights = weights.map((own, i) => {
  const around = [...neighbours[i]]
  return own.map((w, k) => w * 0.45 + 0.55 * around.reduce((s, n) => s + weights[n][k], 0) / around.length)
})

// ---- The mouth: cut the face along the lip line so the jaw can drop ----------------------------
const lip = z => 0.05 - (z + 0.3) * 0.2
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const jawWeight = ([, y, z]) => smooth(-0.2, 0.55, z) * smooth(-1.35, -0.8, y)
const inFace = ([x, y, z]) => z > -0.25 && y < 0.6 && y > -1.4 && Math.abs(x) < 1.2
const out = points.map((p, i) => ({ p, n: normals[i], uv: uvs[i], w: [...weights[weld[i]]] }))
const lowered = new Map(), jaw = bone('jaw')
const triangles = [...index]
for (let i = 0; i < triangles.length; i += 3) {
  const corners = [0, 1, 2].map(k => points[triangles[i + k]])
  if (!corners.every(inFace)) continue
  const centre = [0, 1, 2].map(k => corners.reduce((s, c) => s + c[k], 0) / 3)
  if (centre[1] > lip(centre[2])) continue
  for (let k = 0; k < 3; k++) {
    const from = triangles[i + k]
    if (!lowered.has(from)) {
      const share = jawWeight(points[from])
      lowered.set(from, out.length)
      out.push({ ...out[from], w: out[from].w.map((w, b) => b === jaw ? share : w * (1 - share)) })
    }
    triangles[i + k] = lowered.get(from)
  }
}

// ---- Write the GLB ----------------------------------------------------------------------------
const SCALE = 0.08, place = ([x, y, z]) => [x * SCALE, (y + 19.6) * SCALE, (z + 4.15) * SCALE]
const chunks = [], views = [], accessors = []
function add(buffer, target) {
  const offset = chunks.reduce((s, c) => s + c.length, 0)
  chunks.push(buffer, Buffer.alloc((4 - buffer.length % 4) % 4))
  views.push({ buffer: 0, byteOffset: offset, byteLength: buffer.length, ...(target && { target }) })
  return views.length - 1
}
function accessor(rows, type, componentType, target, bounds) {
  const flat = rows.flat(), Kind = componentType === 5126 ? Float32Array : componentType === 5123 ? Uint16Array : Uint8Array
  accessors.push({
    bufferView: add(Buffer.from(Kind.from(flat).buffer), target), componentType, count: rows.length, type,
    ...(bounds && { min: [0, 1, 2].map(k => Math.min(...rows.map(r => r[k]))), max: [0, 1, 2].map(k => Math.max(...rows.map(r => r[k]))) }),
  })
  return accessors.length - 1
}
const placed = out.map(v => place(v.p).map(Math.fround))
const strongest = out.map(v => {
  const top = v.w.map((w, k) => [w, k]).sort((a, b) => b[0] - a[0]).slice(0, 4), total = top.reduce((s, [w]) => s + w, 0)
  return top.map(([w, k]) => [w / total, w > 0 ? k : 0])
})
const attributes = {
  POSITION: accessor(placed, 'VEC3', 5126, 34962, true),
  NORMAL: accessor(out.map(v => v.n), 'VEC3', 5126, 34962),
  TEXCOORD_0: accessor(out.map(v => v.uv), 'VEC2', 5126, 34962),
  JOINTS_0: accessor(strongest.map(s => s.map(x => x[1])), 'VEC4', 5121, 34962),
  WEIGHTS_0: accessor(strongest.map(s => s.map(x => x[0])), 'VEC4', 5126, 34962),
}
const indices = accessor(triangles.map(i => [i]), 'SCALAR', 5123, 34963)
const inverseBindMatrices = accessor(bones.map(b => { const [x, y, z] = place(b.at); return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1] }), 'MAT4', 5126)

const material = gltf.materials[0], pbr = material.pbrMetallicRoughness
const image = async (texture, options) => {
  const view = gltf.bufferViews[gltf.images[gltf.textures[texture].source].bufferView], start = view.byteOffset ?? 0
  return { mimeType: 'image/webp', bufferView: add(await sharp(bin.subarray(start, start + view.byteLength)).webp(options).toBuffer()) }
}
const images = [
  await image(pbr.baseColorTexture.index, { quality: 82 }),
  await image(material.normalTexture.index, { quality: 88 }),
  await image(pbr.metallicRoughnessTexture.index, { quality: 72 }),
]

const nodes = bones.map((b, i) => {
  const at = place(b.at), origin = b.parent ? place(bones[bone(b.parent)].at) : [0, 0, 0]
  const children = bones.flatMap((c, k) => c.parent === b.name ? [k] : [])
  return { name: b.name, translation: at.map((v, k) => v - origin[k]), ...(children.length && { children }) }
})
nodes.push({ name: 'gooseBody', mesh: 0, skin: 0 }, { name: 'goose', children: [bone('hips'), nodes.length] })
const result = {
  asset: { version: '2.0', generator: 'scripts/rig-goose.mjs', extras: gltf.asset.extras },
  extensionsUsed: ['EXT_texture_webp'], extensionsRequired: ['EXT_texture_webp'],
  scene: 0, scenes: [{ nodes: [nodes.length - 1] }], nodes,
  meshes: [{ name: 'gooseBody', primitives: [{ attributes, indices, material: 0 }] }],
  skins: [{ joints: bones.map((_, i) => i), inverseBindMatrices, skeleton: 0 }],
  materials: [{ name: 'gooseSkin', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 2 } }, normalTexture: { index: 1 } }],
  textures: images.map((_, i) => ({ sampler: 0, extensions: { EXT_texture_webp: { source: i } } })),
  images, samplers: [{ magFilter: 9729, minFilter: 9987 }], accessors, bufferViews: views,
}
const body = Buffer.concat(chunks)
result.buffers = [{ byteLength: body.length }]
let text = Buffer.from(JSON.stringify(result)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, ' ')])
const header = Buffer.alloc(20), binHeader = Buffer.alloc(8)
header.write('glTF'); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + text.length + body.length, 8); header.writeUInt32LE(text.length, 12); header.write('JSON', 16)
binHeader.writeUInt32LE(body.length, 0); binHeader.write('BIN\0', 4)
writeFileSync(output, Buffer.concat([header, text, binHeader, body]))
console.log(`${out.length} vertices, ${lowered.size} in the jaw, ${Math.round((28 + text.length + body.length) / 1024)} KB`)
