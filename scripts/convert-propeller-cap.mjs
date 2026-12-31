/**
 * Prepares the Sketchfab propeller cap for the game. The original describes its colours with the old
 * specular-glossiness extension, which three.js no longer reads, so they are rewritten as ordinary
 * metal/roughness materials. Its pictures are also shrunk to suit a hat seen from across a room.
 *
 *   node scripts/convert-propeller-cap.mjs <source.glb> public/models/propeller-cap.glb <path to the sharp package>
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const [source, output, sharpPath] = process.argv.slice(2)
const sharp = createRequire(import.meta.url)(resolve(sharpPath))
const TEXTURE_SIZE = 512
const SPEC_GLOSS = 'KHR_materials_pbrSpecularGlossiness'

const file = readFileSync(source)
const jsonLength = file.readUInt32LE(12)
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString())
const bin = file.subarray(20 + jsonLength + 8)

for (const material of gltf.materials) {
  const old = material.extensions?.[SPEC_GLOSS]
  if (!old) continue
  material.pbrMetallicRoughness = {
    baseColorFactor: old.diffuseFactor,
    ...(old.diffuseTexture && { baseColorTexture: old.diffuseTexture }),
    metallicFactor: 0,
    // The source marks some plastic as a perfect mirror, which would look wet
    roughnessFactor: Math.min(1, Math.max(0.35, 1 - (old.glossinessFactor ?? 1))),
  }
  delete material.extensions
}
delete gltf.extensionsUsed
delete gltf.extensionsRequired

const images = new Map(gltf.images.map(image => [image.bufferView, image]))
const chunks = []
let length = 0
for (const [index, view] of gltf.bufferViews.entries()) {
  let data = bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)
  const image = images.get(index)
  if (image) {
    data = await sharp(data).resize(TEXTURE_SIZE, TEXTURE_SIZE).jpeg({ quality: 88 }).toBuffer()
    image.mimeType = 'image/jpeg'
  }
  const padding = (4 - (data.length % 4)) % 4
  view.byteOffset = length; view.byteLength = data.length
  chunks.push(data, Buffer.alloc(padding))
  length += data.length + padding
}
gltf.buffers = [{ byteLength: length }]

const json = Buffer.from(JSON.stringify(gltf))
const paddedJson = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)])
const header = Buffer.alloc(20)
header.write('glTF'); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + paddedJson.length + length, 8)
header.writeUInt32LE(paddedJson.length, 12); header.write('JSON', 16)
const binHeader = Buffer.alloc(8)
binHeader.writeUInt32LE(length); binHeader.write('BIN\0', 4)
writeFileSync(output, Buffer.concat([header, paddedJson, binHeader, ...chunks]))
