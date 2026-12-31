import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three'
import { Cutter } from '@/lib/arcadeKit'
import { smoke } from '@/lib/burstsOf'
import { dice } from '@/lib/cargoTextures'
import { from, playTumbleSound, playVultureSound } from '@/lib/gameSounds'
import { breath, readyClouds } from '@/lib/mallLook'
import { LANTERNS } from '@/lib/westKit'
import { ACROSS, FIRST, pictures, posed } from '@/lib/westPoses'
import { WEST, wildwestDeck, wildwestLight } from '@/lib/wildwest'
import { YARD_REPEATS, type YardSkin } from '@/lib/yard'
import { yardSheet } from '@/lib/yardSheets'
import { nothing } from './MallParts'

const out = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
/** Ten to six, for as long as anybody can remember: the sun a hand over the hills, three long clouds, and a good deal more rock behind the rock */
export function WestSky() {
  const material = useMemo(() => { readyClouds(); return new ShaderMaterial({ side: BackSide, depthWrite: false, fog: false, uniforms: { uTime: breath.time, uCloud: breath.cloud },
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`uniform float uTime; uniform sampler2D uCloud; varying vec3 vWay;
      float shelf( float a, float n, float seed ) { float at = a * n, i = floor( at ), f = fract( at ), h = fract( sin( i * 91.7 + seed ) * 4371.3 ), k = fract( sin( i * 57.3 + seed ) * 9134.7 ); float up = smoothstep( 0.06 + 0.2 * k, 0.14 + 0.2 * k, f ) * smoothstep( 0.96, 0.84 - 0.2 * h, f ), step2 = smoothstep( 0.3, 0.36, f ) * smoothstep( 0.72, 0.62, f ); return h * h * ( up * 0.7 + step2 * 0.3 * k ); }
      void main() { vec3 way = normalize( vWay ), at = normalize( vec3( -0.62, 0.5, 0.605 ) ); float up = max( way.y, 0.0 ), d = max( 0.0, dot( way, at ) ), side = max( 0.0, dot( normalize( way.xz + 1e-5 ), normalize( at.xz ) ) );
        vec3 low = mix( vec3( 0.86, 0.47, 0.36 ), vec3( 1.32, 0.78, 0.36 ), pow( side, 1.6 ) ), mid = mix( vec3( 0.42, 0.42, 0.6 ), vec3( 0.86, 0.62, 0.46 ), side * side ), top = vec3( 0.15, 0.25, 0.5 );
        vec3 sky = mix( low, mid, smoothstep( 0.02, 0.3, up ) ); sky = mix( sky, top, smoothstep( 0.22, 0.85, up ) ); sky += vec3( 1.1, 0.62, 0.24 ) * ( pow( d, 9.0 ) * 0.34 + pow( d, 90.0 ) * 0.7 );
        vec2 flat2 = way.xz / ( up + 0.16 ); float thin = texture2D( uCloud, vec2( flat2.x * 0.05 + flat2.y * 0.02, flat2.y * 0.2 ) + uTime * vec2( 0.0009, 0.0002 ) ).r, wisp = texture2D( uCloud, flat2 * vec2( 0.13, 0.42 ) - uTime * vec2( 0.0013, 0.0 ) ).r, cloud = smoothstep( 0.54, 0.8, thin * 0.7 + wisp * 0.34 ) * smoothstep( 0.03, 0.16, up ) * smoothstep( 1.0, 0.4, up );
        sky = mix( sky, mix( vec3( 0.62, 0.36, 0.44 ), vec3( 1.7, 1.04, 0.56 ), pow( side, 1.3 ) * ( 1.0 - up * 0.7 ) ), cloud * 0.78 );
        sky = mix( sky, vec3( 3.2, 2.5, 1.4 ), smoothstep( 0.99865, 0.99905, d ) );
        float a = atan( way.x, way.z ) / 6.28318 + 0.5, wave = ( texture2D( uCloud, vec2( a * 40.0, uTime * 0.12 ) ).r - 0.5 ) * 0.004, far = shelf( a, 17.0, 3.0 ) * 0.1 + 0.02 + wave, near = shelf( a + 0.013, 11.0, 8.0 ) * 0.085 + 0.008 + wave;
        sky = mix( sky, mix( vec3( 0.62, 0.38, 0.42 ), vec3( 1.12, 0.62, 0.36 ), side ), smoothstep( 0.0016, -0.0016, way.y - far ) ); sky = mix( sky, mix( vec3( 0.46, 0.24, 0.24 ), vec3( 0.84, 0.4, 0.2 ), side ) * ( 0.92 + 0.12 * step( 0.5, fract( way.y * 90.0 ) ) ), smoothstep( 0.0016, -0.0016, way.y - near ) );
        gl_FragColor = vec4( mix( vec3( 0.62, 0.38, 0.24 ), sky, smoothstep( -0.02, 0.0, way.y ) ), 1.0 ); ${out} }` }) }, [])
  useEffect(() => () => material.dispose(), [material])
  return <mesh material={material} raycast={nothing} frustumCulled={false} renderOrder={-30} name="west-sky"><sphereGeometry args={[10, 32, 20]} /></mesh>
}

