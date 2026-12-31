import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { Object3D } from 'three'
import { blood } from './blood'
import type { GooseRig } from './goosePose'
import { duckMusic } from './gameMusic'
import { playChewSound, playGulpSound, playScreamSound, playSnarlSound } from './gameSounds'

/**
 * The player being eaten sees all of it through their own eyes: he lunges into their face, bites,
 * rears back dripping, roars, and bites again, and then they are inside his throat.
 */
const FIRST_BITE = 1.5, PULL_BACK = 1.64, ROAR = 2.35, SECOND_BITE = 3.15, END = 5.5
const ROOM = { x: 7.4, front: -16.2, back: 14.2 }

export interface SwallowStage {
  root: Object3D
  rig: GooseRig
  /** Stand-in for the player being eaten */
  victim: Object3D
}
export interface ScareCast extends SwallowStage {
  /** The player's play space. Moving it moves the view without turning anyone's head. */
  playSpace: Object3D
  view: Object3D
  /** Only on a flat screen: headsets are never turned or shaken. */
  screenCamera: PerspectiveCamera | null
  throat: Object3D
  setBlackout: (opacity: number) => void
}

const smooth = (t: number, from: number, to: number) => MathUtils.smoothstep(t, from, to)
const mouth = new Vector3(), forward = new Vector3(), spot = new Vector3(), hold = new Vector3(), splash = new Vector3()

/** What everyone else sees, in third person: he rears up, lifts the victim and swallows them head first. Returns true once they are gone. */
export function stageSwallow({ root, rig, victim }: SwallowStage, t: number, before: number, delta: number) {
  const crossed = (moment: number) => before < moment && t >= moment
  const size = root.scale.x
  const lift = smooth(t, 0.25, 1.05), slide = smooth(t, 1.15, 2.15), gone = t > 2.2
  rig.lookAt.copy(root.position).add(forward.set(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y)).multiplyScalar(1.1 * size))
  rig.lookAt.y = gone ? 1.2 * size : 0.7 + smooth(t, 0.4, 1) * 5 * size
  forward.normalize()
  rig.mouthPosition(mouth)
  // From the deck in front of him, up over his face, then down
  spot.copy(root.position).addScaledVector(forward, 0.95 * size).setY(0)
  hold.copy(mouth).addScaledVector(forward, 0.02).setY(mouth.y + 1.02)
  victim.visible = !gone
  victim.position.lerpVectors(spot, hold, lift)
  victim.position.y -= slide * 0.95
  victim.scale.setScalar(0.49 * (1 - slide * 0.62))
  victim.rotation.set(Math.PI * lift + Math.sin(t * 23) * 0.16 * (1 - slide * 0.5), root.rotation.y + Math.PI, Math.sin(t * 31) * 0.12)
  // Claws close around whatever is left sticking out
  rig.claws.forEach((claw, i) => {
    root.worldToLocal(claw.copy(victim.position).setY(victim.position.y - lift * 0.35 * (1 - slide) + (1 - lift) * 0.45))
    claw.x += (i ? -1 : 1) * (0.17 + slide * 0.12) / size
    if (gone) claw.set(i ? -0.35 : 0.35, 1.35, 0.6)
  })
  const chewing = t > 2.2 ? Math.abs(Math.sin(t * 11)) * 0.45 : 0
  rig.update(delta, { rear: 1, jaw: gone ? chewing : 0.25 + smooth(t, 0.3, 0.9) * 0.9 }, 9)
  for (const crunch of [1.35, 1.7, 2.05, 2.2]) if (crossed(crunch)) {
    playChewSound(1); rig.jolt = 0.5
    blood.burst(mouth, crunch === 2.2 ? 170 : 70, crunch === 2.2 ? 4.2 : 2.8, 0.02); blood.gibs(mouth, 8, 2)
    blood.pool(splash.copy(root.position).addScaledVector(forward, 0.6 * size), 0.42)
  }
  if (crossed(2.3)) playGulpSound(1)
  return gone
}

/** Runs the whole jump scare for the player who is being eaten. */
export class JumpScare {
  private time = 0
  private gaze = new Vector3()
  private eye = new Vector3()
  private viewOffset = new Vector3()
  private cameraTurn: [number, number, number] = [0, 0, 0]
  private fov = 0
  private probe = new Vector3()
  /** Where he stands, so the others' view of him picks up in the right place afterwards */
  private home = new Vector3()

