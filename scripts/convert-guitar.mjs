/**
 * "Jackson Guitar (Low poly 3D model)" by 1MEDOVICK1, CC BY 4.0, made ready to be worn:
 * 84 separate parts become one mesh, stood upright with the strings facing +Z and its waist at the origin, about a metre tall.
 *   node scripts/convert-guitar.mjs <jackson_guitar.glb> public/models/bass-guitar.glb <path to the sharp package>
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { Matrix4, Vector3, Matrix3 } from 'three'
import { openGlb } from './lib/glb.mjs'
import { writePlain } from './lib/plainGlb.mjs'

const [source, output, sharpPath] = process.argv.slice(2), TALL = 1.02
const sharp = createRequire(import.meta.url)(resolve(sharpPath))
const { gltf, read } = openGlb(source)
const positions = [], normals = [], uvs = [], indices = []
const walk = (index, parent) => {
  const node = gltf.nodes[index], own = new Matrix4()
  if (node.matrix) own.fromArray(node.matrix)
  const world = parent.clone().multiply(own)
  if (node.mesh !== undefined) {
    const turn = new Matrix3().getNormalMatrix(world), p = new Vector3()
    for (const part of gltf.meshes[node.mesh].primitives) {
      const first = positions.length / 3
      for (const row of read(part.attributes.POSITION)) positions.push(...p.set(...row).applyMatrix4(world))
      for (const row of read(part.attributes.NORMAL)) normals.push(...p.set(...row).applyMatrix3(turn).normalize())
      for (const row of read(part.attributes.TEXCOORD_0)) uvs.push(...row)
      const flip = world.determinant() < 0, corners = read(part.indices).map(([i]) => i + first)
      for (let i = 0; i < corners.length; i += 3) indices.push(corners[i], corners[i + (flip ? 2 : 1)], corners[i + (flip ? 1 : 2)])
    }
  }
  node.children?.forEach(child => walk(child, world))
}
gltf.scenes[gltf.scene ?? 0].nodes.forEach(node => walk(node, new Matrix4()))

const size = [0, 1, 2].map(axis => { let low = Infinity, high = -Infinity; for (let i = axis; i < positions.length; i += 3) { low = Math.min(low, positions[i]); high = Math.max(high, positions[i]) } return [low, high] })
console.log('as it came', size)
// Longest side is the neck, shortest is the thickness
const order = [0, 1, 2].sort((a, b) => (size[b][1] - size[b][0]) - (size[a][1] - size[a][0])), [long, wide, thick] = order
const middle = size.map(([low, high]) => (low + high) / 2)
// The heavy end is the body: turn it so that end is down
let mass = 0; for (let i = long; i < positions.length; i += 3) mass += Math.sign(positions[i] - middle[long]) * Math.abs(positions[i + wide - long] - middle[wide])
const up = mass > 0 ? -1 : 1, scale = TALL / (size[long][1] - size[long][0])
const facing = -1 // The strings came facing away
// Keep it right-handed whichever way the axes were
const axis = (which, sign) => new Vector3().setComponent(which, sign), y = axis(long, up), z = axis(thick, facing), x = y.clone().cross(z)
const out = { p: new Float32Array(positions.length), n: new Float32Array(normals.length) }, v = new Vector3()
for (let i = 0; i < positions.length; i += 3) {
  v.set(positions[i] - middle[0], positions[i + 1] - middle[1], positions[i + 2] - middle[2])
  out.p.set([v.dot(x) * scale, v.dot(y) * scale + TALL * 0.26, v.dot(z) * scale], i)
  v.set(normals[i], normals[i + 1], normals[i + 2]); out.n.set([v.dot(x), v.dot(y), v.dot(z)], i)
}
const image = i => { const view = gltf.bufferViews[gltf.images[i].bufferView], file = readFileSync(source), start = 28 + file.readUInt32LE(12) + (view.byteOffset ?? 0); return file.subarray(start, start + view.byteLength) }
const webp = (i, quality) => sharp(image(i)).resize(1024, 1024, { fit: 'inside' }).webp({ quality }).toBuffer()
const { extras } = gltf.asset
writePlain(output, {
  name: 'BassGuitar', extras: { ...extras, changes: 'Merged into one mesh, turned upright, resized, textures compressed' },
  positions: out.p, normals: out.n, uvs: Float32Array.from(uvs), indices,
  images: { base: await webp(0, 84), orm: await webp(1, 78), normal: await webp(2, 82) }, material: { doubleSided: true },
})
