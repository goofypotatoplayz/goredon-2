import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import { Group, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, PointLight, Quaternion, Vector3 } from 'three'
import type { Object3D } from 'three'
import { toast } from 'sonner'
import { blood } from '@/lib/blood'
import { slain } from '@/lib/playerGore'
import { carts } from '@/lib/carts'
import { cargoHud, cargoRun, type Remains } from '@/lib/cargoRun'
import { UP } from '@/lib/nuthouse'
import { canSee, cargoFloor, ceilingAt, fleshDoor, inFlesh, isSafe, monsterNav } from '@/lib/cargoLayout'
import { duckMusic } from '@/lib/gameMusic'
import { from, Groaner, playAlertSound, playClangSound, playCreatureBreath, playCreatureDeath, playCreatureShriek, playFleshHitSound, playHurtSound, playMechanicalScream, playPlasticHitSound, playPlasticStepSound, playPowerDownSound, playServoSound, playSnarlSound, playStep, playStompSound, playCopiedVoice, playCrunchSound, playMimicSound, playStruggleSound, playSwipeSound, playTearSound, playThudSound, playWetStepSound } from '@/lib/gameSounds'
import { doorShut, DRESSED, SHED_AT, type Look } from '@/lib/mimic'
import { VOICE_RATE } from '@/lib/voiceCodec'
import { jolt } from '@/lib/cameraFeel'
import { buzz } from '@/lib/haptics'
import { FEEL } from '@/lib/tuning'
import { DEAD_SECONDS, EFFORT_FADE, LUNGE, MONSTER_KINDS, MONSTERS, MonsterPack, SNATCH_AT, wrap, type MonsterKind, type MonsterMode, type MonsterState, type Prey } from '@/lib/monster'
import { GripScene, STUNNED, TEARS, watchGrip, type GripPhase, type Hold } from '@/lib/monsterGrip'
import { ContactShadows } from '@/lib/contactShadow'
import { EYE_HEIGHT } from '@/lib/startHeight'
import { dress, fetchModel, useHoldModel } from '@/lib/holdModels'
import { MonsterRig } from '@/lib/monsterPose'
import { bodyLook, eyesOf, limbs } from '@/lib/limbs'
import type { Pose } from '@/lib/cutLimb'
import { dropSpoils, joints, NPC_LIMBS, robbed, tornOff } from '@/lib/limbWork'
import { isNut, type Victim } from '@/lib/whose'
import { BoneRagdoll } from '@/lib/boneRagdoll'
import { groundOf } from '@/lib/ground'
import { LastWound, Stumps, usePulledArm } from './PulledArm'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { CARGO_FOG } from './CargoShip'
import { Disguise, newStage, RAW, SkinShreds, StolenFace, wearing } from './Mimic'
import { BodyCosmetic } from './Wardrobe'
import { SurvivorMarks } from './Bones'
import { isBody } from '@/lib/cosmetics'
import { BloodySkin, createWounds, Strands, Stump } from './Gore'
import { OpenChest } from './Innards'
import { SyntheticGuts } from './SyntheticInterior'
import { gore } from '@/lib/fleshTone'

const spotUnder = new Vector3(), HOLD = groundOf('cargo'), out3 = new Vector3(), turned = new Quaternion(), NONE = 0.0004
const HOLDS = [0, 1, 2, 3] as const, ofTheHold = (kind: Victim): kind is MonsterKind => !isNut(kind)
/** Half way down each of them, and the end */
const BELOW = NPC_LIMBS.map(name => [name.replace('upperArm', 'foreArm').replace('thigh', 'shin'), name.replace('upperArm', 'hand').replace('thigh', 'foot')] as const)
/** Where a shoulder is on whoever the Mimic has got on, which is a good deal further down than its own */
const pretendShoulder = (s: MonsterState, i: number, out: Vector3) => out.set(i ? -0.22 : 0.22, EYE_HEIGHT - 0.36, 0).applyAxisAngle(UPWARDS, s.yaw).add(spotUnder.set(s.x, s.y, s.z)), UPWARDS = new Vector3(0, 1, 0)
/** One of them, where the rest of what it is doing has put it */
function measured({ root, kind, shown }: Body, i: number, was: Pose) {
  const top = root.getObjectByName(NPC_LIMBS[i]); if (!top) return false; top.scale.setScalar(1); top.updateWorldMatrix(true, true)
  for (const [n, name] of [NPC_LIMBS[i], ...BELOW[i]].entries()) { const bone = root.getObjectByName(name); if (!bone) return false; bone.matrixWorld.decompose(was.at[n], was.turn[n], spotUnder); if (!n) was.size = spotUnder.y }
  // Out of the sleeve of whoever it is being
  if (i < 2 && kind === 'mimic' && wearing(shown)) { pretendShoulder(shown, i, out3).sub(was.at[0]); for (const at of was.at) at.add(out3) } return true
}
/** Whatever has been had off it is not there. Whatever is being had off it is not either: ./PulledArm has it. Where each of the four of them is goes to whoever might want one. */
function missing({ kind, root, rig }: Body, s: MonsterState) {
  const ends = joints[kind] ??= NPC_LIMBS.map(() => ({ a: new Vector3(), b: new Vector3() })); rig.short = 0
  NPC_LIMBS.forEach((name, i) => {
    const bone = root.getObjectByName(name), far = root.getObjectByName(BELOW[i][1]); if (!bone?.parent || !far) return
    const seat = (bone.userData.seat ??= bone.position.clone()) as Vector3, gone = robbed.has(kind, s.life, i); bone.scale.setScalar(gone ? NONE : 1); if (gone && i > 1) rig.short++
    bone.position.copy(seat); bone.getWorldPosition(ends[i].a)
    // Nothing there, so it is which way the hole is facing instead
    if (gone) ends[i].b.set(i > 1 ? 0 : i ? -0.2 : 0.2, i > 1 ? -0.2 : -0.07, 0).applyQuaternion(bone.parent.getWorldQuaternion(turned)).add(ends[i].a); else far.getWorldPosition(ends[i].b)
    if (i < 2 && kind === 'mimic' && wearing(s)) { pretendShoulder(s, i, ends[i].a); if (!gone) ends[i].b.set(i ? -0.1 : 0.1, -0.55, 0.06).applyAxisAngle(UPWARDS, s.yaw).add(ends[i].a) }
  })
}
/** How far off the deck someone's feet are, going by where their head is */
/** Up the stairs, or most of the way: none of these can do stairs */
const overhead = (eyes: number) => eyes > UP * 0.5
const feetUnder = (x: number, y: number, z: number) => cargoFloor(spotUnder.set(x, Math.max(0, y - 0.6), z))
/** Everything that sets one apart from another besides how it moves. `none` is on purpose: the Mannequin only ever makes the sound of its feet. */
const none = (_volume: number) => {}
const TRAITS: Record<MonsterKind, { tag: number; /** Radius of the dark under one foot, and under all of it */ shadow: readonly [number, number]; step: (v: number) => void; struck: (v: number) => void; alert: (v: number) => void; charge: (v: number) => void; die: (v: number) => void; roam: (v: number) => void; /** Seconds between noises while it roams */ rest: readonly [number, number]; /** How much of a footstep comes through the floor: 1 shakes the deck */ weight: number; /** What the player is told afterwards */ end: readonly string[] }> = {
  robot: { tag: 2.65, shadow: [0.36, 0.95], step: playStompSound, struck: playClangSound, alert: playAlertSound, charge: v => playMechanicalScream(v * v * 0.5, 1), die: playPowerDownSound, roam: playServoSound, rest: [2.6, 5.6], weight: 1, end: ['The Robot crushed your skull', 'The Robot opened your head like a tin of peas', 'The Robot gave you a head massage. It was not licensed'] },
  creature: { tag: 2.6, shadow: [0.27, 0.72], step: playWetStepSound, struck: playFleshHitSound, alert: playCreatureShriek, charge: none, die: playCreatureDeath, roam: none, rest: [9, 9], weight: 0.45, end: ['The Creature stomped you flat', 'The Creature found your face with its foot', 'You are now technically a rug'] },
  mannequin: { tag: 2.15, shadow: [0.2, 0.55], step: playPlasticStepSound, struck: playPlasticHitSound, alert: none, charge: none, die: none, roam: none, rest: [9, 9], weight: 0.12, end: ['The Mannequin beat your head in', 'She used her head. Then she used yours', 'Dumped by a shop dummy'] },
  mimic: { tag: 2.75, shadow: [0.3, 0.8], step: playWetStepSound, struck: playFleshHitSound, alert: playSnarlSound, charge: v => playCreatureShriek(v * 0.8), die: playCreatureDeath, roam: v => playSnarlSound(v * 0.6), rest: [6, 13], weight: 0.5, end: ['The Mimic is wearing you now. It suits it', 'You followed a stranger into the FLESH ROOM. There was a sign', 'Skinned, worn and eaten, in that order', 'You have been replaced. Nobody has noticed'] },
}
const MIMIC = MONSTER_KINDS.indexOf('mimic')
/** Twice as far as anybody could mistake for the person standing next to them */
const FAR_OFF = 13
export const WOKE_UP = ['You wake up behind the gate. Everything you carried is still on you.', 'New body, same you. Your things came with it. Please return the old one to Jerry.', 'You wake up behind the gate with all your things and a much better idea of what not to do.', 'Good news: you kept everything. Bad news: everything else.']
const TORE_LOOSE = ['You tore loose. Run.', 'You got away. Some of your paint did not.', 'Loose! It has kept a bit of you as a souvenir. Run.', 'Free. That will leave a mark. It did leave a mark.']
export const anyOf = (lines: readonly string[]) => lines[Math.floor(Math.random() * lines.length)]

