/**
 * Turns the static Creature, which came without bones, into a rigged model with the same skeleton as the robot.
 * Output is in metres, standing on y = 0, facing +Z.
 *
 *   node scripts/rig-creature.mjs <folder with source/ and textures/> public/models/creature.glb <path to the sharp package>
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { mirror, segmentDistance, writeModel } from './lib/glb.mjs'

const [folder, output, sharpPath] = process.argv.slice(2)
const sharp = createRequire(import.meta.url)(resolve(sharpPath))
globalThis.window ??= {} // The loader looks for browser features it does not need here
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js')

const file = readFileSync(join(folder, 'source/CreepyMonsterLow.fbx'))
let mesh
new FBXLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '').traverse(node => { if (node.isMesh) mesh = node })
const { position, normal, uv } = mesh.geometry.attributes
const SCALE = 0.000925, FLOOR = -3.27
const corners = Array.from({ length: position.count }, (_, i) => ({
  p: [position.getX(i) * SCALE, (position.getY(i) - FLOOR) * SCALE, position.getZ(i) * SCALE],
  n: [normal.getX(i), normal.getY(i), normal.getZ(i)], uv: [uv.getX(i), 1 - uv.getY(i)],
}))

// ---- Skeleton, measured on the model in millimetres ---------------------------------------------
const mm = point => [point[0] * SCALE, (point[1] - FLOOR) * SCALE, point[2] * SCALE]
const bones = [
  { name: 'hips', parent: null, at: [0, 1370, 10], tip: [0, 1440, 10], radius: 150 },
  { name: 'spine', parent: 'hips', at: [0, 1500, 0], tip: [0, 1680, 0], radius: 140 },
  { name: 'chest', parent: 'spine', at: [0, 1760, -10], tip: [0, 2040, -20], radius: 190 },
  { name: 'head', parent: 'chest', at: [0, 2130, 20], tip: [0, 2400, 80], radius: 100 },
  ...mirror('upperArm', 'chest', [265, 2010, -30], [625, 1665, 40], 85),
  ...mirror('foreArm', 'upperArm*', [625, 1665, 40], [815, 1395, 360], 75),
  ...mirror('hand', 'foreArm*', [815, 1395, 360], [880, 1310, 470], 65),
  ...mirror('fingers', 'hand*', [880, 1310, 470], [965, 1190, 620], 60),
  ...mirror('thigh', 'hips', [115, 1330, 10], [195, 720, 10], 115),
  ...mirror('shin', 'thigh*', [195, 720, 10], [240, 170, -40], 95),
  ...mirror('foot', 'shin*', [240, 170, -40], [250, 40, 230], 85),
].map(b => ({ ...b, at: mm(b.at), tip: mm(b.tip), radius: b.radius * SCALE }))

/** Limbs may only claim skin on their own side and at their own end of the body. */
function allowed(b, [x, y, z]) {
  const mx = x / SCALE, my = y / SCALE + FLOOR
  if (!b.side) return b.name === 'head' ? my > 2080 && Math.abs(mx) < 170 : b.name === 'chest' ? my > 1600 : my < 1780 && my > 1230
  if (mx * b.side < 5) return false
  if (/thigh|shin|foot/.test(b.name)) return my < 1390
  return my > 1050 && Math.abs(mx) > 215 + Math.max(0, (1900 - my) * 0.2)
}

// Vertices doubled along seams are welded first, so smoothing the weights never tears the skin
const spots = new Map(), weld = corners.map(({ p }) => { const key = p.map(v => v.toFixed(4)).join(); if (!spots.has(key)) spots.set(key, { id: spots.size, p }); return spots.get(key).id })
let weights = [...spots.values()].map(({ p }) => {
  let best = 0, nearest = Infinity
  bones.forEach((b, k) => { if (!allowed(b, p)) return; const d = segmentDistance(p, b.at, b.tip) / b.radius; if (d < nearest) { nearest = d; best = k } })
  return bones.map((_, k) => Number(k === best))
})
const around = weights.map(() => new Set())
for (let i = 0; i < weld.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { around[weld[i + a]].add(weld[i + b]); around[weld[i + b]].add(weld[i + a]) }
for (let pass = 0; pass < 7; pass++) weights = weights.map((own, i) => own.map((w, k) => w * 0.4 + 0.6 * [...around[i]].reduce((s, n) => s + weights[n][k], 0) / around[i].size))

const kept = new Map(), vertices = [], triangles = corners.map((c, i) => {
  const key = [weld[i], ...c.uv.map(v => v.toFixed(5)), ...c.n.map(v => v.toFixed(2))].join()
  if (!kept.has(key)) { kept.set(key, vertices.length); vertices.push({ ...c, w: weights[weld[i]] }) }
  return kept.get(key)
})

// ---- Skin ---------------------------------------------------------------------------------------
const texture = name => join(folder, 'textures', name)
const grey = name => sharp(texture(name)).resize(1024).greyscale().raw().toBuffer()
const [shade, rough, metal] = await Promise.all(['CM_AO.jpg', 'CM_Roughness.jpg', 'CM_Metalic.jpg'].map(grey))
const packed = Buffer.alloc(1024 * 1024 * 3)
for (let i = 0; i < 1024 * 1024; i++) { packed[i * 3] = shade[i]; packed[i * 3 + 1] = rough[i]; packed[i * 3 + 2] = metal[i] }
writeModel(output, {
  name: 'creature', generator: 'scripts/rig-creature.mjs', vertices, triangles, bones,
  images: {
    base: await sharp(texture('CM_Base.jpg')).resize(2048).webp({ quality: 80 }).toBuffer(),
    normal: await sharp(texture('CM_Normal.png')).resize(1024).webp({ quality: 86 }).toBuffer(),
    orm: await sharp(packed, { raw: { width: 1024, height: 1024, channels: 3 } }).webp({ quality: 80 }).toBuffer(),
  },
})
