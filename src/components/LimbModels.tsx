import { Suspense, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, Matrix4, Quaternion, Vector3, type BufferGeometry, type Group } from 'three'
import { Cutter } from '@/lib/arcadeKit'
import { from, playChainsawSound } from '@/lib/gameSounds'
import { isGraft, isSpoils, lengthOf, limbs, LONG, SHORT, type Graft, type LimbKind, type Spoils } from '@/lib/limbs'
import { loose } from '@/lib/loose'
import { vrMultiplayer } from '@/lib/multiplayer'
import { flameShape, flameStuff, NOZZLE, sideOfWing, wingGrey, wingShape, wingSteel } from '@/lib/wingKit'
import { SeveredHead } from './SeveredHead'
import { either } from '@/lib/fleshTone'
import { whose } from '@/lib/whose'
import { CutFitted, CutLoose } from './CutLimb'
import { SocketCap } from './SocketCap'
import { groundOf } from '@/lib/ground'
import { Stump } from './Gore'
import { knuckle } from './Torn'
import { LiveEnds, SpineTail } from './Wiring'

const nothing = () => {}
/** Metres from the shoulder to the elbow, and from there to the far end of the hand */
export const UPPER = SHORT.upper, FORE = SHORT.fore
type Pen = Cutter<'flat'>
/** The forearm of each, from the elbow along +z, and a sleeve to join it on with. Cut down to fit somebody a good deal smaller. */
const CUT: Record<Spoils, { sleeve: (p: Pen) => void; fore: (p: Pen) => void; moves?: (p: Pen) => void }> = {
  saw: {
    sleeve: p => sleeve(p, '#4a4a46', '#2d2c2a', '#8b3a22'),
    fore: p => {
      p.rod('flat', [0, 0, -0.02], [0, 0, 0.08], 0.062, '#4a4a46', 10, 0.056).box('flat', [0.115, 0.13, 0.14], [0, 0.005, 0.12], '#8b3a22').box('flat', [0.05, 0.05, 0.1], [0.075, 0.02, 0.11], '#2d2c2a')
      for (let i = 0; i < 4; i++) p.box('flat', [0.004, 0.012, 0.07], [0.0595, 0.045 - i * 0.02 - 0.03, 0.14], '#1b1a19')
      p.rod('flat', [-0.045, 0.075, 0.08], [-0.045, 0.1, 0.08], 0.016, '#c9a227', 8).rod('flat', [0.03, 0.02, 0.19], [0.03, 0.02, 0.23], 0.012, '#77736a', 7)
    },
    moves: p => {
      p.box('flat', [0.014, 0.085, 0.36], [0, 0, 0.36], '#a19d94').rod('flat', [-0.007, 0, 0.54], [0.007, 0, 0.54], 0.0425, '#a19d94', 14).box('flat', [0.0155, 0.03, 0.3], [0, 0, 0.36], '#6b675f')
      for (let i = 0; i < 13; i++) for (const s of [-1, 1]) p.box('flat', [0.012, 0.014, 0.016], [0, s * 0.047, 0.2 + i * 0.027], '#3a3834', [0.5 * s, 0, 0])
      for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI; p.box('flat', [0.012, 0.014, 0.016], [0, Math.cos(a) * 0.047, 0.54 + Math.sin(a) * 0.047], '#3a3834', [a, 0, 0]) }
    },
  },
  claw: {
    sleeve: p => sleeve(p, '#b98a2c', '#2c2a24', '#1d1b17'),
    fore: p => {
      p.rod('flat', [0, 0, -0.02], [0, 0, 0.17], 0.056, '#b98a2c', 9, 0.05).rod('flat', [0, 0, 0.17], [0, 0, 0.2], 0.07, '#2c2a24', 10)
      for (let i = 0; i < 4; i++) p.box('flat', [0.03, 0.118, 0.012], [0, 0, 0.03 + i * 0.038], i % 2 ? '#1d1b17' : '#b98a2c')
      for (const s of [-1, 1]) p.rod('flat', [s * 0.05, 0.04, 0], [s * 0.05, 0.04, 0.17], 0.01, '#8f8a7e', 6)
    },
    moves: p => { for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + Math.PI / 6, x = Math.cos(a), y = Math.sin(a); p.rod('flat', [x * 0.045, y * 0.045, 0.2], [x * 0.1, y * 0.1, 0.27], 0.018, '#6f6a5f', 6, 0.016).rod('flat', [x * 0.1, y * 0.1, 0.27], [x * 0.075, y * 0.075, 0.35], 0.016, '#6f6a5f', 6, 0.012).rod('flat', [x * 0.075, y * 0.075, 0.35], [x * 0.018, y * 0.018, 0.41], 0.012, '#cfc8b8', 6, 0.002) } },
  },
  shotgun: {
    sleeve: p => sleeve(p, '#4b4f42', '#23241f', '#77704f'),
    fore: p => {
      p.rod('flat', [0, 0, -0.02], [0, 0, 0.1], 0.06, '#4b4f42', 9, 0.05).box('flat', [0.06, 0.09, 0.16], [0, 0.004, 0.16], '#2b2c2a').box('flat', [0.004, 0.03, 0.07], [0.032, 0.015, 0.16], '#11110f')
      p.rod('flat', [0, 0.026, 0.22], [0, 0.026, 0.56], 0.021, '#33342f', 10).rod('flat', [0, 0.026, 0.558], [0, 0.026, 0.566], 0.015, '#050505', 10).rod('flat', [0, -0.018, 0.22], [0, -0.018, 0.5], 0.016, '#3d3e38', 9).box('flat', [0.008, 0.014, 0.012], [0, 0.052, 0.545], '#c9a227')
      p.wire([[0, -0.04, 0.12], [0, -0.075, 0.14], [0, -0.075, 0.18], [0, -0.042, 0.2]], 0.005, '#23241f', 5)
    },
    moves: p => { p.rod('flat', [0, -0.018, 0.29], [0, -0.018, 0.41], 0.031, '#6e4d2e', 9); for (let i = 0; i < 5; i++) p.rod('flat', [0, -0.018, 0.3 + i * 0.024], [0, -0.018, 0.308 + i * 0.024], 0.0325, '#4a321c', 9) },
  },
  hook: {
    sleeve: p => sleeve(p, '#5b6470', '#22252a', '#c9a227'),
    fore: p => {
      p.rod('flat', [0, 0, -0.02], [0, 0, 0.1], 0.06, '#5b6470', 9, 0.054).rod('flat', [-0.06, 0, 0.15], [0.06, 0, 0.15], 0.066, '#22252a', 12).rod('flat', [-0.036, 0, 0.15], [0.036, 0, 0.15], 0.071, '#8a8780', 12)
      for (const s of [-1, 1]) p.box('flat', [0.012, 0.07, 0.17], [s * 0.066, 0, 0.13], '#c9a227')
      p.rod('flat', [0, 0.02, 0.2], [0, 0, 0.29], 0.008, '#8a8780', 5)
    },
    moves: p => { p.rod('flat', [-0.02, 0, 0.3], [0.02, 0, 0.3], 0.026, '#3a3d42', 9).wire([[0, 0, 0.3], [0, -0.004, 0.38], [0, -0.03, 0.44], [0, -0.075, 0.45], [0, -0.108, 0.42], [0, -0.108, 0.375]], 0.017, '#9a958a', 7).rod('flat', [0, -0.108, 0.378], [0, -0.1, 0.34], 0.016, '#d8d2c4', 7, 0.002) },
  },
  glove: {
    sleeve: p => sleeve(p, '#d9a24a', '#b57f33', '#b57f33'),
    fore: p => { p.rod('flat', [0, 0, -0.02], [0, 0, 0.17], 0.044, '#d9a24a', 11, 0.04).rod('flat', [0, 0, 0.15], [0, 0, 0.2], 0.066, '#efeadc', 12, 0.058).rod('flat', [0, 0, 0.145], [0, 0, 0.158], 0.07, '#cfc7b2', 12) },
    moves: p => {
      p.rod('flat', [0, 0, 0.2], [0, 0, 0.25], 0.052, '#f4f0e4', 11, 0.074).rod('flat', [0, 0, 0.25], [0, 0, 0.3], 0.074, '#f4f0e4', 11, 0.066)
      for (let i = 0; i < 3; i++) p.rod('flat', [(i - 1) * 0.044, 0, 0.29], [(i - 1) * 0.056, -0.006, 0.4], 0.024, '#f4f0e4', 9, 0.02).rod('flat', [(i - 1) * 0.056, -0.006, 0.4], [(i - 1) * 0.057, -0.012, 0.418], 0.02, '#f4f0e4', 9, 0.006).box('flat', [0.006, 0.006, 0.06], [(i - 1) * 0.026, 0.068, 0.25], '#22201c')
      p.rod('flat', [0.055, -0.005, 0.24], [0.115, -0.02, 0.31], 0.022, '#f4f0e4', 9, 0.017)
    },
  },
}
function sleeve(p: Pen, tint: string, dark: string, band: string) { p.rod('flat', [0, 0, 0.01], [0, 0, 0.27], 0.056, tint, 10, 0.05).rod('flat', [0, 0, 0], [0, 0, 0.045], 0.066, dark, 10).rod('flat', [0, 0, 0.13], [0, 0, 0.155], 0.058, band, 10).rod('flat', [-0.055, 0, UPPER - 0.01], [0.055, 0, UPPER - 0.01], 0.05, dark, 11) }
/**
 * And the two that were never on a machine. White, so that they come out the colour of whatever they came off, with whatever was under
 * that showing where it has worn through. The far end of one has fingers on it, and the far end of the other has something like a foot.
 */
