import { useMemo } from 'react'
import { BufferGeometry, CanvasTexture, CatmullRomCurve3, DoubleSide, LatheGeometry, SRGBColorSpace, Shape, ExtrudeGeometry, Path, TubeGeometry, Vector2, Vector3 } from 'three'
import { bodyReach, shape } from '@/lib/cloth'
import { dice } from '@/lib/cargoTextures'

// What people are wearing downtown at midnight. One came off a roadworks and the other came off a bed.

const nothing = () => {}
const lathe = (points: [number, number][], segments: number) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments)
function bend(g: BufferGeometry, move: (v: Vector3) => void) {
  const at = g.getAttribute('position'), v = new Vector3()
  for (let i = 0; i < at.count; i++) { move(v.fromBufferAttribute(at, i)); at.setXYZ(i, v.x, v.y, v.z) }
  g.computeVertexNormals()
  return g
}

/** How wide the cone is at a height. It sits over the head and not on it. */
const LOW = -0.13, TIP = 0.92, wide = (y: number) => 0.395 - (y - LOW) / (TIP - LOW) * 0.325
/** Somebody drove over it once, on the left */
const dent = (v: Vector3) => { const k = Math.exp(-((v.y - 0.42) ** 2) / 0.02) * Math.max(0, v.x) * 0.55; v.x -= k * 0.42; v.x += Math.max(0, v.y) ** 2 * 0.05 }
const skirt = (low: number, high: number, out: number) => bend(lathe(Array.from({ length: 9 }, (_, i) => { const y = low + (high - low) * i / 8; return [wide(y) + out, y] as [number, number] }), 40), dent)
function foot() {
  const half = 0.47, r = 0.09, s = new Shape()
  s.moveTo(-half + r, -half).lineTo(half - r, -half).quadraticCurveTo(half, -half, half, -half + r).lineTo(half, half - r).quadraticCurveTo(half, half, half - r, half).lineTo(-half + r, half).quadraticCurveTo(-half, half, -half, half - r).lineTo(-half, -half + r).quadraticCurveTo(-half, -half, -half + r, -half)
  s.holes.push(new Path().absarc(0, 0, 0.375, 0, Math.PI * 2, true))
  const g = new ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 28 })
  g.rotateX(-Math.PI / 2)
  // Rubber, and it has been warm since
  return bend(g, v => { v.y += LOW - 0.02 - Math.max(0, Math.hypot(v.x, v.z) - 0.42) ** 2 * 1.5 })
}
/** Two thousand, for something that was free at the end of the road. */
export function TrafficCone() {
  return <group rotation={[-0.06, 0.35, 0.05]}>
    <mesh castShadow raycast={nothing} geometry={shape('cone-foot', foot)} dispose={null}><meshStandardMaterial color="#d9480c" roughness={0.82} side={DoubleSide} /></mesh>
    <mesh castShadow raycast={nothing} geometry={shape('cone', () => skirt(LOW, TIP - 0.02, 0))} dispose={null}><meshStandardMaterial color="#ff5a12" emissive="#ff3c00" emissiveIntensity={0.12} roughness={0.6} side={DoubleSide} /></mesh>
    <mesh raycast={nothing} position={[0.042, TIP - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.066, 0.016, 10, 28]} /><meshStandardMaterial color="#d9480c" roughness={0.7} /></mesh>
    {/* The bands light up when anything looks at them */}
    {([[0.14, 0.33], [0.5, 0.63]] as const).map(([low, high]) => <mesh key={low} raycast={nothing} geometry={shape(`cone-band${low}`, () => skirt(low, high, 0.006))} dispose={null}><meshStandardMaterial color="#eef2ea" emissive="#cfe0e6" emissiveIntensity={0.35} roughness={0.28} metalness={0.15} side={DoubleSide} /></mesh>)}
    <mesh raycast={nothing} geometry={shape('cone-tyre', () => skirt(-0.09, 0.05, 0.004))} dispose={null}><meshStandardMaterial color="#5c2a14" transparent opacity={0.45} roughness={1} depthWrite={false} side={DoubleSide} /></mesh>
  </group>
}

