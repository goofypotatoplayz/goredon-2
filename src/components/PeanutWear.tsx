import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DataTexture, MathUtils, MeshStandardMaterial, RepeatWrapping, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import type { Group, Mesh, MeshBasicMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { beastPart, PLANS, type Pieces } from '@/lib/beastShapes'
import { dice } from '@/lib/cargoTextures'
import { FACE, girth, grin, HAT_EYES, hatParts, onFace, PEANUT } from '@/lib/peanut'
import { halo, PINHOLE, useBeast, wear } from './TheMonster'

/**
 * Three things off the mall's payroll, worn on the head. The origin is the top of it, a ball 0.48 across the middle and 0.46
 * further down, and it looks along +Z. Built once, for everybody who has one on.
 */
const nothing = () => {}
const HEAD = 0.48
/** Whoever has them on is not lost in any fog, so neither are these */
const Skins = ({ of }: { of: Pieces }) => <>{of.map(({ skin, shape }, i) => <mesh key={i} geometry={shape} material={wear(skin, true)} castShadow raycast={nothing} dispose={null} />)}</>

// ---- Mr. Peanut, from the lip up ---------------------------------------------------------------

/** How well a bulb is doing. Mostly it is fine. Then there is a second and a half where it is not. */
export const flicker = (t: number, which: number) => {
  const mood = Math.sin(t * 1.1 + which * 2.4) + Math.sin(t * 2.7 + which * 5.1)
  if (mood > 1.05) return Math.sin(t * 67 + which) * Math.sin(t * 23.7) > -0.1 ? 0.95 : 0.03
  return mood < -1.75 ? 0.12 + 0.1 * Math.sin(t * 40) : 0.72 + 0.1 * Math.sin(t * 9 + which * 3) + 0.05 * Math.sin(t * 90)
}
let hat: Pieces | null = null
const EMBER = new Color(2.7, 1.12, 0.3), GLARE = new Color(1, 0.5, 0.16)
export function PeanutHat() {
  const lit = useRef<(Group | null)[]>([])
  hat ??= hatParts()
  useFrame(({ clock }) => lit.current.forEach((eye, i) => { if (!eye) return; const on = flicker(clock.elapsedTime, i); eye.children.forEach((part, k) => ((part as Mesh).material as MeshBasicMaterial).color.copy(k === 2 ? GLARE : EMBER).multiplyScalar(k === 0 ? on * 0.42 + 0.02 : k === 1 ? on * 1.15 + 0.03 : on)) }))
  return <group><Skins of={hat} />
    {HAT_EYES.map(({ x, y, z, r }, i) => <group key={i} ref={g => { lit.current[i] = g }} position={[x, y, z]} rotation={[0, Math.atan2(x, z), 0]}>
      {/* Glass, a filament, and what they do to the dark round them */}
      <mesh position={[0, 0, -0.012]} scale={[1, 1, 0.75]} raycast={nothing}><sphereGeometry args={[r * 0.72, 20, 14]} /><meshBasicMaterial toneMapped={false} /></mesh>
      <mesh position={[0, 0, r * 0.52]} scale={[1, 1, 0.4]} raycast={nothing}><sphereGeometry args={[r * 0.34, 14, 10]} /><meshBasicMaterial toneMapped={false} /></mesh>
      <mesh position={[0, 0, r * 0.72]} raycast={nothing}><circleGeometry args={[r * 2.3, 28]} /><meshBasicMaterial map={halo()} transparent opacity={0.6} blending={AdditiveBlending} depthWrite={false} fog={false} toneMapped={false} /></mesh>
    </group>)}
  </group>
}

// ---- Mr. Peanut, from the gift shop --------------------------------------------------------------

type V = readonly [number, number, number]
const CLOTH = { shell: '#d08a34', seam: '#9a5c1c', white: '#f6f1e4', black: '#25211f', red: '#c22a2a', cream: '#f3e2b4', mouth: '#5a1a18', tan: '#e9b765' } as const
/** Laid out at the size of the one in the fountain, sitting on its bottom at 0, and shrunk afterwards */
const FAT = 1.2, SHRUNK = 0.18
function sew(): BufferGeometry {
  const all: BufferGeometry[] = []
  const put = (shape: BufferGeometry, colour: keyof typeof CLOTH | null, at: V = [0, 0, 0], turn: V = [0, 0, 0]) => {
    if (colour) { const c = new Color(CLOTH[colour]), n = shape.getAttribute('position').count, paint = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(paint, i * 3); shape.setAttribute('color', new BufferAttribute(paint, 3)) }
    shape.rotateX(turn[0]); shape.rotateY(turn[1]); shape.rotateZ(turn[2]); shape.translate(...at); all.push(shape.index ? shape.toNonIndexed() : shape)
  }
  const ball = (x: number, y: number, z: number, detail = 22) => { const s = new SphereGeometry(1, detail, Math.round(detail * 0.7)); s.scale(x, y, z); s.computeVertexNormals(); return s }
  const tube = (points: V[], r: number, sides = 10) => new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p))), points.length * 6, r, sides)
  // His shell is quilted: a cushion between every two seams, flat where his face is sewn on
  const body = new SphereGeometry(1, 96, 72), at = body.getAttribute('position'), paint = new Float32Array(at.count * 3), shell = new Color(CLOTH.shell), seam = new Color(CLOTH.seam), c = new Color()
  for (let i = 0; i < at.count; i++) {
    const u = i % 97 / 96, t = MathUtils.clamp(1 - Math.floor(i / 97) / 72, 0.001, 0.999), a = u * Math.PI * 2 - Math.PI, row = Math.abs(Math.sin(t * Math.PI * 9)), col = Math.abs(Math.sin(a * 6.5 + Math.sin(t * 9) * 0.1)), puff = Math.sqrt(row * col), smooth = Math.exp(-((a / 0.75) ** 4) - (((t - 0.76) / 0.19) ** 4))
    const r = girth(t) * FAT * (1 + 0.05 * MathUtils.lerp(puff, 0.75, smooth) * Math.sin(Math.PI * t)); at.setXYZ(i, Math.sin(a) * r, t * PEANUT, Math.cos(a) * r); c.copy(seam).lerp(shell, MathUtils.lerp(MathUtils.smoothstep(puff, 0.05, 0.5), 1, smooth)).toArray(paint, i * 3)
  }
  body.setAttribute('color', new BufferAttribute(paint, 3)); body.computeVertexNormals()
  { const n = body.getAttribute('normal'); for (let j = 0; j <= 72; j++) { const a = j * 97, b = a + 96, m = new Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z) } }
  put(body, null)
  const y = PEANUT * FACE, front = (x: number, v: number, lift = 0) => { const r = girth(FACE + v / PEANUT) * FAT * 1.045 + lift; return Math.sqrt(Math.max(0.01, r * r - x * x)) }
  for (const s of [-1, 1]) {
    // Felt eyes, with a slice out of each pupil because that is how he was drawn in 1931
    const x = s * 0.29, turn: V = [-0.06, s * 0.24, 0]
    put(ball(0.27, 0.36, 0.13), 'black', [x, y + 0.27, front(x, 0.27, -0.055)], turn); put(ball(0.235, 0.325, 0.14), 'white', [x, y + 0.27, front(x, 0.27, -0.03)], turn)
    const pupil = new BufferGeometry(), pos: number[] = [], uv: number[] = [], index: number[] = []
    for (let k = 0; k <= 6; k++) for (let i = 0; i <= 22; i++) { const a = 0.95 + i / 22 * (Math.PI * 2 - 0.66), p = Math.cos(a) * 0.12 * k / 6 - s * 0.035, q = Math.sin(a) * 0.19 * k / 6 - 0.05; pos.push(p, q, 0.14 * Math.sqrt(Math.max(0.02, 1 - (p / 0.235) ** 2 - (q / 0.325) ** 2)) + 0.012); uv.push(p, q); if (k < 6 && i < 22) { const n = k * 23 + i; index.push(n, n + 23, n + 24, n, n + 24, n + 1) } }
    pupil.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); pupil.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); pupil.setIndex(index); pupil.computeVertexNormals(); put(pupil, 'black', [x, y + 0.27, front(x, 0.27, -0.03)], turn)
    put(tube([[s * 0.12, y + 0.66, front(s * 0.12, 0.6, 0.03)], [s * 0.32, y + 0.755, front(s * 0.32, 0.66, 0.03)], [s * 0.53, y + 0.65, front(s * 0.5, 0.6, 0.02)]], 0.05), 'black')
    // Cheeks
    put(ball(0.13, 0.1, 0.06, 14), 'red', [s * 0.68, y - 0.02, front(s * 0.68, -0.02, -0.03)], [0, s * 0.72, 0])
    // Bow tie
    const wing = new ConeGeometry(0.25, 0.5, 18, 5); wing.scale(1, 1, 0.5); put(wing, 'red', [s * 0.25, 1.74, front(0.24, 1.74 - y, 0.08)], [0.05, 0, s * Math.PI / 2])
    // Legs over the front, with the soles of his shoes showing
    put(tube([[s * 0.42, 0.24, 0.7], [s * 0.6, 0.27, 1.3], [s * 0.68, 0.1, 1.85]], 0.15, 12), 'black')
    const shoe = ball(0.36, 0.5, 0.33); put(shoe, 'red', [s * 0.72, 0.22, 2.02], [0.2, s * 0.18, 0]); const sole = ball(0.37, 0.52, 0.1, 20); put(sole, 'cream', [s * 0.755, 0.17, 2.27], [0.2, s * 0.18, 0]); put(new TorusGeometry(0.19, 0.075, 10, 22), 'cream', [s * 0.65, 0.12, 1.76], [0, s * 0.18, 0])
  }
  put(ball(0.115, 0.13, 0.12, 14), 'red', [0, 1.74, front(0, 1.74 - y, 0.12)]); put(ball(0.15, 0.115, 0.13, 18), 'tan', [0, y + 0.01, front(0, 0.01, 0.05)])
  const arc = (up: number, drop: number, wide = 1, N = 26) => Array.from({ length: N + 1 }, (_, i): [number, number] => { const t = (-1 + i / N * 2) * wide; return [t * 0.58, up - grin(t) * drop] }), lips = [...arc(-0.15, 0.06), ...arc(-0.15, 0.42).reverse()]
  put(onFace(lips, 0.03, FAT * 1.05), 'mouth', [0, y, 0]); put(onFace([...arc(-0.155, 0.065, 0.93), ...arc(-0.155, 0.2, 0.93).reverse()], 0.042, FAT * 1.05), 'white', [0, y, 0]); put(onFace([...arc(-0.36, 0.05, 0.42), ...arc(-0.36, 0.175, 0.42).reverse()], 0.042, FAT * 1.05), 'red', [0, y, 0])
  for (const half of [lips.slice(0, 27), lips.slice(27)]) put(tube(half.filter((_, i) => i % 3 === 0 || i === 26).map(([x, v]): V => [x, y + v, front(x, v, 0.035)]), 0.032, 8), 'black')
  // One hand up, one on his hip
  put(tube([[0.86, 2.25, 0.1], [1.35, 2.12, 0.3], [1.62, 2.55, 0.42], [1.66, 2.95, 0.42]], 0.13), 'black'); put(tube([[-0.86, 2.2, 0.1], [-1.5, 2.0, 0.2], [-1.62, 1.45, 0.4], [-1.2, 1.05, 0.62]], 0.13), 'black')
  const glove = (at: V, turn: V, s: number) => { const all: [BufferGeometry, keyof typeof CLOTH][] = [[ball(0.27, 0.28, 0.17), 'white']]; for (const [x, lean, long] of [[-0.17, 0.36, 0.16], [0, 0, 0.21], [0.17, -0.36, 0.16]]) { const f = new CapsuleGeometry(0.105, long, 6, 12); f.rotateZ(lean); f.translate(x + Math.sin(-lean) * 0.2, 0.22 + Math.cos(lean) * 0.1, 0); all.push([f, 'white']) } const thumb = new CapsuleGeometry(0.095, 0.14, 6, 12); thumb.rotateZ(1.05 * s); thumb.translate(-0.29 * s, 0, 0.03); all.push([thumb, 'white']); const cuff = new TorusGeometry(0.15, 0.075, 10, 20); cuff.rotateX(Math.PI / 2); cuff.translate(0, -0.27, 0); all.push([cuff, 'white']); for (const x of [-0.09, 0, 0.09]) { const d = new CapsuleGeometry(0.018, 0.07, 3, 6); d.translate(x, 0.04, 0.165); all.push([d, 'black']) } for (const [g, c] of all) put(g, c, at, turn) }
  glove([1.68, 3.25, 0.42], [0, -0.1, -0.14], 1); glove([-1.0, 0.98, 0.8], [0.3, 0.5, -1.9], -1)
  // Straw boater, ironed
  const tilt: V = [-0.06, 0, -0.13], top: V = [0.1, PEANUT - 0.06, -0.03]; put(new CylinderGeometry(0.86, 0.86, 0.075, 40), 'cream', top, tilt); const move = (up: number): V => [top[0] + Math.sin(0.13) * up, top[1] + up * 0.99, top[2] - up * 0.06]; put(new CylinderGeometry(0.55, 0.57, 0.46, 36), 'cream', move(0.25), tilt); put(new CylinderGeometry(0.582, 0.588, 0.16, 36), 'red', move(0.13), tilt); put(new TorusGeometry(0.86, 0.04, 8, 44), 'tan', top, [Math.PI / 2 + tilt[0], 0, tilt[2]]); put(new TorusGeometry(0.535, 0.032, 8, 36), 'cream', move(0.475), [Math.PI / 2 + tilt[0], 0, tilt[2]])
  // The label they are not allowed to take off
  put(new BoxGeometry(0.05, 0.3, 0.42), 'white', [-1.0, 0.62, -0.62], [0.15, 0.7, 0.1])
  for (const g of all) for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name)
  const doll = mergeGeometries(all); all.forEach(g => g.dispose()); doll.scale(SHRUNK, SHRUNK, SHRUNK)
  // The pile is the same size all over him, whatever it is sewn on
  const p = doll.getAttribute('position'), n = doll.getAttribute('normal'), uv = doll.getAttribute('uv'); for (let i = 0; i < p.count; i++) { const x = Math.abs(n.getX(i)), z = Math.abs(n.getZ(i)), h = Math.abs(n.getY(i)), [a, b] = h > x && h > z ? [p.getX(i), p.getZ(i)] : x > z ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)]; uv.setXY(i, a * 9, b * 9) }
  return doll
}
let doll: BufferGeometry | null = null, plush: MeshStandardMaterial | null = null
/** Short pile, brushed about by whoever had him last, and light catching in the ends of it round the edges */
function cloth() {
  if (plush) return plush
  const s = 128, r = dice(12), data = new Uint8Array(s * s * 4), high = new Float32Array(s * s)
  for (let n = 0; n < 5200; n++) { let x = r() * s, y = r() * s; const a = 1.2 + r() * 1.1, up = 0.35 + r() * 0.65; for (let k = 0; k < 5; k++) { const i = (Math.floor(y) % s + s) % s * s + (Math.floor(x) % s + s) % s; high[i] = Math.max(high[i], up * (1 - k * 0.14)); x += Math.cos(a); y += Math.sin(a) } }
  high.forEach((h, i) => data.set([h * 255, h * 255, h * 255, 255], i * 4)); const pile = new DataTexture(data, s, s); pile.wrapS = pile.wrapT = RepeatWrapping; pile.magFilter = 1006; pile.minFilter = 1008; pile.generateMipmaps = true; pile.needsUpdate = true
  plush = new MeshStandardMaterial({ vertexColors: true, roughness: 1, bumpMap: pile, bumpScale: 0.9, map: pile })
  plush.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= 0.8 + 0.28 * texture2D( map, vMapUv ).r;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float edge = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ); reflectedLight.indirectDiffuse += ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) * edge * edge * 0.75; }') }
  return plush
}
export function PeanutPlush() {
  const seat = useRef<Group>(null), was = useMemo(() => ({ at: new Vector3(), speed: new Vector3(), lean: 0, over: 0, dLean: 0, dOver: 0, set: false }), []), now = useMemo(() => new Vector3(), [])
  // He is stuffed, not screwed on: he goes over when you do, and comes back
  useFrame((_, delta) => {
    const g = seat.current; if (!g?.parent) return; const dt = Math.min(delta, 0.033)
    g.parent.getWorldPosition(now); const speed = was.speed.copy(now).sub(was.at).divideScalar(Math.max(delta, 0.001)); was.at.copy(now); if (!was.set || speed.length() > 30) { was.set = true; speed.set(0, 0, 0) }
    g.parent.worldToLocal(speed.add(now)); const lean = MathUtils.clamp(-speed.z * 0.055, -0.3, 0.3), over = MathUtils.clamp(speed.x * 0.055, -0.3, 0.3)
    was.dLean += ((lean - was.lean) * 90 - was.dLean * 7) * dt; was.lean += was.dLean * dt; was.dOver += ((over - was.over) * 90 - was.dOver * 7) * dt; was.over += was.dOver * dt
    g.rotation.set(was.lean, 0, was.over)
  })
  return <group ref={seat} position={[0, -0.02, -0.03]}><mesh geometry={doll ??= sew()} material={cloth()} castShadow raycast={nothing} dispose={null} /></group>
}

