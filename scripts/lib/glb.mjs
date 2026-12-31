/** What the cargo ship's model scripts share: reading accessors, giving a mesh bones, and writing the result as a GLB. */
import { readFileSync, writeFileSync } from 'node:fs'

const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }

export function openGlb(path) {
  const file = readFileSync(path), length = file.readUInt32LE(12)
  const gltf = JSON.parse(file.subarray(20, 20 + length).toString()), bin = file.subarray(28 + length)
  const read = index => {
    const a = gltf.accessors[index], view = gltf.bufferViews[a.bufferView], n = SIZES[a.type]
    const [bytes, get] = { 5126: [4, 'readFloatLE'], 5125: [4, 'readUInt32LE'], 5123: [2, 'readUInt16LE'], 5121: [1, 'readUInt8'] }[a.componentType]
    const step = view.byteStride ?? n * bytes, start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0)
    return Array.from({ length: a.count }, (_, i) => Array.from({ length: n }, (_, k) => bin[get](start + i * step + k * bytes)))
  }
  return { gltf, read }
}

/** `*` in a parent's name becomes the same side as the limb itself. */
export const mirror = (name, parent, [x, y, z], [tx, ty, tz], radius) => [1, -1].map(side => ({ name: `${name}${side > 0 ? 'L' : 'R'}`, parent: parent.replace('*', side > 0 ? 'L' : 'R'), at: [x * side, y, z], tip: [tx * side, ty, tz], radius, side }))

export function segmentDistance(p, a, b) {
  const ab = b.map((v, i) => v - a[i]), ap = p.map((v, i) => v - a[i])
  const t = Math.min(1, Math.max(0, ap.reduce((s, v, i) => s + v * ab[i], 0) / ab.reduce((s, v) => s + v * v, 0)))
  return Math.hypot(...ap.map((v, i) => v - ab[i] * t))
}

/**
 * vertices: { p, n, uv, w } with p in metres and w one weight per bone. Bones are left unturned at rest,
 * so every model on the ship can be driven by the same code. images: { base, normal, orm } as WebP buffers.
 */
export function writeModel(output, { name, generator, extras, vertices, triangles, bones, images, material = {} }) {
  const chunks = [], views = [], accessors = []
  const add = (buffer, target) => {
    const byteOffset = chunks.reduce((s, c) => s + c.length, 0)
    chunks.push(buffer, Buffer.alloc((4 - buffer.length % 4) % 4))
    views.push({ buffer: 0, byteOffset, byteLength: buffer.length, ...(target && { target }) })
    return views.length - 1
  }
  const accessor = (rows, type, componentType, target, bounds) => {
    const Kind = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[componentType]
    accessors.push({
      bufferView: add(Buffer.from(Kind.from(rows.flat()).buffer), target), componentType, count: rows.length, type,
      ...(bounds && { min: [0, 1, 2].map(k => rows.reduce((m, r) => Math.min(m, r[k]), Infinity)), max: [0, 1, 2].map(k => rows.reduce((m, r) => Math.max(m, r[k]), -Infinity)) }),
    })
    return accessors.length - 1
  }
  const strongest = vertices.map(v => {
    const top = v.w.map((w, k) => [w, k]).sort((a, b) => b[0] - a[0]).slice(0, 4), total = top.reduce((s, [w]) => s + w, 0)
    return top.map(([w, k]) => [w / total, w > 0 ? k : 0])
  })
  const attributes = {
    POSITION: accessor(vertices.map(v => v.p.map(Math.fround)), 'VEC3', 5126, 34962, true),
    NORMAL: accessor(vertices.map(v => v.n), 'VEC3', 5126, 34962),
    TEXCOORD_0: accessor(vertices.map(v => v.uv), 'VEC2', 5126, 34962),
    JOINTS_0: accessor(strongest.map(s => s.map(x => x[1])), 'VEC4', 5121, 34962),
    WEIGHTS_0: accessor(strongest.map(s => s.map(x => x[0])), 'VEC4', 5126, 34962),
  }
  const indices = accessor(triangles.map(i => [i]), 'SCALAR', vertices.length < 65536 ? 5123 : 5125, 34963)
  const inverseBindMatrices = accessor(bones.map(({ at: [x, y, z] }) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1]), 'MAT4', 5126)
  const bone = wanted => bones.findIndex(b => b.name === wanted)
  const nodes = bones.map(b => {
    const origin = b.parent ? bones[bone(b.parent)].at : [0, 0, 0], children = bones.flatMap((c, k) => c.parent === b.name ? [k] : [])
    return { name: b.name, translation: b.at.map((v, k) => v - origin[k]), ...(children.length && { children }) }
  })
  nodes.push({ name: `${name}Body`, mesh: 0, skin: 0 }, { name, children: [bone('hips'), nodes.length] })
  const order = ['base', 'normal', 'orm']
  const result = {
    asset: { version: '2.0', generator, ...(extras && { extras }) },
    extensionsUsed: ['EXT_texture_webp'], extensionsRequired: ['EXT_texture_webp'],
    scene: 0, scenes: [{ nodes: [nodes.length - 1] }], nodes,
    meshes: [{ name: `${name}Body`, primitives: [{ attributes, indices, material: 0 }] }],
    skins: [{ joints: bones.map((_, i) => i), inverseBindMatrices, skeleton: 0 }],
    materials: [{ name: `${name}Skin`, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 2 } }, normalTexture: { index: 1 }, occlusionTexture: { index: 2 }, ...material }],
    textures: order.map((_, i) => ({ sampler: 0, extensions: { EXT_texture_webp: { source: i } } })),
    images: order.map(key => ({ mimeType: 'image/webp', bufferView: add(images[key]) })), samplers: [{ magFilter: 9729, minFilter: 9987 }], accessors, bufferViews: views,
  }
  const body = Buffer.concat(chunks)
  result.buffers = [{ byteLength: body.length }]
  let text = Buffer.from(JSON.stringify(result)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, ' ')])
  const header = Buffer.alloc(20), binHeader = Buffer.alloc(8)
  header.write('glTF'); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + text.length + body.length, 8); header.writeUInt32LE(text.length, 12); header.write('JSON', 16)
  binHeader.writeUInt32LE(body.length, 0); binHeader.write('BIN\0', 4)
  writeFileSync(output, Buffer.concat([header, text, binHeader, body]))
  console.log(`${output}: ${vertices.length} vertices, ${triangles.length / 3} triangles, ${Math.round((28 + text.length + body.length) / 1024)} KB`)
}
