import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three'
import type { Object3D } from 'three'
import { blood } from './blood'
import { castRay, isSafe } from './cargoLayout'
import { comfort } from './comfort'
import { duckMusic } from './gameMusic'
import { playBreakFreeSound, playChewSound, playCreatureBreath, playCreatureShriek, playCrunchSound, playMechanicalScream, playScreamSound, playServoSound, playSkullKnockSound, playSnapSound, playSwipeSound, playTearSound, playThudSound } from './gameSounds'
import { FEEL } from './tuning'
import { MONSTERS, type MonsterKind } from './monster'
import type { MonsterPosture, MonsterRig } from './monsterPose'

/**
 * What happens between a monster and whoever it caught, written down once and played twice: in the victim's own view,
 * and for everybody watching. Distances are along the line from the victim's spot to the monster, so negative is behind the victim.
 */
interface Frame {
  /** Where the victim's eyes go: height and distance, or `near` for how far they are dragged up to its face (0 to 1) */
  eye: number
  back: number
  near?: number
  /** How far up a flat screen is forced to look, in radians. Otherwise it is held on the monster's face. */
  gaze?: number
  /** How far a headset wearer's whole body is tipped onto its back */
  tip: number
  /** Where it stands, and how far off the ground */
  stand: number
  rise?: number
  /** Stands this far to its left, to bring its right foot over them */
  aside?: number
  posture: Partial<MonsterPosture>
  /** Its hands, measured from the victim's eyes: apart, up, and towards the monster */
  hands: readonly [number, number, number]
  shake: number
  red: number
  /** How briskly everything follows */
  pace: number
}
export type GripPhase = 'grapple' | 'crush' | 'free'
interface Moment { /** Seconds into this phase */ t: number; /** The victim's eye height when it began */ height: number; /** Rises to 1 as they fight loose */ effort: number; /** 1 just after a press, fading */ jolt: number }

const ease = MathUtils.smoothstep, mix = MathUtils.lerp
/** 0 up to 1 and back over a short while around a moment */
const pulse = (t: number, at: number, before: number, after: number) => ease(t, at - before, at) * (1 - ease(t, at, at + after))

/** Eye height in the robot's grip: any lower and its chest is all there is to see */
const HELD = 1.62
const FLOORED = 0.24, LIFTED = 1.5
/** The Mimic takes a face off, tries it on, and then has dinner. Shared with whatever draws the face. */
export const PEEL = { from: 0.85, off: 2.55, worn: 3.75 }
const BITES = [4.3, 4.65, 5, MONSTERS.mimic.burst]
/** When each of them has an arm off whoever it is holding, in seconds: while they are still fighting it, and once they are not */
export const TEARS: Record<MonsterKind, Record<GripPhase, readonly number[]>> = { robot: { grapple: [1.5, 6], crush: [0.7], free: [] }, creature: { grapple: [1.5, 6], crush: [2.12], free: [] }, mannequin: { grapple: [1.5, 6], crush: [1.3, 2.1], free: [] }, mimic: { grapple: [1.5, 6], crush: [0.55, 4.3], free: [] } }
/** When its forehead lands, and when its foot does */
const BASHES = [0.85, 1.3, 1.72, 2.1, 2.45, 2.8, MONSTERS.mannequin.burst], KICK = 0.46, STOMPS = [2.12, MONSTERS.creature.burst]

