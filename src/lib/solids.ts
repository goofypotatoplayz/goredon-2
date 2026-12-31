import { Vector3 } from 'three'

/** An upright solid. `yaw` matches a mesh's rotation.y; `round` treats hx as a radius. */
export interface Solid {
  x: number
  z: number
  hx: number
  hz: number
  bottom: number
  top: number
  yaw?: number
  round?: boolean
  /** A round hole through its middle, this far across from the centre: a deck round an atrium, or a wall round a well */
  hole?: number
  /** Only part of the way round, in radians from +z towards +x. Needs a hole: a length of catwalk, or one step of a spiral. */
  arc?: readonly [from: number, to: number]
  /** Blocks bodies but lets hands through, for panels that are pressed with a fingertip. */
  handsPass?: boolean
  /** Not there right now: a platform that has crumbled away */
  gone?: boolean
}

export const BODY_RADIUS = 0.3
export const DESKTOP_BODY_HEIGHT = 1
/** Ledges up to this high are stepped onto instead of blocking. */
export const STEP_HEIGHT = 0.35
const HAND_RADIUS = 0.12

const localX = (s: Solid, dx: number, dz: number) => dx * Math.cos(s.yaw ?? 0) - dz * Math.sin(s.yaw ?? 0)
const localZ = (s: Solid, dx: number, dz: number) => dx * Math.sin(s.yaw ?? 0) + dz * Math.cos(s.yaw ?? 0)
const toWorld = (s: Solid, x: number, z: number) =>
  new Vector3(x * Math.cos(s.yaw ?? 0) + z * Math.sin(s.yaw ?? 0), 0, -x * Math.sin(s.yaw ?? 0) + z * Math.cos(s.yaw ?? 0))

/** How far round from +z a place is, in whichever turn puts it nearest to `near` */
export const roundTo = (x: number, z: number, near: number) => { const a = Math.atan2(x, z); return a + Math.round((near - a) / (Math.PI * 2)) * Math.PI * 2 }
/** How deep a place is inside each side of part of a ring: outside, inside, then its two ends. Clear of it if any is nothing or less. */
function arcDepths(s: Solid, px: number, pz: number, r: number, out: number[]) {
  const dx = px - s.x, dz = pz - s.z, d = Math.hypot(dx, dz), [from, to] = s.arc!, a = roundTo(dx, dz, (from + to) / 2)
  out[0] = s.hx + r - d; out[1] = d - (s.hole ?? 0) + r; out[2] = (a - from) * d + r; out[3] = (to - a) * d + r
  return out
}
const now = [0, 0, 0, 0], was = [0, 0, 0, 0]
function arcExit(s: Solid, px: number, pz: number, r: number, from?: Vector3): { normal: Vector3; depth: number } | null {
  arcDepths(s, px, pz, r, now)
  if (now[0] <= 0 || now[1] <= 0 || now[2] <= 0 || now[3] <= 0) return null
  let side = -1
  // Back out through whichever side it came in by
  if (from) { arcDepths(s, from.x, from.z, r, was); for (let i = 0; i < 4; i++) if (was[i] <= 1e-4 && (side < 0 || now[i] < now[side])) side = i }
  if (side < 0) { side = 0; for (let i = 1; i < 4; i++) if (now[i] < now[side]) side = i }
  const dx = px - s.x, dz = pz - s.z, d = Math.hypot(dx, dz) || 1, end = s.arc![side - 2]
  return { normal: side === 0 ? new Vector3(dx / d, 0, dz / d) : side === 1 ? new Vector3(-dx / d, 0, -dz / d) : side === 2 ? new Vector3(-Math.cos(end), 0, Math.sin(end)) : new Vector3(Math.cos(end), 0, -Math.sin(end)), depth: now[side] }
}

/** Horizontal way out of a solid grown by `r`, or null when the point is clear of it. */
function sideExit(s: Solid, px: number, pz: number, r: number, from?: Vector3): { normal: Vector3; depth: number } | null {
  if (s.arc) return arcExit(s, px, pz, r, from)
  const out = outerExit(s, px, pz, r, from)
  if (!out || !s.hole) return out
  // Into the hole, if that is nearer, or if that is where it came from
  const dx = px - s.x, dz = pz - s.z, distance = Math.hypot(dx, dz), depth = distance - (s.hole - r)
  if (depth <= 0) return null
  const inside = from ? Math.hypot(from.x - s.x, from.z - s.z) <= s.hole - r + 1e-4 : false
  return inside || depth < out.depth ? { normal: distance > 1e-5 ? new Vector3(-dx / distance, 0, -dz / distance) : new Vector3(1, 0, 0), depth } : out
}
function outerExit(s: Solid, px: number, pz: number, r: number, from?: Vector3): { normal: Vector3; depth: number } | null {
  const dx = px - s.x, dz = pz - s.z
  if (s.round) {
    const distance = Math.hypot(dx, dz), depth = s.hx + r - distance
    if (depth <= 0) return null
    return { normal: distance > 1e-5 ? new Vector3(dx / distance, 0, dz / distance) : new Vector3(1, 0, 0), depth }
  }
  const x = localX(s, dx, dz), z = localZ(s, dx, dz)
  const ox = s.hx + r - Math.abs(x), oz = s.hz + r - Math.abs(z)
  if (ox <= 0 || oz <= 0) return null
  let alongX = ox < oz
  if (from) {
    // Leave through the face the body came in by, so corners never eject it out the far side.
    const wasX = localX(s, from.x - s.x, from.z - s.z), wasZ = localZ(s, from.x - s.x, from.z - s.z)
    const outX = Math.abs(wasX) >= s.hx + r - 1e-4, outZ = Math.abs(wasZ) >= s.hz + r - 1e-4
    if (outX !== outZ) alongX = outX
    if (alongX && outX) return { normal: toWorld(s, Math.sign(wasX) || 1, 0), depth: s.hx + r - x * (Math.sign(wasX) || 1) }
    if (!alongX && outZ) return { normal: toWorld(s, 0, Math.sign(wasZ) || 1), depth: s.hz + r - z * (Math.sign(wasZ) || 1) }
  }
  return alongX ? { normal: toWorld(s, Math.sign(x) || 1, 0), depth: ox } : { normal: toWorld(s, 0, Math.sign(z) || 1), depth: oz }
}

