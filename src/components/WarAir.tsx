import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type BufferGeometry } from 'three'
import { Cutter } from '@/lib/arcadeKit'
import { smoke } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { dice } from '@/lib/cargoTextures'
import { from, playCreakSound, playFarBoomSound, playGroanSound, playThudSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { breath } from '@/lib/mallLook'
import { TOWERS } from '@/lib/warTowers'
import { EACH_GROAN, groanIn, groansBetween, warLight, WARZONE, type Groan } from '@/lib/warzone'
import { YARD_REPEATS, type YardSkin } from '@/lib/yard'
import { nothing } from './MallParts'
import { shaking } from './WarMesh'

const out = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
/** A flat square, a good many times over, each with four numbers of its own */
function squares(own: Record<string, readonly [size: number, data: Float32Array]>, many: number) { const flat = new PlaneGeometry(1, 1), shape = new InstancedBufferGeometry(); shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.instanceCount = many; for (const [name, [size, data]] of Object.entries(own)) shape.setAttribute(name, new InstancedBufferAttribute(data, size)); return shape }
function Drawn({ shape, material, order }: { shape: BufferGeometry; material: ShaderMaterial; order: number }) { useEffect(() => () => { shape.dispose(); material.dispose() }, [shape, material]); return <mesh geometry={shape} material={material} frustumCulled={false} raycast={nothing} renderOrder={order} /> }

/** What has been burning since Tuesday: where from, how wide it starts and how far up it goes */
const COLUMNS: readonly (readonly [x: number, y: number, z: number, wide: number, high: number])[] = [[13, 24, -71, 3.4, 58], [-52, 15, -72, 2.6, 44], [48, 15, -49, 2.8, 46], [-9, 2, 80, 2.6, 34], [-150, 0, -90, 11, 95], [-60, 0, -178, 12, 105], [70, 0, -170, 9, 85], [158, 0, -20, 12, 100], [120, 0, 130, 10, 80], [-140, 0, 80, 9, 90]]
/** Goes up, leans over, and joins everybody else's */
function Columns() {
  const made = useMemo(() => {
    const EACH = 11, r = dice(41), n = COLUMNS.length * EACH, at = new Float32Array(n * 4), own = new Float32Array(n * 3); COLUMNS.forEach(([x, y, z, wide, high], c) => { for (let i = 0; i < EACH; i++) { at.set([x, y, z, wide], (c * EACH + i) * 4); own.set([(i + r() * 0.5) / EACH, high, r()], (c * EACH + i) * 3) } })
    return { shape: squares({ aAt: [4, at], aOwn: [3, own] }, n), material: new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: breath.time, uCloud: breath.cloud }, vertexShader: /* glsl */`attribute vec4 aAt; attribute vec3 aOwn; uniform float uTime; varying vec2 vUv; varying float vAge, vSeed, vFar;
        void main() { vAge = fract( uTime * 0.6 / aOwn.y + aOwn.x ); vSeed = aOwn.z; vUv = position.xy; float turn = vSeed * 6.0 + uTime * 0.05 * ( vSeed - 0.5 ), size = aAt.w * ( 1.3 + vAge * 5.2 ); vec3 at = aAt.xyz + vec3( vAge * vAge * 0.72 + sin( vAge * 9.0 + vSeed * 6.0 ) * 0.02, vAge * ( 1.25 - 0.25 * vAge ), vAge * vAge * 0.34 ) * aOwn.y;
          vec4 p = viewMatrix * modelMatrix * vec4( at, 1.0 ); vFar = smoothstep( 40.0, 260.0, -p.z ); p.xy += mat2( cos( turn ), sin( turn ), - sin( turn ), cos( turn ) ) * position.xy * size; gl_Position = projectionMatrix * p; }`,
      fragmentShader: /* glsl */`uniform float uTime; uniform sampler2D uCloud; varying vec2 vUv; varying float vAge, vSeed, vFar;
        void main() { float n = texture2D( uCloud, vUv * 0.42 + vSeed * 7.0 + uTime * 0.006 ).r, d = length( vUv ) * 2.0, a = smoothstep( 1.0, 0.2, d + ( n - 0.5 ) * 0.95 ) * smoothstep( 1.0, 0.7, d ) * smoothstep( 0.0, 0.06, vAge ) * ( 1.0 - smoothstep( 0.55, 1.0, vAge ) ) * 0.62; if ( a < 0.01 ) discard;
          vec3 c = mix( vec3( 0.055, 0.045, 0.045 ), vec3( 0.15, 0.115, 0.11 ), n * 0.7 + vUv.y * 0.6 + 0.2 ); c += vec3( 0.75, 0.24, 0.05 ) * exp( - vAge * 13.0 ) * ( 0.4 + n ); gl_FragColor = vec4( mix( c, vec3( 0.2, 0.125, 0.09 ), vFar * 0.6 ), a ); ${out} }` }) }
  }, [])
  return <Drawn {...made} order={3} />
}
/** What is left of a town, coming down very slowly. Some of it is still alight. Not indoors. */
function Ash() {
  const made = useMemo(() => {
    const many = 340, r = dice(57), own = Float32Array.from({ length: many * 4 }, r)
    return { shape: squares({ aOwn: [4, own] }, many), material: new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: breath.time, uAir: { value: 1 } }, vertexShader: /* glsl */`attribute vec4 aOwn; uniform float uTime; varying vec2 vUv; varying float vHot, vNear;
        void main() { const vec3 BOX = vec3( 26.0, 14.0, 26.0 ); vec3 eye = ( inverse( viewMatrix ) * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz; vUv = position.xy; float slow = 0.35 + aOwn.w * 0.5; vec3 at = aOwn.xyz * BOX + vec3( uTime * 0.55 + sin( uTime * slow + aOwn.x * 40.0 ) * 0.7, - uTime * slow, uTime * 0.26 + cos( uTime * slow * 0.8 + aOwn.z * 40.0 ) * 0.7 );
          at = mod( at - eye, BOX ) - BOX * 0.5 + eye; vHot = step( 0.86, aOwn.w ) * ( 0.5 + 0.5 * sin( uTime * 5.0 + aOwn.x * 60.0 ) ); vec4 p = viewMatrix * vec4( at, 1.0 ); vNear = smoothstep( 0.3, 1.5, -p.z ) * smoothstep( 13.0, 8.0, -p.z ); float turn = uTime * ( aOwn.y * 3.0 - 1.5 ) + aOwn.x * 9.0; p.xy += mat2( cos( turn ), sin( turn ), - sin( turn ), cos( turn ) ) * ( position.xy * vec2( 1.0, 0.35 + 0.6 * abs( sin( turn * 1.3 ) ) ) ) * ( 0.02 + aOwn.z * 0.034 ); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float uAir; varying vec2 vUv; varying float vHot, vNear; void main() { float a = vNear * uAir * 0.8; if ( a < 0.02 ) discard; gl_FragColor = vec4( mix( vec3( 0.3, 0.275, 0.26 ), vec3( 2.4, 0.85, 0.2 ), vHot ), a ); ${out} }` }) }
  }, []), wait = useRef(0), sky = useRef(1), eye = useMemo(() => new Vector3(), [])
  useFrame(({ camera }, delta) => { if ((wait.current -= delta) < 0) { wait.current = 0.25; camera.getWorldPosition(eye); sky.current = warLight().open(eye.x - WARZONE.x, eye.y + 0.3, eye.z - WARZONE.z) > 0.6 ? 1 : 0 } const u = made.material.uniforms.uAir; u.value += (sky.current - u.value) * Math.min(1, delta * 3) })
  return <Drawn {...made} order={7} />
}
/** Somebody else's guns, looking for somebody else's aeroplanes */
function Flak() {
  const made = useMemo(() => {
    const many = 30, r = dice(67), own = new Float32Array(many * 4); for (let i = 0; i < many; i++) { const g = dice(Math.floor(i / 5) * 53 + 11); own.set([g() + (i % 5) * 0.022 + r() * 0.01, g(), r(), r()], i * 4) }
    return { shape: squares({ aOwn: [4, own] }, many), material: new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: breath.time, uCloud: breath.cloud }, vertexShader: /* glsl */`attribute vec4 aOwn; uniform float uTime; varying vec2 vUv; varying float vAge, vSeed;
        float hash( float n ) { return fract( sin( n * 91.7 ) * 4731.3 ); }
        void main() { float t = uTime / 19.0 + aOwn.x, go = floor( t ), a = hash( go + aOwn.y * 17.0 ) * 6.2832; vAge = fract( t ) * 19.0; vSeed = aOwn.z; vUv = position.xy; vec3 at = vec3( sin( a ), 0.0, cos( a ) ) * ( 95.0 + 45.0 * hash( go * 3.0 + aOwn.y ) ) + vec3( 0.0, 52.0 + 30.0 * hash( go * 7.0 + aOwn.y ), 0.0 ) + ( vec3( aOwn.z, aOwn.w, fract( aOwn.z * 7.0 ) ) - 0.5 ) * vec3( 30.0, 14.0, 30.0 ) + vec3( 0.7, 0.05, 0.3 ) * vAge;
          vec4 p = viewMatrix * modelMatrix * vec4( at, 1.0 ); p.xy += position.xy * ( vAge < 0.14 ? 9.0 : 3.2 + 3.6 * ( 1.0 - exp( - vAge * 0.9 ) ) ) * step( vAge, 7.0 ); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform sampler2D uCloud; varying vec2 vUv; varying float vAge, vSeed; void main() { float n = texture2D( uCloud, vUv * 0.5 + vSeed * 5.0 ).r, d = length( vUv ) * 2.0, a; vec3 c; if ( vAge < 0.14 ) { a = pow( max( 0.0, 1.0 - d ), 1.6 ); c = vec3( 3.2, 1.9, 0.8 ); } else { a = smoothstep( 1.0, 0.3, d + ( n - 0.5 ) * 1.1 ) * ( 1.0 - vAge / 7.0 ) * 0.8; c = vec3( 0.05, 0.043, 0.045 ) + vec3( 0.9, 0.35, 0.08 ) * exp( - vAge * 5.0 ); } if ( a < 0.01 ) discard; gl_FragColor = vec4( c, a ); ${out} }` }) }
  }, [])
  return <Drawn {...made} order={3} />
}
const EVERY = 58, CROSS = 34, OVER = 72
/** Theirs, or ours. Nobody down here has looked up in time to say. Everybody sees them go over together. */
function Bombers({ clock, seed }: { clock: () => number; seed: () => number }) {
  const root = useRef<Group>(null), made = useMemo(() => { const pen = new Cutter<YardSkin>(YARD_REPEATS), D = '#0f0d0f'; for (const [x, z] of [[0, 0], [-19, -15], [18, -17], [-39, -31], [37, -34]]) pen.stand(x, (x % 5) * 0.8, z, 0).rod('flat', [0, 0, -8], [0, 0, 7], 0.75, D, 7, 1.1).box('flat', [24, 0.35, 3], [0, 0.2, 1.5], D).box('flat', [8.5, 0.25, 1.7], [0, 0.4, -7.2], D).box('flat', [0.3, 2.8, 1.9], [0, 1.5, -7.4], D).rod('flat', [-4, -0.1, 1], [-4, -0.1, 4.4], 0.55, D, 6).rod('flat', [4, -0.1, 1], [4, -0.1, 4.4], 0.55, D, 6).rod('flat', [-8, 0, 1], [-8, 0, 4], 0.5, D, 6).rod('flat', [8, 0, 1], [8, 0, 4], 0.5, D, 6); return { shape: pen.build()[0].shape, material: new MeshBasicMaterial({ vertexColors: true, fog: false }) } }, []), droned = useRef(-1)
  useEffect(() => () => { made.shape.dispose(); made.material.dispose() }, [made])
  useFrame(() => { const g = root.current; if (!g) return; const t = clock(), turn = Math.floor(t / EVERY), age = t - turn * EVERY - 9, way = dice(seed() * 37 + turn * 101 + 3)() * Math.PI * 2; g.visible = age > 0 && age < CROSS; if (!g.visible) return; const along = (age / CROSS - 0.5) * 520; g.position.set(Math.sin(way) * along + Math.cos(way) * 22, OVER, Math.cos(way) * along - Math.sin(way) * 22); g.rotation.set(0, way, 0); const beat = turn * 100 + Math.floor(age / 3.4); if (beat !== droned.current && Math.abs(along) < 170) { droned.current = beat; from({ x: WARZONE.x + g.position.x, y: OVER * 0.6, z: WARZONE.z + g.position.z }, () => playFarBoomSound(0.22)) } })
  return <group ref={root} visible={false}><mesh geometry={made.shape} material={made.material} raycast={nothing} frustumCulled={false} /></group>
}