const SCRIPT: Record<MonsterKind, Record<'grapple' | 'crush', (m: Moment) => Frame>> = {
  robot: {
    // Picks them up by the body and holds them out in front of it
    grapple: ({ t, height, jolt }) => {
      const held = ease(t, 0.05, 0.3), lift = ease(t, 0.2, 0.9)
      return { eye: mix(height, HELD, lift) + Math.sin(t * 4) * 0.02 * lift + jolt * 0.03, back: 0, tip: 0, stand: 0.96, hands: [mix(0.6, 0.27, held) + jolt * 0.06, -0.26, -0.04], posture: { grab: 1, lean: 0.34, hunt: 0.15, shake: 0.2 + jolt * 0.6 }, shake: 0.006 + jolt * 0.03, red: 0.2, pace: 12 }
    },
    // Takes the head instead, lifts it to its own, and squeezes
    crush: ({ t }) => {
      const { burst } = MONSTERS.robot, lift = ease(t, 0.3, LIFTED), squeeze = ease(t, LIFTED + 0.5, burst), gone = ease(t, burst + 0.1, burst + 0.7)
      const apart = mix(mix(0.42, 0.25, ease(t, 0.1, 0.45)), 0.14, squeeze) + gone * 0.3
      return { eye: mix(HELD, 1.82, lift) + Math.sin(t * 5) * 0.02 * lift, back: 0, tip: 0, stand: 0.84, hands: [apart, mix(-0.2, -0.03, ease(t, 0.1, 0.45)) - gone * 0.55, -0.2], posture: { grab: 1 - ease(t, burst + 0.9, burst + 1.6), lean: mix(0.32, 0.14, lift) + ease(t, burst + 0.2, burst + 0.8) * 0.3, hunt: 0.15, shake: t < burst ? squeeze : 0 }, shake: 0.012 + squeeze * 0.05, red: 0.25 + squeeze * 0.75, pace: 13 }
    },
  },
  creature: {
    // Long hands round their head, drawing it closer and closer
    grapple: ({ t, height, effort, jolt }) => {
      const near = MathUtils.clamp(ease(t, 0, 1) * 0.08 + t / 13 - effort * 0.4, 0, 1) * (1 - jolt * 0.06)
      return { eye: Math.max(height, 1) + Math.sin(t * 2.3) * 0.015, back: -0.06 - effort * 0.05, near, tip: 0, stand: 1.36, hands: [mix(0.5, 0.17, ease(t, 0.05, 0.3)) + jolt * 0.05, -0.02, -0.1], posture: { grab: 1, lean: 0.62, hunt: 0.1, shake: 0.06 + jolt * 0.4 }, shake: 0.004 + near * 0.008 + jolt * 0.03, red: 0.15 + near * 0.3, pace: 9 }
    },
    // Boots them onto their back, walks up, and brings its foot down twice
    crush: ({ t }) => {
      const down = ease(t, KICK, KICK + 0.42), cock = pulse(t, KICK - 0.14, 0.26, 0.12), kick = pulse(t, KICK, 0.1, 0.3)
      const [first, last] = STOMPS, over = ease(t, 1, 1.6), stomping = t > 1.55
      const raise = Math.max(ease(t, first - 0.5, first - 0.2) * (1 - ease(t, first - 0.13, first - 0.04)), ease(t, last - 0.8, last - 0.35) * (1 - ease(t, last - 0.14, last - 0.04)))
      const leg = stomping ? ease(t, 1.55, 1.7) * (1 - ease(t, last + 0.7, last + 1.1)) : Math.max(cock, kick)
      return {
        eye: mix(1.05, FLOORED, down) + Math.sin(Math.min(1, down) * Math.PI) * 0.22, back: mix(0, -0.62, down), gaze: down * 1.15, tip: 1.2 * down, stand: mix(mix(1.28, 0.42, over), 0.02, ease(t, first + 0.25, last - 0.5)), aside: 0.27, hands: [0.6, 0.3, 0.5],
        posture: { lean: mix(0.1, 0.62, over) - cock * 0.3 - raise * 0.25, hunt: 0.15, leg, thigh: stomping ? mix(0.6, 2.05, raise) : cock > kick ? 1.75 : 1.4, knee: stomping ? mix(0.1, 1.85, raise) : cock > kick ? 1.9 : 0.12, shake: stomping && t < last ? 0.15 : 0 },
        shake: 0.01, red: 0.2 + over * 0.15, pace: 22,
      }
    },
  },
  mannequin: {
    // Throws itself on them and kneels on their chest
    grapple: ({ t, height, jolt }) => {
      const fall = ease(t, 0.1, 0.42)
      return { eye: mix(height, FLOORED, fall) + jolt * 0.03, back: mix(0, -0.55, fall), near: 0.22 * fall, tip: 1.2 * fall, stand: mix(1.1, 0.1, ease(t, 0, 0.4)), rise: Math.sin(ease(t, 0, 0.42) * Math.PI) * 0.22, hands: [0.31, -0.12, 0.26], posture: { grab: 1, kneel: ease(t, 0.12, 0.42), lean: mix(0.7, 1.32, fall) - jolt * 0.15, shake: jolt * 0.5 }, shake: 0.004 + jolt * 0.035, red: 0.2, pace: 17 }
    },
    // Hauls their head up between its hands and beats its own against it
    crush: ({ t }) => {
      const { burst } = MONSTERS.mannequin, haul = ease(t, 0.05, 0.5), hit = Math.max(...BASHES.map(at => pulse(t, at, 0.1, 0.14))), rear = Math.max(...BASHES.map(at => pulse(t, at - 0.15, 0.2, 0.1))), after = ease(t, burst + 0.3, burst + 0.9)
      return { eye: mix(FLOORED, 0.52, haul) - after * 0.3, back: -0.52, near: hit * 0.95, tip: mix(1.2, 0.9, haul), stand: 0.14, hands: [mix(0.31, 0.14, haul), -0.05, -0.02], posture: { grab: 1 - after, kneel: 1, lean: 1.2 - rear * 0.35 + hit * 0.2 - after * 0.8, nod: hit * 0.3, shake: 0 }, shake: 0.004 + hit * 0.05, red: 0.25 + 0.5 * t / burst, pace: 24 }
    },
  },
  mimic: {
    // Nobody ever sees much of this: it does not hold people, it undresses them
    grapple: ({ t, height }) => ({ eye: mix(height, 1.5, ease(t, 0.1, 0.6)), back: 0, tip: 0, stand: 0.9, hands: [0.2, -0.06, -0.06], posture: { grab: 1, lean: 0.4 }, shake: 0.01, red: 0.2, pace: 12 }),
    // Fingers in behind the ears, a good pull, on with it, and then the rest
    crush: ({ t, height }) => {
      const { burst } = MONSTERS.mimic, lift = ease(t, 0.05, 0.7), peel = ease(t, PEEL.from, PEEL.off), tug = Math.max(...[1.05, 1.5, 1.95, 2.4].map(at => pulse(t, at, 0.12, 0.2)))
      const carry = ease(t, PEEL.off + 0.05, PEEL.off + 0.6), pull = ease(t, PEEL.off + 0.6, PEEL.worn), eat = ease(t, PEEL.worn + 0.1, BITES[0]), bite = Math.max(...BITES.map(at => pulse(t, at, 0.13, 0.12))), after = ease(t, burst + 0.25, burst + 0.9)
      const apart = mix(mix(mix(0.3, 0.17, ease(t, 0.05, 0.35)), 0.42, peel) + tug * 0.05, 0.19, carry), high = mix(mix(-0.03, 0.12, peel), mix(1, 0.42, pull), carry), close = mix(mix(-0.05, 0.36, peel) + tug * 0.08, 0.56, carry)
      return {
        eye: mix(height, 1.5, lift) - after * 0.7 + Math.sin(t * 5) * 0.015, back: 0, near: eat * 0.55 + bite * 0.42, tip: 0, stand: mix(0.94, 0.86, eat),
        hands: [mix(apart, 0.24, eat), mix(high, -0.24, eat) - after * 0.3, mix(close, -0.02, eat)],
        posture: { grab: 1 - after, lean: mix(0.36, 0.2, carry) + eat * 0.3 + bite * 0.22 - tug * 0.12, nod: bite * 0.4 - pull * (1 - eat) * 0.35, shake: tug * 0.5 + (1 - carry) * 0.12 }, shake: 0.008 + tug * 0.03 + bite * 0.05, red: 0.2 + peel * 0.35 + eat * 0.3, pace: 15,
      }
    },
  },
}
const FREE = (m: Moment, kind: MonsterKind): Frame => {
  const up = ease(m.t, 0, 0.4)
  return { eye: m.height, back: 0, gaze: 0, tip: 0, stand: mix(kind === 'mannequin' ? 0.5 : 1.1, 1.75, up), hands: [0.7, 0.2, 0.7], posture: STUNNED, shake: 0.01, red: 0.1 * (1 - up), pace: 11 }
}
/** Doubled over while it gets its wits back */
export const STUNNED: Partial<MonsterPosture> = { kneel: 0.6, lean: 0.75, shake: 0.35, nod: 0.3 }

