import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, DoubleSide, LatheGeometry, MathUtils, MeshPhysicalMaterial, Quaternion, SRGBColorSpace, Vector2, Vector3 } from 'three'
import type { Group, Mesh } from 'three'
import { toast } from 'sonner'
import { useBelt } from '@/hooks/useBeltItems'
import { shape } from '@/lib/cloth'
import type { GearId } from '@/lib/cosmetics'
import { firstPersonOnly } from '@/lib/filming'
import { from, playCupSound, playGrabSound, playGulpSound, playPourSound } from '@/lib/gameSounds'
import { buzz, handOf } from '@/lib/haptics'
import { vrMultiplayer, type NetworkPlayer, type Tipple } from '@/lib/multiplayer'
import { goo, prank, pranks } from '@/lib/poison'
import { BOTTLE_TALL, CUP_TALL, ENOUGH, FILLS, lands, leaving, spilt, tipped } from '@/lib/tipple'
import { toys } from '@/lib/toys'
import { Goblet } from './LastCallRoom'

/**
 * A bottle off the Waiter's trolley and the cup that goes with it. It does everything the real one does except the last part: whoever
 * drinks it gets their eyes back.
 */
const nothing = () => {}, UP = new Vector3(0, 1, 0), ACROSS = new Vector3(1, 0, 0), AHEAD = new Vector3(0, 0, 1)
const profile = [[0, 0.012], [0.02, 0.004], [0.034, 0], [0.038, 0.005], [0.0385, 0.17], [0.036, 0.19], [0.026, 0.212], [0.0165, 0.228], [0.0135, 0.245], [0.0132, 0.288], [0.0165, 0.29], [0.0168, 0.304], [0.0145, BOTTLE_TALL], [0.01, BOTTLE_TALL], [0.0095, 0.25]] as const
let glass: MeshPhysicalMaterial | null = null, label: CanvasTexture | null = null
const dark = () => glass ??= new MeshPhysicalMaterial({ color: '#0e0a16', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06, emissive: '#2a0a52', emissiveIntensity: 0.35, side: DoubleSide })
function paper() {
  if (label) return label
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 192
  const pen = canvas.getContext('2d')!; pen.fillStyle = '#d6c69c'; pen.fillRect(0, 0, 256, 192)
  for (let i = 0; i < 40; i++) { const x = i * 97 % 256, y = i * 61 % 192; pen.fillStyle = `rgba(92,58,24,${0.04 + i % 5 * 0.02})`; pen.beginPath(); pen.arc(x, y, 6 + i * 7 % 26, 0, 7); pen.fill() }
  pen.strokeStyle = '#2a1712'; pen.lineWidth = 4; pen.strokeRect(9, 9, 238, 174); pen.lineWidth = 1.5; pen.strokeRect(16, 16, 224, 160)
  // A skull, for anybody who cannot read
  pen.fillStyle = '#2a1712'; pen.beginPath(); pen.ellipse(128, 66, 31, 28, 0, 0, 7); pen.fill(); pen.fillRect(113, 84, 30, 20)
  pen.lineWidth = 8; pen.lineCap = 'round'; for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(128 - 52 * s, 88); pen.lineTo(128 + 52 * s, 116); pen.stroke() }
  pen.fillStyle = '#d6c69c'; for (const x of [116, 140]) { pen.beginPath(); pen.arc(x, 68, 8, 0, 7); pen.fill() } pen.beginPath(); pen.moveTo(128, 78); pen.lineTo(123, 87); pen.lineTo(133, 87); pen.fill(); for (const x of [120, 127, 134]) pen.fillRect(x, 94, 2.5, 10)
  pen.fillStyle = '#6a1410'; pen.textAlign = 'center'; pen.font = 'bold 32px Georgia, serif'; pen.fillText('LAST CALL', 128, 148); pen.fillStyle = '#2a1712'; pen.font = 'italic 15px Georgia, serif'; pen.fillText('serve to other people', 128, 168)
  label = new CanvasTexture(canvas); label.colorSpace = SRGBColorSpace; label.anisotropy = 8; return label
}
/** Stands on the origin. `corked` for when nobody is about to pour it. */
export function Bottle({ corked = false }: { corked?: boolean }) {
  return <group>
    <mesh geometry={shape('poison-bottle', () => new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 32))} material={dark()} dispose={null} castShadow raycast={nothing} />
    <mesh position={[0, 0.1, 0]} raycast={nothing}><cylinderGeometry args={[0.0391, 0.0391, 0.094, 28, 1, true, -1.15, 2.3]} /><meshStandardMaterial map={paper()} roughness={0.9} side={DoubleSide} /></mesh>
    {/* What did not go in the last cup */}
    {[[0.4, 0.272, 0.022], [1.5, 0.262, 0.03], [2.9, 0.278, 0.014], [4.6, 0.267, 0.026]].map(([a, y, h]) => <mesh key={a} position={[Math.sin(a) * 0.0138, y, Math.cos(a) * 0.0138]} scale={[0.0032, h, 0.0032]} raycast={nothing}><sphereGeometry args={[1, 8, 8]} /><meshStandardMaterial color="#8a2cff" emissive="#7a1fff" emissiveIntensity={1.4} roughness={0.1} /></mesh>)}
    {corked && <mesh position={[0, BOTTLE_TALL + 0.006, 0]} raycast={nothing}><cylinderGeometry args={[0.0128, 0.0105, 0.03, 12]} /><meshStandardMaterial color="#a67c4a" roughness={0.95} /></mesh>}
  </group>
}
export const PoisonCup = ({ full }: { full: number | (() => number) }) => <Goblet full={full} tint="#6a18ff" glows={1.5} scale={CUP_TALL / 0.122} />
/** Both of them, for a shop */
export const PoisonSet = () => <group><group position={[-0.045, 0, 0]} rotation={[0, 0.25, 0.05]}><Bottle corked /></group><group position={[0.062, 0, 0.03]}><PoisonCup full={0.9} /></group></group>