/** Everything about somebody that can be stolen */
const lookOf = (p: NetworkPlayer): Look => ({ id: p.id, name: p.username, color: p.color, cosmetic: p.cosmetic, outfit: p.outfit ?? 'none', plushie: !!p.plushie, glow: p.neonGlow ?? 0, gear: p.gear })
interface Fallen extends Remains { key: string }
interface CargoMonstersProps {
  active: boolean
  playSpace: RefObject<Group | null>
  screenCamera: RefObject<PerspectiveCamera | null>
  /** Covers the view: red from the edges, or black */
  setView: (red: number, black: number) => void
  onCaught: () => void
  /** Back in control: where they broke free, or in the safe zone if they did not */
  onReleased: (at?: { x: number; z: number }) => void
  /** DNA for whoever finished one off */
  onKill: (reward: number, name: string) => void
}
/** What this game remembers of one monster between frames */
interface Body {
  kind: MonsterKind
  root: Object3D
  rig: MonsterRig
  shown: MonsterState
  mode: MonsterMode
  life: number
  time: number
  health: number
  hitAt: number
  /** The last time it caught this player that has been dealt with */
  grabs: number
  told: number
  noise: number
  swiped: boolean
  /** Where its latest victim was, for watching it from outside */
  hold: Hold | null
  eyes: Vector3
  dropped: boolean
  paid: string
  /** Eases it from where it was staged back to where it really is */
  slip: Vector3
  /** Seconds until the next breath */
  breath: number
  /** Its height last frame, and how fast that is changing */
  y: number
  climbing: number
  /** The Creature's voice, which goes wherever it goes */
  groan: Groaner | null
  /** What is left of it, once there is nothing holding it up, and whether it has been heard to land */
  rag: BoneRagdoll | null; landed: boolean
}

