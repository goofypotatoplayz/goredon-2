import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Object3D } from 'three'
import { NECK_LIMIT, wrap, type MonsterKind } from './monster'

type Point = readonly [number, number, number]
/** How each of them carries itself. Points are in its own space, for its left hand. */
interface Style {
  /** Middle of the face, from where the neck bends */
  face: Point
  /** Where a hand hangs, where it reaches on the hunt, and where a lunge winds up and lands */
  hang: Point
  reach: Point
  high: Point
  low: Point
  lean: number
  huntLean: number
  crouch: number
  huntCrouch: number
  /** Below and above these speeds it walks and runs */
  gait: readonly [number, number]
  /** Moves in ticks this many to a stride, like something that should not be moving */
  ticks?: number
  /** Jerks its head about */
  twitch: number
  loud: number
  /** How badly it drags its right leg, how far its spine writhes, and how far its head tips over while it stares */
  limp: number
  writhe: number
  tilt: number
  /** Where its right hand hangs instead, for arms that do not match */
  odd: Point
  /** Drops onto its hands to run */
  crawls?: boolean
}
const STYLES: Record<MonsterKind, Style> = {
  robot: { face: [0, 0.21, 0.16], hang: [0.6, 0.98, 0.06], reach: [0.5, 1.3, 0.58], high: [0.75, 2.05, 0.02], low: [0.12, 0.95, 0.75], lean: 0.06, huntLean: 0.42, crouch: 0.1, huntCrouch: 0.32, gait: [1.8, 4.2], twitch: 0.22, loud: 1, limp: 0.75, writhe: 0.05, tilt: 0.3, odd: [0.68, 0.8, -0.2] },
  creature: { face: [0, 0.21, 0.09], hang: [0.5, 0.98, 0.34], reach: [0.36, 1.28, 0.98], high: [0.75, 2.2, 0.3], low: [0.16, 1, 1.05], lean: 0.34, huntLean: 0.5, crouch: 0.4, huntCrouch: 0.3, gait: [2, 5.4], twitch: 1.3, loud: 0.8, limp: 0.35, writhe: 0.2, tilt: 0.75, odd: [0.3, 1.2, 0.52], crawls: true },
  mannequin: { face: [0, 0.17, 0.08], hang: [0.27, 0.86, 0.03], reach: [0.17, 1.42, 0.52], high: [0.3, 1.85, 0.2], low: [0.14, 1.1, 0.55], lean: 0, huntLean: 0.16, crouch: 0.04, huntCrouch: 0.12, gait: [2, 5], ticks: 5, twitch: 0.7, loud: 0.65, limp: 0.2, writhe: 0.07, tilt: 1.05, odd: [0.4, 1.3, 0.24] },
  // It has watched a great many people walk by now, and has got it exactly right. Both arms, both legs, no limp.
  mimic: { face: [0, 0.17, 0.13], hang: [0.42, 0.94, 0.06], reach: [0.34, 1.34, 0.6], high: [0.55, 2.05, 0.12], low: [0.13, 1.05, 0.66], lean: 0.07, huntLean: 0.34, crouch: 0.05, huntCrouch: 0.3, gait: [1.9, 4.6], twitch: 0.3, loud: 0.85, limp: 0, writhe: 0.02, tilt: 0.7, odd: [0.42, 0.94, 0.06] },
}
/** How far the helmet itself turns; the chest twists for the rest */
const HEAD_TURN = 0.95, CHEST_TURN = 0.4

export interface MonsterPosture {
  /** 0 walks tall, 1 charges bent forward with its arms out */
  hunt: number
  /** Leans the chest forward, in radians */
  lean: number
  /** Knees give way: 0 standing, 1 on its knees */
  kneel: number
  /** Raises both arms (0 to 1) and throws them forward (0 to 1) to snatch at someone */
  windup: number
  strike: number
  /** Takes its right leg off the ground (0 to 1): the thigh swings up by `thigh` and the knee bends by `knee`, in radians */
  leg: number
  thigh: number
  knee: number
  /** Tips the head forward on top of following anyone, in radians */
  nod: number
  /** Both hands reach for `hands` instead of swinging */
  grab: number
  /** Trembles, for power failing or squeezing hard */
  shake: number
  /** Hauling itself up the side of something, and dropping off it */
  climb: number
  fall: number
  /** Bent double under a low ceiling */
  stoop: number
}