  constructor(private cast: ScareCast) {
    const { root, view, playSpace, screenCamera, rig } = cast
    this.home.copy(root.position)
    view.getWorldPosition(this.eye)
    this.gaze.set(0, 0, -1).applyQuaternion(view.getWorldQuaternion(view.quaternion.clone())).setY(0)
    if (this.gaze.lengthSq() < 0.01) this.gaze.set(0, 0, -1)
    this.gaze.normalize()
    this.viewOffset.copy(this.eye).sub(playSpace.position)
    this.eye.y = MathUtils.clamp(this.eye.y, 0.6, 1.8)
    // Step back from a wall so there is room for him in front of the player
    this.keepInside(this.eye, this.probe.copy(this.eye).addScaledVector(this.gaze, 2.2 * root.scale.x))
    if (screenCamera) { this.cameraTurn = [screenCamera.rotation.x, screenCamera.rotation.y, screenCamera.rotation.z]; this.fov = screenCamera.fov }
    rig.grounded = false
    rig.onStep = null
    duckMusic(0, END * 1000)
    playScreamSound(1)
  }

  /** Shifts two points together until both are clear of the walls. */
  private keepInside(a: Vector3, b: Vector3) {
    for (const p of [a, b]) {
      const x = MathUtils.clamp(p.x, -ROOM.x, ROOM.x) - p.x, z = MathUtils.clamp(p.z, ROOM.front, ROOM.back) - p.z
      a.x += x; b.x += x; a.z += z; b.z += z
    }
  }

  private see(from: Vector3) {
    const { playSpace, screenCamera } = this.cast
    // A headset wearer may still be moving their head, so measure from where the view started.
    playSpace.position.copy(from).sub(screenCamera ? screenCamera.position : this.viewOffset)
  }

  /** How bright the light by the viewer should be: harsh up close, brighter as he rears back, faint inside */
  get light() { return this.time < PULL_BACK ? 3 : this.time < SECOND_BITE ? 5 : 0.8 }

  /** Metres from the player's eyes to his open mouth */
  private reach(t: number) {
    if (t < 0.14) return MathUtils.lerp(3.4, 0.22, (t / 0.14) ** 2)
    if (t < FIRST_BITE) return MathUtils.lerp(0.22 - t * 0.05, 0.02, smooth(t, FIRST_BITE - 0.22, FIRST_BITE))
    if (t < ROAR) return MathUtils.lerp(0.02, 0.85, smooth(t, PULL_BACK, PULL_BACK + 0.35))
    return MathUtils.lerp(MathUtils.lerp(0.85, 0.5, smooth(t, ROAR, ROAR + 0.12)), 0.02, smooth(t, SECOND_BITE - 0.17, SECOND_BITE))
  }