const MEAT = either('#7a2f2a', '#1c2f80'), TENDON = '#e9dcc4', NAIL = '#4a4038', { upper: UP_TO, fore: ON_TO } = LONG
const knob = (p: Pen, at: readonly [number, number, number], r: number, tint: string) => { p.rod('flat', [at[0], at[1], at[2] - r * 0.8], [at[0], at[1], at[2]], r * 0.6, tint, 10, r).rod('flat', [...at], [at[0], at[1], at[2] + r * 0.8], r, tint, 10, r * 0.55) }
const GROWN: Record<Graft, { upper: (p: Pen) => void; fore: (p: Pen) => void }> = {
  longarm: {
    upper: p => {
      knob(p, [0, 0, 0.05], 0.085, '#ffffff'); p.rod('flat', [0, 0.004, 0.05], [0, 0.014, 0.24], 0.058, '#ffffff', 11, 0.05).rod('flat', [0, 0.014, 0.24], [0, 0, UP_TO], 0.05, '#f4ece6', 11, 0.036)
      for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4, x = Math.cos(a), y = Math.sin(a); p.wire([[x * 0.06, y * 0.06, 0.06], [x * 0.064, y * 0.064, 0.2], [x * 0.05, y * 0.05, 0.36], [x * 0.03, y * 0.03, UP_TO - 0.01]], 0.0085, i % 2 ? TENDON : MEAT, 5) }
      p.box('flat', [0.03, 0.008, 0.15], [0.012, 0.056, 0.2], MEAT, [0, 0.12, 0]).box('flat', [0.014, 0.012, 0.13], [0.012, 0.058, 0.2], TENDON, [0, 0.12, 0]); knob(p, [0, 0, UP_TO], 0.05, '#e8dcd2')
    },
    fore: p => {
      p.rod('flat', [0, 0, 0], [0, 0.006, 0.14], 0.036, '#ffffff', 10, 0.047).rod('flat', [0, 0.006, 0.14], [0, 0, ON_TO - 0.24], 0.047, '#f4ece6', 10, 0.027)
      for (const s of [-1, 1]) p.wire([[s * 0.036, -0.01, 0.02], [s * 0.05, -0.012, 0.15], [s * 0.026, -0.012, ON_TO - 0.24]], 0.009, s < 0 ? MEAT : TENDON, 5); for (let i = 0; i < 4; i++) p.rod('flat', [0, 0.034 - i * 0.003, 0.04 + i * 0.05], [0, 0.066 - i * 0.004, 0.026 + i * 0.05], 0.009, TENDON, 6, 0.002)
      p.rod('flat', [0, 0, ON_TO - 0.25], [0, 0, ON_TO - 0.15], 0.034, '#ffffff', 9, 0.052)
      for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.028, out = x * 1.7, n = i === 1 || i === 2 ? 0.03 : 0; knob(p, [x, 0.012, ON_TO - 0.15], 0.018, '#ffffff'); p.rod('flat', [x, 0.01, ON_TO - 0.15], [out, 0.03, ON_TO - 0.06 + n], 0.0145, '#ffffff', 7, 0.012).rod('flat', [out, 0.03, ON_TO - 0.06 + n], [out * 1.12, 0.006, ON_TO + 0.04 + n], 0.013, '#f4ece6', 7, 0.0095).rod('flat', [out * 1.12, 0.006, ON_TO + 0.036 + n], [out * 1.1, -0.045, ON_TO + 0.085 + n], 0.0095, NAIL, 7, 0.001) }
      p.rod('flat', [0.036, -0.004, ON_TO - 0.21], [0.098, -0.012, ON_TO - 0.14], 0.0165, '#ffffff', 7, 0.013).rod('flat', [0.098, -0.012, ON_TO - 0.14], [0.112, -0.034, ON_TO - 0.06], 0.013, NAIL, 7, 0.001)
    },
  },
  longleg: {
    upper: p => {
      knob(p, [0, 0, 0.055], 0.105, '#ffffff'); p.rod('flat', [0, 0, 0.05], [0, 0.012, 0.22], 0.088, '#ffffff', 12, 0.078).rod('flat', [0, 0.012, 0.22], [0, 0, UP_TO], 0.078, '#f4ece6', 12, 0.046)
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.2, x = Math.cos(a), y = Math.sin(a); p.wire([[x * 0.086, y * 0.086, 0.06], [x * 0.092, y * 0.092, 0.2], [x * 0.066, y * 0.066, 0.38], [x * 0.04, y * 0.04, UP_TO - 0.01]], 0.011, i % 2 ? TENDON : MEAT, 5) }
      knob(p, [0, 0.012, UP_TO], 0.064, '#e8dcd2')
    },
    fore: p => {
      p.rod('flat', [0, 0, 0], [0, -0.014, 0.16], 0.046, '#ffffff', 11, 0.062).rod('flat', [0, -0.014, 0.16], [0, 0, ON_TO - 0.13], 0.062, '#f4ece6', 11, 0.03).wire([[0, -0.05, 0.12], [0, -0.05, 0.28], [0, -0.034, ON_TO - 0.12]], 0.012, TENDON, 6)
      p.box('flat', [0.012, 0.012, 0.22], [0.02, 0.05, 0.2], TENDON).box('flat', [0.03, 0.006, 0.2], [0.02, 0.05, 0.2], MEAT); knob(p, [0, 0, ON_TO - 0.12], 0.042, '#e8dcd2')
      // It comes down on these, and there is one behind for when it stops
      for (const s of [-1, 0, 1]) p.rod('flat', [s * 0.02, 0.01, ON_TO - 0.11], [s * 0.07, 0.074, ON_TO - 0.02], 0.026, '#ffffff', 8, 0.019).rod('flat', [s * 0.07, 0.074, ON_TO - 0.02], [s * 0.088, 0.128, ON_TO + 0.012], 0.019, NAIL, 7, 0.002)
      p.rod('flat', [0, -0.01, ON_TO - 0.11], [0, -0.07, ON_TO - 0.01], 0.024, '#ffffff', 8, 0.013).rod('flat', [0, -0.07, ON_TO - 0.01], [0, -0.1, ON_TO + 0.012], 0.013, NAIL, 7, 0.002)
    },
  },
}
function grown(kind: Graft, of: 'upper' | 'fore') { const key = `${kind}.${of}`; if (!cache.has(key)) { const pen: Pen = new Cutter<'flat'>(); GROWN[kind][of](pen); cache.set(key, pen.build()[0].shape) } return cache.get(key)! }
const Flesh = ({ kind, of, colour }: { kind: Graft; of: 'upper' | 'fore'; colour: string }) => <mesh geometry={grown(kind, of)} castShadow raycast={nothing} dispose={null}><meshStandardMaterial vertexColors color={colour} roughness={0.46} metalness={0.06} /></mesh>
const cache = new Map<string, BufferGeometry | null>()
/** Every one of anything is the same piece of iron */
function cut(kind: Spoils, of: 'sleeve' | 'fore' | 'moves') { const key = `${kind}.${of}`; if (!cache.has(key)) { const draw = CUT[kind][of]; if (!draw) cache.set(key, null); else { const pen: Pen = new Cutter<'flat'>(); draw(pen); cache.set(key, pen.build()[0].shape) } } return cache.get(key) ?? null }
const Iron = ({ kind, of }: { kind: Spoils; of: 'sleeve' | 'fore' | 'moves' }) => { const shape = cut(kind, of); return shape && <mesh geometry={shape} castShadow raycast={nothing} dispose={null}><meshStandardMaterial vertexColors roughness={0.55} metalness={kind === 'glove' ? 0.02 : 0.45} /></mesh> }

