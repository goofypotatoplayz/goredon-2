import { BufferGeometry, Float32BufferAttribute } from 'three'

// Shapes are shared by everyone wearing them, so each is built once, on first use, and never disposed.
const shapes = new Map<string, BufferGeometry>()
export function shape(name: string, build: () => BufferGeometry) {
  let geometry = shapes.get(name)
  if (!geometry) shapes.set(name, geometry = build())
  return geometry
}

// ---- Clothes, cut to the avatar's body: a capsule standing on the ground with a chest plate in front ----

const BODY = { radius: 0.39, middle: 0.72, half: 0.31, depth: 0.78 }
const CHEST = { y: 0.79, z: 0.302, radius: 0.32, depth: 0.112 }
/** How far the body reaches from its upright axis, at a height and in a direction (0 is straight ahead). */
export function bodyReach(angle: number, y: number) {
  const sin = Math.sin(angle), cos = Math.cos(angle)
  const past = Math.max(0, Math.abs(y - BODY.middle) - BODY.half)
  const ring = Math.sqrt(Math.max(0.0025, BODY.radius ** 2 - Math.min(past, BODY.radius) ** 2))
  let reach = ring / Math.hypot(sin, cos / BODY.depth)
  // Where the same line leaves the chest plate
  const level = 1 - ((y - CHEST.y) / CHEST.radius) ** 2
  const a = (sin / CHEST.radius) ** 2 + (cos / CHEST.depth) ** 2, b = -2 * cos * CHEST.z / CHEST.depth ** 2, c = (CHEST.z / CHEST.depth) ** 2 - level
  const root = b * b - 4 * a * c
  if (level > 0 && root > 0) reach = Math.max(reach, (-b + Math.sqrt(root)) / (2 * a))
  return reach
}
/** A piece of cloth wrapped around the body between two directions and two heights. */
export function cloth(from: number, to: number, bottom: number, top: number, loose: number | ((angle: number, y: number) => number), columns = 48, rows = 14) {
  const positions: number[] = [], indices: number[] = [], uv: number[] = []
  for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
    const angle = from + (to - from) * column / columns, y = bottom + (top - bottom) * row / rows
    const reach = bodyReach(angle, y) + (typeof loose === 'number' ? loose : loose(angle, y))
    positions.push(Math.sin(angle) * reach, y, Math.cos(angle) * reach)
    // Two and a half repeats to the metre, whichever way it is going
    uv.push(angle * 0.98, y * 2.5)
    if (row < rows && column < columns) { const i = row * (columns + 1) + column; indices.push(i, i + 1, i + columns + 1, i + 1, i + columns + 2, i + columns + 1) }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3)); geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2)); geometry.setIndex(indices); geometry.computeVertexNormals()
  return geometry
}
export const FULL = Math.PI * 2
