import { Matrix4, Quaternion, Vector3 } from 'three'

/** Where the joints of `MiniAvatar` sit, in its own units */
const SHOULDER = { x: 0.5, y: 1.04 }, HIP = 0.28, ELBOW = 0.51, NECK = 1.42, HEAD = 0.53, FOREARM = 0.44
export const NECK_PIVOT = NECK, ELBOW_PIVOT = -ELBOW

const STEP = 1 / 120, GRAVITY = 9.81
/** Speed kept from one step to the next: a floppy toy swings for a while, but not forever */
const KEEP = 0.988
const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0)

interface Point { at: Vector3; was: Vector3; weight: number }
interface Tie { a: number; b: number; length: number; /** Only pushes apart, never pulls */ apart?: boolean }
const HIPS = 0, LEFT = 1, RIGHT = 2, COLLAR = 3, CROWN = 4, ELBOWS = [5, 6], HANDS = [7, 8], GRIP = 9

/**
 * A toy with no strength of its own. It hangs from one point between the shoulders and everything
 * else, head and arms included, is thrown about by gravity and by how that point is moved.
 */
export class Ragdoll {
  /** How limp it is right now: 0 sits up neatly, 1 is all gravity */
  limpness = 0
  /** Turn of the whole toy in the world, then of the parts on it */
  readonly body = new Quaternion()
  readonly head = new Quaternion()
  readonly arms = [new Quaternion(), new Quaternion()]
  readonly forearms = [new Quaternion(), new Quaternion()]
  readonly points: Point[]
  private ties: Tie[]
  private spare = 0
  private x = new Vector3()
  private y = new Vector3()
  private z = new Vector3()
  private v = new Vector3()
  private q = new Quaternion()
  private aimBack = new Quaternion()
  private basis = new Matrix4()
  private from = new Vector3()
  private aim = new Vector3()

  constructor(private scale: number) {
    const rest = this.resting()
    // The hips are the heavy end, so he hangs the right way up
    this.points = rest.map((at, i) => ({ at: at.clone(), was: at.clone(), weight: i === GRIP ? 0 : i === HIPS ? 0.35 : i === CROWN ? 0.7 : 1 }))
    const tie = (a: number, b: number): Tie => ({ a, b, length: rest[a].distanceTo(rest[b]) })
    const apart = (a: number, b: number, length: number): Tie => ({ a, b, length: length * scale, apart: true })
    this.ties = [
      tie(HIPS, LEFT), tie(HIPS, RIGHT), tie(LEFT, RIGHT), tie(COLLAR, LEFT), tie(COLLAR, RIGHT), tie(COLLAR, HIPS),
      tie(GRIP, LEFT), tie(GRIP, RIGHT), tie(GRIP, HIPS),
      tie(COLLAR, CROWN), apart(CROWN, HIPS, 1.38), apart(CROWN, LEFT, 0.55), apart(CROWN, RIGHT, 0.55),
      ...[0, 1].flatMap(i => [
        tie(LEFT + i, ELBOWS[i]), tie(ELBOWS[i], HANDS[i]),
        // Stuffing in the way: elbows do not fold flat and arms stay out of the belly
        apart(LEFT + i, HANDS[i], 0.45), apart(HIPS, ELBOWS[i], 0.5), apart(HIPS, HANDS[i], 0.45), apart(GRIP, ELBOWS[i], 0.52), apart(GRIP, HANDS[i], 0.52),
      ]),
    ]
  }

  private resting() {
    const at = (x: number, y: number) => new Vector3(x, y, 0).multiplyScalar(this.scale)
    return [
      at(0, HIP), at(-SHOULDER.x, SHOULDER.y), at(SHOULDER.x, SHOULDER.y), at(0, NECK), at(0, NECK + HEAD),
      ...[-1, 1].map(side => at(side * SHOULDER.x, SHOULDER.y - ELBOW)), ...[-1, 1].map(side => at(side * SHOULDER.x, SHOULDER.y - ELBOW - FOREARM)),
      at(0, SHOULDER.y),
    ]
  }

  /** From the toy's own origin to the point it hangs from */
  gripOffset(out: Vector3) { return out.copy(UP).multiplyScalar(SHOULDER.y * this.scale).applyQuaternion(this.body) }

  /** Picks the toy up as it stands. */
  grab(origin: Vector3, turn: Quaternion) {
    this.resting().forEach((at, i) => {
      this.points[i].at.copy(at.applyQuaternion(turn).add(origin))
      this.points[i].was.copy(this.points[i].at)
    })
    this.spare = 0
    this.read()
  }

  /** `hand` is where it is held and `turn` how the hand is twisted. */
  update(delta: number, hand: Vector3, turn: Quaternion) {
    const { points } = this, grip = points[GRIP].at
    // Snap turns and teleports carry it along instead of whipping it across the room
    if (grip.distanceTo(hand) > 0.6) {
      this.v.copy(hand).sub(grip)
      points.forEach(p => { p.at.add(this.v); p.was.add(this.v) })
    }
    this.from.copy(grip)
    this.spare += Math.min(delta, 0.05)
    const steps = Math.floor(this.spare / STEP)
    if (!steps) return
    this.spare -= steps * STEP
    for (let step = 1; step <= steps; step++) {
      for (const p of points) {
        if (!p.weight) continue
        this.v.copy(p.at).sub(p.was).multiplyScalar(KEEP).clampLength(0, 0.06)
        p.was.copy(p.at)
        p.at.add(this.v); p.at.y -= GRAVITY * STEP * STEP
      }
      grip.lerpVectors(this.from, hand, step / steps)
      // Twisting the wrist twists the cloth in it, loosely
      this.aim.set(SHOULDER.x * this.scale, 0, 0).applyQuaternion(turn)
      points[RIGHT].at.lerp(this.v.copy(grip).add(this.aim), 0.02)
      points[LEFT].at.lerp(this.v.copy(grip).sub(this.aim), 0.02)
      for (let round = 0; round < 12; round++) for (const { a, b, length, apart } of this.ties) {
        const p = points[a], q = points[b], total = p.weight + q.weight
        this.v.copy(q.at).sub(p.at)
        const now = this.v.length()
        if (now < 1e-6 || (apart && now >= length)) continue
        this.v.multiplyScalar((now - length) / now / total)
        p.at.addScaledVector(this.v, p.weight); q.at.addScaledVector(this.v, -q.weight)
      }
    }
    this.read()
  }

  /** Turns the points back into the turns of his parts. */
  private read() {
    const at = (i: number) => this.points[i].at
    this.y.copy(at(COLLAR)).sub(at(HIPS)).normalize()
    this.x.copy(at(RIGHT)).sub(at(LEFT))
    this.x.addScaledVector(this.y, -this.x.dot(this.y)).normalize()
    this.z.crossVectors(this.x, this.y).normalize()
    this.x.crossVectors(this.y, this.z)
    this.body.setFromRotationMatrix(this.basis.makeBasis(this.x, this.y, this.z))
    const back = this.q.copy(this.body).invert()
    const part = (a: number, b: number, rest: Vector3, out: Quaternion) => out.setFromUnitVectors(rest, this.v.copy(at(b)).sub(at(a)).normalize().applyQuaternion(back))
    part(COLLAR, CROWN, UP, this.head)
    for (const i of [0, 1]) {
      part(LEFT + i, ELBOWS[i], DOWN, this.arms[i])
      part(ELBOWS[i], HANDS[i], DOWN, this.forearms[i]).premultiply(this.aimBack.copy(this.arms[i]).invert())
    }
  }
}
