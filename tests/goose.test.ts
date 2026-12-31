import { describe, expect, test } from 'bun:test'
import { COUGH_SECONDS, GOOSE_SCALE, GOOSE_START, GooseBrain, GREET_SECONDS, NAP_SECONDS, NAP_SPOT, newGoose, readGoose, SWALLOW_SECONDS, TREAT_SECONDS, type GoosePerson, type GooseWorld } from '../src/lib/goose'
import { NavGrid } from '../src/lib/navGrid'
import type { Solid } from '../src/lib/solids'
import { KITTY, KITTY_SIGN, growKittySolid, kittySolid, MEALS_TO_FULL_SIZE } from '../src/lib/kitty'
import { snackForPuppy } from '../src/lib/knives'
import { GooseRig } from '../src/lib/goosePose'
import { Bone, Group, Object3D, Vector3 } from 'three'
// @ts-ignore: a plain script the models are made with
import { openGlb } from '../scripts/lib/glb.mjs'

const solids: Solid[] = [
  { x: 0, z: 0, hx: 3, hz: 0.5, bottom: 0, top: 1 },
  { x: -7, z: -13, hx: 0.75, hz: 0.4, bottom: 0, top: 1 },
]
const nav = new NavGrid({ minX: -8, maxX: 8, minZ: -17, maxZ: 15 }, solids, 0.6, 1.8)
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const me = (x: number, z: number): GoosePerson => ({ id: 'me', x, z, yaw: 0 })
const world = (over: Partial<GooseWorld> = {}): GooseWorld => ({ people: [], corpses: [], nav, ...over })
/** Metres of open floor between him and the nearest thing standing on it */
const clearance = (at: { x: number; z: number }) => Math.min(...solids.map(s => Math.hypot(Math.max(0, Math.abs(at.x - s.x) - s.hx), Math.max(0, Math.abs(at.z - s.z) - s.hz))))
function run(brain: GooseBrain, seconds: number, each: (t: number) => GooseWorld, until: () => boolean = () => false) {
  for (let t = 0; t < seconds; t += 1 / 60) { brain.update(1 / 60, each(t)); if (until()) return t }
  return null
}

describe('goose', () => {
  test('walks around things, never through them', () => {
    const brain = new GooseBrain(newGoose(), seeded())
    const seen = new Set<string>()
    run(brain, 240, () => { expect(clearance(brain.state)).toBeGreaterThan(0.4); seen.add(`${Math.round(brain.state.x / 4)},${Math.round(brain.state.z / 4)}`); return world() })
    expect(seen.size).toBeGreaterThan(8)
  })
  test('visits players and greets them once in a while', () => {
    const brain = new GooseBrain(newGoose(), seeded())
    expect(run(brain, 60, () => world({ people: [me(3, 7)] }), () => brain.state.mode === 'greet')).not.toBeNull()
    expect(Math.hypot(brain.state.x - 3, brain.state.z - 7)).toBeLessThan(3.5)
    expect(run(brain, GREET_SECONDS + 1, () => world({ people: [me(3, 7)] }), () => brain.state.mode === 'idle')).not.toBeNull()
  })
  test('greets from the front, without walking through the player, even when he starts behind them', () => {
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const person = { ...me(3, 7), yaw }
      const brain = new GooseBrain({ ...newGoose(), x: 3 + Math.sin(yaw) * 3, z: 7 + Math.cos(yaw) * 3, mode: 'visit', target: 'me' }, seeded())
      expect(run(brain, 12, () => { expect(Math.hypot(brain.state.x - 3, brain.state.z - 7)).toBeGreaterThan(0.8); return world({ people: [person] }) }, () => brain.state.mode === 'greet')).not.toBeNull()
      expect((brain.state.x - 3) * -Math.sin(yaw) + (brain.state.z - 7) * -Math.cos(yaw)).toBeGreaterThan(0.8)
    }
  })
  test('goes to a dead dummy and eats until it is gone', () => {
    const brain = new GooseBrain(newGoose(), seeded())
    const corpses = [{ owner: 'me', x: 0.45, z: 5.8 }]
    expect(run(brain, 20, () => world({ corpses }), () => brain.state.mode === 'eat')).not.toBeNull()
    run(brain, 0.1, () => world())
    expect(brain.state.mode).toBe('idle')
  })
  test('a cookie makes him cough, then hunt and swallow whoever gave it', () => {
    const brain = new GooseBrain(newGoose(), seeded())
    expect(brain.feedCookie('me')).toBe(true)
    expect(brain.feedCookie('other')).toBe(false)
    // Someone running away at full speed in circles is still caught
    const runner = (t: number) => world({ people: [me(Math.sin(t) * 5, 7 + Math.cos(t) * 5)] })
    run(brain, COUGH_SECONDS - 0.2, runner)
    expect(brain.state.mode).toBe('cough')
    const caught = run(brain, 25, runner, () => brain.state.mode === 'swallow')
    expect(caught).not.toBeNull()
    run(brain, SWALLOW_SECONDS + 0.1, runner)
    expect(brain.state.mode).toBe('idle')
  })
  test('reaches a player hiding where he does not fit', () => {
    const brain = new GooseBrain(newGoose(), seeded())
    brain.feedCookie('me')
    expect(run(brain, 30, () => world({ people: [me(0, 0)] }), () => brain.state.mode === 'swallow')).not.toBeNull()
  })
  test('gives up when the player leaves the ship', () => {
    const brain = new GooseBrain(newGoose(), seeded())
    brain.feedCookie('me')
    run(brain, COUGH_SECONDS + 1, () => world({ people: [me(8, 15)] }))
    expect(brain.state.mode).toBe('chase')
    run(brain, 0.1, () => world())
    expect(brain.state.mode).toBe('idle')
  })
  test('a dog treat makes him happy, never angry', () => {
    const brain = new GooseBrain(newGoose(), seeded())
    expect(brain.feedTreat('me')).toBe(true)
    expect(brain.feedCookie('me')).toBe(false)
    const seen = new Set<string>()
    run(brain, TREAT_SECONDS + 5, () => { seen.add(brain.state.mode); return world({ people: [me(3, 7)] }) })
    expect(seen.has('treat')).toBe(true)
    for (const angry of ['cough', 'chase', 'swallow']) expect(seen.has(angry)).toBe(false)
    brain.feedCookie('me')
    expect(brain.feedTreat('me')).toBe(false)
  })
  test('lies down next to Kitty for five seconds, again and again', () => {
    growKittySolid(MEALS_TO_FULL_SIZE)
    const sign: Solid = { x: KITTY_SIGN.x, z: KITTY_SIGN.z, hx: 0.65, hz: 0.06, yaw: KITTY_SIGN.yaw, bottom: 0, top: 1.56 }
    const ship = new NavGrid({ minX: -7.6, maxX: 7.6, minZ: -16.6, maxZ: 14.6 }, [...solids, kittySolid, sign], 0.85, 1.9 * GOOSE_SCALE)
    growKittySolid(0)
    const brain = new GooseBrain(newGoose(), seeded())
    for (let naps = 0; naps < 2; naps++) {
      expect(run(brain, 130, () => world({ nav: ship, people: [me(3, 7)] }), () => brain.state.mode === 'nap')).not.toBeNull()
      expect(Math.hypot(brain.state.x - NAP_SPOT.x, brain.state.z - NAP_SPOT.z)).toBeLessThan(0.3)
      expect(Math.hypot(brain.state.x - KITTY.x, brain.state.z - KITTY.z)).toBeLessThan(2.5)
      expect(run(brain, 10, () => world({ nav: ship }), () => brain.state.mode !== 'nap')).toBeCloseTo(NAP_SECONDS, 0)
    }
  })
  test('gets the snack in your hand, otherwise a treat before a cookie', () => {
    expect(snackForPuppy(['cookie', 'treat'], null)).toBe('treat')
    expect(snackForPuppy(['cookie', 'treat'], 'knife')).toBe('treat')
    expect(snackForPuppy(['cookie', 'treat'], 'cookie')).toBe('cookie')
    expect(snackForPuppy(['cookie'], null)).toBe('cookie')
    expect(snackForPuppy(['knife'], null)).toBeNull()
  })
  test('rejects nonsense from other players', () => {
    expect(readGoose({ ...newGoose(), x: NaN })).toBeNull()
    expect(readGoose({ ...newGoose(), mode: 'fly' })).toBeNull()
    expect(readGoose(null)).toBeNull()
    expect(readGoose({ ...newGoose(), x: 900 })?.x).toBeLessThan(9)
    expect(readGoose(newGoose())).toMatchObject(GOOSE_START)
  })
})

