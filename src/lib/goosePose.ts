import { Bone, MathUtils, Matrix4, Object3D, Quaternion, Vector3 } from 'three'

/** What the body should be doing right now. Every number eases towards its target, so moods blend. */
export interface GoosePosture {
  /** Metres the hips and shoulders sink */
  crouch: number
  /** Chest and head drop to the floor, 0 to 1 */
  graze: number
  /** Up on the back legs with the claws free, 0 to 1 */
  rear: number
  /** Belly on the floor with the front legs stretched out, 0 to 1 */
  lie: number
  /** 0 shut, 1 gaping */
  jaw: number
  /** Head tilted to one side, radians */
  tilt: number
}
export const STANDING: GoosePosture = { crouch: 0, graze: 0, rear: 0, lie: 0, jaw: 0, tilt: 0 }

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1)
const basis = new Matrix4(), across = new Vector3(), bend = new Vector3(), along = new Vector3()

/** Rotation carrying one direction, plus the side a joint bends towards, onto another. */
function frame(direction: Vector3, pole: Vector3, out: Quaternion) {
  along.copy(direction).normalize()
  bend.copy(pole).addScaledVector(along, -pole.dot(along))
  if (bend.lengthSq() < 1e-8) bend.copy(X).addScaledVector(along, -along.x)
  bend.normalize()
  across.crossVectors(along, bend)
  return out.setFromRotationMatrix(basis.makeBasis(along, bend, across))
}

interface Leg {
  front: boolean
  side: number
  upper: Object3D
  lower: Object3D
  foot: Object3D | null
  /** Resting positions in the goose's own space */
  root: Vector3
  joint: Vector3
  ankle: Vector3
  tip: Vector3
  pole: Vector3
  upperFrame: Quaternion
  lowerFrame: Quaternion
  footFrame: Quaternion
  upperLength: number
  lowerLength: number
  footLength: number
  /** World-space position the foot is planted on, or passing through mid-step */
  planted: Vector3
  from: Vector3
  /** Progress through a step, or -1 while planted */
  step: number
  duration: number
  /** Diagonal pairs move together, like a trotting animal */
  pair: number
}

/**
 * Drives the rigged goose. Feet stay planted in the world and take real steps to keep up with the
 * body, so walking, turning, stopping and running all come from the same rules.
 */
export class GooseRig {
  readonly posture: GoosePosture = { ...STANDING }
  /** World point the head looks at */
  readonly lookAt = new Vector3(0, 1, 5)
  /** Body-space jolt from coughing: forward, up */
  jolt = 0
  onStep: ((position: Vector3) => void) | null = null
  /** How high the floor stands above the deck at a spot, so feet rest on low things instead of inside them */
  groundAt: (x: number, z: number) => number = () => 0
  /** Off while the jump scare carries him around: his feet then belong to his body, not the floor. */
  grounded = true
  /** Body-space spots the front claws reach for while reared up */
  readonly claws = [new Vector3(0.3, 1.9, 0.75), new Vector3(-0.3, 1.9, 0.75)]

  private bones: Record<string, Object3D> = {}
  private rest: Record<string, Vector3> = {}
  private legs: Leg[]
  private time = 0
  private started = false
  private lastPosition = new Vector3()
  private velocity = new Vector3()
  private headYaw = 0
  private headPitch = 0
  private inverse = new Matrix4()
  private a = new Vector3()
  private b = new Vector3()
  private c = new Vector3()
  private d = new Vector3()
  private q = new Quaternion()
  private r = new Quaternion()
  private parentTurn = new Quaternion()
  private torso = new Quaternion()

