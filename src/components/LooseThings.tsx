import { wreckage } from '@/lib/wreckage'
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { SPLAT, type Company } from '@/lib/bobWalk'
import { carts } from '@/lib/carts'
import { carry, GRAB, REMIND } from '@/lib/carry'
import { clutterIn } from '@/lib/clutter'
import { beating } from '@/lib/beating'
import { targets } from '@/lib/duel'
import { from, playGrabSound, playKnockOf, playSwipeSound } from '@/lib/gameSounds'
import type { Ground } from '@/lib/ground'
import { table } from '@/lib/lastCallTable'
import { colossal } from '@/lib/colossal'
import { buzz } from '@/lib/haptics'
import { extraHand, isLimb, limbs, tipOf, yawIn, bodyLook, eyesOf } from '@/lib/limbs'
import { BENCHED, COUNTER, restock } from '@/lib/limbWork'
import { hollow, isClutter, loose, throwOf, type Happened, type Thing } from '@/lib/loose'
import { goOff, handBusy, holding, knock, letGo, onBoom, pickUp, put, wentOff } from '@/lib/looseWork'
import { isWaiting } from '@/lib/mall'
import { placeAt } from '@/lib/mallLook'
import { isMonsterNow, mallRun } from '@/lib/mallRun'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { pushed } from '@/lib/moved'
import { brief, briefTurn, MOST_AT_ONCE, type BobNews, type Play, type ThingKind } from '@/lib/playNews'
import { GRINDER, inSandbox, LANE_GORDONS, levers, PRESS, SANDBOX, SAWS } from '@/lib/sandbox'
import { PAINTED, thingShapes } from '@/lib/thingShapes'
import { nightShift } from '@/lib/nightShift'
import { nutClutter } from '@/lib/nuthouse'
import { DollFigure } from './DollFigure'
import { LooseLimb, LooseNoggin } from './LimbModels'
import { Stump } from './Gore'
import { knuckle } from './Torn'
import { LiveEnds, SpineTail } from './Wiring'
import { mallFloor } from '@/lib/mall'
import { gore } from '@/lib/fleshTone'

const nothing = () => {}, ROOM = 96, SIDES = ['left', 'right'] as const
/** Milliseconds a Bob stays down for, and one in the lane, where people are waiting */
const NAP = { about: 8000, lane: 3000 } as const
const matrix = new Matrix4(), ONE = new Vector3(1, 1, 1), GONE = new Matrix4().makeScale(0, 0, 0), tint = new Color()

/** Everything that is one solid piece, one draw to each kind */
function Pieces() {
  const meshes = useMemo(() => { const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.08 }); return thingShapes().map(([kind, shape]) => { const mesh = new InstancedMesh(shape, material, ROOM); mesh.name = kind; mesh.count = 0; mesh.frustumCulled = false; mesh.raycast = nothing; mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.setColorAt(0, tint.set('#ffffff')); return mesh }) }, [])
  useEffect(() => () => { (meshes[0]?.material as MeshStandardMaterial).dispose(); for (const m of meshes) { m.geometry.dispose(); m.dispose() } }, [meshes])
  useFrame(() => {
    for (const mesh of meshes) mesh.count = 0
    for (const t of loose.things.values()) { const mesh = meshes.find(m => m.name === t.kind); if (!mesh || mesh.count >= ROOM) continue; mesh.setMatrixAt(mesh.count, matrix.compose(t.at, t.turn, ONE)); mesh.setColorAt(mesh.count, tint.set(PAINTED.has(t.kind) ? t.colour : '#ffffff')); mesh.count++ }
    for (const mesh of meshes) { mesh.visible = mesh.count > 0; if (!mesh.count) { mesh.setMatrixAt(0, GONE); continue } mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  })
  return <group>{meshes.map(m => <primitive key={m.name} object={m} />)}</group>
}
/** What a tow-hook leaves behind: a head, crosses and all, and whatever used to hold it on */
function LooseHead({ id }: { id: string }) {
  const root = useRef<Group>(null), colour = loose.things.get(id)?.colour ?? '#7d8288'
  useFrame(() => { const t = loose.things.get(id); if (root.current && t) { root.current.position.copy(t.at); root.current.quaternion.copy(t.turn) } })
  return <><group ref={root} name="severed-head">
    <mesh castShadow raycast={nothing}><sphereGeometry args={[0.26, 20, 16]} /><meshStandardMaterial color={colour} roughness={0.55} metalness={0.15} /></mesh>
    {[-1, 1].flatMap(s => [-1, 1].map(t => <mesh key={`${s}${t}`} position={[s * 0.088, 0.045, -0.246]} rotation={[-0.16, s * -0.34, t * 0.78]} raycast={nothing}><boxGeometry args={[0.095, 0.02, 0.012]} /><meshBasicMaterial color="#141416" /></mesh>))}
    <mesh position={[0, -0.09, -0.245]} rotation={[0.3, 0, 0]} raycast={nothing}><sphereGeometry args={[0.035, 10, 8]} /><meshBasicMaterial color={gore('#0a1440')} /></mesh>
    <group position={[0, -0.225, 0]} rotation={[Math.PI, 0, 0]}><Stump radius={0.105} skinColor={colour} bone={0} shake={() => 0.4} /><LiveEnds radius={0.07} /></group>
  </group><SpineTail joint={knuckle()} floor={mallFloor} neck={(at, down) => { const n = root.current; if (!n) return false; down.set(0, -1, 0).applyQuaternion(n.quaternion); at.copy(n.position).addScaledVector(down, 0.24); return true }} /></>
}
const chestOf = (id: string) => (shapes => shapes?.find(p => p.part === 'chest')?.b ?? null)(targets.get(id))