/** Surface normal where a hand touches a solid, or null in open air. */
export function solidContact(point: Vector3, solids: readonly Solid[]): Vector3 | null {
  for (const s of solids) {
    if (s.gone || s.handsPass || point.y >= s.top + HAND_RADIUS || point.y <= s.bottom - HAND_RADIUS) continue
    const side = sideExit(s, point.x, point.z, HAND_RADIUS)
    if (!side) continue
    const up = s.top + HAND_RADIUS - point.y, down = point.y - s.bottom + HAND_RADIUS
    if (up <= side.depth && up <= down) return new Vector3(0, 1, 0)
    if (down <= side.depth) return new Vector3(0, -1, 0)
    return side.normal
  }
  return null
}

/** Highest surface under a body whose feet were at `feet`; -Infinity over open air. */
export function solidFloor(position: Vector3, feet: number, solids: readonly Solid[], radius = BODY_RADIUS): number {
  let floor = -Infinity
  for (const s of solids) {
    if (!s.gone && s.top > floor && feet >= s.top - STEP_HEIGHT && sideExit(s, position.x, position.z, radius)) floor = s.top
  }
  return floor
}

/** Removes the part of `velocity` heading into a surface. */
export function stopInto(velocity: Vector3, normal: Vector3) {
  const into = velocity.dot(normal)
  if (into < 0) velocity.addScaledVector(normal, -into)
}

/**
 * Keeps a standing body (feet at `position`) out of every solid: sides push back, undersides stop
 * a jump, tops are returned as the floor to land on. Returns whether the body is pressing on a side.
 */
export function collideSolids(position: Vector3, previous: Vector3, velocity: Vector3, solids: readonly Solid[], height: number, radius = BODY_RADIUS): { floor: number; pressing: boolean } {
  let pressing = false
  // A second pass settles inside corners between two solids.
  for (let pass = 0; pass < 2; pass++) for (const s of solids) {
    if (s.gone || previous.y >= s.top - STEP_HEIGHT) continue // Above it: this one is floor, not wall.
    if (position.y + height <= s.bottom) continue
    const side = sideExit(s, position.x, position.z, radius, previous)
    if (!side) continue
    if (previous.y + height <= s.bottom + 0.02) {
      position.y = s.bottom - height
      if (velocity.y > 0) velocity.y = 0
      continue
    }
    position.addScaledVector(side.normal, side.depth)
    stopInto(velocity, side.normal)
    pressing = true
  }
  return { floor: solidFloor(position, previous.y, solids, radius), pressing }
}

/** Every four metres, up as well as along, for places with something at every height. Asks only about what is close by. */
export function solidGrid(solids: readonly Solid[], cx: number, cz: number) {
  const CELL = 4, REACH = 1.6, UP = 2.4, WIDE = 40, grid = new Map<number, Solid[]>(), NONE: Solid[] = []
  const cell = (i: number, j: number, k: number) => (i + WIDE) * 65536 + (j + WIDE) * 256 + k + 8, at = (v: number) => Math.floor(v / CELL)
  for (const s of solids) {
    const x = s.x - cx, z = s.z - cz, far = s.yaw ? Math.hypot(s.hx, s.hz) : 0
    let [x0, x1, z0, z1] = [x - (far || s.hx), x + (far || s.hx), z - (far || s.hz), z + (far || s.hz)]
    if (s.arc) { x0 = z0 = Infinity; x1 = z1 = -Infinity; const [a, b] = s.arc, n = Math.max(2, Math.ceil((b - a) / 0.1)); for (let i = 0; i <= n; i++) for (const r of [s.hole!, s.hx + 0.1]) { const t = a + (b - a) * i / n, px = x + Math.sin(t) * r, pz = z + Math.cos(t) * r; x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz) } }
    for (let i = at(x0 - REACH); i <= at(x1 + REACH); i++) for (let j = at(z0 - REACH); j <= at(z1 + REACH); j++) {
      // A ring is mostly hole
      if (s.hole) { const mx = (i + 0.5) * CELL - x, mz = (j + 0.5) * CELL - z, d = Math.hypot(mx, mz), slack = CELL * 0.71 + REACH; if (d + slack < s.hole || s.round && d - slack > s.hx) continue }
      for (let k = at(s.bottom - UP); k <= at(s.top + UP); k++) { const key = cell(i, j, k), has = grid.get(key); if (has) has.push(s); else grid.set(key, [s]) }
    }
  }
  return (p: { x: number; y: number; z: number }) => grid.get(cell(at(p.x - cx), at(p.z - cz), at(p.y))) ?? NONE
}
