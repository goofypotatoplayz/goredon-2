import { useEffect, useMemo, useRef, type ReactNode, type Ref } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, EquirectangularReflectionMapping, ExtrudeGeometry, type Group, LatheGeometry, type Mesh, MeshStandardMaterial, Path, ShaderMaterial, Shape, SRGBColorSpace, Vector2 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { shape } from '@/lib/cloth'
import { GAME, THEME } from '@/lib/theme'
import { FONTS, Text } from './GameText'

/**
 * THE WATCH, as an object: something issued to people who were not expected to bring it back. Its face is in X and Y, its strap goes round an
 * arm that runs along Y, and nothing in here can be pressed. What can is worked out where it always was, in routes/index.tsx, off the same numbers.
 */
const nothing = () => {}, SCREEN = { w: 0.204, h: 0.124 } as const, GOLD = '#f2b92e'
let room: CanvasTexture | null = null
/** One long window and one lamp, for metal to be metal about */
const shine = () => { if (room) return room; const c = document.createElement('canvas'); c.width = 128; c.height = 64; const pen = c.getContext('2d')!, g = pen.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#dfe9ec'); g.addColorStop(0.42, '#6f7a7e'); g.addColorStop(0.55, '#23282a'); g.addColorStop(1, '#4a443a'); pen.fillStyle = g; pen.fillRect(0, 0, 128, 64); pen.fillStyle = '#ffffff'; pen.fillRect(18, 8, 30, 11); pen.fillStyle = '#ffd9a0'; pen.fillRect(86, 14, 9, 9); room = new CanvasTexture(c); room.colorSpace = SRGBColorSpace; room.mapping = EquirectangularReflectionMapping; return room }
const rounded = <T extends Shape | Path>(path: T, w: number, h: number, r: number): T => { const x = w / 2, y = h / 2; path.moveTo(-x + r, -y); path.lineTo(x - r, -y); path.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false); path.lineTo(x, y - r); path.absarc(x - r, y - r, r, 0, Math.PI / 2, false); path.lineTo(-x + r, y); path.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false); path.lineTo(-x, -y + r); path.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false); return path }
/** What goes round the glass */
const bezel = () => { const outline = rounded(new Shape(), 0.252, 0.172, 0.026); outline.holes.push(rounded(new Path(), SCREEN.w, SCREEN.h, 0.012)); return new ExtrudeGeometry(outline, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 4, curveSegments: 10 }) }
/** Rubber, with ribs in it so that it does not go round when it is wet */
const strap = () => { const at: Vector2[] = [], HALF = 0.072; for (let i = 0; i <= 28; i++) { const y = -HALF + i / 28 * HALF * 2, edge = Math.min(1, (HALF - Math.abs(y)) / 0.008); at.push(new Vector2(0.084 + 0.008 * Math.sqrt(edge) + (i % 4 < 2 ? 0.0018 : 0), y)) } return new LatheGeometry(at, 44) }

/** The glass: a trace that jumps like a heart, lines across it, and a dark edge. Shared by the watch and by what it throws up in the air. */
const GLASS = /* glsl */`
  varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`
const TRACE = /* glsl */`
  uniform float uTime; uniform float uBeat; uniform vec3 uInk; uniform vec3 uDim; varying vec2 vUv;
  float heart( float x ) { float p = fract( x ); return exp( - pow( ( p - 0.30 ) / 0.030, 2.0 ) ) * 0.16 - exp( - pow( ( p - 0.415 ) / 0.012, 2.0 ) ) * 0.22 + exp( - pow( ( p - 0.45 ) / 0.013, 2.0 ) ) - exp( - pow( ( p - 0.49 ) / 0.014, 2.0 ) ) * 0.34 + exp( - pow( ( p - 0.66 ) / 0.045, 2.0 ) ) * 0.22; }
  void main() {
    float at = 0.70, tall = 0.115, sweep = fract( uTime * uBeat * 0.33 ), x = vUv.x, behind = fract( sweep - x ), y = at + heart( x * 3.0 ) * tall, thick = fwidth( vUv.y ) * 1.1 + 0.006;
    float slope = abs( dFdx( y ) ) / max( fwidth( vUv.y ), 0.0001 ), line = 1.0 - smoothstep( thick * 0.5, thick, abs( vUv.y - y ) / max( 1.0, slope * 0.7 ) ); line *= smoothstep( 0.0, 0.03, behind ) * exp( - behind * 1.9 ) * smoothstep( 0.03, 0.08, x ) * smoothstep( 0.97, 0.92, x );
    float head = exp( - pow( ( x - sweep ) / 0.012, 2.0 ) - pow( ( vUv.y - ( at + heart( sweep * 3.0 ) * tall ) ) / 0.03, 2.0 ) );
    float rows = 0.88 + 0.12 * sin( vUv.y * 210.0 ), edge = smoothstep( 0.0, 0.14, x ) * smoothstep( 1.0, 0.86, x ) * smoothstep( 0.0, 0.2, vUv.y ) * smoothstep( 1.0, 0.8, vUv.y );
    vec3 c = mix( uDim * 0.18, uDim * 0.62, edge ) * rows + uInk * ( line * 0.85 + head * 1.4 ); gl_FragColor = vec4( c, 1.0 );
    #include <colorspace_fragment>
  }`
