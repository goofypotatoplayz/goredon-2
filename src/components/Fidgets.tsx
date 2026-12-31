import { useEffect, useMemo, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Group, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type Mesh } from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useBelt } from '@/hooks/useBeltItems'
import { Kit } from '@/lib/cargoKit'
import type { GearId } from '@/lib/cosmetics'
import { firstPersonOnly } from '@/lib/filming'
import { playChainSound, playGrabSound } from '@/lib/gameSounds'
import { buzz, handOf } from '@/lib/haptics'
import { Dangle } from '@/lib/pendulum'
import { toys } from '@/lib/toys'

const nothing = () => {}, UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0)
const IRON = '#7c858c', DARK = '#565d63', BRIGHT = '#b2bbc2'

/** One arm of it: from the crown out and up, thinning, with a spade on the end */
function arm(side: 1 | -1) {
  const pos: number[] = [], index: number[] = [], rings = 14, sides = 8
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, a = t * 1.16, x = side * Math.sin(a) * 0.098, y = -0.198 + (1 - Math.cos(a)) * 0.098, r = 0.0125 - 0.005 * t
    for (let k = 0; k < sides; k++) { const b = k / sides * Math.PI * 2, o = Math.cos(b) * r * 1.15; pos.push(x - side * Math.sin(a) * o, y + Math.cos(a) * o, Math.sin(b) * r) }
  }
  for (let i = 0; i < rings; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + (k + 1) % sides, c = a + sides, d = b + sides; if (side > 0) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c) }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); shape.setAttribute('uv', new BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); shape.setIndex(index); shape.computeVertexNormals(); return shape
}
let shape: BufferGeometry | null = null, metal: MeshStandardMaterial | null = null
/** A small iron anchor, about as long as a forearm. Hangs from the ring at the origin, crown down. */
const anchorShape = () => {
  if (shape) return shape
  const kit = new Kit().ring(0.017, 0.0045, BRIGHT, [0, -0.012, 0]).tube([0.0078, 0.0115, 0.17], IRON, [0, -0.112, 0], undefined, 12).ball(0.0128, IRON, [0, -0.03, 0]).ball(0.0155, IRON, [0, -0.199, 0])
    .tube([0.0062, 0.0062, 0.116], DARK, [0, -0.05, 0], [0, 0, Math.PI / 2], 10).ball(0.0092, BRIGHT, [-0.06, -0.05, 0]).ball(0.0092, BRIGHT, [0.06, -0.05, 0]).cone(0.011, 0.024, IRON, [0, -0.219, 0], [Math.PI, 0, 0], 8)
  for (const side of [1, -1] as const) {
    kit.shape(arm(side), IRON, [0, 0, 0])
    // Spades, each with its point the way it would dig in
    const at: [number, number, number] = [side * 0.0825, -0.147, 0]; kit.shape(new Kit().cone(0.0245, 0.052, '#ffffff', [0, 0, 0], undefined, 4).build().rotateY(Math.PI / 4).scale(1, 1, 0.34), BRIGHT, at, [0, 0, side * -0.36])
  }
  return shape = mergeVertices(kit.build())
}
const iron = () => metal ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.5 })
export const ToyAnchor = () => <mesh geometry={useMemo(anchorShape, [])} material={iron()} dispose={null} castShadow raycast={nothing} />

