/**
 * Turns the static robot, which came without bones or animation, into a rigged model: skeleton and skin weights.
 * Output is in metres, standing on y = 0, facing +Z.
 *
 *   node scripts/rig-robot.mjs <source.glb> public/models/robot.glb <path to the sharp package>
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
  { name: 'hips', parent: null, at: [0, -0.05, -0.02], tip: [0, 0.06, -0.02], radius: 0.16 },
  { name: 'spine', parent: 'hips', at: [0, 0.12, -0.03], tip: [0, 0.2, -0.02], radius: 0.13 },
  { name: 'chest', parent: 'spine', at: [0, 0.27, -0.02], tip: [0, 0.6, -0.05], radius: 0.27 },
  { name: 'head', parent: 'chest', at: [0, 0.68, 0.06], tip: [0, 0.86, 0.12], radius: 0.12 },
  ...mirror('upperArm', 'chest', [0.37, 0.47, -0.08], [0.51, 0.325, -0.06], 0.11),
  ...mirror('foreArm', 'upperArm*', [0.51, 0.325, -0.06], [0.7, 0.165, 0.02], 0.1),
  ...mirror('hand', 'foreArm*', [0.7, 0.165, 0.02], [0.765, 0.06, 0.05], 0.08),
  ...mirror('fingers', 'hand*', [0.765, 0.06, 0.05], [0.78, -0.07, 0.07], 0.07),
  ...mirror('thigh', 'hips', [0.17, -0.06, -0.01], [0.2, -0.38, 0.02], 0.13),
  ...mirror('shin', 'thigh*', [0.2, -0.38, 0.02], [0.225, -0.82, -0.03], 0.12),
  ...mirror('foot', 'shin*', [0.225, -0.82, -0.03], [0.23, -0.93, 0.12], 0.1),
]
const bone = name => bones.findIndex(b => b.name === name)

function segmentDistance(p, a, b) {
  const ab = b.map((v, i) => v - a[i]), ap = p.map((v, i) => v - a[i])
  const t = Math.min(1, Math.max(0, ap.reduce((s, v, i) => s + v * ab[i], 0) / ab.reduce((s, v) => s + v * v, 0)))
  return Math.hypot(...ap.map((v, i) => v - ab[i] * t))
}
/** The helmet sits in a collar that is low at the chin and high at the nape. */
const inHelmet = ([x, y, z]) => y > 0.755 - 0.38 * z && z > -0.12 && Math.abs(x) < Math.min(0.2, 0.09 + (y - 0.62) * 0.95 + Math.max(0, 0.2 - z))
/** Limbs may only claim plating on their own side and at their own end of the body. */
function allowed(b, [x, y, z]) {
  if (inHelmet([x, y, z])) return b.name === 'head'
  if (b.name === 'head') return false
  if (!b.side) return b.name === 'chest' ? y > 0.2 : y < 0.3 && y > -0.16
  if (x * b.side < 0.02) return false
  if (/thigh|shin|foot/.test(b.name)) return y < -0.04 && (b.name !== 'foot' || y < -0.76)
  return Math.abs(x) > 0.34 && y > -0.13 && (b.name !== 'upperArm' || Math.abs(x) > 0.345)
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
for (let pass = 0; pass < 3; pass++) weights = weights.map((own, i) => {
  const around = [...neighbours[i]]
  return own.map((w, k) => w * 0.45 + 0.55 * around.reduce((s, n) => s + weights[n][k], 0) / around.length)
})

// The helmet comes off as its own hard shell, so turning it never stretches the collar
const rigid = name => bones.map(b => Number(b.name === name))
const settle = (own, helmet) => {
  if (helmet) return rigid('head')
  const rest = own.map((w, k) => k === bone('head') ? 0 : w), total = rest.reduce((sum, w) => sum + w, 0)
  return total > 0.01 ? rest.map(w => w / total) : rigid('chest')
}
const out = points.map((p, i) => ({ p, n: normals[i], uv: uvs[i], w: settle(weights[weld[i]], inHelmet(p)) }))
const triangles = [], twins = new Map()
for (let i = 0; i < index.length; i += 3) {
  const corners = [index[i], index[i + 1], index[i + 2]], helmet = corners.filter(k => inHelmet(points[k])).length >= 2
  for (const k of corners) {
    if (inHelmet(points[k]) === helmet) { triangles.push(k); continue }
    if (!twins.has(k)) { twins.set(k, out.length); out.push({ ...out[k], w: settle(weights[weld[k]], helmet) }) }
    triangles.push(twins.get(k))
  }
}
// A dark ball joint fills the gap underneath, painted with the black of the visor
const joint = { x: 0, y: 0.7, z: 0.03, r: 0.165 }, first = out.length, RINGS = 8, SPOKES = 14
const visor = points.reduce((best, p, i) => { const d = Math.hypot(p[0], p[1] - 0.8, p[2] - 0.2); return d < best.d ? { d, i } : best }, { d: Infinity, i: 0 }).i
for (let r = 0; r <= RINGS; r++) for (let k = 0; k <= SPOKES; k++) {
  const a = r / RINGS * Math.PI, b = k / SPOKES * Math.PI * 2, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]
  out.push({ p: [joint.x + n[0] * joint.r, joint.y + n[1] * joint.r * 0.8, joint.z + n[2] * joint.r * 1.15], n, uv: uvs[visor], w: rigid('chest') })
}
for (let r = 0; r < RINGS; r++) for (let k = 0; k < SPOKES; k++) { const at = first + r * (SPOKES + 1) + k, below = at + SPOKES + 1; triangles.push(at, at + 1, below, at + 1, below + 1, below) }

// ---- Write the GLB ----------------------------------------------------------------------------
const SCALE = 1.19, place = ([x, y, z]) => [x * SCALE, (y + 0.981) * SCALE, z * SCALE]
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
  return { mimeType: 'image/webp', bufferView: add(await sharp(bin.subarray(start, start + view.byteLength)).resize(options.size).webp(options).toBuffer()) }
}
const images = [
  await image(pbr.baseColorTexture.index, { quality: 82, size: 2048 }),
  await image(pbr.metallicRoughnessTexture.index, { quality: 74, size: 1024 }),
  await image(material.emissiveTexture.index, { quality: 80, size: 512 }),
]

const nodes = bones.map((b, i) => {
  const at = place(b.at), origin = b.parent ? place(bones[bone(b.parent)].at) : [0, 0, 0]
  const children = bones.flatMap((c, k) => c.parent === b.name ? [k] : [])
  return { name: b.name, translation: at.map((v, k) => v - origin[k]), ...(children.length && { children }) }
})
nodes.push({ name: 'robotBody', mesh: 0, skin: 0 }, { name: 'robot', children: [bone('hips'), nodes.length] })
const result = {
  asset: { version: '2.0', generator: 'scripts/rig-robot.mjs', extras: gltf.asset.extras },
  extensionsUsed: ['EXT_texture_webp'], extensionsRequired: ['EXT_texture_webp'],
  scene: 0, scenes: [{ nodes: [nodes.length - 1] }], nodes,
  meshes: [{ name: 'robotBody', primitives: [{ attributes, indices, material: 0 }] }],
  skins: [{ joints: bones.map((_, i) => i), inverseBindMatrices, skeleton: 0 }],
  materials: [{ name: 'robotPlating', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 1 } }, emissiveFactor: [1, 1, 1], emissiveTexture: { index: 2 } }],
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
console.log(`${out.length} vertices, ${Math.round((28 + text.length + body.length) / 1024)} KB`)