/** Sounds, blood and jolts on the beat. `loud` is 1 for the victim and fades with distance for everybody else. */
interface Beat { at: number; hit?: number; run: (loud: number, eyes: Vector3) => void }
const spurt = (eyes: Vector3, count: number) => blood.spray(eyes, new Vector3((Math.random() - 0.5) * 1.4, 1.6, (Math.random() - 0.5) * 1.4), { count, speed: 2.4, size: 0.014 })
const burst = (at: Vector3) => { blood.burst(at, 240, 4.4, 0.021); blood.gibs(at, 30, 2.8); blood.organ(at, 'eye', 2); blood.organ(at, 'eye', 1.6); blood.organ(at, 'brain', 1.2); for (let i = 0; i < 6; i++) blood.organ(at, 'tooth', 2.4); blood.pool(at, 0.75); blood.pool(at, 0.5) }
const finale = (kind: MonsterKind): Beat => ({ at: MONSTERS[kind].burst, hit: 1, run: (loud, eyes) => { playCrunchSound(loud * 1.4); burst(eyes) } })
/** The jump scare: a burst of it on being caught, and all of it on being killed */
const caught: Beat = { at: 0.015, run: loud => playScreamSound(loud ** 2 * 0.62, 1.15) }, killed: Beat = { at: 0.012, run: loud => playScreamSound(loud ** 2) }
/** Threads of whatever it has hold of, giving way one at a time */
const fraying = (...times: number[]) => times.map((at): Beat => ({ at, run: loud => playSnapSound(loud * 0.7) }))
const breathing = Array.from({ length: 14 }, (_, i): Beat => ({ at: 0.7 + i * 2.1, run: loud => playCreatureBreath(loud) }))
const BEATS: Record<MonsterKind, Record<'grapple' | 'crush', Beat[]>> = {
  robot: {
    grapple: [caught, { at: 0.02, hit: 0.7, run: loud => { playThudSound(loud); playServoSound(loud) } }, { at: 0.35, run: loud => playMechanicalScream(loud * 0.4, 0.9) }, ...Array.from({ length: 10 }, (_, i): Beat => ({ at: 2.4 + i * 2.6, run: loud => playServoSound(loud) }))],
    crush: [killed, { at: 0.4, run: loud => playMechanicalScream(loud * 0.6, MONSTERS.robot.burst - 0.3) }, ...fraying(1.9, 2.2, 2.45, 2.65, 2.8), finale('robot'), { at: MONSTERS.robot.burst + 0.55, run: loud => playThudSound(loud) }],
  },
  creature: {
    grapple: [caught, { at: 0.02, hit: 0.5, run: loud => { playThudSound(loud); playCreatureShriek(loud * 0.5) } }, ...breathing],
    crush: [
      killed, { at: KICK - 0.12, run: loud => playSwipeSound(loud) },
      { at: KICK, hit: 1, run: (loud, eyes) => { playSkullKnockSound(loud); playThudSound(loud); spurt(eyes, 34) } }, { at: KICK + 0.42, hit: 0.8, run: loud => playThudSound(loud) },
      { at: 1.3, run: loud => playCreatureShriek(loud * 0.7) },
      { at: STOMPS[0], hit: 1, run: (loud, eyes) => { playCrunchSound(loud * 0.7); playThudSound(loud); spurt(eyes, 46) } }, finale('creature'),
    ],
  },
  // It has no voice: apart from the scare itself, all of this is bodies hitting things
  mannequin: {
    grapple: [caught, { at: 0.02, hit: 0.5, run: loud => playThudSound(loud) }, { at: 0.42, hit: 1, run: loud => { playThudSound(loud); playSkullKnockSound(loud * 0.4) } }],
    crush: [killed, ...BASHES.slice(0, -1).map((at, i): Beat => ({ at, hit: 1, run: (loud, eyes) => { playSkullKnockSound(loud * (0.75 + i * 0.06)); if (i > 1) playCrunchSound(loud * 0.16 * i); spurt(eyes, 14 + i * 9) } })), finale('mannequin')],
  },
  mimic: {
    grapple: [],
    crush: [
      killed, { at: 0.02, hit: 0.7, run: loud => playThudSound(loud) },
      ...[1.05, 1.5, 1.95, 2.4].map((at, i): Beat => ({ at, hit: 0.7, run: (loud, eyes) => { playTearSound(loud * (0.7 + i * 0.1)); spurt(eyes, 22 + i * 12) } })), ...fraying(1.25, 1.7, 2.1, 2.3, 2.5, 2.6),
      { at: PEEL.off + 0.65, run: loud => playChewSound(loud) }, { at: PEEL.worn - 0.15, run: loud => { playSnapSound(loud); playCreatureBreath(loud) } },
      ...BITES.slice(0, -1).map((at): Beat => ({ at, hit: 1, run: (loud, eyes) => { playCrunchSound(loud * 0.8); playTearSound(loud * 0.5); spurt(eyes, 40); blood.gibs(eyes, 5, 1.8) } })), finale('mimic'), { at: MONSTERS.mimic.burst + 0.5, run: loud => playChewSound(loud) }, { at: MONSTERS.mimic.burst + 1, run: loud => playChewSound(loud * 0.8) },
    ],
  },
}