const LINES = /* glsl */`
  uniform float uTime; uniform vec3 uInk; varying vec2 vUv;
  void main() { float rows = pow( 0.5 + 0.5 * sin( vUv.y * 340.0 - uTime * 2.4 ), 6.0 ) * 0.05, roll = exp( - pow( ( fract( vUv.y * 0.8 + uTime * 0.13 ) - 0.5 ) / 0.05, 2.0 ) ) * 0.045, side = pow( abs( vUv.x * 2.0 - 1.0 ), 9.0 ) * 0.13 + pow( abs( vUv.y * 2.0 - 1.0 ), 14.0 ) * 0.09; gl_FragColor = vec4( uInk * ( rows + roll + side ), 1.0 );
    #include <colorspace_fragment>
  }`

export function WatchCase({ owner, cutOff, open, dna, level, mic, holdBar }: { owner: boolean; /** No signal, and nothing on it but that */ cutOff: boolean; open: boolean; dna: string; level: number; mic: boolean; /** What fills up while it is being held */ holdBar: Ref<Mesh> }) {
  const ink = cutOff ? THEME.warn : owner ? GOLD : THEME.screen, dim = cutOff ? THEME.warnDim : owner ? '#4a340a' : THEME.screenDim, bulb = useRef<Mesh>(null)
  const { body, trim, rubber } = useMemo(() => ({
    body: new MeshStandardMaterial(owner ? { color: '#d99a22', metalness: 0.95, roughness: 0.24, envMap: shine(), envMapIntensity: 1.3, emissive: '#5a3200', emissiveIntensity: 0.25 } : { color: '#4b5256', metalness: 0.88, roughness: 0.36, envMap: shine(), envMapIntensity: 0.95 }),
    trim: new MeshStandardMaterial(owner ? { color: '#ffc23a', metalness: 1, roughness: 0.17, envMap: shine(), envMapIntensity: 1.25, emissive: '#7a4a00', emissiveIntensity: 0.25 } : { color: '#aeb7ba', metalness: 0.95, roughness: 0.2, envMap: shine(), envMapIntensity: 1.25 }),
    rubber: new MeshStandardMaterial({ color: owner ? '#3a0a14' : '#1b1c1a', roughness: 0.82 }),
  }), [owner])
  const glass = useMemo(() => new ShaderMaterial({ vertexShader: GLASS, fragmentShader: TRACE, uniforms: { uTime: { value: 0 }, uBeat: { value: 1 }, uInk: { value: new Color(ink) }, uDim: { value: new Color(dim) } } }), [ink, dim])
  useEffect(() => () => { body.dispose(); trim.dispose(); rubber.dispose() }, [body, trim, rubber]); useEffect(() => () => glass.dispose(), [glass])
  useFrame(({ clock }) => { const t = clock.elapsedTime; glass.uniforms.uTime.value = t; glass.uniforms.uBeat.value = cutOff ? 2.1 : 1; if (bulb.current) bulb.current.scale.setScalar(cutOff ? t * 3 % 1 < 0.5 ? 1 : 0.001 : 1) })
  return <group name="watch-case">
    <mesh position={[0, 0, -0.1]} geometry={shape('watch-strap', strap)} material={rubber} castShadow raycast={nothing} dispose={null} />
    {/* What the strap is pinned to, on either side */}
    {[-1, 1].map(side => <group key={side} position={[side * 0.108, 0, -0.024]} rotation={[0, side * 0.62, 0]}><mesh geometry={shape('watch-lug', () => new RoundedBoxGeometry(0.056, 0.116, 0.024, 3, 0.008))} material={body} castShadow raycast={nothing} dispose={null} />{[-0.045, 0.045].map(y => <mesh key={y} position={[side * 0.012, y, 0.013]} rotation={[Math.PI / 2, 0, 0]} material={trim} raycast={nothing}><cylinderGeometry args={[0.0062, 0.0062, 0.003, 14]} /></mesh>)}</group>)}
    <mesh position={[0, 0, 0.008]} geometry={shape('watch-body', () => new RoundedBoxGeometry(0.262, 0.182, 0.056, 5, 0.022))} material={body} castShadow raycast={nothing} dispose={null} />
    <mesh position={[0, 0, 0.036]} geometry={shape('watch-bezel', bezel)} material={trim} castShadow raycast={nothing} dispose={null} />
    {[-1, 1].flatMap(x => [-1, 1].map(y => <group key={`${x}${y}`} position={[x * 0.1115, y * 0.0725, 0.055]} rotation={[0, 0, x * 0.7 + y * 0.4]}><mesh rotation={[Math.PI / 2, 0, 0]} material={body} raycast={nothing}><cylinderGeometry args={[0.0052, 0.0052, 0.003, 14]} /></mesh><mesh position={[0, 0, 0.0016]} raycast={nothing}><planeGeometry args={[0.0082, 0.0014]} /><meshBasicMaterial color="#101312" /></mesh></group>))}
    {/* A crown to wind and two things to press, none of which do anything. Guards round the crown, in case it ever did. */}
    <group position={[0.139, 0.012, 0.006]} rotation={[0, 0, Math.PI / 2]}><mesh material={trim} castShadow raycast={nothing}><cylinderGeometry args={[0.018, 0.018, 0.022, 28]} /></mesh>{Array.from({ length: 14 }, (_, i) => <mesh key={i} rotation={[0, i / 14 * Math.PI * 2, 0]} material={body} raycast={nothing}><boxGeometry args={[0.0385, 0.018, 0.0024]} /></mesh>)}</group>
    {[0.052, -0.036].map(y => <mesh key={y} position={[0.133, y, 0.006]} material={body} castShadow raycast={nothing}><boxGeometry args={[0.014, 0.022, 0.026]} /></mesh>)}
    <mesh position={[-0.133, 0.03, 0.006]} rotation={[0, 0, Math.PI / 2]} raycast={nothing}><cylinderGeometry args={[0.007, 0.009, 0.01, 16]} /><meshStandardMaterial color="#e0b13a" metalness={0.8} roughness={0.35} /></mesh>

    <mesh position={[0, 0, 0.045]} material={glass} raycast={nothing}><planeGeometry args={[SCREEN.w, SCREEN.h]} /></mesh>
    {cutOff ? <><Text raycast={nothing} position={[0, 0.002, 0.05]} fontSize={0.026} font={FONTS.stencil} color={THEME.warn} anchorX="center" anchorY="middle">NO INTERNET</Text><Text raycast={nothing} position={[0, -0.032, 0.05]} fontSize={0.013} color={THEME.quiet} anchorX="center" anchorY="middle">SEARCHING. DO NOT WAIT UP.</Text></> : <>
      <Text raycast={nothing} position={[-0.09, 0.05, 0.049]} fontSize={0.0125} font={FONTS.stencil} color={ink} anchorX="left" anchorY="middle">{owner ? 'OWNER' : GAME}</Text>
      <Text raycast={nothing} position={[0.076, 0.05, 0.049]} fontSize={0.0095} color={ink} anchorX="right" anchorY="middle">{open ? 'TAP TO CLOSE' : 'HOLD 2s'}</Text>
      <mesh position={[0, -0.012, 0.0475]} raycast={nothing}><planeGeometry args={[0.174, 0.045]} /><meshBasicMaterial color={ink} /></mesh>
      <mesh position={[0, -0.012, 0.048]} raycast={nothing}><planeGeometry args={[0.17, 0.041]} /><meshBasicMaterial color={dim} /></mesh>
      <mesh ref={holdBar} position={[0, -0.012, 0.0488]} visible={false} raycast={nothing}><planeGeometry args={[0.17, 0.041]} /><meshBasicMaterial color={ink} /></mesh>
      <Text raycast={nothing} position={[0, -0.012, 0.05]} fontSize={0.022} color={THEME.text} anchorX="center" anchorY="middle">SETTINGS</Text>
      <Text raycast={nothing} position={[-0.09, -0.048, 0.049]} fontSize={0.0115} color={THEME.text} anchorX="left" anchorY="middle">{`LEVEL ${level}`}</Text>
      <Text raycast={nothing} position={[0.09, -0.048, 0.049]} fontSize={0.0115} color={ink} anchorX="right" anchorY="middle">{dna}</Text>
    </>}
    <mesh ref={bulb} position={[0.087, 0.05, 0.049]} raycast={nothing}><circleGeometry args={[0.0038, 16]} /><meshBasicMaterial color={cutOff ? THEME.warn : mic ? '#6dffa0' : '#41504f'} toneMapped={false} /></mesh>
    {/* The light off a window that is not there */}
    <mesh position={[-0.02, 0.012, 0.054]} rotation={[0, 0, -0.5]} raycast={nothing}><planeGeometry args={[0.018, 0.112]} /><meshBasicMaterial color="#cfe6ea" transparent opacity={0.055} blending={AdditiveBlending} depthWrite={false} /></mesh>
  </group>
}

