import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, type Group, type Mesh, type MeshBasicMaterial, Quaternion, Vector3 } from 'three'
import { useBelt } from '@/hooks/useBeltItems'
import type { GearId } from '@/lib/cosmetics'
import { firstPersonOnly } from '@/lib/filming'
import { from, playGrabSound, playKnockOf, playSpringCreakSound, playSwipeSound, playZapSound } from '@/lib/gameSounds'
import { buzz, handOf } from '@/lib/haptics'
import { bulbAt, toyParts } from '@/lib/jackpot'
import type { Ground } from '@/lib/ground'
import { ToyFlight } from '@/lib/toyFlight'
import { toys } from '@/lib/toys'
import { Indoors, Sign, wear } from './TheMonster'

const nothing = () => {}, UP = new Vector3(0, 1, 0), ABOUT = new Quaternion().setFromAxisAngle(UP, Math.PI)
/** The prize nobody was ever supposed to win. Stands on the origin, more or less, and faces +Z. `cross` is how annoyed it is: 0 to 1. */
export function ToyJackpot({ indoors = false, cross }: { /** Anywhere but in BTM, where it is dark */ indoors?: boolean; cross?: { current: number } }) {
  const toy = useMemo(toyParts, []), eyes = useRef<Array<MeshBasicMaterial | null>>([]), red = useMemo(() => new Color(), [])
  useFrame(({ clock }) => eyes.current.forEach((eye, i) => { if (!eye) return; const on = bulbAt(clock.elapsedTime, i * 1.7 + 0.4, 0.2) + (cross?.current ?? 0) * 1.6; eye.color.copy(red.setRGB(1.4 * on, 0.09 * on, 0.05 * on)) }))
  return <Indoors.Provider value={indoors}><group>
    {toy.parts.map(({ skin, shape }) => <mesh key={skin} geometry={shape} material={wear(skin, indoors)} dispose={null} raycast={nothing} />)}
    {toy.eyes.map((at, i) => <mesh key={i} position={at} raycast={nothing}><octahedronGeometry args={[0.0052]} /><meshBasicMaterial ref={m => { eyes.current[i] = m }} toneMapped={false} fog={false} /></mesh>)}
    <Sign {...toy.sign} />
  </group></Indoors.Provider>
}
/** The strap he holds on to somebody's arm by */
export const ToyHolster = () => <group>
  <mesh position={[0, 0.02, -0.05]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><torusGeometry args={[0.078, 0.009, 5, 18]} /><meshStandardMaterial color="#2a231c" roughness={0.9} /></mesh>
  <mesh position={[0, 0.02, 0.026]} raycast={nothing}><boxGeometry args={[0.05, 0.034, 0.014]} /><meshStandardMaterial color="#b98a2c" roughness={0.6} metalness={0.4} /></mesh>
</group>
/** How far up from a hand its middle is, so that it is held round the waist */
const HELD: readonly [number, number, number] = [0, 0.105, -0.075]
/** Somebody else's. `held` says where whatever it is on has got to: a hand being held up, one being waved about, an arm, or nothing at all. */
export function ShoulderJackpot({ indoors, held }: { indoors: boolean; held: (at: Vector3, turn: Quaternion) => 'tracked' | 'shown' | 'arm' | 'flying' | false }) {
  const node = useRef<Group>(null), strap = useRef<Group>(null), v = useMemo(() => ({ at: new Vector3(), turn: new Quaternion(), off: new Vector3() }), [])
  useFrame((_, delta) => {
    const n = node.current; if (!n) return
    const on = held(v.at, v.turn), before = n.visible; n.visible = !!on; if (!on) return
    if (strap.current) strap.current.visible = on === 'arm'
    if (on === 'flying') {
      v.off.copy(v.at).sub(n.position); if (!before || v.off.lengthSq() > 100) { n.position.copy(v.at); return }
      if (v.off.lengthSq() > 0.0004) n.quaternion.slerp(v.turn.setFromAxisAngle(UP, Math.atan2(v.off.x, v.off.z)), 1 - Math.exp(-9 * delta)); n.position.addScaledVector(v.off, 1 - Math.exp(-16 * delta)); return
    }
    if (on !== 'arm') v.at.add(v.off.set(...HELD).applyQuaternion(v.turn))
    n.position.copy(v.at); n.quaternion.copy(v.turn); if (on === 'shown') n.quaternion.multiply(ABOUT)
  })
  return <group ref={node} visible={false}><group ref={strap}><ToyHolster /></group><ToyJackpot indoors={indoors} /></group>
}

/**
 * This player's own. In a headset it is strapped to their left upper arm: put the other hand on it and grip to take it off,
 * point, and hold the trigger to send it that way. Let go of the trigger and it comes back to the hand; let go of the grip
 * and it goes back on the arm. On a keyboard K takes it off and puts it back, and the mouse button is the trigger.
 */
export function OwnPocketJackpot({ gear, active, hidden, controllers, elbows, ground, indoors }: { gear: readonly GearId[]; active: boolean; hidden: boolean; controllers: Group[]; elbows: RefObject<Array<Mesh | null>>; ground: Ground; indoors: boolean }) {
  const has = gear.includes('minijackpot'), belt = useBelt(), gl = useThree(s => s.gl), node = useRef<Group>(null), strap = useRef<Group>(null), cross = useRef(0), hummed = useRef(0), keys = useRef({ take: false, held: false }), grips = useRef([false, false]), out = useRef(false), /** 0 or 1 for a controller */ hand = useRef(-1)
  const [flight] = useState(() => new ToyFlight()), v = useMemo(() => ({ at: new Vector3(), eye: new Vector3(), look: new Vector3(), turn: new Quaternion(), rest: new Vector3(), side: new Vector3(), aim: new Vector3(), way: new Quaternion() }), [])
  useEffect(() => {
    if (!has) return
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(t.tagName))
    const down = (e: KeyboardEvent) => { if (!e.repeat && !typing(e.target) && e.key.toLowerCase() === 'k') keys.current.take = true }
    const press = (e: PointerEvent) => { if (e.button === 0 && e.target === gl.domElement) keys.current.held = true }, lift = () => { keys.current.held = false }
    window.addEventListener('keydown', down); window.addEventListener('pointerdown', press); window.addEventListener('pointerup', lift); window.addEventListener('blur', lift)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('pointerdown', press); window.removeEventListener('pointerup', lift); window.removeEventListener('blur', lift); toys.pocket = toys.flown = undefined; flight.back() }
  }, [gl, has, flight])
  useFrame(({ camera, clock }, delta) => {
    const n = node.current, k = keys.current; if (!n) return
    const vr = gl.xr.isPresenting, free = active && !hidden, dt = Math.min(delta, 0.05); let held = false
    if (!free || !vr) hand.current = -1
    camera.getWorldPosition(v.eye); camera.getWorldDirection(v.look); camera.getWorldQuaternion(v.turn)
    const yaw = Math.atan2(-v.look.x, -v.look.z)
    if (vr) {
      // Halfway down the outside of the left arm, wherever that has got to
      const left = controllers.findIndex(c => c.visible && handOf(c) === 'left'), elbow = elbows.current[left]
      v.rest.set(-0.27, -0.33, 0.02).applyAxisAngle(UP, yaw).add(v.eye); v.side.set(-1, 0, 0).applyAxisAngle(UP, yaw)
      if (elbow?.visible) v.rest.lerp(elbow.getWorldPosition(v.at), 0.5); v.rest.addScaledVector(v.side, 0.115)
      controllers.forEach((c, i) => {
        const pad = (c.userData.inputSource as XRInputSource | undefined)?.gamepad, grip = c.visible && (pad?.buttons[1]?.value ?? 0) > 0.6, fresh = grip && !grips.current[i]; grips.current[i] = grip
        if (hand.current === i) { if (!grip) { hand.current = -1; playGrabSound(false); buzz(handOf(c), 0.35, 40) } else held = (pad?.buttons[0]?.value ?? 0) > 0.5 }
        else if (free && fresh && hand.current < 0 && i !== left && belt.held !== i && c.getWorldPosition(v.at).distanceTo(v.rest) < 0.2) { hand.current = i; playGrabSound(true); buzz(handOf(c), 0.7, 70) }
      })
      const c = controllers[hand.current]
      if (c) { c.localToWorld(v.at.set(...HELD)); c.getWorldQuaternion(v.way); v.aim.set(0, 0, -1).applyQuaternion(v.way) } else { v.at.copy(v.rest); v.way.setFromAxisAngle(UP, yaw - Math.PI / 2) }
      n.visible = free; toys.pocket = !c ? undefined : handOf(c) === 'left' ? 'left' : 'right'
    } else {
      if (free && k.take) { out.current = !out.current; playGrabSound(out.current) }
      held = k.held && out.current && free; v.aim.copy(v.look)
      // Stood in that hand, if there is one to stand it in
      if (toys.palm) toys.palm.getWorldPosition(v.at).addScaledVector(UP, 0.1); else v.at.set(-0.3, -0.19 + Math.sin(clock.elapsedTime * 1.4) * 0.006, -0.62).applyQuaternion(v.turn).add(v.eye)
      v.way.copy(v.turn).multiply(TURNED); n.visible = free && (out.current || flight.out); toys.pocket = n.visible ? 'left' : undefined
    }
    if (!free) flight.back()
    const news = free ? flight.step(dt, { home: v.at, aim: v.aim, held: held && !!toys.pocket, wall: ground.contact }) : null, holding = toys.pocket ?? 'left', near = Math.max(0, 1 - flight.at.distanceTo(v.eye) / 16)
    if (news === 'off') { cross.current = 1; playZapSound(0.16); playSwipeSound(0.5); buzz(holding, 0.6, 90) }
    if (news === 'bump') { cross.current = 1; from(flight.at, () => playKnockOf('metal', 0.4 * near)) }
    if (news === 'home') { playGrabSound(true); buzz(holding, 0.7, 60) }
    if (flight.out) {
      if (clock.elapsedTime - hummed.current > 0.28) { hummed.current = clock.elapsedTime; from(flight.at, () => playSpringCreakSound(0.12 * near)); if (held) buzz(holding, 0.12, 40) }
      n.position.copy(flight.at); if (flight.going.lengthSq() > 0.05) { v.side.copy(flight.going).normalize(); n.quaternion.slerp(v.way.setFromAxisAngle(UP, Math.atan2(v.side.x, v.side.z)).multiply(v.turn.setFromAxisAngle(ACROSS, -v.side.y * 0.6 + 0.35)), 1 - Math.exp(-12 * dt)) }
      toys.flown = [Math.round(flight.at.x * 100) / 100, Math.round(flight.at.y * 100) / 100, Math.round(flight.at.z * 100) / 100]
    } else { n.position.copy(v.at); n.quaternion.copy(v.way); toys.flown = undefined }
    if (strap.current) { strap.current.visible = free && vr; strap.current.position.copy(v.rest); strap.current.rotation.set(0, yaw - Math.PI / 2, 0) }
    k.take = false; cross.current = Math.max(0, cross.current - delta * 0.9)
    // It does not like it
    if (cross.current > 0.35) n.position.addScaledVector(UP, Math.sin(clock.elapsedTime * 90) * 0.0022 * cross.current)
  })
  return has ? <group ref={firstPersonOnly.ref}><group ref={strap} visible={false}><ToyHolster /></group><group ref={node} visible={false}><ToyJackpot indoors={indoors} cross={cross} /></group></group> : null
}
const TURNED = new Quaternion().setFromAxisAngle(UP, 0.38), ACROSS = new Vector3(1, 0, 0)