const up = new Vector3(0, 1, 0)
export interface Stage { root: Object3D; rig: MonsterRig }
/** Where the victim was caught, and which way it stands from there. Shared, so everyone sees it happen the same way round. */
export interface Hold { x: number; z: number; yaw: number }

/** Puts the monster and its hands where the script says. `eyes` are the victim's, wherever they really are. */
function pose({ root, rig }: Stage, frame: Frame, hold: Hold, eyes: Vector3, delta: number) {
  const ax = Math.sin(hold.yaw), az = Math.cos(hold.yaw), follow = 1 - Math.exp(-frame.pace * delta)
  const aside = frame.aside ?? 0
  root.position.x += (hold.x + ax * frame.stand - az * aside - root.position.x) * follow
  root.position.z += (hold.z + az * frame.stand + ax * aside - root.position.z) * follow
  // Whatever it had climbed, it is on the floor for this
  root.position.y += ((frame.rise ?? 0) - root.position.y) * follow
  root.rotation.set(0, hold.yaw + Math.PI, 0)
  // Its left hand comes first; seen from the victim, that is to the right
  rig.hands.forEach((hand, i) => { const side = (i ? 1 : -1) * frame.hands[0]; hand.set(eyes.x + az * side + ax * frame.hands[2], Math.max(0.05, eyes.y + frame.hands[1]), eyes.z - ax * side + az * frame.hands[2]) })
  rig.lookAt = (rig.lookAt ?? new Vector3()).copy(eyes)
  rig.update(delta, frame.posture, frame.pace + 4)
}
function strike(kind: MonsterKind, phase: 'grapple' | 'crush', before: number, t: number, loud: number, eyes: Vector3) {
  let hit = 0
  for (const beat of BEATS[kind][phase]) if (before < beat.at && t >= beat.at) { beat.run(loud, eyes); hit = Math.max(hit, beat.hit ?? 0) }
  return hit
}

