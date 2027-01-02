import { CloudFluff } from './CloudFluff'
import { dusted } from '@/lib/cloudDust'
import { Fragment, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { GLOW_STRENGTH } from '@/lib/dailyReset'
import { useFrame } from '@react-three/fiber'
import { type BufferGeometry, CapsuleGeometry, Euler, Group, MathUtils, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Mesh, Object3D } from 'three'
import { Flop } from '@/lib/flop'
import { Gait } from '@/lib/limbGait'
import type { Crawl } from '@/lib/runner'
import { wornBy, type Worn } from '@/lib/grinding'
import { extraHand, goneIn, isGraft, lengthOf, REACH, SOCKETS, swapsIn, yawIn } from '@/lib/limbs'
import { loose } from '@/lib/loose'
import { FittedArm, OpenSocket } from './LimbModels'
import { Strands } from './LimbStretch'
import { OpenWound } from './OpenWound'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { FaceDrawing, HeadCosmetic, MiniAvatar } from './RobotAvatar'
import { GunModel } from './GunModel'
import { cargoFloor } from '@/lib/cargoLayout'
import { isTorn, LIMBS as PULLED, pullOn, type Limb, type Torn } from '@/lib/btm'
import { blood } from '@/lib/blood'
import { mallFloor } from '@/lib/mall'
import { BEASTS, type Beast } from '@/lib/beasts'
import { groundOf, inBtm, type Ground } from '@/lib/ground'
import { bulgeOf, isMonsterNow, mallHud, mallRun } from '@/lib/mallRun'
import { IronGlove, MonsterBody } from './TheMonster'
import { HealthBar } from './HealthBar'
import { useMallHud } from './MallHud'
import { lieBack } from '@/lib/lowBody'
import { NameTag } from './NameTag'
import { BodyScratches, LimbScratches } from './Scratches'
import { GlowHalo } from './PlayerEffects'
import { BodyCosmetic } from './Wardrobe'
import { HangingNapkin } from './TuxedoCloth'
import { TheirTipple, TippleBelt, tippleHand } from './PoisonBottle'
import { CardboardSign } from './StreetWear'
import { SMALL } from '@/lib/shrinkWatch'
import { TheirShrinkWatch } from './ShrinkWatch'
import { Bone, BoneHand, BoneTrunk, Skull, SkullEyes, SurvivorMarks, TornHead } from './Bones'
import { StrappedAnchor, SwingingAnchor } from './Fidgets'
import { TheirPet, TheirTrick, TrickBelt } from './BusToys'
import { CrackedHalo, GuardHelm } from './BusWear'
import { DragonBreath, DragonHood, RainHood } from './SkyWear'
import { beachShades, cracked, hooded, isBody, underGlass, visored } from '@/lib/cosmetics'
import { Helmet, LimbWear, Skin, Sunglasses } from './Outfits'
import { ShoulderJackpot } from './PocketJackpot'
import { TheirBuddy } from './Buddy'
import { beating, type Frames } from '@/lib/beating'
import { colossal } from '@/lib/colossal'
import { eyesIn, game, HOLD, rideOf } from '@/lib/colossalGame'
import { BURST, isRuined, targets, type Part, type PartShape } from '@/lib/duel'
import { from, playBassSound } from '@/lib/gameSounds'
import { eyesOut, noEyes } from '@/lib/poison'
import { noteOf } from '@/lib/toys'
import { BubbleGun, HeldBass, OnBack, useBubbleTrigger } from './Gear'
import { placeShotLimb, ShotLimb, Stump } from './Gore'
import { newSoaking, soak } from './Bleeding'
import { LiveEnds } from './Wiring'
import { BellyHole, BrokenSkull, OpenChest, Socket } from './Innards'
import { Rope } from './Rope'
import { GrossMouth, PulledEye, StretchedArm, StretchedNeck } from './Torn'
import { useRuin } from './OwnWounds'
import { useFaceOf } from './PaintedFace'

interface RemoteVRPlayersProps {
  players: Map<string, NetworkPlayer>
  localId: string
  currentMap: string
  blocked: Set<string>
  muted: Set<string>
}

export function RemoteVRPlayers({
  players,
  localId,
  currentMap,
  blocked,
  muted,
}: RemoteVRPlayersProps) {
  const { monster } = useSyncExternalStore(mallHud.subscribe, mallHud.get, mallHud.get)
  // The manager updates this Map in place, so memoizing on it would hide everyone who joins later
  const everybody = Array.from(players.values()).filter(
    p => p.id !== localId && !blocked.has(p.id) && p.map === currentMap && p.map !== 'lastcall' // Those are sat down (components/Diners.tsx)
  ), remoteList = everybody.filter(p => !p.unseen)

  return (
    <group name="remote-vr-players">
      {everybody.map(p => p.unseen && <Unseen key={p.id} id={p.id} players={players} />)}
      {remoteList.map(player => player.id === monster && player.map === 'mall' && isMonsterNow(player.id) ? <MonsterBody key={player.id} player={player} players={players} /> : player.hunt?.as ? <Costume key={player.id + player.hunt.as} player={player} players={players} as={player.hunt.as} tag={muted.has(player.id) ? `[MUTED] ${player.username}` : player.username} /> : player.small && player.map !== 'colossal' ? <Little key={player.id} player={player} players={players} isMuted={muted.has(player.id)} /> : player.map === 'colossal' ? <Sized key={player.id} player={player} players={players} isMuted={muted.has(player.id)} /> : (
        <SingleRemoteVRPlayer key={player.id} player={player} players={players} isMuted={muted.has(player.id)} />
      ))}
    </group>
  )
}

/** A moderator who is not to be seen: no body, no hat, no name, and nothing to shoot or pick up. If they talk, it still comes from where they are. */
function Unseen({ id, players }: { id: string; players: Map<string, NetworkPlayer> }) {
  const at = useMemo(() => new Vector3(), []), eye = useMemo(() => new Vector3(), [])
  useFrame(({ camera }) => {
    const live = players.get(id); if (!live) return
    // In Colossal everybody measures in metres of their own, so there is no saying how far off that is
    vrMultiplayer.setVoiceDistance(id, live.map === 'colossal' ? Infinity : at.set(...live.head.position).distanceTo(camera.getWorldPosition(eye)))
  })
  return null
}

/**
 * Somebody in Colossal, as big as they look from here. They say where they are in metres of their own, so all of them is drawn in
 * those, inside something that is as much bigger or smaller as it needs to be.
 */
function Sized({ player, players, isMuted }: { player: NetworkPlayer; players: Map<string, NetworkPlayer>; isMuted: boolean }) {
  const root = useRef<Group>(null), v = useMemo(() => ({ at: new Vector3(), fist: new Vector3() }), []), [seen, setSeen] = useState(1)
  useFrame(() => {
    const node = root.current, live = players.get(player.id) ?? player; if (!node) return
    const mine = game.scale(live), held = game.grips.get(live.id), tight = held ? held.by === game.me ? game.squeeze.share : held.squeeze : 0, /* It has to go somewhere, so it goes outwards */ s = colossal.K * mine * (1 + tight * tight * 0.38 + (tight > 0.1 ? Math.sin(performance.now() * 0.02 * (1 + tight * 2)) * 0.02 * tight : 0)), sat = rideOf(live), raw = live.head.position; node.scale.setScalar(s); node.position.set(0, 0, 0); if (Math.abs(s - seen) > seen * 0.6) setSeen(s)
    // Inside of somebody is somewhere else altogether, and all that gets out of there is the noise
    const there = live.gut === colossal.gut?.who && !!live.chest === !!colossal.gut?.chest; if (node.visible !== there) node.visible = there; if (!there) return
    // In somebody's fist, or in a seat, they are wherever that is and not wherever they last said they were
    const by = held && (held.by === game.me ? null : players.get(held.by)); if (held && held.by === game.me) v.at.copy(colossal.hands[held.hand].at).y += HOLD; else if (by) game.handOf(by, held!.hand, v.at).y += HOLD; else if (sat) eyesIn(colossal.rides[sat.which], sat.seat, v.at); else return
    node.position.copy(v.at).multiplyScalar(colossal.K).sub(v.fist.set(raw[0], raw[1], raw[2]).multiplyScalar(s))
  }, -0.5)
  /** How far off they sound, when there is a stomach in between: right there, for whoever it belongs to and whoever is in it */
  const heard = () => { const live = players.get(player.id) ?? player; return live.gut === colossal.gut?.who && !!live.chest === !!colossal.gut?.chest ? null : live.gut === game.me || colossal.gut?.who === live.id ? 3.2 : 38 }
  return <group ref={root}><SingleRemoteVRPlayer player={player} players={players} isMuted={isMuted} room={{ seen, heard }} /></group>
}

/** Somebody dressed as a monster, or changed into one in the sandbox. It is them, so it still has their name over it. */
function Costume({ player, players, as, tag, own }: { player: NetworkPlayer; players: ReadonlyMap<string, NetworkPlayer>; as: Beast; tag?: string; own?: boolean }) {
  return <MonsterBody player={player} players={players} own={own} as={as} tag={tag} shrunk={(player.hunt?.tall ?? 1) / BEASTS[as].size} floor={groundOf(player.map).floor} indoors={player.map === 'ship' || player.map === 'mall' && player.head.position[2] > 100} />
}

/** The player's whole body, for the video camera: they never see it themselves. */
export function OwnBody({ trunk = false }: { /** Only the middle of them: their arms are drawn already */ trunk?: boolean } = {}) {
  const { players, localId } = vrMultiplayer
  useRuin() // Looked up again whenever something is shot off
  const me = players.get(localId), { form } = useMallHud()
  if (me?.unseen) return null
  if (me?.map === 'mall' && mallRun.isMonster) return <MonsterBody player={me} players={players} own />
  if (me && form && mallRun.shape) return <Costume key={form} player={{ ...me, hunt: mallRun.told() }} players={players} as={form} own />
  return me ? <SingleRemoteVRPlayer player={me} players={players} isMuted={false} own trunk={trunk} /> : null
}

/** Somebody's head, if it is not on them: that is where they are talking from */
const roaming = (p: NetworkPlayer) => p.limbs?.head ? loose.things.get(p.limbs.head)?.at ?? null : null
const armed = (p: NetworkPlayer, index: number) => { const code = p.limbs?.arms[index]; return !!code && code !== 'own' && !code.startsWith('arm') }
const UP = new Vector3(0, 1, 0), FORWARD = new Vector3(0, 0, -1), OUTWARD = new Quaternion().setFromAxisAngle(UP, -Math.PI / 2)
const HEAD_RADIUS = 0.26
/** The head hovers this far above the player's real eyes, which leaves clear air between it and the body. */
const HEAD_LIFT = 0.17
/** Headwear is modelled for the avatar's head, which is 0.48 across the radius */
const HAT_SCALE = HEAD_RADIUS / 0.48
/** Name tags were measured against a bigger head. This brings them down to this one, hat and all. */
const tagHeight = (hat: NetworkPlayer['cosmetic'], outfit?: NetworkPlayer['outfit']) => HEAD_RADIUS + (Math.max(TAG_HEIGHT[hat], outfit === 'astronaut' && underGlass(hat) ? 0.72 : visored(outfit, hat) ? 0.86 : cracked(outfit, hat) ? 0.8 : hooded(outfit, hat) === 'dragonoutfit' ? 0.98 : hooded(outfit, hat) ? 0.7 : 0) - 0.34) * 0.8 + 0.04
/** Name tags clear whatever is worn on top */
const TAG_HEIGHT: Record<NetworkPlayer['cosmetic'], number> = { none: 0.56, plushie: 0.56, headphones: 0.62, cap: 0.72, halo: 0.76, propeller: 0.8, crown: 0.8, ownercrown: 1.02, viking: 0.8, cowboy: 0.8, antenna: 0.88, tophat: 0.96, party: 0.98, horns: 1.1, wizard: 1.22, modhat: 0.82, peanuthat: 1.12, peanutplush: 1.16, coilmask: 0.6, sunglasses: 0.56, vintagecap: 0.66, trafficcone: 1.3, beanie: 0.66, brickhead: 0.68, toycrown: 0.76, buscap: 0.8, cloudhat: 1.24 }
/** Clothes are cut to the avatar's body, which is taller and wider than this one */
const CLOTHES_SCALE = [0.64, 0.46, 0.84] as const
const HALF_TURN = new Quaternion().setFromAxisAngle(UP, Math.PI)
/** Turns the hand model so its fingers hang down when an arm is resting */
/** Fingers across to the other side, knuckles out */
const SERVING = new Quaternion().setFromAxisAngle(UP, -1.25).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -1.1))
const FINGERS_DOWN = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
const SIDES = [-1, 1] as const, ARMS = ['left-arm', 'right-arm'] as const, EYES = ['left-eye', 'right-eye'] as const
/** Where their eyes and mouth are on a head of radius 1 that looks along -Z, and the hole in the front of them */
const EYE_AT = { x: 0.28, y: 0.12, z: -0.95 }, MOUTH_AT = { y: -0.34, z: -0.94 }, BELLY_AT = [0, 0.13, -0.236] as const
/** Nobody can see it dripping from further off than this */
const LEAKS_WITHIN = 25
/** What somebody has hold of, one bit each, like what has come off */
const pulledOff = (live: NetworkPlayer): Torn => { let bits = 0; for (const h of live.hunt?.held ?? []) if (h) bits |= 1 << h[0]; return bits }
const LIMBS = { upper: ['left-arm', 'right-arm'], fore: ['left-forearm', 'right-forearm'], hand: ['left-hand', 'right-hand'] } as const satisfies Record<string, readonly [Part, Part]>
/** Where bullets find each part, thickest first. Points are filled in every frame. */
const newShapes = () => ([['head', HEAD_RADIUS + 0.01], ['chest', 0.25], ['left-arm', 0.095], ['right-arm', 0.095], ['left-forearm', 0.085], ['right-forearm', 0.085], ['left-hand', 0.1], ['right-hand', 0.1]] as const).map(([part, r]): PartShape => ({ part, r, a: new Vector3(), b: new Vector3() }))


