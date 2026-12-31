import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, BackSide, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import { Cutter } from '@/lib/arcadeKit'
import { burst } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { dice } from '@/lib/cargoTextures'
import { from, playFarBoomSound, playSirenSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { breath, readyClouds } from '@/lib/mallLook'
import { shellsBetween } from '@/lib/warzone'
import { YARD_REPEATS, type YardSkin } from '@/lib/yard'
import { nothing } from './MallParts'

/** Which way the last thing to go off was, and how much of the light from it is left */
const lit = { uGlow: { value: 0 }, uWhere: { value: new Vector3(1, 0, 0) } }
const out = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
/** The last of the sun, a good deal of smoke, and something burning all the way round the bottom of it */
function Dome() {
  const material = useMemo(() => { readyClouds(); return new ShaderMaterial({ side: BackSide, depthWrite: false, fog: false, uniforms: { ...lit, uTime: breath.time, uCloud: breath.cloud },
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`uniform float uTime, uGlow; uniform vec3 uWhere; uniform sampler2D uCloud; varying vec3 vWay;
      void main() { vec3 way = normalize( vWay ); float up = max( way.y, 0.0 ), sun = max( 0.0, dot( normalize( way.xz ), normalize( vec2( -0.62, -0.66 ) ) ) );
        vec3 sky = mix( mix( vec3( 0.3, 0.155, 0.1 ), vec3( 1.0, 0.4, 0.11 ), pow( sun, 2.6 ) ), vec3( 0.062, 0.058, 0.092 ), smoothstep( 0.0, 0.62, up ) );
        vec2 at = way.xz / ( up + 0.22 ); float cloud = texture2D( uCloud, at * 0.11 + uTime * vec2( 0.0016, 0.0009 ) ).r * 0.65 + texture2D( uCloud, at * 0.31 - uTime * 0.0024 ).r * 0.35;
        sky = mix( sky, mix( vec3( 0.085, 0.062, 0.062 ), vec3( 0.5, 0.19, 0.075 ), pow( sun, 2.0 ) * ( 1.0 - up ) ), smoothstep( 0.42, 0.72, cloud ) * 0.85 );
        float around = atan( way.x, way.z ), fire = 0.5 + 0.5 * sin( around * 7.0 ) * sin( around * 3.0 + 1.0 ); sky += vec3( 0.72, 0.24, 0.045 ) * fire * exp( - up * 16.0 ) * ( 0.75 + 0.25 * sin( uTime * 5.0 + around * 9.0 ) );
        sky += vec3( 1.2, 0.75, 0.4 ) * uGlow * pow( max( 0.0, dot( way, uWhere ) ), 6.0 ) * ( 0.4 + cloud ); sky = mix( vec3( 0.044, 0.024, 0.016 ), sky, smoothstep( -0.015, 0.045, way.y ) ); gl_FragColor = vec4( sky, 1.0 ); ${out} }` }) }, [])
  useEffect(() => () => material.dispose(), [material])
  return <mesh material={material} raycast={nothing} frustumCulled={false} renderOrder={-30}><sphereGeometry args={[10, 32, 20]} /></mesh>
}
/** What is left of the town, over the top of the bank */
function Skyline({ half }: { half: readonly [number, number] }) {
  const shape = useMemo(() => {
    const pen = new Cutter<YardSkin>(YARD_REPEATS), r = dice(211)
    for (let i = 0; i < 64; i++) { const a = (i + r() * 0.8) / 64 * Math.PI * 2, far = 24 + r() * 34, x = Math.sin(a) * (half[0] + far), z = Math.cos(a) * (half[1] + far), w = 4 + r() * 8, h = 5 + r() * 13, dark = ['#2f2623', '#3a2d28', '#28201f'][i % 3]; pen.stand(x, 0, z, a); if (i % 5 === 3) { pen.rod('flat', [0, 0, 0], [0, h * 1.3, 0], 1.1, dark, 7, 0.75); continue } pen.box('flat', [w, h, 4], [0, h / 2, 0], dark); for (let k = 0; k < 4; k++) pen.box('flat', [w * (0.12 + r() * 0.16), r() * 5, 3.6], [(k / 3 - 0.5) * w * 0.8, h + 0.5, 0], dark, [0, 0, (r() - 0.5) * 0.3]); for (let k = 0; k < 5; k++) if (r() < 0.4) pen.box('flat', [0.7, 1.1, 0.1], [(r() - 0.5) * w * 0.8, h * (0.35 + r() * 0.55), -2.05], r() < 0.6 ? '#7a3512' : '#3a1c10') }
    return pen.build()[0].shape
  }, [half]), material = useMemo(() => new MeshBasicMaterial({ vertexColors: true }), [])
  useEffect(() => () => { shape.dispose(); material.dispose() }, [shape, material])
  return <mesh geometry={shape} material={material} raycast={nothing} />
}
/** Lines of light, going up from one side and coming down on the other, in bursts */
function Tracers({ half, many = 54 }: { half: readonly [number, number]; many?: number }) {
  const made = useMemo(() => {
    const flat = new PlaneGeometry(1, 1), shape = new InstancedBufferGeometry(), r = dice(83); shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.instanceCount = many
    const start = new Float32Array(many * 3), goal = new Float32Array(many * 3), when = new Float32Array(many * 2)
    for (let i = 0; i < many; i++) { const gun = Math.floor(i / 6), g = dice(gun * 131 + 7), a = g() * Math.PI * 2, side = [Math.sin(a), Math.cos(a)], off = g() * 40; start.set([side[0] * (half[0] + 24), 3, side[1] * (half[1] + 24)], i * 3); goal.set([-side[0] * (half[0] + 20) + off + (r() - 0.5) * 6, 22 + g() * 46, -side[1] * (half[1] + 20) - off + (r() - 0.5) * 6], i * 3); when.set([gun / (many / 6) + (i % 6) * 0.011, g()], i * 2) }
    shape.setAttribute('aStart', new InstancedBufferAttribute(start, 3)); shape.setAttribute('aGoal', new InstancedBufferAttribute(goal, 3)); shape.setAttribute('aWhen', new InstancedBufferAttribute(when, 2))
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uTime: breath.time }, vertexShader: /* glsl */`attribute vec3 aStart, aGoal; attribute vec2 aWhen; uniform float uTime; varying vec2 vAt; varying float vHue, vOn;
        vec3 fly( float t ) { vec3 p = mix( aStart, aGoal, t ); p.y += sin( t * 2.2 ) * 9.0 * ( 1.0 - t ); return p; }
        void main() { float age = fract( uTime * 0.075 + aWhen.x ) * 11.0; vOn = step( age, 1.0 ); float t = clamp( age, 0.0, 1.0 ); vec4 a = modelViewMatrix * vec4( fly( t ), 1.0 ), b = modelViewMatrix * vec4( fly( min( 1.0, t + 0.035 ) ), 1.0 );
          vec2 along = normalize( b.xy / -b.z - a.xy / -a.z + 1e-5 ), across = vec2( - along.y, along.x ); vec4 p = mix( a, b, position.x + 0.5 ); p.xy += across * position.y * max( 0.16, -p.z * 0.0042 ) * vOn; vAt = position.xy * 2.0; vHue = aWhen.y; gl_Position = projectionMatrix * p; }`,
      fragmentShader: 'varying vec2 vAt; varying float vHue, vOn; void main() { if ( vOn < 0.5 ) discard; float k = ( 1.0 - vAt.y * vAt.y ) * smoothstep( -1.0, 0.7, vAt.x ); gl_FragColor = vec4( ( vHue < 0.5 ? vec3( 2.4, 0.7, 0.2 ) : vec3( 0.7, 2.0, 0.6 ) ) * k, k ); }' })
    return { shape, material }
  }, [half, many])
  useEffect(() => () => { made.shape.dispose(); made.material.dispose() }, [made])
  return <mesh geometry={made.shape} material={made.material} frustumCulled={false} raycast={nothing} renderOrder={4} />
}
export interface Beam { at: readonly [number, number, number]; swing: number; phase: number; tilt: number }
/** Looking for something up there, and never finding it */
function Searchlights({ beams }: { beams: readonly Beam[] }) {
  const LONG = 78, roots = useRef<(Group | null)[]>([]), material = useMemo(() => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uTime: breath.time, uCloud: breath.cloud }, vertexShader: 'varying float vFar, vEdge; varying vec3 vAt; void main() { vFar = uv.y; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vEdge = abs( dot( normalize( normalMatrix * normal ), normalize( p.xyz ) ) ); vAt = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float uTime; uniform sampler2D uCloud; varying float vFar, vEdge; varying vec3 vAt; void main() { float a = vEdge * vEdge * ( 1.0 - vFar ) * ( 0.16 + 0.12 * texture2D( uCloud, vAt.xy * 0.03 + uTime * 0.02 ).r ); gl_FragColor = vec4( vec3( 0.95, 0.98, 1.0 ) * a, a ); }' }), [])
  useEffect(() => () => material.dispose(), [material])
  useFrame(({ clock }) => { const t = clock.elapsedTime; beams.forEach((b, i) => { const g = roots.current[i]; if (g) g.rotation.set(b.tilt + Math.sin(t * 0.19 * b.swing + b.phase) * 0.3, Math.sin(t * 0.13 * b.swing + b.phase * 2) * 1.5 + b.phase * 2, 0, 'YXZ') }) })
  return <>{beams.map((b, i) => <group key={i} position={[...b.at]} ref={g => { roots.current[i] = g }}>
    <mesh position={[0, LONG / 2, 0]} material={material} raycast={nothing} renderOrder={5}><cylinderGeometry args={[4.4, 0.42, LONG, 20, 1, true]} /></mesh>
    <mesh raycast={nothing}><cylinderGeometry args={[0.5, 0.36, 0.6, 10]} /><meshBasicMaterial color="#25282a" /></mesh><mesh position={[0, 0.31, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><circleGeometry args={[0.44, 14]} /><meshBasicMaterial color={[3, 3, 3.2]} fog={false} /></mesh>
  </group>)}</>
}
/** Things on fire: a few flat flames each, all turned to face whoever is looking */
export function Flames({ fires }: { fires: readonly (readonly [x: number, y: number, z: number, size: number])[] }) {
  const made = useMemo(() => {
    const EACH = 7, r = dice(17), flat = new PlaneGeometry(1, 1), shape = new InstancedBufferGeometry(), n = fires.length * EACH, at = new Float32Array(n * 4), own = new Float32Array(n * 2); shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.instanceCount = n
    fires.forEach(([x, y, z, size], f) => { for (let i = 0; i < EACH; i++) { at.set([x + (r() - 0.5) * size * 0.7, y, z + (r() - 0.5) * size * 0.7, size], (f * EACH + i) * 4); own.set([r(), i < 5 ? 0 : 1], (f * EACH + i) * 2) } }); shape.setAttribute('aAt', new InstancedBufferAttribute(at, 4)); shape.setAttribute('aOwn', new InstancedBufferAttribute(own, 2))
    const material = new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: breath.time, uCloud: breath.cloud }, vertexShader: /* glsl */`attribute vec4 aAt; attribute vec2 aOwn; uniform float uTime; varying vec2 vUv; varying float vAge, vSmoke, vSeed; void main() { vSmoke = aOwn.y; vSeed = aOwn.x; vAge = fract( uTime * mix( 1.15, 0.24, vSmoke ) + aOwn.x ); vUv = position.xy; float s = aAt.w; vec3 at = aAt.xyz + vec3( sin( vAge * 4.0 + aOwn.x * 20.0 ) * 0.2, vAge * mix( 0.9, 5.4, vSmoke ), 0.0 ) * s; vec4 p = viewMatrix * modelMatrix * vec4( at, 1.0 ); p.xy += position.xy * s * mix( vec2( 0.75, 1.1 ) * ( 1.0 - vAge * 0.6 ), vec2( 0.8 + vAge * 2.6 ), vSmoke ); gl_Position = projectionMatrix * p; }`,
      fragmentShader: /* glsl */`uniform float uTime; uniform sampler2D uCloud; varying vec2 vUv; varying float vAge, vSmoke, vSeed; void main() { float n = texture2D( uCloud, vUv * 0.55 + vec2( vSeed * 7.0, - uTime * mix( 0.5, 0.08, vSmoke ) ) ).r, d = length( vUv * vec2( 2.2, 2.0 ) + vec2( 0.0, vUv.y * 0.3 ) ), a = smoothstep( 1.0, 0.25, d + ( n - 0.5 ) * 0.9 ) * min( 1.0, vAge * 6.0 ) * ( 1.0 - vAge ); if ( a < 0.01 ) discard;
        gl_FragColor = vSmoke > 0.5 ? vec4( vec3( 0.035, 0.03, 0.03 ), a * 0.55 ) : vec4( mix( vec3( 1.6, 0.32, 0.04 ), vec3( 2.2, 1.35, 0.45 ), a ), a * 0.95 ); ${out} }` })
    return { shape, material }
  }, [fires])
  useEffect(() => () => { made.shape.dispose(); made.material.dispose() }, [made])
  return <mesh geometry={made.shape} material={made.material} frustumCulled={false} raycast={nothing} renderOrder={6} />
}
const at = new Vector3(), ear = new Vector3(), glow = new Color()
/**
 * Everything that goes on over the top of somebody else's battle: guns a long way off, lights in the sky, and the siren. `clock`
 * is how many seconds in it is, by whatever everybody here agrees on, and `seed` picks the shells, so they are the same shells.
 */
