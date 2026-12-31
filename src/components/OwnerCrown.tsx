import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, EquirectangularReflectionMapping, Euler, type Group, LatheGeometry, MathUtils, MeshStandardMaterial, OctahedronGeometry, SphereGeometry, type Sprite, SpriteMaterial, SRGBColorSpace, Vector2 } from 'three'
import { shape } from '@/lib/cloth'
import { FONTS, Text } from './GameText'

/**
 * There is one of these. In the terms of a hat, like the rest: a head is about 0.33 across the radius and its brow is at 0.
 * It is shiny wherever it is, including the cargo hold, because it brings its own room to be shiny about and that room goes round.
 */
const nothing = () => {}, POINTS = 8, BAND = { r: 0.338, low: -0.005, high: 0.185 } as const
const paint = (w: number, h: number, draw: (pen: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; return map }
let room: CanvasTexture | null = null, star: CanvasTexture | null = null
/** A dark room with a lot of windows in it */
const windows = () => room ??= Object.assign(paint(256, 128, pen => {
  const g = pen.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#fff6dc'); g.addColorStop(0.3, '#b9a583'); g.addColorStop(0.55, '#4a3a26'); g.addColorStop(1, '#8a6a3a'); pen.fillStyle = g; pen.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 6; i++) { const x = i * 43 + 6, wide = i % 2 ? 7 : 18, glow = pen.createLinearGradient(x - 5, 0, x + wide + 5, 0); glow.addColorStop(0, 'rgba(255,255,255,0)'); glow.addColorStop(0.3, '#ffffff'); glow.addColorStop(0.7, '#ffffff'); glow.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = glow; pen.fillRect(x - 5, 14, wide + 10, 58) }
}), { mapping: EquirectangularReflectionMapping })
const twinkle = () => star ??= paint(64, 64, pen => {
  pen.translate(32, 32); const g = pen.createRadialGradient(0, 0, 0, 0, 0, 13); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, 'rgba(255,236,170,0.7)'); g.addColorStop(1, 'rgba(255,200,80,0)'); pen.fillStyle = g; pen.fillRect(-32, -32, 64, 64)
  pen.fillStyle = '#fffbe8'; for (let i = 0; i < 4; i++) { pen.rotate(Math.PI / 2); pen.beginPath(); pen.moveTo(-1.8, 0); pen.lineTo(0, -31); pen.lineTo(1.8, 0); pen.fill() }
})
/** How far round it is from the nearest point, 0 on one and 1 between two. The one over the plaque is the tall one. */
const pointAt = (a: number) => { const turn = a / (Math.PI * 2) * POINTS, near = Math.round(turn); return { off: Math.abs(turn - near) * 2, tall: MathUtils.euclideanModulo(near, POINTS) === 0 ? 0.36 : near % 2 ? 0.2 : 0.29 } }
const flare = (y: number) => BAND.r + 0.05 * MathUtils.clamp((y - 0.1) / 0.4, 0, 1) ** 1.4
/** The wall of it, up to the points and down between them, with a thickness to catch the light along */
function wall() {
  const ROUND = 192, UP = 7, THICK = 0.014, at: number[] = [], index: number[] = []
  for (const inner of [0, 1]) for (let i = 0; i <= ROUND; i++) for (let j = 0; j <= UP; j++) { const a = i / ROUND * Math.PI * 2, { off, tall } = pointAt(a), top = 0.2 + tall * (1 - off) ** 1.55, y = 0.16 + (top - 0.16) * j / UP, r = flare(y) - inner * THICK; at.push(Math.sin(a) * r, y, Math.cos(a) * r) }
  const row = UP + 1, side = (ROUND + 1) * row
  for (let i = 0; i < ROUND; i++) { for (let j = 0; j < UP; j++) { const a = i * row + j, b = a + row; index.push(a, b, a + 1, b, b + 1, a + 1, side + a, side + a + 1, side + b, side + b, side + a + 1, side + b + 1) } const a = i * row + UP, b = a + row; index.push(a, b, side + a, b, side + b, side + a) }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); g.computeVertexNormals(); return g
}
const bandShape = () => new LatheGeometry([[0.318, BAND.low], [0.345, BAND.low - 0.006], [0.366, BAND.low + 0.01], [0.362, BAND.low + 0.03], [BAND.r + 0.006, BAND.low + 0.042], [BAND.r + 0.006, BAND.high - 0.042], [0.362, BAND.high - 0.03], [0.368, BAND.high - 0.01], [0.35, BAND.high + 0.006], [0.318, BAND.high]].map(([x, y]) => new Vector2(x, y)), 72)
const GEMS = ['#ff2f5e', '#35d6ff', '#3dff9a', '#c86bff'] as const