  constructor(private root: Object3D, model: Object3D) {
    // The model is kept between visits, bent into whatever pose it was left in. Measuring him from that made his legs longer and
    // his hips higher every time someone came back to the ship, until he hung in the air. So the pose he was built in is noted
    // once, the first time, and put back before anything is measured.
    const built = model.userData.built as Map<Object3D, { at: Vector3; turn: Quaternion }> | undefined
    if (built) built.forEach(({ at, turn }, node) => { node.position.copy(at); node.quaternion.copy(turn) })
    else {
      const notes = new Map<Object3D, { at: Vector3; turn: Quaternion }>()
      model.traverse(node => { if (node instanceof Bone) notes.set(node, { at: node.position.clone(), turn: node.quaternion.clone() }) })
      model.userData.built = notes
    }
    model.updateWorldMatrix(true, true)
    const toModel = new Matrix4().copy(model.matrixWorld).invert()
    model.traverse(node => {
      if (!(node instanceof Bone)) return
      this.bones[node.name] = node
      this.rest[node.name] = node.getWorldPosition(new Vector3()).applyMatrix4(toModel)
    })
    this.legs = [['L', 1], ['R', -1]].flatMap(([mark, side]) => [true, false].map(front => {
      const name = (part: string) => this.bones[`${part}${mark}`]
      const at = (part: string) => this.rest[`${part}${mark}`].clone()
      const upper = front ? 'upperArm' : 'thigh', lower = front ? 'foreArm' : 'shin'
      const tip = front ? new Vector3(0.488 * (side as number), 0, 0.716) : new Vector3(0.424 * (side as number), 0, -0.716)
      const root = at(upper), joint = at(lower), ankle = front ? tip.clone() : at('foot')
      const pole = new Vector3(0, 0, front ? -1 : 1)
      const direction = new Vector3()
      return {
        front, side: side as number, upper: name(upper), lower: name(lower), foot: front ? null : name('foot'),
        root, joint, ankle, tip, pole,
        upperFrame: frame(direction.copy(joint).sub(root), pole, new Quaternion()).invert(),
        lowerFrame: frame(direction.copy(ankle).sub(joint), pole, new Quaternion()).invert(),
        footFrame: frame(direction.copy(tip).sub(ankle), Z, new Quaternion()).invert(),
        upperLength: root.distanceTo(joint), lowerLength: joint.distanceTo(ankle), footLength: ankle.distanceTo(tip),
        planted: new Vector3(), from: new Vector3(), step: -1, duration: 0.3, pair: front === (side === 1) ? 0 : 1,
      }
    }))
  }

  /** Stand on the spot again, for example after being carried somewhere */
  replant() { this.started = false }

  headPosition(out: Vector3) { return this.bones.head.getWorldPosition(out) }
  /** Between the lips, where blood and noise come out */
  mouthPosition(out: Vector3) { return this.bones.head.localToWorld(out.set(0, -0.04, 0.15)) }
  mouthDirection(out: Vector3) { return out.set(0, -0.15, 1).applyQuaternion(this.bones.head.getWorldQuaternion(this.q)).normalize() }

  /** All four feet, in the world, for the shadows under them */
  get feet() { return this.legs.map(leg => leg.planted) }