export function WarSky({ x, z, half, beams, clock, seed, siren }: { x: number; z: number; half: readonly [number, number]; beams: readonly Beam[]; clock: () => number; seed: () => number; siren: () => boolean }) {
  const root = useRef<Group>(null), late = useRef<ReturnType<typeof setTimeout>[]>([]), was = useRef(-1), wail = useRef(0), scene = useThree(s => s.scene)
  useEffect(() => () => late.current.forEach(clearTimeout), [])
  useFrame(({ camera, clock: { elapsedTime: t } }, delta) => {
    lit.uGlow.value *= Math.exp(-4.5 * delta)
    // Not while nobody is there to see it
    for (let up: Group['parent'] = root.current; up; up = up.parent) if (!up.visible) { was.current = -1; return }
    const now = clock(), before = was.current; was.current = now; camera.getWorldPosition(ear)
    if (before >= 0 && now > before && now - before < 1.5) for (const s of shellsBetween(seed(), before, now)) {
      at.set(x + s.x, 1.5, z + s.z); burst(at, s.big * 1.7); lit.uGlow.value = 1; lit.uWhere.value.copy(at).sub(ear).normalize()
      // The light gets here first
      const metres = at.distanceTo(ear), place = at.clone(), loud = Math.max(0.25, 1 - metres / 120) * s.big / 2
      late.current = [...late.current.slice(-6), setTimeout(() => { from(place, () => playFarBoomSound(loud)); buzz('both', 0.07 + 0.2 * loud, 260); jolt(0.12 * loud) }, metres / 343 * 1000)]
    }
    if (siren() && t > wail.current) { wail.current = t + 6.6; from(at.set(x, 8, z - half[1]), () => playSirenSound(0.7)) }
    if (scene.fog) scene.fog.color.lerp(glow.set('#3b2a22'), 0.1)
    if (scene.background instanceof Color) scene.background.lerp(glow.set('#120e10'), 0.1)
  })
  return <group ref={root} position={[x, 0, z]} name="war"><Dome /><Skyline half={half} /><Tracers half={half} /><Searchlights beams={beams} /></group>
}
