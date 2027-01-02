import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { FONTS, Text } from './GameText'
import { toast } from 'sonner'
import { AdditiveBlending, BackSide, DoubleSide, Euler, Group, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, Quaternion, Vector3 } from 'three'
import { useBelt } from '@/hooks/useBeltItems'
import { firstPersonOnly } from '@/lib/filming'
import { eyesOf, limbs } from '@/lib/limbs'
import { BENCH, canSee, cargoFloor, castRay, GUN_RACK, inFront, isSafe, LOCKER, LOCKERS, SAFE_DOOR } from '@/lib/cargoLayout'
import { carts } from '@/lib/carts'
import { cargoHud, cargoRun, CRITICAL_HEALTH, FULL_HEALTH, promptFor } from '@/lib/cargoRun'
import { hazeSheet, slitSheet } from '@/lib/cargoTextures'
import { from, playBoomSound, playBreathSound, playFleshHitSound, playHurtSound, playGunSound, playHeartSound, playLockerSound, playOverheatSound, playRicochetSound, playShellSound } from '@/lib/gameSounds'
import { jolt, kick } from '@/lib/cameraFeel'
import { buzz, handOf } from '@/lib/haptics'
import { FEEL } from '@/lib/tuning'
import { BURST, counts, damageOf, isRuined, PART_NAMES, ruin, ShotLog, strike, targets, type Part, type Wound } from '@/lib/duel'
import { blowApart } from '@/lib/playerGore'
import { blood } from '@/lib/blood'
import { shotGore } from '@/lib/playerGore'
import { BULLET_DAMAGE, GUN_PRICE, GUN_RANGE, GUN_STATS, GunHeat, isGun, LEECHES } from '@/lib/guns'
import { ends, fly, legsOf, type Range } from '@/lib/gunWork'
import { burst, sparks } from '@/lib/burstsOf'
import { BUTTON_TEXT, nightShift } from '@/lib/nightShift'
import { NUT_FACTS, shootable } from '@/lib/nutCrewAI'
import { NUTS, type NutKind } from '@/lib/nutNews'
import { UP } from '@/lib/nuthouse'
import { trail } from './Streaks'
import { itemLabel } from '@/lib/knives'
import { vrMultiplayer } from '@/lib/multiplayer'
import { MONSTER_KINDS, MONSTERS, type MonsterKind } from '@/lib/monster'
import { anyOf, CargoMonsters, WOKE_UP } from './CargoMonsters'
import { HeadsetBadge, HeadsetGrip, VisorText } from './PromptBadge'
import { GunModel, MUZZLE, RACKED } from './GunModel'
import { either } from '@/lib/fleshTone'
import { GalleySecurityOffice } from './GalleySecurityOffice'
import { NutCrew } from './NutCrew'
import { RotClock } from '@/lib/rot'

/** What bullets hit */
const BODIES: Record<MonsterKind, { hx: number; hz: number; bottom: number; top: number; round: true }> = {
  robot: { hx: 0.5, hz: 0.5, bottom: 0, top: 2.25, round: true }, creature: { hx: 0.42, hz: 0.42, bottom: 0, top: 2.2, round: true }, mannequin: { hx: 0.34, hz: 0.34, bottom: 0, top: 1.88, round: true }, mimic: { hx: 0.42, hz: 0.42, bottom: 0, top: 2.3, round: true },
}
/** Dressed up, the Mimic is no bigger than whoever it is dressed as */
const DISGUISED = { ...BODIES.mimic, hx: 0.32, hz: 0.32, top: 1.32 }
const nothing = () => {}

/** Counts every bullet of this player's that has hit somebody, across visits, so none is ever mistaken for an old one */
let woundsDealt = 0
/** Seconds from the last bullet to waking up behind the gate */
const DEATH = 2.7
/** What comes out of the arm of a monster called Gunner, next to what comes out of the gun it is most like */
const ARM_LOAD = 4
/** Where each part is from somebody's eyes: to their right, up, and forwards. For their own body, which they cannot see. */
const OWN: Record<Part, [number, number, number]> = {
  head: [0, 0.05, 0.12], chest: [0, -0.48, 0.2], 'left-arm': [-0.32, -0.4, 0.05], 'right-arm': [0.32, -0.4, 0.05],
  'left-forearm': [-0.3, -0.48, 0.32], 'right-forearm': [0.3, -0.48, 0.32], 'left-hand': [-0.26, -0.42, 0.52], 'right-hand': [0.26, -0.42, 0.52],
}
const SHOT_DEAD = ['shot you to pieces', 'took you apart, bit by bit', 'has redecorated with you', 'turned you into a puddle', 'mistook you for a monster. Probably']
/** When a monster gets one of them, it gets all of them. Nobody has explained this. */
const WRECKED = ['got caught, and so did the whole cart', 'took everybody in the cart with them', 'was the first of four. You were one of the others', 'should have kept their arms inside']
const KILLED = ['is all over the floor', 'is now mostly soup', 'has come apart', 'will need a mop']
const LOST: Record<Part, readonly string[]> = {
  head: ['There goes some of your head'], chest: ['You can see your own ribs. Neat'], 'left-arm': ['Your left arm is mostly bone now'], 'right-arm': ['Your right arm is mostly bone now'],
  'left-forearm': ['Your left forearm is mostly bone now'], 'right-forearm': ['Your right forearm is mostly bone now'], 'left-hand': ['Your left hand is gone. You had two'], 'right-hand': ['Your right hand is gone. Point with the stump'],
}
/** Being shot to bits, from inside: where the view started falling from */
interface Death { t: number; by: string; how?: readonly string[]; part: Part; eyes: Vector3 | null; local: Vector3; axis: Vector3 }

