import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, ShapeUtils, SRGBColorSpace, Texture, Vector2, type Group, type Mesh } from 'three'
import { withoutPatch } from '@/lib/bones'
import { even, FACES, fullness, Jaw, LIP, lipsAt, newLips, type FaceShape, type Line, type Point } from '@/lib/faces'
import { faceCap } from '@/lib/faceCap'
import { frameFor, myFace, type FaceFrames, type FaceLook } from '@/lib/facePaint'
import { vrMultiplayer } from '@/lib/multiplayer'
import { ClosedLids, LiveEyes, type Bulge, type Missing } from './LiveEyes'

const nothing = () => {}
const inFront = (factor: number) => ({ polygonOffset: true, polygonOffsetFactor: factor, polygonOffsetUnits: factor }) as const

// ---- Lines, on a ball -----------------------------------------------------------------------------
/** Puts something flat onto the front of a head of radius 1, a hair above it */
const onHead = (x: number, y: number, up: number, out: Float32Array, at: number) => { const r = x * x + y * y, z = Math.sqrt(Math.max(0.01, 1 - r)); out[at] = x * (1 + up); out[at + 1] = y * (1 + up); out[at + 2] = z * (1 + up) }
/** A stroke of a pen, as wide as the pen was, with round ends near enough. Written into `out` from `at`; gives where it stopped. */
function stroke(line: readonly (Point | readonly number[])[], thick: number, up: number, out: Float32Array, at: number, down = 0) {
  const n = line.length
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy) || 1, wide = thick / 2 * (i === 0 || i === n - 1 ? 0.62 : 1), x = line[i][0], y = line[i][1] - down
    onHead(x - dy / long * wide, y + dx / long * wide, up, out, at); onHead(x + dy / long * wide, y - dx / long * wide, up, out, at + 3); at += 6
  }
  return at
}
const strip = (from: number, many: number, index: number[]) => { for (let i = 0; i < many - 1; i++) { const a = from + i * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) } }
const marksMade = new Map<string, BufferGeometry>()
/** All the lines of a face that never move, in one go */
function marksOf(face: FaceShape, half: boolean) {
  const key = `${face.id}${half}`; let shape = marksMade.get(key); if (shape) return shape
  const lines = [...face.marks, ...face.mouth.ticks].map(l => even(l, Math.max(8, Math.min(90, l.length * 3)))), out = new Float32Array(lines.reduce((n, l) => n + l.length * 6, 0)), index: number[] = []; let at = 0
  for (const line of lines) { strip(at / 3, line.length, index); at = stroke(line, face.thick, 0.004, out, at) }
  shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(out, 3)); shape.setIndex(new BufferAttribute(Uint16Array.from(index), 1)); if (half) withoutPatch(shape, 1)
  shape.computeBoundingSphere(); marksMade.set(key, shape); return shape
}
const DARK = '#090909'
const Marks = ({ face, radius, half }: { face: FaceShape; radius: number; half: boolean }) => <mesh geometry={marksOf(face, half)} dispose={null} scale={radius} raycast={nothing} renderOrder={1}><meshBasicMaterial color={DARK} side={DoubleSide} {...inFront(-3)} /></mesh>

