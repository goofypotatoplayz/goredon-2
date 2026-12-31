import { Vector3 } from 'three'
import { type ChallengeDifficulty, CHALLENGE_REWARDS } from './dailyReset'
import { BODY_RADIUS, collideSolids, solidContact, solidFloor, stopInto, type Solid } from './solids'

export interface PlatformDef {
  pos: [number, number, number]
  size: [number, number, number]
  rot?: [number, number, number]
  /** Falls away this many seconds after someone steps on it, then comes back */
  crumbles?: number
}

export const TOWER_RADIUS = 8.4
export const BOTTOM_LAVA_Y = -3.8
export const CHALLENGE_GRAVITY = 9.81 // Same gravity as the ship
// A 2.4m jump under normal gravity: platforms rise up to 2.2m, so a weaker jump could not finish a course
export const CHALLENGE_JUMP_IMPULSE = 6.9
/** Lava has no surface: feet sink this far in before it burns. */
export const LAVA_BURN_DEPTH = 0.1

/** How quickly each surface bleeds off speed in challenges, per second. Higher grips harder. */
export const CHALLENGE_FRICTION = {
  /** Feet on a platform with no walking input. */
  ground: 14,
  /** Feet on a platform while walking; kept lower so legs can still build speed. */
  walking: 4,
  /** Deliberate slide. */
  sliding: 1.6,
  /** A hand resting on any surface. */
  hand: 20,
  /** Hands or body pressed on a wall: slows sideways drift and falling. */
  wall: 10,
} as const

// Cache courses per difficulty for deterministic geometry
const courseCache: Partial<Record<ChallengeDifficulty, { platforms: PlatformDef[]; summitHeight: number; solids: Solid[] }>> = {}

/** Metres per second the lava climbs once the player has left the start */
export const LAVA_RISE: Record<ChallengeDifficulty, number> = { easy: 0, hard: 0.34, impossible: 0.5 }
/** Seconds a crumbled platform stays away */
export const CRUMBLED_SECONDS = 3

interface CourseShape {
  start: number
  pads: number
  size: number
  thickness: number
  rise: number
  /** Turn around the tower from one platform to the next, radians */
  turn: number
  radius: (i: number) => number
  /** The way round flips after this many platforms */
  reverseEvery: number
  crumbles: (i: number) => number | undefined
  /** How far the last platform, beside the summit, sits below it */
  lastDrop: number
}
const SHAPES: Record<ChallengeDifficulty, CourseShape> = {
  // Big slabs nearly touching, low steps, and lava that stays put
  easy: { start: 3, pads: 10, size: 2.4, thickness: 0.35, rise: 1.17, turn: 0.75, radius: () => 3.7, reverseEvery: Infinity, crumbles: () => undefined, lastDrop: 1.1 },
  // Metre-wide pads with a real leap between them; every third one gives way
  hard: { start: 1.8, pads: 15, size: 1, thickness: 0.3, rise: 2.02, turn: 0.78, radius: i => i === 1 ? 3.2 : 3.4 + (i % 3) * 0.45, reverseEvery: 8, crumbles: i => i % 3 === 0 ? 2.2 : undefined, lastDrop: 1.85 },
  // Footholds barely wider than the player, all of them crumbling
  impossible: { start: 1.5, pads: 26, size: 0.7, thickness: 0.26, rise: 2.1, turn: 0.8, radius: i => i === 1 ? 3 : 3.4 + (i % 4) * 0.3, reverseEvery: 6, crumbles: () => 1.4, lastDrop: 1.8 },
}

