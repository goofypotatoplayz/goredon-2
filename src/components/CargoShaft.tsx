import { ruin, RUINS } from '@/lib/ruin'
import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, ShaderMaterial } from 'three'
import { Cutter } from '@/lib/arcadeKit'
import { SHAFT } from '@/lib/cargoLayout'
import { dice, sheet } from '@/lib/cargoTextures'

type V = readonly [number, number, number]
const nothing = () => {}, { hx, hz, kerb, bent, thick, deep } = SHAFT
/** How much light has got to this far down: some of the dock's, then none, and then a good deal of something else's */
const lit = (y: number, out: Color) => { const top = Math.exp(Math.min(0, y) * 0.3) * 0.02, low = Math.max(0, (-y - 15) / (deep - 15)) ** 2.1; return out.setRGB(top * 0.92 + low * 0.95 + 0.006, top * 0.88 + low * 0.91 + 0.008, top * 0.74 + low * 0.84 + 0.009) }
/** The inside of it: four walls in plates that do not quite meet, a ladder that gives up, pipes, and what is at the bottom */
function throat() {
  const p = new Cutter<'flat'>(), r = dice(41)
  const wall = (from: V, along: V, n: V, wide: number) => { for (let y = 0.02; y > -deep;) { const tall = 1.1 + r() * 1.9, low = Math.max(-deep, y - tall), sunk = r() * 0.05; for (let a = 0; a < wide - 0.01;) { const w = Math.min(wide - a, 0.8 + r() * 1.1), g = 0.8 + r() * 0.34; p.sheet('flat', [from[0] + along[0] * a - n[0] * sunk, low + 0.018, from[2] + along[2] * a - n[2] * sunk], [along[0] * (w - 0.018), 0, along[2] * (w - 0.018)], [0, y - low - 0.018, 0], `#${new Color(g, g * (0.94 + r() * 0.05), g * (0.84 + r() * 0.12)).getHexString()}`, undefined, 1.2); a += w } y = low } p.sheet('flat', [from[0] - n[0] * 0.07 - along[0] * 0.12, -deep, from[2] - n[2] * 0.07 - along[2] * 0.12], [along[0] * (wide + 0.24), 0, along[2] * (wide + 0.24)], [0, deep, 0], '#171611', undefined, 1.6) }
  wall([-hx, 0, -hz], [1, 0, 0], [0, 0, 1], hx * 2); wall([hx, 0, hz], [-1, 0, 0], [0, 0, -1], hx * 2); wall([-hx, 0, hz], [0, 0, -1], [1, 0, 0], hz * 2); wall([hx, 0, -hz], [0, 0, 1], [-1, 0, 0], hz * 2)
  // Somebody got a good way down before they ran out of ladder
  for (const s of [-0.21, 0.21]) for (let y = 0.3; y > -13; y -= 1.3) p.rod('flat', [0.34 + s, y, -hz + 0.11], [0.34 + s + (y < -10 ? (r() - 0.5) * 0.2 : 0), y - 1.29, -hz + 0.11 + (y < -11 ? 0.2 : 0)], 0.02, '#8e7a58', 5); for (let y = 0.2, i = 0; y > -12.6; y -= 0.31, i++) if (i % 9 !== 5 && i % 13 !== 11) p.rod('flat', [0.13, y, -hz + 0.11], [0.55, y + (r() - 0.5) * 0.02, -hz + 0.11], 0.015, '#9a8762', 5)
  for (const [x, z, w, c] of [[-hx + 0.11, -0.55, 0.075, '#7d6a50'], [-hx + 0.09, -0.34, 0.045, '#6c7168'], [hx - 0.1, 0.62, 0.09, '#77614a']] as const) for (let y = 0.1; y > -deep; y -= 2.4) { p.rod('flat', [x, y, z], [x, Math.max(-deep, y - 2.36), z], w, c, 7); p.rod('flat', [x, y - 0.05, z], [x, y + 0.04, z], w * 1.35, '#8a7b62', 7) }
  p.wire([[0.9, 0.5, 0.4], [0.86, -3, 0.44], [0.95, -9, 0.36], [0.8, -19, 0.5]], 0.022, '#5b5347', 5)
  const shape = p.build()[0].shape, at = shape.getAttribute('position'), c = shape.getAttribute('color') as BufferAttribute, k = new Color(); for (let i = 0; i < at.count; i++) { lit(at.getY(i), k); c.setXYZ(i, c.getX(i) * k.r, c.getY(i) * k.g, c.getZ(i) * k.b) } return shape
}
/** What it is stood up in, and the lid, which went across the yard and came back */
function collar() {
  const p = new Cutter<'flat'>(), r = dice(67), paint = ['#8f7a3c', '#3a3932']
  for (const [sx, sz] of [[0, -1], [1, 0], [-1, 0], [0, 1]] as const) { const wide = (sx ? hz : hx + thick) * 2, many = Math.round(wide / 0.24), step = wide / many; for (let i = 0; i < many; i++) { const a = -wide / 2 + step * (i + 0.5), dip = sz === 1 ? Math.max(0, 1 - Math.abs(a - 0.25) / 1.5) : 0, tall = sz === 1 ? kerb - (kerb - bent + 0.05) * dip ** 0.5 : kerb - r() * 0.012, off = sz === 1 ? dip * 0.11 : 0, x = sx * (hx + thick / 2) + (sz ? a : 0), z = sz * (hz + thick / 2 + off) + (sx ? a : 0), worn = r() < 0.34; p.box('flat', sx ? [thick, tall, step * 1.01] : [step * 1.01, tall, thick], [x, tall / 2, z], worn ? '#57503f' : paint[i % 2], [sz === 1 ? dip * 0.38 : 0, 0, sz === 1 ? (a - 0.25) * dip * -0.12 : 0]) } }
  for (const s of [-1, 1]) p.box('flat', [hx * 2 + thick * 2 + 0.06, 0.035, thick + 0.07], [0, kerb + 0.012, -(hz + thick / 2)], '#6a6454', [0, 0, 0]).box('flat', [thick + 0.07, 0.035, hz * 2], [s * (hx + thick / 2), kerb + 0.01, 0], '#6a6454')
  for (let i = 0; i < 9; i++) p.rod('flat', [-hx + i * 0.32, kerb + 0.02, -(hz + thick / 2)], [-hx + i * 0.32, kerb + 0.05, -(hz + thick / 2)], 0.026, '#4c473b', 6)
  // It was held down with four of these. There is one left, and it is not holding anything.
  p.tip([0, 0.5, 0], [hx + 1.15, 0, 0.9]).tip([0.045, 0, -0.03]); p.box('flat', [1.5, 0.06, 2.1], [0, 0.07, 0], '#67614f').box('flat', [1.28, 0.05, 0.1], [0, 0.12, 0.6], '#575141').box('flat', [1.28, 0.05, 0.1], [0, 0.12, -0.55], '#575141').box('flat', [0.1, 0.055, 1.9], [0.1, 0.125, 0], '#575141').rod('flat', [-0.5, 0.1, 0.1], [-0.5, 0.25, 0.1], 0.025, '#3f3b31', 6).rod('flat', [-0.5, 0.25, 0.1], [-0.28, 0.25, 0.14], 0.025, '#3f3b31', 6); for (let i = 0; i < 5; i++) p.box('flat', [0.3, 0.02, 0.06], [-0.55 + i * 0.27, 0.105, 0.93 - r() * 0.1], '#8f7a3c', [0, 0.7, 0])
  return p.build()[0].shape
}
const words = () => sheet(512, 128, pen => { const r = dice(9); pen.fillStyle = 'rgba(203,192,158,0.85)'; pen.font = '54px Stencil, Marker, sans-serif'; pen.textAlign = 'center'; pen.fillText('NOT A SHORT CUT', 256, 58, 490); pen.fillStyle = 'rgba(146,48,34,0.9)'; pen.font = '40px Marker, sans-serif'; pen.save(); pen.translate(270, 108); pen.rotate(-0.03); pen.fillText('it is though', 0, 0); pen.restore(); pen.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { pen.globalAlpha = r() * 0.8; pen.fillRect(r() * 512, r() * 128, 2 + r() * 20, 1 + r() * 2.5) } }, false, true)
/** Bits of paper and worse, on their way up. It never stops. */
function draught() {
  const r = dice(15), n = 70, at = new Float32Array(n * 3), kind = new Float32Array(n * 2); for (let i = 0; i < n; i++) { at.set([(r() - 0.5) * hx * 1.7, 0, (r() - 0.5) * hz * 1.7], i * 3); kind.set([r(), 0.5 + r()], i * 2) }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(at, 3)); g.setAttribute('aKind', new BufferAttribute(kind, 2))
  const points = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 } },
    vertexShader: 'attribute vec2 aKind; uniform float uTime; varying float vA; void main() { float k = fract( aKind.x + uTime * 0.13 * aKind.y ), y = mix( -15.0, 2.9, k ); vec3 p = position; float out_ = smoothstep( 0.0, 2.9, y ); p.xz *= 1.0 + out_ * 0.9; p.x += sin( uTime * 2.1 * aKind.y + aKind.x * 40.0 ) * 0.13; p.z += cos( uTime * 1.7 + aKind.x * 31.0 ) * 0.13; p.y = y; vA = smoothstep( 0.0, 0.15, k ) * ( 1.0 - smoothstep( 0.86, 1.0, k ) ) * 0.5; vec4 v = modelViewMatrix * vec4( p, 1.0 ); gl_PointSize = clamp( ( 9.0 + aKind.y * 9.0 ) / -v.z, 1.0, 7.0 ); gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying float vA; void main() { vec2 d = gl_PointCoord - 0.5; if ( abs( d.x + d.y * 0.4 ) + abs( d.y ) * 0.7 > 0.4 ) discard; gl_FragColor = vec4( 0.62, 0.59, 0.5, vA ); }' })); points.frustumCulled = false; points.raycast = nothing; return points
}