interface CargoPlayProps {
  active: boolean
  player: RefObject<Vector3>
  playSpace: RefObject<Group | null>
  screenCamera: RefObject<PerspectiveCamera | null>
  controllers: Group[]
  fingerVisuals: RefObject<Array<Array<Group | null>>>
  /** Held down on a mouse or keyboard */
  firing: RefObject<boolean>
  onCaught: () => void
  /** Back in control: where they broke free, or in the safe zone if they did not */
  onReleased: (at?: { x: number; z: number }) => void
  onKill: (reward: number, name: string) => void
  /** Out there for long enough, and still on their feet */
  onRotten: () => void
}

/** Everything a player does on the cargo ship: hiding, buying guns, shooting, getting hurt and healing. */
export function CargoPlay({ active, player, playSpace, screenCamera, controllers, fingerVisuals, firing, onCaught, onReleased, onKill, onRotten }: CargoPlayProps) {
  const rot = useRef(new RotClock()), gone = useRef(onRotten)
  useEffect(() => { gone.current = onRotten })
  const belt = useBelt()
  const heat = useMemo(() => new GunHeat(), [])
  const use = useRef(false), buttons = useRef([{ grip: true, face: true }, { grip: true, face: true }]), noiseAt = useRef(-9), wasLocked = useRef(false)
  const nerves = useRef({ fear: 0, beat: 0, breath: 0, inward: true })
  const view = useRef({ red: 0, black: 0 })
  const glow = useRef<Mesh>(null), inside = useRef<Group>(null)
  const flash = useRef<Mesh>(null)
  const shots = useRef({ next: 0, flash: 0 })
  const v = useMemo(() => ({ head: new Vector3(), from: new Vector3(), muzzle: new Vector3(), aim: new Vector3(), end: new Vector3(), turn: new Quaternion(), hand: new Vector3(), look: new Quaternion(), roll: new Quaternion() }), [])
  const slits = useMemo(slitSheet, [])
  const death = useRef<Death | null>(null), state = useRef({ active, onCaught, onReleased }), shotLog = useMemo(() => new ShotLog(), [])
  useEffect(() => { state.current = { active, onCaught, onReleased } })
  useEffect(() => () => slits.dispose(), [slits])

  useEffect(() => {
    cargoRun.begin()
    const pressed = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return
      if (event.repeat) return
      const key = event.key.toLowerCase()
      if (key === 'f') use.current = true
      if (key === 'a' || key === ' ') cargoRun.struggles++
    }
    // Phones have no A key
    const tapped = (event: PointerEvent) => { if (event.pointerType === 'touch') cargoRun.struggles++ }
    window.addEventListener('keydown', pressed); window.addEventListener('pointerdown', tapped)
    const ear = new Vector3(), start = new Vector3(), to = new Vector3()
    vrMultiplayer.onShot = (sender, shot) => {
      if (vrMultiplayer.players.get(sender)?.map !== 'cargo' || vrMultiplayer.blocked.has(sender)) return
      start.set(...shot.from); for (const [a, b] of legsOf(shot)) trail(a, b, shot.gun)
      if (shot.gun === 'gun-thump') { burst(to.set(...shot.to), 0.5); from({ x: to.x, y: to.y, z: to.z }, () => playBoomSound(Math.max(0.05, 1 - ear.copy(player.current).distanceTo(to) / 40))) }
      from({ x: start.x, y: start.y, z: start.z, muffled: !canSee(ear.copy(player.current), start) }, () => playGunSound(Math.max(0, 1 - ear.distanceTo(start) / 40) ** 2 * 0.8, shot.gun))
    }
    // ---- Friends with guns
    const at = new Vector3(), aim = new Vector3(), look = new Vector3()
    const explode = (part: Part, dead: boolean, fresh: boolean) => {
      const away = ear.copy(v.head).distanceTo(at)
      blowApart(part, at, aim, { fresh, dead, loud: Math.max(0, 1 - away / 30) ** 1.3, muffled: away > 1 && !canSee(ear, at) })
      if (away < 9) jolt((dead ? 0.9 : 0.35) * (1 - away / 9))
    }
    vrMultiplayer.onWound = (sender, wound: Wound) => {
      const me = vrMultiplayer.players.get(vrMultiplayer.localId), them = vrMultiplayer.players.get(sender)
      if (!me || !them) return
      const [x, , z] = them.head.position, metres = Math.hypot(x - v.head.x, z - v.head.z)
      if (!counts({ sameMap: them.map === 'cargo', blocked: vrMultiplayer.blocked.has(sender), shooterSafe: isSafe(x, z), victimSafe: isSafe(v.head.x, v.head.z), outOfReach: !state.current.active || cargoRun.locker >= 0 || !!cargoRun.hold || cargoRun.dying, metres })) return
      if (!shotLog.accept(sender, wound, performance.now())) return
      const { part } = wound, fresh = !isRuined(cargoRun.ruin, part), dead = cargoRun.drain(damageOf(part, wound.gun))
      cargoRun.ruin = ruin(cargoRun.ruin, part) | (dead ? BURST : 0)
      const yaw = Math.atan2(-look.set(0, 0, -1).applyQuaternion(v.look).x, -look.z), [right, up, ahead] = OWN[part]
      at.set(right * Math.cos(yaw) - ahead * Math.sin(yaw), up, -right * Math.sin(yaw) - ahead * Math.cos(yaw)).add(v.head); aim.set(...wound.aim)
      explode(part, dead, fresh)
      vrMultiplayer.shareBurst({ n: wound.n, part, at: at.toArray(), aim: wound.aim, dead, by: sender })
      cargoRun.flash(); playHurtSound(); buzz('both', FEEL.haptics.caught, dead ? 500 : fresh ? 220 : 90)
      if (dead) {
        cargoRun.dying = true; cargoHud.set({ dying: true, prompt: null, health: 0 }); toast.dismiss()
        death.current = { t: 0, by: them.username, part, eyes: null, local: new Vector3(), axis: new Vector3(Math.sin(yaw), 0, Math.cos(yaw)) }
        cargoRun.leaveBody('me', { color: me.color, outfit: me.outfit ?? 'none', lying: false, x: v.head.x, y: Math.max(0.5, v.head.y - 0.72), z: v.head.z, yaw })
        state.current.onCaught()
      } else if (fresh) toast(anyOf(LOST[part]), { description: `${them.username} did that. It grows back behind the gate.`, duration: 2600 })
    }
    /** Everything there was of them, over everything there is of the room. `who` did it, and `by` is what to call them. */
    const undo = (who: string, by: string, how: readonly string[]) => {
      const me = vrMultiplayer.players.get(vrMultiplayer.localId)
      if (!me || !state.current.active || cargoRun.dying || cargoRun.hold) return
      const yaw = Math.atan2(-look.set(0, 0, -1).applyQuaternion(v.look).x, -look.z), away = new Vector3(Math.sin(yaw), 0.4, Math.cos(yaw)).normalize(), n = ++woundsDealt
      cargoRun.drain(FULL_HEALTH); cargoRun.ruin = ruin(cargoRun.ruin, 'chest') | BURST; at.set(v.head.x, v.head.y - 0.48, v.head.z); aim.copy(away)
      explode('chest', true, true); vrMultiplayer.shareBurst({ n, part: 'chest', at: at.toArray(), aim: aim.toArray(), dead: true, by: who })
      cargoRun.flash(); playHurtSound(); buzz('both', FEEL.haptics.caught, 500)
      cargoRun.dying = true; cargoHud.set({ dying: true, prompt: null, health: 0 }); toast.dismiss()
      death.current = { t: 0, by, how, part: 'chest', eyes: null, local: new Vector3(), axis: new Vector3(Math.sin(yaw), 0, Math.cos(yaw)) }
      cargoRun.leaveBody('me', { color: me.color, outfit: me.outfit ?? 'none', lying: false, x: v.head.x, y: Math.max(0.5, v.head.y - 0.72), z: v.head.z, yaw })
      state.current.onCaught()
    }
    // Something had hold of somebody from the same cart, and now it has finished
    carts.onWreck = who => undo(who, vrMultiplayer.players.get(who)?.username ?? 'Somebody', WRECKED)
    cargoRun.slay = (by, how) => undo(vrMultiplayer.localId, by, how)
    vrMultiplayer.onBurst = (sender, burst) => {
      const them = vrMultiplayer.players.get(sender)
      if (them?.map !== 'cargo' || vrMultiplayer.blocked.has(sender)) return
      // Where it is drawn here, which is never quite where they think it is
      const shape = targets.get(sender)?.find(s => s.part === burst.part)
      if (shape) at.copy(shape.a).lerp(shape.b, 0.5); else at.set(...burst.at)
      const fresh = !isRuined(them.ruin, burst.part)
      explode(burst.part, burst.dead, fresh || burst.dead)
      vrMultiplayer.tear(sender, ruin(them.ruin ?? 0, burst.part) | (burst.dead ? BURST : 0))
      if (!burst.dead) return
      const [x, y, z] = them.head.position, turn = new Euler().setFromQuaternion(new Quaternion(...them.head.rotation), 'YXZ')
      cargoRun.leaveBody(sender, { color: them.color, outfit: them.outfit ?? 'none', lying: false, x, y: Math.max(0.5, y - 0.72), z, yaw: turn.y })
      if (burst.by === vrMultiplayer.localId) toast(`${them.username} ${anyOf(KILLED)}`, { description: burst.part === 'head' ? 'Right in the face. They will remember that.' : `It was the ${PART_NAMES[burst.part]} that did it.` })
    }
    return () => {
      window.removeEventListener('keydown', pressed); window.removeEventListener('pointerdown', tapped); vrMultiplayer.onShot = vrMultiplayer.onWound = vrMultiplayer.onBurst = null; carts.onWreck = () => {}; cargoRun.slay = () => {}
      cargoRun.begin()
      if (death.current) { death.current = null; state.current.onReleased() } // Left halfway through dying
    }
  }, [player, v, shotLog])

  const changeLocker = (index: number) => {
    if (index >= 0 && limbs.head) { toast('Not without your head.', { description: 'It is out there somewhere, and so is the clock.' }); return }
    cargoRun.locker = index; playLockerSound(1); buzz('both', FEEL.haptics.locker, 90); jolt(0.3)
  }

  useFrame(({ camera, gl }, delta) => {
    const dt = Math.min(delta, 0.05), vr = gl.xr.isPresenting
    eyesOf(camera, v.head); camera.getWorldQuaternion(v.look)

    // ---- Coming apart
    const end = death.current
    if (end) {
      end.t += dt
      const space = playSpace.current
      // On a flat screen the view goes over with the rest of them. A headset stays where the neck in it is.
      if (space && !vr) {
        if (!end.eyes) { end.eyes = v.head.clone(); end.local.copy(v.head).sub(space.position) }
        const fall = Math.min(1, end.t / 0.75) ** 2, floor = Math.max(cargoFloor(v.hand.copy(end.eyes).setY(end.eyes.y - 0.6)), end.eyes.y - 1.6) + 0.22
        space.quaternion.setFromAxisAngle(end.axis, fall * 1.15)
        space.position.copy(end.eyes); space.position.y = MathUtils.lerp(end.eyes.y, Math.min(end.eyes.y, floor), fall)
        space.position.sub(v.end.copy(end.local).applyQuaternion(space.quaternion))
      }
      view.current.red = Math.min(1, 0.55 + end.t * 0.5); view.current.black = MathUtils.smoothstep(end.t, DEATH * 0.55, DEATH * 0.93)
      if (end.t >= DEATH || !active) {
        death.current = null; view.current.red = view.current.black = 0
        cargoRun.begin(); onReleased()
        if (active) toast(`${end.by} ${anyOf(end.how ?? SHOT_DEAD)}`, { description: anyOf(WOKE_UP) })
      }
    }
    // F near a cart is about the cart
    const wantsUse = use.current && !carts.wantsF; use.current = false
    const hiding = cargoRun.locker >= 0, safe = isSafe(v.head.x, v.head.z), free = active && !cargoRun.dying && !cargoRun.hold, seated = !!carts.mine

    // ---- Lockers and the gun rack
    let near = -1, distance = 1.25
    if (free && !hiding && !seated && !carts.near && v.head.y < UP) LOCKERS.forEach((l, i) => {
      const front = inFront(l), d = Math.hypot(front.x - v.head.x, front.z - v.head.z)
      if (d < distance) { distance = d; near = i }
    })
    const byRack = free && v.head.y < UP && !hiding && !seated && !carts.near && Math.hypot(GUN_RACK.x + 0.8 - v.head.x, GUN_RACK.z - v.head.z) < 1.3
    const act = byRack ? 'rack' : hiding ? 'leave' : near >= 0 ? 'hide' : ''
    if (free && wantsUse) { if (act === 'rack') belt.buyGun(2); else if (act === 'leave') changeLocker(-1); else if (act === 'hide') changeLocker(near) }
    if (vr) controllers.forEach((controller, i) => {
      const pad = (controller.userData.inputSource as XRInputSource | undefined)?.gamepad, was = buttons.current[i]
      const grip = controller.visible && (pad?.buttons[1]?.value ?? 0) > 0.65, face = controller.visible && !!pad?.buttons[4]?.pressed
      if (cargoRun.hold && face && !was.face && (controller.userData.inputSource as XRInputSource | undefined)?.handedness !== 'left') { cargoRun.struggles++; buzz('both', FEEL.haptics.struggle, 45) }
      else if (free && hiding && face && !was.face) changeLocker(-1)
      else if (free && !hiding && grip && !was.grip && belt.held !== i) {
        controller.getWorldPosition(v.hand)
        // Squeeze while touching the door, so pushing off lockers never opens them
        const l = near >= 0 ? LOCKERS[near] : null
        if (byRack && Math.hypot(v.hand.x - GUN_RACK.x, v.hand.z - GUN_RACK.z) < 1.4 && Math.abs(v.hand.x - GUN_RACK.x) < 1) belt.buyGun(i)
        else if (l && v.hand.y < LOCKER.height + 0.1 && Math.hypot(v.hand.x - l.x, v.hand.z - l.z) < 0.78) changeLocker(near)
      }
      was.grip = grip; was.face = face
    })
    if (glow.current) {
      const l = near >= 0 && act === 'hide' ? LOCKERS[near] : null
      glow.current.visible = !!l
      if (l) { glow.current.position.set(l.x, LOCKER.height / 2, l.z); glow.current.rotation.y = l.yaw }
    }
    if (inside.current) {
      const l = LOCKERS[cargoRun.locker] // Read again: they may have climbed out a moment ago
      inside.current.visible = !!l && !cargoRun.dying
      if (l) { inside.current.position.set(l.x, 0, l.z); inside.current.rotation.y = l.yaw }
    }

    // ---- Guns
    const gun = isGun(belt.heldItem) ? belt.heldItem : null
    const trigger = vr && belt.held !== null && belt.held < 2 ? (controllers[belt.held].userData.inputSource as XRInputSource | undefined)?.gamepad : null
    const triggered = vr ? (trigger?.buttons[0]?.value ?? 0) > 0.5 : firing.current
    const bullets = heat.update(dt, gun && free && !hiding && triggered && !carts.driving && !nightShift.aimed ? gun : null)
    cargoRun.recoil *= Math.exp(-16 * dt)
    // An arm that is a shotgun does not need holding, and goes first
    const arm = limbs.blasts.shift(), fired = arm ? 'gun-scatter' : gun, rounds = arm ? 1 : bullets, heavy = arm ? ARM_LOAD : 1
    if (fired && rounds) {
      if (arm) { v.from.copy(arm.from); v.turn.copy(arm.turn); v.muzzle.copy(arm.from).addScaledVector(v.aim.set(0, 0, -1).applyQuaternion(v.turn), 0.16) }
      else if (vr && belt.held !== null && belt.held < 2) { controllers[belt.held].getWorldPosition(v.from); controllers[belt.held].getWorldQuaternion(v.turn); v.muzzle.set(...MUZZLE[fired]).applyQuaternion(v.turn).add(v.from) }
      else { v.from.copy(v.head); camera.getWorldQuaternion(v.turn); v.muzzle.set(0.28, -0.17, -0.4 + MUZZLE[fired][2]).applyQuaternion(v.turn).add(v.from) }
      const hits = new Map<MonsterKind, number>(), shelled = new Map<NutKind, number>(), stats = GUN_STATS[fired]
      let bled = false, drank = 0
      const range: Range = {
        wall: castRay,
        body: (start, aim, most) => {
          let reach = most, id: string | null = null
          for (const { kind, mode, x, y, z, skin } of cargoRun.monsters) {
            if (mode === 'dead') continue
            const to = castRay(start, aim, reach, [{ ...skin ? DISGUISED : BODIES[kind], bottom: y, top: y + (skin ? DISGUISED : BODIES[kind]).top, x, z }])
            if (to < reach) { reach = to; id = kind }
          }
          for (const n of nightShift.nuts) {
            if (!shootable(n)) continue
            const { wide, tall } = NUT_FACTS[n.kind], to = castRay(start, aim, reach, [{ x: n.x, z: n.z, hx: wide, hz: wide, bottom: n.y, top: n.y + tall, round: true }])
            if (to < reach) { reach = to; id = `nut:${n.kind}` }
          }
          // Friends stop bullets too. Behind the gate, that is all they do.
          const friend = strike(start, aim, reach, targets)
          return friend ? { id: `${friend.id}|${friend.part}`, at: friend.at } : id ? { id, at: reach } : null
        },
        all: () => [
          ...cargoRun.monsters.filter(m => m.mode !== 'dead').map(({ kind, x, y, z, skin }) => ({ id: kind as string, at: new Vector3(x, y + (skin ? DISGUISED : BODIES[kind]).top * 0.6, z) })),
          ...nightShift.nuts.filter(shootable).map(n => ({ id: `nut:${n.kind}`, at: new Vector3(n.x, n.y + NUT_FACTS[n.kind].tall * 0.6, n.z) })),
          ...[...targets].flatMap(([id, shapes]) => { const chest = shapes.find(shape => shape.part === 'chest'); return chest ? [{ id: `${id}|chest`, at: chest.a.clone().lerp(chest.b, 0.5) }] : [] }),
        ],
      }
      for (let i = 0; i < rounds; i++) {
        const flight = fly(fired, v.from, v.aim.set(0, 0, -1).applyQuaternion(v.turn), range); if (flight.legs[0]) flight.legs[0][0].copy(v.muzzle)
        if (stats.pellets) for (const leg of flight.legs) leg[0].copy(v.muzzle)
        for (const hit of flight.hits) {
          const kind = MONSTER_KINDS.find(k => k === hit.id)
          if (kind) { hits.set(kind, (hits.get(kind) ?? 0) + hit.worth); drank++; shotGore(hit.at, hit.aim, stats.pellets ? 0.3 : 1); continue }
          const nut = NUTS.find(k => hit.id === `nut:${k}`)
          if (nut) { shelled.set(nut, (shelled.get(nut) ?? 0) + hit.worth * stats.damage * heavy); sparks(hit.at, v.hand.copy(hit.aim).negate(), 7, 3); from({ x: hit.at.x, y: hit.at.y, z: hit.at.z }, () => playRicochetSound(0.5)); continue }
          const [friend, part] = hit.id.split('|') as [string, Part], them = vrMultiplayer.players.get(friend); bled = true
          if (!them || safe || isSafe(them.head.position[0], them.head.position[2]) || them.down || them.hold || vrMultiplayer.blocked.has(friend)) continue
          // It bleeds at once; what comes off is up to them
          drank++; blood.spray(hit.at, v.hand.copy(hit.aim).negate().setY(0.3), { count: stats.pellets ? 9 : 26, speed: 3.2, spread: 0.5, size: 0.014 })
          from({ x: hit.at.x, y: hit.at.y, z: hit.at.z }, () => playFleshHitSound(0.6))
          // An arm of Gunner's has already told them all about it (LimbPlay.tsx)
          if (!arm) vrMultiplayer.tellWound(friend, { n: ++woundsDealt, part, gun: fired, aim: hit.aim.toArray() })
        }
        for (const [start, end] of flight.legs) trail(start, end, fired)
        v.end.copy(flight.legs[flight.legs.length - 1][1])
        if (flight.boom) { burst(flight.boom, 0.5); from(flight.boom, () => playBoomSound(Math.max(0.2, 1 - flight.boom!.distanceTo(v.head) / 40))); jolt(Math.max(0, 0.8 - flight.boom.distanceTo(v.head) / 12)) }
        vrMultiplayer.shareShot({ from: v.muzzle.toArray(), to: flight.legs[0][1].toArray(), gun: fired, ...(flight.legs.length > 1 && { also: ends(flight) }) })
      }
      hits.forEach((worth, kind) => cargoRun.hitMonster(kind, MONSTERS[kind].counted ? Math.min(rounds, Math.ceil(worth)) : worth * heavy * stats.damage / BULLET_DAMAGE, v.head.x, v.head.z, fired === 'gun-frost' ? { cold: true } : fired === 'gun-scatter' ? { shove: worth * 0.16 } : fired === 'gun-thump' ? { shove: worth } : undefined))
      shelled.forEach((worth, kind) => nightShift.hit(kind, worth))
      // Somebody else's, but it all goes in the same way
      if (fired === 'gun-leech' && drank && !cargoRun.dying) cargoRun.health = Math.min(FULL_HEALTH, cargoRun.health + drank * LEECHES)
      if (!hits.size && !shelled.size && !bled && v.end.distanceTo(v.from) < GUN_RANGE - 0.5) from({ x: v.end.x, y: v.end.y, z: v.end.z }, () => playRicochetSound(Math.max(0.12, 1 - v.end.distanceTo(v.from) / 26)))
      const now = performance.now() / 1000
      if (now - noiseAt.current > 0.5) { noiseAt.current = now; if (!nightShift.upstairs) cargoRun.makeNoise(v.head.x, v.head.z, stats.noise) }
      playGunSound(0.7, fired); if (Math.random() < 0.7) playShellSound(0.8)
      cargoRun.recoil = stats.kick; kick(stats.kick); shots.current.flash = 1; shots.current.next++
      if (vr && belt.held !== null && belt.held < 2) {
        // Mostly the hand on the grip; the other one feels it through the arms
        const hand = handOf(controllers[belt.held]), strength = FEEL.haptics.recoil * Math.min(1.3, 0.4 + stats.kick * 0.45), ms = 24 + stats.kick * 22
        buzz(hand, strength, ms); if (hand !== 'both') buzz(hand === 'left' ? 'right' : 'left', strength * 0.3, ms)
      }
    }
    const status = gun ? heat.status(gun) : null
    if (status?.locked && !wasLocked.current) { playOverheatSound(); buzz('both', FEEL.haptics.recoil * 0.7, 160) }
    wasLocked.current = !!status?.locked
    if (flash.current) {
      shots.current.flash = Math.max(0, shots.current.flash - dt * 18)
      flash.current.visible = shots.current.flash > 0 && !!gun
      if (gun) { flash.current.position.copy(v.muzzle); flash.current.quaternion.copy(v.turn); flash.current.rotateZ(shots.current.next); flash.current.scale.setScalar(0.5 + shots.current.flash * 0.7) }
    }

    // ---- Health
    if (free && safe && cargoRun.health < FULL_HEALTH) cargoRun.health = Math.min(FULL_HEALTH, cargoRun.health + FEEL.health.healing * dt)
    if (cargoRun.ruin && !cargoRun.dying && cargoRun.health >= FULL_HEALTH) { cargoRun.ruin = 0; toast('Everything has grown back.', { description: 'Count your fingers. Four is fine.' }) }

    // ---- What it does to anybody who stays out in it
    const rotting = rot.current.step(dt, { out: active && !safe && !nightShift.upstairs, dead: cargoRun.dying })
    if (rotting?.done) gone.current()
    else if (rotting) toast('You are going off.', { description: `${Math.round(rotting.left / 60 * 10) / 10} more minute${rotting.left === 60 ? '' : 's'} out here, alive, and it is permanent.` })

    // ---- Nerves: hurt, chased, or holding still while it walks past the locker
    const n = nerves.current, me = vrMultiplayer.localId
    let dread = active && !cargoRun.dying ? Math.max(0, 1 - cargoRun.health / Math.max(1, FEEL.health.heartFrom)) : 0
    if (active && !cargoRun.dying && !safe && !nightShift.upstairs) for (const s of cargoRun.monsters) {
      const away = Math.hypot(s.x - v.head.x, s.z - v.head.z)
      if (s.target === me && ['alert', 'chase', 'lunge'].includes(s.mode)) dread = Math.max(dread, 0.45 + 0.5 * Math.max(0, 1 - away / 14))
      else if (hiding && s.mode !== 'dead') dread = Math.max(dread, 0.85 * Math.max(0, 1 - away / 9))
    }
    if (active && !cargoRun.dying && nightShift.upstairs) dread = Math.max(dread, nightShift.office.dark >= 0 ? 0.85 : 0.15, ...nightShift.nuts.filter(shootable).map(s => s.mode === 'idle' ? 0 : 0.8 * Math.max(0, 1 - Math.hypot(s.x - v.head.x, s.z - v.head.z) / 7)))
    if (cargoRun.hold) dread = Math.max(dread, 0.8)
    // Fear arrives fast and leaves slowly
    n.fear = MathUtils.damp(n.fear, dread, dread > n.fear ? 4 : 0.45, dt)
    cargoRun.beat *= Math.exp(-6 * dt)
    if (n.fear > 0.08) {
      if ((n.beat -= dt) <= 0) { n.beat = MathUtils.lerp(1.02, 0.44, n.fear); cargoRun.beat = 1; playHeartSound(n.fear * FEEL.sound.heartbeat); buzz('both', FEEL.haptics.heartbeat * n.fear, 55) }
      if (n.fear > 0.25 && (n.breath -= dt) <= 0) { n.breath = MathUtils.lerp(1.5, 0.72, n.fear) * (n.inward ? 0.8 : 1.15); playBreathSound(n.fear * FEEL.sound.heartbeat, n.inward); n.inward = !n.inward }
    } else n.beat = n.breath = 0
    cargoHud.set({
      health: Math.ceil(cargoRun.health), ruin: cargoRun.ruin, safe, hidden: hiding, dying: cargoRun.dying,
      prompt: free && (act === 'rack' || act === 'leave' || act === 'hide') ? promptFor(act, vr, GUN_PRICE) : free && nightShift.aimed ? { button: 'key', key: 'F', text: BUTTON_TEXT[nightShift.aimed] } : null,
      gun: gun && status ? { name: itemLabel(gun), heat: Math.round(status.heat * 50) / 50, locked: status.locked, wait: Math.ceil(status.wait) } : null,
    })
  })

  return <group name="cargo-play">
    <CargoMonsters active={active} playSpace={playSpace} screenCamera={screenCamera} setView={(red, black) => { view.current.red = red; view.current.black = black }} onCaught={onCaught} onReleased={onReleased} onKill={onKill} />
    <GalleySecurityOffice active={active} controllers={controllers} fingerVisuals={fingerVisuals} />
    <NutCrew active={active} controllers={controllers} firing={firing} onKill={onKill} />
    <VisorHud view={view} />
    {/* The rack's three guns, hung up side by side */}
    <group position={[GUN_RACK.x + 0.03, 0, GUN_RACK.z]} rotation={[0, Math.PI / 2, 0]}>
      {RACKED.map((gun, i) => <group key={gun} position={[(i - 1) * 0.82 + 0.2, 1.18, 0.02]} rotation={[0, Math.PI / 2, 0]} scale={1.25}><GunModel gun={gun} /></group>)}
      <Text raycast={nothing} font={FONTS.stencil} position={[0, 1.66, 0.02]} fontSize={0.17} color="#dcb84a" anchorX="center" anchorY="middle">{`ONE GUN, ${GUN_PRICE} DNA`}</Text>
      <Text raycast={nothing} font={FONTS.marker} position={[0.62, 1.5, 0.025]} rotation={[0, 0, 0.06]} fontSize={0.1} color="#e6dfcb" anchorX="center" anchorY="middle">you don't get to pick</Text>
      {RACKED.map((gun, i) => <group key={gun} position={[(i - 1) * 0.82, 0.9, 0.12]}>
        <Text raycast={nothing} position={[0, 0.03, 0]} fontSize={0.075} color="#d9d0b8" anchorX="center" anchorY="middle">{GUN_STATS[gun].name.toUpperCase()}</Text>
        <Text raycast={nothing} position={[0, -0.05, 0]} fontSize={0.05} color="#a9a797" anchorX="center" anchorY="middle">{`${GUN_STATS[gun].fire}s of fire, ${GUN_STATS[gun].cooldown}s to cool`}</Text>
      </group>)}
    </group>
    {/* Over the table of spare arms */}
    <Text raycast={nothing} position={[BENCH.x, 1.62, BENCH.z + 0.42]} rotation={[0, Math.PI, 0]} font={FONTS.stencil} fontSize={0.17} color="#dcb84a" anchorX="center" anchorY="middle">SPARE ARMS, FREE</Text>
    <Text raycast={nothing} position={[BENCH.x, 1.45, BENCH.z + 0.42]} rotation={[0, Math.PI, 0.02]} font={FONTS.marker} fontSize={0.1} color="#e6dfcb" anchorX="center" anchorY="middle">pull yours off first. they work on what's out there</Text>
    <Text raycast={nothing} position={[SAFE_DOOR.x, 2.8, SAFE_DOOR.z + 0.17]} font={FONTS.stencil} fontSize={0.16} color="#d2553a" anchorX="center" anchorY="middle">LEAVING SAFE ZONE</Text>
    <Text raycast={nothing} position={[SAFE_DOOR.x, 2.62, SAFE_DOOR.z + 0.17]} rotation={[0, 0, -0.02]} font={FONTS.marker} fontSize={0.11} color="#e6dfcb" anchorX="center" anchorY="middle">bold choice. no refunds</Text>
    <Text raycast={nothing} position={[SAFE_DOOR.x, 2.47, SAFE_DOOR.z + 0.17]} rotation={[0, 0, 0.015]} font={FONTS.marker} fontSize={0.09} color="#e6dfcb" anchorX="center" anchorY="middle">your friends can shoot you past here</Text>
    <Text raycast={nothing} position={[SAFE_DOOR.x, 2.8, SAFE_DOOR.z - 0.17]} rotation={[0, Math.PI, 0]} font={FONTS.stencil} fontSize={0.2} color="#dcb84a" anchorX="center" anchorY="middle">SAFE ZONE</Text>
    <mesh ref={glow} visible={false} raycast={nothing}><boxGeometry args={[LOCKER.width + 0.05, LOCKER.height + 0.05, LOCKER.depth + 0.05]} /><meshBasicMaterial color="#dcb84a" transparent opacity={0.32} side={BackSide} depthWrite={false} blending={AdditiveBlending} /></mesh>
    {/* Dark metal on every side but a slitted door */}
    <group ref={inside} visible={false}>
      <mesh position={[0, LOCKER.height / 2, LOCKER.depth / 2 - 0.03]} renderOrder={8} raycast={nothing}><planeGeometry args={[LOCKER.width, LOCKER.height]} /><meshBasicMaterial map={slits} transparent alphaTest={0.05} side={DoubleSide} fog={false} /></mesh>
      {[[0, LOCKER.height / 2, -LOCKER.depth / 2 + 0.01, 0, 0, LOCKER.width, LOCKER.height], [-LOCKER.width / 2 + 0.01, LOCKER.height / 2, 0, 0, Math.PI / 2, LOCKER.depth, LOCKER.height], [LOCKER.width / 2 - 0.01, LOCKER.height / 2, 0, 0, Math.PI / 2, LOCKER.depth, LOCKER.height], [0, LOCKER.height - 0.02, 0, Math.PI / 2, 0, LOCKER.width, LOCKER.depth], [0, 0.03, 0, Math.PI / 2, 0, LOCKER.width, LOCKER.depth]].map(([x, y, z, rx, ry, w, h], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[rx, ry, 0]} raycast={nothing}><planeGeometry args={[w, h]} /><meshBasicMaterial color={i === 4 ? '#050607' : '#0b0e11'} side={DoubleSide} fog={false} /></mesh>
      ))}
    </group>
    <mesh ref={flash} visible={false} raycast={nothing}><octahedronGeometry args={[0.075, 0]} /><meshBasicMaterial color="#ffe3a0" transparent opacity={0.9} depthWrite={false} blending={AdditiveBlending} toneMapped={false} fog={false} /></mesh>
  </group>
}

