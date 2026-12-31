import { Suspense, useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { DoubleSide, MathUtils, Matrix4, Quaternion, SkinnedMesh, Vector3, type Group } from 'three'
import type { Beast } from '@/lib/beasts'
import { sculpted, PLANS } from '@/lib/beastShapes'
import { inBtm } from '@/lib/ground'
import { bend, bonesFor, haul, limbOf, Pose, reach, setBones } from '@/lib/cutLimb'
import { dress, useHoldModel } from '@/lib/holdModels'
import { gore } from '@/lib/fleshTone'
import { loose } from '@/lib/loose'
import { vrMultiplayer } from '@/lib/multiplayer'
import { nutBody } from '@/lib/nutShapes'
import { isLeg, PALM, shoulderAt, spanOf, type Cut } from '@/lib/whose'
import { coat } from './NutFigure'
import { SocketCap } from './SocketCap'
import { springAt, Springs } from './SpringLimb'
import { ClawHand, Indoors, Limb, armOf, stretch, useBeast, wristOf } from './TheMonster'

/** Where one of them is wanted, asked for again every frame */
export class Ask {
  readonly seat = new Vector3(); /** The middle of the palm */ readonly palm = new Vector3()
  /** How that is held: fingers down -z and the back of it up, like a controller */
  readonly held = new Quaternion()
  /** Which way the elbow goes */
  readonly out = new Vector3(0, -1, 0)
  /** Next to how big it was on whatever it came off */
  size = 1
  /** At least this many times as long as it ought to be */
  least = 1
  /** How far shut the hand is */
  grip = 0.15
  /** Stood on: that is the bottom of a foot, and not the middle of a palm */
  stood = false
  /** How it was before anybody touched it, for one that is still on: then `palm` is where its wrist has got to */
  was: Pose | null = null
}
/** Says no when there is nothing to be seen */
export type Where = (ask: Ask) => boolean
interface Drawn { where: Where; /** Whoever is asking says when, instead of whenever its turn comes round */ now?: RefObject<(() => void) | null>; working?: () => boolean; /** Nothing to be seen where it was joined on */ bare?: boolean }
const nothing = () => {}
/** Every frame, or when it is told to be */
function useTurn(step: () => void, now?: Drawn['now']) { const latest = useRef(step); useEffect(() => { latest.current = step; if (now) now.current = () => latest.current() }); useFrame(() => { if (!now) latest.current() }) }
const forward = new Vector3(0, 0, 1), way = new Vector3(), w = new Vector3()

/** Off something in the hold: its own skin, over bones of its own */
function OfTheHold({ cut, where, now, bare }: Drawn & { cut: Cut & { of: 'hold' } }) {
  const scene = useHoldModel(cut.kind), limb = useMemo(() => limbOf(dress(cut.kind, scene), cut.limb), [scene, cut]), root = useRef<Group>(null), cap = useRef<Group>(null), ask = useMemo(() => new Ask(), []), pose = useMemo(() => new Pose(), [])
  const mesh = useMemo(() => { if (!limb) return null; const m = new SkinnedMesh(limb.shape, limb.skin); m.bindMode = 'detached'; m.bind(bonesFor(limb), new Matrix4()); m.frustumCulled = false; m.castShadow = true; m.raycast = nothing; return m }, [limb])
  useEffect(() => () => { mesh?.skeleton.dispose() }, [mesh])
  useTurn(() => {
    if (!root.current || !limb || !mesh) return
    root.current.visible = where(ask); if (!root.current.visible) return
    pose.size = ask.size; pose.grip = ask.grip
    if (ask.was) haul(limb, ask.was, ask.seat, ask.palm, ask.least, pose); else { if (!bare) ask.seat.addScaledVector(way.copy(ask.palm).sub(ask.seat).normalize(), -limb.root.down * ask.size); if (limb.leg && !ask.stood) ask.palm.y += 0.05 * ask.size; reach(limb, ask.seat, ask.palm, ask.held, ask.out, pose, ask.least) }
    setBones(limb, mesh.skeleton.bones, pose)
    // The inside of it goes wherever the top of the outside does, stretched or not
    if (cap.current) { cap.current.matrix.copy(mesh.skeleton.bones[limb.part.indexOf(0)].matrixWorld); cap.current.matrixWorldNeedsUpdate = true }
  }, now)
  return limb && mesh && <group ref={root} name={`cut-${cut.kind}-${cut.limb}`} visible={false}><primitive object={mesh} dispose={null} />{!bare && <group ref={cap} matrixAutoUpdate={false}><mesh geometry={limb.root.wound} dispose={null} raycast={nothing} frustumCulled={false}><meshStandardMaterial color={gore('#0b1f68')} roughness={0.3} metalness={0.04} emissive={gore('#04124a')} emissiveIntensity={0.25} side={DoubleSide} /></mesh><mesh position={limb.root.bone} raycast={nothing}><sphereGeometry args={[limb.root.r * 0.2, 12, 8]} /><meshStandardMaterial color="#a8977a" roughness={0.45} /></mesh></group>}</group>
}

const x = new Vector3(), y = new Vector3(), z = new Vector3(), elbow = new Vector3(), wrist = new Vector3()
/** One stiff piece hung straight down from here to there, with the front of it facing `front`, and this many times as long as it was. Its other half is the other way round in a mirror. */
function hung(node: Group | null, from: Vector3, to: Vector3, front: Vector3, long: number, size: number, mirror: number) {
  if (!node) return; y.copy(from).sub(to); const far = y.length() || 1e-4; y.divideScalar(far); z.copy(front).addScaledVector(y, -front.dot(y)); if (z.lengthSq() < 1e-6) z.set(0, 0, 1).addScaledVector(y, -y.z); if (z.lengthSq() < 1e-6) z.set(1, 0, 0); z.normalize(); x.crossVectors(y, z)
  const k = far / long; node.matrix.makeBasis(x.multiplyScalar(size * mirror), y.multiplyScalar(k), z.multiplyScalar(size)).setPosition(from); node.matrixWorldNeedsUpdate = true
}
/** Off one of the kitchen staff: two pieces on a hinge, and the hand does not come off the second one */
function OfTheStaff({ cut, where, now, bare }: Drawn & { cut: Cut & { of: 'staff' } }) {
  const { arm } = nutBody(cut.kind), piece = arm[cut.limb], fore = spanOf(cut) - piece.joint, mirror = cut.limb ? -1 : 1, root = useRef<Group>(null), upper = useRef<Group>(null), lower = useRef<Group>(null), cap = useRef<Group>(null), ask = useMemo(() => new Ask(), [])
  useTurn(() => {
    if (!root.current) return; root.current.visible = where(ask); if (!root.current.visible) return
    const k = ask.size; bend(ask.seat, ask.palm, piece.joint * k, fore * k, ask.out, elbow, ask.least)
    // The front of the top half is away from the elbow, and the front of the bottom half is where the palm is
    way.copy(ask.seat).lerp(ask.palm, 0.5).sub(elbow); if (way.lengthSq() < 1e-6) way.copy(ask.out).negate(); hung(upper.current, ask.seat, elbow, way, piece.joint, k, mirror); hung(lower.current, elbow, ask.palm, w.set(0, -1, 0).applyQuaternion(ask.held), fore, k, mirror)
    if (cap.current) { way.copy(elbow).sub(ask.seat).normalize(); cap.current.position.copy(ask.seat); cap.current.quaternion.setFromUnitVectors(forward, way); cap.current.scale.setScalar(k) }
  }, now)
  return <group ref={root} name={`cut-${cut.kind}-${cut.limb}`} visible={false}><group ref={upper} matrixAutoUpdate={false}><mesh geometry={piece.upper} material={coat()} dispose={null} raycast={nothing} castShadow /></group><group ref={lower} matrixAutoUpdate={false}><mesh geometry={piece.lower} material={coat()} dispose={null} raycast={nothing} castShadow /></group>{!bare && <group ref={cap}><SocketCap radius={0.045} colour="#3a3d40" metal /></group>}</group>
}

/** Off a player who had two like it, and has not now */
function OfABeast({ cut, where, now, bare, working }: Drawn & { cut: Cut & { of: 'beast' } }) {
  const { kind, limb } = cut, side = limb ? 1 : -1, k = PLANS[kind].scale, root = useRef<Group>(null), upper = useRef<Group>(null), fore = useRef<Group>(null), knob = useRef<Group>(null), hand = useRef<Group>(null), cap = useRef<Group>(null), ask = useMemo(() => new Ask(), []), here = useBeast(kind as Beast), on = () => !!working?.(), spring = useMemo(() => springAt(), [])
  useTurn(() => {
    if (!root.current || !hand.current) return; root.current.visible = where(ask); if (!root.current.visible) return
    const n = ask.size; hand.current.position.copy(ask.palm); hand.current.quaternion.copy(ask.held); hand.current.scale.setScalar(n); wristOf(kind, limb, ask.palm, ask.held, wrist, n)
    bend(ask.seat, wrist, 0.45 * n, 0.45 * n, ask.out, elbow, ask.least); stretch(upper.current, ask.seat, elbow, w, k * n); stretch(fore.current, elbow, wrist, w, k * n); spring.shoulder.copy(ask.seat); spring.elbow.copy(elbow); spring.wrist.copy(wrist); if (knob.current) { knob.current.position.copy(elbow); knob.current.scale.setScalar(n) }
    if (cap.current) { way.copy(elbow).sub(ask.seat).normalize(); cap.current.position.copy(ask.seat); cap.current.quaternion.setFromUnitVectors(forward, way); cap.current.scale.setScalar(n) }
  }, now)
  return <Indoors.Provider value={!inBtm(vrMultiplayer.players.get(vrMultiplayer.localId)?.map ?? 'ship')}><group ref={root} name={`cut-${kind}-${limb}`} visible={false} key={`${here}${sculpted(kind)}`}>
    <Limb beast={kind} of={armOf(kind, side > 0, 'upper')} place={n => { upper.current = n }} /><Limb beast={kind} of={armOf(kind, side > 0, 'fore')} place={n => { fore.current = n }} /><group ref={knob}><group scale={k}><Limb beast={kind} of={armOf(kind, side > 0, 'elbow')} place={nothing} /></group></group>
    {/* Neither of his was ever an arm */}
    {kind === 'coil' && <Springs arms={i => i === limb && root.current?.visible ? spring : null} />}
    <group ref={hand}><ClawHand beast={kind} side={side} curl={() => on() ? [0.8, 0.85, 0.9] : [0.25, 0.22, 0.28]} split={() => on() ? 1 : 0} pump={() => on() ? 1 : 0} saw={() => on() ? 1 : 0.55} /></group>
    {!bare && <group ref={cap}><SocketCap radius={0.09 * k} colour="#6a2320" /></group>}
  </group></Indoors.Provider>
}

/** Exactly the one that came off, wherever it is wanted, or whatever there is to be going on with until it turns up */
export function CutLimb({ cut, meanwhile, ...rest }: Drawn & { cut: Cut; meanwhile?: ReactNode }) {
  return cut.of === 'hold' ? <Suspense fallback={meanwhile ?? null}><OfTheHold cut={cut} {...rest} /></Suspense> : cut.of === 'staff' ? <OfTheStaff cut={cut} {...rest} /> : <OfABeast cut={cut} {...rest} />
}

const back = new Quaternion(), turned = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI), was = new Vector3()
/** Milliseconds after it lets go that it is still finding out how long it is */
const FRESH = 700
/** One that is lying about, or in a hand. A hand has it by the end that was joined on, and the rest of it swings about on the end of that, and springs back when it has only just come off. */
export function CutLoose({ id, cut, meanwhile }: { id: string; cut: Cut; meanwhile?: ReactNode }) {
  const s = useRef({ on: false, end: new Vector3(), speed: new Vector3(), at: new Vector3(), held: false }), seat = shoulderAt(cut), last = useRef(0), gl = useThree(x => x.gl)
  return <CutLimb cut={cut} meanwhile={meanwhile} where={ask => {
    const t = loose.things.get(id), { current: o } = s, clock = performance.now(), dt = Math.min(0.033, (clock - last.current) / 1000); last.current = clock; if (!t) return false
    ask.palm.set(0, 0, PALM); ask.held.copy(turned); ask.seat.set(0, 0, seat); ask.size = 1; back.copy(t.turn).invert()
    // The end nobody has hold of: its palm in somebody's hand, and its shoulder the rest of the time. Where that ought to be, and where it has got to
    const inHand = !!t.held && t.held.hand < 4, free = inHand ? ask.palm : ask.seat; if (inHand !== o.held) { o.held = inHand; o.on = false }
    const want = o.at.copy(free).multiplyScalar(t.size).applyQuaternion(t.turn).add(t.at), lying = t.still && !t.held
    if (!o.on) { o.on = true; o.end.copy(want); o.speed.set(0, 0, 0); if (t.held && clock - t.born < FRESH) o.end.add(was.copy(want).sub(t.at).normalize().multiplyScalar(spanOf(cut) * 0.55 * t.size)) }
    if (lying) { o.end.lerp(want, 1 - Math.exp(-14 * dt)); o.speed.set(0, 0, 0) } else {
      const far = o.end.distanceTo(want); if (far > 3 * t.size) { o.end.copy(want); o.speed.set(0, 0, 0) }
      for (let i = 0; i < 2; i++) { o.speed.addScaledVector(was.copy(want).sub(o.end), 230 * dt / 2).multiplyScalar(Math.exp(-11 * dt / 2)); if (t.held) o.speed.y -= (gl.xr.isPresenting ? 10 : 46) * dt / 2 * t.size; /* Somebody lining it up with a shoulder wants it to stay where they put it */ o.end.addScaledVector(o.speed, dt / 2) }
    }
    free.copy(o.end).sub(t.at).applyQuaternion(back).divideScalar(t.size)
    // Its elbow falls to the bottom, or flat, if that is the floor
    if (lying) ask.out.set(0, 1, 0).applyQuaternion(back).cross(forward); else ask.out.set(0, -1, 0).applyQuaternion(back); if (ask.out.lengthSq() < 0.01) ask.out.set(0, -1, 0); if (isLeg(cut)) ask.out.negate()
    ask.grip = MathUtils.damp(ask.grip, t.held ? 0.75 : 0.3, 8, dt); return true
  }} />
}

