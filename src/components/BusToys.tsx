import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, DoubleSide, MathUtils, Object3D, Quaternion, Vector3 } from 'three'
import type { Group, InstancedMesh } from 'three'
import { useBelt } from '@/hooks/useBeltItems'
import { confetti, MOST_CONFETTI, PAPER, PUNCH_EVERY, Temper, tooClose, ToyDrive, type Near, type TrickId } from '@/lib/busToys'
import { playPetHiss, playPuncher, playToyHonk, playToyMotor } from '@/lib/busSounds'
import type { Cosmetic, GearId } from '@/lib/cosmetics'
import { firstPersonOnly } from '@/lib/filming'
import { from, playGrabSound, playKnockOf } from '@/lib/gameSounds'
import type { Ground } from '@/lib/ground'
import { buzz, handOf } from '@/lib/haptics'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { toys } from '@/lib/toys'
import { ShadowDemon, TicketPuncher, ToyBus } from './BusWear'

const nothing = () => {}, UP = new Vector3(0, 1, 0), ROUND = 0.62
/** Where each of them sits in a hand that points down -Z */
const IN_HAND: Record<TrickId, readonly [number, number, number]> = { toybus: [0, 0.02, -0.105], puncher: [0, -0.012, -0.085] }
/** Metres a wheel that size covers for every radian */
const WHEEL = 0.0155
type Asked = boolean | (() => boolean)
const asked = (v: Asked) => typeof v === 'function' ? v() : v

/** Clipped to the front of a belt: the puncher on the left, the bus on the right. They face -Z. `r` is how thick they are there. */
export function TrickBelt({ r, deep = 1, scale = 1, bus, punch }: { r: number; deep?: number; scale?: number; bus: Asked; punch: Asked }) {
  const both = useRef<Array<Group | null>>([])
  useFrame(() => { if (both.current[0]) both.current[0].visible = asked(bus); if (both.current[1]) both.current[1].visible = asked(punch) })
  const at = (s: number): [number, number, number] => [s * Math.sin(ROUND) * r, 0, -(Math.cos(ROUND) * r + 0.012 * scale) * deep]
  return <group>
    <group ref={n => { both.current[0] = n }} position={at(1)} rotation={[0, -ROUND * 0.6, 0]} scale={scale * 0.72}><group position={[0, -0.01, -0.03]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}><ToyBus lit={() => false} /></group></group>
    <group ref={n => { both.current[1] = n }} position={at(-1)} rotation={[0, ROUND * 0.6, 0]} scale={scale}><group position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><TicketPuncher shut={() => 1} /></group></group>
  </group>
}

/**
 * This player's own. In a headset both are clipped to the front of their belt: grip one and it is in that hand until they let go, and the
 * trigger works it. On a keyboard 7 is the bus and 6 is the puncher, and the mouse button is the trigger.
 */