/**
 * Whatever is lying about, whoever is lying about, and picking up either of them. Grip does it in a headset, as near as anybody
 * can get to how it is really done. On a flat screen it is F, for whatever is in the middle of the view.
 */
export function LooseThings({ active, limbsOnly = false, map, ground, controllers, blocked, grabbing }: { active: boolean; /** Hands and F are for something else here, and arms and heads are all there is of this. Nobody is carried about. */ limbsOnly?: boolean; map: NetworkPlayer['map']; ground: Ground; controllers: Group[]; /** A hand with something else in it already */ blocked: (index: number) => boolean; /** F, once */ grabbing: () => boolean }) {
  const revision = useSyncExternalStore(loose.subscribe, () => loose.revision, () => 0), gl = useThree(s => s.gl), upstairs = map === 'cargo', bare = limbsOnly || map === 'ship' || map === 'clouds' || map.startsWith('challenge-')
  const s = useRef({ place: '', shut: [false, false], told: [0, 0], vr: false, seen: [false, false], near: [null, null] as [string | null, string | null], last: [new Vector3(), new Vector3()], going: [new Vector3(), new Vector3()], thuds: 0, walked: 0, /** Milliseconds: when the spare arms downstairs are next looked at */ stocked: 0 }), v = useMemo(() => ({ eye: new Vector3(), turn: new Quaternion(), aim: new Vector3(), at: [new Vector3(), new Vector3()], turns: [new Quaternion(), new Quaternion()], w: new Vector3() }), [])
  // What everybody else has been doing
  useEffect(() => {
    const hear = (who: string, play: Play, me: boolean) => {
      if (play.kind === 'carry') { if (!me) return; const news = carry.hear(who, play, performance.now()); if (news === 'taken') { playGrabSound(true); buzz('both', 0.8, 200) } if (news === 'dropped') { pushed.launch = { at: null, going: new Vector3(...play.going) }; buzz('both', 0.4, 120) } return }
      if (play.kind === 'boom') { wentOff(play.at); loose.hear(who, play); return }
      if (play.kind === 'hello') { if (vrMultiplayer.eldest(map, who) === vrMultiplayer.localId) { const things = [...loose.things.values()].filter(t => !isClutter(t.id) && !t.held && t.walks !== 'lane' || t.moved && !t.held && !t.up).slice(-MOST_AT_ONCE).map(t => t.news()); if (things.length) vrMultiplayer.play({ kind: 'add', things }, who) } return }
      loose.hear(who, play)
    }
    vrMultiplayer.onPlay.add(hear); return () => { vrMultiplayer.onPlay.delete(hear) }
  }, [map])
  useEffect(() => { const ask = setTimeout(() => vrMultiplayer.play({ kind: 'hello' }), 900); return () => { clearTimeout(ask); loose.empty() } }, [map])
  useEffect(() => () => { carry.reset(); limbs.reaching = false }, [map])
  useEffect(() => { onBoom.add(scare); return () => { onBoom.delete(scare) } }, [])

  const release = (hand: 0 | 1, going: Vector3) => { const id = carry.mine[hand]; if (!id) return; carry.mine[hand] = null; vrMultiplayer.play({ kind: 'carry', on: false, hand, going: brief(going.clampLength(0, 11)) }, id); playSwipeSound(0.5) }
  /** Whether that is somebody anybody could pick up. Nobody picks up the Monster, in the middle of a hunt. */
  const light = (id: string) => { const them = vrMultiplayer.players.get(id); return !!them && them.map === map && !carry.mine.includes(id) && carry.by?.who !== id && !them.hunt?.burst && !carts.safe(them) && (mallRun.sandbox || mallRun.match.phase !== 'hunt' || !isMonsterNow(id)) }
  const somebody = (score: (chest: Vector3) => number) => { let best: string | null = null, close = 0; for (const id of targets.keys()) { const chest = light(id) && chestOf(id); if (!chest) continue; const m = score(chest); if (m < close) { close = m; best = id } } return best }
  const seize = (id: string, hand: 0 | 1, now: number) => { carry.mine[hand] = id; s.current.told[hand] = now; vrMultiplayer.play({ kind: 'carry', on: true, hand, going: [0, 0, 0] }, id); playGrabSound(false); buzz(SIDES[hand], 0.8, 140) }

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05), now = performance.now(), x = s.current, vr = gl.xr.isPresenting, size = mallRun.size, me = vrMultiplayer.localId
    eyesOf(camera, v.eye); bodyLook(camera, v.turn); v.aim.set(0, 0, -1).applyQuaternion(v.turn); const f = limbs.flat, missing = [!!(limbs.gone & 1), !!(limbs.gone & 2)]
    const z = v.eye.z, place = upstairs ? 'nuthouse' : bare ? 'deck' : inSandbox(z) ? 'sandbox' : isWaiting(z) ? 'shop' : placeAt(z)
    if (place !== x.place) { x.place = place; loose.empty(); if (place === 'nuthouse') { x.stocked = now + 12000; for (const t of [...nutClutter(), ...BENCHED]) loose.add(t) } else if (place === 'sandbox') for (const t of [...LANE_GORDONS, ...COUNTER]) loose.add(t); else if (place !== 'beach' && place !== 'deck') for (const t of clutterIn(place === 'shop' ? 'shop' : place)) loose.add(t) }
    // There is always another arm on the bench, by the time anybody has walked back for one
    if (upstairs && now > x.stocked) { x.stocked = now + 9000; if (vrMultiplayer.eldest(map) === me) for (const news of restock()) put(news) }
    // ---- Where this player's hands are
    const open = active && !mallRun.burstUntil && !carry.by, use = (hand: 0 | 1, shut: boolean, fresh: boolean) => {
      const at = v.at[hand], had = holding(hand), id = carry.mine[hand]
      if (id) { if (!shut || !open || !light2(id, at, size)) release(hand, x.going[hand]); else if (now - x.told[hand] > REMIND * 1000) { x.told[hand] = now; vrMultiplayer.play({ kind: 'carry', on: true, hand, going: [0, 0, 0] }, id) } return }
      if (had) { if (!shut || !open || missing[hand]) { const hard = throwOf(had.carried).length(); letGo(hand); if (hard > 3) playSwipeSound(Math.min(1, hard / 9)); buzz(SIDES[hand], 0.3, 50) } return }
      const free = open && !missing[hand] && !limbs.pulling[hand] && !limbs.crawl && !handBusy(hand) && !blocked(controllers.findIndex(c => (c.userData.inputSource as XRInputSource | undefined)?.handedness === SIDES[hand]))
      const who = free && !limbsOnly ? somebody(chest => chest.distanceTo(at) - GRAB * Math.max(1, size)) : null, thing = free && !who ? loose.nearest(at, (size - 1) * 0.12) : null, near = who ?? thing?.id ?? null
      if (near !== x.near[hand]) { x.near[hand] = near; if (near && !shut) buzz(SIDES[hand], 0.22, 30) }
      if (!fresh || !near) return
      if (who) seize(who, hand, now); else if (thing) take(thing, hand)
    }
    // The headset has just gone on or come off. Whatever was in either hand is not in it now.
    if (vr !== x.vr) { x.vr = vr; for (const hand of [0, 1] as const) { release(hand, v.w.set(0, 0, 0)); letGo(hand, v.w.set(0, 0, 0)); x.shut[hand] = x.seen[hand] = false; x.going[hand].set(0, 0, 0) } }
    const take = (thing: Thing, hand: 0 | 1) => { pickUp(thing, hand); playGrabSound(false); buzz(SIDES[hand], 0.55, 70) }
    if (vr) for (const hand of [0, 1] as const) {
      const c = controllers.find(c => c.visible && (c.userData.inputSource as XRInputSource | undefined)?.handedness === SIDES[hand]), grip = c ? (c.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[1]?.value ?? 0 : 0, shut = x.shut[hand] ? grip > 0.35 : grip > 0.65
      if (c) { limbs.longer(hand, c.getWorldPosition(v.at[hand]), v.eye, yawIn(v.turn)); c.getWorldQuaternion(v.turns[hand]); if (x.seen[hand]) x.going[hand].lerp(v.w.copy(v.at[hand]).sub(x.last[hand]).divideScalar(Math.max(delta, 1e-3)).clampLength(0, 20), 1 - Math.exp(-delta / 0.022)); else x.going[hand].set(0, 0, 0); x.last[hand].copy(v.at[hand]) }
      x.seen[hand] = !!c // One that drops out and comes back somewhere else has not been swung there
      use(hand, shut, shut && !x.shut[hand]); x.shut[hand] = shut
    } else {
      v.at[f].set(f ? 0.24 : -0.24, -0.26, -0.55).multiplyScalar(size).applyQuaternion(v.turn).add(v.eye); limbs.longer(f, v.at[f], v.eye, yawIn(v.turn)); v.turns[f].copy(v.turn); x.going[f].set(0, 0, 0)
      const had = holding(f), arm = limbs.long(f) ? 4.8 : 2.7; limbs.reaching = limbsOnly && open && !limbs.crawl && !handBusy(f) && (!!had || table.get().me !== 'drinker' && !!loose.ahead(v.eye, v.aim, arm))
      const pressed = active && !limbs.crawl && (!limbsOnly || limbs.reaching) && grabbing() && !nightShift.aimed
      if (carry.mine[f]) { if (pressed || !open) release(f, v.w.copy(v.aim).multiplyScalar(pressed ? 8 : 0).setY(pressed ? v.aim.y * 8 + 2.5 : 0)); else use(f, true, false) }
      else if (had) { if (pressed || !open) { letGo(f, v.w.copy(v.aim).multiplyScalar(pressed ? 11 : 0).setY(pressed ? v.aim.y * 11 + 2 : 0).clone()); if (pressed) playSwipeSound(0.8) } }
      else if (pressed && open && !handBusy(f)) {
        const who = limbsOnly ? null : somebody(chest => { const away = v.w.copy(chest).sub(v.eye), along = away.dot(v.aim); return along > 0 && away.length() < 2.6 * size ? away.addScaledVector(v.aim, -along).length() - 0.42 : 1 }), thing = who ? null : loose.ahead(v.eye, v.aim, arm * size)
        if (who) seize(who, f, now); else if (thing) take(thing, f)
      }
    }
    if (carry.lapsed(now) || carry.by && vrMultiplayer.players.get(carry.by.who)?.map !== map || carry.by && vrMultiplayer.blocked.has(carry.by.who)) { carry.by = null; pushed.launch = { at: null, going: new Vector3() } }
    // ---- And where everything else has got to
    x.thuds = Math.max(0, x.thuds - dt * 9)
    for (const t of loose.things.values()) if (t.kind === 'gordon' && t.walks && t.doll && !t.held && now - t.downAt > NAP[t.walks] && (t.walks === 'lane' || t.doll.still || now - t.downAt > NAP[t.walks] + 5000)) { const marked = t.burnt || !!t.torn; t.getUp(); t.burnt = false; beating.mend(t.id); if (marked) { t.marks++; loose.touch() } }
    // ---- What every Walking Bob makes of all this. One game thinks for them, and says so five times a second.
    const bobs = walking; bobs.length = 0; for (const t of loose.things.values()) if (t.walker && t.up) bobs.push(t)
    if (bobs.length) {
      const thinks = vrMultiplayer.eldest(map) === me, people: Company[] = []
      if (thinks) for (const p of vrMultiplayer.players.values()) if (p.map === map && !p.hunt?.burst && !p.hunt?.dead) { const size = p.hunt?.tall ?? 1; people.push({ id: p.id, at: new Vector3(...p.head.position), beast: !!p.hunt?.as || p.id === me && !!mallRun.shape, size: p.id === me ? size0(mallRun.size) : size }) }
      for (const t of bobs) {
        const w = t.walker!
        if (thinks) { const hard = w.step(dt, { ground, people, others: bobs.filter(o => o !== t).map(o => o.walker!.feet), deadly }); if (hard > 2.4) from(t.at, near => playKnockOf('meat', near * Math.min(1, hard / 9)), 28); w.chest(t.at); t.turn.setFromAxisAngle(UP, w.yaw); if (hard > SPLAT) { knock(t, v.w.set(-Math.sin(w.yaw), 1.2, -Math.cos(w.yaw)).clone()); w.frighten(t.at) } }
        else { w.follow(dt, ground); w.chest(t.at); t.turn.setFromAxisAngle(UP, w.yaw) }
      }
      if (thinks && now - x.walked > 200) { x.walked = now; const news = bobs.filter(t => t.up).map((t): BobNews => { const { feet, yaw, pace, mood } = t.walker!, r = (n: number) => Math.round(n * 100) / 100; return [t.id, r(feet.x), r(feet.y), r(feet.z), r(yaw), r(pace), mood] }); if (news.length && vrMultiplayer.players.size > 1) vrMultiplayer.play({ kind: 'walk', bobs: news }) }
    }
    const tell = (h: Happened) => {
      const { thing: t } = h
      if (h.what === 'land' && t.mine && h.hard > 3) wreckage.strike(t.at.clone(), t.at.clone().sub(v.eye).setY(0).normalize(), t.sort.heavy > 1.5 ? 0.8 : 0.26) // There is always one window
      if (h.what === 'land') { if (x.thuds > 5) return; x.thuds++; const loud = Math.min(1, h.hard / 7) * Math.max(0, 1 - t.at.distanceTo(v.eye) / 30); if (loud > 0.02) from(t.at, () => playKnockOf(t.sort.knock, loud)); t.live = false; return }
      if (h.what === 'boom') goOff(t); else vrMultiplayer.play({ kind: 'drop', id: t.id, at: brief(t.at), turn: briefTurn(t.turn), going: [0, 0, 0], spin: [0, 0, 0], rest: true })
    }
    loose.step(dt, ground, (who, hand) => {
      if (who === me) return hand < 2 ? { at: v.at[hand], turn: v.turns[hand] } : hand < 4 ? { at: limbs.hands[hand], turn: limbs.turns[hand] } : crawls(limbs.crawl, hand)
      const p = vrMultiplayer.players.get(who); if (!p || p.map !== map) return null
      const far = map === 'colossal' ? colossal.K * (p.tiny ? 0.1 : 1) : 1; if (far !== 1) return giant(p, hand, far)
      if (hand > 3) return crawls(p.limbs?.crawl, hand)
      if (hand > 1) { const main = hand === 3 ? p.rightHand : p.leftHand; other.set(...p.head.rotation); eye2.set(...p.head.position); const yaw = yawIn(other); if (main.visible) other.set(...main.rotation); return { at: extraHand(hand as 2 | 3, main.visible ? spare.set(...main.position) : null, eye2, yaw, v.w), turn: other } }
      const h = hand ? p.rightHand : p.leftHand; if (h.visible) return { at: v.w.set(...h.position), turn: other.set(...h.rotation) }
      const big = p.hunt?.tall ?? 1; other.set(...p.head.rotation); return { at: v.w.set(hand ? 0.24 : -0.24, -0.26, -0.55).multiplyScalar(big).applyQuaternion(other).add(eye2.set(...p.head.position)), turn: other }
    }, tell)
  })
  const all = [...loose.things.values()], dolls = all.filter(t => hollow(t.kind)), heads = all.filter(t => t.kind === 'head'), limb = all.filter(t => isLimb(t.kind)), noggins = all.filter(t => t.kind === 'noggin')
  return <group name="loose-things" userData={{ revision }}>{!limbsOnly && <Pieces />}{dolls.map(t => <DollFigure key={`${t.id}.${t.marks}.${t.burnt}`} id={t.id} dummy={t.kind === ('gordon' satisfies ThingKind)} />)}{heads.map(t => <LooseHead key={t.id} id={t.id} />)}{limb.map(t => <LooseLimb key={t.id} id={t.id} />)}{noggins.map(t => <LooseNoggin key={t.id} id={t.id} />)}</group>
}
/** Where a hand is on somebody who is not the size this player is. They say so in metres of their own, and theirs are not these. */
const giant = (p: NetworkPlayer, hand: number, k: number) => {
  if (hand > 3) { const c = crawls(p.limbs?.crawl, hand); if (c) c.at.multiplyScalar(k); return c }
  const h = hand % 2 ? p.rightHand : p.leftHand; other.set(...(h.visible ? h : p.head).rotation); eye2.set(...p.head.position)
  const at = h.visible ? spare.set(...h.position) : spare.set(hand % 2 ? 0.24 : -0.24, -0.26, -0.55).applyQuaternion(other).add(eye2)
  return { at: (hand > 1 ? extraHand(hand as 2 | 3, h.visible ? at.clone() : null, eye2, yawIn(other), spare) : at).multiplyScalar(k), turn: other }
}
/** Where an arm that is holding itself up has got to, or whatever it is carrying */
const crawls = (c: { at: readonly [number, number, number]; turn: readonly [number, number, number, number] } | null | undefined, hand: number) => { if (!c) return null; other.set(...c.turn); eye2.set(...c.at); return { at: hand === 5 ? tipOf(eye2, other, spare) : eye2, turn: other, bare: true } }
const spare = new Vector3(), other = new Quaternion(), eye2 = new Vector3(), UP = new Vector3(0, 1, 0), walking: Thing[] = [], size0 = (n: number) => Math.max(1, n)
/** Whatever is going round, or coming down, or about to */
const deadly = (feet: Vector3) => { const x = feet.x - SANDBOX.x, z = feet.z - SANDBOX.z; return levers.on.saws && (Math.abs(x - GRINDER.x) < GRINDER.half + 0.6 && Math.abs(z - GRINDER.z) < GRINDER.half + 0.6 || SAWS.blades.some(b => Math.abs(x - b.x) < 0.9) && Math.abs(z - SAWS.z) < SAWS.reach + SAWS.r + 0.5) || performance.now() - levers.since.press < 2600 && Math.abs(x - PRESS.x) < PRESS.half + 0.8 && Math.abs(z - PRESS.z) < PRESS.half + 0.8 }
/** Every Bob near enough to hear it runs the other way */
const scare = (at: readonly [number, number, number] | Vector3) => { const from = at instanceof Vector3 ? at : new Vector3(...at); for (const t of loose.things.values()) if (t.walker && t.at.distanceTo(from) < 18) t.walker.frighten(from, 5) }
/** Still there, and still somewhere near the hand that has them */
const light2 = (id: string, hand: Vector3, size: number) => { const them = vrMultiplayer.players.get(id); return !!them && !them.hunt?.burst && !vrMultiplayer.blocked.has(id) && Math.hypot(them.head.position[0] - hand.x, them.head.position[1] - hand.y, them.head.position[2] - hand.z) < 7 * Math.max(1, size) }
