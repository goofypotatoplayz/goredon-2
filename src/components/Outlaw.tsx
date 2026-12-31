import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, CylinderGeometry, DoubleSide, Euler, Group, MathUtils, Mesh, MeshBasicMaterial, PointLight, Quaternion, Vector3 } from 'three'
import { PLANS } from '@/lib/beastShapes'
import { smoke } from '@/lib/burstsOf'
import { AXLE, BURNER, burning, COCK, CRANE, EMBER, HAT, hatTip, PIN, pushing, ROOTS, STOVE, Sway, TAILS, VISOR } from '@/lib/outlaw'
import { ROUNDS, type SixGun } from '@/lib/sixgun'
import { halo, Piece } from './TheMonster'
import { EyeSlit } from './EyeSlit'

/** How THE OUTLAW is drawn: a hat that comes down, a lamp that looks for people, a burner where his legs would go, and a gun that goes round. */
const nothing = () => {}, SIDES = [-1, 1] as const
/** How big the gun is, next to the rest of him */
export const SIX_SIZE = 1.5 * PLANS.outlaw.scale

/** What is on the end of his right arm. Points down -Z. Whoever's it is, `gun` is what it is up to, and somebody else keeps that going. */
export function SixGunModel({ gun }: { gun: () => SixGun }) {
  const spin = useRef<Group>(null), crane = useRef<Group>(null), drum = useRef<Group>(null), full = useRef<Group>(null), hammer = useRef<Group>(null), sinew = useRef<Group>(null), falling = useRef<Array<Group | null>>([])
  const [v] = useState(() => ({ down: new Vector3(), turn: new Quaternion(), was: 1, shells: Array.from({ length: ROUNDS }, () => ({ at: new Vector3(), going: new Vector3(), look: new Euler(), roll: new Vector3(), age: 9 })) }))
  useFrame((_, delta) => {
    const g = gun(), s = spin.current; if (!s || !drum.current || !crane.current) return
    // The muzzle comes up and back over first, the way anybody would who had practised
    s.rotation.x = g.twirl + g.kick * 0.24; s.rotation.z = g.out * -0.5; crane.current.rotation.z = g.out * 1.32; drum.current.rotation.z = -g.drum
    if (hammer.current) hammer.current.rotation.x = g.hammer * 0.86 - 0.05; if (full.current) full.current.visible = g.spilt > 0.5
    if (sinew.current) { const k = MathUtils.clamp(g.hold, 0, 1); sinew.current.scale.set(0.8 + k * 0.2, 0.8 + k * 0.2, 0.16 + k * 0.84); sinew.current.rotation.z = (1 - k) * 0.7 }
    // Six empties, out of the back of it, and down, whichever way that is from here
    if (g.spilt < 0.5 && v.was > 0.5) v.shells.forEach((e, i) => { const a = i / ROUNDS * Math.PI * 2 - g.drum; e.age = 0; e.at.set(CRANE[0] - 0.09 + Math.sin(a) * 0.044, CRANE[1] + 0.05 + Math.cos(a) * 0.044, 0.05); e.going.set((Math.random() - 0.7) * 0.4, (Math.random() - 0.2) * 0.5, 0.8 + Math.random() * 0.7); e.look.set(Math.PI / 2, 0, 0); e.roll.set(Math.random() * 16 - 8, Math.random() * 12 - 6, Math.random() * 16 - 8) })
    v.was = g.spilt; s.parent!.getWorldQuaternion(v.turn); v.down.set(0, -1, 0).applyQuaternion(v.turn.invert())
    v.shells.forEach((e, i) => { const n = falling.current[i]; if (!n) return; e.age += delta; n.visible = e.age < 0.9; if (!n.visible) return; e.going.addScaledVector(v.down, delta * 5.4); e.at.addScaledVector(e.going, delta); e.look.x += e.roll.x * delta; e.look.y += e.roll.y * delta; e.look.z += e.roll.z * delta; n.position.copy(e.at); n.rotation.copy(e.look) })
  })
  return <group scale={SIX_SIZE}>
    <Piece beast="outlaw" of="yoke" /><group ref={sinew} position={[...ROOTS]}><Piece beast="outlaw" of="sinew" /></group>
    <group position={[...PIN]}><group ref={spin}><group position={[-PIN[0], -PIN[1], -PIN[2]]}>
      <Piece beast="outlaw" of="gun" /><group ref={hammer} position={[...COCK]}><Piece beast="outlaw" of="hammer" /></group>
      <group position={[...CRANE]}><group ref={crane}><group ref={drum} position={[AXLE[0] - CRANE[0], AXLE[1] - CRANE[1], AXLE[2] - CRANE[2]]}><Piece beast="outlaw" of="drum" /><group ref={full}><Piece beast="outlaw" of="brass" /></group></group></group></group>
    </group></group></group>
    {v.shells.map((_, i) => <group key={i} ref={n => { falling.current[i] = n }} visible={false}><mesh raycast={nothing} castShadow><cylinderGeometry args={[0.0195, 0.0205, 0.1, 12]} /><meshStandardMaterial color="#b98a3c" metalness={0.7} roughness={0.35} /></mesh><mesh position={[0, -0.052, 0]} raycast={nothing}><cylinderGeometry args={[0.0225, 0.0225, 0.006, 12]} /><meshStandardMaterial color="#8a6428" metalness={0.7} roughness={0.4} /></mesh></group>)}
  </group>
}

