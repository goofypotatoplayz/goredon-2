import { Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BoxGeometry, CapsuleGeometry, Color, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector2, Vector3, type BufferGeometry, type Group } from 'three'
import { burst, smoke, sparks, specks } from '@/lib/burstsOf'
import { stains } from '@/lib/colossalStains'
import { jaws } from '@/lib/colossalJaw'
import { colossal, type RipLimb } from '@/lib/colossal'
import { BOARD, HALF, KINDS, TINTS, type BrickKind, type Seat } from '@/lib/colossalBricks'
import { game, HOLD, LITTER, seatPose, type Someone } from '@/lib/colossalGame'
import { FLESH } from '@/lib/colossalBodies'
import { DASH, rideShape, rideTint, WHEELS, windowGlass } from '@/lib/colossalModels'
import { HOMES, onTipped } from '@/lib/colossalRides'
import { isParked } from '@/lib/colossalPlane'
import { FONTS, Text } from './GameText'
import { BoneMaterial, Stump } from './Gore'
import { fleshSkin } from './Bones'
import { SeveredHead } from './SeveredHead'
import { litterShape, type Litter } from '@/lib/goreShapes'
import { daylight, plastic, shapeOf } from './ColossalRoom'
import { knuckle } from './Torn'
import { Kit } from '@/lib/cargoKit'
import { LiveEnds } from './Wiring'
import { TouchContext, type Touchable } from './VRLobbyBoard'