export function OwnTrick({ gear, hat, active, hidden, controllers, ground }: { gear: readonly GearId[]; hat: Cosmetic; active: boolean; hidden: boolean; controllers: Group[]; ground: Ground }) {
  const bus = gear.includes('toybus'), punch = hat === 'buscap', has = bus || punch, belt = useBelt(), gl = useThree(s => s.gl), nodes = useRef<Record<TrickId, Group | null>>({ toybus: null, puncher: null }), hips = useRef<Group>(null)
  const s = useMemo(() => ({ out: null as TrickId | null, /** 0 or 1 for a controller, 2 for a keyboard */ hand: -1, want: null as TrickId | null, clicked: false, held: false, pulled: false, grips: [false, false], n: 0, wait: 0, shut: 0, rolled: 0, hum: 0, drive: new ToyDrive(), eye: new Vector3(), look: new Vector3(), turn: new Quaternion(), at: new Vector3(), rest: new Vector3(), aim: new Vector3(), up: new Vector3() }), [])
  useEffect(() => {
    if (!has) return
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(t.tagName))
    const down = (e: KeyboardEvent) => { if (!e.repeat && !typing(e.target)) { if (e.key === '7') s.want = 'toybus'; else if (e.key === '6') s.want = 'puncher' } }
    const press = (e: PointerEvent) => { if (e.button === 0 && e.target === gl.domElement) s.held = s.clicked = true }, lift = () => { s.held = false }
    window.addEventListener('keydown', down); window.addEventListener('pointerdown', press); window.addEventListener('pointerup', lift); window.addEventListener('blur', lift)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('pointerdown', press); window.removeEventListener('pointerup', lift); window.removeEventListener('blur', lift); toys.trick = undefined; s.out = null; s.hand = -1; s.held = s.clicked = false; s.drive.back() }
  }, [gl, has, s])
  useFrame(({ camera }, delta) => {
    if (!has) return
    const vr = gl.xr.isPresenting, free = active && !hidden, dt = Math.min(delta, 0.05), mine = (what: TrickId) => what === 'toybus' ? bus : punch
    const away = () => { s.out = null; s.hand = -1; s.drive.back() }
    if (s.out && (!free || !mine(s.out) || (s.hand === 2) === vr || s.hand === 2 && belt.held !== null)) away()
    camera.getWorldPosition(s.eye); camera.getWorldDirection(s.look); camera.getWorldQuaternion(s.turn)
    const yaw = Math.atan2(-s.look.x, -s.look.z); let pull = false
    if (vr) {
      s.want = null; if (hips.current) { hips.current.position.set(0, -0.6, 0.03).applyAxisAngle(UP, yaw).add(s.eye); hips.current.rotation.y = yaw }
      controllers.forEach((c, i) => {
        const pad = (c.userData.inputSource as XRInputSource | undefined)?.gamepad, grip = c.visible && (pad?.buttons[1]?.value ?? 0) > 0.6, fresh = grip && !s.grips[i]; s.grips[i] = grip
        if (s.hand === i) { if (!grip) { away(); playGrabSound(false); buzz(handOf(c), 0.35, 40) } else pull = (pad?.buttons[0]?.value ?? 0) > 0.5; return }
        if (!free || !fresh || s.out || belt.held === i) return
        c.getWorldPosition(s.at)
        for (const [what, side] of [['toybus', 1], ['puncher', -1]] as const) if (!s.out && mine(what) && s.at.distanceTo(s.rest.set(side * Math.sin(ROUND) * 0.235, 0, -Math.cos(ROUND) * 0.19).applyAxisAngle(UP, yaw).add(hips.current?.position ?? s.eye)) < 0.15) { s.out = what; s.hand = i; playGrabSound(true); buzz(handOf(c), 0.7, 70) }
      })
    } else {
      if (free && s.want && mine(s.want)) { const again = s.out === s.want; away(); if (!again) { s.out = s.want; s.hand = 2; if (belt.held !== null) belt.store() } playGrabSound(!again) }
      s.want = null; pull = s.hand === 2 && (s.held || s.clicked)
    }
    s.clicked = false
    // ---- Where the hand is, and which way it is pointing
    const c = s.hand >= 0 && s.hand < 2 ? controllers[s.hand] : null
    if (s.out && c) { c.localToWorld(s.at.set(...IN_HAND[s.out])); c.getWorldQuaternion(s.turn) } else if (s.out) s.at.set(0.23, s.out === 'toybus' ? -0.2 : -0.17, -0.48).applyQuaternion(s.turn).add(s.eye)
    s.aim.set(0, 0, -1).applyQuaternion(s.turn)
    const side = c ? handOf(c) === 'left' ? 'left' as const : 'right' as const : 'right' as const, fresh = pull && !s.pulled; s.pulled = pull; s.wait = Math.max(0, s.wait - dt)
    if (s.out && fresh && s.wait <= 0) {
      s.n = s.n + 1 & 255; s.wait = s.out === 'puncher' ? PUNCH_EVERY : 0.3
      if (s.out === 'puncher') { s.shut = 1; playPuncher(0.8); confetti.fire(s.up.copy(s.aim).multiplyScalar(0.09).add(s.at), s.aim); buzz(side, 0.8, 40) } else { playToyHonk(0.7); buzz(side, 0.6, 130) }
    }
    s.shut = pull && s.out === 'puncher' ? 1 : MathUtils.damp(s.shut, 0, 14, dt)
    const news = s.out === 'toybus' ? s.drive.step(dt, { home: s.at, aim: Math.hypot(s.aim.x, s.aim.z) > 0.1 ? Math.atan2(-s.aim.x, -s.aim.z) : s.drive.yaw, held: pull, contact: ground.contact, floor: ground.floor }) : null
    if (news === 'bump') from(s.drive.at, () => playKnockOf('metal', 0.3), 14); else if (news === 'home') { playGrabSound(true); buzz(side, 0.6, 50) }
    if (s.drive.out && (s.hum -= dt) <= 0) { s.hum = 0.1; from(s.drive.at, near => playToyMotor(near), 14); if (pull) buzz(side, 0.1, 40) }
    s.rolled += (s.drive.out ? s.drive.speed : pull ? 1.6 : 0) * dt / WHEEL
    for (const what of ['toybus', 'puncher'] as const) {
      const n = nodes.current[what]; if (!n) continue
      n.visible = s.out === what; if (!n.visible) continue
      if (what === 'toybus' && s.drive.out) { n.position.copy(s.drive.at); n.quaternion.setFromAxisAngle(UP, s.drive.yaw) } else { n.position.copy(s.at); n.quaternion.copy(s.turn); if (s.hand === 2) n.quaternion.multiply(what === 'toybus' ? SHOWN : TURNED) }
    }
    if (hips.current) hips.current.visible = free && vr
    const near = (v: number) => Math.round(v * 100) / 100
    toys.trick = s.out ? { what: s.out, hand: side, n: s.n, ...(s.drive.out && { at: [near(s.drive.at.x), near(s.drive.at.y), near(s.drive.at.z)] as [number, number, number], yaw: near(MathUtils.euclideanModulo(s.drive.yaw, Math.PI * 2)) }) } : undefined
  })
  if (!has) return null
  return <group ref={firstPersonOnly.ref}>
    <group ref={n => { nodes.current.toybus = n }} visible={false}><ToyBus rolls={() => s.rolled} /></group>
    <group ref={n => { nodes.current.puncher = n }} visible={false}><TicketPuncher shut={() => s.shut} /></group>
    <group ref={hips} visible={false}><TrickBelt r={0.235} deep={0.8} bus={() => bus && s.out !== 'toybus'} punch={() => punch && s.out !== 'puncher'} /></group>
  </group>
}
const SHOWN = new Quaternion().setFromAxisAngle(UP, 0.55), TURNED = new Quaternion().setFromAxisAngle(UP, 0.22)