// ---- Tumbleweed ----------------------------------------------------------------------------------
/** Where each one goes, end to end and round again: along x from and to, at which z, how big, how fast, and how late it is */
export const WEEDS: readonly (readonly [from: number, to: number, z: number, r: number, fast: number, late: number])[] = [[-79, 65, 4.9, 0.44, 4.2, 0], [-79, 65, -5.4, 0.36, 5.1, 0.55], [-54, 62, 34, 0.5, 4.6, 0.3], [-40, 62, -39, 0.42, 3.9, 0.7], [-60, 60, 71, 0.38, 4.8, 0.15], [-96, -80, 42, 0.4, 2.6, 0.8], [-86, 28, 46.6, 0.34, 5.4, 0.45]]
/** Metres off the floor, for something that would rather not touch it */
export const hop = (far: number, r: number) => Math.abs(Math.sin(far * 0.9 / r * 0.35)) * r * 0.9 * (0.5 + 0.5 * Math.sin(far * 0.21))
const m = new Matrix4(), q = new Quaternion(), at = new Vector3(), size = new Vector3(), tint = new Color(), Z = new Vector3(0, 0, 1), eye = new Vector3()
function Tumbleweeds() {
  const mesh = useRef<InstancedMesh>(null), heard = useRef(WEEDS.map(() => 0)), made = useMemo(() => {
    const pen = new Cutter<YardSkin>(YARD_REPEATS), k = dice(733); pen.stand(0, 0, 0); for (let i = 0; i < 19; i++) { const a = k() * 6.2832, b = Math.acos(2 * k() - 1), far = 0.72 + k() * 0.3, on = (t: number): [number, number, number] => { const u = a + t * 2.4 * (i % 2 ? 1 : -1), v = b + Math.sin(t * 3 + i) * 0.7; return [Math.sin(v) * Math.sin(u) * far, Math.cos(v) * far, Math.sin(v) * Math.cos(u) * far] }; pen.wire([0, 0.25, 0.5, 0.75, 1].map(on), 0.032, ['#b89a62', '#a88850', '#c8ac74'][i % 3], 3); if (i % 2) pen.wire([[0, 0, 0], on(0.4).map(n => n * 0.6) as [number, number, number], on(0.5)], 0.03, '#8f7444', 3) } const { shape } = pen.build()[0], map = yardSheet('straw').texture(true); return { shape, map }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.map.dispose() }, [made])
  useFrame(({ clock, camera }) => {
    const it = mesh.current; if (!it) return; camera.getWorldPosition(eye); WEEDS.forEach(([x0, x1, z, r, fast, late], i) => {
      // It hurries, and then it stops to think, and then it hurries
      const long = x1 - x0, t = clock.elapsedTime * fast / long + late, far = ((t % 1) + 1) % 1 * long + Math.sin(clock.elapsedTime * 0.7 + i * 2) * 1.4, x = Math.min(x1, Math.max(x0, x0 + far)), sway = z + Math.sin(far * 0.13 + i) * 0.6, high = hop(far, r), end = Math.min(1, (x - x0) / 2, (x1 - x) / 2)
      at.set(WEST.x + x, wildwestDeck(WEST.x + x, 1.4, WEST.z + sway) + r * 0.9 + high, WEST.z + sway); it.setMatrixAt(i, m.compose(at, q.setFromAxisAngle(Z, -far / r), size.setScalar(r * Math.max(0.001, end)))); it.setColorAt(i, wildwestLight(at.x, at.y, at.z, tint))
      const beat = Math.floor(far * 0.9 / r * 0.35 / Math.PI); if (beat !== heard.current[i]) { heard.current[i] = beat; if (at.distanceTo(eye) < 15) { from(at, () => playTumbleSound(0.5)); smoke(at.setY(at.y - r * 0.8), size.set(0.6, 0.25, 0), { many: 1, size: 0.16, grows: 0.7, life: 1.1, colour: [0.55, 0.42, 0.3], alpha: 0.22 }) } }
    }); it.instanceMatrix.needsUpdate = true; if (it.instanceColor) it.instanceColor.needsUpdate = true
  })
  return <instancedMesh ref={r => { mesh.current = r; r?.instanceMatrix.setUsage(DynamicDrawUsage) }} args={[made.shape, undefined, WEEDS.length]} frustumCulled={false} raycast={nothing} name="tumbleweed"><meshBasicMaterial map={made.map} vertexColors /></instancedMesh>
}