/** Covers for the whole view, and inside a headset the health display, which a page overlay cannot show there */
function VisorHud({ view }: { view: RefObject<{ red: number; black: number }> }) {
  const hud = useSyncExternalStore(cargoHud.subscribe, cargoHud.get, cargoHud.get)
  const root = useRef<Group>(null), panel = useRef<Group>(null), haze = useRef<Mesh>(null), dark = useRef<Mesh>(null), warning = useRef<Group>(null)
  const map = useMemo(hazeSheet, []), pain = useRef(0), wound = useRef(0), held = useRef(0), seen = useRef(hud.hurt)
  const [vr, setVr] = useState(false)
  useEffect(() => () => map.dispose(), [map])
  useFrame(({ camera, clock, gl }, delta) => {
    const node = root.current
    if (!node || !haze.current || !dark.current) return
    if (gl.xr.isPresenting !== vr) setVr(gl.xr.isPresenting)
    camera.getWorldPosition(node.position); camera.getWorldQuaternion(node.quaternion)
    if (hud.hurt !== seen.current) { if (hud.hurt > seen.current) pain.current = 1; seen.current = hud.hurt }
    pain.current = Math.max(0, pain.current - delta * 1.8)
    const critical = hud.health <= CRITICAL_HEALTH && !hud.dying
    // The page draws its own red edges on a flat screen; this one is for headsets and for the crush
    // Wounds creep in from the edges, and swell a little with every heartbeat
    const { redFrom, redMost } = FEEL.health, wounds = hud.dying || critical ? 0 : Math.max(0, 1 - cargoRun.health / Math.max(1, redFrom)) * redMost
    wound.current = MathUtils.damp(wound.current, wounds, 5, Math.min(delta, 0.05))
    // Caught: the edges close in and swell, slowly enough not to flash
    const { edge, pulse, pulseRate } = FEEL.grapple
    held.current = MathUtils.damp(held.current, hud.grip ? 1 : 0, 6, Math.min(delta, 0.05))
    const caught = held.current * (edge + pulse * (0.5 + 0.5 * Math.sin(clock.elapsedTime * pulseRate * Math.PI * 2)))
    const red = Math.max(Math.min(1, caught), view.current.red, wound.current * (0.78 + cargoRun.beat * 0.3), gl.xr.isPresenting ? Math.max(pain.current * 0.6, critical ? 0.78 + Math.sin(clock.elapsedTime * 5) * 0.16 : 0) : 0)
    haze.current.visible = red > 0.01; (haze.current.material as MeshBasicMaterial).opacity = red
    // Wide screens show more to the sides than a square covers
    const lens = camera as PerspectiveCamera
    haze.current.scale.set(gl.xr.isPresenting ? 0.86 : 0.6 * Math.tan(MathUtils.degToRad(lens.fov / 2)) * lens.aspect, gl.xr.isPresenting ? 0.86 : 0.6 * Math.tan(MathUtils.degToRad(lens.fov / 2)), 1)
    dark.current.visible = view.current.black > 0.01; (dark.current.material as MeshBasicMaterial).opacity = view.current.black
    if (panel.current) panel.current.visible = gl.xr.isPresenting && !hud.dying
    if (warning.current) warning.current.visible = critical && clock.elapsedTime % 0.7 < 0.42
  })
  const low = hud.health <= 30
  return <group ref={firstPersonOnly.ref}><group ref={root}>
    <mesh ref={haze} position={[0, 0, -0.3]} visible={false} renderOrder={9000} raycast={nothing} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={map} transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>
    <mesh ref={dark} position={[0, 0, -0.2]} visible={false} renderOrder={9500} raycast={nothing} frustumCulled={false}><planeGeometry args={[8, 8]} /><meshBasicMaterial color="#000000" transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>
    {vr && <group ref={panel} position={[0, -0.36, -1]}>
      <group position={[-0.02, 0, 0]}>
        <mesh renderOrder={9100} raycast={nothing}><planeGeometry args={[0.44, 0.05]} /><meshBasicMaterial color="#11130f" transparent opacity={0.75} depthTest={false} depthWrite={false} fog={false} /></mesh>
        <mesh renderOrder={9101} raycast={nothing} position={[-0.21 * (1 - hud.health / FULL_HEALTH), 0, 0.001]} scale={[Math.max(0.001, hud.health / FULL_HEALTH), 1, 1]}><planeGeometry args={[0.42, 0.03]} /><meshBasicMaterial color={low ? '#d2452d' : either('#b3262a', '#3f74d8')} transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>
        <Label y={0} size={0.028} color="#f1ead8">{`${hud.health} HP`}</Label>
      </group>
      {hud.gun && <>
        <mesh renderOrder={9101} raycast={nothing} position={[-0.02 - 0.21 * hud.gun.heat, -0.045, 0.001]} scale={[Math.max(0.001, 1 - hud.gun.heat), 1, 1]}><planeGeometry args={[0.42, 0.012]} /><meshBasicMaterial color={hud.gun.locked ? '#c8562c' : '#dcb84a'} transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>
        <Label y={-0.07} size={0.022} color="#dcb84a">{hud.gun.locked ? `TOO HOT. ${hud.gun.wait}s` : hud.gun.name.toUpperCase()}</Label>
      </>}
      {hud.grip && <group position={[0, 0.2, 0]}><HeadsetGrip grip={hud.grip} /></group>}
      {hud.prompt && !hud.grip && <group position={[0, 0.2, 0]}><HeadsetBadge prompt={hud.prompt} /></group>}
      <group ref={warning} visible={false}><Label y={0.5} size={0.052} color="#ff4a3d">WARNING: CRITICAL DAMAGE</Label></group>
    </group>}
  </group></group>
}
function Label({ y, size, color, children }: { y: number; size: number; color: string; children: string }) {
  return <VisorText x={-0.02} y={y} size={size} color={color}>{children}</VisorText>
}