/** Somebody else's, in whichever hand they say, or wherever they say it has driven off to */
export function TheirTrick({ live, hands, there }: { live: () => NetworkPlayer; hands: RefObject<Array<Group | null>>; there: () => boolean }) {
  const nodes = useRef<Record<TrickId, Group | null>>({ toybus: null, puncher: null }), s = useMemo(() => ({ n: -1, what: '' as string, rolled: 0, shut: 0, hum: 0, wait: 0, off: false, aim: new Vector3(), tip: new Vector3(), to: new Quaternion() }), [])
  useFrame((_, delta) => {
    const who = live(), t = who.trick, hand = t && hands.current[t.hand === 'left' ? 0 : 1], ok = !!t && !!hand && there(), dt = Math.min(delta, 0.05)
    s.wait = Math.max(0, s.wait - dt); s.shut = MathUtils.damp(s.shut, 0, 12, dt)
    for (const what of ['toybus', 'puncher'] as const) { const n = nodes.current[what]; if (n) n.visible = ok && t?.what === what }
    if (!ok || !t || !hand) { s.n = -1; s.off = false; return }
    const n = nodes.current[t.what]!; if (s.what !== t.what) { s.what = t.what; s.n = -1 }
    if (t.at) {
      s.to.setFromAxisAngle(UP, t.yaw ?? 0); s.tip.set(...t.at); const far = s.tip.distanceTo(n.position)
      if (!s.off || far > 4) { n.position.copy(s.off ? s.tip : hand.position); n.quaternion.copy(s.to) } else { n.position.lerp(s.tip, 1 - Math.exp(-14 * dt)); n.quaternion.slerp(s.to, 1 - Math.exp(-12 * dt)) }
      s.rolled += Math.min(3, far * 14) * dt / WHEEL; if ((s.hum -= dt) <= 0) { s.hum = 0.12; from(n.position, near => playToyMotor(near), 12) }
    } else { n.quaternion.copy(hand.quaternion); n.position.set(...IN_HAND[t.what]).applyQuaternion(hand.quaternion).add(hand.position) }
    s.off = !!t.at
    // However fast somebody says they are pulling it, this is as fast as anybody has to listen
    if (s.n >= 0 && t.n !== s.n && s.wait <= 0) {
      s.wait = PUNCH_EVERY * 0.8
      if (t.what === 'puncher') { s.shut = 1; s.aim.set(0, 0, -1).applyQuaternion(n.quaternion); s.tip.copy(s.aim).multiplyScalar(0.09).add(n.position); from(n.position, near => playPuncher(0.8 * near), 16); confetti.fire(s.tip, s.aim, 18) } else from(n.position, near => playToyHonk(0.7 * near), 24)
    }
    s.n = t.n
  })
  return <><group ref={n => { nodes.current.toybus = n }} visible={false}><ToyBus rolls={() => s.rolled} /></group><group ref={n => { nodes.current.puncher = n }} visible={false}><TicketPuncher shut={() => s.shut} /></group></>
}

