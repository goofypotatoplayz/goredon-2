/**
 * Ages the plain white mannequin: yellowed, chipped paint, cracks, mould, drips and a forehead dark with blood, baked into textures.
 * Its many bones are folded into the same skeleton as the robot's. Output is in metres, standing on y = 0, facing +Z.
 *
 *   node scripts/weather-mannequin.mjs <source.glb> public/models/mannequin.glb <path to the sharp package>
 */
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { Matrix4, Quaternion, Vector3 } from 'three'
import { openGlb, writeModel } from './lib/glb.mjs'

const [source, output, sharpPath] = process.argv.slice(2)
const sharp = createRequire(import.meta.url)(resolve(sharpPath))
const { gltf, read } = openGlb(source)
const primitive = gltf.meshes[0].primitives[0]
const points = read(primitive.attributes.POSITION), normals = read(primitive.attributes.NORMAL), uvs = read(primitive.attributes.TEXCOORD_0)
const joints = read(primitive.attributes.JOINTS_0), shares = read(primitive.attributes.WEIGHTS_0), triangles = read(primitive.indices).map(i => i[0])

// ---- Skeleton: where each of its own bones sits, and which of ours takes it over -----------------
const world = []
const visit = (index, parent) => {
  const node = gltf.nodes[index], local = new Matrix4()
  if (node.matrix) local.fromArray(node.matrix)
  else local.compose(new Vector3(...node.translation ?? [0, 0, 0]), new Quaternion(...node.rotation ?? [0, 0, 0, 1]), new Vector3(...node.scale ?? [1, 1, 1]))
  world[index] = parent.clone().multiply(local)
  node.children?.forEach(child => visit(child, world[index]))
}
visit(gltf.scenes[0].nodes[0], new Matrix4())
const SCALE = 1.07, FLOOR = Math.min(...points.map(p => p[1])), place = ([x, y, z]) => [x * SCALE, (y - FLOOR) * SCALE, z * SCALE]
const spot = name => place(new Vector3().setFromMatrixPosition(world[gltf.nodes.findIndex(n => n.name?.startsWith(name))]).toArray())
const bones = [
  { name: 'hips', parent: null, at: spot('Hips_') }, { name: 'spine', parent: 'hips', at: spot('Spine_') }, { name: 'chest', parent: 'spine', at: spot('Spine2_') }, { name: 'head', parent: 'chest', at: spot('Neck_') },
  ...[['upperArm', 'chest', 'Arm_'], ['foreArm', 'upperArm*', 'ForeArm_'], ['hand', 'foreArm*', 'Hand_'], ['fingers', 'hand*', 'HandMiddle1_'], ['thigh', 'hips', 'UpLeg_'], ['shin', 'thigh*', 'Leg_'], ['foot', 'shin*', 'Foot_']]
    .flatMap(([name, parent, bone]) => [['L', 'Left'], ['R', 'Right']].map(([side, long]) => ({ name: name + side, parent: parent.replace('*', side), at: spot(long + bone) }))),
]
const owner = gltf.skins[0].joints.map(index => {
  const name = gltf.nodes[index].name, side = name.startsWith('Left') ? 'L' : 'R'
  const part = [[/Spine2|Shoulder/, 'chest'], [/Spine/, 'spine'], [/Neck|Head/, 'head'], [/ForeArm/, `foreArm${side}`], [/Hand(Index|Middle|Ring|Pinky)/, `fingers${side}`], [/Hand/, `hand${side}`], [/Arm/, `upperArm${side}`], [/UpLeg/, `thigh${side}`], [/Leg/, `shin${side}`], [/Foot|Toe/, `foot${side}`]].find(([test]) => test.test(name))?.[1] ?? 'hips'
  return bones.findIndex(b => b.name === part)
})
const vertices = points.map((p, i) => { const w = bones.map(() => 0); joints[i].forEach((j, k) => { w[owner[j]] += shares[i][k] }); return { p: place(p), n: normals[i], uv: uvs[i], w } })

