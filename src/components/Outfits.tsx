import { useMemo } from 'react'
import { BackSide, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry } from 'three'
import { bodyReach, cloth, FULL, shape } from '@/lib/cloth'
import { dice } from '@/lib/cargoTextures'
import type { Outfit } from '@/lib/cosmetics'
import { Pix } from '@/lib/pixels'
import { dragonhide, raining, RotSkin, SkyLimb, SkySleeve } from './SkyWear'
import { WaiterLimb } from './WaitersSuit'
import { BloodySkin, type Wounds } from './Gore'

/**
 * What came in with the arcade: a skin with the sky in it, a loud shirt, shades, an old cap and a space suit. All of it is
 * drawn a dot at a time and lit flat, like the place it came from.
 */
const nothing = () => {}

// ---- The night sky, on somebody ------------------------------------------------------------------
let sky: MeshBasicMaterial | null = null
const clock = { value: 0 }
/** Stars and dust, going past slowly. Measured in real metres on whatever it is put on, so an arm has the same sky as a chest. */
export function galaxy() {
  if (sky) return sky
  const m = sky = new MeshBasicMaterial({ color: '#ffffff' })
  m.onBeforeCompile = shader => {
    shader.uniforms.uTime = clock
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSky; varying float vUpper;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSky = position * vec3( length( modelMatrix[0].xyz ), length( modelMatrix[1].xyz ), length( modelMatrix[2].xyz ) ); vUpper = normalize( mat3( modelMatrix ) * normal ).y;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      varying vec3 vSky; varying float vUpper; uniform float uTime;
      float dot3( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
      float dust( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( mix( dot3( i ), dot3( i + vec3( 1, 0, 0 ) ), f.x ), mix( dot3( i + vec3( 0, 1, 0 ) ), dot3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( dot3( i + vec3( 0, 0, 1 ) ), dot3( i + vec3( 1, 0, 1 ) ), f.x ), mix( dot3( i + vec3( 0, 1, 1 ) ), dot3( i + 1.0 ), f.x ), f.y ), f.z ); }`)
      .replace('#include <color_fragment>', /* glsl */`
      { // Dots a centimetre across, and nothing smaller
        vec3 at = floor( vSky * 95.0 ) / 95.0; float t = uTime * 0.05;
        float a = dust( at * 7.0 + vec3( t, t * 1.6, 0.0 ) ) * 0.62 + dust( at * 17.0 - vec3( 0.0, t * 2.0, t ) ) * 0.38, b = dust( at * 5.0 + vec3( 9.0, - t * 1.2, 4.0 + t ) );
        // As few colours as would have fitted
        a = floor( smoothstep( 0.3, 0.78, a ) * 5.0 + 0.5 ) / 5.0; b = floor( b * 5.0 + 0.5 ) / 5.0;
        vec3 c = mix( vec3( 0.012, 0.008, 0.05 ), mix( vec3( 0.2, 0.03, 0.36 ), vec3( 0.02, 0.16, 0.42 ), b ), a ); c += vec3( 0.5, 0.09, 0.3 ) * pow( a, 4.0 ) * b * 0.8;
        for ( int n = 0; n < 2; n ++ ) { float k = n == 0 ? 38.0 : 19.0; vec3 p = at * k + vec3( 0.0, t * ( n == 0 ? 3.0 : 5.0 ), float( n ) * 7.0 ), cell = floor( p ); float seed = dot3( cell + 11.0 ), away = length( fract( p ) - 0.5 );
          float shine = step( n == 0 ? 0.9 : 0.93, seed ) * step( away, n == 0 ? 0.34 : 0.22 ) * ( 0.55 + 0.45 * sin( uTime * ( 1.5 + seed * 4.0 ) + seed * 60.0 ) ); c += mix( vec3( 0.75, 0.85, 1.0 ), vec3( 1.0, 0.86, 0.6 ), fract( seed * 37.0 ) ) * shine * ( n == 0 ? 0.6 : 1.1 ); }
        diffuseColor.rgb = c * ( 0.8 + 0.2 * vUpper ); }`)
  }
  // It goes everywhere with whoever has it on, so it keeps its own time
  m.onBeforeRender = () => { clock.value = performance.now() / 1000 % 3600 }
  m.customProgramCacheKey = () => 'galaxy'
  return m
}
export const GalaxySample = () => <group>
  <mesh position={[0, 0.72, 0]} scale={[1.02, 1.01, 0.8]} raycast={nothing}><capsuleGeometry args={[0.39, 0.62, 10, 24]} /><primitive object={galaxy()} attach="material" /></mesh>
  <mesh position={[0, 0.79, 0.302]} scale={[1, 1, 0.36]} raycast={nothing}><sphereGeometry args={[0.32, 24, 16]} /><primitive object={galaxy()} attach="material" /></mesh>
</group>

// ---- Cloth ---------------------------------------------------------------------------------------
/** Hibiscus, palm leaves and the sun going down, over and over */
function shirtSheet() {
  const p = new Pix(64, 64, '#12a08c'), r = dice(808), wrap = (n: number) => (n % 64 + 64) % 64, dot = (x: number, y: number, ink: string) => p.dot(wrap(Math.round(x)), wrap(Math.round(y)), ink)
  for (let i = 0; i < 260; i++) dot(r() * 64, r() * 64, r() < 0.5 ? '#0e8f7e' : '#18b09a')
  // Leaves first, because everything else is on top of them
  for (const [x, y, a] of [[12, 40, 0.5], [44, 12, 2.2], [36, 50, 3.9], [60, 32, 5.2], [20, 10, 4.2]] as const) for (let k = 0; k < 13; k++) { const s = Math.sin(a + k * 0.035), c = Math.cos(a + k * 0.035); for (let w = -3; w <= 3; w++) if (Math.abs(w) < 4.2 * Math.sin((k + 1) / 14 * Math.PI) && (k + Math.abs(w)) % 3) dot(x + s * k - c * w, y + c * k + s * w, w === 0 ? '#0a4a3c' : '#1f7a3a') }
  for (const [x, y, ink, dark] of [[14, 20, '#ff5a7a', '#c8284e'], [46, 40, '#ffb52e', '#e07a14'], [50, 4, '#ff7a3a', '#c8441c'], [18, 54, '#fff0d8', '#f0b8a0'], [32, 30, '#ff8ac0', '#d04a90']] as const) {
    for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i, j), a = Math.atan2(j, i), edge = 5.2 + 2.3 * Math.cos(a * 5 + x); if (d < edge) dot(x + i, y + j, d < 2 || d > edge - 1.1 && (i + j) % 2 ? dark : ink) }
    for (let k = 0; k < 5; k++) dot(x + k * 0.8, y - k, '#ffe45a')
  }
  return p
}
/** Quilted, once white, and a good deal of dust on it */
function suitSheet() {
  const p = new Pix(32, 32, '#efeee9'), r = dice(69)
  for (let i = 0; i < 150; i++) p.dot(r() * 32, r() * 32, r() < 0.6 ? '#e2e1dc' : '#f8f7f3'); p.rect(0, 0, 32, 1, '#c9c8c4').rect(0, 16, 32, 1, '#c9c8c4').rect(0, 1, 32, 1, '#fbfaf6').rect(0, 17, 32, 1, '#fbfaf6').rect(8, 0, 1, 32, '#d6d5d0').rect(24, 0, 1, 32, '#d6d5d0')
  for (let i = 0; i < 26; i++) p.dot(r() * 32, r() * 32, '#b9b4a8')
  return p
}
let shirtCloth: MeshStandardMaterial | null = null, suitCloth: MeshStandardMaterial | null = null
const matte = { roughness: 1, metalness: 0 } as const
export const shirting = () => shirtCloth ??= new MeshStandardMaterial({ ...matte, map: shirtSheet().texture(true), side: DoubleSide })
export const suiting = () => suitCloth ??= new MeshStandardMaterial({ ...matte, map: suitSheet().texture(true), side: DoubleSide, flatShading: true })

/** Whatever somebody is covered in: paint, unless they have the sky on, and gloves if they are in a space suit. Goes inside a mesh. */
export function Skin({ outfit, part, color, glow = 0, metalness = 0, roughness = 1, wounds, trickles, spread }: { /** Somewhere for it to soak through from, on anything that is only paint */ wounds?: Wounds; trickles?: number; spread?: number; outfit?: Outfit; /** `cloth` is whatever they are wearing over it */ part?: 'hand' | 'cloth'; color: string; glow?: number; metalness?: number; roughness?: number }) {
  if (outfit === 'galaxy') return <primitive object={galaxy()} attach="material" />
  if (outfit === 'rot') return <RotSkin color={color} glow={glow} />
  if (part === 'cloth' && (outfit === 'raincoat' || outfit === 'dragonoutfit')) return <primitive object={outfit === 'raincoat' ? raining() : dragonhide()} attach="material" />
  if (part === 'hand' && outfit === 'dragonoutfit') return <primitive object={dragonhide()} attach="material" />
  if (part && outfit === 'astronaut') return <primitive object={part === 'cloth' ? suiting() : gloves()} attach="material" />
  if (part === 'cloth' && outfit === 'hawaiian') return <primitive object={shirting()} attach="material" />
  if (wounds) return <BloodySkin color={color} wounds={wounds} trickles={trickles} spread={spread} metalness={metalness} roughness={roughness} glow={glow} />
  return <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} emissive={color} emissiveIntensity={glow} />
}
let gloveCloth: MeshStandardMaterial | null = null
const gloves = () => gloveCloth ??= new MeshStandardMaterial({ ...matte, color: '#b9bcc4', flatShading: true })
export const Glove = ({ outfit, color }: { outfit?: Outfit; color: string }) => <Skin outfit={outfit} part="hand" color={color} />

/** Goes round an arm that is one metre long and stretched to fit. Short on a shirt, all the way down in a suit. */
export function LimbWear({ outfit, part, top, bottom }: { outfit?: Outfit; part: 'upper' | 'fore'; top: number; bottom: number }) {
  if (outfit === 'raincoat' || outfit === 'dragonoutfit') return <SkyLimb outfit={outfit} top={top} bottom={bottom} />
  if (outfit === 'waitersuit') return <WaiterLimb part={part} top={top} bottom={bottom} />
  if (outfit === 'astronaut') return <mesh raycast={nothing}><cylinderGeometry args={[top * 1.42, bottom * 1.42, 0.98, 9]} /><primitive object={suiting()} attach="material" />{[-0.3, 0.05, 0.36].map(y => <mesh key={y} position={[0, y, 0]} raycast={nothing}><cylinderGeometry args={[top * 1.56, top * 1.56, 0.12, 9]} /><primitive object={suiting()} attach="material" /></mesh>)}</mesh>
  return outfit === 'hawaiian' && part === 'upper' ? <mesh raycast={nothing}><cylinderGeometry args={[top * 1.36, bottom * 1.3, 1.02, 10]} /><primitive object={shirting()} attach="material" /></mesh> : null
}
export type Sleeved = 'hawaiian' | 'astronaut' | 'raincoat' | 'dragonoutfit'
export const isSleeved = (outfit: Outfit | undefined): outfit is Sleeved => outfit === 'hawaiian' || outfit === 'astronaut' || outfit === 'raincoat' || outfit === 'dragonoutfit'
/** One arm of any of them, hung on the avatar's own moving arm. `side` is -1 or 1. */
export function Sleeve({ outfit, side, short = false }: { outfit: Sleeved; side: number; /** Only as far as the elbow */ short?: boolean }) {
  if (outfit === 'raincoat' || outfit === 'dragonoutfit') return <SkySleeve outfit={outfit} side={side} short={short} />
  if (outfit === 'hawaiian') return <group>
    <mesh raycast={nothing}><sphereGeometry args={[0.176, 10, 8]} /><primitive object={shirting()} attach="material" /></mesh>
    <mesh position={[side * 0.026, -0.17, 0]} raycast={nothing}><cylinderGeometry args={[0.17, 0.205, 0.32, 12, 1, true]} /><primitive object={shirting()} attach="material" /></mesh>
  </group>
  return <group>
    <mesh raycast={nothing}><sphereGeometry args={[0.2, 9, 7]} /><primitive object={suiting()} attach="material" /></mesh>
    {(short ? [-0.12, -0.27] : [-0.13, -0.29, -0.45, -0.6, -0.72]).map((y, i) => <mesh key={y} position={[side * 0.036, y, 0]} raycast={nothing}><cylinderGeometry args={[0.18 - i * 0.005, 0.165 - i * 0.005, 0.17, 9]} /><primitive object={suiting()} attach="material" /></mesh>)}
    {!short && <mesh position={[side * 0.04, -0.8, 0]} raycast={nothing}><cylinderGeometry args={[0.155, 0.155, 0.045, 9]} /><meshStandardMaterial {...matte} color="#d8482e" flatShading /></mesh>}
    <mesh position={[side * 0.036, -0.2, 0]} raycast={nothing}><cylinderGeometry args={[0.186, 0.184, 0.035, 9]} /><meshStandardMaterial {...matte} color="#d8482e" flatShading /></mesh>
  </group>
}

// ---- On the body ---------------------------------------------------------------------------------
export function HawaiianShirt() {
  return <group>
    <mesh castShadow raycast={nothing} geometry={shape('aloha', () => cloth(0.07, FULL - 0.07, 0.24, 1.28, (_, y) => 0.034 + Math.max(0, 0.6 - y) * 0.13, 96, 26))} material={shirting()} dispose={null} />
    {/* Done up wrong, over whatever is under it */}
    <mesh raycast={nothing} geometry={shape('aloha-front', () => cloth(-0.1, 0.12, 0.24, 1.08, (_, y) => 0.042 + Math.max(0, 0.6 - y) * 0.13, 6, 22))} material={shirting()} dispose={null} />
    {[-1, 1].map(side => <mesh key={side} raycast={nothing} geometry={shape(`aloha-collar${side}`, () => cloth(side * 0.42 - 0.3, side * 0.42 + 0.3, 1.09, 1.33, (angle, y) => 0.06 + (1.33 - y) * 0.16 - Math.abs(Math.abs(angle) - 0.42) * 0.05, 8, 6))} dispose={null}><meshStandardMaterial {...matte} color="#0c7c6c" side={DoubleSide} flatShading /></mesh>)}
    <mesh raycast={nothing} geometry={shape('aloha-neck', () => cloth(0.6, FULL - 0.6, 1.23, 1.38, (_, y) => 0.05 + (1.38 - y) * 0.12 + Math.max(0, y - 1.28) * 0.9, 24, 3))} dispose={null}><meshStandardMaterial {...matte} color="#0c7c6c" side={DoubleSide} flatShading /></mesh>
    {[0.38, 0.54, 0.7, 0.86, 1.0].map(y => <mesh key={y} raycast={nothing} position={[0.045, y, Math.cos(0.09) * bodyReach(0.09, y) + 0.05 + Math.max(0, 0.6 - y) * 0.13]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.02, 0.02, 0.014, 6]} /><meshStandardMaterial {...matte} color="#f6e8c8" flatShading /></mesh>)}
  </group>
}
const BUTTONS: readonly (readonly [number, number, string])[] = [[-0.09, 0.05, '#d8482e'], [-0.03, 0.05, '#2f7fc8'], [0.03, 0.05, '#e0b02c'], [-0.09, -0.01, '#3f9a58'], [-0.03, -0.01, '#d8dadf']]
/** Everything but the helmet, which has to go with a head */
export function SpaceSuit() {
  const white = suiting()
  return <group>
    <mesh castShadow raycast={nothing} geometry={shape('suit', () => cloth(0, FULL, 0.12, 1.36, (_, y) => 0.075 + 0.045 * Math.sin((y - 0.12) / 1.24 * Math.PI) + (Math.floor(y * 9) % 2 ? 0.012 : 0), 20, 14))} material={white} dispose={null} />
    {/* It is open at the bottom, and so is he */}
    <mesh position={[0, 0.16, 0]} scale={[1, 1, 0.84]} raycast={nothing}><cylinderGeometry args={[0.46, 0.4, 0.09, 14]} /><meshStandardMaterial {...matte} color="#8d929c" flatShading /></mesh>
    <mesh position={[0, 0.47, 0]} scale={[1, 1, 0.88]} raycast={nothing}><cylinderGeometry args={[0.52, 0.52, 0.05, 16]} /><meshStandardMaterial {...matte} color="#d8482e" flatShading /></mesh>
    {/* The ring a helmet locks into */}
    <mesh position={[0, 1.4, 0]} raycast={nothing}><cylinderGeometry args={[0.36, 0.4, 0.1, 14]} /><meshStandardMaterial {...matte} color="#a4a9b4" flatShading /></mesh>
    {/* The box on the front, with all the buttons nobody was shown how to use */}
    <group position={[0, 0.85, 0.54]} rotation={[-0.06, 0, 0]}>
      <mesh castShadow raycast={nothing}><boxGeometry args={[0.32, 0.23, 0.12]} /><meshStandardMaterial {...matte} color="#c6c9d0" flatShading /></mesh>
      {BUTTONS.map(([x, y, ink]) => <mesh key={`${x}${y}`} position={[x, y, 0.066]} raycast={nothing}><boxGeometry args={[0.038, 0.034, 0.02]} /><meshStandardMaterial {...matte} color={ink} flatShading /></mesh>)}
      <mesh position={[0.095, 0.02, 0.064]} raycast={nothing}><boxGeometry args={[0.08, 0.1, 0.012]} /><meshBasicMaterial color="#1d3a34" /></mesh><mesh position={[0.095, 0.02, 0.071]} raycast={nothing}><planeGeometry args={[0.056, 0.012]} /><meshBasicMaterial color="#5fe0a0" /></mesh>
      <mesh position={[0, -0.07, 0.064]} raycast={nothing}><boxGeometry args={[0.24, 0.03, 0.01]} /><meshStandardMaterial {...matte} color="#4a4e58" /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.19, -0.05, -0.04]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><torusGeometry args={[0.07, 0.022, 5, 9]} /><meshStandardMaterial {...matte} color={s > 0 ? '#2f7fc8' : '#d8482e'} flatShading /></mesh>)}
    </group>
    {/* And the air, on the back */}
    <group position={[0, 0.84, -0.5]}>
      <mesh castShadow raycast={nothing}><boxGeometry args={[0.6, 0.76, 0.26]} /><primitive object={white} attach="material" /></mesh>
      <mesh position={[0, 0.41, 0]} raycast={nothing}><boxGeometry args={[0.52, 0.07, 0.2]} /><meshStandardMaterial {...matte} color="#8d929c" /></mesh>
      <mesh position={[0, 0.12, -0.134]} raycast={nothing}><boxGeometry args={[0.34, 0.2, 0.02]} /><meshStandardMaterial {...matte} color="#a4a9b4" /></mesh>
      <mesh position={[0, -0.2, -0.134]} raycast={nothing}><boxGeometry args={[0.44, 0.05, 0.02]} /><meshStandardMaterial {...matte} color="#d8482e" /></mesh>
    </group>
  </group>
}

// ---- On the head. The origin is the top of it, a ball 0.48 in radius, and the face looks along +Z ------
let bowl: SphereGeometry | null = null
/** Glass, or something you can see through, which was close enough */
export function Helmet() {
  const glass = useMemo(() => bowl ??= new SphereGeometry(0.66, 14, 11), [])
  return <group position={[0, -0.44, 0]}>
    <mesh geometry={glass} dispose={null} raycast={nothing} renderOrder={6}><meshBasicMaterial color="#a8d4ee" transparent opacity={0.13} depthWrite={false} /></mesh>
    <mesh geometry={glass} dispose={null} raycast={nothing} renderOrder={5}><meshBasicMaterial color="#5a86a8" transparent opacity={0.2} depthWrite={false} side={BackSide} /></mesh>
    {/* Where the light would be, painted on */}
    {([[-0.55, 0.62, 0.2, 0.05], [-0.4, 0.46, 0.07, 0.045], [0.72, -0.2, 0.05, 0.12]] as const).map(([a, y, w, h]) => <group key={a} rotation={[0, a, 0]}><mesh position={[0, y * 0.62, Math.sqrt(0.672 ** 2 - (y * 0.62) ** 2)]} rotation={[-Math.asin(y * 0.62 / 0.672), 0, 0.5]} raycast={nothing} renderOrder={7}><planeGeometry args={[w, h]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.5} depthWrite={false} side={DoubleSide} /></mesh></group>)}
    <mesh position={[0, -0.54, 0]} raycast={nothing}><cylinderGeometry args={[0.43, 0.47, 0.13, 14, 1, true]} /><meshStandardMaterial {...matte} color="#d6d8de" side={DoubleSide} flatShading /></mesh>
    <mesh position={[0, -0.46, 0]} raycast={nothing}><cylinderGeometry args={[0.49, 0.49, 0.035, 14, 1, true]} /><meshStandardMaterial {...matte} color="#d8482e" side={DoubleSide} flatShading /></mesh>
    {[-1, 1].map(s => <mesh key={s} position={[s * 0.64, -0.02, 0]} rotation={[0, 0, Math.PI / 2]} raycast={nothing}><cylinderGeometry args={[0.13, 0.15, 0.08, 9]} /><meshStandardMaterial {...matte} color="#c6c9d0" flatShading /></mesh>)}
  </group>
}
let lens: ReturnType<Pix['texture']> | null = null
/** Black going to pink, in as many steps as there were colours for */
const lenses = () => lens ??= (() => { const p = new Pix(16, 12), rows = ['#0d0a14', '#120c1c', '#1a1028', '#241434', '#341a44', '#4a2050', '#642658', '#862e5c', '#a83c5e', '#c8525e', '#e0705c', '#ee9460']; rows.forEach((ink, y) => p.rect(0, y, 16, 1, ink)); p.line(3, 1, 1, 5, '#6a5a8a').line(6, 1, 3, 7, '#4a3c66'); return p.texture() })()
export function Sunglasses() {
  return <group position={[0, -0.39, 0]}>
    {[-1, 1].map(s => <group key={s} position={[s * 0.163, 0, 0.482]} rotation={[-0.06, s * 0.3, 0]}>
      <mesh castShadow raycast={nothing} geometry={shape('shades', () => { const g = cloth(-1, 1, 0, 1, 0, 1, 1); g.setAttribute('position', g.getAttribute('position').clone()); const at = g.getAttribute('position'), uv = g.getAttribute('uv'); ([[-0.125, -0.11], [0.125, -0.11], [-0.15, 0.105], [0.15, 0.105]] as const).forEach(([x, y], i) => { at.setXYZ(i, x, y, 0.024); uv.setXY(i, i % 2, i >> 1) }); g.computeVertexNormals(); return g })} dispose={null}><meshBasicMaterial map={lenses()} side={DoubleSide} /></mesh>
      {/* Thick black plastic, on all four sides of it */}
      {([[0, 0.12, 0.34, 0.052], [0, -0.122, 0.27, 0.034]] as const).map(([x, y, w, h]) => <mesh key={y} position={[x, y, 0.012]} raycast={nothing}><boxGeometry args={[w, h, 0.05]} /><meshStandardMaterial {...matte} color="#17151c" /></mesh>)}
      {[-1, 1].map(e => <mesh key={e} position={[e * 0.149, 0, 0.012]} rotation={[0, 0, e * -0.115]} raycast={nothing}><boxGeometry args={[0.034, 0.25, 0.05]} /><meshStandardMaterial {...matte} color="#17151c" /></mesh>)}
    </group>)}
    <mesh position={[0, 0.045, 0.524]} raycast={nothing}><boxGeometry args={[0.07, 0.045, 0.045]} /><meshStandardMaterial {...matte} color="#17151c" /></mesh>
    {/* Over the ears he has not got */}
    {[-1, 1].map(s => ([[0.31, 0.1, 0.46, 0.468, 0.1, 0.17], [0.468, 0.1, 0.18, 0.5, 0.06, -0.1]] as const).map(([x, y, z, a, b, c], i) => <mesh key={`${s}${i}`} position={[s * (x + a) / 2, (y + b) / 2, (z + c) / 2]} rotation={[Math.atan2(y - b, z - c) * -1, s * Math.atan2(x - a, z - c), 0]} raycast={nothing}><boxGeometry args={[0.032, 0.05, Math.hypot(x - a, z - c) + 0.02]} /><meshStandardMaterial {...matte} color="#17151c" /></mesh>))}
  </group>
}
let patch: ReturnType<Pix['texture']> | null = null, felt: ReturnType<Pix['texture']> | null = null
const patches = () => patch ??= new Pix(32, 24, '#e8dcb8').frame(0, 0, 32, 24, '#a8342a').frame(2, 2, 28, 20, '#c8b88c').text(16, 4, 'LAST', '#a8342a', 1, true).text(16, 13, '25C', '#2a4a6a', 1, true).texture()
const felting = () => felt ??= (() => { const p = new Pix(32, 32, '#ffffff'), r = dice(87); for (let x = 0; x < 32; x += 4) p.rect(x, 0, 1, 32, '#d8d4ce'); for (let i = 0; i < 120; i++) p.dot(r() * 32, r() * 32, r() < 0.6 ? '#ebe7e0' : '#cfc9c0'); return p.texture(true) })()
/** Free with ten dollars' worth of tokens, in 1983. Been through the wash a good many times since. */
export function VintageCap() {
  const RED = '#a8483c', CREAM = '#e6dcc4', MUSTARD = '#c8963c'
  return <group position={[0, -0.46, 0]} rotation={[-0.12, 0, 0]}>
    {/* Eight panels, and the two at the front are a different colour */}
    {Array.from({ length: 8 }, (_, i) => <mesh key={i} castShadow raycast={nothing} rotation={[0, i * Math.PI / 4 + Math.PI / 8, 0]} geometry={shape('cap-panel', () => new SphereGeometry(0.515, 2, 6, Math.PI * 3 / 8, Math.PI / 4, 0, 1.24).scale(1, 1.06, 1))} dispose={null}><meshStandardMaterial {...matte} map={felting()} color={i === 0 || i === 7 ? CREAM : RED} side={DoubleSide} flatShading /></mesh>)}
    <mesh position={[0, 0.55, 0]} raycast={nothing}><cylinderGeometry args={[0.03, 0.04, 0.03, 6]} /><meshStandardMaterial {...matte} color={MUSTARD} flatShading /></mesh>
    <mesh position={[0, 0.176, 0]} raycast={nothing}><cylinderGeometry args={[0.5, 0.507, 0.05, 18, 1, true]} /><meshStandardMaterial {...matte} color={MUSTARD} side={DoubleSide} flatShading /></mesh>
    {/* The peak, bent down at both sides by somebody who thought about it */}
    <mesh castShadow raycast={nothing} geometry={shape('cap-peak', () => { const g = cloth(-0.8, 0.8, 0, 1, 0, 10, 3), at = g.getAttribute('position'); for (let i = 0; i < at.count; i++) { const col = i % 11, k = Math.floor(i / 11) / 3, a = (col / 10 - 0.5) * 1.66, r = 0.49 + k * 0.4 * Math.max(0, Math.cos(a * 1.86)) ** 0.42; at.setXYZ(i, Math.sin(a) * r, 0.175 - k * 0.05 - Math.sin(a) ** 2 * (0.03 + k * 0.06), Math.cos(a) * r) } g.computeVertexNormals(); return g })} dispose={null}><meshStandardMaterial {...matte} color={MUSTARD} side={DoubleSide} flatShading /></mesh>
    <mesh position={[0, 0.335, 0.425]} rotation={[-0.62, 0, 0]} raycast={nothing}><planeGeometry args={[0.24, 0.18]} /><meshStandardMaterial {...matte} map={patches()} side={DoubleSide} /></mesh>
  </group>
}
