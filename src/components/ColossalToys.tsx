import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { CapsuleGeometry, CylinderGeometry, DoubleSide, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, Vector2, Vector3, type BufferGeometry, type Group } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { specks } from '@/lib/burstsOf'
import { Kit } from '@/lib/cargoKit'
import { colossal } from '@/lib/colossal'
import { bots } from '@/lib/colossalAll'
import { BOT, type Falling } from '@/lib/colossalBots'
import { BOARD, HALF } from '@/lib/colossalBricks'
import { HOLE, ROOM, TOYBOX } from '@/lib/colossalRoom'
import { daylight, plastic, Press } from './ColossalRoom'
import { FONTS, Text } from './GameText'

/** WHAT CAME IN THE BOX: six plastic robots, a great many darts, and a hole in the wall for people who have had enough of both. Room metres. */
const nothing = () => {}, v = new Vector3(), w = new Vector3(), q = new Quaternion(), at = new Matrix4(), one = new Vector3(1, 1, 1), AHEAD = new Vector3(0, 0, -1), TAU = Math.PI * 2
const TINTS = ['#d8402f', '#2f7fd0', '#f0b72c', '#48a858', '#9b59b6'], DARK = '#2a2f34', CHROME = '#d4dade'
type Part = 'trunk' | 'head' | 'arm' | 'gun' | 'leg'
const PARTS: readonly { part: Part; at: readonly [number, number, number]; side?: -1 | 1 }[] = [{ part: 'trunk', at: [0, 0.05, 0] }, { part: 'head', at: [0, 0.107, 0] }, { part: 'arm', at: [-0.035, 0.094, 0], side: -1 }, { part: 'gun', at: [0.035, 0.094, 0], side: 1 }, { part: 'leg', at: [-0.014, 0.05, 0], side: -1 }, { part: 'leg', at: [0.014, 0.05, 0], side: 1 }]
const soft = (x: number, y: number, z: number, r: number) => new RoundedBoxGeometry(x, y, z, 2, r)
/** Injection moulded, with the seam still on it. Each part goes round wherever it turns, and all of it looks along -Z. */
function moulded(tint: string): Record<Part, BufferGeometry> {
  const kit = new Kit(), out = {} as Record<Part, BufferGeometry>, done = (part: Part) => { out[part] = kit.build() }
  kit.shape(soft(0.05, 0.052, 0.036, 0.005), tint, [0, 0.028, 0]); kit.shape(soft(0.036, 0.026, 0.004, 0.0015), '#f4efe0', [0, 0.034, -0.0185]); for (const [i, c] of ['#e23b2e', '#f0b72c', '#3aa655'].entries()) kit.tube([0.0032, 0.0036, 0.004], c, [-0.011 + i * 0.011, 0.04, -0.021], [Math.PI / 2, 0, 0], 12); for (let i = 0; i < 4; i++) kit.box([0.026, 0.0012, 0.001], DARK, [0, 0.0315 - i * 0.0027, -0.0207]); kit.box([0.0008, 0.053, 0.0368], DARK, [0.0252, 0.028, 0])
  // Key in its back, which goes round
  kit.tube([0.002, 0.002, 0.012], CHROME, [0, 0.032, 0.023], [Math.PI / 2, 0, 0], 8); for (const s of [-1, 1]) kit.ring(0.0062, 0.0016, CHROME, [s * 0.0068, 0.032, 0.029]); kit.tube([0.014, 0.017, 0.006], DARK, [0, 0.0015, 0]); kit.tube([0.009, 0.009, 0.005], DARK, [0, 0.0555, 0]); done('trunk')
  kit.shape(soft(0.042, 0.034, 0.034, 0.004), tint, [0, 0.0205, 0]); kit.shape(soft(0.036, 0.016, 0.004, 0.0015), DARK, [0, 0.0245, -0.0172]); kit.box([0.02, 0.0022, 0.002], CHROME, [0, 0.0098, -0.0175]); for (let i = 0; i < 5; i++) kit.box([0.0007, 0.0036, 0.0026], DARK, [-0.008 + i * 0.004, 0.0098, -0.0178]); for (const s of [-1, 1]) kit.tube([0.006, 0.007, 0.006], CHROME, [s * 0.0238, 0.021, 0], [0, 0, Math.PI / 2], 14); kit.tube([0.0009, 0.0013, 0.014], CHROME, [0.008, 0.044, 0.002], [0, 0, -0.1], 8); kit.ball(0.0033, '#f0b72c', [0.0087, 0.0515, 0.002]); kit.tube([0.007, 0.007, 0.006], DARK, [0, 0.002, 0]); done('head')
  for (const part of ['arm', 'gun'] as const) { kit.ball(0.0085, CHROME, [0, 0, 0]); for (let i = 0; i < 4; i++) kit.ring(0.0052, 0.0014, DARK, [0, -0.01 - i * 0.0042, 0], [Math.PI / 2, 0, 0]); kit.shape(soft(0.0135, 0.02, 0.0135, 0.003), tint, [0, -0.036, 0]); if (part === 'arm') for (const s of [-1, 1]) kit.shape(soft(0.0032, 0.013, 0.007, 0.0012), CHROME, [s * 0.0048, -0.052, 0], [0, 0, s * -0.2]); else { kit.tube([0.0056, 0.0066, 0.02], '#ff7b1c', [0, -0.055, 0], [0, 0, 0], 18); kit.tube([0.0038, 0.0038, 0.0204], DARK, [0, -0.0552, 0], [0, 0, 0], 14); kit.ring(0.0062, 0.0011, '#fff3e2', [0, -0.0648, 0], [Math.PI / 2, 0, 0]) } done(part) }
  kit.tube([0.0075, 0.0085, 0.022], CHROME, [0, -0.013, 0], [0, 0, 0], 16); kit.shape(soft(0.019, 0.02, 0.023, 0.004), tint, [0, -0.031, -0.001]); kit.shape(soft(0.022, 0.0095, 0.034, 0.003), DARK, [0, -0.045, -0.004]); done('leg'); return out
}
let moulds: Record<Part, BufferGeometry>[] | null = null
const mould = (tint: number) => (moulds ??= TINTS.map(moulded))[tint % TINTS.length]
let eyes: BufferGeometry | null = null
const eyeShape = () => eyes ??= (() => { const kit = new Kit(); for (const s of [-1, 1]) kit.shape(new CylinderGeometry(0.0052, 0.0052, 0.0012, 18).rotateX(Math.PI / 2), '#ffffff', [s * 0.0092, 0.0245, -0.0196]); return kit.build() })()
let skin: MeshStandardMaterial | null = null
const moulding = () => skin ??= plastic({ roughness: 0.28, envMapIntensity: 0.6 })
/** All of one, with something to get hold of every part by */
function Body({ tint, parts, lit, on }: { tint: number; parts: (i: number, g: Group | null) => void; lit?: (m: Mesh | null) => void; on?: string }) {
  const shapes = mould(tint)
  return <>{PARTS.map(({ part, at: spot }, i) => <group key={i} position={spot} ref={g => parts(i, g)}><mesh geometry={shapes[part]} material={moulding()} castShadow raycast={nothing} dispose={null} />{part === 'head' && <mesh ref={lit} geometry={eyeShape()} raycast={nothing} dispose={null}><meshBasicMaterial color={on ?? '#ffd9a0'} toneMapped={false} /></mesh>}</group>)}</>
}
/** One that is still at it */
function OneBot({ of, n }: { of: string; n: number }) {
  const root = useRef<Group>(null), parts = useRef<(Group | null)[]>([]), lit = useRef<Mesh>(null), up = useRef(0)
  useFrame(({ clock }, dt) => {
    let b = null as null | (typeof bots.mine)[number]; for (const o of bots.all()) if (o.of === of && o.n === n) { b = o; break } const node = root.current; if (!node) return; node.visible = !!b; if (!b) return; const t = clock.elapsedTime, step = b.strode / 0.034, swing = b.walks ? Math.sin(step) : 0, ow = Math.max(0, 1 - b.hit * 4)
    node.position.copy(b.at); node.position.y += Math.abs(swing) * 0.003; node.rotation.set(ow * Math.sin(b.hit * 60) * 0.12, b.yaw, swing * 0.09 + ow * Math.sin(b.hit * 47) * 0.2, 'YXZ'); up.current += (Math.min(1, b.aims / BOT.raise * 1.3) - up.current) * Math.min(1, dt * 14)
    const [, head, arm, gun, left, right] = parts.current; if (head) { head.rotation.y = b.walks ? Math.sin(t * 1.7 + n) * 0.35 : Math.sin(t * 0.8 + n) * 0.6 * (1 - up.current); head.position.y = 0.107 + Math.max(0, ow) * 0.004 } if (arm) arm.rotation.x = swing * -0.5 + up.current * 0.9; if (gun) gun.rotation.x = swing * 0.5 * (1 - up.current) + up.current * 1.5; if (left) left.rotation.x = swing * 0.62; if (right) right.rotation.x = -swing * 0.62
    if (lit.current) (lit.current.material as unknown as { color: { setRGB(r: number, g: number, b: number): void } }).color.setRGB(...(up.current > 0.4 ? [2.4, 0.25 + 0.3 * Math.sin(t * 40), 0.15] : [1.5, 1.2, 0.7]) as [number, number, number])
  })
  return <group ref={root} name="robot" visible={false}><Body tint={n % 5} parts={(i, g) => { parts.current[i] = g }} lit={m => { lit.current = m }} /></group>
}
const ground = (x: number, z: number) => Math.abs(x) < HALF && Math.abs(z) < HALF ? BOARD : 0, spray = (n: number) => (Math.random() - 0.5) * 2 * n
const crackle = (from: Vector3, many: number, colour: readonly [number, number, number] = [2.2, 1.7, 0.6]) => { const { K } = colossal; for (let i = 0; i < many; i++) specks.add(v.copy(from).multiplyScalar(K), w.set(spray(0.35), Math.random() * 0.45, spray(0.35)).multiplyScalar(K), { life: 0.2 + Math.random() * 0.4, size: 0.0028 * K, falls: 1.4 * K, drag: 0.8, colour, hot: true }) }
const puff = (from: Vector3, many: number) => { const { K } = colossal; for (let i = 0; i < many; i++) specks.add(v.copy(from).multiplyScalar(K), w.set(spray(0.03), 0.06 + Math.random() * 0.05, spray(0.03)).multiplyScalar(K), { life: 0.6 + Math.random() * 0.7, size: 0.008 * K, grows: 0.022 * K, drag: 1.4, colour: [0.3, 0.3, 0.32], alpha: 0.4 }) }
/** One that is not. There are four ways for one to go, and every one of them was in the brochure. */
function OneFall({ fall: f }: { fall: Falling }) {
  const root = useRef<Group>(null), tilt = useRef<Group>(null), parts = useRef<(Group | null)[]>([]), lit = useRef<Mesh>(null), coil = useRef<Mesh>(null), flag = useRef<Group>(null), s = useRef({ spark: 0, down: false, popped: false }), flies = useMemo(() => PARTS.map(({ at: spot }) => ({ at: new Vector3(...spot).applyAxisAngle(v.set(0, 1, 0), f.yaw).add(f.at), going: new Vector3(spray(0.55), 0.55 + Math.random() * 0.8, spray(0.55)).addScaledVector(f.push, 0.4), turn: new Quaternion().setFromAxisAngle(v.set(0, 1, 0), f.yaw), axis: new Vector3(spray(1), spray(1), spray(1)).normalize(), fast: 9 + Math.random() * 14 })), [f]), spring = useMemo(() => { const kit = new Kit(); for (let i = 0; i < 9; i++) kit.ring(0.0055, 0.0009, CHROME, [0, i * 0.0052, 0], [Math.PI / 2, 0, 0]); return kit.build() }, [])
  useEffect(() => () => spring.dispose(), [spring])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05), t = f.age, goes = BOT.goes[f.how], node = root.current, lean = tilt.current, x = s.current; if (!node || !lean) return; const gone = Math.min(1, Math.max(0, (goes - t) / 0.35)); node.scale.setScalar(gone)
    if ((x.spark -= dt) <= 0 && t < goes - 0.5) { x.spark = 0.09 + Math.random() * 0.1; w.copy(f.at).setY(f.at.y + 0.1); if (f.how !== 'apart') { crackle(w.clone(), 4); puff(w.clone(), 1) } }
    const glow = (r: number, g: number, b: number) => { if (lit.current) (lit.current.material as unknown as { color: { setRGB(r: number, g: number, b: number): void } }).color.setRGB(r, g, b) }, blinks = Math.sin(t * 34) > 0, [, head, arm, gun, left, right] = parts.current
    if (f.how === 'apart') {
      // The screws were the first thing they saved money on
      if (!x.down) { x.down = true; crackle(w.copy(f.at).setY(f.at.y + 0.07).clone(), 30); puff(w.clone(), 8) } node.position.set(0, 0, 0); node.rotation.set(0, 0, 0); lean.rotation.set(0, 0, 0); flies.forEach((p, i) => { const g = parts.current[i]; if (!g) return; p.going.y -= 4.6 * dt; p.at.addScaledVector(p.going, dt); const low = ground(p.at.x, p.at.z) + 0.011; if (p.at.y < low) { p.at.y = low; p.going.y = Math.abs(p.going.y) > 0.16 ? Math.abs(p.going.y) * 0.46 : 0; const drag = Math.pow(0.02, dt * 3); p.going.x *= drag; p.going.z *= drag; p.fast *= Math.pow(0.02, dt * 2.4) } p.turn.premultiply(q.setFromAxisAngle(p.axis, p.fast * dt)); g.position.copy(p.at); g.quaternion.copy(p.turn); g.scale.setScalar(gone) }); node.scale.setScalar(1); glow(blinks ? 2 : 0.1, 0.1, 0.1); return
    }
    node.position.copy(f.at); node.rotation.set(0, f.yaw, 0); const tip = (from: number, long: number) => { const k = Math.min(1, Math.max(0, (t - from) / long)), e = k < 0.75 ? (k / 0.75) ** 2.4 : 1 - 0.1 * Math.sin((k - 0.75) / 0.25 * Math.PI); return e * Math.PI / 2 }
    if (f.how === 'head') {
      // Up it goes, on what turns out to have been a spring all along, and the rest of it goes looking for it
      const k = Math.min(1, t / 0.16), rise = t < 0.5 ? 0.1 * Math.sin(k * Math.PI / 2) : 0.1 * Math.exp(-(t - 0.5) * 1.2) * (0.6 + 0.4 * Math.cos((t - 0.5) * 21)), wander = Math.min(t, 1.7), lost = tip(1.75, 0.5); if (!x.popped) { x.popped = true; crackle(w.copy(f.at).setY(f.at.y + 0.12).clone(), 16) }
      node.position.x += Math.sin(wander * 4.1) * 0.05 * Math.min(1, wander); node.position.z += (1 - Math.cos(wander * 4.1)) * 0.05 * Math.min(1, wander); node.rotation.y = f.yaw + wander * 4.1; lean.rotation.set(-lost, 0, Math.sin(t * 16) * 0.12 * (lost ? 0 : 1)); const walk = lost ? 0 : Math.sin(t * 15); if (left) left.rotation.x = walk * 0.7; if (right) right.rotation.x = -walk * 0.7; if (arm) arm.rotation.x = 2.4 + walk * 0.5; if (gun) gun.rotation.x = 2.4 - walk * 0.5
      if (head) { head.position.set(Math.sin(t * 13) * rise * 0.22, 0.107 + rise, Math.cos(t * 11) * rise * 0.22); head.rotation.set(Math.sin(t * 13) * 0.4, t * 7, Math.cos(t * 12) * 0.4) } if (coil.current) { coil.current.visible = true; coil.current.scale.set(1, Math.max(0.05, rise / 0.046), 1) } glow(blinks ? 2.2 : 0.2, blinks ? 1.6 : 0.1, 0.2)
    } else if (f.how === 'spin') {
      // Everything it had left, all at once, in the one direction
      const k = Math.min(1, t / 0.5), slow = t > 1.7 ? Math.max(0, 1 - (t - 1.7) / 0.5) : 1, lost = tip(2, 0.42), rise = t < 1.7 ? k * 0.05 + Math.sin(t * 9) * 0.004 : 0.05 * Math.max(0, 1 - ((t - 1.7) / 0.22) ** 2); node.position.y += rise; node.rotation.y = f.yaw + 26 * (k * t * 0.8) - (slow < 1 ? (1 - slow) * 3 : 0); lean.rotation.set(lost, 0, Math.sin(t * 5) * 0.14 * slow); for (const [g, side] of [[arm, -1], [gun, 1]] as const) if (g) g.rotation.set(0, 0, side * (1.45 * k * slow + 0.1)); for (const [g, side] of [[left, -1], [right, 1]] as const) if (g) g.rotation.z = side * 0.5 * k * slow; if (head) head.rotation.y = -node.rotation.y * 0.5
      if (slow > 0 && Math.random() < dt * 60) { const a = node.rotation.y; crackle(w.set(Math.cos(a) * 0.05, 0.09 + rise, -Math.sin(a) * 0.05).add(f.at).clone(), 1, [0.7, 1.6, 2.4]) } glow(slow ? 0.6 : 0.1, slow ? 1.6 : 0.1, slow ? 2.4 : 0.1)
    } else {
      // It has been an honour. It has not, but it was told to say so.
      const k = Math.min(1, t / 0.35), lost = tip(1.7, 0.7), out = t > 2.45 ? Math.min(1, (t - 2.45) / 0.2) : 0; lean.rotation.set(-lost, 0, 0); if (arm) arm.rotation.set(2.5 * k, 0, -0.75 * k); if (gun) gun.rotation.x = 0.1; if (head) head.rotation.set(t < 1.7 ? -0.2 * k : 0.1, 0, 0); if (left) left.rotation.x = 0; if (right) right.rotation.x = 0; if (flag.current) { flag.current.visible = out > 0; flag.current.scale.setScalar(Math.max(0.01, out + Math.sin(out * Math.PI) * 0.35)); flag.current.rotation.y = Math.sin(t * 7) * 0.4 } const lit2 = lost > 1.4 ? 0.05 : 1; glow(0.4 * lit2 * (blinks || t < 1 ? 1 : 0.2), 2 * lit2 * (blinks || t < 1 ? 1 : 0.2), 0.6 * lit2)
    }
  })
  return <group ref={root} name={`robot-${f.how}`}><group ref={tilt}><Body tint={f.tint} parts={(i, g) => { parts.current[i] = g }} lit={m => { lit.current = m }} />{f.how === 'head' && <mesh ref={coil} geometry={spring} material={moulding()} position={[0, 0.105, 0]} visible={false} raycast={nothing} />}</group>
    {f.how === 'salute' && <group ref={flag} visible={false} position={[0, 0.03, 0.08]}><mesh position={[0, 0.03, 0]} raycast={nothing}><cylinderGeometry args={[0.0011, 0.0011, 0.06, 8]} /><meshStandardMaterial color="#c79a63" /></mesh><mesh position={[0.0145, 0.05, 0]} raycast={nothing}><planeGeometry args={[0.029, 0.02]} /><meshStandardMaterial color="#ffffff" side={DoubleSide} roughness={0.9} /></mesh></group>}
  </group>
}
/** Foam, orange, with a sucker on the end of it. It would not hurt anybody your size. */
function Darts() {
  const mesh = useMemo(() => { const kit = new Kit(); kit.shape(new CapsuleGeometry(0.0021, 0.013, 4, 10).rotateX(Math.PI / 2), '#ff7b1c', [0, 0, 0]); kit.shape(new LatheGeometry([[0.0001, 0], [0.0014, 0.0006], [0.0034, 0.0034], [0.0037, 0.0042]].map(([a, b]) => new Vector2(a, b)), 14).rotateX(-Math.PI / 2), '#f6f1dd', [0, 0, -0.0085]); const m = new InstancedMesh(kit.build(), plastic({ side: DoubleSide, roughness: 0.6 }), 64); m.count = 0; m.castShadow = true; m.frustumCulled = false; m.raycast = nothing; return m }, [])
  useEffect(() => () => { mesh.geometry.dispose(); mesh.dispose() }, [mesh])
  useFrame(() => { let n = 0; for (const d of bots.darts) { if (n >= 64) break; mesh.setMatrixAt(n++, at.compose(d.at, q.setFromUnitVectors(AHEAD, d.way), one)) } mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = true })
  return <primitive object={mesh} />
}
/** What they come out of. The lid has never been on it. */
function ToyBox({ onWind }: { onWind: () => void }) {
  const { x, z, top } = TOYBOX, spot = useMemo(() => new Vector3(x, top + 0.05, z), [x, top, z]), look = useMemo(() => {
    const kit = new Kit(), RED = '#c8402c', CREAM = '#f3e7cc'; kit.shape(soft(0.4, top - 0.06, 0.4, 0.02), RED, [0, (top - 0.06) / 2, 0]).shape(soft(0.43, 0.05, 0.43, 0.015), CREAM, [0, 0.03, 0]).shape(soft(0.43, 0.06, 0.43, 0.015), CREAM, [0, top - 0.05, 0])
    for (const s of [-1, 1]) kit.shape(soft(0.02, top - 0.16, 0.05, 0.006), '#f0b72c', [-0.2, top / 2 - 0.02, s * 0.165]); kit.shape(soft(0.012, 0.17, 0.2, 0.004), '#1c1f22', [-0.2, 0.25, 0]); kit.shape(soft(0.09, 0.012, 0.19, 0.004), CREAM, [-0.235, 0.165, 0], [0, 0, 0.35]); return kit.build()
  }, [top]), dial = useRef<Group>(null)
  useFrame((_, dt) => { if (dial.current) dial.current.rotation.z += dt * (bots.mine.length ? 2.6 : 0.4) })
  return <group position={[x, 0, z]} name="toy-box">
    <mesh geometry={look} material={moulding()} castShadow receiveShadow raycast={nothing} dispose={null} />
    <group position={[-0.204, 0.56, 0]} rotation={[0, -Math.PI / 2, 0]}><Text raycast={nothing} font={FONTS.stencil} position={[0, 0.05, 0]} fontSize={0.058} color="#fff6d8" anchorX="center" anchorY="middle">ROBOTS</Text><Text raycast={nothing} position={[0, -0.015, 0]} fontSize={0.024} color="#fff6d8" anchorX="center" anchorY="middle">AGES 9 FEET AND UP</Text><group ref={dial} position={[0, -0.09, 0.004]}><mesh raycast={nothing} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.034, 0.034, 0.012, 9]} /><meshStandardMaterial color="#f0b72c" roughness={0.35} /></mesh><mesh raycast={nothing} position={[0, 0.018, 0.008]}><boxGeometry args={[0.007, 0.02, 0.004]} /><meshStandardMaterial color="#1c1f22" /></mesh></group></group>
    <group position={[0, top + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}><Press id="robot" at={spot} size={0.26} text="to wind up a robot. It hunts small people" press={onWind}>{cap => <><mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.01]} raycast={nothing}><cylinderGeometry args={[0.13, 0.14, 0.03, 40]} /><meshStandardMaterial color="#1c1f22" roughness={0.5} /></mesh><group ref={cap}><mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.022]} castShadow raycast={nothing}><cylinderGeometry args={[0.1, 0.11, 0.05, 40]} /><meshStandardMaterial color="#2f7fd0" emissive="#2f7fd0" emissiveIntensity={0.3} roughness={0.22} envMap={daylight()} envMapIntensity={0.7} /></mesh></group></>}</Press></group>
  </group>
}