  update(delta: number, target: Partial<GoosePosture>, ease = 6) {
    const dt = Math.min(delta, 0.05), p = this.posture
    this.time += dt
    for (const key of Object.keys(p) as Array<keyof GoosePosture>) p[key] = MathUtils.damp(p[key], target[key] ?? STANDING[key], key === 'jaw' ? ease * 2.5 : ease, dt)
    this.jolt = MathUtils.damp(this.jolt, 0, 9, dt)

    this.root.updateWorldMatrix(true, false)
    const scale = this.root.scale.x
    this.a.setFromMatrixPosition(this.root.matrixWorld)
    if (!this.started) { this.lastPosition.copy(this.a); this.velocity.set(0, 0, 0) }
    this.b.copy(this.a).sub(this.lastPosition).divideScalar(Math.max(delta, 0.001)).clampLength(0, 8)
    this.velocity.lerp(this.b, 1 - Math.exp(-12 * dt))
    this.lastPosition.copy(this.a)
    this.stepFeet(dt, scale)

    // ---- Body
    const speed = this.velocity.length(), breath = Math.sin(this.time * 2.1)
    const lifted = this.legs.map(leg => leg.step < 0 ? 0 : Math.sin(leg.step * Math.PI))
    const sway = (lifted[0] + lifted[1] - lifted[2] - lifted[3]) * 0.03
    const bounce = lifted.reduce((sum, lift) => sum + lift, 0) * Math.min(0.03, 0.008 + speed * 0.006)
    const run = MathUtils.clamp((speed - 1.6) / 3, 0, 1)
    const pitch = p.graze * 0.92 - p.rear * 0.98 + p.lie * 0.62 + run * 0.1 + this.jolt * 0.28
    this.torso.setFromAxisAngle(X, pitch)
    const { hips, spine, chest, neck, head, jaw } = this.bones
    hips.position.copy(this.rest.hips)
    hips.position.y += breath * 0.006 + bounce + p.rear * 0.24 - p.crouch - p.graze * 0.36 - p.lie * 0.8 - run * 0.16 - Math.abs(this.jolt) * 0.06
    // Whatever his mood, his weight hangs from his hips, and they never rise further than his legs can reach
    hips.position.y = Math.min(hips.position.y, this.rest.hips.y + 0.05 + p.rear * 0.24)
    hips.position.z += p.graze * 0.1 + p.rear * 0.12 - this.jolt * 0.06
    hips.position.x += sway * 0.8
    // Curl the back instead of tilting it like a plank
    const curl = p.graze * 0.24 - p.rear * 0.14 + this.jolt * 0.2
    hips.quaternion.setFromAxisAngle(X, pitch - curl).multiply(this.q.setFromAxisAngle(Y, sway * 2)).multiply(this.q.setFromAxisAngle(Z, sway * 1.6))
    spine.quaternion.setFromAxisAngle(X, curl * 0.5 + breath * 0.012).multiply(this.q.setFromAxisAngle(Y, -sway * 2.4))
    chest.quaternion.setFromAxisAngle(X, curl * 0.5 + breath * 0.018).multiply(this.q.setFromAxisAngle(Y, -sway * 1.4))

    // ---- Head, aimed in the goose's own space so the torso's lean cancels out
    this.root.updateMatrixWorld(true)
    this.inverse.copy(this.root.matrixWorld).invert()
    const seen = this.a.copy(this.lookAt).applyMatrix4(this.inverse).sub(head.getWorldPosition(this.b).applyMatrix4(this.inverse))
    const yaw = MathUtils.clamp(Math.atan2(seen.x, seen.z), -1.25, 1.25)
    const down = MathUtils.clamp(-Math.atan2(seen.y, Math.hypot(seen.x, seen.z)), -0.9, 1.1)
    this.headYaw = MathUtils.damp(this.headYaw, yaw, 7, dt)
    this.headPitch = MathUtils.damp(this.headPitch, down, 7, dt)
    const aim = this.q.setFromAxisAngle(Y, this.headYaw)
      .multiply(this.r.setFromAxisAngle(X, this.headPitch + this.jolt * 0.55))
      .multiply(this.r.setFromAxisAngle(Z, p.tilt))
    this.localTurn(chest.parent!, chest, this.torso)
    const half = this.torso.clone().slerp(aim, 0.45)
    neck.quaternion.copy(this.torso).invert().multiply(half)
    head.quaternion.copy(half).invert().multiply(aim)
    // The jaw drops as well as swings, which is what makes the big gape look wrong
    jaw.rotation.x = p.jaw * 1.05
    jaw.position.copy(this.rest.jaw).sub(this.rest.head)
    jaw.position.y -= p.jaw * 0.05
    this.root.updateMatrixWorld(true)

    this.legs.forEach(leg => this.solve(leg, scale))
    this.root.updateMatrixWorld(true)
  }

  /** Rotation of `node` in the goose's own space */
  private localTurn(parent: Object3D, node: Object3D, out: Quaternion) {
    parent.getWorldQuaternion(out).multiply(node.quaternion)
    return out.premultiply(this.root.getWorldQuaternion(this.r).invert())
  }