/** A hole in the yard. lib/cargoLayout.ts says where it is; where it goes is somewhere else altogether. */
export function CargoShaft() {
  const made = useMemo(() => ({ throat: throat(), collar: collar(), words: words(), sign: new PlaneGeometry(1.9, 0.475), dust: draught(), dark: ruin(new MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }), { ...RUINS.hold, floors: [-60] }), steel: ruin(new MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.3 }), RUINS.hold) }), [])
  useEffect(() => () => { made.throat.dispose(); made.collar.dispose(); made.words.dispose(); made.sign.dispose(); made.dust.geometry.dispose(); (made.dust.material as ShaderMaterial).dispose(); made.dark.dispose(); made.steel.dispose() }, [made])
  useFrame(({ clock }) => { (made.dust.material as ShaderMaterial).uniforms.uTime.value = clock.elapsedTime })
  return <group name="cargo-shaft" position={[SHAFT.x, 0, SHAFT.z]} rotation={[0, SHAFT.yaw, 0]}>
    <mesh geometry={made.throat} material={made.dark} raycast={nothing} /><mesh geometry={made.collar} material={made.steel} raycast={nothing} />
    {/* Whatever it is down there, it is a good deal brighter than it is up here */}
    <mesh position={[0, -deep + 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><planeGeometry args={[hx * 2.2, hz * 2.2]} /><meshBasicMaterial color="#e4dac6" fog={false} toneMapped={false} /></mesh>
    <mesh geometry={made.sign} position={[0.05, 0.012, hz + thick + 0.55]} rotation={[-Math.PI / 2, 0, 0.05]} raycast={nothing} renderOrder={2}><meshStandardMaterial map={made.words} emissiveMap={made.words} emissive="#ffffff" emissiveIntensity={0.1} transparent depthWrite={false} roughness={0.95} side={DoubleSide} polygonOffset polygonOffsetFactor={-3} /></mesh>
    <primitive object={made.dust} />
  </group>
}