/** What everybody else sees. `before` is how far in the last frame was, or below zero for the first. */
export function watchGrip(stage: Stage, kind: MonsterKind, phase: 'grapple' | 'crush', hold: Hold, eyes: Vector3, t: number, before: number, loud: number, delta: number) {
  pose(stage, SCRIPT[kind][phase]({ t, height: eyes.y, effort: 0, jolt: 0 }), hold, eyes, delta)
  // Someone who walks in halfway does not hear all of it at once
  if (t - before < 1) strike(kind, phase, before, t, loud, eyes)
}

export interface GripCast extends Stage {
  kind: MonsterKind
  /** Moving this moves the view without turning anyone's head */
  playSpace: Object3D
  view: Object3D
  /** On a flat screen. Headsets are tipped over with their play space, but never shaken. */
  screenCamera: PerspectiveCamera | null
  /** `red` closes in from the edges, `black` covers everything */
  setView: (red: number, black: number) => void
  /** The nearest bit of floor, if they were up on something when it got them */
  from?: { x: number; z: number }
}
/** The victim sees black for this long after the end, then wakes up in the safe zone */
const DARK = 1.5
/** Getting back on their feet */
const RISE = 0.45

/** Being caught, from inside: held, then either torn free or killed. Moves the player's view from start to finish. */
export class GripScene {
  phase: GripPhase = 'grapple'
  time = 0
  readonly hold: Hold
  private height: number
  private eyes = new Vector3()
  private offset = new Vector3()
  private rest: Quaternion
  private level: { yaw: number; fov: number }
  private turn: number
  private start: number
  private now = { gaze: 0, tip: 0, swing: 0 }
  private jolt = 0
  private shock = 0
  private s = { goal: new Vector3(), face: new Vector3(), q: new Quaternion(), tilt: new Quaternion(), side: new Vector3() }