/** Fingers: how far through a step they are, or null for a hand with nothing to do */
function Hand({ colour, step }: { colour: string; step?: () => number | null }) {
  const fingers = useRef<Array<Group | null>>([])
  useFrame(() => { const at = step?.() ?? null; fingers.current.forEach((f, i) => { if (f) f.rotation.x = at === null ? 0.18 : 0.42 + Math.sin(at * 21 + i * 2.1) * 0.4 }) })
  const skin = <meshStandardMaterial color={colour} roughness={0.55} metalness={0.15} />
  return <group position={[0, 0, FORE - 0.1]}>
    <mesh scale={[1.05, 0.5, 0.95]} castShadow raycast={nothing}><sphereGeometry args={[0.068, 16, 12]} />{skin}</mesh>
    {[-0.036, 0, 0.036].map((x, i) => <group key={x} position={[x, 0.004, 0.045]} ref={node => { fingers.current[i] = node }}><mesh position={[0, 0, 0.038]} rotation={[Math.PI / 2, 0, 0]} castShadow raycast={nothing}><capsuleGeometry args={[0.021, 0.06, 4, 8]} />{skin}</mesh></group>)}
    <group position={[0.058, 0, 0.005]} ref={node => { fingers.current[3] = node }}><mesh position={[0.018, 0, 0.022]} rotation={[Math.PI / 2, 0, -0.7]} raycast={nothing}><capsuleGeometry args={[0.02, 0.042, 4, 8]} />{skin}</mesh></group>
  </group>
}
/** Robot arm, in plain grey, until it is told otherwise: then the back of it opens up, and the plates slide out from under each other. `side` is which shoulder it is made for; either will take it. */
function Steel({ part, side, open }: { part: 'inner' | 'outer'; side: number; open?: () => number }) {
  const shape = wingShape(part, -side), plates = useRef<Group>(null), hand = useRef<Group>(null), jet = useRef<Group>(null), x = useRef({ k: open ? 0 : 1, heat: 0 }), skin = <meshStandardMaterial color={wingGrey} roughness={0.5} metalness={0.45} />
  // 0 is shut, 1 is open, and anything over that is with the jets lit
  useFrame(({ clock }, delta) => {
    const s = x.current, want = open ? open() : 1; s.k = MathUtils.damp(s.k, Math.min(1, want), want ? 9 : 12, delta); s.heat = MathUtils.damp(s.heat, want > 1 ? 1 : want ? 0.25 : 0, 8, delta); const k = s.k, n = plates.current
    // Out along the arm first, and then out of the back of it
    if (n) { n.visible = k > 0.02; const long = MathUtils.smoothstep(k, 0, 0.55), wide = MathUtils.smoothstep(k, 0.3, 1), over = Math.sin(k * Math.PI) * 0.35; n.scale.set(0.04 + wide * 0.96, 0.4 + wide * 0.6, (part === 'outer' ? 0.16 : 0.7) + long * (part === 'outer' ? 0.84 : 0.3)); n.rotation.z = over * -side }
    if (hand.current) hand.current.scale.setScalar(Math.max(0.001, 1 - k * 0.55))
    if (jet.current) { jet.current.visible = k > 0.6 && s.heat > 0.02; const lick = 0.75 + Math.sin(clock.elapsedTime * 61) * 0.14 + Math.random() * 0.2; jet.current.scale.set((0.25 + s.heat * 1.15) * lick, 0.5 + s.heat * 0.6, 0.5 + s.heat * 0.6) }
  })
  return <>
    {part === 'inner' ? <mesh position={[0, 0, UPPER / 2]} rotation={[Math.PI / 2, 0, 0]} castShadow raycast={nothing}><cylinderGeometry args={[0.07, 0.082, UPPER, 14]} />{skin}</mesh>
      : <><mesh raycast={nothing}><sphereGeometry args={[0.078, 12, 10]} /><meshStandardMaterial color="#53605e" metalness={0.7} roughness={0.5} /></mesh><mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]} castShadow raycast={nothing}><cylinderGeometry args={[0.055, 0.068, 0.24, 14]} />{skin}</mesh><group ref={hand}><Hand colour={wingGrey} /></group></>}
    <group ref={plates} visible={!open}><mesh geometry={shape} material={wingSteel} raycast={nothing} dispose={null} />
      {part === 'outer' && <group ref={jet} position={[NOZZLE.x * -side, NOZZLE.y, NOZZLE.z]} rotation={[0, side > 0 ? Math.PI : 0, 0]} visible={false}><mesh geometry={flameShape.wide} material={flameStuff.wide} renderOrder={6} raycast={nothing} dispose={null} /><mesh geometry={flameShape.thin} material={flameStuff.thin} renderOrder={7} raycast={nothing} dispose={null} /></group>}</group>
  </>
}
function Upper({ kind, colour, side = -1, open }: { kind: LimbKind; colour: string; side?: number; open?: () => number }) {
  if (kind === 'wing') return <Steel part="inner" side={side} open={open} />
  return isGraft(kind) ? <Flesh kind={kind} of="upper" colour={colour} /> : isSpoils(kind) ? <Iron kind={kind} of="sleeve" /> : <mesh position={[0, 0, UPPER / 2]} rotation={[Math.PI / 2, 0, 0]} castShadow raycast={nothing}><cylinderGeometry args={[0.07, 0.082, UPPER, 14]} /><meshStandardMaterial color={colour} roughness={0.42} metalness={0.2} /></mesh>
}
function Fore({ kind, colour, working, step, side = -1, open }: { kind: LimbKind; colour: string; side?: number; open?: () => number; working?: () => boolean; step?: () => number | null }) {
  const moves = useRef<Group>(null), kicked = useRef(0)
  useFrame((_, delta) => {
    const n = moves.current; if (!n) return; const on = !!working?.()
    if (kind === 'saw') n.position.set(on ? (Math.random() - 0.5) * 0.004 : 0, on ? (Math.random() - 0.5) * 0.006 : 0, on ? Math.random() * 0.007 : 0)
    // Shut, racked, reeled in, or drawn back for another go
    else { kicked.current = MathUtils.damp(kicked.current, on ? 1 : 0, on ? 30 : 7, delta); const k = kicked.current; if (kind === 'claw') n.scale.set(1 - k * 0.45, 1 - k * 0.45, 1); else if (kind === 'shotgun') n.position.z = -k * 0.07; else if (kind === 'hook') n.position.z = k * 0.14; else n.rotation.x = -k * 0.5 }
  })
  if (kind === 'wing') return <Steel part="outer" side={side} open={open} />
  if (isGraft(kind)) return <Flesh kind={kind} of="fore" colour={colour} />
  if (isSpoils(kind)) return <><Iron kind={kind} of="fore" /><group ref={moves}><Iron kind={kind} of="moves" /></group></>
  return <><mesh raycast={nothing}><sphereGeometry args={[0.078, 12, 10]} /><meshStandardMaterial color="#53605e" metalness={0.7} roughness={0.5} /></mesh>
    <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]} castShadow raycast={nothing}><cylinderGeometry args={[0.055, 0.068, 0.24, 14]} /><meshStandardMaterial color={colour} roughness={0.42} metalness={0.2} /></mesh><Hand colour={colour} step={step} /></>
}