const RIBS = 34
/** Down over the ears. It is a real one: somebody knitted it, and somebody else is missing it. */
export function Beanie() {
  return <group position={[0, -0.46, 0]} rotation={[-0.13, 0, 0]}>
    <mesh castShadow raycast={nothing} dispose={null} geometry={shape('beanie', () => bend(lathe([[0.497, 0.14], [0.51, 0.24], [0.49, 0.34], [0.435, 0.45], [0.35, 0.545], [0.24, 0.61], [0.12, 0.645], [0.001, 0.65]], RIBS * 6), v => {
      const a = Math.atan2(v.x, v.z), r = Math.hypot(v.x, v.z), up = Math.max(0, v.y - 0.3), rib = 1 + 0.022 * Math.cos(a * RIBS) * Math.min(1, r / 0.2)
      v.x *= rib; v.z = v.z * rib - up * up * 1.25; v.y -= up * Math.max(0, -v.z) * 0.32 // The end of it has given up
    }))}><meshStandardMaterial color="#4d5a3c" roughness={1} side={DoubleSide} /></mesh>
    <mesh castShadow raycast={nothing} dispose={null} geometry={shape('beanie-cuff', () => bend(lathe([[0.5, 0.115], [0.535, 0.105], [0.553, 0.13], [0.556, 0.19], [0.55, 0.25], [0.528, 0.278], [0.5, 0.27]], RIBS * 6), v => { const k = 1 + 0.02 * Math.cos(Math.atan2(v.x, v.z) * RIBS); v.x *= k; v.z *= k }))}><meshStandardMaterial color="#65734c" roughness={1} side={DoubleSide} /></mesh>
    {/* Where it was caught on something, and mended by nobody good at it */}
    <group position={[0.2, 0.41, 0.425]} rotation={[-0.52, 0.42, 0.24]}>
      <mesh raycast={nothing}><planeGeometry args={[0.15, 0.12]} /><meshStandardMaterial color="#8c5a3a" roughness={1} side={DoubleSide} /></mesh>
      {[-1, 1].flatMap(s => [-0.045, 0, 0.045].map(y => <mesh key={`${s}${y}`} raycast={nothing} position={[s * 0.075, y, 0.004]}><boxGeometry args={[0.035, 0.008, 0.006]} /><meshStandardMaterial color="#e6dcc0" roughness={1} /></mesh>))}
    </group>
  </group>
}

/** The side of a box, a marker that was running out, and a career */
function lettering() {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!, r = dice(411); canvas.width = 512; canvas.height = 352
  pen.fillStyle = '#b08452'; pen.fillRect(0, 0, 512, 352)
  for (let x = 0; x < 512; x += 7) { pen.fillStyle = `rgba(${r() < 0.5 ? '90,58,28' : '220,176,120'},${0.05 + r() * 0.09})`; pen.fillRect(x, 0, 3, 352) } // Corrugated, underneath
  for (let i = 0; i < 26; i++) { const x = r() * 512, y = r() * 352, s = 14 + r() * 60, g = pen.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(64,38,18,${0.1 + r() * 0.14})`); g.addColorStop(1, 'rgba(64,38,18,0)'); pen.fillStyle = g; pen.fillRect(x - s, y - s, s * 2, s * 2) }
  pen.fillStyle = 'rgba(214,190,140,0.55)'; pen.fillRect(0, 300, 512, 34) // Parcel tape
  pen.strokeStyle = 'rgba(70,42,20,0.5)'; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(0, 122); pen.lineTo(512, 116); pen.stroke()
  pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = '#17130f'
  const write = (text: string, y: number, size: number) => { pen.font = `900 ${size}px "Comic Sans MS", "Chalkboard SE", sans-serif`; const all = pen.measureText(text).width; let x = 256 - all / 2; for (const letter of text) { const w = pen.measureText(letter).width; pen.save(); pen.translate(x + w / 2, y + (r() - 0.5) * 7); pen.rotate((r() - 0.5) * 0.12); pen.fillText(letter, 0, 0); pen.fillText(letter, 1.5, 1); pen.restore(); x += w } }
  write('WILL SCREAM', 72, 62); write('FOR DNA', 162, 84); write('(mine fell out)', 254, 38)
  // Not ketchup
  for (let i = 0; i < 16; i++) { pen.fillStyle = `rgba(${96 + r() * 40},8,10,0.75)`; pen.beginPath(); pen.arc(430 + (r() - 0.5) * 130, 290 + (r() - 0.5) * 90, 2 + r() ** 2 * 16, 0, 7); pen.fill() }
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 4
  return map
}
let written: CanvasTexture | undefined
/** Hangs from the neck on string, so it stays with the body whatever becomes of the head. In the body's own space, like the clothes. */
export function CardboardSign({ alone = false }: { alone?: boolean }) {
  const map = useMemo(() => written ??= lettering(), [])
  const z = bodyReach(0, 0.72) + 0.075
  return <group>
    <group position={[0, 0.7, z]} rotation={[-0.05, 0, 0.045]}>
      <mesh castShadow raycast={nothing}><boxGeometry args={[0.72, 0.5, 0.022]} /><meshStandardMaterial color="#9a7143" roughness={1} /></mesh>
      <mesh raycast={nothing} position={[0, 0, 0.0125]}><planeGeometry args={[0.72, 0.5]} /><meshStandardMaterial map={map} roughness={0.95} /></mesh>
    </group>
    {!alone && [-1, 1].map(s => <mesh key={s} raycast={nothing} dispose={null} geometry={shape(`sign-string${s}`, () => new TubeGeometry(new CatmullRomCurve3([new Vector3(s * 0.28 - 0.01, 0.92 + s * 0.013, z + 0.012), new Vector3(s * 0.25, 1.1, 0.33), new Vector3(s * 0.2, 1.3, 0.13), new Vector3(s * 0.16, 1.37, -0.08), new Vector3(0, 1.36, -0.24)]), 18, 0.011, 6))}><meshStandardMaterial color="#cbb98e" roughness={1} /></mesh>)}
  </group>
}