  /** Returns true when it is over. */
  update(delta: number): boolean {
    const { root, rig, victim, screenCamera, throat, setBlackout } = this.cast
    const before = this.time, t = this.time = before + Math.min(delta, 0.05)
    const crossed = (moment: number) => before < moment && t >= moment
    throat.visible = false
    victim.visible = false
    this.see(this.eye)
    if (t < SECOND_BITE) {
      const reared = smooth(t, PULL_BACK, PULL_BACK + 0.3), roaring = smooth(t, ROAR, ROAR + 0.1)
      const tremble = 0.014 + roaring * 0.02
      root.rotation.set(0, Math.atan2(-this.gaze.x, -this.gaze.z), 0)
      rig.lookAt.copy(this.eye)
      const splatter = (count: number, speed: number, size: number) => { rig.mouthPosition(mouth); blood.spray(mouth, splash.copy(this.gaze).negate(), { count, speed, spread: 1, size }) }
      if (crossed(0.55) || crossed(0.95)) { rig.jolt = -0.5; splatter(40, 2.4, 0.004) }
      if (crossed(FIRST_BITE)) { playChewSound(1.6); blood.burst(this.eye, 120, 3.4, 0.016); blood.gibs(this.eye, 12, 2.2); blood.pool(this.eye, 0.5) }
      if (crossed(PULL_BACK + 0.05)) { playSnarlSound(1.6); splatter(60, 1.2, 0.012) }
      if (crossed(ROAR)) { playSnarlSound(1.8); rig.jolt = -0.8; splatter(90, 3, 0.008) }
      // Between bites he shakes his head like a dog with a rat, blood running out of his mouth
      const shaking = reared * (1 - roaring)
      if (reared && Math.random() < delta * 50) splatter(3, 0.8, 0.011)
      const chewing = shaking * (0.55 + Math.sin(t * 24) * 0.35)
      rig.update(before ? delta : 0.5, { crouch: 0.42, jaw: shaking ? MathUtils.lerp(1.25, chewing, shaking) : 1.25, tilt: Math.sin(t * 40) * 0.09 + Math.sin(t * 21) * 0.42 * shaking }, before ? 12 : 60)
      // Slide the whole body so the open mouth ends up exactly in front of the eyes
      rig.mouthPosition(mouth)
      root.position.add(splash.copy(this.eye).addScaledVector(this.gaze, this.reach(t)).sub(mouth))
      // Eyes level with the middle of his face until the mouth closes over them
      const closing = Math.max(smooth(t, FIRST_BITE - 0.22, FIRST_BITE) * (1 - reared), smooth(t, SECOND_BITE - 0.17, SECOND_BITE))
      root.position.y -= 0.06 * root.scale.x * (1 - closing)
      root.position.x += (Math.random() - 0.5) * tremble; root.position.y += (Math.random() - 0.5) * tremble
      if (screenCamera) {
        // Headsets are never shaken: only the monster moves there
        const shake = 0.03 + roaring * 0.035 + (t < 0.4 ? 0.05 : 0)
        screenCamera.rotation.set((Math.random() - 0.5) * shake, this.cameraTurn[1] + (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 2)
        this.zoom(this.fov + 16 * Math.max(Math.exp(-t * 5), roaring * Math.exp(-(t - ROAR) * 4)))
      }
      setBlackout(smooth(t, FIRST_BITE - 0.08, FIRST_BITE) * (1 - smooth(t, PULL_BACK, PULL_BACK + 0.12)) + smooth(t, SECOND_BITE - 0.08, SECOND_BITE))
    } else {
      const inside = t - SECOND_BITE
      if (crossed(SECOND_BITE)) { playChewSound(1.6); this.zoom(this.fov) }
      if (screenCamera) screenCamera.rotation.set(Math.sin(t * 9) * 0.03, this.cameraTurn[1], Math.sin(t * 5) * 0.16)
      throat.visible = true
      // Sliding down: the mouth shrinks away in front as the walls squeeze past
      throat.position.copy(this.eye); throat.rotation.set(0, Math.atan2(-this.gaze.x, -this.gaze.z), 0)
      throat.position.addScaledVector(this.gaze, Math.min(1.9, inside ** 2 * 0.75))
      const squeeze = 1 + Math.sin(inside * 12) * 0.09
      throat.scale.set(squeeze, 2 - squeeze, 1)
      throat.children.forEach(child => { if (child.name === 'lips') child.scale.y = Math.max(0.02, (1 - smooth(inside, 0.7, 1.15)) * (0.75 + Math.abs(Math.cos(inside * 8)) * 0.25)) })
      for (const chew of [0.35, 0.75, 1.15]) if (crossed(SECOND_BITE + chew)) playChewSound(1.3)
      for (const gulp of [1.3, 1.85]) if (crossed(SECOND_BITE + gulp)) playGulpSound(1.3)
      root.position.copy(this.home); root.visible = false
      setBlackout(1 - smooth(inside, 0, 0.12) + smooth(inside, 1.75, END - SECOND_BITE))
    }
    return t >= END
  }

  private zoom(fov: number) {
    const { screenCamera } = this.cast
    if (!screenCamera) return
    screenCamera.fov = fov
    screenCamera.updateProjectionMatrix()
  }

  /** Puts everything back, whether it finished or was cut short. */
  finish() {
    const { root, rig, victim, screenCamera, throat } = this.cast
    root.visible = true; victim.visible = false; throat.visible = false
    rig.grounded = true; rig.replant()
    if (screenCamera) { screenCamera.rotation.set(...this.cameraTurn); this.zoom(this.fov) }
  }
}