// ---- Wear and tear, worked out in 3D so it runs unbroken across the seams of the texture ----------
const mix = (a, b, t) => a + (b - a) * t, clamp = v => Math.min(1, Math.max(0, v)), step = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
const noise = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = [x - i, y - j, z - k].map(t => t * t * (3 - 2 * t))
  const edge = (b, c) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), f[0])
  return mix(mix(edge(0, 0), edge(1, 0), f[1]), mix(edge(0, 1), edge(1, 1), f[1]), f[2])
}
const cloud = (x, y, z, layers = 4) => { let sum = 0, size = 0.5; for (let i = 0; i < layers; i++) { sum += noise(x, y, z) * size; x = x * 2.03 + 11; y = y * 2.03 + 5; z = z * 2.03 + 7; size /= 2 } return sum / (1 - 0.5 ** layers) }
/** Distance to the nearest border between cells: thin lines that fork like cracks */
const crack = (x, y, z) => {
  let one = 9, two = 9
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
    const X = i + a, Y = j + b, Z = k + c, d = Math.hypot(X + hash(X, Y, Z) - x, Y + hash(Y + 31, Z, X) - y, Z + hash(Z, X + 57, Y) - z)
    if (d < one) { two = one; one = d } else if (d < two) two = d
  }
  return two - one
}
const blend = (from, to, t) => from.map((v, i) => mix(v, to[i], t))
function surface([x, y, z], [nx, ny, nz]) {
  const wx = x + (cloud(x * 14, y * 14, z * 14) - 0.5) * 0.05, wy = y + (cloud(x * 14 + 40, y * 14, z * 14) - 0.5) * 0.05
  const big = cloud(x * 5 + 3, y * 5, z * 5), mid = cloud(x * 19, y * 19 + 9, z * 19), fine = cloud(x * 95, y * 95, z * 95, 3)
  let colour = blend([196, 184, 154], [150, 134, 98], step(big, 0.32, 0.7)), rough = 0.62 + fine * 0.2, height = fine * 0.12
  // Damp running down it, pulled long by gravity
  const drip = cloud(x * 46, y * 3.2, z * 46, 3)
  colour = blend(colour, [84, 70, 46], step(drip, 0.54, 0.76) * 0.7)
  // Mould settles low, underneath and in patches
  const damp = step(cloud(x * 8 + 70, y * 6, z * 8), 0.5, 0.74) * (0.5 + 0.5 * step(-ny, -0.3, 0.8))
  colour = blend(colour, blend([44, 50, 36], [26, 27, 22], mid), damp * 0.8)
  // Paint gone, down to dark filler, with a bright raised lip round every chip
  const chip = cloud(wx * 11 + 20, wy * 11, z * 11, 5) + (fine - 0.5) * 0.16, bare = step(chip, 0.6, 0.618), lip = step(chip, 0.585, 0.602) * (1 - bare)
  colour = blend(colour, [214, 206, 184], lip * 0.6); colour = blend(colour, blend([62, 52, 42], [34, 29, 26], mid), bare)
  height += lip * 0.25 - bare * 0.5; rough = mix(rough, 0.95, bare)
  // Cracks, thickest over the head and joints
  const head = step(y, 1.47, 1.52), reach = head * 0.5 + step(cloud(x * 6, y * 6 + 50, z * 6), 0.46, 0.62)
  const line = Math.min(crack(wx * 13, wy * 13, z * 13), crack(wx * 31 + 9, wy * 31, z * 31) * 1.7 + 0.03), split = (1 - step(line, 0.012, 0.05)) * clamp(reach)
  colour = blend(colour, [14, 11, 10], split * 0.95); height -= split * 0.8
  // Filthy hands and feet
  const filth = Math.max(step(Math.abs(x), 0.6, 0.8), 1 - step(y, 0.03, 0.32)) * (0.4 + mid * 0.9)
  colour = blend(colour, [38, 31, 24], clamp(filth) * 0.85)
  if (y > 1.45 && nz > -0.1 && z > 0) {
    // Hollows rubbed where eyes would be, weeping black down the blank face
    for (const side of [-1, 1]) {
      const ex = x - side * 0.036, ey = y - 1.632 + (fine - 0.5) * 0.012, hollow = 1 - step(Math.hypot(ex / 0.021, ey / 0.016), 0.5, 1.35)
      const tear = ey < 0 ? (1 - step(Math.abs(ex + Math.sin(y * 90) * 0.003), 0.003, 0.012)) * (1 - step(-ey, 0.04 + (side > 0 ? 0.05 : 0.02), 0.13)) : 0
      colour = blend(colour, [9, 8, 8], clamp(Math.max(hollow, tear * 0.85))); height -= hollow * 0.7; rough = mix(rough, 0.35, Math.max(hollow, tear))
    }
    // The forehead it uses as a hammer. Blood on this ship is blue.
    const soaked = step(cloud(x * 30, y * 30, z * 30) * 0.6 + step(y, 1.6, 1.7) * 0.62, 0.72, 0.86) * step(nz, 0.1, 0.5), run = step(cloud(x * 85, y * 5, z * 60, 2), 0.6, 0.72) * step(y, 1.56, 1.66) * step(nz, 0.2, 0.6)
    const wet = clamp(Math.max(soaked, run))
    colour = blend(colour, blend([10, 24, 74], [5, 10, 30], mid), wet * 0.93); rough = mix(rough, 0.3, wet)
  }
  return { colour, rough, height }
}