/** Every bit of ticket in the air or on the floor, for one draw */
export function TicketConfetti({ ground }: { ground: Ground }) {
  const mesh = useRef<InstancedMesh>(null), one = useMemo(() => new Object3D(), []), colours = useMemo(() => PAPER.map(c => new Color(c)), [])
  useEffect(() => () => { confetti.all.length = 0 }, [])
  useFrame((_, delta) => {
    const m = mesh.current; if (!m) return
    if (!confetti.all.length) { m.visible = false; return }
    confetti.step(Math.min(delta, 0.05), ground.floor); m.visible = true; m.count = confetti.all.length
    confetti.all.forEach((b, i) => { const lying = b.going.lengthSq() === 0; one.position.copy(b.at); one.rotation.set(lying ? -Math.PI / 2 : b.turn, lying ? 0 : b.turn * 0.7, b.turn * 0.4); one.scale.setScalar(Math.min(1, (b.life - b.age) * 4)); one.updateMatrix(); m.setMatrixAt(i, one.matrix); m.setColorAt(i, colours[b.colour]) })
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, MOST_CONFETTI]} visible={false} raycast={nothing} frustumCulled={false}><circleGeometry args={[0.013, 7]} /><meshBasicMaterial side={DoubleSide} toneMapped={false} /></instancedMesh>
}