/** Four corners and a frame, thin enough to have been drawn by a light */
const frame = (w: number, h: number) => () => { const at: number[] = [], index: number[] = [], bar = (x0: number, y0: number, x1: number, y1: number) => { const n = at.length / 3; at.push(x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0); index.push(n, n + 1, n + 2, n, n + 2, n + 3) }, x = w / 2, y = h / 2, thin = 0.0022, fat = 0.0085, long = 0.062
  bar(-x, y - thin, x, y); bar(-x, -y, x, -y + thin); bar(-x, -y, -x + thin, y); bar(x - thin, -y, x, y)
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const cx = sx * x, cy = sy * y; bar(Math.min(cx, cx - sx * long), Math.min(cy, cy - sy * fat), Math.max(cx, cx - sx * long), Math.max(cy, cy - sy * fat)); bar(Math.min(cx, cx - sx * fat), Math.min(cy, cy - sy * long), Math.max(cx, cx - sx * fat), Math.max(cy, cy - sy * long)) }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); return g }
/** What it throws up in the air, round whatever is on the page. Comes up out of the watch, and goes back in. */
export function WatchHologram({ owner, warn, children }: { owner: boolean; /** Something did not go through */ warn: boolean; children: ReactNode }) {
  const root = useRef<Group>(null), born = useRef(-1), ink = warn ? THEME.warn : owner ? GOLD : THEME.screen, lines = useMemo(() => new ShaderMaterial({ vertexShader: GLASS, fragmentShader: LINES, uniforms: { uTime: { value: 0 }, uInk: { value: new Color(ink) } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }), [ink])
  useEffect(() => () => lines.dispose(), [lines])
  useFrame(({ clock }) => { const t = clock.elapsedTime; if (born.current < 0) born.current = t; const k = Math.min(1, (t - born.current) / 0.24), out = 1 - (1 - k) ** 3; lines.uniforms.uTime.value = t
    // Only ever what is drawn. Where a finger has to be stays where it is.
    if (root.current) { root.current.scale.set(0.35 + 0.65 * out, Math.max(0.01, out) * (1 + Math.sin(t * 17) * 0.0015), 1); root.current.position.x = Math.sin(t * 3.1) * 0.0015 } })
  return <group ref={root} scale={[0.35, 0.01, 1]}>
    {children}
    <mesh position={[0, 0.28, 0.0035]} geometry={shape('watch-frame', frame(0.638, 0.536))} raycast={nothing} dispose={null}><meshBasicMaterial color={ink} side={DoubleSide} /></mesh>
    <mesh position={[0, 0.28, 0.03]} material={lines} raycast={nothing} renderOrder={3}><planeGeometry args={[0.63, 0.528]} /></mesh>
  </group>
}