describe('gravity', () => {
  /** His real skeleton, straight out of the model file */
  const skeleton = () => {
    const { gltf } = openGlb('public/models/goose.glb'), bones = new Set<number>(gltf.skins[0].joints), model = new Group()
    const build = (index: number): Object3D => {
      const { name = '', translation = [0, 0, 0], rotation = [0, 0, 0, 1], scale = [1, 1, 1], children = [] } = gltf.nodes[index], node = bones.has(index) ? new Bone() : new Object3D()
      node.name = name; node.position.fromArray(translation); node.quaternion.fromArray(rotation); node.scale.fromArray(scale); children.forEach((child: number) => node.add(build(child)))
      return node
    }
    gltf.scenes[0].nodes.forEach((index: number) => model.add(build(index)))
    return model
  }
  const root = new Group(), model = skeleton(), hips = model.getObjectByName('hips')!, at = new Vector3()
  root.add(model); root.scale.setScalar(GOOSE_SCALE)
  const live = (rig: GooseRig, seconds: number) => { let highest = 0; for (let t = 0; t < seconds; t += 1 / 60) { root.position.x = Math.sin(t) * 2; rig.update(1 / 60, { crouch: Math.sin(t * 9) * 0.2, rear: t % 4 > 3 ? 1 : 0, lie: t % 6 > 5 ? 1 : 0 }); highest = Math.max(highest, hips.getWorldPosition(at).y) } return highest }
  test('he stands just as tall after ten visits to the ship as after one', () => {
    const first = live(new GooseRig(root, model), 7.6); let last = first
    for (let visit = 0; visit < 10; visit++) last = live(new GooseRig(root, model), 7.6)
    expect(last).toBeCloseTo(first, 2)
  })
  test('standing still, all four feet are on the floor', () => {
    root.position.set(0, 0, 0)
    const rig = new GooseRig(root, model); for (let i = 0; i < 240; i++) rig.update(1 / 60, {})
    for (const foot of rig.feet) expect(foot.y).toBeCloseTo(0, 2)
    for (const name of ['footL', 'footR']) expect(model.getObjectByName(name)!.getWorldPosition(at).y).toBeLessThan(0.76 * GOOSE_SCALE) // His heel, where it sits on the model
  })
})