  constructor(private cast: GripCast) {
    const { root, rig, view, playSpace, screenCamera, from } = cast
    view.getWorldPosition(this.eyes)
    const gaze = new Vector3(0, 0, -1).applyQuaternion(view.getWorldQuaternion(new Quaternion())), facing = Math.atan2(gaze.x, gaze.z), spot = from ?? { x: this.eyes.x, z: this.eyes.z }
    this.rest = playSpace.quaternion.clone(); this.offset.copy(this.eyes).sub(playSpace.position)
    this.height = MathUtils.clamp(this.eyes.y, 0.5, 1.3)
    this.level = { yaw: screenCamera?.rotation.y ?? 0, fov: screenCamera?.fov ?? 0 }
    // A screen is whipped round to face it. A headset wearer finds it in front of them, since turning the world makes people ill.
    const towards = Math.atan2(root.position.x - spot.x, root.position.z - spot.z)
    this.hold = settle(spot, screenCamera ? [towards, facing] : [facing, towards])
    this.start = facing; this.turn = Math.atan2(Math.sin(this.hold.yaw - facing), Math.cos(this.hold.yaw - facing))
    if (screenCamera) this.now.gaze = screenCamera.rotation.x
    // Come in from the front, never through them
    const ax = Math.sin(this.hold.yaw), az = Math.cos(this.hold.yaw), dx = root.position.x - this.hold.x, dz = root.position.z - this.hold.z
    if (dx * ax + dz * az < Math.hypot(dx, dz) * 0.5 || Math.hypot(dx, dz) > 3) root.position.set(this.hold.x + ax * 1.8, root.position.y, this.hold.z + az * 1.8)
    rig.jump()
    duckMusic(0.25, 1500)
  }
  /** One press of A */
  struggle() { this.jolt = 1 }
  end(how: 'crush' | 'free') {
    this.phase = how; this.time = 0
    if (how === 'crush') duckMusic(0, (MONSTERS[this.cast.kind].burst + DARK) * 1000); else playBreakFreeSound()
  }
  /** The monster let go for reasons of its own, such as being shot dead */
  dropped() { if (this.phase === 'grapple') { this.phase = 'free'; this.time = 0 } }