  private stepFeet(dt: number, scale: number) {
    const p = this.posture, speed = Math.hypot(this.velocity.x, this.velocity.z)
    const home = (leg: Leg, out: Vector3) => {
      out.copy(leg.tip)
      if (leg.front) { out.z += p.graze * 0.12 + p.lie * 0.66; out.x *= 1 + p.graze * 0.35 - p.lie * 0.25 }
      else { out.z += p.rear * 0.25 + p.lie * 0.62 }
      return this.root.localToWorld(out)
    }
    if (!this.started) {
      this.legs.forEach(leg => { home(leg, leg.planted); leg.planted.y += this.groundAt(leg.planted.x, leg.planted.z); leg.step = -1 })
      this.started = true
    }
    const duration = MathUtils.clamp(0.36 - speed * 0.055, 0.13, 0.36)
    this.legs.forEach(leg => {
      if (leg.step < 0) return
      leg.step = Math.min(1, leg.step + dt / leg.duration)
      // Land ahead of the body so it passes over the foot before the next step
      const landing = home(leg, this.c).addScaledVector(this.velocity, leg.duration * (0.55 + 1 - leg.step))
      leg.planted.lerpVectors(leg.from, landing, MathUtils.smoothstep(leg.step, 0, 1))
      const ground = this.root.getWorldPosition(this.d).y + this.groundAt(leg.planted.x, leg.planted.z)
      leg.planted.y = ground + Math.sin(leg.step * Math.PI) * (0.13 + Math.min(0.14, speed * 0.03)) * scale
      if (leg.step >= 1) { leg.step = -1; leg.planted.y = ground; this.onStep?.(leg.planted) }
    })
    const stretch = this.legs.map(leg => Math.hypot(home(leg, this.c).x - leg.planted.x, this.c.z - leg.planted.z))
    const moving = [0, 1].map(pair => this.legs.some(leg => leg.pair === pair && leg.step >= 0))
    const need = [0, 1].map(pair => Math.max(...this.legs.map((leg, i) => leg.pair === pair ? stretch[i] : 0)))
    const next = need[0] >= need[1] ? 0 : 1
    if (!moving[0] && !moving[1] && need[next] > (speed > 0.15 ? 0.14 : 0.07) * scale) {
      this.legs.forEach(leg => { if (leg.pair === next) { leg.step = 0; leg.duration = duration; leg.from.copy(leg.planted) } })
    }
  }

  private solve(leg: Leg, scale: number) {
    const p = this.posture
    const start = leg.upper.getWorldPosition(this.a).applyMatrix4(this.inverse)
    const parentTurn = this.localTurn(leg.upper.parent!.parent ?? this.root, leg.upper.parent!, this.parentTurn)
    const target = this.b.copy(leg.planted).applyMatrix4(this.inverse)
    if (!this.grounded) target.copy(leg.tip)
    if (leg.front && p.rear > 0.01) {
      target.lerp(this.claws[leg.side > 0 ? 0 : 1], MathUtils.smoothstep(p.rear, 0, 0.8))
    }
    const pole = this.d.copy(leg.pole)
    if (leg.front) { pole.x += leg.side * (0.15 + p.graze * 1.3 + p.rear * 0.9 + p.lie * 0.7); pole.z += p.rear * 0.8; pole.y -= p.rear * 0.9 }
    else pole.x += leg.side * (0.25 + p.lie * 0.9)

    let ankle = target
    if (leg.foot) {
      // The long back foot stands upright, leaning only as far as the leg needs it to
      const lean = this.c.copy(leg.ankle).sub(leg.tip).normalize()
      const reach = target.distanceTo(start)
      lean.addScaledVector(along.copy(start).sub(target).divideScalar(Math.max(reach, 0.01)).setY(0), 0.55)
      lean.normalize()
      // Lying down, the whole back foot rests on the floor with the heel behind
      if (p.lie > 0.01) lean.lerp(along.set(leg.side * 0.3, 0.1, -1).normalize(), p.lie).normalize()
      ankle = target.clone().addScaledVector(lean, leg.footLength)
    }
    const line = ankle.clone().sub(start)
    const length = MathUtils.clamp(line.length(), Math.abs(leg.upperLength - leg.lowerLength) + 0.02, (leg.upperLength + leg.lowerLength) * 0.995)
    line.normalize()
    // Law of cosines: how far along the straight line, and out to the side, the joint sits
    const reachAlong = (leg.upperLength ** 2 - leg.lowerLength ** 2 + length ** 2) / (2 * length)
    const out = Math.sqrt(Math.max(0, leg.upperLength ** 2 - reachAlong ** 2))
    const side = pole.clone().addScaledVector(line, -pole.dot(line)).normalize()
    const joint = start.clone().addScaledVector(line, reachAlong).addScaledVector(side, out)
    const end = start.clone().addScaledVector(line, length)

    const upperTurn = frame(joint.clone().sub(start), pole, new Quaternion()).multiply(leg.upperFrame)
    const lowerTurn = frame(end.clone().sub(joint), pole, new Quaternion()).multiply(leg.lowerFrame)
    leg.upper.quaternion.copy(parentTurn).invert().multiply(upperTurn)
    leg.lower.quaternion.copy(upperTurn).invert().multiply(lowerTurn)
    if (leg.foot) {
      const footTurn = frame(target.clone().sub(end), Z, new Quaternion()).multiply(leg.footFrame)
      leg.foot.quaternion.copy(lowerTurn).invert().multiply(footTurn)
    }
    void scale
  }
}