/** Walks, lunges, grabs and kicks with any of the ship's monsters. None came with animation, so every step is worked out from how far it moved. */
export class MonsterRig {
  readonly posture: MonsterPosture = { hunt: 0, lean: 0, kneel: 0, windup: 0, strike: 0, leg: 0, thigh: 0, knee: 0, nod: 0, grab: 0, shake: 0, climb: 0, fall: 0, stoop: 0 }
  /** Where its hands go while grabbing, in the world */
  readonly hands = [new Vector3(), new Vector3()]
  /** What the head follows, in the world */
  lookAt: Vector3 | null = null
  onStep: (() => void) | null = null
  /** How many legs it has had off it. It carries on, on whatever there is. */
  short = 0
  private bone: Record<string, Object3D> = {}
  private phase = 0
  private pace = 0
  private headYaw = 0
  private headPitch = 0
  private last = new Vector3()
  private lastYaw = 0
  /** Where the hips rest, and the leg bones, measured on the model */
  private hipRest: number
  private hipDrop: number
  private thigh: number
  private shin: number
  private ankle: number
  private style: Style
  private wrists: Vector3[]
  private jerk = { until: 0, yaw: 0, roll: 0 }
  /** A fit that runs through its whole body: when the next one is due, how strong this one still is, and which way it throws everything */
  private fit = { due: 1.5, strength: 0, bend: 0, side: 0, arm: 0 }
  /** How long it has been staring at someone, and how far up the wall its hands have walked */
  private stare = 0
  private rungs = 0
  private time = 0
  private fresh = true
  private s = { target: new Vector3(), shoulder: new Vector3(), to: new Vector3(), pole: new Vector3(), elbow: new Vector3(), a: new Quaternion(), b: new Quaternion(), chest: new Quaternion(), local: new Vector3() }

  constructor(private root: Object3D, model: Object3D, kind: MonsterKind) {
    this.style = STYLES[kind]
    model.traverse(node => { this.bone[node.name] = node })
    const { hips, thighL, shinL, footL } = this.bone
    // The model is kept between visits in whatever pose it was left, so its true rest height is noted the first time
    this.hipRest = hips.userData.rest ??= hips.position.y
    this.hipDrop = -thighL.position.y; this.thigh = shinL.position.length(); this.shin = footL.position.length()
    this.ankle = this.hipRest + thighL.position.y + shinL.position.y + footL.position.y
    const [x, y, z] = this.style.hang
    this.wrists = [new Vector3(x, y, z), new Vector3(-this.style.odd[0], this.style.odd[1], this.style.odd[2])]
  }
  /** Skip the smoothing once, after it appears somewhere new */
  jump() { this.fresh = true }
  /** Middle of its face, in the world */
  face(out: Vector3) { return this.bone.head.localToWorld(out.set(...this.style.face)) }

  /** Both feet, in the world, for the shadows under them */
  readonly feet = [new Vector3(), new Vector3()]
  findFeet() { this.bone.footL.getWorldPosition(this.feet[0]); this.bone.footR.getWorldPosition(this.feet[1]); return this.feet }