/** Stretch a unit-height cylinder between two points */
function placeLimb(mesh: Mesh | null, start: Vector3, end: Vector3, direction: Vector3) {
  if (!mesh) return
  direction.copy(end).sub(start)
  const length = Math.max(direction.length(), 0.001)
  mesh.position.copy(start).add(end).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(UP, direction.divideScalar(length))
  mesh.scale.set(1, length, 1)
}

export function SingleRemoteVRPlayer({
  player,
  players,
  isMuted,
  own = false,
  trunk = false,
  room,
  chair,
}: {
  player: NetworkPlayer
  players: Map<string, NetworkPlayer>
  isMuted: boolean
  own?: boolean
  /** On this player: no arms, because they can see the ones they are using */
  trunk?: boolean
  /** At table: where the middle of them is, and which way up. It stays there whatever their head does. */
  chair?: { body: Vector3; lean: Quaternion }
  /** In Colossal: where whatever is pulling at them has its hand, and how many times their own size they look */
  room?: { seen: number; /** Metres off they are to sound, if that is not how far off they are */ heard: () => number | null }
}) {
  const rootRef = useRef<Group>(null)
  const headRef = useRef<Group>(null)
  const floating = useRef<Group>(null)
  const doll = useRef<Group>(null)
  const bodyRef = useRef<Group>(null)
  const hands = useRef<Array<Group | null>>([null, null])
  const upperArms = useRef<Array<Mesh | null>>([null, null])
  const forearms = useRef<Array<Mesh | null>>([null, null])
  const elbows = useRef<Array<Mesh | null>>([null, null])
  const stumps = useRef<Array<Group | null>>([null, null]), [torn, setTorn] = useState(0), [odd, setOdd] = useState(''), /** How far down to the bone a wall has got */ [worn, setWorn] = useState<Worn>(() => wornBy(player.hunt?.raw ?? 0)), [pulled, setPulled] = useState<Torn>(0)
  const shotUpper = useRef<Array<Group | null>>([null, null]), shotFore = useRef<Array<Group | null>>([null, null]), shotHand = useRef<Array<Group | null>>([null, null])
  const blower = useRef<Group>(null), strapped = useRef<Group>(null), timed = useRef<Group>(null), nozzle = useRef<Object3D>(null), notes = useRef(player.notes ?? 0), blow = useBubbleTrigger()
  const paint = useFaceOf(player.faceOf === undefined ? player.id : player.faceOf)
  const shapes = useMemo(newShapes, []), id = player.id, soaking = useMemo(newSoaking, [])
  useEffect(() => () => { if (targets.get(id) === shapes) { targets.delete(id); mallRun.faces.delete(id) } }, [id, shapes])
  const frames = useMemo<Frames>(() => ({}), []), burst = useRef(false)
  useEffect(() => { if (own) return; beating.frames.set(id, frames); return () => { if (beating.frames.get(id) === frames) beating.frames.delete(id) } }, [id, frames, own])
  const placed = useRef(false), skipped = useRef({ time: 0, frames: 0, far: 0, behind: false })
  const stride = useRef(0)
  const speed = useRef(0)
  /** What is walking them about, and what is coming off them */
  const odds = useRef<{ gait: Gait; flop: Flop; floor: number; off: Vector3; pulls: boolean }>(null!); odds.current ??= { gait: new Gait(), flop: new Flop(), floor: 0, off: new Vector3(), pulls: false }
  const [speaking, setSpeaking] = useState(player.speaking), [popped, setPopped] = useState(false)

  const scratch = useMemo(() => ({
    position: new Vector3(),
    rotation: new Quaternion(),
    bodyRotation: new Quaternion(),
    euler: new Euler(),
    lastHead: new Vector3(),
    shoulder: new Vector3(),
    elbow: new Vector3(),
    direction: new Vector3(),
    from: new Vector3(),
    aim: new Vector3(),
    shoulders: [new Vector3(), new Vector3()], belly: new Vector3(), neck: new Vector3(), throat: new Vector3(), face: { eyes: [new Vector3(), new Vector3()] as [Vector3, Vector3], mouth: new Vector3(), ahead: new Vector3() },
  }), [])

  useFrame(({ camera, clock }, passed) => {
    const head = headRef.current
    const body = bodyRef.current
    if (!head || !body) return
    const live = players.get(player.id) ?? player
    // Somebody a long way off, or behind you, is only worked out every third or fourth time. Nobody who is being got hold of is.
    let delta = passed
    if (!own && placed.current) {
      const s = skipped.current; s.time += passed
      const rest = live.hunt?.held?.some(Boolean) || live.hold || live.cart ? 0 : s.far > 30 ? 3 : s.far > 16 || s.behind ? 1 : 0
      if (s.frames < rest) { s.frames++; return }
      delta = Math.min(s.time, 0.2); s.time = 0; s.frames = 0
    }
    if (live.speaking !== speaking) setSpeaking(live.speaking)
    if (noEyes(id) !== popped) setPopped(!popped)
    const missing = (live.hunt?.torn ?? 0) | goneIn(live.limbs), apart = live.limbs ? `${live.limbs.arms.join()}${live.limbs.cuts?.join() ?? ''}|${live.limbs.head ? 'off' : ''}|${live.limbs.pull?.[0] ?? ''}` : ''
    if (missing !== torn) setTorn(missing); if (apart !== odd) setOdd(apart)
    if (pulledOff(live) !== pulled) setPulled(pulledOff(live)); const down = wornBy(live.hunt?.raw ?? 0); if (down !== worn) setWorn(down)
    // Appear at the right spot on the first frame, then smooth between network packets
    const follow = placed.current && !live.cart ? Math.min(1, delta * 24) : 1 // Anybody in a cart is wherever the cart is

    scratch.lastHead.copy(head.position)
    head.position.lerp(scratch.position.set(...live.head.position), follow)
    head.quaternion.slerp(scratch.rotation.set(...live.head.rotation), follow)

    // Everyone spawns on the same spot: hide a player we are standing inside instead of filling the view
    camera.getWorldPosition(scratch.position); const outside = room && rootRef.current?.parent, size = outside ? outside.scale.x : 1; if (outside) outside.worldToLocal(scratch.position)
    const theirs = scratch.position.distanceTo(head.position), away = theirs * size
    if (rootRef.current) rootRef.current.visible = vrMultiplayer.swallowed !== player.id && !vrMultiplayer.slain.has(player.id) && !live.hidden && !((live.ruin ?? 0) & BURST) && !live.hunt?.burst && !live.limbs?.out && (own || theirs > (size > 1 ? 0.12 : 0.5))
    if (!own) vrMultiplayer.setVoiceDistance(player.id, room?.heard() ?? (roaming(live)?.distanceTo(scratch.position) ?? away) / (room ? colossal.K : 1))
    skipped.current.far = away; skipped.current.behind = !room && away > 3 && camera.getWorldDirection(scratch.direction).dot(scratch.aim.copy(head.position).sub(scratch.position)) < -1

    // Straight up in the world, whichever way the head is tilted, with a slow hover
    const byHead = pullOn(live.hunt, 'head')?.strain ?? 0, byChest = pullOn(live.hunt, 'torso')?.strain ?? 0, shake = Math.sin(clock.elapsedTime * 41)
    if (floating.current) floating.current.scale.set(1 - byHead * 0.12, 1 + byHead * (0.34 + shake * 0.03), 1 - byHead * 0.12)
    if (floating.current) floating.current.position.set(0, HEAD_LIFT + Math.sin(clock.elapsedTime * 1.9) * 0.018, 0).applyQuaternion(scratch.rotation.copy(head.quaternion).invert())
    // On backwards. The rest of them has not noticed.
    if (floating.current) { if (live.limbs?.back && !live.limbs.head) floating.current.quaternion.copy(scratch.rotation).multiply(HALF_TURN).multiply(head.quaternion); else floating.current.quaternion.identity() }

    // Torso follows head position and yaw
    scratch.euler.setFromQuaternion(head.quaternion, 'YXZ')
    // Knocked onto their back by a monster, their feet point towards it. Looking straight up says nothing about which way they face.
    const lying = live.hold ? MathUtils.smoothstep(scratch.direction.set(0, 0, -1).applyQuaternion(head.quaternion).y, 0.5, 0.88) : 0, yaw = live.hold ? live.hold.yaw + Math.PI : scratch.euler.y
    scratch.direction.set(-Math.sin(yaw) * lying, lying - 1, -Math.cos(yaw) * lying).normalize()
    // Nobody has legs to stand on: close to the deck, the body trails out behind the arms that carry it
    const deck = live.map === 'cargo' ? cargoFloor(scratch.position.set(head.position.x, head.position.y - 0.4, head.position.z)) : inBtm(live.map) ? mallFloor(scratch.position.set(head.position.x, head.position.y - 0.4, head.position.z)) : live.map === 'ship' || room && !live.tiny ? 0 : -Infinity, back = live.hold ? null : lieBack(head.position.y - deck)
    if (back) scratch.direction.set(Math.sin(yaw) * back.out, -back.down, Math.cos(yaw) * back.out)
    body.position.copy(head.position).addScaledVector(scratch.direction, 0.72 + byHead * 0.8)
    body.scale.set(1 - byChest * 0.16, 1 + byChest * (0.5 + shake * 0.02), 1 - byChest * 0.16)
    if (lying) body.position.y = Math.max(body.position.y, 0.24)
    if (back) body.position.y = Math.max(body.position.y, deck + back.rest)
    scratch.bodyRotation.setFromAxisAngle(UP, yaw)
    if (lying || back && back.out > 0) scratch.bodyRotation.premultiply(scratch.rotation.setFromUnitVectors(UP, scratch.direction.negate()))
    body.quaternion.slerp(scratch.bodyRotation, placed.current ? follow * 0.5 : 1)

    // Thrown across a bedroom by somebody ten times the size of them. None of what they do is up to them.
    const rag = !!room && odds.current.flop.step(delta, live.hunt?.flop ?? 0, scratch.position.set(...live.head.position), yaw)
    if (rag) { const { flop } = odds.current; head.position.copy(flop.head); head.quaternion.copy(flop.face); body.quaternion.copy(flop.turn); body.position.copy(flop.chest).add(scratch.position.set(0, -0.12, 0).applyQuaternion(flop.turn)); floating.current?.position.set(0, HEAD_LIFT, 0) }
    if (chair) { body.position.copy(chair.body); body.quaternion.copy(chair.lean) }

    // Up on somebody else's arms, and one of their own on its way out: both a step behind, like everything else about them
    const legs = live.limbs?.legs ?? 0, pull = live.limbs?.pull, x = odds.current; if (legs) x.gait.step(delta, head.position, (legs - 1) as Crawl); if (legs) x.floor = underfoot.floor(scratch.position.copy(head.position))
    if (pull) x.off.lerp(scratch.position.set(pull[1], pull[2], pull[3]), x.pulls ? Math.min(1, delta * 16) : 1); x.pulls = !!pull

    // Resting arms swing in step with how fast the player is walking
    const moved = placed.current ? Math.hypot(head.position.x - scratch.lastHead.x, head.position.z - scratch.lastHead.z) : 0
    speed.current = MathUtils.damp(speed.current, moved / Math.max(delta, 0.001), 6, delta)
    stride.current += moved * 3.2
    const swing = Math.sin(stride.current) * Math.min(0.24, speed.current * 0.09)

    SIDES.forEach((side, index) => {
      const hand = hands.current[index]
      if (!hand) return
      const network = side < 0 ? live.leftHand : live.rightHand
      if (rag) { scratch.position.copy(odds.current.flop.hands[index]); scratch.rotation.setFromUnitVectors(FORWARD, scratch.direction.copy(scratch.position).sub(body.position).normalize()) } else if (network.visible) {
        scratch.position.set(...network.position)
        scratch.rotation.set(...network.rotation)
      } else if (live.tipple?.[side < 0 ? 'cup' : 'bottle']) {
        tippleHand(scratch, live.tipple, side < 0, head.position, head.quaternion, Math.min(delta, 0.05), scratch.position, scratch.rotation)
      } else if (side > 0 && live.playing) {
        scratch.position.set(0.2, -0.36, -0.42).applyQuaternion(head.quaternion).add(head.position)
        scratch.rotation.copy(head.quaternion)
      } else if (armed(live, index)) {
        // Anything with a trigger on it is kept up where it can be pointed
        scratch.position.set(side * 0.27, -0.29, -0.6).applyQuaternion(head.quaternion).add(head.position)
        scratch.rotation.copy(head.quaternion)
      } else if (side > 0 && live.gun) {
        // A keyboard player with a gun holds it out in front, pointing where they look
        scratch.position.set(0.26, -0.24, -0.5).applyQuaternion(head.quaternion).add(head.position)
        scratch.rotation.copy(head.quaternion)
      } else if (live.trick && (side < 0) === (live.trick.hand === 'left')) {
        // Up in front of them, for everybody to have a look at
        scratch.position.set(side * 0.25, -0.27, -0.46).applyQuaternion(head.quaternion).add(head.position)
        scratch.rotation.copy(head.quaternion)
      } else if (side < 0 && live.pocket === 'left') {
        // Held up where they can both see it
        scratch.position.set(-0.3, -0.34, -0.36).applyQuaternion(head.quaternion).add(head.position)
        scratch.rotation.copy(head.quaternion)
      } else if (side < 0 && live.outfit === 'waitersuit') {
        // Across the front, with a cloth on it
        scratch.position.set(-0.04, 0.14, -0.37).applyQuaternion(body.quaternion).add(body.position)
        scratch.rotation.copy(body.quaternion).multiply(SERVING)
      } else {
        // Keyboard players have no tracked hands, so their arms hang from the shoulders
        scratch.position.set(side * 0.42, -0.16, -0.12 + side * swing).applyQuaternion(body.quaternion).add(body.position)
        scratch.rotation.copy(body.quaternion).multiply(FINGERS_DOWN)
      }
      hand.position.lerp(scratch.position, rag ? 1 : follow)
      hand.quaternion.slerp(scratch.rotation, follow)

      scratch.shoulder.set(side * 0.29, 0.38, 0).applyQuaternion(body.quaternion).add(body.position)
      scratch.elbow.set(side * 0.1, -0.1, 0.09).applyQuaternion(body.quaternion)
      scratch.elbow.addScaledVector(scratch.shoulder, 0.5).addScaledVector(hand.position, 0.5)
      scratch.shoulders[index].copy(scratch.shoulder)
      const stump = stumps.current[index]
      if (stump) { stump.position.copy(scratch.shoulder); stump.quaternion.setFromUnitVectors(UP, isTorn(missing, ARMS[index]) ? scratch.direction.set(side * 0.9, -0.35, 0).normalize().applyQuaternion(body.quaternion) : scratch.direction.copy(scratch.elbow).sub(scratch.shoulder).normalize()) }
      placeLimb(upperArms.current[index], scratch.shoulder, scratch.elbow, scratch.direction)
      placeLimb(forearms.current[index], scratch.elbow, hand.position, scratch.direction)
      elbows.current[index]?.position.copy(scratch.elbow)
      placeShotLimb(shotUpper.current[index], scratch.shoulder, scratch.elbow)
      placeShotLimb(shotFore.current[index], scratch.elbow, hand.position)
      const torn = shotHand.current[index]
      if (torn) { torn.position.copy(hand.position); torn.quaternion.setFromUnitVectors(UP, scratch.direction.copy(hand.position).sub(scratch.elbow).normalize()) }
      for (const worn of side < 0 ? [blower.current] : [strapped.current, timed.current]) {
        if (!worn) continue
        // On top of the forearm by its straps, like the player's own. A hand that only hangs there has its back to the front.
        const node = worn, y = scratch.direction.copy(hand.position).sub(scratch.elbow).normalize(), z = scratch.aim.set(0, 1, 0).applyQuaternion(hand.quaternion).addScaledVector(y, -y.dot(scratch.aim)).normalize()
        node.quaternion.setFromUnitVectors(UP, y); scratch.from.set(0, 0, 1).applyQuaternion(node.quaternion); node.quaternion.premultiply(scratch.rotation.setFromUnitVectors(scratch.from, z))
        node.position.copy(scratch.elbow).lerp(hand.position, node === timed.current ? 0.7 : 0.5).addScaledVector(z, node === timed.current ? 0 : 0.08)
        if (side < 0) node.position.addScaledVector(y, -0.04)
      }
      const [upper, fore, palm] = [shapes[2 + index], shapes[4 + index], shapes[6 + index]]
      // Nothing can be got hold of that is not there
      if (isTorn(missing, side < 0 ? 'left-arm' : 'right-arm')) { scratch.elbow.copy(scratch.shoulder); for (const p of [upper, fore, palm]) { p.a.set(0, -99, 0); p.b.copy(p.a) } } else { upper.a.copy(scratch.shoulder); upper.b.copy(scratch.elbow); fore.a.copy(scratch.elbow); fore.b.copy(hand.position); palm.a.copy(hand.position); palm.b.copy(hand.position) }
      if (side > 0 && doll.current) {
        doll.current.position.set(0.03, 0.02, 0).applyQuaternion(body.quaternion).add(scratch.shoulder)
        doll.current.quaternion.copy(body.quaternion).multiply(HALF_TURN)
      }
    })
    placed.current = true

    // ---- Somewhere for bullets to land, unless there is nobody to be seen
    shapes[0].a.copy(head.position).y += HEAD_LIFT; if (live.limbs?.head) shapes[0].a.y = -99; shapes[0].b.copy(shapes[0].a)
    shapes[1].a.set(0, 0.12, 0).applyQuaternion(body.quaternion).add(body.position); shapes[1].b.set(0, 0.28, 0).applyQuaternion(body.quaternion).add(body.position)
    if (inBtm(live.map) || room) {
      const { eyes, mouth, ahead } = scratch.face, skull = shapes[0].a
      eyes.forEach((eye, i) => eye.set(SIDES[i] * EYE_AT.x, EYE_AT.y, EYE_AT.z).multiplyScalar(HEAD_RADIUS).applyQuaternion(head.quaternion).add(skull))
      mouth.set(0, MOUTH_AT.y, MOUTH_AT.z).multiplyScalar(HEAD_RADIUS).applyQuaternion(head.quaternion).add(skull); ahead.set(0, 0, -1).applyQuaternion(head.quaternion)
      scratch.belly.set(...BELLY_AT).applyQuaternion(body.quaternion).add(body.position); scratch.neck.set(0, 0.44, 0).applyQuaternion(body.quaternion).add(body.position); scratch.throat.copy(skull).y -= HEAD_RADIUS * (0.8 + byHead * 0.34)
      if (!own && !room) mallRun.faces.set(id, scratch.face)
    }
    // ---- And soaks through, the way the dummy does. Whoever has just got up again has none of it on them.
    if (burst.current && !live.hunt?.burst) beating.mend(id); burst.current = !!live.hunt?.burst
    if (rootRef.current?.visible && away < LEAKS_WITHIN) soak(soaking, { marks: beating.of(id), torn: live.hunt?.torn ?? 0, pulled: pulledOff(live), health: live.hunt?.health ?? 100, skull: isRuined(live.ruin, 'head'), chest: isRuined(live.ruin, 'chest'), shot: SIDES.map((_, i) => [isRuined(live.ruin, LIMBS.fore[i]), isRuined(live.ruin, LIMBS.hand[i])] as const) as [readonly [boolean, boolean], readonly [boolean, boolean]] }, Math.min(delta, 0.05))
    // ---- Everything that is missing leaks
    if (!own && !room && away < LEAKS_WITHIN && rootRef.current?.visible) {
      const dt = Math.min(delta, 0.05), leak = (at: Vector3, x: number, y: number, z: number, power: number) => blood.leak(at, scratch.aim.set(x, y, z).applyQuaternion(body.quaternion), dt, power)
      SIDES.forEach((side, i) => {
        const strain = pullOn(live.hunt, ARMS[i])?.strain ?? 0
        if (isTorn(live.hunt?.torn, ARMS[i])) leak(scratch.shoulders[i], side, -0.2, -0.1, 1)
        else if (strain > 0.34) leak(scratch.shoulders[i], side, -0.6, 0, strain * 0.6)
        else if (live.ruin) { const shape = shapes[isRuined(live.ruin, LIMBS.upper[i]) ? 2 + i : isRuined(live.ruin, LIMBS.fore[i]) ? 4 + i : 6 + i]; if (isRuined(live.ruin, LIMBS.upper[i]) || isRuined(live.ruin, LIMBS.fore[i]) || isRuined(live.ruin, LIMBS.hand[i])) leak(shape.b, 0, -1, -0.1, 0.55) }
        if (isTorn(live.hunt?.torn, EYES[i])) leak(scratch.face.eyes[i], 0, -0.3, -1, 0.22)
      })
      if (isTorn(live.hunt?.torn, 'belly') || pullOn(live.hunt, 'belly')) leak(scratch.belly, 0, -0.4, -1, 0.8)
      if (byHead > 0.34) leak(scratch.neck, 0, 1, 0, byHead)
      // Pulling one of their own off
      const own = live.limbs?.pull; if (own && own[0] < 2 && size === 1) { const far = Math.min(1, Math.hypot(own[1], own[2], own[3]) / 0.4); if (far > 0.12) leak(scratch.shoulders[own[0]], own[0] ? 1 : -1, -0.2, -0.2, far * 1.4) }
    }
    if (!own && !room && players === vrMultiplayer.players) { if (rootRef.current?.visible) targets.set(id, shapes); else targets.delete(id) }

    // ---- What they are playing with
    if ((live.notes ?? 0) !== notes.current) {
      notes.current = live.notes ?? 0
      if (!own && live.playing) from({ x: head.position.x, y: head.position.y - 0.4, z: head.position.z }, () => playBassSound(noteOf(notes.current + 255), Math.max(0, 1 - away / 32) ** 1.6))
    }
    blow(!own && !!live.blowing && !!live.gear?.includes('bubblegun') && !!rootRef.current?.visible, delta, (at, aim) => {
      if (nozzle.current) { nozzle.current.updateWorldMatrix(true, false); nozzle.current.getWorldPosition(at); aim.copy(UP).applyQuaternion(nozzle.current.getWorldQuaternion(scratch.rotation)) } else at.copy(head.position)
      if (!live.leftHand.visible) aim.set(0, 0, -1).applyQuaternion(head.quaternion)
    }, scratch, Math.max(0, 1 - away / 10))
  })

  /** Both ends of something of theirs that somebody has the far end of */
  const ends = (limb: Limb, at: Vector3) => (from: Vector3, to: Vector3) => {
    const pull = rootRef.current?.visible ? pullOn((players.get(id) ?? player).hunt, limb) : null
    if (!pull) return null
    from.copy(at); to.copy(room ? at : mallRun.clawNear(pull.hand, at))
    return pull.strain
  }
  const seen = room?.seen ?? 1, underfoot = useMemo<Ground>(() => { const ground = groundOf(player.map), at = new Vector3(); return seen === 1 ? ground : { contact: () => null, floor: p => ground.floor(at.copy(p).multiplyScalar(seen)) / seen } }, [player.map, seen])
  // What they are missing now, and not what they were missing when whoever draws this last had a look
  const news = (players.get(id) ?? player).limbs, swaps = swapsIn(news), headless = !!news?.head
  const gone = (limb: Limb) => isTorn(torn, limb) || popped && (limb === 'left-eye' || limb === 'right-eye'), has = (limb: Limb) => !!(pulled & 1 << PULLED.indexOf(limb))
  const glow = (player.neonGlow ?? 0) * GLOW_STRENGTH, lost = (part: Part) => isRuined(player.ruin, part)
  const bare = player.outfit === 'skeleton' || worn > 2, survivor = !bare && (player.outfit === 'survivor' || worn > 1), ribs = bare || worn > 1, cuts = Math.max(player.scratches ?? 0, survivor ? 3 : 0), glove = !!player.gear?.includes('moltenglove'), loud = () => isMuted || gone('mouth') ? 0 : (players.get(id) ?? player).speaking
  /** Whether an arm of theirs is only the bones of one */
  const bony = (index: number) => bare || worn > 1 || (survivor || worn > 0) && index === 1

  return (
    <group ref={rootRef}>
      {/* VR Headset Tracked Head & 3D Nametag */}
      <group ref={headRef}><group ref={floating} position={[0, HEAD_LIFT, 0]}>
        <group position={[0, tagHeight(player.cosmetic, player.outfit) + (room && room.seen < 1 ? 0.12 : 0), 0]} scale={room ? room.seen < 1 ? 2.6 : room.seen > 1 ? 0.4 : 1 : 1}>
          <NameTag name={isMuted ? `[MUTED] ${player.username}` : player.username} color={isMuted ? '#ff7788' : undefined} />
        </group>

        {inBtm(player.map) && <HealthBar id={player.id} players={players} above={tagHeight(player.cosmetic, player.outfit) + 0.2} />}

        <group visible={!headless}>
        {/* Head Mesh */}
        {bare ? <group rotation={[0, Math.PI, 0]}><Skull speaking={loud} fresh={worn > 2} jawless={gone('mouth')} /><SkullEyes missing={[!!player.painting || gone('left-eye') || has('left-eye'), !!player.painting || gone('right-eye') || has('right-eye')]} /></group> : survivor ? <group rotation={[0, Math.PI, 0]}><TornHead color={player.color} glow={glow} speaking={loud} jawless={gone('mouth')} blind={gone('left-eye') || has('left-eye')} /></group> : <mesh castShadow ref={node => { frames.head = node }}>
          <sphereGeometry args={[HEAD_RADIUS, 32, 26]} />
          <Skin outfit={player.outfit} color={player.color} glow={glow} metalness={0.2} roughness={0.48} wounds={soaking.head} />
        </mesh>}

        {/* Animated Face Drawing with blinking and speech tracking */}
        {/* The drawing and the headwear face +Z but players look down -Z */}
        <group rotation={[0, Math.PI, 0]}>
          {cuts > 1 && !bare && <BodyScratches radius={HEAD_RADIUS} wide={0.8} tall={1.2} turn={survivor ? [0.3, -1.25, 0.2] : [0.15, 1.15, 0]} />}
          {!bare && player.cosmetic !== 'coilmask' && !visored(player.outfit, player.cosmetic) && <FaceDrawing blacked={player.painting} half={survivor} speaking={isMuted || gone('mouth') ? 0 : speaking} radius={HEAD_RADIUS + 0.004} paint={paint} bulge={() => { const pulled = bulgeOf(player.id); return pulled[0] || pulled[1] ? pulled : eyesOut(player.id) }} missing={[survivor || gone('left-eye') || has('left-eye'), gone('right-eye') || has('right-eye')]} />}
          {gone('mouth') && !bare && !survivor && <Suspense fallback={null}><GrossMouth radius={HEAD_RADIUS + 0.004} color={player.color} loud={() => isMuted ? 0 : (players.get(id) ?? player).speaking} /></Suspense>}
          {EYES.map((eye, i) => (gone(eye) || has(eye)) && !bare && !(survivor && !i) && <Suspense key={eye} fallback={null}><Socket radius={HEAD_RADIUS + 0.006} side={i ? -1 : 1} /></Suspense>)}
          {player.outfit === 'dragonoutfit' && !bare && <group position={[0, -HEAD_RADIUS * 0.34, HEAD_RADIUS * 0.96]}><DragonBreath loud={loud} /></group>}
          {lost('head') && <Suspense fallback={null}><BrokenSkull radius={HEAD_RADIUS + 0.004} /></Suspense>}
          {!lost('head') && <group position={[0, 0.46 * HAT_SCALE, 0]} scale={HAT_SCALE}><HeadCosmetic item={player.cosmetic} paint={paint} speaking={isMuted || gone('mouth') ? 0 : speaking} />{player.outfit === 'astronaut' && underGlass(player.cosmetic) && <Helmet />}{visored(player.outfit, player.cosmetic) && <GuardHelm />}{hooded(player.outfit, player.cosmetic) === 'raincoat' && <RainHood />}{hooded(player.outfit, player.cosmetic) === 'dragonoutfit' && <DragonHood />}{cracked(player.outfit, player.cosmetic) && <CrackedHalo />}{beachShades(player.outfit, player.cosmetic) && <Sunglasses />}</group>}
        </group>
        </group>
      </group></group>
      {headless && <OpenWound radius={0.115} ground={underfoot} shrunk={room?.seen} drops={room?.seen} at={(seat, way) => { const body = bodyRef.current; if (!body || !rootRef.current?.visible) return false; seat.set(0, 0.475, 0).applyQuaternion(body.quaternion).add(body.position); way.set(0, 1, 0).applyQuaternion(body.quaternion); return true }} />}
      {headless && <OpenSocket radius={0.115} colour={player.color} at={(seat, way) => { const body = bodyRef.current; if (!body) return false; seat.set(0, 0.475, 0).applyQuaternion(body.quaternion).add(body.position); way.set(0, 1, 0).applyQuaternion(body.quaternion); return true }} />}

      {/* Shoulder doll, dressed like its owner */}
      {player.plushie && <group ref={doll} scale={0.14}><MiniAvatar color="#ffffff" speaking={isMuted ? 0 : speaking} equipped={player.cosmetic} ragdoll /></group>}

      <GlowHalo color={player.color} glow={player.neonGlow ?? 0} follow={headRef} />

      {/* Procedural Torso following Head */}
      <group ref={bodyRef}>
        {ribs ? <group rotation={[0, Math.PI, 0]}><BoneTrunk fresh={worn > 0} /></group> : <><mesh position={[0, 0.2, 0]} castShadow ref={node => { frames.chest = node }}>
          <capsuleGeometry args={[0.24, 0.12, 10, 24]} />
          <Skin outfit={player.outfit} color={player.color} glow={glow} metalness={0.35} roughness={0.5} wounds={soaking.torso} spread={1.45} />
        </mesh>
        <mesh position={[0, 0.22, -0.18]} scale={[1, 1, 0.35]}>
          <sphereGeometry args={[0.19, 16, 12]} />
          <Skin outfit={player.outfit} color={player.color} glow={glow} metalness={0.4} roughness={1} wounds={soaking.bump} spread={1.45} />
        </mesh></>}
        {survivor && !ribs && <group rotation={[0, Math.PI, 0]}><SurvivorMarks /></group>}
        {!!player.scratches && !ribs && <BodyScratches radius={0.25} wide={1.3} tall={1.5} turn={[0, Math.PI + 0.25, 0.3]} place={[0, 0.22, -0.012]} />}
        {player.cosmetic === 'beanie' && <group position={[0, 0.2 - 0.72 * CLOTHES_SCALE[1], 0]} rotation={[0, Math.PI, 0]} scale={CLOTHES_SCALE}><CardboardSign /></group>}
        {player.outfit && player.outfit !== 'none' && !isBody(player.outfit) && !worn && <group position={[0, 0.2 - 0.72 * CLOTHES_SCALE[1], 0]} rotation={[0, Math.PI, 0]} scale={CLOTHES_SCALE}><BodyCosmetic item={player.outfit} /></group>}
        {lost('chest') && !ribs && <group position={[0, 0.21, -0.252]} rotation={[0, Math.PI, 0]} scale={1.3}><Suspense fallback={null}><OpenChest emptied={false} /></Suspense></group>}
        {(gone('belly') || has('belly')) && !ribs && <group position={[...BELLY_AT]} rotation={[0, Math.PI, 0]} scale={1.25}><Suspense fallback={null}><BellyHole /></Suspense></group>}
        <OnBack gear={player.gear} playing={!!player.playing} />
        {(player.cosmetic === 'buscap' || player.gear?.includes('toybus')) && <group position={[0, 0.04, 0]}><TrickBelt r={0.23} bus={() => !!player.gear?.includes('toybus') && (players.get(id) ?? player).trick?.what !== 'toybus'} punch={() => player.cosmetic === 'buscap' && (players.get(id) ?? player).trick?.what !== 'puncher'} /></group>}
        {player.gear?.includes('poisonbottle') && <group position={[0, 0.03, 0]}><TippleBelt r={0.226} bottle={() => !(players.get(id) ?? player).tipple?.bottle} cup={() => !(players.get(id) ?? player).tipple?.cup} /></group>}
      </group>

      {/* Arms: shoulder to elbow to hand */}
      {SIDES.map((side, index) => {
        const swapped = swaps[index], coming = news?.pull?.[0] === index, capped = !swapped && !!news && !news.arms[index], off = isTorn(torn, side < 0 ? 'left-arm' : 'right-arm') && !capped
        return <group key={side}>
          {(off || bony(index) && !bare) && <group ref={node => { stumps.current[index] = node }}><Suspense fallback={null}><Stump radius={off ? 0.1 : 0.098} bone={off ? 1.5 : 0.7} skinColor={player.color} />{off && <LiveEnds radius={0.095} />}</Suspense></group>}
          <group visible={!off && !swapped && !coming && !capped && !trunk && !has(ARMS[index])}>
          {(lost(LIMBS.upper[index]) || lost(LIMBS.fore[index]) || lost(LIMBS.hand[index])) && <Suspense fallback={null}>
            {lost(LIMBS.upper[index]) && <ShotLimb radius={0.08} color={player.color} place={node => { shotUpper.current[index] = node }} />}
            {lost(LIMBS.fore[index]) && <ShotLimb radius={0.068} color={player.color} place={node => { shotFore.current[index] = node }} />}
            {lost(LIMBS.hand[index]) && <group ref={node => { shotHand.current[index] = node }}><Stump radius={0.066} skinColor={player.color} /></group>}
          </Suspense>}
          <mesh ref={node => { upperArms.current[index] = node; frames[side < 0 ? 'left-arm' : 'right-arm'] = node }} visible={!lost(LIMBS.upper[index])} castShadow>
            {bony(index) ? <Bone of="upper-metre" fresh={survivor || worn > 0} /> : <><cylinderGeometry args={[0.075, 0.085, 1, 14]} />
            <LimbWear outfit={player.outfit} part="upper" top={0.075} bottom={0.085} />{!!player.cloud && <CloudFluff step={player.cloud} top={0.075} bottom={0.085} seed={index + 1} stretch={0.3} />}{cuts > 2 && <LimbScratches top={0.075} bottom={0.085} height={0.8} wrap={Math.PI * 2} turns={2} />}
            <Skin outfit={player.outfit} color={dusted(player.color, player.cloud ?? 0)} glow={glow} roughness={0.42} wounds={soaking.uppers[index]} trickles={3} /></>}
          </mesh>
          <mesh ref={node => { elbows.current[index] = node }} visible={!bony(index)}>
            <sphereGeometry args={[0.085, 12, 10]} />
            <meshStandardMaterial color="#53605e" metalness={0.7} />
          </mesh>
          <mesh ref={node => { forearms.current[index] = node; frames[side < 0 ? 'left-forearm' : 'right-forearm'] = node }} visible={!lost(LIMBS.fore[index])} castShadow>
            {bony(index) ? <Bone of="fore-metre" fresh={survivor || worn > 0} /> : <><cylinderGeometry args={[0.06, 0.075, 1, 14]} />
            <LimbWear outfit={player.outfit} part="fore" top={0.06} bottom={0.075} />{!!player.cloud && <CloudFluff step={player.cloud} top={0.06} bottom={0.075} seed={index + 4} stretch={0.3} />}{cuts > index && <LimbScratches top={0.06} bottom={0.075} height={0.8} wrap={Math.PI * 2} turns={2} />}
            <Skin outfit={player.outfit} color={dusted(player.color, player.cloud ?? 0)} glow={glow} roughness={0.42} wounds={soaking.fores[index]} trickles={3} /></>}
          </mesh>
          <group ref={node => { hands.current[index] = node }}>
            {!lost(LIMBS.hand[index]) && (index && glove ? <IronGlove on={() => !!(players.get(id) ?? player).glowing} indoors={!inBtm(player.map)} /> : bony(index) ? <group scale={[-side, 1, 1]}><BoneHand fresh={survivor || worn > 0} /></group> : <RemoteHand side={side} color={dusted(player.color, player.cloud ?? 0)} glow={glow} outfit={player.outfit} />)}
            {player.playing === (side < 0 ? 'left' : 'right') && <HeldBass side={side} struck={() => notes.current} />}
            {player.gun && (side < 0) === !!player.gunLeft && <GunModel gun={player.gun} />}
          </group>
          </group>
        </group>
      })}
      {/* Arms that were somebody else's, and shoulders with nothing on them */}
      {!!news && SOCKETS.map(i => {
        const mine = news.pull?.[0] === i && news.arms[i] === 'own', fit = swaps[i] ?? (mine ? { kind: 'arm' as const, colour: player.color } : null), side = i % 2 ? 1 : -1, body = () => bodyRef.current, now = () => (players.get(id) ?? player).limbs, comes = () => now()?.pull?.[0] === i, stands = () => i > 1 && !!now()?.legs, how = () => ((now()?.legs ?? 1) - 1) as Crawl
        const socket = (seat: Vector3) => i < 2 ? seat.copy(scratch.shoulders[i]) : seat.set(side * 0.25, 0.12, 0.1).applyQuaternion(bodyRef.current!.quaternion).add(bodyRef.current!.position)
        if (!fit) return i < 2 && !news.arms[i] ? <Fragment key={i}>{!own && <OpenWound radius={0.1} ground={underfoot} shrunk={room?.seen} drops={room?.seen} at={(seat, way) => { const b = body(); if (!b || !rootRef.current?.visible) return false; seat.set(side * 0.2, 0.31, 0).applyQuaternion(b.quaternion).add(b.position); way.set(side, 0.12, 0).applyQuaternion(b.quaternion); return true }} />}<OpenSocket radius={0.1} colour={player.color} at={(seat, way) => { const b = body(); if (!b) return false; seat.set(side * 0.2, 0.31, 0).applyQuaternion(b.quaternion).add(b.position); way.set(side, 0.32, 0).applyQuaternion(b.quaternion); return true }} /></Fragment> : null
        if (trunk) return null
        const long = lengthOf(fit.kind)
        return <Fragment key={`${i}${news.arms[i]}${fit.cut ?? ''}`}><FittedArm side={side} kind={fit.kind} colour={fit.colour} cut={fit.cut} bare={i > 1} knee={(seat, hand, out) => { if (!stands()) return false; odds.current.gait.knee(side > 0 ? 1 : 0, how(), seat, hand, yawIn(bodyRef.current!.quaternion), long.upper, long.fore, out); return true }} working={() => !own && !!((players.get(id) ?? player).limbs?.on ?? 0) && !!((players.get(id) ?? player).limbs!.on! & 1 << i)} open={() => { const on = (players.get(id) ?? player).limbs?.on ?? 0; return on & 1 << i ? on & 4 << i ? 2 : 1 : 0 }} at={(seat, hand, turn) => {
          const b = body(), main = hands.current[i % 2]; if (!b || !main || !rootRef.current?.visible) return false
          socket(seat)
          turn.copy(main.quaternion); const live = players.get(id) ?? player, tracked = (side < 0 ? live.leftHand : live.rightHand).visible
          if (i < 2) { hand.copy(main.position); if (!tracked && fit.kind === 'wing' && live.limbs?.on) { hand.set(side * 0.74, -0.2, -0.3).applyQuaternion(headRef.current!.quaternion).add(headRef.current!.position); turn.copy(headRef.current!.quaternion) } } else { extraHand(i as 2 | 3, live.limbs?.arms[i - 2] ? main.position : null, headRef.current!.position, yawIn(b.quaternion), hand); if (!tracked && fit.kind !== 'arm') { hand.set(side * 0.47, -0.52, -0.55).applyQuaternion(headRef.current!.quaternion).add(headRef.current!.position); turn.copy(headRef.current!.quaternion) } }
          // Nobody without a headset says where their hands are, so it is as long as it is
          if (i < 2 && isGraft(fit.kind) && !tracked) hand.sub(seat).multiplyScalar(REACH).add(seat)
          if (stands()) { odds.current.gait.foot(side > 0 ? 1 : 0, how(), seat, yawIn(b.quaternion), odds.current.floor, long.upper + long.fore, performance.now() / 1000, hand); turn.copy(b.quaternion) }
          if (comes()) { seat.add(odds.current.off); if (!tracked) hand.add(odds.current.off) }
          return true
        }} />{news.pull?.[0] === i && <Strands at={(seat, end) => { if (!comes() || !bodyRef.current || !rootRef.current?.visible) return null; socket(seat); end.copy(seat).add(odds.current.off); return Math.min(1, odds.current.off.length() / 0.55) }} />}</Fragment>
      })}
      {/* Whatever somebody has the other end of */}
      {ARMS.map((arm, i) => has(arm) && <StretchedArm key={arm} color={player.color} ends={ends(arm, scratch.shoulders[i])} />)}
      {EYES.map((eye, i) => has(eye) && <PulledEye key={eye} ends={ends(eye, scratch.face.eyes[i])} floor={mallFloor} />)}
      {has('head') && <StretchedNeck color={player.color} ends={(from, to) => { const pull = ends('head', scratch.neck)(from, to); to.copy(scratch.throat); return pull }} />}
      {(has('belly') || gone('belly')) && [0, 1].map(i => <Rope key={i} kind="gut" links={34} link={0.072} r={0.044 - i * 0.011} floor={mallFloor} tie={(from, to) => {
        const pull = ends('belly', scratch.belly)(from, to)
        if (pull === null) from.copy(scratch.belly)
        from.x += i * 0.03; to.y -= i * 0.06
        return !rootRef.current?.visible ? 'gone' : pull === null ? 'start' : 'both'
      }} />)}
      {player.gear?.includes('babyap3x') && <TheirBuddy player={player} players={players} loud={() => isMuted ? 0 : (players.get(id) ?? player).speaking} seat={(at, turn) => { const body = bodyRef.current; if (!body || !rootRef.current?.visible) return false; at.copy(scratch.shoulders[0]).y += 0.075; const live = players.get(id) ?? player, x = at.x - live.head.position[0], z = at.z - live.head.position[2], out = 0.06 / (Math.hypot(x, z) || 1); at.x += x * out; at.z += z * out; /* There is not room up there for two heads */ turn.copy(body.quaternion); return true }} />}
      {player.gear?.includes('minijackpot') && <ShoulderJackpot indoors={!inBtm(player.map)} held={(at, turn) => {
        const live = players.get(id) ?? player, body = bodyRef.current; if (!body || !rootRef.current?.visible) return false
        const hand = live.pocket && hands.current[live.pocket === 'left' ? 0 : 1]
        if (live.toy) { at.set(...live.toy); turn.copy(body.quaternion); return 'flying' }
        if (hand) { at.copy(hand.position); turn.copy(hand.quaternion); return (live.pocket === 'left' ? live.leftHand : live.rightHand).visible ? 'tracked' : 'shown' }
        // On the outside of their upper arm, holding on
        const elbow = elbows.current[0]?.position ?? scratch.shoulders[0]; at.copy(scratch.shoulders[0]).lerp(elbow, 0.55); at.add(scratch.aim.set(-0.12, 0, 0).applyQuaternion(body.quaternion)); turn.copy(body.quaternion).multiply(OUTWARD); return 'arm'
      }} />}
      {player.outfit === 'waitersuit' && <HangingNapkin r={0.098} wide={0.19} long={0.3} along={(elbow, wrist) => { const a = elbows.current[0], hand = hands.current[0]; if (!a || !hand || !rootRef.current?.visible || gone('left-arm') || has('left-arm') || lost(LIMBS.fore[0])) return false; elbow.copy(a.position); wrist.copy(hand.position); return true }} />}
      {player.gear?.includes('poisonbottle') && <TheirTipple live={() => players.get(id) ?? player} hands={hands} there={() => !!rootRef.current?.visible} />}
      {(player.cosmetic === 'buscap' || player.gear?.includes('toybus')) && <TheirTrick live={() => players.get(id) ?? player} hands={hands} there={() => !!rootRef.current?.visible} />}
      {player.gear?.includes('shadowpet') && <TheirPet live={() => players.get(id) ?? player} players={players} seat={(at, turn) => { const body = bodyRef.current; if (!body || !rootRef.current?.visible) return false; at.set(0.16, 0.36, 0.11).applyQuaternion(body.quaternion).add(body.position); turn.copy(body.quaternion); return true }} />}
      {player.gear?.includes('bubblegun') && <group ref={blower}><BubbleGun nozzle={nozzle} /></group>}
      {player.gear?.includes('shrinkwatch') && <group ref={timed}><TheirShrinkWatch r={0.074} small={() => { const live = players.get(player.id) ?? player; return !!(live.small || live.tiny) }} /></group>}
      {player.gear?.includes('anchorfidget') && <><group ref={strapped} visible={!player.fidget}><StrappedAnchor /></group><SwingingAnchor from={at => {
        const live = players.get(id) ?? player, hand = live.fidget && hands.current[live.fidget === 'left' ? 0 : 1]
        if (!hand || !rootRef.current?.visible) return false
        at.set(0, -0.03, -0.045).applyQuaternion(hand.quaternion).add(hand.position); return true
      }} /></>}
    </group>
  )
}