/** His hat, which he will touch to anybody, and the lamp he sees by, which goes from side to side until it finds them */
export function HatAndVisor({ who = 0 }: { who?: number }) {
  const hat = useRef<Group>(null)
  useFrame(({ clock }) => { const tip = hatTip(clock.elapsedTime, who); if (hat.current) { hat.current.rotation.x = HAT.turn[0] + tip * 0.42; hat.current.position.z = HAT.at[2] + tip * 0.024; hat.current.position.y = HAT.at[1] - tip * 0.012 } })
  return <><group ref={hat} position={[...HAT.at]} rotation={[...HAT.turn]}><Piece beast="outlaw" of="hat" /></group><EyeSlit line={VISOR} tall={0.017} colour="#ff6a1c" sweeps /></>
}
/** The end of his cigar. It gets brighter as if he was breathing in, and there is a bit of smoke when he is not. Goes on the jaw. */
export function Ember({ loud, indoors }: { loud: () => number; indoors: boolean }) {
  const dot = useRef<MeshBasicMaterial>(null), light = useRef<PointLight>(null), node = useRef<Mesh>(null), [v] = useState(() => ({ at: new Vector3(), puffed: 0 }))
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, draw = Math.max(0, Math.sin(t * 0.9)) ** 3 + Math.min(1, loud()) * 0.5, on = 0.45 + draw * 0.75 + Math.sin(t * 17) * 0.04
    dot.current?.color.setRGB(3 * on, 0.72 * on, 0.13 * on); if (light.current) light.current.intensity = on * 0.09
    if (!indoors && node.current && t - v.puffed > 0.34 && draw < 0.2) { v.puffed = t; smoke(node.current.getWorldPosition(v.at), new Vector3(0, 0.32, 0), { size: 0.024, grows: 0.2, life: 2, colour: [0.55, 0.54, 0.52], alpha: 0.17, wide: 0.004 }) }
  })
  return <group position={[...EMBER.tip]}><mesh ref={node} raycast={nothing}><sphereGeometry args={[0.0068, 10, 8]} /><meshBasicMaterial ref={dot} toneMapped={false} /></mesh><pointLight ref={light} color="#ff6a24" distance={0.9} decay={2} intensity={0.05} /></group>
}