// ---- Dust ----------------------------------------------------------------------------------------
/** What the wind has picked up: low down, all along the street and across the flat, and two of it going round and round */
function Dust() {
  const made = useMemo(() => {
    const flat = new PlaneGeometry(1, 1), shape = new InstancedBufferGeometry(), k = dice(751), own: number[] = [], more: number[] = []
    for (let i = 0; i < 46; i++) { const street = i < 22; own.push(-72 + k() * 130, 0.5 + k() * 0.7, street ? -5 + k() * 10 : [32, -40, 46, 74][i % 4] + k() * 6 - 3, 3.4 + k() * 3.4); more.push(k(), 0, 0, 0) }
    for (const [x, z, d] of [[-20, 34, 1], [40, -48, 2]]) for (let i = 0; i < 17; i++) { own.push(x, i / 17 * 6.5, z, 0.7 + i / 17 * 2.2); more.push(k(), 1, d * 3.1, i / 17) }
    shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.instanceCount = own.length / 4; shape.setAttribute('aAt', new InstancedBufferAttribute(Float32Array.from(own), 4)); shape.setAttribute('aOwn', new InstancedBufferAttribute(Float32Array.from(more), 4)); readyClouds()
    return { shape, material: new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: breath.time, uCloud: breath.cloud }, vertexShader: /* glsl */`attribute vec4 aAt, aOwn; uniform float uTime; varying vec2 vUv; varying float vSeed, vThin;
        void main() { vUv = position.xy; vSeed = aOwn.x; vec3 at = aAt.xyz; float turn, wide = aAt.w;
          if ( aOwn.y < 0.5 ) { float t = fract( uTime * ( 0.02 + 0.014 * vSeed ) + vSeed * 7.0 ); at.x += ( t - 0.5 ) * 34.0; at.y += sin( uTime * 0.6 + vSeed * 30.0 ) * 0.2; vThin = sin( t * 3.14159 ) * 0.2 * ( 0.5 + 0.5 * sin( uTime * 0.11 + vSeed * 6.0 ) ); turn = sin( uTime * 0.2 + vSeed * 9.0 ) * 0.3; }
          else { float w = uTime * 0.1 + aOwn.z, a = uTime * ( 3.6 - aOwn.w * 1.6 ) + vSeed * 6.283; at.xz += vec2( sin( w * 1.7 ) * 9.0, cos( w * 1.1 ) * 4.0 ) + vec2( sin( a ), cos( a ) ) * ( 0.16 + aOwn.w * 0.9 ) + vec2( sin( uTime * 1.1 + aOwn.w * 3.0 ), 0.0 ) * aOwn.w * 0.6; vThin = 0.3 * ( 1.0 - aOwn.w * 0.7 ) * smoothstep( 0.1, 0.5, sin( w * 0.9 ) ); turn = a; }
          vec4 p = viewMatrix * modelMatrix * vec4( at, 1.0 ); vThin *= smoothstep( 0.6, 4.0, -p.z ); p.xy += mat2( cos( turn ), sin( turn ), - sin( turn ), cos( turn ) ) * ( position.xy * vec2( wide, aOwn.y < 0.5 ? wide * 0.42 : wide * 0.8 ) ); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform sampler2D uCloud; varying vec2 vUv; varying float vSeed, vThin; void main() { float n = texture2D( uCloud, vUv * 0.4 + vSeed * 5.0 ).r, a = smoothstep( 0.5, 0.05, length( vUv ) + ( n - 0.5 ) * 0.4 ) * vThin; if ( a < 0.004 ) discard; gl_FragColor = vec4( vec3( 1.02, 0.72, 0.46 ) * ( 0.8 + 0.4 * n ), a ); ${out} }` }) }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.material.dispose() }, [made])
  return <mesh geometry={made.shape} material={made.material} position={[WEST.x, 0, WEST.z]} frustumCulled={false} raycast={nothing} renderOrder={6} name="west-dust" />
}