export function OwnerCrown() {
  const sparks = useRef<Array<Sprite | null>>([]), halo = useRef<Group>(null)
  const { gold, bright, gems, velvet } = useMemo(() => {
    const envMap = windows(), envMapRotation = new Euler()
    return {
      gold: Object.assign(new MeshStandardMaterial({ color: '#ffb81f', metalness: 1, roughness: 0.16, envMap, envMapIntensity: 1.7, emissive: '#8a4a00', emissiveIntensity: 0.34, side: DoubleSide }), { envMapRotation }),
      bright: Object.assign(new MeshStandardMaterial({ color: '#ffe48a', metalness: 1, roughness: 0.07, envMap, envMapIntensity: 2.1, emissive: '#a86400', emissiveIntensity: 0.36 }), { envMapRotation }),
      gems: GEMS.map(color => Object.assign(new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4, roughness: 0.04, metalness: 0.1, envMap, envMapIntensity: 0.7, flatShading: true }), { envMapRotation })),
      velvet: new MeshStandardMaterial({ color: '#7c0d26', roughness: 0.92 }),
    }
  }, [])
  const glitter = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ skin: new SpriteMaterial({ map: twinkle(), blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }), seed: i * 2.399 })), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime; gold.envMapRotation.y = t * 0.9
    gems.forEach((g, i) => { g.emissiveIntensity = 0.4 + 0.25 * Math.sin(t * 2.6 + i * 1.7) })
    if (halo.current) halo.current.rotation.y = t * 0.25
    // Each of them comes up, turns over and goes out, and is somewhere else the next time
    sparks.current.forEach((node, i) => {
      if (!node) return; const life = t * 0.75 + glitter[i].seed, go = Math.floor(life), k = life - go, a = MathUtils.euclideanModulo(go * 2.71 + i * 1.93, Math.PI * 2), high = 0.08 + MathUtils.euclideanModulo(go * 0.37 + i * 0.21, 0.5), r = flare(high) + 0.03, size = Math.sin(k * Math.PI) ** 3 * (i % 3 ? 0.15 : 0.25)
      node.position.set(Math.sin(a) * r, high, Math.cos(a) * r); node.scale.setScalar(Math.max(0.0001, size)); glitter[i].skin.rotation = k * 1.4
    })
  })
  return <group name="owner-crown" position={[0, -0.02, 0]}>
    <mesh castShadow raycast={nothing} geometry={shape('owner-wall', wall)} material={gold} dispose={null} />
    <mesh castShadow raycast={nothing} geometry={shape('owner-band', bandShape)} material={gold} dispose={null} />
    <mesh raycast={nothing} position={[0, 0.13, 0]} scale={[1, 0.62, 1]} geometry={shape('owner-velvet', () => new SphereGeometry(0.322, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2))} material={velvet} dispose={null} />
    {Array.from({ length: POINTS }, (_, i) => { const a = i / POINTS * Math.PI * 2, { tall } = pointAt(a), top = 0.2 + tall, front = !i, r = flare(top) - 0.007; return <group key={i} rotation={[0, a, 0]}>
      <mesh castShadow raycast={nothing} position={[0, top + 0.02, r]} scale={front ? 1.5 : 1} geometry={shape('owner-bead', () => new SphereGeometry(0.03, 20, 14))} material={bright} dispose={null} />
      <mesh raycast={nothing} position={[0, 0.2 + tall * 0.27, flare(0.2 + tall * 0.27) + 0.008]} scale={front ? [0.056, 0.085, 0.026] : [0.034, 0.05, 0.018]} geometry={shape('owner-gem', () => new OctahedronGeometry(1, 1))} material={gems[front ? 0 : i % GEMS.length]} dispose={null} />
      {i % 4 !== 0 && <mesh raycast={nothing} position={[0, 0.09, 0.348]} scale={[0.036, 0.036, 0.02]} geometry={shape('owner-gem', () => new OctahedronGeometry(1, 1))} material={gems[(i + 1) % GEMS.length]} dispose={null} />}
    </group> })}
    {/* What it says, front and back, so there is no asking */}
    {[0, Math.PI].map(turn => <group key={turn} rotation={[0, turn, 0]}>
      <mesh raycast={nothing} position={[0, 0.09, 0]}><cylinderGeometry args={[0.366, 0.366, 0.128, 28, 1, true, -0.62, 1.24]} /><meshStandardMaterial color="#4a0716" roughness={0.3} metalness={0.3} emissive="#3a0410" emissiveIntensity={0.7} side={DoubleSide} /></mesh>
      {[0.026, 0.154].map(y => <mesh key={y} raycast={nothing} position={[0, y, 0]} rotation={[Math.PI / 2, 0, Math.PI / 2 - 0.64]} material={bright}><torusGeometry args={[0.369, 0.0085, 8, 32, 1.28]} /></mesh>)}
      <Text {...{ curveRadius: -0.374 }} raycast={nothing} font={FONTS.stencil} position={[0, 0.088, 0.374]} fontSize={0.125} letterSpacing={0.05} color="#ffe9a0" outlineWidth={0.004} outlineColor="#ffb300" anchorX="center" anchorY="middle">OWNER</Text>
    </group>)}
    <group ref={halo}>{glitter.map(({ skin }, i) => <sprite key={i} ref={node => { sparks.current[i] = node }} material={skin} raycast={nothing} />)}</group>
  </group>
}