/** What comes out of the burner: white, then blue, then orange, then nothing. Its top is at the top. */
const flame = (() => { let made: CylinderGeometry | null = null; return () => { if (made) return made; const g = made = new CylinderGeometry(1, 0.16, 1, 18, 8, true), at = g.getAttribute('position'), lit = new Float32Array(at.count * 3); g.translate(0, -0.5, 0); for (let i = 0; i < at.count; i++) { const k = -at.getY(i), dim = (1 - k) ** 1.7; lit.set([dim * (0.22 + 0.62 * k), dim * (0.3 - k * 0.12), dim * (1 - k) ** 2 * 0.95], i * 3) } g.setAttribute('color', new BufferAttribute(lit, 3)); return g } })()
/** Everything below his belt, and the stove above it. He never touches the ground, so nothing here has to ask where that is. */
export function Below({ indoors }: { indoors: boolean }) {
  const root = useRef<Group>(null), backs = useRef<Array<Group | null>>([]), burner = useRef<Group>(null), plume = useRef<Group>(null), stove = useRef<MeshBasicMaterial>(null)
  const [v] = useState(() => ({ sway: [new Sway(), new Sway()], at: new Vector3(), was: new Vector3(), going: new Vector3(), turn: new Quaternion(), down: new Vector3(), look: new Euler(), seen: false, tip: [0, 0], puffed: 0 }))
  useFrame(({ clock }, delta) => {
    const node = root.current; if (!node) return
    const t = clock.elapsedTime, dt = Math.max(delta, 1e-3)
    node.getWorldPosition(v.at); node.getWorldQuaternion(v.turn); v.going.copy(v.at).sub(v.was).divideScalar(dt); if (!v.seen || v.going.length() > 40) v.going.set(0, 0, 0); v.seen = true; v.was.copy(v.at)
    const up = v.going.y, speed = Math.hypot(v.going.x, v.going.z), hot = burning(t, speed, up)
    // How far over he is leaning, which nothing that hangs off him takes any notice of
    v.going.applyQuaternion(v.turn.invert()); v.look.setFromQuaternion(v.turn.invert(), 'YXZ'); const pitch = MathUtils.clamp(v.look.x, -1.3, 1.3), roll = MathUtils.clamp(v.look.z, -0.8, 0.8)
    SIDES.forEach((side, i) => { const s = v.sway[i], back = backs.current[i]; s.step(delta, v.going.z, v.going.x, Math.sin(t * 1.9 + i * 1.3) + Math.sin(t * 3.1 + i) * 0.5); if (back) back.rotation.set(Math.max(-0.06, s.fore + 0.09) - pitch * 0.5, 0, s.over * 0.6 - roll * 0.5 + side * 0.02) })
    const [ahead, across] = pushing(v.going.z, v.going.x), k = 1 - Math.exp(-7 * dt); v.tip[0] += (ahead - pitch * 0.55 - v.tip[0]) * k; v.tip[1] += (across - roll * 0.55 - v.tip[1]) * k
    burner.current?.rotation.set(v.tip[0] + Math.sin(t * 2.7) * 0.02, 0, v.tip[1] + Math.sin(t * 3.3) * 0.02); plume.current?.scale.set(1, hot, 1)
    stove.current?.color.setRGB(2.6 * hot, 0.72 * hot + Math.sin(t * 13) * 0.05, 0.12 * hot)
    if (!indoors && burner.current && t - v.puffed > 0.13 && hot > 0.7) { v.puffed = t; v.going.set(0, BURNER.mouth - 0.3, 0).applyMatrix4(burner.current.matrixWorld); smoke(v.going, v.down.set(0, -0.9, 0), { size: 0.07, grows: 0.5, life: 1.1, colour: [0.32, 0.31, 0.31], alpha: 0.16, wide: 0.05 }) }
  })
  return <group ref={root}>
    {SIDES.map((side, i) => <group key={side} ref={n => { backs.current[i] = n }} position={[0, TAILS.y, 0]} scale={[side, 1, 1]}><Piece beast="outlaw" of="tail" /></group>)}
    <group ref={burner} position={[0, BURNER.y, BURNER.z]}><Piece beast="outlaw" of="thruster" />
      <group ref={plume} position={[0, BURNER.mouth + 0.05, 0]}>{([[0.094, 0.44, 0.42], [0.05, 0.26, 0.6]] as const).map(([wide, long, on]) => <mesh key={wide} geometry={flame()} scale={[wide, long, wide]} raycast={nothing}><meshBasicMaterial vertexColors color={[on, on, on]} transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} side={DoubleSide} fog={false} /></mesh>)}
        {SIDES.map(side => <mesh key={side} geometry={flame()} position={[side * 0.15, 0.055, 0]} scale={[0.026, 0.13, 0.026]} raycast={nothing}><meshBasicMaterial vertexColors color="#909090" transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} side={DoubleSide} fog={false} /></mesh>)}</group>
    </group>
    <mesh position={[STOVE.at[0], STOVE.at[1], STOVE.at[2] + 0.002]} raycast={nothing}><circleGeometry args={[STOVE.wide, 20]} /><meshBasicMaterial ref={stove} toneMapped={false} fog={false} /></mesh>
  </group>
}