// ---- Birds ---------------------------------------------------------------------------------------
/** Three of them, going round over whoever they fancy. They are in no hurry. */
function Vultures() {
  const mesh = useRef<InstancedMesh>(null), called = useRef(9), shape = useMemo(() => { const g = new BufferGeometry(), tri = [[0, 0, 0.5], [0.16, 0.02, 0], [-0.16, 0.02, 0], [0.16, 0.02, 0], [0.1, 0, -0.55], [-0.1, 0, -0.55], [-0.16, 0.02, 0], [0.16, 0.02, 0], [-0.1, 0, -0.55], ...[1, -1].flatMap(s => [[s * 0.1, 0.02, 0.2], [s * 0.1, 0.02, -0.2], [s * 0.9, 0.2, -0.16], [s * 0.1, 0.02, 0.2], [s * 0.9, 0.2, -0.16], [s * 0.9, 0.2, 0.16], [s * 0.9, 0.2, 0.16], [s * 0.9, 0.2, -0.16], [s * 1.55, 0.36, -0.3], [s * 0.9, 0.2, 0.16], [s * 1.55, 0.36, -0.3], [s * 1.5, 0.35, -0.06], [s * 0.9, 0.2, -0.16], [s * 1.2, 0.27, -0.42], [s * 1.3, 0.3, -0.2]])]; g.setAttribute('position', new BufferAttribute(Float32Array.from(tri.flat()), 3)); return g }, [])
  useEffect(() => () => shape.dispose(), [shape])
  useFrame(({ clock, camera }, dt) => { const it = mesh.current; if (!it) return; const t = clock.elapsedTime; for (let i = 0; i < 3; i++) { const a = t * (0.16 + i * 0.013) + i * 2.1, r = 26 + i * 8 + Math.sin(t * 0.07 + i) * 5; at.set(WEST.x + [-14, 24, -30][i] + Math.sin(a) * r, 38 + i * 5 + Math.sin(t * 0.3 + i) * 1.6, WEST.z + [-20, 14, 30][i] + Math.cos(a) * r); m.makeRotationFromQuaternion(q.setFromAxisAngle(size.set(0, 1, 0), a + Math.PI / 2)); m.multiply(new Matrix4().makeRotationZ(0.35)).scale(size.setScalar(1.5)).setPosition(at); it.setMatrixAt(i, m) } it.instanceMatrix.needsUpdate = true; if ((called.current -= dt) < 0) { called.current = 24 + Math.random() * 30; camera.getWorldPosition(eye); from(eye.add(size.set(Math.random() * 12 - 6, 11, Math.random() * 12 - 6)), () => playVultureSound(0.5)) } })
  return <instancedMesh ref={mesh} args={[shape, undefined, 3]} frustumCulled={false} raycast={nothing} name="vultures"><meshBasicMaterial color="#2a1a18" side={DoubleSide} /></instancedMesh>
}

