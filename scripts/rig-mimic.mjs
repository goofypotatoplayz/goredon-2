/**
 * Turns the Mimic's true form into the same skeleton as everything else on the cargo ship. The model comes with 169 bones,
 * fingers and all; every one of them hands its share of the skin to the nearest of the 18 this game moves.
 * Output is in metres, standing on y = 0, facing +Z.
 *
 * "creature ( rigged)" by aziz (https://sketchfab.com/AZlZ), CC-BY-4.0:
 * https://sketchfab.com/3d-models/creature-rigged-7e2e11ee98e340349c9f726dd34f7ffe
 *
 *   node scripts/rig-mimic.mjs <creature__rigged.glb> public/models/mimic.glb <path to the sharp package>
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { openGlb, writeModel } from './lib/glb.mjs'

const [input, output, sharpPath] = process.argv.slice(2)
const sharp = createRequire(import.meta.url)(resolve(sharpPath))
const { gltf, read } = openGlb(input)
const HEIGHT = 2.32, SCALE = HEIGHT / 7.27, MIDDLE = -0.4925

// ---- Where every joint is at rest ----------------------------------------------------------------
const multiply = (a, b) => Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + i % 4] * b[(i >> 2) * 4 + k], 0))
function local({ matrix, translation: t = [0, 0, 0], rotation: [x, y, z, w] = [0, 0, 0, 1], scale: [a, b, c] = [1, 1, 1] }) {
  return matrix ?? [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1]
}
const world = [], parent = []
const walk = (i, above) => { world[i] = multiply(above, local(gltf.nodes[i])); for (const child of gltf.nodes[i].children ?? []) { parent[child] = i; walk(child, world[i]) } }
gltf.scenes[gltf.scene ?? 0].nodes.forEach(i => walk(i, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]))
const plain = i => gltf.nodes[i].name.replace(/_\d+$/, '').replace('mixamorig:', ''), spot = i => [(world[i][12] - MIDDLE) * SCALE, world[i][13] * SCALE, world[i][14] * SCALE]
const named = Object.fromEntries(gltf.nodes.map((_, i) => [plain(i), i]))

// ---- The skeleton this game knows ----------------------------------------------------------------
const WANTED = [['hips', null, 'Hips'], ['spine', 'hips', 'Spine1'], ['chest', 'spine', 'Spine2'], ['head', 'chest', 'Neck'],
  ...['Left', 'Right'].flatMap(side => { const s = side[0]; return [[`upperArm${s}`, 'chest', `${side}Arm`], [`foreArm${s}`, `upperArm${s}`, `${side}ForeArm`], [`hand${s}`, `foreArm${s}`, `${side}Hand`], [`fingers${s}`, `hand${s}`, `${side}HandMiddle1`], [`thigh${s}`, 'hips', `${side}UpLeg`], [`shin${s}`, `thigh${s}`, `${side}Leg`], [`foot${s}`, `shin${s}`, `${side}Foot`]] })]
const bones = WANTED.map(([name, above, from]) => ({ name, parent: above, at: spot(named[from]) }))
/** Whose skin a joint's belongs to now: its own, or that of the first bone above it that is still here */
const heirs = [['Spine', 'hips'], ['LeftShoulder', 'chest'], ['RightShoulder', 'chest'], ...['Left', 'Right'].flatMap(side => ['Thumb', 'Index', 'Ring', 'Pinky'].map(finger => [`${side}Hand${finger}1`, `fingers${side[0]}`])), ...WANTED.map(([name, , from]) => [from, name])]
const heir = Object.fromEntries(heirs.map(([from, to]) => [named[from], bones.findIndex(b => b.name === to)]))
const { joints } = gltf.skins[0], lost = new Set()
const belongs = joints.map(joint => {
  for (let i = joint; i !== undefined; i = parent[i]) if (heir[i] >= 0) return heir[i]
  // A control bone that hangs off nothing: whichever of ours is closest
  lost.add(plain(joint)); const p = spot(joint)
  return bones.reduce((best, b, k) => Math.hypot(...b.at.map((v, n) => v - p[n])) < Math.hypot(...bones[best].at.map((v, n) => v - p[n])) ? k : best, 0)
})

// ---- Skin ----------------------------------------------------------------------------------------
const { attributes, indices } = gltf.meshes[0].primitives[0], raw = Object.fromEntries(['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'].map(key => [key, read(attributes[key])]))
let strays = 0
const vertices = raw.POSITION.map(([x, y, z], i) => {
  const w = bones.map(() => 0)
  raw.JOINTS_0[i].forEach((joint, k) => { w[belongs[joint]] += raw.WEIGHTS_0[i][k]; if (lost.has(plain(joints[joint]))) strays += raw.WEIGHTS_0[i][k] })
  if (!w.some(v => v > 0)) w[0] = 1
  return { p: [(x - MIDDLE) * SCALE, Math.max(0, y * SCALE), z * SCALE], n: raw.NORMAL[i], uv: raw.TEXCOORD_0[i], w }
})
console.log(`${lost.size} control bones carry ${(strays / vertices.length * 100).toFixed(2)}% of the skin`)

const image = info => { const { source } = gltf.textures[info.index], view = gltf.bufferViews[gltf.images[source].bufferView], file = readFileSync(input), start = 28 + file.readUInt32LE(12) + (view.byteOffset ?? 0); return file.subarray(start, start + view.byteLength) }
const { pbrMetallicRoughness: pbr, normalTexture } = gltf.materials[0]
writeModel(output, {
  name: 'mimic', generator: 'scripts/rig-mimic.mjs', vertices, triangles: read(indices).map(([i]) => i), bones,
  extras: { title: 'creature ( rigged)', author: 'aziz (https://sketchfab.com/AZlZ)', license: 'CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)', source: 'https://sketchfab.com/3d-models/creature-rigged-7e2e11ee98e340349c9f726dd34f7ffe', changes: 'Fewer bones, smaller textures, in metres' },
  images: {
    base: await sharp(image(pbr.baseColorTexture)).resize(1024).webp({ quality: 84 }).toBuffer(),
    normal: await sharp(image(normalTexture)).resize(1024).webp({ quality: 86 }).toBuffer(),
    orm: await sharp(image(pbr.metallicRoughnessTexture)).resize(1024).removeAlpha().webp({ quality: 80 }).toBuffer(),
  },
  // Its own texture has no shading channel to read
  material: { doubleSided: true, occlusionTexture: undefined },
})