/** A strap round somebody's middle and what hangs off it. They face -Z, so their right is +X. `r` is how thick they are there. */
export function TippleBelt({ r, deep = 1, scale = 1, bottle, cup, full = 0 }: { r: number; deep?: number; scale?: number; bottle: () => boolean; cup: () => boolean; full?: number | (() => number) }) {
  const both = useRef<Array<Group | null>>([])
  useFrame(() => { if (both.current[0]) both.current[0].visible = bottle(); if (both.current[1]) both.current[1].visible = cup() })
  return <group>
    <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, deep, 1]} raycast={nothing}><torusGeometry args={[r, 0.012 * scale, 8, 48]} /><meshStandardMaterial color="#2a1a12" roughness={0.8} /></mesh>
    {[1, -1].map(side => <mesh key={side} position={[side * (r + 0.036 * scale), 0, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><torusGeometry args={[0.044 * scale, 0.008 * scale, 8, 24]} /><meshStandardMaterial color="#2a1a12" roughness={0.8} /></mesh>)}
    <group ref={n => { both.current[0] = n }} position={[r + 0.036 * scale, -0.12 * scale, 0]} rotation={[0, Math.PI * 0.75, 0]} scale={scale}><Bottle corked /></group>
    <group ref={n => { both.current[1] = n }} position={[-r - 0.036 * scale, -0.085 * scale, 0]} scale={scale}><PoisonCup full={full} /></group>
  </group>
}

// ---- Where they are in a hand -------------------------------------------------------------------------
interface Spot { at: Vector3; turn: Quaternion }
const spot = (): Spot => ({ at: new Vector3(), turn: new Quaternion() }), CUP_IN = new Vector3(0, -0.055, -0.07), BOTTLE_IN = new Vector3(0, -0.12, -0.05)
/** Without a tracked hand. `pour` and `sip` are 0 to 1, and the bottle is over the cup at the end of the first and the cup is at a mouth at the end of the second. */
const q = new Quaternion(), yawed = new Quaternion(), v1 = new Vector3(), v2 = new Vector3()
function posed(cup: Spot, bottle: Spot, eye: Vector3, turn: Quaternion, pour: number, sip: number) {
  v1.set(0, 0, -1).applyQuaternion(turn); if (Math.hypot(v1.x, v1.z) < 0.05) v1.set(0, 1, 0).applyQuaternion(turn); yawed.setFromAxisAngle(UP, Math.atan2(-v1.x, -v1.z))
  cup.turn.copy(yawed).multiply(q.setFromAxisAngle(ACROSS, sip * 1.05))
  cup.at.set(MathUtils.lerp(-0.15, 0, sip), MathUtils.lerp(-0.31, -0.2, sip), MathUtils.lerp(-0.5, -0.21, sip)).applyQuaternion(turn).add(eye)
  bottle.turn.copy(yawed).multiply(q.setFromAxisAngle(AHEAD, MathUtils.lerp(-0.1, 2.36, pour)))
  bottle.at.set(0.21, -0.33, -0.52).applyQuaternion(turn).add(eye)
  // From wherever its neck has to be, back down to the other end of it
  v2.set(0.075, CUP_TALL + 0.1, 0).applyQuaternion(yawed).add(cup.at).addScaledVector(v1.copy(UP).applyQuaternion(bottle.turn), -BOTTLE_TALL)
  bottle.at.lerp(v2, pour * pour * (3 - 2 * pour))
}
/** The stream itself. True while it is going in. */
const mouth = new Vector3(), up = new Vector3(), rim = new Vector3(), rimUp = new Vector3(), going = new Vector3()
function stream(bottle: Spot, cup: Spot | null, dt: number) {
  up.copy(UP).applyQuaternion(bottle.turn); mouth.copy(up).multiplyScalar(BOTTLE_TALL).add(bottle.at); leaving(up, going)
  if (cup) { rimUp.copy(UP).applyQuaternion(cup.turn); rim.copy(rimUp).multiplyScalar(CUP_TALL).add(cup.at) }
  const inIt = !!cup && lands(mouth, going, rim, rimUp)
  goo.pour(mouth, going, dt, inIt ? rim.y - 0.05 : undefined)
  return inIt
}

const TAP = 0.24, HIP = 0.22
/**
 * This player's own. In a headset both are on their belt: a hand on either and grip, and it is in that hand until they let go. Tip the
 * bottle over the cup, then put the cup to their mouth. On a keyboard it is all 9: out, held down to pour, and again to drink.
 */
export function OwnTipple({ gear, active, hidden, controllers }: { gear: readonly GearId[]; active: boolean; hidden: boolean; controllers: Group[] }) {
  const has = gear.includes('poisonbottle'), belt = useBelt(), gl = useThree(s => s.gl), cup = useRef<Group>(null), bottle = useRef<Group>(null), hips = useRef<Group>(null)
  const s = useMemo(() => ({ key: { down: false, held: 0, up: false }, grips: [false, false], /** 0 or 1 for a controller, 2 for a keyboard, -1 for on the belt */ hands: { cup: -1, bottle: -1 }, full: 0, pour: 0, sip: 0, sipping: false, told: false, glug: 0, cup: spot(), bottle: spot(), eye: new Vector3(), turn: new Quaternion(), look: new Vector3(), at: new Vector3(), a: new Vector3() }), [])
  useEffect(() => {
    if (!has) return
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(t.tagName))
    const down = (e: KeyboardEvent) => { if (!e.repeat && !typing(e.target) && e.key === '9') s.key = { down: true, held: 0, up: false } }, lift = (e: KeyboardEvent) => { if (e.key === '9' && s.key.down) { s.key.down = false; s.key.up = true } }, blur = () => { s.key.down = false }
    window.addEventListener('keydown', down); window.addEventListener('keyup', lift); window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', lift); window.removeEventListener('blur', blur); toys.tipple = undefined; s.hands.cup = s.hands.bottle = -1; s.full = 0; s.key.down = false }
  }, [has, s])
  useFrame(({ camera }, delta) => {
    if (!has || !cup.current || !bottle.current || !hips.current) return
    const vr = gl.xr.isPresenting, free = active && !hidden, dt = Math.min(delta, 0.05), h = s.hands, k = s.key
    camera.getWorldPosition(s.eye); camera.getWorldQuaternion(s.turn); camera.getWorldDirection(s.look)
    if (!free || h.cup >= 0 && (h.cup === 2) === vr || h.bottle >= 0 && (h.bottle === 2) === vr) { h.cup = h.bottle = -1; s.sipping = false; s.sip = s.pour = 0 }
    const drink = () => {
      s.full = 0; playGulpSound(1); prank(vrMultiplayer.localId); vrMultiplayer.play({ kind: 'prank' }); buzz('both', 0.5, 160)
      if (!s.told) { s.told = true; toast('That was the other sort of wine.', { description: 'You are fine. Your eyes come back in a few seconds.', duration: 4200, id: 'tipple' }) }
    }
    if (vr) {
      const yaw = Math.atan2(-s.look.x, -s.look.z); hips.current.position.set(0, -0.62, 0.03).applyAxisAngle(UP, yaw).add(s.eye); hips.current.rotation.y = yaw
      controllers.forEach((c, i) => {
        const grip = c.visible && ((c.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[1]?.value ?? 0) > 0.6, fresh = grip && !s.grips[i]; s.grips[i] = grip
        for (const what of ['cup', 'bottle'] as const) if (h[what] === i && !grip) { h[what] = -1; playCupSound(0.4); buzz(handOf(c), 0.35, 40) }
        if (!free || !fresh || belt.held === i || h.cup === i || h.bottle === i) return
        c.getWorldPosition(s.at)
        for (const [what, side] of [['bottle', 1], ['cup', -1]] as const) if (h[what] < 0 && h.cup !== i && h.bottle !== i && s.at.distanceTo(s.a.set(side * 0.27, 0, 0).applyAxisAngle(UP, yaw).add(hips.current!.position)) < HIP) { h[what] = i; playGrabSound(true); buzz(handOf(c), 0.7, 70) }
      })
      for (const [what, off] of [['cup', CUP_IN], ['bottle', BOTTLE_IN]] as const) { const c = controllers[h[what]]; if (!c) continue; c.getWorldQuaternion(s[what].turn); c.localToWorld(s[what].at.copy(off)) }
    } else {
      if (k.down) k.held += dt
      const out = h.cup === 2, take = () => { h.cup = h.bottle = 2; if (belt.held !== null) belt.store(); playGrabSound(true) }
      if (free && k.down && k.held > TAP && !out) take()
      if (free && k.up && k.held <= TAP) { if (!out) take(); else if (s.full >= ENOUGH) s.sipping = true; else { h.cup = h.bottle = -1; playCupSound(0.4) } }
      k.up = false
      s.pour = MathUtils.clamp(s.pour + (out && k.down && k.held > TAP && !s.sipping ? dt : -dt) * 2.8, 0, 1)
      s.sip = MathUtils.clamp(s.sip + (s.sipping ? dt * 2.2 : -dt * 3), 0, 1)
      if (s.sip >= 1) { s.sipping = false; drink() }
      if (h.cup === 2) posed(s.cup, s.bottle, s.eye, s.turn, s.pour, s.sip * s.sip * (3 - 2 * s.sip))
    }
    // ---- Out of one and into the other
    const pours = h.bottle >= 0 && tipped(up.copy(UP).applyQuaternion(s.bottle.turn)) && s.full < 1
    if (pours) {
      const went = stream(s.bottle, h.cup >= 0 ? s.cup : null, dt), was = s.full; if (went) s.full = Math.min(1, s.full + dt / FILLS)
      if ((s.glug -= dt) <= 0) { s.glug = 0.13; playPourSound(0.6, went ? s.full : 0.1); if (vr) buzz(handOf(controllers[h.bottle]), 0.14, 40) }
      if (was < 1 && s.full >= 1) { playCupSound(0.35); if (!vr && !s.told) toast('That is as full as it gets.', { description: 'Tap 9 to drink it. Go on.', duration: 3600, id: 'tipple' }) }
    }
    if (h.cup >= 0 && vr) {
      rimUp.copy(UP).applyQuaternion(s.cup.turn); rim.copy(rimUp).multiplyScalar(CUP_TALL).add(s.cup.at)
      s.at.set(0, -0.12, -0.06).applyQuaternion(s.turn).add(s.eye)
      if (s.full >= ENOUGH && rim.distanceTo(s.at) < 0.16 && !pranks.has(vrMultiplayer.localId)) drink()
      else if (s.full > 0 && spilt(rimUp)) { goo.pour(rim, going.set(0, -0.3, 0), dt * 2); s.full = Math.max(0, s.full - dt * 2.5) }
    }
    for (const what of ['cup', 'bottle'] as const) { const n = (what === 'cup' ? cup : bottle).current!; n.visible = h[what] >= 0; if (n.visible) { n.position.copy(s[what].at); n.quaternion.copy(s[what].turn) } }
    hips.current.visible = free && vr
    const sideOf = (n: number, screen: 'left' | 'right') => n < 0 ? undefined : n === 2 ? screen : handOf(controllers[n]) === 'left' ? 'left' as const : 'right' as const
    toys.tipple = h.cup < 0 && h.bottle < 0 ? undefined : { cup: sideOf(h.cup, 'left'), bottle: sideOf(h.bottle, 'right'), full: Math.round(s.full * 8), ...(pours && { pours: true }), ...(s.sipping && { sips: true }) }
  })
  return has ? <group ref={firstPersonOnly.ref}>
    <group ref={cup} visible={false}><PoisonCup full={() => s.full} /></group><group ref={bottle} visible={false}><Bottle /></group>
    <group ref={hips} visible={false}><TippleBelt r={0.234} deep={0.8} bottle={() => s.hands.bottle < 0} cup={() => s.hands.cup < 0} full={() => s.full} /></group>
  </group> : null
}

// ---- Everybody else's ------------------------------------------------------------------------------------
/** Where a keyboard player's hands have to be to have hold of them. Shared with components/RemoteVRPlayers.tsx, which does the arms. */
const theirs = new WeakMap<object, { cup: Spot; bottle: Spot; pour: number; sip: number }>()
export function tippleHand(who: object, tipple: Tipple, left: boolean, eye: Vector3, turn: Quaternion, dt: number, at: Vector3, out: Quaternion) {
  let t = theirs.get(who); if (!t) theirs.set(who, t = { cup: spot(), bottle: spot(), pour: 0, sip: 0 })
  if (left) { t.pour = MathUtils.clamp(t.pour + (tipple.pours ? dt : -dt) * 2.8, 0, 1); t.sip = MathUtils.clamp(t.sip + (tipple.sips ? dt : -dt) * 2.4, 0, 1); posed(t.cup, t.bottle, eye, turn, t.pour, t.sip); t.cup.at.y += 0.05 + t.sip * 0.06; t.bottle.at.y += 0.05 }
  const it = left ? t.cup : t.bottle; out.copy(it.turn); at.copy(left ? CUP_IN : BOTTLE_IN).negate().applyQuaternion(it.turn).add(it.at)
}
export function TheirTipple({ live, hands, there }: { live: () => NetworkPlayer; hands: RefObject<Array<Group | null>>; there: () => boolean }) {
  const cup = useRef<Group>(null), bottle = useRef<Group>(null), s = useMemo(() => ({ cup: spot(), bottle: spot(), glug: 0 }), [])
  useFrame((_, delta) => {
    const t = live().tipple, ok = there()
    for (const [what, node, off] of [['cup', cup.current, CUP_IN], ['bottle', bottle.current, BOTTLE_IN]] as const) {
      const hand = ok && t?.[what] ? hands.current[t[what] === 'left' ? 0 : 1] : null; if (!node) continue; node.visible = !!hand; if (!hand) continue
      s[what].turn.copy(hand.quaternion); s[what].at.copy(off).applyQuaternion(hand.quaternion).add(hand.position); node.position.copy(s[what].at); node.quaternion.copy(hand.quaternion)
    }
    if (!ok || !t?.pours || !t.bottle || !tipped(up.copy(UP).applyQuaternion(s.bottle.turn))) return
    const dt = Math.min(delta, 0.05); stream(s.bottle, t.cup ? s.cup : null, dt)
    if ((s.glug -= dt) <= 0) { s.glug = 0.13; from(s.bottle.at, () => playPourSound(0.6, t.full / 8)) }
  })
  return <><group ref={cup} visible={false}><PoisonCup full={() => (live().tipple?.full ?? 0) / 8} /></group><group ref={bottle} visible={false}><Bottle /></group></>
}