/** And one on somebody. The hand of it is wherever theirs is. */
export function CutFitted({ cut, at, knee, working, grip, bare, meanwhile }: { cut: Cut; at: (seat: Vector3, hand: Vector3, turn: Quaternion) => boolean; knee?: (seat: Vector3, hand: Vector3, out: Vector3) => boolean; working?: () => boolean; /** How hard whoever has it on is holding on to something */ grip?: () => number; bare?: boolean; meanwhile?: ReactNode }) {
  const s = useRef({ out: new Vector3(), on: false }), span = spanOf(cut)
  return <CutLimb cut={cut} bare={bare} working={working} meanwhile={meanwhile} where={ask => {
    if (!at(ask.seat, ask.palm, ask.held)) { s.current.on = false; return false }
    // Up against whoever it is, and not next to them
    if (!bare) ask.seat.addScaledVector(w.copy(ask.palm).sub(ask.seat).normalize(), -0.025)
    ask.stood = !!knee?.(ask.seat, ask.palm, w)
    if (ask.stood) way.copy(w).addScaledVector(ask.seat, -0.5).addScaledVector(ask.palm, -0.5)
    // Down and out, the way an elbow goes, or up, for something with a knee in it
    else { way.copy(ask.palm).sub(ask.seat); x.set(-way.z, 0, way.x); if (x.lengthSq() < 1e-4) x.set(1, 0, 0).applyQuaternion(ask.held); x.normalize().multiplyScalar(cut.limb % 2 ? 0.45 : -0.45); way.set(0, isLeg(cut) ? 1 : -1, 0).add(x) }
    const { out } = s.current; if (!s.current.on) { s.current.on = true; out.copy(way) } else out.lerp(way, 0.22); ask.out.copy(out)
    // Bigger before it is longer: it is only so elastic
    ask.size = MathUtils.clamp(ask.seat.distanceTo(ask.palm) / span, 1, 1.28); ask.grip = MathUtils.lerp(ask.grip, working?.() ? 1 : grip?.() ?? 0.2, 0.3); return true
  }} />
}