const BITS = 26, LASTS = 24, at = new Vector3(), ear = new Vector3(), turn = new Quaternion(), axis = new Vector3(), size = new Vector3(), m = new Matrix4(), up = new Vector3(0, 0.5, 0)
/** Where one piece of whatever came off is, so many seconds after it came off. Worked out from the groan alone, so it lands in the same place for everybody. */
function bit(g: Groan, i: number, age: number) {
  const r = dice(Math.round(g.at * 1000) + i * 7919); for (let k = 0; k < 3; k++) r()
  const { half } = TOWERS[g.tower].plan, s = Math.sin(g.side), c = Math.cos(g.side), edge = (half + 0.45) / Math.max(Math.abs(s), Math.abs(c)), across = (r() - 0.5) * half * 1.3, late = r() * 1.5, [x, z] = TOWERS[g.tower].place(s * edge + c * across, c * edge - s * across, g.from), t = Math.max(0, age - late), high = g.from + r() * 2, big = (0.16 + r() ** 2 * 0.85) * g.big, land = Math.sqrt(2 * Math.max(0.1, high - big * 0.3) / 9.81), fall = Math.min(t, land), out = 0.5 + r() * 1.9, spin = fall * (1 + r() * 4)
  return { x: x + s * out * fall, y: high - fall * fall * 4.905, z: z + c * out * fall, big, late, land, spin, wide: 0.7 + r() * 0.8, tall: 0.35 + r() * 0.5, tilt: r() * 6 }
}
/** One of the towers settling. It says so first, then it shakes, and then some of it arrives in the street. */
function Falls({ clock, seed }: { clock: () => number; seed: () => number }) {
  const bits = useRef<InstancedMesh>(null), now = useRef<{ g: Groan; landed: Set<number>; dusty: number } | null>(null), was = useRef(-1), root = useRef<Group>(null), { shape, material } = useMemo(() => {
    // A lump, a shade darker on every side that is not the top
    const shape = new BoxGeometry(1, 1, 1), n = shape.getAttribute('normal'), tint = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) tint.fill(0.62 + n.getY(i) * 0.3 - n.getX(i) * 0.16 - n.getZ(i) * 0.1, i * 3, i * 3 + 3); shape.setAttribute('color', new BufferAttribute(tint, 3)); return { shape, material: new MeshBasicMaterial({ vertexColors: true, color: '#7d7265' }) }
  }, [])
  useEffect(() => () => { shape.dispose(); material.dispose(); shaking.value.w = 0 }, [shape, material])
  useFrame(({ camera }) => {
    const mesh = bits.current; if (!mesh) return; for (let o: Group['parent'] = root.current; o; o = o.parent) if (!o.visible) { was.current = -1; return }
    const t = clock(), before = was.current; was.current = t; camera.getWorldPosition(ear)
    // Whoever turns up in the middle of one still gets the end of it
    if (before < 0) { const g = groanIn(seed(), Math.max(0, Math.floor((t - 7) / EACH_GROAN))); if (t > g.at && t < g.at + LASTS) now.current = { g, landed: new Set(Array.from({ length: BITS }, (_, i) => i)), dusty: 99 } }
    else if (t > before && t - before < 1.5) for (const g of groansBetween(seed(), before, t)) {
      now.current = { g, landed: new Set(), dusty: 0 }; const { plan } = TOWERS[g.tower], near = Math.max(0, 1 - Math.hypot(ear.x - WARZONE.x - plan.x, ear.z - WARZONE.z - plan.z) / 70)
      from({ x: WARZONE.x + plan.x, y: g.from * 0.6, z: WARZONE.z + plan.z }, () => { playGroanSound(1); playCreakSound(0.9) }); if (near > 0.2) { jolt(0.3 * near); buzz('both', 0.35 * near, 900) }
    }
    const n = now.current; if (!n || t < n.g.at || t > n.g.at + LASTS) { mesh.visible = false; shaking.value.w = 0; return }
    const { g } = n, age = t - g.at, { plan } = TOWERS[g.tower]; shaking.value.set(plan.x, plan.z, plan.half + 4.6, 0.3 * g.big * Math.min(1, age * 1.5) * Math.max(0, 1 - age / 3.6)); mesh.visible = true
    while (n.dusty < Math.min(16, age * 7)) { const b = bit(g, n.dusty % BITS, 0), low = Math.random(); smoke(at.set(WARZONE.x + b.x, b.y * (1 - low * 0.7), WARZONE.z + b.z), up.set(0, -1.2, 0), { many: 2, size: 0.8, grows: 1.3, life: 4, colour: [0.13, 0.108, 0.09], alpha: 0.5, wide: 0.9 }); n.dusty++ }
    for (let i = 0; i < BITS; i++) {
      const b = bit(g, i, age - 0.9), down = age - 0.9 - b.late - b.land, gone = Math.max(0, age - LASTS + 3) / 3; if (age - 0.9 < b.late) size.setScalar(0); else size.set(b.big * b.wide, b.big * b.tall, b.big)
      mesh.setMatrixAt(i, m.compose(at.set(b.x, Math.max(b.big * 0.12, b.y) - gone * 0.7, b.z), turn.setFromAxisAngle(axis.set(Math.sin(b.tilt), 0.4, Math.cos(b.tilt)).normalize(), b.spin + b.tilt), size))
      if (down > 0 && !n.landed.has(i)) { n.landed.add(i); if (b.big > 0.3) { smoke(at.set(WARZONE.x + b.x, 0.3, WARZONE.z + b.z), up.set(0, 0.7, 0), { many: 3, size: 0.7, grows: 1.5, life: 3.4, colour: [0.12, 0.1, 0.083], alpha: 0.5, wide: 0.8 }); if (i % 3 === 0) { const loud = b.big, place = at.clone(); from(place, () => playThudSound(0.5 + loud)); jolt(0.1 * Math.max(0, 1 - place.distanceTo(ear) / 26)) } } }
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return <group ref={root}><instancedMesh ref={bits} args={[shape, material, BITS]} frustumCulled={false} raycast={nothing} visible={false} /></group>
}

/** Rainwater, and what has been leaking into it */
export function Puddle({ x, z, r, y }: { x: number; z: number; r: number; y: number }) {
  const mesh = useRef<Mesh>(null), material = useMemo(() => new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: breath.time, uCloud: breath.cloud }, vertexShader: 'varying vec3 vAt; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `uniform float uTime; uniform sampler2D uCloud; varying vec3 vAt;
    void main() { vec2 p = vAt.xz; float a = texture2D( uCloud, p * 0.13 + uTime * vec2( 0.011, 0.006 ) ).r, b = texture2D( uCloud, p * 0.31 - uTime * vec2( 0.008, 0.013 ) ).r; vec3 way = normalize( vAt - cameraPosition ), bent = reflect( way, normalize( vec3( ( a - 0.5 ) * 0.34, 1.0, ( b - 0.5 ) * 0.34 ) ) ); float up = max( 0.0, bent.y ), sun = max( 0.0, dot( normalize( bent.xz ), normalize( vec2( -0.62, -0.66 ) ) ) ), skim = pow( 1.0 - max( 0.0, - way.y ), 2.5 );
      vec3 sky = mix( mix( vec3( 0.3, 0.17, 0.11 ), vec3( 1.0, 0.42, 0.13 ), pow( sun, 3.0 ) ), vec3( 0.12, 0.11, 0.15 ), smoothstep( 0.0, 0.6, up ) ), oil = 0.5 + 0.5 * cos( 6.283 * ( a * 2.4 + b + vec3( 0.0, 0.33, 0.67 ) ) ); gl_FragColor = vec4( mix( vec3( 0.045, 0.04, 0.03 ), sky, 0.18 + 0.7 * skim ) + oil * 0.035 * smoothstep( 0.55, 0.75, b ), 0.9 ); ${out} }` }), [])
  useEffect(() => () => material.dispose(), [material])
  return <mesh ref={mesh} position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]} material={material} raycast={nothing} renderOrder={1}><circleGeometry args={[r, 22]} /></mesh>
}
/** Everything between the ground and the clouds. `clock` and `seed` are the ones everybody agrees on. */
export function WarAir(props: { clock: () => number; seed: () => number }) { return <><Columns /><Ash /><Flak /><Bombers {...props} /><Falls {...props} /></> }