export function getChallengePlatforms(difficulty: ChallengeDifficulty): { platforms: PlatformDef[]; summitHeight: number; solids: Solid[] } {
  if (courseCache[difficulty]) return courseCache[difficulty]!

  const shape = SHAPES[difficulty]
  const targetHeight = CHALLENGE_REWARDS[difficulty].height

  // Floating spawn platform in center with OPEN SPACE all around it
  const platforms: PlatformDef[] = [{ pos: [0, 0, 0], size: [shape.start, 0.35, shape.start] }]
  let angle = 0
  const around = (radius: number, height: number, crumbles?: number) => platforms.push({
    pos: [Math.cos(angle) * radius, height, Math.sin(angle) * radius],
    size: [shape.size, shape.thickness, shape.size],
    rot: [0, -angle, 0],
    crumbles,
  })
  const turn = (i: number) => { angle += shape.turn * (Math.floor((i - 1) / shape.reverseEvery) % 2 ? -1 : 1) }
  for (let i = 1; i <= shape.pads; i++) {
    turn(i)
    around(shape.radius(i), i * shape.rise, shape.crumbles(i))
  }
  // The summit slab is solid from below, so the climb ends on a step beside it.
  turn(shape.pads + 1)
  around(3.2 + shape.size / 2, targetHeight - shape.lastDrop)

  // Summit platform at the top
  platforms.push({
    pos: [0, targetHeight, 0],
    size: [5.2, 0.5, 5.2],
  })

  const solids: Solid[] = platforms.map(p => ({
    x: p.pos[0],
    z: p.pos[2],
    hx: p.size[0] / 2,
    hz: p.size[2] / 2,
    bottom: p.pos[1] - p.size[1] / 2,
    top: p.pos[1] + p.size[1] / 2,
    yaw: p.rot?.[1],
  }))
  // Pedestal under the summit button. For hands it stops short of the button, so pressing down on
  // the button is not mistaken for pushing off the pedestal.
  const pedestal = { x: 0, z: 0, hx: 0.7, hz: 0.7, bottom: targetHeight + 0.25, round: true }
  solids.push({ ...pedestal, top: targetHeight + 1.15, handsPass: true }, { ...pedestal, top: targetHeight + 0.9 })

  const course = { platforms, summitHeight: targetHeight, solids }
  courseCache[difficulty] = course
  return course
}

/** Keeps track of the platforms that give way underfoot. Each player has their own. */
export class Crumbling {
  readonly pads: Array<{ index: number; solid: Solid; hold: number; /** Seconds since it was stepped on, 0 while untouched */ time: number }>

  constructor(difficulty: ChallengeDifficulty) {
    const { platforms, solids } = getChallengePlatforms(difficulty)
    this.pads = platforms.flatMap((p, index) => p.crumbles ? [{ index, solid: solids[index], hold: p.crumbles, time: 0 }] : [])
    this.reset()
  }

  reset() { this.pads.forEach(pad => { pad.time = 0; pad.solid.gone = false }) }

  update(dt: number, feet: Vector3) {
    for (const pad of this.pads) {
      if (!pad.time) {
        if (Math.abs(feet.y - pad.solid.top) > 0.06 || solidFloor(feet, feet.y, [pad.solid]) !== pad.solid.top) continue
      }
      pad.time += dt
      pad.solid.gone = pad.time >= pad.hold
      if (pad.time >= pad.hold + CRUMBLED_SECONDS) { pad.time = 0; pad.solid.gone = false }
    }
  }
}

// The wall is a 24-sided tube of radius 8.5, so its flats are nearest at about 8.43.
const WALL_RADIUS = 8.42

/** What a hand is touching: the tower wall, or any face of a platform, panel or the pedestal. */
export function challengeContact(point: Vector3, difficulty: ChallengeDifficulty): Vector3 | null {
  const dist = Math.hypot(point.x, point.z)
  if (dist >= WALL_RADIUS - 0.12) return new Vector3(-point.x / dist, 0, -point.z / dist)
  return solidContact(point, getChallengePlatforms(difficulty).solids)
}

/** Height of the surface under the player, or -Infinity over the pit. */
export function challengeFloor(player: Vector3, difficulty: ChallengeDifficulty): number {
  return solidFloor(player, player.y, getChallengePlatforms(difficulty).solids)
}

/** Body collision against the tower wall and every solid in the course. Lava is the only thing it passes through. */
export function collideChallenge(
  player: Vector3,
  previous: Vector3,
  velocity: Vector3,
  difficulty: ChallengeDifficulty,
  height: number,
  radius = BODY_RADIUS
): { floorHeight: number; pressingWall: boolean; inLava: boolean } {
  const { floor, pressing } = collideSolids(player, previous, velocity, getChallengePlatforms(difficulty).solids, height, radius)
  let pressingWall = pressing

  const dist = Math.hypot(player.x, player.z)
  const maxRadius = WALL_RADIUS - radius
  if (dist > maxRadius) {
    const inward = new Vector3(-player.x / dist, 0, -player.z / dist)
    player.addScaledVector(inward, dist - maxRadius)
    stopInto(velocity, inward)
    pressingWall = true
  }

  return { floorHeight: floor, pressingWall, inLava: player.y <= BOTTOM_LAVA_Y - LAVA_BURN_DEPTH }
}

/** Bleeds speed off along a surface; `surface` is one of CHALLENGE_FRICTION. */
export function applyFriction(velocity: Vector3, rate: number, dt: number, onWall = false) {
  const keep = Math.exp(-rate * dt)
  velocity.x *= keep
  velocity.z *= keep
  if (onWall && velocity.y < 0) velocity.y *= keep // Slows falling, never a jump.
}