// ---- Lamps ---------------------------------------------------------------------------------------
/** A flame in every lantern that still has a lantern round it, and what that does to the air */
function Flames() {
  const made = useMemo(() => {
    const pos: number[] = [], own: number[] = [], cx = [[0, -0.05, 0], [0.034, 0, 0], [0, 0, 0.034], [-0.034, 0, 0], [0, 0, -0.034], [0, 0.1, 0]], f = [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]]; for (const { at: [x, y, z], part } of LANTERNS) for (const face of f) for (const k of face) { pos.push(x + cx[k][0], y + cx[k][1], z + cx[k][2]); own.push(part) }
    const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('aPart', new BufferAttribute(Float32Array.from(own), 1)); const material = posed(new MeshBasicMaterial({ color: new Color(2.2, 1.25, 0.4), fog: false })); material.customProgramCacheKey = () => 'west-flame'
    const flat = new PlaneGeometry(1, 1), halo = new InstancedBufferGeometry(), { how, where } = pictures(); halo.index = flat.index; halo.setAttribute('position', flat.getAttribute('position')); halo.instanceCount = LANTERNS.length; halo.setAttribute('aAt', new InstancedBufferAttribute(Float32Array.from(LANTERNS.flatMap(l => [...l.at, l.part])), 4))
    return { shape, material, halo, glow: new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: breath.time, uHow: { value: how }, uWhere: { value: where } }, vertexShader: /* glsl */`attribute vec4 aAt; uniform highp sampler2D uHow, uWhere; uniform float uTime; varying vec2 vUv; varying float vOn;
        void main() { vUv = position.xy * 2.0; int part = int( aAt.w ); float is = texelFetch( uHow, ivec2( part % ${ACROSS}, part / ${ACROSS} ), 0 ).r; vec3 at = aAt.xyz; if ( is >= ${FIRST}.0 ) { int s = int( is ) - ${FIRST}; vec4 q = texelFetch( uWhere, ivec2( 0, s ), 0 ); vec3 c = texelFetch( uWhere, ivec2( 1, s ), 0 ).xyz, p = at - c; at = p + 2.0 * cross( q.xyz, cross( q.xyz, p ) + q.w * p ) + c + texelFetch( uWhere, ivec2( 2, s ), 0 ).xyz; }
          vOn = is == 1.0 || is == 3.0 ? 0.0 : 0.85 + 0.15 * sin( uTime * 9.0 + aAt.x * 7.0 ) * sin( uTime * 5.3 + aAt.z ); vec4 p = viewMatrix * modelMatrix * vec4( at, 1.0 ); vOn *= smoothstep( 70.0, 30.0, -p.z ); p.xy += position.xy * 1.5 * step( 0.01, vOn ); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 vUv; varying float vOn; void main() { float d = 1.0 - length( vUv ); if ( d <= 0.0 || vOn < 0.01 ) discard; float k = ( d * d * 0.22 + pow( d, 7.0 ) * 0.5 ) * vOn; gl_FragColor = vec4( vec3( 1.0, 0.56, 0.2 ) * k, k ); }` }) }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.material.dispose(); made.halo.dispose(); made.glow.dispose() }, [made])
  return <group position={[WEST.x, 0, WEST.z]}><mesh geometry={made.shape} material={made.material} frustumCulled={false} raycast={nothing} name="west-flames" /><mesh geometry={made.halo} material={made.glow} frustumCulled={false} raycast={nothing} renderOrder={7} name="west-halos" /></group>
}
/** Everything in the air */
export const WestAir = () => <><Tumbleweeds /><Dust /><Vultures /><Flames /></>
