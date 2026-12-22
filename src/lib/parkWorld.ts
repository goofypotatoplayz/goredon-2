import { Vector3 } from 'three'

export interface ParkHouse {
  x: number
  z: number
  w: number
  d: number
  name: string
  wallColor: string
  roofColor: string
  trimColor: string
  chimneyX: number
  chimneyZ: number
}

export const houses: ParkHouse[] = [
  { x: -14, z: 14, w: 7, d: 6, name: 'Park Ranger Station', wallColor: '#7a5134', roofColor: '#3c4e36', trimColor: '#ac8450', chimneyX: 2.2, chimneyZ: -1.6 },
  { x: 22, z: 4, w: 6.5, d: 6, name: 'Lakeside Cottage', wallColor: '#8f5e3b', roofColor: '#53311e', trimColor: '#b8925f', chimneyX: -2.0, chimneyZ: -1.5 },
  { x: -38, z: -10, w: 6.5, d: 6, name: 'Pine Grove Cabin', wallColor: '#805436', roofColor: '#2b3d2f', trimColor: '#aa814d', chimneyX: 2.1, chimneyZ: -1.4 },
  { x: -16, z: -46, w: 7, d: 6.5, name: 'North Creek Lodge', wallColor: '#6e4c34', roofColor: '#3b2a21', trimColor: '#a17845', chimneyX: -2.3, chimneyZ: 1.5 },
  { x: 46, z: -8, w: 6.5, d: 6, name: 'Hilltop Villa', wallColor: '#9c6e4c', roofColor: '#5a3a29', trimColor: '#c29c69', chimneyX: 2.0, chimneyZ: -1.5 },
  { x: 26, z: 46, w: 6, d: 6, name: 'Meadow Cottage', wallColor: '#855d3f', roofColor: '#3a4b37', trimColor: '#b28b58', chimneyX: -1.9, chimneyZ: -1.4 },
  { x: -46, z: 32, w: 6.5, d: 6, name: 'Woodland Chalet', wallColor: '#724e36', roofColor: '#324233', trimColor: '#a67d4a', chimneyX: 2.1, chimneyZ: 1.4 },
  { x: 12, z: -60, w: 6.5, d: 6, name: 'Mountain Retreat', wallColor: '#8d5d3a', roofColor: '#4c3122', trimColor: '#b8915c', chimneyX: -2.0, chimneyZ: -1.5 },
]

export const lakes = [
  { x: 30, z: -24, r: 18 }, // Big Mirror Lake
  { x: -38, z: -42, r: 13 }, // North Lily Pond
  { x: -34, z: 42, r: 12 }, // South Creek Pond
  { x: 52, z: 28, r: 11 }, // East Serpentine Pond
]

export const WATER = -0.65
const smooth = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t) }

function height(x: number, z: number) {
  // Gentle park valley with smooth, open, walkable slopes and clear sightlines
  const dist = Math.hypot(x, z)
  let y = 0.25 + Math.sin(x * 0.035) * 0.55 + Math.cos(z * 0.04) * 0.45 + Math.sin((x + z) * 0.07) * 0.25

  // Scenic mountain ridges around outer perimeter (r > 65) to enclose the park valley naturally
  if (dist > 65) {
    const ridge = smooth((dist - 65) / 35)
    y += ridge * 11 + Math.sin(x * 0.11 + z * 0.08) * ridge * 2.2
  }

  // Level ground pads for all houses, spawn arrival plaza, gazebo, and campfire
  const pad = Math.max(
    0,
    ...houses.map(h => 1 - smooth((Math.max(Math.abs(x - h.x), Math.abs(z - h.z)) - (Math.max(h.w, h.d) / 2 + 1.2)) / 2.5)),
    1 - smooth((Math.hypot(x, z - 7) - 4) / 4), // Spawn plaza
    1 - smooth((Math.hypot(x, z + 18) - 5) / 3), // Gazebo
    1 - smooth((Math.hypot(x + 18, z + 4) - 4) / 3) // Campfire
  )
  y *= 1 - pad

  // Carve out lakes and shoreline transitions
  for (const lake of lakes) {
    const d = Math.hypot(x - lake.x, z - lake.z) / lake.r
    const blend = 1 - smooth((d - 0.65) / 0.45)
    y = y * (1 - blend) + (-3.4 + Math.min(1, d) ** 2 * 1.4) * blend
  }
  return y
}

// Unit grid matches PlaneGeometry for exact triangle-aligned collision
export function parkHeight(x: number, z: number) {
  const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b
  const h00 = height(a, b), h10 = height(a + 1, b), h01 = height(a, b + 1), h11 = height(a + 1, b + 1)
  return u + v <= 1 ? h00 + (h10 - h00) * u + (h01 - h00) * v : h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v)
}

export const terrainVertexHeight = height

export function inLake(x: number, z: number) {
  return lakes.some(l => Math.hypot(x - l.x, z - l.z) < l.r && parkHeight(x, z) <= WATER + 0.08)
}

