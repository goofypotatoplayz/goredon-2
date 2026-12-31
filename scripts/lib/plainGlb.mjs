/** Writes one unrigged mesh with one material as a GLB. For things that only stand there. */
import { writeFileSync } from 'node:fs'

/** `images` are WebP buffers: base, and optionally normal and orm. */
export function writePlain(output, { name, extras, positions, normals, uvs, indices, images, material = {} }) {
  const chunks = [], views = []
  const add = (data, target) => {
    const buffer = Buffer.from(data.buffer, data.byteOffset, data.byteLength), byteOffset = chunks.reduce((sum, c) => sum + c.length, 0)
    chunks.push(buffer, Buffer.alloc((4 - buffer.length % 4) % 4))
    views.push({ buffer: 0, byteOffset, byteLength: buffer.length, ...(target && { target }) })
    return views.length - 1
  }
  const count = positions.length / 3, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  positions.forEach((value, i) => { min[i % 3] = Math.min(min[i % 3], value); max[i % 3] = Math.max(max[i % 3], value) })
  const wide = count > 65535
  const accessors = [
    { bufferView: add(positions, 34962), componentType: 5126, count, type: 'VEC3', min, max },
    { bufferView: add(normals, 34962), componentType: 5126, count, type: 'VEC3' },
    { bufferView: add(uvs, 34962), componentType: 5126, count, type: 'VEC2' },
    { bufferView: add(wide ? Uint32Array.from(indices) : Uint16Array.from(indices), 34963), componentType: wide ? 5125 : 5123, count: indices.length, type: 'SCALAR' },
  ]
  const kinds = ['base', 'normal', 'orm'].filter(kind => images[kind]), texture = kind => ({ index: kinds.indexOf(kind) })
  const { pbr, ...rest } = material
  const gltf = {
    asset: { version: '2.0', generator: 'GORE-DON', extras },
    extensionsUsed: ['EXT_texture_webp'], extensionsRequired: ['EXT_texture_webp'],
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name }],
    meshes: [{ name, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
    materials: [{ name, pbrMetallicRoughness: { baseColorTexture: texture('base'), ...(images.orm && { metallicRoughnessTexture: texture('orm') }), ...pbr }, ...(images.normal && { normalTexture: texture('normal') }), ...rest }],
    textures: kinds.map((_, i) => ({ sampler: 0, extensions: { EXT_texture_webp: { source: i } } })),
    images: kinds.map(kind => ({ mimeType: 'image/webp', bufferView: add(images[kind]) })),
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
    accessors, bufferViews: views,
  }
  const body = Buffer.concat(chunks)
  gltf.buffers = [{ byteLength: body.length }]
  let json = Buffer.from(JSON.stringify(gltf)); json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, ' ')])
  const head = Buffer.alloc(20), tail = Buffer.alloc(8)
  head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + body.length, 8); head.writeUInt32LE(json.length, 12); head.write('JSON', 16)
  tail.writeUInt32LE(body.length, 0); tail.write('BIN\0', 4)
  writeFileSync(output, Buffer.concat([head, json, tail, body]))
  console.log(output, `${count} vertices, ${indices.length / 3} triangles, ${((28 + json.length + body.length) / 1024).toFixed(0)} KB`, min, max)
}