/** Lying along the back of a forearm, held there by two straps. The wrist is towards +Y, and what is up is towards +Z. */
export const StrappedAnchor = () => <group>
  <group position={[0, 0.115, 0.014]}><ToyAnchor /></group>
  {[0.03, -0.055].map(y => <mesh key={y} position={[0, y, -0.052]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><torusGeometry args={[0.069, 0.0062, 6, 30]} /><meshStandardMaterial color="#26211c" roughness={0.85} /></mesh>)}
</group>

const HANGS = 0.2
/** One on the loose, swinging from wherever `from` says a hand is. Not there at all when that says no. */
export function SwingingAnchor({ from, push }: { from: (at: Vector3) => boolean; /** Anything shoving it, this frame, in metres a second */ push?: (speed: Vector3) => void }) {
  const node = useRef<Group>(null), rattled = useRef(0), was = useRef(false)
  const s = useMemo(() => ({ dangle: new Dangle(HANGS), at: new Vector3(), y: new Vector3(), turn: new Quaternion() }), [])
  useFrame((_, delta) => {
    const n = node.current; if (!n) return
    n.visible = from(s.at)
    if (!n.visible) { was.current = false; return }
    if (!was.current) { was.current = true; s.dangle.drop(s.at); n.quaternion.identity() }
    push?.(s.dangle.speed)
    const taut = s.dangle.step(s.at, delta), now = performance.now()
    // From wherever it was pointing to wherever it points now, so it never spins on the spot
    s.y.copy(DOWN).applyQuaternion(n.quaternion); n.quaternion.premultiply(s.turn.setFromUnitVectors(s.y, s.dangle.way)); n.position.copy(s.at)
    if (taut > 5 && now - rattled.current > 420) { rattled.current = now; playChainSound(Math.min(0.32, taut * 0.022)) }
  })
  return <group ref={node} visible={false}>
    {[0, 1, 2].map(i => <mesh key={i} position={[0, -0.008 - i * 0.017, 0]} rotation={[0, i % 2 ? Math.PI / 2 : 0, 0]} raycast={nothing}><torusGeometry args={[0.0085, 0.0026, 6, 14]} /><meshStandardMaterial color="#59616a" roughness={0.4} metalness={0.85} /></mesh>)}
    <group position={[0, -0.05, 0]}><ToyAnchor /></group>
  </group>
}

const handed = (c: Group) => (c.userData.inputSource as XRInputSource | undefined)?.handedness
/**
 * The glove's trigger, and the anchor on this player's own right arm. In a headset: put the other hand on the anchor and
 * grip, and it is in that hand; let go and it is back where it was. On a keyboard: N, and then click to swing it about.
 */
export function OwnFidgets({ gear, active, hidden, controllers, elbows }: { gear: readonly GearId[]; active: boolean; hidden: boolean; controllers: Group[]; elbows: RefObject<Array<Mesh | null>> }) {
  const belt = useBelt(), gl = useThree(s => s.gl), camera = useThree(s => s.camera), has = gear.includes('anchorfidget'), glove = gear.includes('moltenglove')
  const strapped = useRef<Group>(null), keys = useRef({ take: false, swing: false, glow: false }), grips = useRef([false, false]), /** 0 or 1 for a controller, 2 for the keyboard */ hand = useRef(-1)
  const v = useMemo(() => ({ at: new Vector3(), low: new Vector3(), x: new Vector3(), y: new Vector3(), z: new Vector3(), turn: new Quaternion(), basis: new Matrix4(), look: new Vector3() }), [])
  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(t.tagName))
    const down = (e: KeyboardEvent) => { if (e.repeat || typing(e.target)) return; const key = e.key.toLowerCase(); if (key === 'n') keys.current.take = true; if (key === 'z') keys.current.glow = true }
    const up = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'z') keys.current.glow = false }, blur = () => { keys.current.glow = false }
    const click = (e: PointerEvent) => { if (e.button === 0 && e.target === gl.domElement) keys.current.swing = true }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur); window.addEventListener('pointerdown', click)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); window.removeEventListener('pointerdown', click); toys.glowing = false; toys.fidget = undefined }
  }, [gl])
  useFrame(() => {
    const vr = gl.xr.isPresenting, free = active && !hidden, k = keys.current, right = controllers.findIndex(c => c.visible && handed(c) === 'right'), elbow = right < 0 ? null : elbows.current[right]
    toys.glowing = free && glove && (vr ? controllers.some(c => c.visible && ((pad => Math.max(pad?.buttons[0]?.value ?? 0, pad?.buttons[1]?.value ?? 0))((c.userData.inputSource as XRInputSource | undefined)?.gamepad) > 0.3)) : k.glow)
    // ---- The anchor
    if (!has || !free || hand.current >= 0 && (hand.current === 2) === vr) hand.current = -1
    if (strapped.current) {
      strapped.current.visible = free && vr && has && hand.current < 0 && !!elbow
      if (elbow && right >= 0) {
        controllers[right].getWorldPosition(v.at); elbow.getWorldPosition(v.low); controllers[right].getWorldQuaternion(v.turn)
        v.y.copy(v.at).sub(v.low).normalize(); v.z.copy(UP).applyQuaternion(v.turn); v.x.crossVectors(v.y, v.z).normalize(); v.z.crossVectors(v.x, v.y)
        strapped.current.position.copy(v.low).lerp(v.at, 0.52).addScaledVector(v.z, 0.082); strapped.current.quaternion.setFromRotationMatrix(v.basis.makeBasis(v.x, v.y, v.z))
      }
    }
    if (vr) controllers.forEach((c, i) => {
      const grip = c.visible && ((c.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[1]?.value ?? 0) > 0.6, fresh = grip && !grips.current[i]; grips.current[i] = grip
      if (hand.current === i && !grip) { hand.current = -1; playGrabSound(false); buzz(handOf(c), 0.35, 40) }
      else if (free && has && fresh && hand.current < 0 && i !== right && belt.held !== i && strapped.current && elbow && c.getWorldPosition(v.at).distanceTo(strapped.current.position) < 0.19) { hand.current = i; playGrabSound(true); buzz(handOf(c), 0.7, 70) }
    })
    else if (free && has && k.take) { hand.current = hand.current === 2 ? -1 : 2; if (hand.current === 2 && belt.held !== null) belt.store(); playGrabSound(hand.current === 2) }
    k.take = false
    toys.fidget = hand.current < 0 ? undefined : hand.current === 2 || handed(controllers[hand.current]) === 'right' ? 'right' : 'left'
  })
  if (!has) return null
  return <group ref={firstPersonOnly.ref}>
    <group ref={strapped} visible={false}><StrappedAnchor /></group>
    <SwingingAnchor from={at => {
      if (hand.current < 0) return false
      if (hand.current === 2) { if (gl.xr.isPresenting) return false; at.set(0.2, -0.1, -0.52).applyQuaternion(camera.getWorldQuaternion(v.turn)).add(camera.getWorldPosition(v.low)) } else controllers[hand.current].localToWorld(at.set(0, -0.03, -0.045))
      return true
    }} push={speed => { if (keys.current.swing && hand.current === 2) speed.addScaledVector(camera.getWorldDirection(v.look), 3.4).y += 0.6; keys.current.swing = false }} />
  </group>
}

/** Shows whichever of two things belongs on this controller: `right` for the right hand, `other` for everything else. Controllers do not say which they are until they are picked up. */
export function ByHand({ controller, right, other, same = false }: { controller: Group; right: ReactNode; other: ReactNode; /** There is nothing special about the right one after all */ same?: boolean }) {
  const a = useRef<Group>(null), b = useRef<Group>(null)
  useFrame(() => { const is = !same && handed(controller) === 'right'; if (a.current) a.current.visible = is; if (b.current) b.current.visible = !is })
  return <><group ref={a} visible={false}>{right}</group><group ref={b}>{other}</group></>
}