/** One of them, with nobody on the end of it: the shoulder is at -z and the hand is at +z */
export function LimbModel({ kind, colour, working, step, side }: { kind: LimbKind; colour: string; side?: number; working?: () => boolean; step?: () => number | null }) {
  const { upper } = lengthOf(kind)
  return <group position={[0, 0, -upper]}>
    <SocketCap radius={0.08} colour={isSpoils(kind) ? '#35332f' : kind === 'wing' ? wingGrey : colour} metal={isSpoils(kind)} />
    <Upper kind={kind} colour={colour} side={side} /><group position={[0, 0, upper]} rotation={[kind === 'arm' ? 0.14 : isGraft(kind) ? 0.3 : 0, 0, 0]}><Fore kind={kind} colour={colour} working={working} step={step} side={side} /></group>
  </group>
}
export function LooseLimb({ id }: { id: string }) {
  const root = useRef<Group>(null), t = loose.things.get(id), was = useRef({ at: new Vector3(), far: 0 })
  useFrame(() => {
    const now = loose.things.get(id); if (!root.current || !now) return; root.current.position.copy(now.at); root.current.quaternion.copy(now.turn); root.current.scale.setScalar(now.size)
    was.current.far += was.current.at.distanceTo(now.at); was.current.at.copy(now.at)
  })
  if (!t) return null
  const cut = whose(t.cut), any = <LimbModel side={sideOfWing(id)} kind={t.kind as LimbKind} colour={t.colour} step={() => loose.things.get(id)?.held?.hand === 4 ? was.current.far : null} />
  return <group ref={root} name={`loose-${t.kind}`}>{cut ? <CutLoose id={id} cut={cut} meanwhile={any} /> : any}</group>
}
/** Somebody's, and they are in there. They do not see it themselves, unless they are off somewhere being a hand. What came out with it, they do: it is hanging right there. */
export function LooseNoggin({ id }: { id: string }) {
  const root = useRef<Group>(null), t = loose.things.get(id), mine = t?.who === vrMultiplayer.localId, floor = useMemo(() => { const map = vrMultiplayer.players.get(vrMultiplayer.localId)?.map; return map ? groundOf(map).floor : () => -Infinity }, [])
  useFrame(() => { const now = loose.things.get(id); if (!root.current || !now) return; root.current.visible = !mine || !!limbs.crawl; root.current.position.copy(now.at); root.current.quaternion.copy(now.turn); root.current.scale.setScalar(now.size) })
  if (!t) return null
  return <><group ref={root} name="loose-noggin"><group rotation={[0, Math.PI, 0]}><Suspense fallback={null}><SeveredHead who={t.who ?? ''} color={t.colour} r={0.24} ends={false} /></Suspense></group><group position={[0, -0.205, 0]} rotation={[Math.PI, 0, 0]}><Suspense fallback={null}><Stump radius={0.105} skinColor={t.colour} bone={0} shake={() => 0.4} /></Suspense><LiveEnds radius={0.07} /></group></group>
    <SpineTail joint={knuckle()} big={() => loose.things.get(id)?.size ?? 1} floor={floor} neck={(at, down) => { const now = loose.things.get(id); if (!now) return false; down.set(0, -1, 0).applyQuaternion(now.turn); at.copy(now.at).addScaledVector(down, 0.23 * now.size); return true }} /></>
}