/** Everything that hunts on the cargo ship. One player's game decides what they do; everyone draws them for themselves. */
export function CargoMonsters({ active, playSpace, screenCamera, setView, onCaught, onReleased, onKill }: CargoMonstersProps) {
  // All of them sent for at once, and then waited for one by one. There are always the same four, in the same order.
  MONSTER_KINDS.forEach(fetchModel); const robot = useHoldModel('robot'), creature = useHoldModel('creature'), mannequin = useHoldModel('mannequin'), mimic = useHoldModel('mimic'), scenes = useMemo(() => [robot, creature, mannequin, mimic], [robot, creature, mannequin, mimic])
  const roots = useRef<Array<Group | null>>([]), bars = useRef<Array<Group | null>>([]), fills = useRef<Array<Mesh | null>>([]), glare = useRef<PointLight>(null)
  const shadows = useMemo(() => MONSTER_KINDS.map(kind => new ContactShadows(2, ...TRAITS[kind].shadow)), [])
  useEffect(() => () => shadows.forEach(shadow => shadow.dispose()), [shadows])
  const live = useRef<{ pack: MonsterPack; bodies: Body[]; keeping: boolean; shared: number; stamp: string } | null>(null)
  /** What has hold of this player, if anything */
  const grip = useRef<{ kind: MonsterKind; scene: GripScene; effort: number; /** It has already had something off them */ tore: number; phase: GripPhase } | null>(null)
  const [fallen, setFallen] = useState<Fallen[]>([])
  const v = useMemo(() => ({ head: new Vector3(), look: new Vector3(), at: new Vector3(), turn: new Quaternion() }), [])
  const skull = useMemo(() => scenes[0].getObjectByName('head')!, [scenes])
  const stage = useRef(newStage()), chatter = useRef({ next: 4, until: 0, stride: 0, x: 0, z: 0, told: 0 })
  const release = useRef(onReleased), squeezed = useRef(0)
  useEffect(() => { release.current = onReleased })

  useEffect(() => {
    scenes.forEach((scene, i) => dress(MONSTER_KINDS[i], scene))
  }, [scenes])

  useEffect(() => {
    const models = roots.current
    if (MONSTER_KINDS.some((_, i) => !models[i])) return
    const nav = monsterNav()
    // Join whatever is already going on
    const heard = vrMultiplayer.sharedMonsters, states = heard && Date.now() - heard.heard < 5000 ? heard.states.map(s => ({ ...s })) : MonsterPack.fresh(nav, Math.random)
    const bodies = states.map((shown, i): Body => ({
      kind: shown.kind, root: models[i]!, rig: new MonsterRig(models[i]!, scenes[i], shown.kind), shown, mode: shown.mode, life: shown.life, time: shown.time, health: shown.health,
      hitAt: -1e9, grabs: shown.grabs, told: 0, noise: 1 + Math.random() * 3, swiped: false, hold: null, eyes: new Vector3(), dropped: shown.mode === 'crush', paid: '', slip: new Vector3(), breath: 0, y: shown.y, climbing: 0, rag: null, landed: false, groan: shown.kind === 'creature' ? new Groaner() : null,
    }))
    const pack = new MonsterPack(states.map(s => ({ ...s })), nav)
    live.current = { pack, bodies, keeping: false, shared: 0, stamp: '' }
    vrMultiplayer.arriveAtMonster()
    const trusted = (from: string) => vrMultiplayer.players.get(from)?.map === 'cargo' && !vrMultiplayer.blocked.has(from)
    vrMultiplayer.onMonsterNews = (from, news) => {
      if (!live.current?.keeping || !trusted(from)) return
      if ('noise' in news) pack.brains.forEach(brain => brain.hear(news.noise, news.noise.carries))
      else if ('hits' in news) { const it = pack.of(news.kind); it?.hit(from, news.hits, news); if (news.cold) it?.chill(); if (news.shove) it?.shove(news, news.shove) }
      else if (news.ended === 'died') pack.of(news.kind)?.finish(from)
      else pack.of(news.kind)?.shakenOff(from)
    }
    cargoRun.leaveBody = (whose, body) => setFallen(all => [...all.slice(-2), { ...body, key: `${whose}-${Date.now()}` }])
    cargoRun.hitMonster = (kind, hits, x, z, also) => {
      const mimic = cargoRun.monsters.find(m => m.kind === 'mimic')
      if (kind === 'mimic' && mimic && inFlesh(mimic.x, mimic.z) && Date.now() - chatter.current.told > 6000) { chatter.current.told = Date.now(); toast('The room heals it. Bullets do nothing in here.', { description: 'You should have shot your friend in the hallway.' }) }
      if (live.current?.keeping) pack.of(kind)?.hit(vrMultiplayer.localId, hits, { x, z }); else vrMultiplayer.tellMonster({ kind, hits, x, z, ...also })
      if (live.current?.keeping) { if (also?.cold) pack.of(kind)?.chill(); if (also?.shove) pack.of(kind)?.shove({ x, z }, also.shove) }
    }
    cargoRun.makeNoise = (x, z, carries) => { if (live.current?.keeping) pack.brains.forEach(brain => brain.hear({ x, z }, carries)); else vrMultiplayer.tellMonster({ noise: { x, z, carries } }) }
    for (const body of bodies) body.rig.onStep = () => {
      const { x, y, z } = body.root.position, away = Math.hypot(x - v.head.x, z - v.head.z), { step, weight } = TRAITS[body.kind]
      from({ x, y: y + 0.1, z, muffled: !canSee(v.head, { x, z }) }, () => step(Math.max(0, 1 - away / 26) ** 2 * body.rig.stepLoudness))
      // Close enough to come through the deck and into the hands
      const felt = Math.max(0, 1 - away / 8) * weight * body.rig.stepLoudness
      if (felt > 0.05) { jolt(felt * 0.4); buzz('both', FEEL.haptics.monsterStep * felt, 45) }
    }
    ;(window as unknown as { __monsters?: unknown }).__monsters = live.current
    return () => {
      vrMultiplayer.onMonsterNews = null; vrMultiplayer.slain.clear(); cargoRun.leaveBody = () => {}
      cargoRun.hitMonster = () => {}; cargoRun.makeNoise = () => {}; cargoRun.monsters = []; fleshDoor.gone = true
      bodies.forEach(body => { body.groan?.stop(); body.rag?.restore(); for (const name of NPC_LIMBS) { const b = body.root.getObjectByName(name); if (b) { b.scale.setScalar(1); if (b.userData.seat) b.position.copy(b.userData.seat) } } joints[body.kind] = undefined })
      if (grip.current) { grip.current.scene.finish(); grip.current = null; cargoRun.hold = null; cargoRun.dying = false; release.current() }
      live.current = null
    }
  }, [scenes, v])

  const playMimicFrom = (s: MonsterState, near: number) => { let seconds = 0; from({ x: s.x, y: s.y + 0.85, z: s.z, muffled: !canSee(v.head, s) }, () => { seconds = playMimicSound(s.says ?? 0, Math.max(0.3, near)) }); return seconds }
  /** Its feet, which sound like anybody's, and every so often something its owner said earlier, when that owner is not here to hear it */
  const pretendAloud = (s: MonsterState, skin: Look, dt: number, near: number, clock: number) => {
    const c = chatter.current, moved = Math.hypot(s.x - c.x, s.z - c.z)
    c.x = s.x; c.z = s.z; if (moved < 1) c.stride += moved
    if (c.stride > 0.72) { c.stride = 0; from({ x: s.x, y: s.y + 0.1, z: s.z, muffled: !canSee(v.head, s) }, () => playStep(inFlesh(s.x, s.z) ? 'wet' : 'deck', near ** 2 * 0.7)) }
    if ((c.next -= dt) > 0 || clock < c.until) return
    c.next = 6 + Math.random() * 9
    const owner = skin.id ? vrMultiplayer.players.get(skin.id) : undefined
    if (!owner || skin.id === vrMultiplayer.localId || near <= 0.05) return
    const away = owner.map === 'cargo' ? Math.hypot(owner.head.position[0] - v.head.x, owner.head.position[2] - v.head.z) : Infinity, words = away > FAR_OFF ? vrMultiplayer.recallVoice(skin.id) : null
    if (!words) return
    c.until = clock + words.length / VOICE_RATE / 0.93 * 1000
    from({ x: s.x, y: s.y + 0.85, z: s.z, muffled: !canSee(v.head, s) }, () => playCopiedVoice(words, VOICE_RATE, Math.max(0.12, near)))
  }

  /** Tells whoever runs the monsters how being caught ended */
  const conclude = (kind: MonsterKind, ended: 'died' | 'freed') => {
    // Nobody dies alone, if they came by cart
    if (ended === 'died') carts.wreck(); else carts.last = null
    const now = live.current, me = vrMultiplayer.localId
    if (!now?.keeping) { vrMultiplayer.tellMonster({ kind, ended }); return }
    if (ended === 'died') now.pack.of(kind)?.finish(me); else now.pack.of(kind)?.shakenOff(me)
  }

  const pulled = usePulledArm(ofTheHold), bodyOf = (kind: Victim) => live.current?.bodies.find(b => b.kind === kind), lifeOf = (kind: Victim) => bodyOf(kind)?.shown.life ?? -1
  useFrame(({ camera, gl }, delta) => {
    const now = live.current
    if (!now) return
    const { pack, bodies } = now, me = vrMultiplayer.localId, clock = Date.now(), dt = Math.min(delta, 0.05)
    eyesOf(camera, v.head)

    // ---- Decide, or follow whoever is deciding
    const keeping = vrMultiplayer.monsterKeeper(clock) === me
    if (keeping) {
      if (!now.keeping) pack.brains.forEach((brain, i) => brain.adopt({ ...bodies[i].shown }))
      const people: Prey[] = []
      if (active) people.push({ id: me, x: v.head.x, z: v.head.z, y: feetUnder(v.head.x, v.head.y, v.head.z), hidden: cargoRun.locker >= 0 || overhead(v.head.y), down: cargoRun.dying, held: !!grip.current, spared: carts.outrun() })
      vrMultiplayer.players.forEach(p => {
        if (p.id !== me && p.map === 'cargo' && !vrMultiplayer.blocked.has(p.id)) people.push({ id: p.id, x: p.head.position[0], z: p.head.position[2], y: feetUnder(...p.head.position), hidden: p.hidden || overhead(p.head.position[1]), down: p.down, held: !!p.hold, spared: carts.safe(p) })
      })
      pack.looks = [...vrMultiplayer.players.values()].filter(p => !vrMultiplayer.blocked.has(p.id)).map(lookOf)
      pack.update(dt, people)
      pack.states.forEach((state, i) => { bodies[i].shown = { ...state } })
      // Anything worth acting on is told at once, the rest eleven times a second
      const stamp = pack.states.map(s => `${s.mode}${s.grabs},${s.health},${s.life}`).join()
      if (clock - now.shared > 90 || stamp !== now.stamp) { now.shared = clock; now.stamp = stamp; vrMultiplayer.shareMonsters(pack.states) }
    } else if (vrMultiplayer.sharedMonsters) {
      const { states, heard } = vrMultiplayer.sharedMonsters, follow = 1 - Math.exp(-12 * dt)
      states.forEach((state, i) => {
        const s = bodies[i].shown, far = Math.hypot(state.x - s.x, state.z - s.z) > 3
        let time = state.time + (clock - heard) / 1000
        // Packets arrive unevenly; nothing may play twice because one was late
        if (state.mode === s.mode && state.life === s.life && time < s.time && s.time - time < 0.5) time = s.time
        bodies[i].shown = { ...state, time, x: far ? state.x : MathUtils.lerp(s.x, state.x, follow), z: far ? state.z : MathUtils.lerp(s.z, state.z, follow), y: far ? state.y : MathUtils.lerp(s.y, state.y, follow), yaw: s.yaw + wrap(state.yaw - s.yaw) * follow }
      })
    }
    now.keeping = keeping
    cargoRun.monsters = bodies.map(body => body.shown)
    fleshDoor.gone = !doorShut(bodies[MIMIC].shown, MONSTERS.mimic.burst)
    vrMultiplayer.slain.clear()

    // ---- Has one of them caught this player, or had them taken out of its hands?
    for (const body of bodies) {
      const { shown: s, kind } = body, mine = s.mode === 'grapple' && s.target === me
      if (mine && s.grabs !== body.grabs) {
        body.grabs = s.grabs; body.told = clock
        // Whoever made it into a locker in time is safe there, whatever another player's game thought it saw
        if (active && !grip.current && !cargoRun.dying && playSpace.current && cargoRun.locker < 0 && !overhead(v.head.y) && !isSafe(v.head.x, v.head.z) && !carts.outrun()) {
          carts.snatched(); const headless = !!limbs.head
          const up = feetUnder(v.head.x, v.head.y, v.head.z) > 0.35
          cargoRun.struggles = 0; cargoRun.flash(); playHurtSound()
          cargoHud.set({ prompt: null }); toast.dismiss() // Nothing should cover this
          onCaught()
          const scene = new GripScene({ kind, root: body.root, rig: body.rig, playSpace: playSpace.current, view: camera, screenCamera: gl.xr.isPresenting ? null : screenCamera.current, setView, from: up ? monsterNav().snap(v.head) : undefined })
          grip.current = { kind, scene, effort: 0, tore: 0, phase: scene.phase }; cargoRun.hold = scene.hold
          // Nothing to mash. It was over when the door shut, or when they came without a head to do any of it with.
          if (MONSTERS[kind].final || headless) { cargoRun.health = 0; cargoRun.dying = true; scene.end('crush'); conclude(kind, 'died'); cargoHud.set({ health: 0 }) }
          buzz('both', FEEL.haptics.caught, 250)
        } else conclude(kind, 'freed')
      } else if (mine && !grip.current && clock - body.told > 1000) { body.told = clock; conclude(kind, 'freed') } // It has not heard yet
      else if (!mine) body.grabs = s.grabs
      if (grip.current?.kind === kind && !mine && clock - body.told > 400) grip.current.scene.dropped() // Killed, or called away
    }

    // ---- The struggle, from inside
    const held = grip.current
    if (held) {
      const { kind, scene } = held, spec = MONSTERS[kind], body = bodies.find(b => b.kind === kind)!
      // It has an arm of theirs while it is about it, and the other if they are still there. Being dead does not stop it either.
      if (held.phase !== scene.phase) { held.phase = scene.phase; held.tore = 0 }
      if (scene.time > (TEARS[kind][scene.phase][held.tore] ?? Infinity)) {
        held.tore++; const turn = bodyLook(camera, new Quaternion()), towards = new Vector3(body.root.position.x - v.head.x, 0, body.root.position.z - v.head.z).normalize(), side = tornOff(v.head, turn, towards)
        if (side !== null) { cargoRun.flash(); playHurtSound(); jolt(0.8); buzz(side ? 'right' : 'left', 1, 420); if (scene.phase === 'grapple') toast(held.tore > 1 ? 'That was the other one.' : 'It has had an arm off you.', { description: 'It is on the floor somewhere. Get loose first.', duration: 2600 }) }
      }
      if (scene.phase === 'grapple') {
        // Its grip tightens in uneven waves
        if ((squeezed.current -= dt) <= 0) { squeezed.current = 0.35 + Math.random() * 0.3; buzz('both', FEEL.haptics.squeeze * (0.7 + Math.random() * 0.6), 130) }
        const presses = cargoRun.struggles
        if (presses) { scene.struggle(); playStruggleSound() }
        held.effort = Math.min(1, Math.max(0, held.effort - EFFORT_FADE * dt) + presses / spec.presses)
        if (held.effort >= 1) { scene.end('free'); buzz('both', FEEL.haptics.caught, 120); conclude(kind, 'freed') }
        else if (cargoRun.drain(spec.drain * dt)) { cargoRun.dying = true; scene.end('crush'); buzz('both', FEEL.haptics.caught, 500); conclude(kind, 'died') }
      }
      cargoRun.struggles = 0
      const { phase } = scene
      cargoHud.set({ dying: cargoRun.dying, grip: phase === 'grapple' ? { name: spec.name, effort: Math.round(held.effort * 50) / 50 } : null })
      if (scene.update(delta, held.effort) || !active) {
        if (!active && phase === 'grapple') conclude(kind, 'freed')
        scene.finish(); grip.current = null; cargoRun.hold = null
        setView(0, 0); cargoHud.set({ grip: null })
        if (cargoRun.dying) {
          // Their old body stays where it fell. It is still there when they come back for another go.
          const self = vrMultiplayer.players.get(me), { x, z, yaw } = scene.hold, lying = kind !== 'robot' && kind !== 'mimic', off = lying ? 0.12 : 0
          if (self && active) { const left: Fallen = { key: `me-${clock}`, color: kind === 'mimic' ? RAW : self.color, outfit: kind === 'mimic' ? 'none' : self.outfit ?? 'none', lying, x: x + Math.sin(yaw) * off, y: lying ? 0.24 : 0.6, z: z + Math.cos(yaw) * off, yaw }; setFallen(all => [...all.slice(-2), left]) }
          cargoRun.begin(); release.current()
          if (active) toast(anyOf(TRAITS[kind].end), { description: anyOf(WOKE_UP) })
        } else {
          release.current(scene.hold)
          if (active) {
            // Nobody gets away clean
            cargoRun.scratch(); playTearSound(0.4)
            const at = new Vector3(v.head.x, 0.7, v.head.z), away = new Vector3(Math.sin(scene.hold.yaw), 0.5, Math.cos(scene.hold.yaw))
            blood.spray(at, away, { count: 34, speed: 2.2, size: 0.013 }); blood.pool(at, 0.24)
            toast(anyOf(TORE_LOOSE))
          }
        }
      }
      // It really is where it was just seen, so bullets land on it and it sets off from there
      const { x, z } = body.root.position, yaw = body.root.rotation.y
      Object.assign(body.shown, { x, z, yaw, y: 0 }); if (keeping) Object.assign(pack.of(kind)!.state, { x, z, yaw, y: 0 })
      body.slip.set(0, 0, 0)
    }

    // ---- Everything everybody sees and hears
    stage.current.peel = null
    for (const [i, body] of bodies.entries()) {
      const { shown: s, kind, root, rig } = body, traits = TRAITS[kind], fresh = s.life !== body.life, started = fresh || s.mode !== body.mode, was = body.mode
      const before = started ? s.time < 0.5 ? -0.01 : s.time : body.time, near = Math.max(0, 1 - Math.hypot(v.head.x - s.x, v.head.z - s.z) / 26)
      /** Everything it does is heard from where it stands, and through the walls if there are any */
      const out = (y: number, sound: () => void) => from({ x: s.x, y: s.y + y, z: s.z, muffled: !canSee(v.head, s) }, sound)
      if (fresh) { rig.jump(); body.slip.set(0, 0, 0); body.health = s.health; body.hitAt = -1e9; body.noise = 0 }
      const skin = kind === 'mimic' ? wearing(s) : null
      if (s.health < body.health) { const hard = Math.min(1, (body.health - s.health) / 24); blood.burst(v.at.set(s.x, s.y + 1.15, s.z), Math.round(12 + hard * 34), 2.6 + hard, 0.017); if (Math.random() < 0.3 + hard) blood.gibs(v.at, Math.ceil(hard * 4), 2.4); if (Math.random() < 0.5) blood.pool(v.at, 0.12 + hard * 0.2); body.hitAt = clock; out(1.3, () => traits.struck(Math.max(0.15, near))) }
      body.health = s.health
      if (body.rag && s.mode !== 'dead') { body.rag.restore(); body.rag = null; rig.jump() }
      missing(body, s)
      if (started) {
        if (s.mode === 'dead') {
          out(1.2, () => traits.die(Math.max(0.25, near))); slain(v.at.set(s.x, s.y + 1.3, s.z), new Vector3(s.x - v.head.x, 1.2, s.z - v.head.z).normalize()); jolt(0.5 * near)
          const receipt = `${s.life}:${s.max}:${s.reward}`
          if (s.target === me && body.paid !== receipt && s.time < 5) { body.paid = receipt; dropSpoils(kind, s.life, new Vector3(s.x, s.y + 1.1, s.z)); onKill(s.reward, MONSTERS[kind].name) }
        }
        if (kind === 'mimic' && s.mode === 'greet') { const seconds = vrMultiplayer.inPrivate ? playMimicFrom(s, near) : 0; chatter.current.until = clock + seconds * 1000; chatter.current.next = Math.max(chatter.current.next, 9) }
        if (s.mode === 'alert') out(1.8, () => traits.alert(Math.max(0.12, near)))
        if (s.mode === 'chase' && was === 'alert') out(1.8, () => traits.charge(near))
        if (s.mode !== 'crush') { body.dropped = false; if (s.mode !== 'stunned') body.hold = null }
        if (s.mode === 'crush' && s.target !== me) duckMusic(0.15, 4500)
        root.scale.setScalar(1); body.swiped = false; body.noise = Math.min(body.noise, 1.5)
      }
      // Out it comes
      if (kind === 'mimic' && s.mode === 'reveal' && !skin && wearing(stage.current.state)) {
        const { current } = stage, look = current.state?.skin
        current.shed++; current.shedAt.set(s.x, s.y, s.z); current.shedColor = look?.color ?? current.shedColor; rig.jump()
        v.at.set(s.x, s.y + 0.75, s.z); blood.burst(v.at, 260, 4.6, 0.02); blood.gibs(v.at, 34, 3.2)
        for (const organ of ['heart', 'lung', 'lung', 'liver', 'kidney', 'brain', 'eye', 'eye', 'rib', 'rib', 'rib', 'tooth', 'tooth'] as const) blood.organ(v.at, organ, 2.6)
        blood.pool(v.at, 1); blood.pool(v.at, 0.7); jolt(0.9 * near); buzz('both', FEEL.haptics.caught * near, 180)
        out(0.8, () => { playTearSound(Math.max(0.25, near)); playCrunchSound(Math.max(0.2, near)) }); out(1.6, () => playCreatureShriek(Math.max(0.2, near)))
      }
      body.mode = s.mode; body.life = s.life; body.time = s.time

      const label = bars.current[i], fill = fills.current[i], staged = grip.current?.kind === kind
      if (label && fill) {
        label.visible = !grip.current && !skin && s.mode !== 'dead' && clock - body.hitAt < 5000
        label.position.set(root.position.x, root.position.y + traits.tag, root.position.z); label.quaternion.copy(camera.getWorldQuaternion(v.turn))
        const left = Math.max(0.001, s.health / s.max)
        fill.scale.x = left; fill.position.x = -0.55 * (1 - left)
      }
      // Past the fog there is nothing to see
      root.visible = !skin && (staged || Math.hypot(root.position.x - v.head.x, root.position.z - v.head.z) < CARGO_FOG.far + 2)
      // The Creature mutters to itself all over the ship. In its hands there are other things to listen to.
      body.groan?.update(dt, { x: s.x, y: s.y + 1.8, z: s.z, muffled: !canSee(v.head, s) }, 0.95 * Math.max(0, 1 - Math.hypot(v.head.x - s.x, v.head.z - s.z) / 40) ** 1.5, s.mode === 'dead' || !!grip.current)
      if (kind === 'mimic') {
        const act = stage.current
        act.state = s; rig.face(act.face); act.hands = rig.hands
        const prey = s.target === me ? v.head : null, other = s.target && !prey ? vrMultiplayer.players.get(s.target)?.head.position : undefined
        act.gaze = prey ?? (other ? (act.gaze ?? new Vector3()).set(...other) : null); if (!prey && !other && s.look) act.gaze = new Vector3(s.look.x, 0.8, s.look.z)
        act.talk = clock < chatter.current.until ? 0.35 + Math.abs(Math.sin(clock * 0.011) * Math.sin(clock * 0.0173)) * 0.65 : 0
        if (skin && s.mode !== 'reveal') pretendAloud(s, skin, dt, near, clock)
        if (staged && grip.current!.scene.phase === 'crush' && grip.current!.scene.time < MONSTERS.mimic.burst + DRESSED) { const self = vrMultiplayer.players.get(me); if (self) act.peel = { t: grip.current!.scene.time, look: lookOf(self), eyes: v.head, yaw: grip.current!.scene.hold.yaw } }
      }
      if (staged) continue

      // ---- Somebody else in its hands
      const victim = (s.mode === 'grapple' || s.mode === 'crush') && s.target && s.target !== me ? vrMultiplayer.players.get(s.target) : undefined
      if (victim && !body.dropped && victim.hold) { body.hold = victim.hold; body.eyes.set(...victim.head.position) }
      const { burst } = MONSTERS[kind]
      if (victim && body.hold && (s.mode === 'grapple' || s.time < burst + 1.6)) {
        const phase = s.mode === 'crush' ? 'crush' : 'grapple'
        root.rotation.order = 'YXZ'
        watchGrip({ root, rig }, kind, phase, body.hold, body.eyes, s.time, before, Math.max(0.3, near), dt)
        if (kind === 'mimic' && phase === 'crush' && !skin) stage.current.peel = { t: s.time, look: lookOf(victim), eyes: body.eyes, yaw: body.hold.yaw }
        if (phase === 'crush' && s.time >= burst) {
          vrMultiplayer.slain.add(victim.id)
          if (!body.dropped) {
            body.dropped = true
            const lying = kind !== 'robot' && kind !== 'mimic', { yaw } = body.hold
            const left: Fallen = { key: `${victim.id}-${clock}`, color: kind === 'mimic' ? RAW : victim.color, outfit: kind === 'mimic' ? 'none' : victim.outfit ?? 'none', lying, x: body.eyes.x + (lying ? Math.sin(yaw) * 0.72 : 0), y: lying ? 0.24 : body.eyes.y - 0.72, z: body.eyes.z + (lying ? Math.cos(yaw) * 0.72 : 0), yaw }
            setFallen(all => [...all.slice(-2), left])
          }
        }
        if (keeping) Object.assign(pack.of(kind)!.state, { x: root.position.x, z: root.position.z, yaw: root.rotation.y })
        body.slip.set(root.position.x - s.x, 0, root.position.z - s.z)
        continue
      }

      // ---- Everyday movement
      body.slip.multiplyScalar(Math.exp(-3.5 * dt))
      root.rotation.set(0, s.yaw, 0, 'YXZ'); root.position.set(s.x + body.slip.x, s.y, s.z + body.slip.z)
      // How fast it is going up or down decides whether it climbs, drops or stands
      const rising = started || dt <= 0 ? 0 : (s.y - body.y) / dt
      if (body.y - s.y < 0.01 && body.climbing < -1.5) { out(0.1, () => { traits.step(Math.max(0, near) ** 2 * 1.3); playThudSound(near * near * 0.8) }); jolt(near * near * traits.weight) } // Landed
      body.climbing = MathUtils.damp(body.climbing, MathUtils.clamp(rising, -4, 4), 14, dt); body.y = s.y
      if (s.mode === 'dead') {
        // There is nothing holding it up any more. It goes whichever way it was hit, and a good while later the floor has the rest of it.
        const sink = MathUtils.smoothstep(s.time, DEAD_SECONDS - 5, DEAD_SECONDS - 1); rig.lookAt = null
        if (!body.rag) {
          const by = s.target === me ? v.head : s.target ? v.at.set(...(vrMultiplayer.players.get(s.target)?.head.position ?? [s.x + Math.sin(s.yaw), 1, s.z + Math.cos(s.yaw)])) : v.at.set(s.x + Math.sin(s.yaw), 1, s.z + Math.cos(s.yaw)), away = new Vector3(s.x - by.x, 0, s.z - by.z).normalize()
          rig.update(dt, { lean: 0.3 }, 9); body.rag = new BoneRagdoll(root, away.multiplyScalar(kind === 'robot' ? 1.9 : 3.1).setY(kind === 'robot' ? 0.6 : 1.5), new Vector3(s.x, s.y + 1.45, s.z)); body.landed = false
        }
        body.rag.step(dt, HOLD); body.rag.pose(sink * 1.2)
        if (!body.landed && body.rag.thud > 1.6) { body.landed = true; out(0.3, () => { playThudSound(Math.max(0.2, near)); if (kind === 'robot') playClangSound(near * 0.7); else playFleshHitSound(near * 0.6) }); jolt(near * near * 0.5); blood.pool(v.at.copy(body.rag.at[1]).setY(s.y), 0.8) }
        continue
      }
      root.scale.setScalar(1)
      if (skin) continue // Everything there is to see of it is somebody else
      if (s.look) {
        // Follows the real player when this game knows where they are, not the last place it was told
        const seen = s.target === me ? v.head : s.target ? v.at.set(...(vrMultiplayer.players.get(s.target)?.head.position ?? [s.look.x, 0.85, s.look.z])) : null
        rig.lookAt = (rig.lookAt ?? new Vector3()).copy(seen && Math.hypot(seen.x - s.look.x, seen.z - s.look.z) < 1.5 ? seen : v.look.set(s.look.x, 0.85, s.look.z))
      } else rig.lookAt = null
      const lunge = s.mode === 'lunge', caught = s.mode === 'grapple' || s.mode === 'crush'
      if (lunge && !body.swiped && s.time > SNATCH_AT * 0.5) { body.swiped = true; out(1.4, () => playSwipeSound(near)) }
      if (s.mode === 'reveal') {
        // Out of the rags in a knot, up far too tall, and down again to its own size
        const t = s.time - SHED_AT, knot = 1 - MathUtils.smoothstep(t, 0.1, 1.9), tall = MathUtils.lerp(0.42, 1, MathUtils.smoothstep(t, 0, 0.9)) + Math.sin(MathUtils.clamp((t - 0.35) / 1.5, 0, 1) * Math.PI) * 0.34
        rig.update(dt, { shake: 0.5 + knot * 0.5, kneel: knot * 0.7, lean: 0.2 + knot * 0.6, windup: MathUtils.smoothstep(t, 1.5, 1.9) * (1 - MathUtils.smoothstep(t, 2.05, 2.3)) }, 14)
        root.scale.set(MathUtils.lerp(0.5, 1, 1 - knot) + Math.sin(t * 21) * 0.07 * knot, tall, MathUtils.lerp(0.5, 1, 1 - knot) - Math.sin(t * 21) * 0.07 * knot)
        rig.contort(knot, t)
        if (Math.floor(t * 5) !== Math.floor((before - SHED_AT) * 5) && knot > 0.05) out(1, () => (Math.random() < 0.5 ? playCrunchSound(near * 0.5) : playTearSound(near * 0.45)))
        continue
      }
      body.noise -= dt
      if (body.noise <= 0 && !lunge && !caught) { const [least, most] = traits.rest; body.noise = least + Math.random() * (most - least); const loud = kind === 'creature' ? Math.max(0, 1 - Math.hypot(v.head.x - s.x, v.head.z - s.z) / 42) ** 1.4 : near; out(1.8, () => traits.roam(loud)) }
      // Near enough to hear it breathe. Only the Creature has lungs.
      if (kind === 'creature' && near > 0.6 && !caught && (body.breath -= dt) <= 0) { body.breath = 1.5 + Math.random() * 0.9; out(1.8, () => playCreatureBreath((near - 0.6) * 1.8)) }
      const throwing = lunge ? MathUtils.smoothstep(s.time, SNATCH_AT * 0.45, SNATCH_AT) * (1 - MathUtils.smoothstep(s.time, LUNGE - 0.35, LUNGE)) : caught ? 1 : 0
      rig.update(dt, s.mode === 'stunned' ? STUNNED : {
        hunt: s.mode === 'chase' ? 1 : lunge || caught ? 0.6 : s.mode === 'search' ? 0.35 : 0,
        windup: lunge ? 1 - MathUtils.smoothstep(s.time, SNATCH_AT * 0.4, SNATCH_AT * 0.7) : 0, strike: throwing,
        ...(throwing && { lean: 0.1 + throwing * 0.45 }), shake: s.mode === 'alert' ? 0.12 : 0,
        climb: MathUtils.clamp((body.climbing - 0.1) * 2.5, 0, 1), fall: MathUtils.clamp((-body.climbing - 0.6) * 0.8, 0, 1), stoop: s.y > 0.4 ? MathUtils.clamp(1 - (ceilingAt(s.x, s.z) - s.y - 1.5) / 0.9, 0, 1) : 0,
      }, lunge ? 26 : 7)
    }

    // ---- And somebody has one of them by the arm
    const without = pulled.step(Math.min(delta, 0.05), (kind, limb, was) => { const body = bodies.find(b => b.kind === kind); return !!body && body.shown.mode !== 'dead' && (body.root.visible || kind === 'mimic') && !robbed.has(kind, body.shown.life, limb) && measured(body, limb, was) })
    if (without) { const bone = bodies.find(b => b.kind === without.kind)!.root.getObjectByName(NPC_LIMBS[without.limb])!; bone.scale.setScalar(NONE); bone.updateWorldMatrix(false, true) }

    // ---- Their weight on the deck, once everything has settled where it is this frame
    for (const [i, { shown: s, root, rig }] of bodies.entries()) {
      const dead = s.mode === 'dead'
      shadows[i].settle(root.position, rig.findFeet(), { yaw: root.rotation.y, lying: dead ? MathUtils.smoothstep(s.time, 1, 1.75) : 0, ground: monsterNav().ground(s, s.y), shown: bodies[i].kind === 'mimic' && wearing(s) || !root.visible ? 0 : dead ? 1 - MathUtils.smoothstep(s.time, DEAD_SECONDS - 5, DEAD_SECONDS - 2) : 1 })
    }

    // One lamp for all of them: the robot's own glow, or enough light on whatever is killing you to see it
    const lamp = glare.current, robot = bodies[0]
    if (lamp) {
      const by = grip.current && bodies.find(b => b.kind === grip.current?.kind)
      if (by) by.rig.face(v.at).lerp(v.head, by.kind === 'mimic' ? 0.95 : 0.6); else skull.localToWorld(v.at.set(0, 0.1, 0.55))
      lamp.position.copy(v.at); lamp.color.set(by && by.kind !== 'robot' ? '#cfe3ea' : '#ff3a1e')
      lamp.intensity = by ? { robot: 2.6, creature: 1.5, mannequin: 0.7, mimic: 1 }[by.kind] : robot.shown.mode === 'dead' ? 0 : 1.6
    }
  })

  return <>
    {pulled.node}
    <LastWound ground={HOLD} ours={ofTheHold} life={lifeOf} seen={kind => !!bodyOf(kind)?.root.visible} />
    {MONSTER_KINDS.map(kind => <Stumps key={kind} kind={kind} limbs={HOLDS} life={() => lifeOf(kind)} seen={() => !!bodyOf(kind)?.root.visible} colour="#5a1c1a" />)}
    {MONSTER_KINDS.map((kind, i) => <group key={kind}>
      <group ref={node => { roots.current[i] = node }} name={`cargo-${kind}`}>
        <primitive object={scenes[i]} />
        {/* Two red eyes in the robot's black visor. Fog never hides them. */}
        {kind === 'robot' && createPortal(<>{[-0.062, 0.062].map(x => <mesh key={x} position={[x, 0.128, 0.225]} scale={[1.5, 0.8, 0.6]} raycast={() => {}}><sphereGeometry args={[0.019, 12, 8]} /><meshBasicMaterial color="#ff2a12" toneMapped={false} fog={false} /></mesh>)}</>, skull)}
      </group>
      <primitive object={shadows[i]} />
      <group ref={node => { bars.current[i] = node }} visible={false} renderOrder={5}>
        <mesh raycast={() => {}}><planeGeometry args={[1.16, 0.12]} /><meshBasicMaterial color="#11130f" fog={false} /></mesh>
        <mesh ref={node => { fills.current[i] = node }} position={[0, 0, 0.005]} raycast={() => {}}><planeGeometry args={[1.1, 0.07]} /><meshBasicMaterial color="#c8452c" toneMapped={false} fog={false} /></mesh>
      </group>
    </group>)}
    <Disguise stage={stage} /><SkinShreds stage={stage} /><StolenFace stage={stage} />
    <pointLight ref={glare} color="#ff3a1e" intensity={1.6} distance={4.5} decay={1.6} />
    {fallen.map(body => <HeadlessBody key={body.key} body={body} onGone={() => setFallen(all => all.filter(other => other.key !== body.key))} />)}
  </>
}