  private arm(index: number, target: Vector3, ease: number) {
    const side = index ? -1 : 1, name = index ? 'R' : 'L', { s, bone } = this
    const upper = bone[`upperArm${name}`], fore = bone[`foreArm${name}`], hand = bone[`hand${name}`]
    const wrist = this.wrists[index].lerp(target, ease)
    // Everything below is measured in its own space
    upper.getWorldPosition(s.shoulder); this.root.worldToLocal(s.shoulder)
    const l1 = fore.position.length(), l2 = hand.position.length()
    s.to.copy(wrist).sub(s.shoulder)
    const far = MathUtils.clamp(s.to.length(), 0.12, l1 + l2 - 0.004)
    s.to.normalize()
    const bend = Math.acos(MathUtils.clamp((l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), -1, 1))
    // Elbows point out, down and back
    s.pole.set(side * 0.9, -0.55, -0.5).addScaledVector(s.to, -s.pole.dot(s.to)).normalize()
    s.elbow.copy(s.to).multiplyScalar(Math.cos(bend)).addScaledVector(s.pole, Math.sin(bend))
    this.root.getWorldQuaternion(s.a).invert(); upper.parent!.getWorldQuaternion(s.chest).premultiply(s.a)
    s.a.setFromUnitVectors(s.local.copy(fore.position).normalize(), s.elbow)
    upper.quaternion.copy(s.b.copy(s.chest).invert()).multiply(s.a)
    s.elbow.multiplyScalar(l1).add(s.shoulder)
    s.to.multiplyScalar(far).add(s.shoulder).sub(s.elbow).normalize()
    s.b.setFromUnitVectors(s.local.copy(hand.position).normalize(), s.to)
    fore.quaternion.copy(s.a.invert()).multiply(s.b)
  }