const matrix = new Matrix4(), x = new Vector3(), y = new Vector3(), z = new Vector3(), UP = new Vector3(0, 1, 0), LEAN = new Vector3()
/** Points +z down a limb, and keeps the top of it as near to `up` as it will go */
function along(node: Group, from: Vector3, to: Vector3, up: Vector3, long: number) {
  z.copy(to).sub(from); const far = z.length() || 0.01; z.divideScalar(far); x.crossVectors(up, z); if (x.lengthSq() < 1e-5) x.crossVectors(UP, z); if (x.lengthSq() < 1e-5) x.set(1, 0, 0); x.normalize(); y.crossVectors(z, x)
  node.position.copy(from); node.quaternion.setFromRotationMatrix(matrix.makeBasis(x, y, z)); node.scale.set(1, 1, MathUtils.clamp(far / long, 0.45, 1.6))
}
/** Where one is joined on, where its hand is and which way that is held. Says no when there is nothing to be seen. */
export type Fitting = (seat: Vector3, hand: Vector3, turn: Quaternion) => boolean
/** Somebody else's arm, on this somebody. It bends in the middle, and the far end goes wherever their hand does. */
export function FittedArm({ cut: code, grip, ...rest }: Fitted & { /** The very one it was, if it was one */ cut?: string; grip?: () => number }) {
  const cut = whose(code); return cut ? <CutFitted cut={cut} grip={grip} {...rest} meanwhile={<AnyArm {...rest} />} /> : <AnyArm {...rest} />
}
interface Fitted { kind: LimbKind; /** For a wing: 0 for shut, 1 for open, and 2 for open with the jets lit */ open?: () => number; /** -1 for a left shoulder and 1 for a right, for anything that hangs differently off each */ side?: number; colour: string; at: Fitting; working?: () => boolean; /** Nothing to be seen of what it was joined on with: it goes straight in */ bare?: boolean; /** Where the middle of it goes, for one that is being stood on. Says no when it is not. */ knee?: (seat: Vector3, hand: Vector3, out: Vector3) => boolean }
function AnyArm({ kind, colour, at, working, bare = false, knee, side, open }: Fitted) {
  const long = lengthOf(kind), root = useRef<Group>(null), upper = useRef<Group>(null), fore = useRef<Group>(null), roared = useRef(0), v = useMemo(() => ({ seat: new Vector3(), hand: new Vector3(), elbow: new Vector3(), up: new Vector3(), turn: new Quaternion() }), [])
  useFrame(({ clock }) => {
    if (!root.current || !upper.current || !fore.current) return
    root.current.visible = at(v.seat, v.hand, v.turn); if (!root.current.visible) return
    // Down and out, the way an elbow goes
    v.up.set(0, 1, 0).applyQuaternion(v.turn); if (!knee?.(v.seat, v.hand, v.elbow)) v.elbow.copy(v.seat).lerp(v.hand, 0.5).add(LEAN.set(0, -0.12, 0).multiplyScalar(MathUtils.clamp(1.4 - v.seat.distanceTo(v.hand), 0.2, 1)))
    // A wing is one long pole. It folds as the hand comes in, and it is never let hang like an arm is.
    if (kind === 'wing' && open?.()) v.elbow.copy(v.seat).lerp(v.hand, 0.46).addScaledVector(v.up, 0.05 * MathUtils.clamp(1.3 - v.seat.distanceTo(v.hand), 0, 1))
    along(upper.current, v.seat, v.elbow, v.up, long.upper); along(fore.current, v.elbow, v.hand, v.up, long.fore - 0.06)
    if (kind === 'saw' && working?.() && clock.elapsedTime - roared.current > 0.25) { roared.current = clock.elapsedTime; from(v.hand, near => playChainsawSound(near * 0.6), 30) }
  })
  const shut = open ?? (() => 0)
  return <group ref={root} name={`fitted-${kind}`} visible={false}><group ref={upper}>{!bare && <SocketCap radius={0.088} colour={isSpoils(kind) ? '#35332f' : kind === 'wing' ? wingGrey : colour} metal={isSpoils(kind)} />}<Upper kind={kind} colour={colour} side={side} open={shut} /></group><group ref={fore}><Fore kind={kind} colour={colour} working={working} side={side} open={shut} /></group></group>
}
/** A cap on whatever is left, which goes wherever it is told and faces that way */
export function OpenSocket({ radius, colour, at, children }: { radius: number; colour: string; at: (seat: Vector3, way: Vector3) => boolean; children?: ReactNode }) {
  const root = useRef<Group>(null), v = useMemo(() => ({ seat: new Vector3(), way: new Vector3(), back: new Vector3(0, 0, -1) }), [])
  useFrame(() => { const n = root.current; if (!n) return; n.visible = at(v.seat, v.way); if (n.visible) { n.position.copy(v.seat); n.quaternion.setFromUnitVectors(v.back, v.way.normalize()) } })
  return <group ref={root} visible={false}><SocketCap radius={radius} colour={colour} />{children}</group>
}
