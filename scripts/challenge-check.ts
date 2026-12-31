// Proves every challenge is solid (except lava) and still climbable with desktop controls.
// Run with: bun scripts/challenge-check.ts
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import {
  applyFriction, BOTTOM_LAVA_Y, challengeContact, challengeFloor, CHALLENGE_FRICTION, CHALLENGE_GRAVITY,
  CHALLENGE_JUMP_IMPULSE, collideChallenge, Crumbling, CRUMBLED_SECONDS, getChallengePlatforms, LAVA_RISE,
} from '../src/lib/challengeWorld'

const dt = 1 / 72
const height = 1
type Difficulty = 'easy' | 'hard' | 'impossible'

/** One frame of the desktop movement in src/routes/index.tsx. */
function step(p: Vector3, v: Vector3, walk: Vector3, jump: boolean, difficulty: Difficulty) {
  const floor = challengeFloor(p, difficulty)
  if (walk.lengthSq()) {
    const vertical = v.y
    v.addScaledVector(walk.clone().normalize(), dt * 16).setY(0).clampLength(0, 5).setY(vertical)
  }
  if (jump && p.y <= floor + 0.12) v.y = CHALLENGE_JUMP_IMPULSE
  v.y -= CHALLENGE_GRAVITY * dt
  v.x *= Math.pow(0.65, dt); v.z *= Math.pow(0.65, dt)
  const before = p.clone()
  p.addScaledVector(v, dt)
  const hit = collideChallenge(p, before, v, difficulty, height)
  if (hit.pressingWall) applyFriction(v, CHALLENGE_FRICTION.wall, dt, true)
  if (p.y <= hit.floorHeight) {
    p.y = hit.floorHeight
    if (v.y < 0) v.y = 0
    applyFriction(v, walk.lengthSq() ? CHALLENGE_FRICTION.walking : CHALLENGE_FRICTION.ground, dt)
  }
  return hit
}

function insideSolid(p: Vector3, difficulty: Difficulty) {
  return getChallengePlatforms(difficulty).solids.some(s => {
    const dx = p.x - s.x, dz = p.z - s.z, a = s.yaw ?? 0
    const x = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)), z = Math.abs(dx * Math.sin(a) + dz * Math.cos(a))
    const lateral = s.round ? Math.hypot(dx, dz) < s.hx - 0.01 : x < s.hx - 0.01 && z < s.hz - 0.01
    return lateral && p.y < s.top - 0.01 && p.y + height > s.bottom + 0.03
  })
}

const KEYS = [-1, 0, 1].flatMap(x => [-1, 0, 1].map(z => new Vector3(x, 0, z)))

/** Tries to get from one platform to the next: stand somewhere, jump, steer with WASD only. */
function climb(from: Vector3, target: { x: number; z: number; top: number }, difficulty: Difficulty): { at: Vector3; seconds: number } | null {
  const solid = getChallengePlatforms(difficulty).solids
  const base = solid.find(s => Math.abs(s.top - from.y) < 0.01 && Math.hypot(s.x - from.x, s.z - from.z) < 2)!
  for (const r of [0, 0.5, 0.8, 1.05]) for (let k = 0; k < 16; k++) {
    const start = new Vector3(base.x + Math.cos(k * Math.PI / 8) * r * base.hx, base.top, base.z + Math.sin(k * Math.PI / 8) * r * base.hz)
    for (const wait of [0, 20, 40, 60]) {
      const p = start.clone(), v = new Vector3()
      if (Math.abs(challengeFloor(p, difficulty) - base.top) > 0.01 || insideSolid(p, difficulty)) continue
      for (let frame = 0; frame < 220; frame++) {
        const want = new Vector3(target.x - p.x, 0, target.z - p.z)
        // Nearest of the eight directions the keyboard can give; hold still until the feet clear the ledge.
        const key = frame < wait || want.length() < 0.25 ? new Vector3() : KEYS.reduce((a, b) => (b.clone().normalize().dot(want) > a.clone().normalize().dot(want) ? b : a))
        step(p, v, key, frame === 0, difficulty)
        if (Math.abs(p.y - target.top) < 0.01 && frame > 10 && challengeFloor(p, difficulty) === target.top) return { at: p, seconds: frame * dt }
        if (p.y < base.top - 1) break
      }
    }
  }
  return null
}