// ---- Coil's face, on somebody else's --------------------------------------------------------------

/** His is a head and yours is a head, but yours is a good deal rounder */
const FIT = { wide: 3.3, tall: 2.45, deep: 3.4, up: -0.455, out: 0.0 }, CHINA = [0.057, 0.036, 0.128]
let mask: { face: Pieces; jaw: Pieces } | null = null
export function CoilMask() {
  const here = useBeast('coil'), strap = useRef<Group>(null), jaw = useRef<Group>(null)
  if (here && !mask) mask = { face: [...beastPart('coil', 'shell'), ...beastPart('coil', 'works')].filter(p => p.skin === 'porcelain'), jaw: beastPart('coil', 'jaw') }
  // One bit of wire, same as his
  useFrame(({ clock }) => { const t = clock.elapsedTime; jaw.current?.rotation.set(0.14 + Math.sin(t * 1.27 + 1) * 0.05, Math.sin(t * 0.9) * 0.05, -0.2 + Math.sin(t * 1.7) * 0.05) })
  useLayoutEffect(() => { strap.current?.traverse(o => { o.raycast = nothing }) }, [here])
  if (!here || !mask) return null
  return <group ref={strap}>
    <group position={[0, FIT.up, FIT.out]} scale={[FIT.wide, FIT.tall, FIT.deep]}><Skins of={mask.face} />
      <group ref={jaw} position={[...PLANS.coil.hinge]}><Skins of={mask.jaw} /></group>
      {/* What his top teeth are set in, and the wire that is not doing anything */}
      <mesh position={[0, -0.129, 0.026]} rotation={[Math.PI / 2, 0, -0.18]} raycast={nothing}><torusGeometry args={[0.081, 0.0095, 8, 30, Math.PI + 0.36]} /><meshStandardMaterial color="#2a1f1a" roughness={0.6} metalness={0.3} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.079, -0.1, 0.03]} rotation={[0.2, 0, s * 0.12]} raycast={nothing}><cylinderGeometry args={[0.0055, 0.0055, 0.09, 7]} /><meshStandardMaterial color="#2a1f1a" roughness={0.6} metalness={0.3} /></mesh>)}
      {/* The lights he left on in there */}
      {[-1, 1].map(s => <group key={s} position={[s * CHINA[0], CHINA[1], CHINA[2]]}><mesh raycast={nothing}><sphereGeometry args={[0.0075, 10, 8]} /><meshBasicMaterial color={PINHOLE} toneMapped={false} /></mesh><mesh position={[0, 0, 0.002]} raycast={nothing}><circleGeometry args={[0.026, 16]} /><meshBasicMaterial map={halo()} color="#aebcd0" transparent opacity={0.35} blending={AdditiveBlending} depthWrite={false} fog={false} toneMapped={false} /></mesh></group>)}
    </group>
    {/* Black gauze behind the holes, so whoever it is can be anybody */}
    <mesh position={[0, -0.46, 0]} rotation={[Math.PI / 2, 0, 0]}><sphereGeometry args={[HEAD * 1.03, 32, 14, 0, Math.PI * 2, 0, 1.12]} /><meshStandardMaterial color="#08080a" roughness={1} /></mesh>
  </group>
}