// Generate solid, stable house walls, doorway openings, porch decks, corner poles, and woodsheds
const houseCollision = houses.flatMap(h => {
  const hw = h.w / 2
  const hd = h.d / 2
  const doorHw = 0.85
  const wallWidth = hw - doorHw
  const leftX = h.x - hw + wallWidth / 2
  const rightX = h.x + hw - wallWidth / 2

  return [
    // Left exterior wall (thick, solid, stable)
    { x: h.x - hw, z: h.z, hx: 0.32, hz: hd + 0.32, bottom: 0, top: 3.2 },
    // Right exterior wall
    { x: h.x + hw, z: h.z, hx: 0.32, hz: hd + 0.32, bottom: 0, top: 3.2 },
    // Back exterior wall
    { x: h.x, z: h.z - hd, hx: hw + 0.32, hz: 0.32, bottom: 0, top: 3.2 },
    // Front wall left section
    { x: leftX, z: h.z + hd, hx: wallWidth / 2, hz: 0.32, bottom: 0, top: 3.2 },
    // Front wall right section
    { x: rightX, z: h.z + hd, hx: wallWidth / 2, hz: 0.32, bottom: 0, top: 3.2 },
    // Front door lintel (above walk-through doorway)
    { x: h.x, z: h.z + hd, hx: doorHw, hz: 0.32, bottom: 2.25, top: 3.2 },
    // Roof ceiling platform (can stand on roof)
    { x: h.x, z: h.z, hx: hw + 0.5, hz: hd + 0.5, bottom: 3.0, top: 3.35 },
    // Front porch deck platform (stable walking surface)
    { x: h.x, z: h.z + hd + 1.2, hx: hw + 0.2, hz: 1.2, bottom: 0, top: 0.25 },
    // Front porch corner support poles
    { x: h.x - hw - 0.05, z: h.z + hd + 2.25, hx: 0.22, hz: 0.22, bottom: 0, top: 3.0 },
    { x: h.x + hw + 0.05, z: h.z + hd + 2.25, hx: 0.22, hz: 0.22, bottom: 0, top: 3.0 },
    // Porch side railings
    { x: h.x - hw - 0.05, z: h.z + hd + 1.1, hx: 0.16, hz: 1.1, bottom: 0, top: 1.2 },
    { x: h.x + hw + 0.05, z: h.z + hd + 1.1, hx: 0.16, hz: 1.1, bottom: 0, top: 1.2 },
    // Attached left woodshed walls
    { x: h.x - hw - 2.4, z: h.z - 0.2, hx: 0.22, hz: (h.d - 0.8) / 2, bottom: 0, top: 2.3 },
    { x: h.x - hw - 1.25, z: h.z - 0.2 - (h.d - 0.8) / 2, hx: 1.25, hz: 0.22, bottom: 0, top: 2.3 },
    { x: h.x - hw - 1.25, z: h.z - 0.2 + (h.d - 0.8) / 2, hx: 1.25, hz: 0.22, bottom: 0, top: 2.3 },
  ]
})

// Park structure collision boxes (docks, bridges, gazebo)
const parkStructures = [
  // Mirror Lake wooden dock
  { x: 17, z: -22, hx: 5.5, hz: 1.5, bottom: -0.65, top: 0.18 },
  // South Pond wooden footbridge
  { x: -34, z: 34, hx: 1.8, hz: 4.8, bottom: -0.65, top: 0.28 },
  // Central gazebo platform
  { x: 0, z: -18, hx: 3.2, hz: 3.2, bottom: 0, top: 0.25 },
]

export const houseBoxes = [...houseCollision, ...parkStructures]

export function parkContact(p: Vector3) {
  if (p.y < parkHeight(p.x, p.z) + 0.12) {
    return new Vector3(
      parkHeight(p.x - 0.1, p.z) - parkHeight(p.x + 0.1, p.z),
      0.2,
      parkHeight(p.x, p.z - 0.1) - parkHeight(p.x, p.z + 0.1)
    ).normalize()
  }
  for (const b of houseBoxes) {
    const x = p.x - b.x, z = p.z - b.z
    if (Math.abs(x) > b.hx + 0.12 || Math.abs(z) > b.hz + 0.12 || p.y < b.bottom - 0.12 || p.y > b.top + 0.12) continue
    if (b.top - p.y < Math.min(b.hx - Math.abs(x), b.hz - Math.abs(z)) + 0.12) return new Vector3(0, 1, 0)
    return b.hx - Math.abs(x) < b.hz - Math.abs(z) ? new Vector3(Math.sign(x) || 1, 0, 0) : new Vector3(0, 0, Math.sign(z) || 1)
  }
  return null
}

export function collidePark(p: Vector3, previous: Vector3, velocity: Vector3, headHeight: number) {
  p.x = Math.max(-102, Math.min(102, p.x))
  p.z = Math.max(-102, Math.min(102, p.z))
  for (const b of houseBoxes) {
    if (
      Math.abs(p.x - b.x) >= b.hx + 0.32 ||
      Math.abs(p.z - b.z) >= b.hz + 0.32 ||
      p.y >= b.top ||
      p.y + headHeight < b.bottom
    )
      continue
    if (previous.y >= b.top - 0.05) {
      p.y = b.top
      velocity.y = Math.max(0, velocity.y)
      continue
    }
    if (previous.y + headHeight <= b.bottom + 0.05) {
      p.y = b.bottom - headHeight
      velocity.y = Math.min(0, velocity.y)
      continue
    }

    // Stable penetration resolution: push out along the shallowest overlap axis
    const dx = p.x - b.x
    const dz = p.z - b.z
    const overlapX = b.hx + 0.32 - Math.abs(dx)
    const overlapZ = b.hz + 0.32 - Math.abs(dz)

    if (overlapX < overlapZ) {
      p.x = b.x + Math.sign(dx || 1) * (b.hx + 0.32)
      velocity.x = 0
    } else {
      p.z = b.z + Math.sign(dz || 1) * (b.hz + 0.32)
      velocity.z = 0
    }
  }
}