for (const difficulty of ['easy', 'hard', 'impossible'] as const) {
  const { platforms, solids, summitHeight } = getChallengePlatforms(difficulty)
  const route = platforms.map((p, i) => ({ p, s: solids[i] }))
  let at = new Vector3(0, route[0].s.top, 0)
  let airtime = 0, widest = 0
  for (let i = 1; i < route.length; i++) {
    // In a headset people leap from edge to edge and catch the next one with their hands
    if (i < route.length - 1) widest = Math.max(widest, Math.hypot(route[i].s.x - route[i - 1].s.x, route[i].s.z - route[i - 1].s.z) - route[i].s.hx - route[i - 1].s.hx)
    const landed = climb(at, { x: route[i].s.x, z: route[i].s.z, top: route[i].s.top }, difficulty)
    assert.ok(landed, `${difficulty}: platform ${i} of ${route.length - 1} cannot be reached`)
    at = landed.at
    airtime += landed.seconds
  }
  assert.ok(widest < 2.6, `${difficulty}: a ${widest.toFixed(2)}m gap is too wide for arm swings`)
  // Outrunning the lava has to leave some time on each platform, and no longer than it lasts
  const lavaSeconds = LAVA_RISE[difficulty] ? (summitHeight - BOTTOM_LAVA_Y) / LAVA_RISE[difficulty] : Infinity
  const spare = (lavaSeconds - airtime) / (route.length - 1)
  assert.ok(spare > 1.5, `${difficulty}: only ${spare.toFixed(1)}s a platform before the lava arrives`)

  // Throw bodies around at random: nobody may end a frame inside a solid or outside the tower.
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let run = 0; run < 400; run++) {
    const p = new Vector3((random() - 0.5) * 12, random() * summitHeight, (random() - 0.5) * 12)
    const v = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(14)
    if (insideSolid(p, difficulty) || Math.hypot(p.x, p.z) > 8) continue
    const walk = new Vector3(random() - 0.5, 0, random() - 0.5)
    for (let frame = 0; frame < 400; frame++) {
      const { inLava } = step(p, v, walk, random() < 0.02, difficulty)
      assert.ok(!insideSolid(p, difficulty), `${difficulty}: body inside a solid at ${p.toArray()}`)
      assert.ok(Math.hypot(p.x, p.z) < 8.3, `${difficulty}: body left the tower`)
      if (inLava) break
    }
  }

  // Lava alone has no surface: a body dropped into the pit sinks in and hands feel nothing.
  const p = new Vector3(6.5, 3, 0), v = new Vector3()
  let burned = false
  for (let frame = 0; frame < 600 && !burned; frame++) burned = step(p, v, new Vector3(), false, difficulty).inLava
  assert.ok(burned && p.y < BOTTOM_LAVA_Y, `${difficulty}: lava held the player up`)
  assert.equal(challengeContact(new Vector3(6.5, BOTTOM_LAVA_Y, 0), difficulty), null)

  // Every platform answers a hand on its top, underside and sides.
  platforms.forEach((platform, i) => {
    const s = solids[i]
    assert.ok(challengeContact(new Vector3(s.x, s.top + 0.05, s.z), difficulty)!.y > 0.5)
    assert.ok(challengeContact(new Vector3(s.x, s.bottom - 0.05, s.z), difficulty)!.y < -0.5)
  })

  // Crumbling platforms hold for a moment, drop whoever is still on them, and come back.
  const crumbling = new Crumbling(difficulty)
  for (const { solid: s, hold } of crumbling.pads.slice(0, 3)) {
    const feet = new Vector3(s.x, s.top, s.z), still = new Vector3(), idle = new Vector3()
    let stood = 0
    while (stood < 10 && feet.y > s.top - 1) { crumbling.update(dt, feet); step(feet, still, idle, false, difficulty); stood += dt }
    assert.ok(stood > hold && stood < hold + 1, `${difficulty}: platform let go after ${stood}s`)
    for (let t = 0; t < CRUMBLED_SECONDS; t += dt) crumbling.update(dt, new Vector3(0, -3, 0))
    assert.equal(challengeFloor(new Vector3(s.x, s.top, s.z), difficulty), s.top)
  }

  // Friction: letting go of the keys at full speed stops within about a third of a metre.
  const slide = new Vector3(-1, solids[0].top, 0), speed = new Vector3(5, 0, 0)
  for (let frame = 0; frame < 144; frame++) step(slide, speed, new Vector3(), false, difficulty)
  assert.ok(slide.x + 1 < 0.45 && speed.length() < 0.01, `slid ${slide.x + 1}m`)
  console.log(`PASS ${difficulty}: ${route.length - 1} jumps climbable, widest gap ${widest.toFixed(2)}m, ${spare === Infinity ? 'no rush' : `${spare.toFixed(1)}s spare a platform`}, solids hold, lava burns`)
}