const SIZE = 2048, pixels = new Float32Array(SIZE * SIZE * 5), filled = new Uint8Array(SIZE * SIZE)
for (let t = 0; t < triangles.length; t += 3) {
  const three = [0, 1, 2].map(k => triangles[t + k]), [a, b, c] = three.map(i => uvs[i].map(v => v * SIZE))
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  if (Math.abs(area) < 1e-9) continue
  const span = k => [Math.max(0, Math.floor(Math.min(a[k], b[k], c[k])) - 1), Math.min(SIZE - 1, Math.ceil(Math.max(a[k], b[k], c[k])) + 1)], [x0, x1] = span(0), [y0, y1] = span(1)
  for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
    const at = py * SIZE + px, dx = px + 0.5 - a[0], dy = py + 0.5 - a[1]
    const u = (dx * (c[1] - a[1]) - dy * (c[0] - a[0])) / area, v = ((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) / area
    if (filled[at] || u < -0.001 || v < -0.001 || u + v > 1.001) continue
    const share = [1 - u - v, u, v], from = list => [0, 1, 2].map(k => share.reduce((s, w, i) => s + w * list[three[i]][k], 0))
    const { colour, rough, height } = surface(from(points), from(normals))
    pixels.set([...colour, rough, height], at * 5); filled[at] = 1
  }
}
// Bleed the colours past the edge of every patch, so no seams show from afar
for (let pass = 0; pass < 10; pass++) {
  const before = filled.slice()
  for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
    const at = y * SIZE + x
    if (before[at]) continue
    const next = [at - 1, at + 1, at - SIZE, at + SIZE].find(i => before[i])
    if (next !== undefined) { pixels.copyWithin(at * 5, next * 5, next * 5 + 5); filled[at] = 1 }
  }
}
const base = Buffer.alloc(SIZE * SIZE * 3), normal = Buffer.alloc(SIZE * SIZE * 3), orm = Buffer.alloc(SIZE * SIZE * 3)
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
  const at = y * SIZE + x, h = (dx, dy) => { const i = Math.min(SIZE - 1, Math.max(0, y + dy)) * SIZE + Math.min(SIZE - 1, Math.max(0, x + dx)); return filled[i] ? pixels[i * 5 + 4] : pixels[at * 5 + 4] }
  const sx = (h(-1, 0) - h(1, 0)) * 1.1, sy = (h(0, -1) - h(0, 1)) * 1.1, long = Math.hypot(sx, sy, 1)
  for (let k = 0; k < 3; k++) base[at * 3 + k] = pixels[at * 5 + k]
  normal[at * 3] = (sx / long * 0.5 + 0.5) * 255; normal[at * 3 + 1] = (-sy / long * 0.5 + 0.5) * 255; normal[at * 3 + 2] = (0.5 / long + 0.5) * 255
  orm[at * 3] = 255 * clamp(1 + pixels[at * 5 + 4] * 0.6); orm[at * 3 + 1] = 255 * pixels[at * 5 + 3]; orm[at * 3 + 2] = 0
}
const image = (buffer, size, quality) => sharp(buffer, { raw: { width: SIZE, height: SIZE, channels: 3 } }).resize(size).webp({ quality }).toBuffer()
writeModel(output, {
  name: 'mannequin', generator: 'scripts/weather-mannequin.mjs', extras: gltf.asset.extras, vertices, triangles, bones,
  images: { base: await image(base, SIZE, 78), normal: await image(normal, 1024, 84), orm: await image(orm, 1024, 78) }, material: { doubleSided: true },
})