/** EVERYTHING IN COLOSSAL THAT MOVES AND IS NOT A PERSON: bricks, things to sit in, and what is left of people. All of it in room metres. */
const nothing = () => {}, MOST = 320, UP = new Vector3(0, 1, 0), v = new Vector3(), q = new Quaternion(), one = new Vector3(1, 1, 1), shrunk = new Vector3(), at = new Matrix4(), paint = new Color()
const spread = (n: number) => (Math.random() - 0.5) * 2 * n
/** One that is on, and being pulled at, tips the way it is being pulled: what is holding it is all underneath */
const tip = new Vector3(), leant = new Quaternion(), lean = (turn: Quaternion, by: Vector3) => leant.setFromAxisAngle(v.set(by.z, 0, -by.x).normalize(), Math.min(0.24, Math.hypot(by.x, by.z) * 5)).multiply(turn)
/** Where one that is being held would go, for as long as it is being held over somewhere it could */
export const ghost: { now: { kind: BrickKind; seat: Seat; tint: number } | null } = { now: null }
let panes: BufferGeometry | null = null
export function ColossalBricks() {
  const { solid, glass } = useMemo(() => {
    const skin = plastic(), make = (shape: BufferGeometry, material: MeshStandardMaterial, shadow: boolean) => { const m = new InstancedMesh(shape, material, MOST); m.count = 0; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.raycast = nothing; return m }
    return { solid: KINDS.map(kind => { const m = make(shapeOf(kind), skin, true); m.setColorAt(0, paint.set('#fff')); return m }), glass: make(panes ??= windowGlass(), new MeshStandardMaterial({ color: '#bfe4f2', transparent: true, opacity: 0.35, roughness: 0.05, side: 2, envMap: daylight(), depthWrite: false }), false) }
  }, []), seat = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    const many = KINDS.map(() => 0); let windows = 0
    for (const b of colossal.bricks.all.values()) { const k = KINDS.indexOf(b.kind), n = many[k]; if (n >= MOST) continue; many[k]++; const left = LITTER.lasts - b.idle; /* Nobody wanted it */ at.compose(b.lean ? tip.copy(b.at).add(b.lean.by) : b.at, b.lean ? lean(b.turn, b.lean.by) : b.turn, left < LITTER.goes ? shrunk.setScalar(Math.max(0.02, left / LITTER.goes)) : one); solid[k].setMatrixAt(n, at); solid[k].setColorAt(n, paint.set(TINTS[b.tint])); if (b.kind === 'window') glass.setMatrixAt(windows++, at) }
    solid.forEach((m, k) => { m.count = many[k]; m.visible = many[k] > 0; if (many[k]) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true } }); glass.count = windows; glass.visible = windows > 0; if (windows) glass.instanceMatrix.needsUpdate = true
    const g = ghost.now, node = seat.current; if (!node) return; node.visible = !!g; if (g) { node.geometry = shapeOf(g.kind); seatPose(g.kind, g.seat, node.position, node.quaternion); const m = node.material as MeshStandardMaterial; m.color.set(TINTS[g.tint]); m.opacity = 0.42 + Math.sin(clock.elapsedTime * 7) * 0.12 }
  })
  return <group name="bricks">{[...solid, glass].map(m => <primitive key={m.uuid} object={m} />)}<mesh ref={seat} visible={false} scale={1.004} raycast={nothing}><meshStandardMaterial transparent opacity={0.4} roughness={0.3} depthWrite={false} /></mesh></group>
}
function OneRide({ which }: { which: number }) {
  const { kind } = HOMES[which], parts = useMemo(() => rideShape(kind, rideTint(which)), [kind, which]), skin = useMemo(() => plastic(), []), root = useRef<Group>(null), hull = useRef<Group>(null), wheels = useRef<Array<Group | null>>([]), rotor = useRef<Group>(null), tail = useRef<Group>(null), top = useRef<Group>(null), dial = useRef<Mesh>(null), stairs = useRef<Mesh>(null), trail = useRef(0), flies = kind === 'jet' || kind === 'fighter', { at: [rx, ry, rz], tilt } = DASH[kind]
  const next = useCallback(() => { if (colossal.ride?.which === which) game.tune(which) }, [which]), knob = useRef<Group>(null), all = useContext(TouchContext)
  useEffect(() => { const t: Touchable = { group: knob, width: 0.5, height: 0.28, press: next }; all.add(t); return () => { all.delete(t) } }, [all, next])
  useFrame(({ clock }, dt) => {
    const r = colossal.rides[which], node = root.current; if (!node || !hull.current) return; node.visible = r.gone < performance.now(); node.position.copy(r.at); node.rotation.y = r.yaw; const sat = colossal.ride?.which === which && (kind === 'jet' || kind === 'fighter') ? 0.3 : 1; /* Anybody sat in one keeps their head level, so the nose stays out of their face */ hull.current.rotation.set(-r.pitch * sat, 0, -r.roll * (sat < 1 ? 0.6 : 1), 'YXZ')
    wheels.current.forEach((w, i) => { if (!w) return; const { r: round, steers } = WHEELS[kind][i]; w.rotation.set(0, steers ? -r.steer * 0.45 : 0, 0); if (w.children[0]) w.children[0].rotation.x = -r.rolled / round })
    if (rotor.current) rotor.current.rotation.y += r.rotor * 34 * dt; if (top.current) top.current.rotation.y = r.turret
    if (tail.current) { if (flies) { const k = r.rotor * (0.72 + Math.sin(clock.elapsedTime * 61 + which) * 0.14 + Math.sin(clock.elapsedTime * 97) * 0.1); tail.current.visible = r.rotor > 0.04; tail.current.scale.set(1, 1, Math.max(0.05, k)) } else tail.current.rotation.x += r.rotor * 46 * dt }
    if (stairs.current) stairs.current.visible = isParked(r)
    // Going down. An engine is on fire, and then so is the other one
    if (r.ruin && node.visible && !colossal.gut && (trail.current -= dt) <= 0) { trail.current = 0.028; const { K } = colossal; for (const s of r.ruin.age > 1.4 ? [-1, 1] : [r.ruin.spin]) { onTipped(r, [s * 0.44, 0.06, 0.08], q0).multiplyScalar(K); specks.add(q0, v.set(spread(0.06), 0.1, spread(0.06)).multiplyScalar(K), { life: 0.35 + Math.random() * 0.3, size: 0.045 * K, grows: 0.05 * K, drag: 1, colour: [2.1, 0.7 + Math.random() * 0.4, 0.1], alpha: 0.85, hot: true }); specks.add(q0, v.set(spread(0.05), 0.14, spread(0.05)).multiplyScalar(K), { life: 2.4 + Math.random(), size: 0.04 * K, grows: 0.09 * K, drag: 0.7, colour: [0.1, 0.095, 0.09], alpha: 0.5 }) } if (Math.random() < 0.12) mess.cube(onTipped(r, [spread(0.4), 0.15, spread(0.3)], q0), 0.5, 0.011, Math.random() < 0.5 ? '#f2f3f2' : '#17181a', 3) }
    if (dial.current) (dial.current.material as MeshStandardMaterial).emissiveIntensity = r.radio ? 1.5 + Math.sin(clock.elapsedTime * 9) * 0.35 : 0.12
  })
  return <group ref={root} name={`mini-${which}`}><group ref={hull}>
    <mesh geometry={parts.body} material={skin} castShadow receiveShadow raycast={nothing} />{parts.glass && <mesh geometry={parts.glass} raycast={nothing}><meshStandardMaterial vertexColors transparent opacity={0.34} roughness={0.05} side={2} envMap={daylight()} envMapIntensity={1.2} depthWrite={false} /></mesh>}{parts.glow && <mesh geometry={parts.glow} raycast={nothing}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>}
    {parts.spin && WHEELS[kind].map(({ at: p }, i) => <group key={i} position={p} ref={g => { wheels.current[i] = g }}><mesh geometry={parts.spin!} material={skin} castShadow raycast={nothing} /></group>)}
    {kind === 'plane' && <>{parts.spin && <mesh ref={stairs} geometry={parts.spin} material={skin} castShadow receiveShadow raycast={nothing} />}{[-1, 1].map(s => <Text key={s} raycast={nothing} font={FONTS.stencil} position={[s * 0.1835, 0.284, s > 0 ? -0.12 : -0.2]} rotation={[0, s * Math.PI / 2, 0]} fontSize={0.05} color={rideTint(which)} anchorX="center" anchorY="middle">GORE-DON AIR</Text>)}<Text raycast={nothing} position={[0, 0.32, -0.2915]} fontSize={0.011} color="#f4efe0" anchorX="center" anchorY="middle">NO PILOTS BEYOND THIS POINT</Text><Text raycast={nothing} position={[0.05, 0.262, 0.5085]} rotation={[0, Math.PI, 0]} fontSize={0.0095} color="#5a4a38" anchorX="center" anchorY="middle" maxWidth={0.11} textAlign="center">IN THE EVENT OF AN EMERGENCY, YES</Text></>}
    {kind === 'heli' && parts.spin && <group ref={rotor} position={[0, 0.25, 0]}><mesh geometry={parts.spin} material={skin} castShadow raycast={nothing} /></group>}
    {parts.tail && (flies ? <group position={[0, 0, FLAME]}><group ref={tail}><mesh geometry={parts.tail} position={[0, 0, -FLAME]} raycast={nothing}><meshBasicMaterial vertexColors transparent opacity={0.72} depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></mesh></group></group> : <group ref={tail} position={[0.013, 0.165, 0.305]}><mesh geometry={parts.tail} material={skin} raycast={nothing} /></group>)}
    {parts.top && <group ref={top} position={[0, 0.111, 0]}><mesh geometry={parts.top} material={skin} castShadow raycast={nothing} /></group>}
    <group position={[rx, ry, rz]} rotation={[tilt, 0, 0]}><mesh ref={dial} position={[0, 0, 0.0047]} raycast={nothing}><boxGeometry args={[0.017, 0.0068, 0.0006]} /><meshStandardMaterial color="#2b1a08" emissive="#ffb648" emissiveIntensity={0.12} toneMapped={false} /></mesh><group ref={knob} position={[0, 0, 0.005]} scale={0.1} /></group>
  </group></group>
}
/** Where a flame starts, so that a short one is still joined on */
const FLAME = 0.055
export const ColossalRides = () => <group name="mini-rides">{HOMES.map((_, i) => <OneRide key={i} which={i} />)}</group>

