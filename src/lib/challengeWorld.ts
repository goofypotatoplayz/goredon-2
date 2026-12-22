import { Vector3 } from 'three'
import { type ChallengeDifficulty, CHALLENGE_REWARDS } from './dailyReset'

export interface PlatformDef {
  pos: [number, number, number]
  size: [number, number, number]
  rot?: [number, number, number]
  isWall?: boolean
}

export const TOWER_RADIUS = 8.4
export const BOTTOM_LAVA_Y = -3.8
export const CHALLENGE_GRAVITY = 4.8 // Low gravity in challenges for floaty, exciting parkour jumps
export const CHALLENGE_JUMP_IMPULSE = 4.8

// Cache courses per difficulty for deterministic geometry
const courseCache: Partial<Record<ChallengeDifficulty, { platforms: PlatformDef[]; summitHeight: number }>> = {}

export function getChallengePlatforms(difficulty: ChallengeDifficulty): { platforms: PlatformDef[]; summitHeight: number } {
  if (courseCache[difficulty]) return courseCache[difficulty]!

  const isEasy = difficulty === 'easy'
  const isHard = difficulty === 'hard'
  const targetHeight = CHALLENGE_REWARDS[difficulty].height

  const platforms: PlatformDef[] = [
    // Floating spawn platform in center with OPEN SPACE all around it
    { pos: [0, 0, 0], size: isEasy ? [2.4, 0.35, 2.4] : isHard ? [2.1, 0.35, 2.1] : [1.9, 0.32, 1.9] },
  ]

  if (isEasy) {
    // Easy: 11 stepping platforms, gentle 1.8m rise, 60deg spiral, generous 2.2m landing pads
    for (let i = 1; i <= 11; i++) {
      const a = (i * Math.PI) / 3
      const radius = 2.2 + (i % 2) * 0.35
      const py = i * 1.8
      const px = Math.cos(a) * radius
      const pz = Math.sin(a) * radius
      platforms.push({
        pos: [px, py, pz],
        size: [2.2, 0.35, 2.2],
      })
    }
  } else if (isHard) {
    // Hard: 16 stepping platforms with angled wall-run panels, 1.95m rise, size [1.8, 0.35, 1.8]
    for (let i = 1; i <= 16; i++) {
      const a = i * 0.65
      const radius = 2.7 + (i % 3) * 0.45
      const py = i * 1.95
      const px = Math.cos(a) * radius
      const pz = Math.sin(a) * radius
      platforms.push({
        pos: [px, py, pz],
        size: [1.8, 0.35, 1.8],
        rot: [0, a, 0],
      })
      // Wall-run grip panels alongside gaps
      if (i % 2 === 1) {
        platforms.push({
          pos: [px * 1.32, py + 0.9, pz * 1.32],
          size: [3.2, 2.4, 0.25],
          rot: [0, a + Math.PI / 2, 0],
          isWall: true,
        })
      }
    }
  } else {
    // Impossible: 21 stepping platforms up to 46m, 2.05m rise, size [1.5, 0.32, 1.5]
    for (let i = 1; i <= 21; i++) {
      const a = i * 0.82
      const radius = 3.0 + (i % 4) * 0.55
      const py = i * 2.05
      const px = Math.cos(a) * radius
      const pz = Math.sin(a) * radius
      platforms.push({
        pos: [px, py, pz],
        size: [1.5, 0.32, 1.5],
      })
      // Wall-run grip panels
      if (i % 2 === 1) {
        platforms.push({
          pos: [px * 1.25, py + 0.85, pz * 1.25],
          size: [3.4, 2.6, 0.25],
          rot: [0, a + Math.PI / 2, 0],
          isWall: true,
        })
      }
    }
  }

  // Summit platform at the top
  platforms.push({
    pos: [0, targetHeight, 0],
    size: [5.2, 0.5, 5.2],
  })

  const course = { platforms, summitHeight: targetHeight }
  courseCache[difficulty] = course
  return course
}

/**
 * Hand collision / grip contact detection in challenges.
 * Allows gripping and pushing off tower walls and all climbing platforms!
 */
export function challengeContact(point: Vector3, difficulty: ChallengeDifficulty): Vector3 | null {
  const { platforms, summitHeight } = getChallengePlatforms(difficulty)

  // 1. Cylindrical tower outer wall collision (radius ~8.4m, height from bottom lava to summit)
  const dist = Math.hypot(point.x, point.z)
  if (dist >= 8.0 && dist <= 8.65 && point.y >= BOTTOM_LAVA_Y - 0.5 && point.y <= summitHeight + 8) {
    // Inward facing normal from cylindrical wall
    return new Vector3(-point.x / dist, 0, -point.z / dist)
  }

  // 2. Check all platforms & wall-run panels
  for (const p of platforms) {
    const hx = p.size[0] / 2 + 0.12
    const hy = p.size[1] / 2 + 0.12
    const hz = p.size[2] / 2 + 0.12

    const dx = point.x - p.pos[0]
    const dy = point.y - p.pos[1]
    const dz = point.z - p.pos[2]

    if (Math.abs(dx) <= hx && Math.abs(dy) <= hy && Math.abs(dz) <= hz) {
      const ox = hx - Math.abs(dx)
      const oy = hy - Math.abs(dy)
      const oz = hz - Math.abs(dz)

      if (oy <= ox && oy <= oz) {
        return new Vector3(0, dy > 0 ? 1 : -1, 0)
      } else if (ox <= oz) {
        return new Vector3(dx > 0 ? 1 : -1, 0, 0)
      } else {
        return new Vector3(0, 0, dz > 0 ? 1 : -1)
      }
    }
  }

  return null
}

/**
 * Physical body collision for player in challenges:
 * - Outer cylindrical tower wall keeps player inside tower
 * - Landing on platforms
 * - Open space fall detection
 * - Bottom lava detection
 */
export function collideChallenge(
  player: Vector3,
  previous: Vector3,
  velocity: Vector3,
  difficulty: ChallengeDifficulty
): { floorHeight: number; inLava: boolean } {
  const { platforms } = getChallengePlatforms(difficulty)

  // 1. Tower Outer Wall Physical Collision - Hard boundary keeps player inside!
  const dist = Math.hypot(player.x, player.z)
  const maxRadius = 8.15
  if (dist > maxRadius) {
    player.x = (player.x / dist) * maxRadius
    player.z = (player.z / dist) * maxRadius
    const outwardVel = (velocity.x * player.x + velocity.z * player.z) / dist
    if (outwardVel > 0) {
      velocity.x -= (player.x / dist) * outwardVel * 0.9
      velocity.z -= (player.z / dist) * outwardVel * 0.9
    }
  }

  // 2. Platform floor / landing detection
  let highestFloor = -999 // No floor by default: you fall through open space!
  const playerRadius = 0.32

  for (const p of platforms) {
    if (p.isWall) continue // Wall panels provide handhold/grip, not walking floor
    const hx = p.size[0] / 2 + playerRadius
    const hz = p.size[2] / 2 + playerRadius
    const topY = p.pos[1] + p.size[1] / 2

    // Check if player's (x, z) is over this platform
    if (Math.abs(player.x - p.pos[0]) <= hx && Math.abs(player.z - p.pos[2]) <= hz) {
      if (previous.y >= topY - 0.35 && player.y >= topY - 0.45) {
        if (topY > highestFloor) {
          highestFloor = topY
        }
      }
    }
  }

  // 3. Lava contact check: true if player falls into the bottom lava pool
  const inLava = player.y <= BOTTOM_LAVA_Y + 0.45

  return { floorHeight: highestFloor, inLava }
}