// ---- Behind the skirting board ----------------------------------------------------------------------------
/** Somebody has made it nice. It is mostly matchboxes. */
function Den() {
  const { walls, stuff, glow } = useMemo(() => {
    const kit = new Kit(), { x, z, half, high, deep, den } = HOLE, back = x - deep, long = back - den.x0, wide = den.z1 - den.z0, cx = (back + den.x0) / 2, cz = (den.z0 + den.z1) / 2, PLASTER = '#cdb596', LATH = '#8a6a48', flat = (w: number, h: number, tint: string, at: [number, number, number], turn: [number, number, number]) => kit.shape(new PlaneGeometry(w, h, 4, 4), tint, at, turn)
    flat(long + 0.02, wide, '#7a5a3c', [cx, 0.001, cz], [-Math.PI / 2, 0, 0]); flat(long, wide, '#5b4630', [cx, den.up, cz], [Math.PI / 2, 0, 0]); flat(wide, den.up, PLASTER, [den.x0, den.up / 2, cz], [0, Math.PI / 2, 0]); flat(long, den.up, PLASTER, [cx, den.up / 2, den.z0], [0, 0, 0]); flat(long, den.up, PLASTER, [cx, den.up / 2, den.z1], [0, Math.PI, 0])
    // The back of the wall with the hole in it: a bit each side, and a bit over the top
    flat(z - half - den.z0, den.up, PLASTER, [back, den.up / 2, (den.z0 + z - half) / 2], [0, -Math.PI / 2, 0]); flat(den.z1 - z - half, den.up, PLASTER, [back, den.up / 2, (den.z1 + z + half) / 2], [0, -Math.PI / 2, 0]); flat(half * 2, den.up - high, PLASTER, [back, (den.up + high) / 2, z], [0, -Math.PI / 2, 0])
    // And the way through, which is as thick as a wall is
    flat(deep, half * 2, '#7a5a3c', [x - deep / 2, 0.0012, z], [-Math.PI / 2, 0, 0]); for (const s of [-1, 1]) flat(deep, high, '#d9cbb2', [x - deep / 2, high / 2, z + s * half], [0, s > 0 ? Math.PI : 0, 0]); const roof = new CylinderGeometry(half, half, deep, 26, 1, true, 0, Math.PI).rotateY(0).rotateZ(Math.PI / 2).scale(1, 0.8, 1); kit.shape(roof, '#d9cbb2', [x - deep / 2, high - half * 0.8, z], [0, 0, 0])
    for (let i = 0; i < 8; i++) { const a = z + (i - 3.5) * 0.19; kit.box([0.012, den.up, 0.02], LATH, [den.x0 + 0.004, den.up / 2, a]) } for (let i = 0; i < 6; i++) kit.box([long, 0.012, 0.02], LATH, [cx, den.up - 0.006, den.z0 + 0.12 + i * 0.27]); for (let i = 0; i < 12; i++) kit.box([0.0015, 0.0014, wide], '#5d4229', [den.x0 + i * long / 12, 0.0012, cz]); const walls2 = kit.build()
    // ---- A bed, which strikes on the box; a table that had cotton on it; a stool that is a thimble
    kit.stand(-8.3, 0.98, 0.12).shape(soft(0.4, 0.09, 0.24, 0.006), '#2f5fa8', [0, 0.045, 0]).box([0.36, 0.03, 0.2], '#f3efe4', [0, 0.092, 0]).shape(soft(0.25, 0.022, 0.215, 0.009), '#c8402c', [0.05, 0.114, 0]).shape(soft(0.07, 0.03, 0.15, 0.012), '#ffffff', [-0.135, 0.118, 0]); for (const s of [-1, 1]) kit.box([0.4, 0.05, 0.002], '#6b4a35', [0, 0.045, s * 0.121])
    kit.stand(-7.75, 0.92); kit.tube([0.09, 0.09, 0.018], '#d9b27c', [0, 0.009, 0], undefined, 34).tube([0.05, 0.05, 0.1], '#c8402c', [0, 0.068, 0], undefined, 28).tube([0.09, 0.09, 0.018], '#d9b27c', [0, 0.127, 0], undefined, 34); for (let i = 0; i < 9; i++) kit.ring(0.05, 0.0035, '#a83222', [0, 0.026 + i * 0.0105, 0], [Math.PI / 2, 0, 0]); kit.stand(-7.6, 0.72).shape(new LatheGeometry([[0.044, 0], [0.041, 0.006], [0.033, 0.064], [0.03, 0.07], [0.0001, 0.07]].map(([a, b]) => new Vector2(a, b)), 28), '#c6ccd0', [0, 0, 0]); for (let r = 0; r < 4; r++) for (let i = 0; i < 16; i++) kit.ball(0.0022, '#8d9498', [Math.cos(i / 16 * TAU + r * 0.2) * (0.0346 + r * 0.0017), 0.05 - r * 0.012, Math.sin(i / 16 * TAU + r * 0.2) * (0.0346 + r * 0.0017)])
    // ---- A bottle top with something in it, a button for a shield, a crayon nobody can lift, and a sweet they have been saving
    kit.stand(-7.75, 0.92, 0, 0.136).tube([0.024, 0.026, 0.012], '#e2b83e', [0.03, 0.006, 0.01], undefined, 21).tube([0.008, 0.007, 0.018], '#f3efe4', [-0.036, 0.009, -0.02], undefined, 14); kit.stand(-8.56, 0.2); kit.tube([0.085, 0.085, 0.012], '#2f7fd0', [0, 0.086, 0], [0, 0, Math.PI / 2 - 0.16], 34).ring(0.076, 0.007, '#2468ae', [0.006, 0.086, 0], [0, Math.PI / 2, 0]); kit.stand(-8.1, -0.29).tube([0.03, 0.03, 0.42], '#48a858', [0, 0.031, 0], [0, 0, Math.PI / 2], 16).cone(0.03, 0.06, '#48a858', [-0.24, 0.031, 0], [0, 0, Math.PI / 2]).tube([0.0306, 0.0306, 0.3], '#2a2f34', [0.02, 0.031, 0], [0, 0, Math.PI / 2], 16); kit.stand(-7.3, 1.12).shape(new SphereGeometry(0.05, 22, 16).scale(1, 0.8, 1), '#e0508c', [0, 0.04, 0]); for (const s of [-1, 1]) kit.cone(0.03, 0.05, '#f2a4c4', [s * 0.066, 0.04, 0], [0, 0, s * Math.PI / 2])
    // Stamps, for pictures
    kit.stand(0, 0); for (const [i, c] of ['#b8452f', '#3f5b78', '#5c7a72'].entries()) kit.box([0.003, 0.12, 0.1], '#f3efe4', [den.x0 + 0.012, 0.3, 0.02 + i * 0.36]).box([0.004, 0.1, 0.08], c, [den.x0 + 0.012, 0.3, 0.02 + i * 0.36]).shape(new SphereGeometry(0.022, 14, 10).scale(0.12, 1, 0.8), '#f3e7cc', [den.x0 + 0.015, 0.305, 0.02 + i * 0.36]); const stuff2 = kit.build()
    // ---- The lights off somebody's tree
    for (let i = 0; i < 13; i++) { const t = i / 12, a = den.x0 + 0.06 + t * (long - 0.12), sag = Math.sin(t * Math.PI * 3) ** 2 * 0.035; kit.shape(new SphereGeometry(0.0115, 12, 10).scale(1, 1.4, 1), ['#ffb648', '#ff6f4a', '#7fd4ff', '#8fe08a'][i % 4], [a, den.up - 0.045 - sag, den.z0 + 0.03]).shape(new SphereGeometry(0.0115, 12, 10).scale(1, 1.4, 1), ['#7fd4ff', '#ffb648', '#8fe08a', '#ff6f4a'][i % 4], [a, den.up - 0.045 - sag, den.z1 - 0.03]) } return { walls: walls2, stuff: stuff2, glow: kit.build() }
  }, [])
  // Lit by what is in there, since there has never been a window
  return <group name="den"><mesh geometry={walls} receiveShadow raycast={nothing}><meshStandardMaterial vertexColors roughness={0.95} side={DoubleSide} emissive="#6b4320" emissiveIntensity={0.34} /></mesh><mesh geometry={stuff} raycast={nothing}><meshStandardMaterial vertexColors roughness={0.5} envMap={daylight()} envMapIntensity={0.35} emissive="#4a2e16" emissiveIntensity={0.25} /></mesh><mesh geometry={glow} raycast={nothing}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
    <Text raycast={nothing} font={FONTS.stencil} position={[HOLE.x - HOLE.deep - 0.004, 0.34, HOLE.z + 0.02]} rotation={[0, -Math.PI / 2, 0]} fontSize={0.05} color="#7c2418" anchorX="center" anchorY="middle">MIND THE GIANTS</Text>
    <Text raycast={nothing} position={[-ROOM.x + 0.006, 0.235, HOLE.z]} rotation={[0, Math.PI / 2, 0]} fontSize={0.014} color="#8a7a60" anchorX="center" anchorY="middle">home</Text></group>
}
export function ColossalToys({ onWind }: { onWind: () => void }) {
  const [live, setLive] = useState<{ of: string; n: number }[]>([]), [falls, setFalls] = useState<Falling[]>([]), seen = useRef(['', ''])
  useFrame(() => { const all = [...bots.all()].map(({ of, n }) => ({ of, n })), names = all.map(b => b.of + b.n).join(), down = bots.falls.map(f => f.key).join(); if (names !== seen.current[0]) { seen.current[0] = names; setLive(all) } if (down !== seen.current[1]) { seen.current[1] = down; setFalls([...bots.falls]) } })
  return <group name="toys"><ToyBox onWind={onWind} /><Den />{live.map(b => <OneBot key={b.of + b.n} {...b} />)}{falls.map(f => <OneFall key={f.key} fall={f} />)}<Darts /></group>
}