// ---- What is left of people ---------------------------------------------------------------------------
interface Cube { at: Vector3; going: Vector3; turn: Quaternion; axis: Vector3; fast: number; age: number; life: number; size: number; colour: Color; /** On fire: how long until it next says so */ smokes?: number }
export interface Bit { key: number; limb: RipLimb; at: Vector3; going: Vector3; trail?: number; turn: Quaternion; axis: Vector3; fast: number; colour: string; age: number; /** Whose it was */ who: string }
/** A lump of somebody. It is meat, so it has a grain, and it stays where it lands. */
interface Lump { at: Vector3; going: Vector3; trail?: number; turn: Quaternion; axis: Vector3; fast: number; age: number; life: number; size: number; kind: number; dark: number; leaks: number }
const CUBES = 420, LUMPS = 320, STAYS = 14, BLUES = ['#0b5cff', '#2ea3ff', '#7fd4ff', '#0a2f9e', '#e8f7ff'], /** What the lumps are, and how big a metre of each of them is */ MEATS = [['meat', 1], ['meat', 1], ['meat', 1], ['fat', 0.9], ['gut', 9], ['liver', 11], ['splinter', 0.5]] as const satisfies readonly (readonly [Litter, number])[]
const floorAt = (p: Vector3) => Math.abs(p.x) < HALF && Math.abs(p.z) < HALF ? BOARD : 0
let keys = 0
/** The mess, and how to make some */
export const mess = {
  cubes: [] as Cube[], lumps: [] as Lump[], bits: [] as Bit[], /** What is still going off, what is still smoking, and how far out the bang has got */ due: [] as { in: number; go: () => void }[], fires: [] as { at: Vector3; left: number; big: number; next: number }[], rings: [] as { at: Vector3; age: number; big: number }[], changed: () => {},
  cube(from: Vector3, fast: number, size: number, colour: string, life = 3.2) { if (mess.cubes.length >= CUBES) mess.cubes.shift(); mess.cubes.push({ at: from.clone().add(v.set(spread(0.03), spread(0.05), spread(0.03))), going: new Vector3(spread(1), Math.random() * 1.3 + 0.1, spread(1)).multiplyScalar(fast), turn: new Quaternion(), axis: new Vector3(spread(1), spread(1), spread(1)).normalize(), fast: 4 + Math.random() * 14, age: 0, life: life * (0.6 + Math.random() * 0.6), size: size * (0.55 + Math.random() * 0.9), colour: new Color(colour) }) },
  /** Lumps, thrown about. `size` is half of how far across one is, near enough. */
  meat(from: Vector3, many: number, size: number, fast: number, aim?: Vector3) { for (let i = 0; i < many; i++) { if (mess.lumps.length >= LUMPS) mess.lumps.shift(); const kind = Math.floor(Math.random() * MEATS.length), going = new Vector3(spread(1), Math.random() * 1.2 + 0.15, spread(1)).multiplyScalar(fast * (0.4 + Math.random() * 0.8)); if (aim) going.addScaledVector(aim, fast * 0.8); mess.lumps.push({ at: from.clone().add(v.set(spread(size * 3), spread(size * 3), spread(size * 3))), going, turn: new Quaternion().random(), axis: new Vector3(spread(1), spread(1), spread(1)).normalize(), fast: 3 + Math.random() * 9, age: 0, life: 7 + Math.random() * 6, size: size * (0.5 + Math.random() * 0.8), kind, dark: 0.55 + Math.random() * 0.5, leaks: 0 }) } },
  /** What comes out along with that: thick, and in strings */
  spray(from: Vector3, many: number, fast: number, aim?: Vector3) { const { K } = colossal, here = from.clone().multiplyScalar(K); for (let i = 0; i < many; i++) specks.add(here, v.set(spread(0.8), spread(0.7) + 0.3, spread(0.8)).addScaledVector(aim ?? UP, aim ? 0.9 : 0.1).multiplyScalar(K * fast * (0.3 + Math.random())), { life: 0.4 + Math.random() * 0.8, size: (0.004 + Math.random() * 0.011) * K, falls: 2.4 * K, drag: 1.1, colour: i % 4 ? [0.012, 0.05, 0.34] : [0.09, 0.03, 0.3], alpha: 0.95 }) },
  /** All of somebody, at once, in cubes: most of them blue, and some of them whatever colour they were */
  burst(from: Vector3, colour: string) {
    const { K } = colossal, here = from.clone().multiplyScalar(K), body = from.clone(); body.y -= 0.045; for (let i = 0; i < 130; i++) mess.cube(body, 0.85, 0.0095, Math.random() < 0.28 ? colour : BLUES[Math.floor(Math.random() * BLUES.length)])
    if (from.y < 0.7) stains.dab(from, 0.085, { arms: 16 }); mess.meat(body, 62, 0.009, 0.95); mess.spray(body, 90, 1); specks.add(here, v.set(0, 0, 0), { life: 0.13, size: 0.03 * K, grows: 0.4 * K, colour: [0.15, 0.5, 1.4], alpha: 0.5, hot: true }); for (let i = 0; i < 46; i++) specks.add(here, v.set(spread(0.9), spread(0.7) + 0.35, spread(0.9)).multiplyScalar(K), { life: 0.5 + Math.random() * 0.8, size: (0.003 + Math.random() * 0.008) * K, falls: 1.2 * K, drag: 1.6, colour: Math.random() < 0.5 ? [0.1, 0.5, 2.2] : [0.5, 1.6, 2.6], hot: true })
  },
  /** A giant, all of it, from the middle out. Ten times as much of everything. */
  felled(from: Vector3, colour: string) { const { K } = colossal, here = from.clone().multiplyScalar(K); stains.dab(from, 0.55, { arms: 26 }); for (let i = 0; i < 6; i++) stains.dab(q0.copy(from).add(v.set(spread(0.9), 0, spread(0.9))), 0.1 + Math.random() * 0.14); mess.meat(from, 140, 0.055, 2.5); mess.spray(from, 150, 3); for (let i = 0; i < 150; i++) mess.cube(from, 2.2, 0.05, Math.random() < 0.25 ? colour : BLUES[i % BLUES.length], 5); specks.add(here, v.set(0, 0, 0), { life: 0.2, size: 0.2 * K, grows: 3 * K, colour: [0.15, 0.5, 1.4], alpha: 0.55, hot: true }) },
  /** A knock, on something with a skin */
  hit(from: Vector3) { const { K } = colossal, here = from.clone().multiplyScalar(K); sparks(here, v.set(0, 1, 0), 16, 0.35 * K); smoke(here, v.set(0, 0.03 * K, 0), { many: 6, size: 0.012 * K, grows: 0.05 * K, life: 1.4, colour: [0.2, 0.19, 0.18], alpha: 0.4, wide: 0.015 * K }); for (let i = 0; i < 9; i++) mess.cube(from, 0.6, 0.007, i % 3 ? '#c9ced1' : '#17181a', 2.4) },
  /** The bang, then the other bang, then the rest of it coming down, then it smoking for a while */
  boom(from: Vector3, tint: string, big = 1) {
    const { K } = colossal, k = 0.13 * K * big, here = from.clone().multiplyScalar(K); burst(here, k); mess.rings.push({ at: from.clone(), age: 0, big }); specks.add(here, v.set(0, 0, 0), { life: 0.09, size: 3.4 * k, grows: 22 * k, colour: [2.6, 2.3, 1.8], alpha: 0.9, hot: true })
    for (let i = 0; i < 46 * Math.min(2, big); i++) mess.cube(from, 1.3 * Math.sqrt(big), 0.017, Math.random() < 0.6 ? tint : ['#1b2a34', '#9aa3a8', '#17181a'][i % 3], 4); for (const c of mess.cubes.slice(-11)) { c.smokes = 0; c.going.y = 1.1 + Math.random() * 1.1; c.going.multiplyScalar(1.25); c.size *= 1.3 }
    // The ball goes up, and turns itself inside out on the way
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, out = 0.6 + Math.random() * 0.5; specks.add(here, v.set(Math.cos(a) * out, 2.6 + Math.random() * 1.6, Math.sin(a) * out).multiplyScalar(k), { life: 0.9 + Math.random() * 0.7, size: 0.5 * k, grows: 1.1 * k, drag: 1.1, colour: [1.7, 0.5 + Math.random() * 0.25, 0.08], alpha: 0.6, hot: true }) }
    for (let i = 0; i < 2 + Math.round(big); i++) mess.due.push({ in: 0.13 + i * 0.17 + Math.random() * 0.08, go: () => { const p = here.clone().add(new Vector3(spread(1.6), Math.random() * 1.3, spread(1.6)).multiplyScalar(k)), s = k * (0.38 + Math.random() * 0.3); specks.add(p, v.set(0, 0, 0), { life: 0.12, size: 1.6 * s, grows: 8 * s, colour: [2.3, 1.7, 0.9], alpha: 0.9, hot: true }); for (let j = 0; j < 14; j++) specks.add(p, v.set(spread(6), Math.random() * 7, spread(6)).multiplyScalar(s), { life: 0.35 + Math.random() * 0.5, size: 0.4 * s, grows: 2 * s, drag: 2.6, colour: [1.9, 0.6 + Math.random() * 0.4, 0.1], alpha: 0.8, hot: true }) } })
    if (from.y < 0.9 * big) { stains.dab(from, 0.17 * big, { what: 'soot', strong: 0.92 }); mess.fires.push({ at: new Vector3(from.x, floorAt(from), from.z), left: 8 + big * 2, big, next: 0.5 }); if (mess.fires.length > 5) mess.fires.shift() }
  },
  piece(limb: RipLimb, from: Vector3, aim: Vector3, colour: string, who: string) {
    mess.bits.push({ key: ++keys, limb, at: from.clone(), going: aim.clone().setLength(0.55).add(v.set(0, 0.35, 0)), turn: new Quaternion().setFromUnitVectors(UP, v.copy(aim).lengthSq() > 1e-6 ? v.normalize() : UP), axis: new Vector3(spread(1), spread(1), spread(1)).normalize(), fast: 5, colour, age: 0, who }); mess.meat(from, 28, 0.0065, 0.7, aim); mess.spray(from, 70, 0.95, aim); if (from.y < 0.7) stains.dab(from, 0.05, { arms: 12 }); if (mess.bits.length > 16) mess.bits.shift(); mess.changed()
    const { K } = colossal, here = from.clone().multiplyScalar(K); for (let i = 0; i < 26; i++) specks.add(here, v.copy(aim).multiplyScalar(0.4).add(q0.set(spread(0.35), spread(0.35) + 0.1, spread(0.35))).multiplyScalar(K), { life: 0.4 + Math.random() * 0.6, size: (0.004 + Math.random() * 0.007) * K, falls: 2 * K, drag: 0.8, colour: i % 3 ? [0.08, 0.35, 1.5] : [0.9, 1.9, 0.2], hot: i % 3 === 0 })
  },
  clear() { mess.cubes.length = mess.lumps.length = mess.bits.length = mess.due.length = mess.fires.length = mess.rings.length = 0 },
}
const q0 = new Vector3()
/** Falls, bounces about as much as meat does, and stops. How hard it just landed, or nothing. */
function fall(p: { at: Vector3; going: Vector3; turn: Quaternion; axis: Vector3; fast: number }, r: number, dt: number): number { p.going.y -= 5.5 * dt; p.at.addScaledVector(p.going, dt); const low = floorAt(p.at) + r; let hit = 0; if (p.at.y < low) { hit = -p.going.y; p.at.y = low; if (p.going.y < 0) p.going.y *= -0.32; p.going.x *= Math.pow(0.002, dt); p.going.z *= Math.pow(0.002, dt); p.fast *= Math.pow(0.004, dt); if (Math.abs(p.going.y) < 0.12) p.going.y = 0 } if (p.fast > 0.02) p.turn.premultiply(q.setFromAxisAngle(p.axis, p.fast * dt)); return hit }
/** What something wet leaves where it lands, and all the way along to where it stops. There is only so much of it to go round in any one frame. */
let ink = 0
const smear = (p: { at: Vector3; going: Vector3; trail?: number }, r: number, hit: number, dt: number) => { if (ink <= 0) return; const quick = Math.hypot(p.going.x, p.going.z); if (hit > 0.45) { ink--; stains.dab(p.at, r * (1.4 + Math.min(1.6, hit * 0.7)), { aim: quick > 0.2 ? p.going : undefined, arms: 6 }); p.trail = 0.04 } else if (hit > 0 && quick > 0.05 && (p.trail = (p.trail ?? 0) - dt * (0.4 + quick * 3)) <= 0) { ink--; p.trail = 0.035; stains.dab(p.at, r * 0.95, { arms: 1, strong: 0.6 }) } }
const WAVES = 4
export function ColossalMess() {
  const cubes = useMemo(() => { const m = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ roughness: 0.3, emissive: '#0a2a66', emissiveIntensity: 0.35 }), CUBES); m.setColorAt(0, paint.set('#fff')); m.count = 0; m.castShadow = true; m.frustumCulled = false; m.raycast = nothing; return m }, []), lumps = useMemo(() => MEATS.map(([kind]) => { const m = new InstancedMesh(litterShape(kind), fleshSkin(), LUMPS); m.setColorAt(0, paint.set('#fff')); m.count = 0; m.castShadow = true; m.frustumCulled = false; m.raycast = nothing; return m }), []), [, redraw] = useState(0), waves = useRef<Array<Mesh | null>>([]); mess.changed = () => redraw(n => n + 1)
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05), many = MEATS.map(() => 0), { K } = colossal; let kept = 0; ink = 7
    for (let i = mess.due.length; i--;) if ((mess.due[i].in -= dt) <= 0) mess.due.splice(i, 1)[0].go()
    for (let i = mess.fires.length; i--;) { const f = mess.fires[i]; if ((f.left -= dt) <= 0) { mess.fires.splice(i, 1); continue } if ((f.next -= dt) > 0) continue; f.next = 0.11; const old = Math.min(1, f.left / 6), here = q0.copy(f.at).add(v.set(spread(0.07 * f.big), 0.015, spread(0.07 * f.big))).multiplyScalar(K); smoke(here, v.set(0, 0.16 * K, 0), { size: 0.03 * K * f.big, grows: 0.09 * K * f.big, life: 2.6, colour: [0.11, 0.105, 0.1], alpha: 0.42 * old, wide: 0 }); if (Math.random() < old * 0.8) specks.add(here, v.set(0, 0.12 * K, 0), { life: 0.3 + Math.random() * 0.25, size: 0.022 * K * f.big, grows: -0.03 * K, colour: [2, 0.75, 0.12], alpha: 0.8, hot: true }) }
    for (let i = mess.rings.length; i--;) if ((mess.rings[i].age += dt) > 0.55) mess.rings.splice(i, 1)
    waves.current.forEach((m, i) => { const r = mess.rings[i]; if (!m) return; m.visible = !!r; if (!r) return; const f = r.age / 0.55; m.position.copy(r.at); m.scale.setScalar((0.08 + Math.sqrt(f) * 0.85) * r.big); (m.material as MeshStandardMaterial).opacity = (1 - f) * (1 - f) * 0.55 }); for (const l of mess.lumps) {
      if ((l.age += dt) > l.life) continue; const quick = l.going.length(); smear(l, l.size, fall(l, l.size * 0.45, dt), dt); mess.lumps[kept++] = l; if (quick > 0.35 && (l.leaks -= dt) < 0) { l.leaks = 0.06; specks.add(q0.copy(l.at).multiplyScalar(colossal.K), v.set(0, 0, 0), { life: 0.35, size: l.size * 0.55 * colossal.K, falls: 1.5 * colossal.K, colour: [0.012, 0.05, 0.32], alpha: 0.8 }) }
      const s = l.size * MEATS[l.kind][1] * Math.min(1, (l.life - l.age) * 1.4), n = many[l.kind]++; lumps[l.kind].setMatrixAt(n, at.compose(l.at, l.turn, v.setScalar(s))); lumps[l.kind].setColorAt(n, paint.setScalar(l.dark * Math.max(0.55, 1 - l.age * 0.04)))
    } mess.lumps.length = kept; lumps.forEach((m, i) => { m.count = many[i]; m.visible = many[i] > 0; if (many[i]) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true } })
    let n = 0; for (const c of mess.cubes) { if ((c.age += dt) > c.life) continue; fall(c, c.size / 2, dt); if (c.smokes !== undefined && c.age < 1.7 && (c.smokes -= dt) <= 0) { c.smokes = 0.035; q0.copy(c.at).multiplyScalar(K); specks.add(q0, v.set(0, 0, 0), { life: 1.1, size: 0.011 * K, grows: 0.03 * K, colour: [0.14, 0.13, 0.125], alpha: 0.4 }); specks.add(q0, v.set(0, 0, 0), { life: 0.18, size: 0.014 * K, colour: [2, 0.8, 0.15], alpha: 0.8, hot: true }) } mess.cubes[n] = c; const s = c.size * Math.min(1, (c.life - c.age) * 2.2); cubes.setMatrixAt(n, at.compose(c.at, c.turn, v.setScalar(s))); cubes.setColorAt(n++, c.colour) }
    mess.cubes.length = n; cubes.count = n; cubes.visible = n > 0; if (n) { cubes.instanceMatrix.needsUpdate = true; cubes.instanceColor!.needsUpdate = true }
    let gone = false; for (const b of mess.bits) { smear(b, b.limb === 'head' ? 0.02 : 0.013, fall(b, b.limb === 'head' ? 0.024 : 0.009, dt), dt); if ((b.age += dt) > STAYS) gone = true } if (gone) { mess.bits = mess.bits.filter(b => b.age <= STAYS); mess.changed() }
  })
  return <group name="mess"><primitive object={cubes} />{lumps.map(m => <primitive key={m.uuid} object={m} />)}{mess.bits.map(b => <OneBit key={b.key} bit={b} />)}{Array.from({ length: WAVES }, (_, i) => <mesh key={i} ref={m => { waves.current[i] = m }} rotation={[-Math.PI / 2, 0, 0]} visible={false} raycast={nothing}><ringGeometry args={[0.86, 1, 56]} /><meshBasicMaterial color={[1.7, 1.3, 0.8]} transparent opacity={0.5} side={2} depthWrite={false} blending={AdditiveBlending} toneMapped={false} /></mesh>)}</group>
}
const arm = new CapsuleGeometry(0.0078, 0.058, 5, 12)
/** A piece of somebody, with whatever was running through it still running out of it */
function OneBit({ bit }: { bit: Bit }) {
  const root = useRef<Group>(null); useFrame(() => { root.current?.position.copy(bit.at); root.current?.quaternion.copy(bit.turn) })
  return <group ref={root}>{bit.limb === 'head' ? <>
    <SeveredHead who={bit.who} color={bit.colour} r={0.026} ends={false} />
    {/* All the way down to the bit you sit on */}
    {Array.from({ length: 11 }, (_, i) => <mesh key={i} geometry={knuckle()} position={[Math.sin(i * 0.5) * 0.004, -0.026 - i * 0.0052, i * i * 0.00022]} rotation={[i * 0.09, 0, 0]} scale={0.125 - i * 0.0045} castShadow raycast={nothing}><BoneMaterial /></mesh>)}
    <group position={[0, -0.0205, 0]} rotation={[Math.PI, 0, 0]}><Suspense fallback={null}><Stump radius={0.0125} bone={0} skinColor={bit.colour} /></Suspense><LiveEnds radius={0.0075} /></group>
  </> : <>
    <mesh geometry={arm} castShadow raycast={nothing}><meshStandardMaterial color={bit.colour} roughness={0.45} /></mesh><mesh position={[0, 0.04, 0]} castShadow raycast={nothing}><sphereGeometry args={[0.0098, 12, 10]} /><meshStandardMaterial color={bit.colour} roughness={0.5} /></mesh>
    <group position={[0, -0.033, 0]} rotation={[Math.PI, 0, 0]}><Suspense fallback={null}><Stump radius={0.0085} skinColor={bit.colour} /></Suspense><LiveEnds radius={0.0066} /></group>
  </>}</group>
}