// ---- The mouth --------------------------------------------------------------------------------------
/** Between two lips: everything a mouth has in it, as a strip from one corner to the other. `from` and `to` are how far down it goes, 0 at the upper lip. */
function between(lips: { top: number[][]; bottom: number[][] }, from: (t: number) => number, to: (t: number) => number, up: number, out: Float32Array) {
  for (let i = 0; i < LIP; i++) { const t = i / (LIP - 1), x = lips.top[i][0], a = lips.top[i][1], b = lips.bottom[i][1]; onHead(x, a + (b - a) * from(t), up, out, i * 6); onHead(x, a + (b - a) * to(t), up, out, i * 6 + 3) }
}
const INSIDE: readonly { colour: string; up: number; teeth?: boolean; from: (t: number) => number; to: (t: number) => number }[] = [
  { colour: '#1a0508', up: 0.006, from: () => 0, to: () => 1 },
  // A tongue, which lies along the bottom of it
  { colour: '#cc6876', up: 0.008, from: t => 1 - 0.46 * Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.3) ** 2)), to: t => 1 - 0.05 * Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.3) ** 2)) },
  { colour: '#fbf7ec', up: 0.009, teeth: true, from: t => t > 0.08 && t < 0.92 ? 0.04 : 0, to: t => t > 0.08 && t < 0.92 ? 0.3 - (Math.floor(t * 11) % 2) * 0.035 : 0 },
]
const moving = (many: number, lines: readonly number[]) => { const g = new BufferGeometry(), at = new BufferAttribute(new Float32Array(many * 6), 3); at.setUsage(DynamicDrawUsage); g.setAttribute('position', at); const index: number[] = []; let from = 0; for (const n of lines) { strip(from, n, index); from += n * 2 } g.setIndex(index); return g }
/** Opens along the line it was drawn as, as far as they are loud, with whatever hangs off it hanging off it */
function LiveMouth({ face, speaking, radius }: { face: FaceShape; speaking: number; radius: number }) {
  const { mouth, thick } = face, jaw = useRef(new Jaw()), was = useRef(-1), drool = useRef<Group>(null), says = useRef(speaking), lips = useMemo(newLips, [])
  useEffect(() => { says.current = speaking }, [speaking])
  const chins = useMemo(() => mouth.chin.map(l => even(l, 12)), [mouth]), parts = useMemo(() => INSIDE.filter(p => mouth.teeth || !p.teeth).map(p => ({ ...p, shape: moving(LIP, [LIP]) })), [mouth]), edge = useMemo(() => moving(LIP * 2 + chins.length * 12, [LIP, LIP, ...chins.map(() => 12)]), [chins])
  const drop = useMemo(() => !mouth.drool ? null : mouth.drool.shape.map(shape => drip(shape)), [mouth]), fills = useRef<Array<Mesh | null>>([])
  useEffect(() => () => { parts.forEach(p => p.shape.dispose()); edge.dispose(); drop?.forEach(d => d.dispose()) }, [parts, edge, drop])
  useFrame(({ clock }, delta) => {
    const open = jaw.current.step(says.current, delta)
    if (drool.current) { drool.current.position.y = -lips.drop * fullness(mouth.drool!.at); drool.current.rotation.z = Math.sin(clock.elapsedTime * 1.7) * 0.012 }
    if (Math.abs(open - was.current) < 0.0015) return
    was.current = open; lipsAt(mouth, open, lips)
    parts.forEach((p, i) => { const at = p.shape.getAttribute('position') as BufferAttribute, seen = open > (i ? 0.12 : 0.01), mesh = fills.current[i]; if (mesh) mesh.visible = seen; if (!seen) return; between(lips, p.from, p.to, p.up, at.array as Float32Array); at.needsUpdate = true })
    const line = edge.getAttribute('position') as BufferAttribute, out = line.array as Float32Array; let n = stroke(lips.top, thick, 0.011, out, 0); n = stroke(lips.bottom, thick, 0.011, out, n); for (const chin of chins) n = stroke(chin, thick, 0.005, out, n, lips.drop); line.needsUpdate = true
  })
  return <group scale={radius}>
    {parts.map((p, i) => <mesh key={i} ref={n => { fills.current[i] = n }} geometry={p.shape} visible={false} frustumCulled={false} raycast={nothing} renderOrder={2 + i}><meshBasicMaterial color={p.colour} side={DoubleSide} {...inFront(-4 - i)} /></mesh>)}
    <mesh geometry={edge} frustumCulled={false} raycast={nothing} renderOrder={5}><meshBasicMaterial color={DARK} side={DoubleSide} {...inFront(-8)} /></mesh>
    {drop && <group ref={drool}>{drop.map((shape, i) => <mesh key={i} geometry={shape} raycast={nothing} renderOrder={6}><meshBasicMaterial color={mouth.drool!.colour} side={DoubleSide} {...inFront(-9)} /></mesh>)}</group>}
  </group>
}
/** A filled-in outline */
function drip(line: Line) {
  const shape = new BufferGeometry(), index = ShapeUtils.triangulateShape(line.map(([x, y]) => new Vector2(x, y)), []).flat(), out = new Float32Array(line.length * 3); line.forEach(([x, y], i) => onHead(x, y, 0.013, out, i * 3))
  shape.setAttribute('position', new BufferAttribute(out, 3)); shape.setIndex(index); shape.computeBoundingSphere(); return shape
}

// ---- The whole of it ---------------------------------------------------------------------------------
/** A face somebody painted, or three of them. */
function Paint({ frames, speaking, radius, half }: { frames: FaceFrames; speaking: number; radius: number; half: boolean }) {
  const shape = useMemo(() => half ? withoutPatch(faceCap().clone(), 1) : faceCap(), [half]), [ready, setReady] = useState<Texture[]>([])
  useEffect(() => {
    let gone = false
    const made: Texture[] = []
    void Promise.all(frames.map((address, i) => i && address === frames[0] ? null : new Promise<Texture>((done, failed) => {
      const image = new Image()
      image.onload = () => { const texture = new Texture(image); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4; texture.needsUpdate = true; made.push(texture); done(texture) }
      image.onerror = failed; image.src = address
    }))).then(textures => { if (gone) textures.forEach(t => t?.dispose()); else setReady(textures.map(t => t ?? textures[0]!)) }).catch(() => { /* Bare skin, then */ })
    return () => { gone = true; made.forEach(texture => texture.dispose()) }
  }, [frames])
  const map = ready[frameFor(speaking)]
  return map ? <mesh geometry={shape} scale={radius} raycast={nothing} renderOrder={1}><meshStandardMaterial map={map} transparent depthWrite={false} roughness={0.55} polygonOffset polygonOffsetFactor={-2} /></mesh> : null
}
/** Whatever face somebody has: paint if there is any, lines if there is not, and eyes and a mouth that are really theirs, on top. */
export function PaintedFace({ look, speaking, radius, missing, bulge, half = false, blacked }: { bulge?: Bulge; half?: boolean; look: FaceLook; speaking: number; radius: number; missing?: Missing; /** Nobody in */ blacked?: boolean }) {
  const face = FACES[look.eyes]
  return <group>
    {look.frames ? <Paint frames={look.frames} speaking={speaking} radius={radius} half={half} /> : <Marks face={face} radius={radius} half={half} />}
    {look.mouth !== 'drawn' && !half && <LiveMouth key={`mouth-${look.mouth}`} face={FACES[look.mouth]} speaking={speaking} radius={radius} />}
    <LiveEyes key={`eyes-${look.eyes}`} face={face} radius={radius} missing={missing} bulge={bulge} blacked={blacked} />
    {look.eyes === 'og' && !missing?.includes(true) && !blacked && <Suspense fallback={null}><ClosedLids radius={radius} /></Suspense>}
  </group>
}

/** The face this player is wearing */
export const useMyFace = () => useSyncExternalStore(myFace.subscribe, myFace.worn, () => null)
/** The face another player has on, once anybody knows */
export const useFaceOf = (id: string | null) => useSyncExternalStore(vrMultiplayer.faces.subscribe, () => vrMultiplayer.faces.of(id), () => null)