  update(delta: number, goal: Partial<MonsterPosture> = {}, ease = 7) {
    const { posture: p, bone, root, s, style } = this, dt = Math.min(delta, 0.05)
    const rest: MonsterPosture = { hunt: 0, lean: style.lean, kneel: 0, windup: 0, strike: 0, leg: 0, thigh: p.thigh, knee: p.knee, nod: 0, grab: 0, shake: 0, climb: 0, fall: 0, stoop: 0, ...goal }; if (this.short) rest.kneel = Math.max(rest.kneel, this.short * 0.5)
    const follow = this.fresh ? 1 : 1 - Math.exp(-ease * dt)
    for (const key of Object.keys(p) as (keyof MonsterPosture)[]) p[key] += (rest[key] - p[key]) * follow
    this.time += dt

    // ---- Legs: the stride is matched to the ground covered, so its feet do not slide
    const turned = Math.abs(wrap(root.rotation.y - this.lastYaw))
    let moved = this.fresh ? 0 : Math.hypot(root.position.x - this.last.x, root.position.z - this.last.z)
    if (moved > 1.5) moved = 0
    this.rungs += this.fresh ? 0 : Math.min(0.2, Math.abs(root.position.y - this.last.y)) * 5.5
    this.last.copy(root.position); this.lastYaw = root.rotation.y
    const travel = moved + (this.fresh ? 0 : Math.min(turned, 0.2) * 0.3)
    this.pace = MathUtils.damp(this.pace, travel / Math.max(dt, 0.001), 9, dt)
    const run = MathUtils.smoothstep(this.pace, ...style.gait), going = MathUtils.smoothstep(this.pace, 0.03, 0.5)
    const swing = MathUtils.lerp(0.36, 0.68, run)
    const before = this.phase
    this.phase += travel * Math.PI / (2 * (this.thigh + this.shin + 0.08) * Math.sin(swing))
    if (Math.floor(before / Math.PI) !== Math.floor(this.phase / Math.PI) && going > 0.3) this.onStep?.()
    const tick = style.ticks ? Math.PI / style.ticks : 0, step = tick ? Math.round(this.phase / tick) * tick : this.phase
    /** Down on its hands, once it is really moving */
    const crawl = style.crawls ? p.hunt * MathUtils.smoothstep(this.pace, 1.6, 3.6) * (1 - p.climb) : 0
    // Someone who only ever saw it walk would think it was broken
    const limp = style.limp * going * (1 - run) * (1 - p.climb)
    const crouch = style.crouch + p.hunt * style.huntCrouch + crawl * 0.85 + p.stoop * 1.35 + Math.max(0, Math.sin(step + Math.PI)) * limp * 0.32
    let lowest = Infinity
    for (const [index, name] of ['L', 'R'].entries()) {
      // The bad leg comes late, stiff, and barely leaves the floor
      const lame = index ? limp : 0, phase = step + index * Math.PI - lame * 0.45, lift = Math.max(0, Math.cos(phase)) * (1 - lame * 0.75)
      let thigh = -Math.sin(phase) * swing * going - crouch * 0.6 - lift * 0.28 * going
      let knee = crouch * 1.15 + lift * MathUtils.lerp(0.75, 1.35, run) * going
      thigh = MathUtils.lerp(thigh, -0.15 - index * 0.12, p.kneel); knee = MathUtils.lerp(knee, 1.72, p.kneel)
      if (index) { thigh = MathUtils.lerp(thigh, -p.thigh, p.leg); knee = MathUtils.lerp(knee, p.knee, p.leg) }
      // One knee up, then the other
      const rung = Math.sin(this.rungs + index * Math.PI)
      thigh = MathUtils.lerp(thigh, -1.05 - rung * 0.6, p.climb); knee = MathUtils.lerp(knee, 1.5 + rung * 0.5, p.climb)
      thigh = MathUtils.lerp(thigh, index ? 0.25 : -0.7, p.fall); knee = MathUtils.lerp(knee, index ? 0.5 : 1.1, p.fall)
      bone[`thigh${name}`].rotation.set(thigh, lame * 0.35, (index ? -1 : 1) * (0.03 + crawl * 0.3 + p.climb * 0.45))
      bone[`shin${name}`].rotation.x = knee
      bone[`foot${name}`].rotation.x = -(thigh + knee) * (1 - p.kneel) + lift * 0.35 * going + p.kneel * 0.7
      if (index && p.leg) bone.footR.rotation.x = MathUtils.lerp(bone.footR.rotation.x, -0.25, p.leg)
      const drop = this.thigh * Math.cos(thigh) + this.shin * Math.cos(thigh + knee), kneeDrop = this.thigh * Math.cos(thigh) + 0.09 - this.ankle
      if (index && p.leg > 0.4) continue // The other one is doing the standing
      // It stands on whichever reaches the floor first, foot or knee, however far down it has got
      lowest = Math.min(lowest, -Math.max(drop + Math.sin(Math.min(1, p.kneel) * Math.PI) * 0.08, kneeDrop))
    }
    const stands = this.hipRest - this.hipDrop
    // On a wall there is nothing under its feet to stand on
    const hips = MathUtils.lerp(this.hipRest + (this.ankle - (stands + lowest)), this.hipRest - 0.12, Math.max(p.climb, p.fall))
    bone.hips.position.y = this.fresh ? hips : MathUtils.damp(bone.hips.position.y, hips, 24, dt)
    const sway = Math.sin(step) * going
    const tremble = () => (Math.random() - 0.5) * p.shake * 0.09
    // ---- Things no living spine should do. The Mannequin's come in ticks, like the rest of it.
    const { fit } = this, clock = style.ticks ? Math.floor(this.time * 9) / 9 : this.time, busy = Math.max(p.grab, p.windup, p.strike, p.kneel)
    if (this.time > fit.due) {
      fit.strength = 0.5 + Math.random() * 0.5; fit.bend = (Math.random() - 0.35) * 0.9; fit.side = (Math.random() - 0.5) * 1.3; fit.arm = Math.random() * Math.PI * 2
      // They come in clusters, then not at all for just long enough
      fit.due = this.time + (Math.random() < 0.55 ? 0.09 + Math.random() * 0.16 : 1.6 + Math.random() * 4.5)
    }
    fit.strength *= Math.exp(-(style.ticks ? 5 : 8) * dt)
    const spasm = fit.strength * style.twitch * 0.42 * (1 - busy), writhe = style.writhe * (1 - busy * 0.8)
    const twist = Math.sin(clock * 0.83) * writhe + Math.sin(clock * 2.1 + 1) * writhe * 0.4, buckle = Math.sin(clock * 0.61 + 2) * writhe + sway * limp * 0.16
    bone.hips.rotation.set(0, sway * 0.12 + limp * 0.1, sway * (0.05 + limp * 0.09) - limp * 0.06)
    const breath = Math.sin(this.time * (1.6 + p.hunt * 3)) * (style.crawls ? 0.045 : 0.015)

    // ---- Head: follows the player, but only as far as a neck goes. Behind it, the head faces front and the body has to come round.
    let yaw = 0, pitch = 0
    this.stare = this.lookAt ? this.stare + dt : Math.max(0, this.stare - dt * 3)
    if (this.lookAt) {
      root.worldToLocal(bone.head.getWorldPosition(s.local))
      s.target.copy(this.lookAt); root.worldToLocal(s.target)
      const round = Math.atan2(s.target.x, s.target.z)
      if (Math.abs(round) < NECK_LIMIT) { yaw = MathUtils.clamp(round, -HEAD_TURN - CHEST_TURN, HEAD_TURN + CHEST_TURN); pitch = MathUtils.clamp(Math.atan2(s.local.y + 0.1 - s.target.y, Math.max(0.12, Math.hypot(s.target.x, s.target.z - s.local.z))), -0.35, 1.25) }
    }
    if (style.twitch && this.time > this.jerk.until) {
      const calm = Math.random() < 0.55
      this.jerk = { until: this.time + (calm ? 0.6 + Math.random() * 1.8 : 0.07 + Math.random() * 0.12), yaw: calm ? 0 : (Math.random() - 0.5) * style.twitch, roll: calm && style.ticks ? this.jerk.roll : (Math.random() - 0.5) * style.twitch }
    }
    const look = this.fresh ? 1 : 1 - Math.exp(-(style.ticks ? 16 : 6.5) * dt)
    this.headYaw += (yaw - this.headYaw) * look; this.headPitch += (pitch - this.headPitch) * look
    // The longer it looks, the further its head tips over, and then it snaps back and starts again
    const cycle = this.stare % 5.2, tipped = style.tilt * MathUtils.smoothstep(cycle, 0.5, 4.6) * (cycle > 5 ? 0 : 1) * (Math.floor(this.stare / 5.2) % 2 ? -1 : 1) * (1 - busy) * (1 - p.hunt * 0.4)
    const idle = this.lookAt ? 0 : Math.sin(clock * 0.47) * style.tilt * 0.5 * (1 - busy)
    const chestYaw = this.headYaw * CHEST_TURN / (HEAD_TURN + CHEST_TURN), lean = p.lean + p.hunt * style.huntLean + breath + crawl * 0.55 + p.stoop * 0.75 - p.climb * 0.15 - p.fall * 0.3
    bone.spine.rotation.set(lean * 0.4 + tremble() + spasm * fit.bend * 0.5, chestYaw * 0.4 - sway * 0.08 + twist, tremble() + buckle + spasm * fit.side * 0.5)
    bone.chest.rotation.set(lean * 0.6 + tremble() + spasm * fit.bend, chestYaw * 0.6 - sway * 0.1 - twist * 1.3, -sway * 0.03 + tremble() - buckle * 1.2 + spasm * fit.side)
    bone.head.rotation.set(this.headPitch - lean * 0.85 + p.nod + tremble() * 2, this.headYaw - chestYaw + this.jerk.yaw, tremble() * 2 + this.jerk.roll + tipped + idle + buckle * 0.4 - spasm * fit.side * 1.6)
    root.updateMatrixWorld(true)

    // ---- Arms
    for (const index of [0, 1]) {
      const side = index ? -1 : 1, beat = Math.sin(step + (index ? 0 : Math.PI)), { reach, high, low } = style, hang = index ? style.odd : style.hang
      s.target.set(side * MathUtils.lerp(hang[0], reach[0], p.hunt), MathUtils.lerp(hang[1], reach[1], p.hunt) + Math.sin(this.time * 5 + index * 2) * 0.03 * p.hunt, MathUtils.lerp(hang[2], reach[2], p.hunt) + beat * going * MathUtils.lerp(0.26, 0.2, run) * (1 - crawl))
      // Hands slapping down in front of it, one after the other
      if (crawl > 0.01) s.target.lerp(s.local.set(side * 0.42, 0.1 + Math.max(0, -Math.cos(step + (index ? 0 : Math.PI))) * 0.42, 0.95 + beat * 0.5), crawl)
      // Hand over hand up the side of something, then both thrown up as it drops
      if (p.climb > 0.01) s.target.lerp(s.local.set(side * 0.3, 1.75 + Math.sin(this.rungs + index * Math.PI + 0.6) * 0.36, 0.5 - Math.max(0, Math.cos(this.rungs + index * Math.PI + 0.6)) * 0.14), p.climb)
      if (p.fall > 0.01) s.target.lerp(s.local.set(side * 0.72, 1.9, 0.18), p.fall)
      s.target.x += Math.sin(fit.arm + index * 2.4) * spasm * 0.5; s.target.y += Math.cos(fit.arm + index * 2.4) * spasm * 0.45
      s.target.y -= p.kneel * 0.5
      s.target.lerp(s.local.set(side * high[0], high[1], high[2]), p.windup)
      s.target.lerp(s.local.set(side * low[0], low[1], low[2]), p.strike)
      if (p.grab > 0.001) s.target.lerp(root.worldToLocal(s.local.copy(this.hands[index])), p.grab)
      if (p.shake) s.target.x += tremble()
      this.arm(index, s.target, this.fresh ? 1 : 1 - Math.exp(-(p.windup + p.strike + p.grab > 0.05 ? 22 : 11) * dt))
      const curl = 0.25 + p.hunt * 0.25 - p.grab * 0.1 + Math.sin(clock * (3.1 + index) + index * 2) * 0.22 * (1 - busy) + spasm * 0.6
      bone[`fingers${index ? 'R' : 'L'}`].rotation.set(0, 0, -side * curl)
    }
    this.fresh = false
  }
  /** Wrings it out like a cloth, on top of whatever it is doing: 1 is as far round as it goes. Call after `update`. */
  contort(amount: number, t: number) {
    if (amount < 0.001) return
    const { bone } = this, wring = (name: string, x: number, y: number, z: number) => { const r = bone[name].rotation; r.x += x * amount; r.y += y * amount; r.z += z * amount }
    wring('hips', Math.sin(t * 8) * 0.25, -1.5, 0); wring('spine', 0.5 + Math.sin(t * 13) * 0.3, 2.3, Math.sin(t * 7) * 0.4); wring('chest', -0.7 + Math.sin(t * 17) * 0.3, 2.4, Math.cos(t * 9) * 0.5)
    wring('head', Math.sin(t * 19) * 0.5, -3.1, Math.sin(t * 11) * 1.1)
    for (const [side, name] of [[1, 'L'], [-1, 'R']] as const) {
      wring(`upperArm${name}`, Math.sin(t * 10 + side) * 0.9, side * 0.8, side * (0.9 + Math.sin(t * 15) * 0.4)); wring(`foreArm${name}`, Math.cos(t * 12 + side) * 1.1, side * 0.6, 0)
      wring(`thigh${name}`, -0.9 + Math.sin(t * 9 + side * 2) * 0.4, side * 0.5, side * 0.5); wring(`shin${name}`, 1.3, 0, side * 0.2)
    }
    this.root.updateMatrixWorld(true)
  }
  get stepLoudness() { return MathUtils.clamp(0.45 + this.pace * 0.12, 0.4, 1) * this.style.loud }
}