// ---- Mouths, and where they lead ----------------------------------------------------------------------
/** Half a set of teeth, round the inside of a mouth a third of a metre across to whoever is about to go into it */
const jawful = (() => { let made: BufferGeometry | null = null; return () => { if (made) return made; const kit = new Kit(); for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2.5, big = 1 - Math.abs(i - 5) * 0.07; kit.shape(new SphereGeometry(0.0082 * big, 10, 8).scale(0.92, i === 3 || i === 7 ? 1.7 : 1.25, 0.7), i === 6 ? '#d8c98e' : '#f6f1dd', [Math.sin(a) * 0.053, -0.004, Math.cos(a) * 0.017 - 0.017], [0, a, 0]) } kit.shape(new CapsuleGeometry(0.0062, 0.09, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.8, 0.9), '#3c7fd8', [0, 0.004, -0.004]); return made = kit.build() } })()
const lips = (() => { let made: BufferGeometry | null = null; return () => made ??= new LatheGeometry([[0.05, -0.012], [0.058, -0.002], [0.0635, 0.006], [0.058, 0.012], [0.049, 0.008], [0.044, -0.006]].map(([x, y]) => new Vector2(x, y)), 34).rotateX(Math.PI / 2) })()
/** How far apart they are for one second after something has gone down, and before that, how near it is */
const gulps = new Map<string, number>()
export const swallowing = (who: string) => { gulps.set(who, performance.now()) }
/** One giant's: opens when somebody small is on their way to it, shuts when they are in it, and then there is the matter of where they went */
function Maw({ who }: { who: Someone }) {
  const root = useRef<Group>(null), upper = useRef<Mesh>(null), lower = useRef<Group>(null), ring = useRef<Mesh>(null), throat = useRef<Mesh>(null), lump = useRef<Mesh>(null), tummy = useRef<Mesh>(null), gape = useRef(0), fingers = useRef<Group>(null), inner = useRef<Group>(null)
  useFrame(({ clock }, dt) => {
    const live = game.players.get(who.id) ?? who, node = root.current; if (!node) return; const pose = game.bodies.pose(live, 0), t = clock.elapsedTime
    node.position.set(0, -0.088, -0.247).applyQuaternion(pose.look).add(pose.head); node.position.y += FLESH.lift; node.quaternion.copy(pose.look)
    let want = 0; for (const [, g] of game.grips) if (g.by === live.id) { const away = game.handOf(live, g.hand, v).setY(v.y + HOLD).distanceTo(node.position); want = Math.max(want, Math.min(1, Math.max(0, 1 - (away - 0.09) / 0.26))) }
    const since = (performance.now() - (gulps.get(live.id) ?? -1e9)) / 1000; if (since < 0.16) want = 1; const pried = jaws.open(live.id), hard = jaws.strain(live.id); want = Math.max(want, pried * 0.95); gape.current += (want - gape.current) * Math.min(1, dt * (since < 0.6 ? 26 : 11)); const k = gape.current; node.visible = k > 0.02
    ring.current?.scale.set(0.72 + k * 0.34, 0.1 + k * 0.98, 1); throat.current?.scale.set(0.72 + k * 0.34, 0.1 + k * 0.98, 1); if (upper.current) upper.current.position.y = 0.046 * k; if (lower.current) { lower.current.position.y = -0.05 * k; lower.current.rotation.z = Math.PI } if (inner.current) inner.current.visible = k > 0.2
    // Somebody small has hold of both rows, from behind, and you can see that they do
    if (fingers.current) { fingers.current.visible = hard > 0.02 && k > 0.05; fingers.current.children.forEach((f, i) => { const up = i % 2 ? -1 : 1; f.position.set((i < 2 ? -1 : 1) * 0.016 + Math.sin(t * 41 + i) * 0.0008, up * (0.046 * k - 0.0125 + (up < 0 ? 0.0015 : 0)) + Math.sin(t * 53 + i * 2) * 0.0006, -0.005) }) }
    // A lump, on its way down: under the chin, over the gap where a neck would be, and down the front. And after that, something lit, moving about.
    const down = lump.current; if (down) {
      const f = (since - 0.1) / 0.95, chin = f / 0.36, chest = (f - 0.46) / 0.54; down.visible = f > 0 && f < 0.36 || chest > 0 && chest < 1
      if (down.visible) {
        const swell = Math.sin(Math.min(1, chin < 1 ? chin : chest) * Math.PI); if (chin < 1) { const a = 0.45 + chin * 0.95; down.position.copy(v.set(0, -Math.sin(a), -Math.cos(a)).multiplyScalar(FLESH.head * 0.9).applyQuaternion(pose.look)).add(pose.head).y += FLESH.lift } else { const k2 = chest * chest * (3 - 2 * chest); down.position.set(0, 0.4 - k2 * 0.24, -0.15 - Math.sin(k2 * Math.PI * 0.5) * 0.09).applyQuaternion(pose.turn).add(pose.body) }
        down.scale.set(1.15, 0.85, 1).multiplyScalar(0.03 + swell * 0.045); down.quaternion.copy(chin < 1 ? pose.look : pose.turn)
      }
    }
    const full = tummy.current; if (full) { const many = game.players.size ? [...game.players.values()].filter(p => p.gut === live.id).length : 0; full.visible = many > 0; if (many) { game.bodies.belly(live, full.position); full.position.add(v.set(Math.sin(t * 2.1) * 0.016, 0.055 + Math.sin(t * 1.4 + 1) * 0.014, -0.028).applyQuaternion(pose.turn)); full.scale.set(1, 0.92, 0.8).multiplyScalar(0.115 + Math.min(4, many) * 0.013 + Math.sin(t * 3.2) * 0.006 + Math.max(0, Math.sin(t * 9)) * 0.004) } }
  })
  return <>
    <group ref={root} visible={false}>
      <mesh ref={ring} geometry={lips()} raycast={nothing}><meshStandardMaterial color={who.color} roughness={0.35} envMap={daylight()} envMapIntensity={0.3} /></mesh>
      <mesh ref={throat} position={[0, 0, 0.012]} raycast={nothing}><sphereGeometry args={[0.052, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#0a3fc4" emissive="#06247e" emissiveIntensity={0.8} roughness={0.15} side={2} /></mesh>
      <group ref={inner}><mesh position={[0, -0.03, 0.022]} rotation={[-0.35, 0, 0]} scale={[0.031, 0.012, 0.036]} raycast={nothing}><sphereGeometry args={[1, 22, 14]} /><meshStandardMaterial color="#2f6fe8" roughness={0.12} envMap={daylight()} envMapIntensity={0.5} /></mesh><mesh position={[0, 0.022, 0.044]} scale={[0.0065, 0.014, 0.0065]} raycast={nothing}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#3c7fd8" roughness={0.15} /></mesh><mesh position={[0, -0.003, 0.054]} raycast={nothing}><circleGeometry args={[0.02, 24]} /><meshBasicMaterial color="#010512" side={2} /></mesh></group>
      <group ref={fingers} visible={false}>{[0, 1, 2, 3].map(i => <group key={i}>{[-1, 0, 1].map(f => <mesh key={f} position={[f * 0.0034, 0, 0]} scale={[1, 1.9, 1.3]} raycast={nothing}><sphereGeometry args={[0.0018, 8, 6]} /><meshStandardMaterial color="#e9e4d8" roughness={0.5} /></mesh>)}</group>)}</group>
      <mesh ref={upper} geometry={jawful()} raycast={nothing}><meshStandardMaterial vertexColors roughness={0.3} /></mesh><group ref={lower}><mesh geometry={jawful()} raycast={nothing}><meshStandardMaterial vertexColors roughness={0.3} /></mesh></group>
    </group>
    <mesh ref={lump} visible={false} raycast={nothing}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color={who.color} roughness={0.45} envMap={daylight()} envMapIntensity={0.3} /></mesh>
    <mesh ref={tummy} visible={false} raycast={nothing}><sphereGeometry args={[1, 28, 20]} /><meshStandardMaterial color="#0f4fe0" emissive="#0a5cff" emissiveIntensity={0.55} roughness={0.12} transparent opacity={0.86} envMap={daylight()} envMapIntensity={0.5} /></mesh>
  </>
}
const w = new Vector3()
export function ColossalMaws() {
  const [all, setAll] = useState<Someone[]>([]), seen = useRef('')
  useFrame(() => { const big = game.here().filter(p => !p.tiny), names = big.map(p => p.id + p.color).join(); if (names !== seen.current) { seen.current = names; setAll(big) } })
  return <group name="maws">{all.map(p => <Maw key={p.id} who={p} />)}</group>
}