/** Hand in controller space: fingers point down -Z, back of the hand up, thumb toward the body */
function RemoteHand({ side, color, glow, outfit }: { side: -1 | 1; color: string; glow: number; outfit?: NetworkPlayer['outfit'] }) {
  return <mesh castShadow geometry={handShape(side)} dispose={null}><Skin outfit={outfit} part="hand" color={color} glow={glow} roughness={0.4} /></mesh>
}
/**
 * Somebody whose watch has made them small, anywhere that is not Colossal. They say where they really are, so that is made ten times
 * further off and ten times bigger all round for whoever draws people, and then the lot of it is a tenth of the size.
 */
function Little({ player, players, isMuted }: { player: NetworkPlayer; players: Map<string, NetworkPlayer>; isMuted: boolean }) {
  const one = useMemo(() => new Map<string, NetworkPlayer>(), []), v = useMemo(() => ({ eye: new Vector3(), at: new Vector3() }), []), away = useRef(5)
  const grown = (live: NetworkPlayer): NetworkPlayer => { const big = (part: NetworkPlayer['head']): NetworkPlayer['head'] => ({ ...part, position: [part.position[0] / SMALL, part.position[1] / SMALL, part.position[2] / SMALL] }); return { ...live, map: 'colossal', tiny: true, gut: undefined, cart: undefined, head: big(live.head), leftHand: big(live.leftHand), rightHand: big(live.rightHand) } }; if (!one.size) one.set(player.id, grown(player))
  useFrame(({ camera }) => { const live = players.get(player.id) ?? player; one.set(player.id, grown(live)); away.current = camera.getWorldPosition(v.eye).distanceTo(v.at.set(...live.head.position)) }, -0.5)
  return <group scale={SMALL} name="little"><SingleRemoteVRPlayer player={player} players={one} isMuted={isMuted} room={{ seen: SMALL, heard: () => away.current }} /></group>
}
/** A palm, three fingers and a thumb, all in one: there are two of these on everybody in the room */
const madeHands = new Map<number, BufferGeometry>()
function handShape(side: -1 | 1) {
  let shape = madeHands.get(side); if (shape) return shape
  const at = new Matrix4(), turn = new Quaternion(), put = (g: BufferGeometry, place: [number, number, number], [x, y, z]: [number, number, number], size: [number, number, number] = [1, 1, 1]) => g.applyMatrix4(at.compose(new Vector3(...place), turn.setFromEuler(new Euler(x, y, z)), new Vector3(...size)))
  shape = mergeGeometries([
    put(new SphereGeometry(0.085, 16, 12), [0, 0, 0], [0, 0, 0], [1, 0.6, 1]),
    ...[-0.045, 0, 0.045].map(x => put(new CapsuleGeometry(0.022, 0.07, 4, 8), [x, 0, -0.1], [Math.PI / 2, 0, 0])),
    // Out of the inside edge of the palm, and then forwards: the end of it is nearer the other hand than the root of it is
    put(new CapsuleGeometry(0.023, 0.06, 4, 8), [-side * 0.094, -0.006, -0.03], [Math.PI / 2, 0, -side * 0.72]),
  ]); madeHands.set(side, shape); return shape
}