/** Seconds a body stays, which is long enough to walk back and find it */
const REMAINS = 100
/** What is left of a player: headless, opened up and one arm short. Drops out of the robot's hands and folds over, or just stays where it was stamped on. */
function HeadlessBody({ body, onGone }: { body: Fallen; onGone: () => void }) {
  const root = useRef<Group>(null), arms = useRef<Array<Group | null>>([]), socket = useRef<Group>(null), torn = useRef<Group>(null), age = useRef(0), speed = useRef(0), landed = useRef(false)
  const [emptied, setEmptied] = useState(false)
  const wounds = useMemo(() => {
    const [torso, arm, loose] = [createWounds(), createWounds(), createWounds()]
    torso[0].set(0, 0.27, 0, 0.3); torso[1].set(0, 0.06, -0.23, 0.35); torso[2].set(0.22, 0.17, 0, 0.35); torso[3].set(-0.1, 0.26, -0.08, 0.2)
    arm[0].set(0.03, 0.12, -0.05, 0.25); loose[0].set(0, 0.14, 0, 0.5); loose[1].set(0.03, -0.02, 0.05, 0.3)
    return { torso, arm, loose }
  }, [])
  const s = useMemo(() => ({ limb: new Vector3(), velocity: new Vector3(), at: new Vector3(), turn: new Quaternion(), flat: new Quaternion(), started: false }), [])
  useFrame((_, delta) => {
    const node = root.current
    if (!node) return
    const dt = Math.min(delta, 0.05)
    age.current += dt
    const t = age.current, tip = body.lying ? 1 : MathUtils.smoothstep(t, 0.25, 0.95)
    speed.current += 9.81 * dt
    node.position.y = Math.max(MathUtils.lerp(0.02, 0.22, tip), node.position.y - speed.current * dt)
    // Keels over sideways once its feet have nothing under them
    if (body.lying) node.rotation.set(-Math.PI / 2, Math.PI, 0) // On their back, inside a group that points their feet at whatever did it
    else node.rotation.set(tip * 0.25, body.yaw, tip * 1.5)
    // The arm it still has sprawls along the floor
    arms.current.forEach((arm, i) => { if (arm) arm.rotation.set(Math.sin(t * 9 + i) * 0.4 * Math.exp(-t * 2) - tip * (body.lying ? 0.12 : 0.9), 0, body.lying ? -1.1 : MathUtils.lerp(-0.25, 0.2, tip)) })
    for (const wound of [...wounds.torso, ...wounds.arm, ...wounds.loose]) if (wound.w > 0) wound.w = Math.min(1, wound.w + dt * 0.3)
    node.updateWorldMatrix(true, true)

    // ---- The other one comes away at the shoulder and goes its own way
    const limb = torn.current
    if (limb && socket.current) {
      if (!s.started) {
        s.started = true; socket.current.getWorldPosition(s.limb); node.getWorldQuaternion(limb.quaternion)
        s.velocity.set(1, 0, 0).applyQuaternion(limb.quaternion).setY(0).normalize().multiplyScalar(0.85).setY(1.8)
        s.flat.setFromAxisAngle(new Vector3(0, 1, 0), Math.random() * 6).multiply(s.turn.setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2))
        playTearSound(0.6)
      }
      s.velocity.y -= 9.81 * dt; s.limb.addScaledVector(s.velocity, dt)
      if (s.limb.y < 0.085) { s.limb.y = 0.085; s.velocity.y = Math.abs(s.velocity.y) > 0.6 ? -s.velocity.y * 0.2 : 0; s.velocity.x *= Math.exp(-9 * dt); s.velocity.z *= Math.exp(-9 * dt) }
      limb.position.copy(s.limb); limb.quaternion.slerp(s.flat, 1 - Math.exp(-5 * dt))
    }
    if (!landed.current && tip > 0.95 && t > 0.3) {
      landed.current = true; playThudSound(0.7)
      // And everything that was keeping them going slides out
      node.localToWorld(s.at.set(0, 0.2, -0.27)); setEmptied(true)
      for (const kind of ['heart', 'lung', 'lung', 'liver', 'kidney', 'rib', 'rib'] as const) blood.organ(s.at, kind, 1.3)
      blood.gibs(s.at, 10, 1.6); blood.burst(s.at, 50, 2.2, 0.018); blood.pool(s.at, 0.6)
    }
    // Hard spurts on each beat, weaker as it empties
    const pump = Math.max(0, Math.sin(t * 9)) ** 3 * Math.max(0, 1 - t / 7)
    if (Math.random() < pump * dt * 60) blood.spray(node.localToWorld(s.at.set(0, 0.55, 0)), new Vector3(0, 1, 0).applyQuaternion(node.getWorldQuaternion(s.turn)).add(new Vector3(0, 0.3, 0)), { count: 5, speed: 1 + pump * 3, spread: 0.25, size: 0.014 })
    if (Math.random() < pump * dt * 40 && socket.current) blood.spray(socket.current.getWorldPosition(s.at), new Vector3(1, 0.2, 0).applyQuaternion(node.getWorldQuaternion(s.turn)).setY(0.4), { count: 4, speed: 1 + pump * 2.4, spread: 0.25, size: 0.012 })
    if (landed.current) for (const [when, where, size] of [[1, 0.55, 0.8], [2.2, 0.3, 0.7], [4, 0.6, 0.55]] as const) if (t > when && t - dt <= when) blood.pool(node.localToWorld(s.at.set(where / 3, where, 0)), size)
    if (t > REMAINS) onGone()
  })
  const color = body.outfit === 'skeleton' ? '#d9ceb4' : body.outfit === 'galaxy' ? '#3b2a78' : body.color, steel = <meshStandardMaterial color="#53605e" metalness={0.7} />
  const forearm = <>
    <mesh position={[0, -0.33, 0]}><sphereGeometry args={[0.08, 12, 10]} />{steel}</mesh>
    <mesh position={[0, -0.48, 0.02]}><capsuleGeometry args={[0.065, 0.2, 4, 12]} /><meshStandardMaterial color={color} roughness={0.5} metalness={0.3} /></mesh>
    <mesh position={[0, -0.66, 0.03]}><sphereGeometry args={[0.085, 12, 10]} /><meshStandardMaterial color={color} roughness={0.5} metalness={0.3} /></mesh>
    {/* Fingers half closed on nothing */}
    {[-0.04, 0.04].map(x => <mesh key={x} position={[x, -0.75, 0.05]} rotation={[-0.7, 0, 0]}><capsuleGeometry args={[0.022, 0.07, 4, 8]} /><meshStandardMaterial color={color} roughness={0.5} metalness={0.3} /></mesh>)}
  </>
  return <>
    <group position={[body.x, 0, body.z]} rotation={[0, body.lying ? body.yaw : 0, 0]}><group ref={root} name="headless-body" position={[0, body.y, 0]} rotation={[0, body.yaw, 0]}>
      <mesh position={[0, 0.2, 0]}><capsuleGeometry args={[0.24, 0.12, 20, 36]} /><BloodySkin color={color} wounds={wounds.torso} spread={1.5} metalness={0.3} /></mesh>
      {/* The neck, and as much of the spine as came with it */}
      <group position={[0, 0.475, 0]}><Stump radius={0.115} skinColor={color} /></group>
      {[0, 1, 2, 3].map(i => <group key={i} position={[Math.sin(i * 0.9) * 0.012, 0.56 + i * 0.043, i * i * 0.006]} rotation={[i * 0.13, i * 0.3, 0.05]}>
        <mesh><cylinderGeometry args={[0.026, 0.032, 0.03, 9]} /><meshStandardMaterial color={i % 2 ? '#d6e4f0' : gore('#8fb4dc')} roughness={0.25} /></mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.009, 0.075, 3, 7]} /><meshStandardMaterial color="#c3d6ea" roughness={0.25} /></mesh>
      </group>)}
      <group position={[0, 0.2, -0.243]} rotation={[0, Math.PI, 0]} scale={1.25}><OpenChest emptied={emptied} /></group>
      {body.outfit === 'survivor' && <group rotation={[0, Math.PI, 0]}><SurvivorMarks /></group>}
      {body.outfit !== 'none' && !isBody(body.outfit) && <group position={[0, 0.2 - 0.72 * 0.46, 0]} rotation={[0, Math.PI, 0]} scale={[0.64, 0.46, 0.84]}><BodyCosmetic item={body.outfit} /></group>}
      <group ref={node => { arms.current[0] = node }} position={[-0.29, 0.38, 0]}>
        <mesh position={[0, -0.16, 0]}><capsuleGeometry args={[0.075, 0.2, 8, 16]} /><BloodySkin color={color} wounds={wounds.arm} trickles={3} metalness={0.3} /></mesh>
        {forearm}
      </group>
      <group ref={socket} position={[0.215, 0.36, 0]} rotation={[0, 0, -1.15]}><Stump radius={0.085} skinColor={color} /></group>
    </group></group>
    <group ref={torn}>
      <group position={[0, 0.02, 0]}><Stump radius={0.066} skinColor={color} /></group>
      <mesh position={[0, -0.13, 0]}><capsuleGeometry args={[0.075, 0.2, 8, 16]} /><BloodySkin color={color} wounds={wounds.loose} trickles={3} metalness={0.3} /></mesh>
      {forearm}
    </group>
    <Strands loud={0.5} ends={(from, to) => { if (!s.started || !socket.current) return null; socket.current.getWorldPosition(from); to.copy(s.limb); return 0.95 }} />
    {[-1, 1].map(side => <SyntheticGuts key={side} side={side * 0.6} open={emptied} origin={() => root.current!.localToWorld(new Vector3(side * 0.04, 0.12, -0.24))} />)}
  </>
}