// ---- The thing on their shoulder ----------------------------------------------------------------------------------
/** Everybody it might mind, apart from whoever it is sat on. It does not give away anybody who is not supposed to be there. */
function* about(players: ReadonlyMap<string, NetworkPlayer>, owner: string, me: Near | null): Generator<Near> {
  const mine = players.get(owner)?.map
  for (const [id, p] of players) if (id !== owner && id !== vrMultiplayer.localId && !p.unseen && !p.hidden && !p.down && (!mine || p.map === mine)) yield { id, x: p.head.position[0], y: p.head.position[1], z: p.head.position[2] }
  if (me) yield me
}
/** Asks it how it feels, says so out loud, and turns it towards whoever it is about. `face` is which way its owner has it facing. */
function usePet() {
  const [temper] = useState(() => new Temper()), mood = useRef(0), look = useRef(0)
  return useMemo(() => ({ mood, look, feel(dt: number, owner: Near, at: Vector3, face: number, people: Iterable<Near>) {
    const close = tooClose(owner, people)
    if (temper.step(dt, close?.id ?? null)) from(at, near => playPetHiss(near), 12)
    mood.current = temper.mood
    if (close) { const way = Math.atan2(-(close.x - at.x), -(close.z - at.z)) - face; look.current = MathUtils.clamp(Math.atan2(Math.sin(way), Math.cos(way)), -1.7, 1.7) } else look.current *= Math.exp(-3 * dt)
    return temper.mood
  } }), [temper])
}
/** On this player's own right shoulder, which on a flat screen is only just out of the picture until it leans in to see somebody off */
export function OwnPet({ gear, active, hidden }: { gear: readonly GearId[]; active: boolean; hidden: boolean }) {
  const has = gear.includes('shadowpet'), node = useRef<Group>(null), gl = useThree(s => s.gl), pet = usePet(), v = useMemo(() => ({ eye: new Vector3(), look: new Vector3(), at: new Vector3() }), []), still = useRef(true)
  useFrame(({ camera }, delta) => {
    const n = node.current; if (!n) return
    n.visible = active && !hidden; if (!n.visible) { still.current = true; return }
    camera.getWorldPosition(v.eye); camera.getWorldDirection(v.look); const yaw = Math.atan2(-v.look.x, -v.look.z), dt = Math.min(delta, 0.05), vr = gl.xr.isPresenting
    const cross = pet.feel(dt, { id: vrMultiplayer.localId, x: v.eye.x, y: v.eye.y, z: v.eye.z }, n.position, yaw, about(vrMultiplayer.players, vrMultiplayer.localId, null)), lean = MathUtils.smoothstep(cross, 0.3, 0.9)
    if (vr) v.at.set(0.19, -0.2, 0.05 - lean * 0.09).applyAxisAngle(UP, yaw).add(v.eye); else v.at.set(0.44 - lean * 0.05, -0.36 + lean * 0.1, -0.34 - lean * 0.3).applyAxisAngle(UP, yaw).add(v.eye)
    if (still.current) n.position.copy(v.at); else n.position.lerp(v.at, 1 - Math.exp(-(vr ? 30 : 24) * dt)); still.current = false; n.rotation.y = yaw
  })
  return has ? <group ref={firstPersonOnly.ref}><group ref={node} visible={false}><ShadowDemon mood={pet.mood} look={pet.look} /></group></group> : null
}
/** On somebody else's. `seat` says where, or that there is nowhere. */
export function TheirPet({ live, players, seat }: { live: () => NetworkPlayer; players: ReadonlyMap<string, NetworkPlayer>; seat: (at: Vector3, turn: Quaternion) => boolean }) {
  const node = useRef<Group>(null), pet = usePet(), v = useMemo(() => ({ eye: new Vector3(), at: new Vector3(), ahead: new Vector3(), turn: new Quaternion() }), [])
  useFrame(({ camera }, delta) => {
    const n = node.current; if (!n) return
    n.visible = seat(v.at, v.turn); if (!n.visible) return
    n.position.copy(v.at); n.quaternion.copy(v.turn); v.ahead.set(0, 0, -1).applyQuaternion(v.turn); camera.getWorldPosition(v.eye)
    const who = live(), [x, y, z] = who.head.position, me = vrMultiplayer.players.get(vrMultiplayer.localId)
    pet.feel(Math.min(delta, 0.05), { id: who.id, x, y, z }, v.at, Math.atan2(-v.ahead.x, -v.ahead.z), about(players, who.id, me?.unseen || me?.hidden || me?.down ? null : { id: vrMultiplayer.localId, x: v.eye.x, y: v.eye.y, z: v.eye.z }))
  })
  return <group ref={node} visible={false}><ShadowDemon mood={pet.mood} look={pet.look} /></group>
}