  /** Returns true when the player can have their body back. */
  update(delta: number, effort: number): boolean {
    const { kind, rig, playSpace, screenCamera, setView } = this.cast, { s, now, hold } = this
    const dt = Math.min(delta, 0.05), before = this.time || -1, t = this.time += dt, { burst } = MONSTERS[kind]
    this.jolt *= Math.exp(-9 * dt); this.shock *= Math.exp(-7 * dt)
    const moment: Moment = { t, height: this.height, effort, jolt: this.jolt }
    const frame = this.phase === 'free' ? FREE(moment, kind) : SCRIPT[kind][this.phase](moment), dead = this.phase === 'crush' && t >= burst

    // ---- Their eyes
    const follow = 1 - Math.exp(-frame.pace * dt), ax = Math.sin(hold.yaw), az = Math.cos(hold.yaw)
    s.goal.set(hold.x + ax * frame.back, frame.eye, hold.z + az * frame.back)
    rig.face(s.face)
    // Held just under the middle of the face, which leaves room for what has to be read below it
    const away = (s.face.x - this.eyes.x) * ax + (s.face.z - this.eyes.z) * az, aim = this.phase === 'free' ? 0 : Math.max(frame.gaze ?? -1, MathUtils.clamp(Math.atan2(s.face.y - this.eyes.y, Math.max(0.05, away)) - 0.06, -0.4, 1.42))
    if (frame.near) { if (kind === 'mannequin') { s.face.x -= ax * 0.07; s.face.z -= az * 0.07; s.face.y -= 0.2 } else { s.face.x -= ax * 0.3; s.face.z -= az * 0.3 } s.goal.lerp(s.face, frame.near) }
    // Nobody can turn a headset wearer's head for them, so they are lifted level with its face before being drawn in
    if (!screenCamera && kind === 'creature' && this.phase === 'grapple') s.goal.y = mix(s.goal.y, s.face.y - 0.08, ease(t, 0.1, 0.9))
    if (dead && kind === 'robot') s.goal.y = Math.max(0.12, 1.82 - 4.9 * (t - burst) ** 2)
    this.eyes.lerp(s.goal, follow)
    if (!dead) now.gaze += (aim - now.gaze) * follow; now.tip += (frame.tip - now.tip) * follow; now.swing += (1 - now.swing) * (1 - Math.exp(-11 * dt))
    if (screenCamera) {
      // A shudder, not a rattle: it moves smoothly from place to place, so it can be strong without hurting to look at
      const { tremble, tremblePress } = FEEL.grapple, shake = this.phase === 'free' || dead ? 0 : comfort.get().shake * (this.phase === 'grapple' ? tremble + this.jolt * tremblePress + this.shock * 0.035 : (frame.shake + this.shock * 0.07) * 0.5)
      const wobble = (seed: number) => (Math.sin(t * 23 + seed * 7) * 0.6 + Math.sin(t * 37.3 + seed * 13) * 0.4) * shake
      screenCamera.rotation.set(now.gaze + wobble(1), this.start + Math.PI + this.turn * now.swing + wobble(2), wobble(3) * 1.5)
      screenCamera.fov = this.level.fov - (this.phase === 'crush' && !dead ? (kind === 'robot' ? ease(t, 2, burst) * 17 : this.shock * 5) : 0); screenCamera.updateProjectionMatrix()
      playSpace.position.copy(this.eyes).sub(screenCamera.position)
    } else {
      // Tips them backwards about their own eyes, away from whatever has them
      s.tilt.setFromAxisAngle(s.side.set(-az, 0, ax), now.tip); s.q.setFromAxisAngle(up, this.turn * now.swing).premultiply(s.tilt)
      playSpace.quaternion.copy(this.rest).premultiply(s.q)
      playSpace.position.copy(this.eyes).sub(s.goal.copy(this.offset).applyQuaternion(s.q))
    }

    // ---- And everything else
    pose(this.cast, frame, hold, this.eyes, dt)
    if (this.phase !== 'free') this.shock = Math.max(this.shock, strike(kind, this.phase, before, t, 1, this.eyes))
    setView(dead ? 0 : Math.min(1, frame.red + this.shock * 0.5), dead ? 1 : this.phase === 'crush' ? ease(t, burst - 0.05, burst) : 0)
    return this.phase === 'free' ? t >= RISE : dead && t >= burst + DARK
  }
  finish() {
    const { screenCamera, rig, playSpace, root } = this.cast
    if (screenCamera) { screenCamera.rotation.set(0, this.phase === 'free' ? this.hold.yaw + Math.PI : this.level.yaw, 0); screenCamera.fov = this.level.fov; screenCamera.updateProjectionMatrix() }
    playSpace.quaternion.identity()
    root.position.y = 0; rig.lookAt = null
  }
}

/** Finds room for all this: in front for it to stand, behind for the victim to fall, and never with it inside the safe zone. */
export function settle(spot: { x: number; z: number }, wishes: number[]): Hold {
  const from = new Vector3(), way = new Vector3(), clear = (yaw: number, most: number) => Math.min(...[0.4, 1.1].map(y => castRay(from.set(spot.x, y, spot.z), way.set(Math.sin(yaw), 0, Math.cos(yaw)), most)))
  let best: Hold = { ...spot, yaw: wishes[0] }, most = -Infinity
  for (const yaw of [...wishes, ...[1, 2, 3, 4, 5, 6, 7].map(i => wishes[0] + i * Math.PI / 4)]) {
    const front = clear(yaw, 1.9), back = clear(yaw + Math.PI, 1.3)
    // Up against something, they are slid the other way
    const slide = front < 1.9 ? -Math.min(1.9 - front, Math.max(0, back - 0.95)) : back < 0.95 ? Math.min(0.95 - back, front - 1.9) : 0
    const hold = { x: spot.x + Math.sin(yaw) * slide, z: spot.z + Math.cos(yaw) * slide, yaw }
    const stand = [0.6, 1.1, 1.8].some(d => isSafe(hold.x + Math.sin(yaw) * d, hold.z + Math.cos(yaw) * d))
    const room = Math.min(front + back, 2.85) - (stand ? 10 : 0)
    if (room > most + 0.01) { most = room; best = hold }
    if (room >= 2.84) break
  }
  return best
}
