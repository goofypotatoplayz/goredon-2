import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, Color, DoubleSide, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, SRGBColorSpace, SphereGeometry, TubeGeometry, Vector2, Vector3, type Group } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { specks } from '@/lib/burstsOf'
import { Kit } from '@/lib/cargoKit'
import { colossal } from '@/lib/colossal'
import { cells, fight, game } from '@/lib/colossalAll'
import { TINTS, type BrickKind } from '@/lib/colossalBricks'
import { CELL } from '@/lib/colossalCells'
import { chest, CHEST, CUT, GUT, gut, afloat, LACE, ORGAN, ORGANS, SLIDE, SMOKER, SORES, stomach, TEETH, tide, type Organ, type Passage } from '@/lib/colossalGut'
import { jaws } from '@/lib/colossalJaw'
import { rideShape, rideTint, WHEELS } from '@/lib/colossalModels'
import { HOMES, SEATS } from '@/lib/colossalRides'
import { from, playBigHeartSound, playGurgleSound } from '@/lib/gameSounds'
import { Bone, BoneHand, BoneTrunk, Skull, SkullEyes } from './Bones'
import { daylight, INSIDE, plastic, shapeOf } from './ColossalRoom'

/**
 * THE INSIDE OF SOMEBODY, as it looks from the inside. Wet, blue, moving, and lit by whatever it is that is eating everybody.
 * All of it is grown here off the lines in lib/colossalGut.ts: the mouth, the bag under it, the sea in the bag and whoever got there first,
 * and next door, for anybody with a knife, the ribs and everything they are there to look after.
 */
const nothing = () => {}, UP = new Vector3(0, 1, 0), v = new Vector3(), w = new Vector3(), q = new Quaternion(), at = new Matrix4()
const luckOf = (seed: number) => { let n = seed; return () => (n = n * 16807 % 2147483647) / 2147483647 }
/** Everything in here that is alive goes by the same clock */
const life = { uTime: { value: 0 }, uTide: { value: 0 }, uBeat: { value: 0 }, uGrip: { value: 0 }, uFog: { value: new Color(INSIDE) }, uLean: { value: new Vector3() }, /** Whatever there is in there that is lit, what colour, and how far it carries */ uLamp: { value: new Vector3() }, uGlow: { value: new Color() }, uCarries: { value: 1 } }
const NOISE = /* glsl */`
  float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.03 + 7.1) * 0.28 + noise(p * 4.1 + 3.7) * 0.17; }`
/** What everything is made of. Folds across it, veins under it, and something shiny all over the top of it. */
const flesh = (kind: 'lining' | 'chest' | 'hair' | 'lump') => new ShaderMaterial({
  uniforms: life, side: DoubleSide, defines: kind === 'chest' ? { LINING: 1, CHEST: 1 } : { [kind.toUpperCase()]: 1 },
  vertexShader: /* glsl */`
    attribute float aAlong; attribute float aTurn; uniform float uTime, uBeat, uGrip; varying vec3 vAt, vWay; varying float vAlong, vTurn, vTip;
    ${NOISE}
    void main() {
      vec3 p = position, n = normal; vAlong = aAlong; vTurn = aTurn; vTip = 0.0; mat4 m = modelMatrix;
      #ifdef HAIR
        m = modelMatrix * instanceMatrix; vTip = position.y; vec3 root = m[3].xyz; float sway = sin(uTime * 1.3 + root.x * 0.7 + root.z * 0.9) * 0.5 + sin(uTime * 2.1 + root.y * 1.7) * 0.25; p.x += sway * vTip * vTip * 0.34; p.z += cos(uTime * 1.1 + root.y + root.x) * vTip * vTip * 0.2; vAlong = root.x * 0.3; vTurn = root.z * 0.1;
      #endif
      vec4 world = m * vec4(p, 1.0); vec3 way = normalize(mat3(m) * n);
      #ifdef LINING
        // It never stops trying to move whatever is in it further along
        #ifdef CHEST
          // Breathing. It would rather not stop.
          float throat = 0.0; world.xyz += way * (0.1 * sin(uTime * 1.1) - 0.04) * smoothstep(3.0, 9.0, aAlong);
        #else
          float throat = smoothstep(1.5, 4.5, aAlong) * (1.0 - smoothstep(17.0, 21.0, aAlong));
        #endif
        float squeeze = pow(max(0.0, sin(aAlong * 0.8 - uTime * 3.2)), 4.0); world.xyz += way * (squeeze * 0.17 * throat + (1.0 - throat) * (0.05 + 0.05 * uBeat + uGrip * 0.22) * noise(world.xyz * 0.45 + uTime * 0.12));
      #endif
      #ifdef LUMP
        world.xyz += way * (0.03 * uBeat + 0.03 * sin(uTime * 2.0 + world.x));
      #endif
      vAt = world.xyz; vWay = way; gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uLamp, uGlow; uniform float uCarries; uniform float uTime, uTide, uBeat, uGrip; uniform vec3 uFog; varying vec3 vAt, vWay; varying float vAlong, vTurn, vTip;
    ${NOISE}
    float folds(vec3 p) {
      #ifdef LINING
        float stomach = smoothstep(18.0, 23.0, vAlong), wander = noise(p * 0.35) * 5.0;
        #ifdef CHEST
          // Meat, in strands, all going the same way round, and the odd thing holding it together
          float strands = sin(vAlong * 21.0 + noise(p * 0.8) * 9.0 + sin(vTurn * 25.0) * 1.4), sheets = noise(vec3(vAlong * 1.7, vTurn * 9.0, 1.0)); return (0.5 + 0.5 * strands) * 0.4 + sheets * 0.5 + fbm(p * 2.2) * 0.4;
        #endif
        float across = sin(vTurn * 6.2831853 * 13.0 + wander), round = sin(vAlong * 3.6 + noise(p * 0.9) * 2.4), rugae = 1.0 - sqrt(across * across + 0.02), rings = 1.0 - sqrt(round * round + 0.02); return mix(pow(max(rings, 0.0), 2.2) * 0.8, pow(max(rugae, 0.0), 1.6), stomach) + fbm(p * 2.6) * 0.42;
      #else
        return noise(p * 2.2) * 0.42 + noise(p * 5.3 + 3.1) * 0.1;
      #endif
    }
    void main() {
      vec3 n = normalize(vWay), eye = normalize(cameraPosition - vAt); if (dot(n, eye) < 0.0) n = -n; float h = folds(vAt), near = length(cameraPosition - vAt);
      // Lean it by how fast the height of it changes across the screen
      vec3 px = dFdx(vAt), py = dFdy(vAt), a = cross(py, n), b = cross(n, px); float area = dot(px, a), tall = 0.34 * smoothstep(26.0, 3.0, near); vec3 bend = sign(area) * (dFdx(h) * a + dFdy(h) * b); n = normalize(abs(area) * n - clamp(bend * tall, -abs(area) * 2.0, abs(area) * 2.0));
      float vein = 1.0 - abs(noise(vAt * 1.15 + 4.0) * 2.0 - 1.0), thread = 1.0 - abs(noise(vAt * 3.3 + 9.0) * 2.0 - 1.0); vein = smoothstep(0.9, 1.0, vein) + smoothstep(0.93, 1.0, thread) * 0.6;
      vec3 deep = vec3(0.008, 0.035, 0.19), mid = vec3(0.03, 0.17, 0.62), pale = vec3(0.24, 0.6, 0.98), skin = mix(deep, mid, smoothstep(0.1, 0.75, h)); skin = mix(skin, pale, smoothstep(0.75, 1.35, h) * 0.62); skin = mix(skin, vec3(0.14, 0.03, 0.42), vein * 0.55);
      #ifdef HAIR
        skin = mix(mid * 0.7, vec3(0.42, 0.85, 1.0), smoothstep(0.2, 1.0, vTip));
      #endif
      #ifdef LUMP
        skin = mix(skin, vec3(0.05, 0.25, 0.8), 0.4);
      #endif
      // Lit from wherever the head is, from under the sea, and a bit from inside itself
      float facing = max(0.0, dot(n, eye)), lamp = facing / (1.0 + near * near * 0.02), wet = pow(facing, 60.0) * 1.1 + pow(facing, 14.0) * 0.16, rim = pow(1.0 - facing, 3.0), pool = exp(-max(0.0, vAt.y - uTide) * 0.42) * (0.55 + 0.45 * max(0.0, -n.y + 0.4));
      vec3 lit = skin * (0.3 + lamp * 1.5) + vec3(0.6, 0.9, 1.0) * wet * smoothstep(20.0, 1.0, near) * (0.45 + 0.55 * noise(vAt * 7.0 + vec3(0.0, uTime * 0.25, 0.0))) + vec3(0.03, 0.2, 0.75) * rim * 0.5 + vec3(0.03, 0.62, 0.95) * pool * (0.55 + 0.12 * sin(uTime * 2.3 + vAt.x * 3.0 + vAt.z * 2.0)); lit += vec3(0.02, 0.1, 0.42) * vein * uBeat; vec3 to = uLamp - vAt; float gap = length(to); lit += (skin * 1.6 + 0.12) * uGlow * (0.35 + 0.65 * max(0.0, dot(n, to / gap))) / (1.0 + gap * gap / uCarries); lit *= 1.0 + uGrip * 0.35;
      gl_FragColor = vec4(mix(lit, uFog, 1.0 - exp(-near * near * 0.0016)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
})
/** The sea. It is not as deep as it looks, and it does not have to be. */
const acid = () => new ShaderMaterial({
  uniforms: life, transparent: true, side: DoubleSide, depthWrite: false,
  vertexShader: /* glsl */`uniform float uTime; uniform vec3 uLean; varying vec3 vAt; varying float vHigh; void main() { vec3 p = position; float d = length(p.xz); vHigh = sin(p.x * 1.1 + uTime * 1.3) * 0.05 + sin(p.z * 1.6 - uTime * 1.7) * 0.04 + sin((p.x + p.z) * 2.7 + uTime * 2.3) * 0.018; p.y += vHigh + (p.x * uLean.x + p.z * uLean.z) * 0.32; vec4 world = modelMatrix * vec4(p, 1.0); vAt = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }`,
  fragmentShader: /* glsl */`uniform float uTime; uniform vec3 uFog; varying vec3 vAt; varying float vHigh; ${NOISE}
    void main() {
      vec3 eye = cameraPosition - vAt; float near = length(eye); eye /= near; vec3 px = dFdx(vAt), py = dFdy(vAt), n = normalize(cross(px, py)); if (n.y < 0.0) n = -n; vec2 s = vec2(noise(vAt * 2.2 + vec3(uTime * 0.5, 0.0, 0.0)), noise(vAt.zxy * 2.2 - vec3(0.0, uTime * 0.6, 0.0))) - 0.5; n = normalize(n + vec3(s.x, 0.0, s.y) * 0.5);
      float fresnel = pow(1.0 - abs(dot(n, eye)), 3.0), swirl = fbm(vec3(vAt.xz * 0.7, uTime * 0.16) + fbm(vec3(vAt.zx * 0.9, uTime * 0.1)) * 1.7), froth = smoothstep(0.66, 0.74, noise(vec3(vAt.xz * 3.6, uTime * 0.3)) * 0.6 + swirl * 0.55), spark = pow(max(0.0, dot(reflect(-eye, n), vec3(0.0, 1.0, 0.0))), 40.0);
      vec3 c = mix(vec3(0.0, 0.16, 0.6), vec3(0.03, 0.75, 1.0), swirl); c += vec3(0.5, 1.0, 1.0) * froth * 0.55 + vec3(0.2, 0.6, 1.0) * fresnel * 0.8 + vec3(0.7, 1.0, 1.0) * spark * 0.4 + vHigh * 1.6;
      gl_FragColor = vec4(mix(c, uFog, 1.0 - exp(-near * near * 0.0014)), 0.8 + 0.18 * fresnel);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
})
/** The attributes the lining has, for anything that is made of the same stuff and is not part of it */
/** A ball in one piece. As it comes, every triangle has corners of its own, and they come apart as soon as anything moves. */
const ball = (n: number) => { const g = new IcosahedronGeometry(1, n); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const whole = mergeVertices(g, 1e-4); g.dispose(); whole.computeVertexNormals(); return whole }
const alive = (shape: BufferGeometry) => { const n = shape.getAttribute('position').count; shape.setAttribute('aAlong', new BufferAttribute(new Float32Array(n).fill(30), 1)); shape.setAttribute('aTurn', new BufferAttribute(Float32Array.from({ length: n }, (_, i) => shape.getAttribute('position').getX(i)), 1)); return shape }
/** Somewhere it hurts: a crop of blisters, with something lit in the biggest */
function Sore({ which, material }: { which: number; material: ShaderMaterial }) {
  const { at: spot, way } = SORES[which], root = useRef<Group>(null), glow = useRef<Mesh>(null), shape = useMemo(() => alive(ball(11)), []), turn = useMemo(() => new Quaternion().setFromUnitVectors(UP, way), [way]), crop = useMemo(() => { const luck = luckOf(91 + which * 7); return Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + luck(), r = 0.3 + luck() * 0.28, s = 0.1 + luck() * 0.12; return [Math.cos(a) * r, 0.02, Math.sin(a) * r, s] as const }) }, [which])
  useEffect(() => () => shape.dispose(), [shape])
  useFrame(({ clock }) => { const since = (performance.now() - (colossal.gut?.sores[which] || -1e9)) / 1000, hit = Math.exp(-since * 3.2), lit = since < 24 ? 1 : 0, s = 1 + Math.sin(clock.elapsedTime * 2.6 + which * 2) * 0.06 + hit * 0.35; root.current?.scale.set(s * (1 + hit * 0.2), s * (1 - hit * 0.45), s * (1 + hit * 0.2)); const m = glow.current?.material as MeshStandardMaterial | undefined; if (m) { m.emissive.set(lit ? '#c9fbff' : '#1f8dff'); m.emissiveIntensity = 0.42 + Math.sin(clock.elapsedTime * 3.4 + which) * 0.2 + hit * 3 + lit * 0.9 } })
  return <group position={spot} quaternion={turn}><group ref={root}>
    <mesh ref={glow} position={[0, 0.2, 0]} scale={[0.25, 0.24, 0.25]} raycast={nothing}><icosahedronGeometry args={[1, 14]} /><meshStandardMaterial color="#1a4fd8" roughness={0.1} metalness={0.15} transparent opacity={0.92} envMap={daylight()} envMapIntensity={0.9} /></mesh>
    <mesh geometry={shape} material={material} position={[0, -0.06, 0]} scale={[0.52, 0.16, 0.52]} raycast={nothing} />{crop.map(([x, y, z, s], i) => <mesh key={i} geometry={shape} material={material} position={[x, y, z]} scale={s} raycast={nothing} />)}
  </group></group>
}
interface Afloat { x: number; z: number; spin: number; turn: Quaternion; low: number }
/** What other people have swallowed. It has been in here a while. */
function Leftovers() {
  const roots = useRef<Array<Group | null>>([]), gone = useMemo(() => TINTS.map(t => plastic({ color: new Color(t).lerp(new Color('#1c4fae'), 0.42), roughness: 0.5 })), []), car = useMemo(() => rideShape('car', '#b7352b'), []), hull = useMemo(() => plastic({ color: '#7fa6e0', roughness: 0.55 }), [])
  const things = useMemo<{ kind: BrickKind | 'car'; tint: number; at: Afloat }[]>(() => { const luck = luckOf(37), put = (kind: BrickKind | 'car', tint: number, x: number, z: number, low: number) => ({ kind, tint, at: { x: x + GUT.x, z: z + GUT.z, spin: (luck() - 0.5) * 0.14, low, turn: new Quaternion().setFromAxisAngle(w.set(luck() - 0.5, luck() * 0.6, luck() - 0.5).normalize(), 0.4 + luck() * 1.2) } }); return [put('two-four', 0, 2.3, -3.6, 0.12), put('two-two', 2, -3.6, -2.4, 0.1), put('slope', 1, -4.4, 4.6, 0.1), put('pillar', 5, 1.4, 1.4, 0.25), put('window', 3, -0.4, -5, 0.3), put('two-two', 8, -6.4, 2.4, 0.12), put('car', 0, 0.2, -1.6, 0.36)] }, [])
  useFrame(({ clock, camera }, dt) => { const t = clock.elapsedTime, level = life.uTide.value; camera.getWorldPosition(v); things.forEach(({ at: a }, i) => {
    const node = roots.current[i]; if (!node) return
    // Drifts, keeps off the walls, and gets out of the way of anybody wading
    const dx = a.x - v.x, dz = a.z - v.z, far = Math.hypot(dx, dz); if (far < 1.5 && far > 0.01) { a.x += dx / far * dt * (1.5 - far) * 2; a.z += dz / far * dt * (1.5 - far) * 2 } a.x += (Math.sin(t * 0.13 + i * 2) * 0.12 + life.uLean.value.x) * dt; a.z += (Math.cos(t * 0.11 + i * 1.3) * 0.12 + life.uLean.value.z) * dt; w.set(a.x, level, a.z); const out = stomach.wall(w) + 0.9; if (out > 0) { stomach.inward(w, v); a.x += v.x * Math.min(out, dt * 2); a.z += v.z * Math.min(out, dt * 2) }
    node.position.set(a.x, level - a.low + Math.sin(t * 0.9 + i) * 0.06, a.z); node.quaternion.setFromAxisAngle(UP, t * a.spin).multiply(q.setFromAxisAngle(w.set(1, 0, 0.4).normalize(), Math.sin(t * 0.7 + i * 1.9) * 0.12)).multiply(a.turn)
  }) })
  return <>{things.map(({ kind, tint }, i) => <group key={i} ref={g => { roots.current[i] = g }} scale={8.6}>{kind === 'car' ? <><mesh geometry={car.body} material={hull} raycast={nothing} />{[-1, 1].map(s => <mesh key={s} geometry={car.spin!} material={hull} position={[s * 0.073, 0.03, -0.095]} raycast={nothing} />)}</> : <mesh geometry={shapeOf(kind)} material={gone[tint]} raycast={nothing} />}</group>)}</>
}
const wallOf = (bag: Passage) => { const l = bag.lining(), g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(l.at, 3)); g.setAttribute('normal', new BufferAttribute(l.way, 3)); g.setAttribute('aAlong', new BufferAttribute(l.along, 1)); g.setAttribute('aTurn', new BufferAttribute(l.turn, 1)); g.setIndex(new BufferAttribute(l.faces, 1)); g.computeBoundingSphere(); return g }
/** Its own metres, whatever anybody else's are, and a mark on the wall for everybody in there to see by */
const lamp = (at: Vector3, colour: string, strong: number, carries: number) => { life.uLamp.value.copy(at); life.uGlow.value.set(colour).multiplyScalar(strong); life.uCarries.value = carries }

// ---- The way in ------------------------------------------------------------------------------------------
/** Two rows of them, and a tongue. It shuts behind whoever has just come in, and then it swallows. */
/** A bedroom, from a long way back in somebody's face, with no glasses on */
const outside = (() => { let made: CanvasTexture | null = null; return () => { if (made) return made; const c = document.createElement('canvas'); c.width = 128; c.height = 76; const p = c.getContext('2d')!; p.fillStyle = '#7b4a25'; p.fillRect(0, 0, 128, 76); p.filter = 'blur(3px)'; for (let i = 0; i < 12; i++) { p.fillStyle = i % 2 ? '#86542b' : '#5e351a'; p.fillRect(i * 11, 0, 10, 50) } p.fillStyle = '#c9826f'; p.fillRect(28, 6, 72, 32); p.fillStyle = '#5a2f7a'; p.fillRect(28, 18, 72, 20); for (let i = 0; i < 9; i++) { p.fillStyle = ['#ffd27a', '#8fe0ff', '#ff9ad0'][i % 3]; p.fillRect(33 + i * 7.4, 14 + (i * 5 % 3) * 7, 4, 4) } p.fillStyle = '#ffe2b0'; for (let y = 8; y < 38; y += 4) p.fillRect(28, y, 72, 1); p.fillStyle = '#2b1440'; p.fillRect(0, 46, 128, 8); p.fillStyle = '#2f8a3a'; p.fillRect(0, 53, 128, 23); made = new CanvasTexture(c); made.colorSpace = SRGBColorSpace; return made } })()
function Mouth({ lump }: { lump: ShaderMaterial }) {
  const top = useRef<Group>(null), jaw = useRef<Group>(null), light = useRef<Mesh>(null), tongue = useRef<Group>(null), dangle = useRef<Group>(null), at0 = stomach.rings[0].at, shapes = useMemo(() => {
    const kit = new Kit(), one = (up: boolean) => { for (let i = 0; i < 11; i++) { const a = (i - 5) / 5.4 * 1.45, wide = Math.abs(i - 5) < 2 ? 0.33 : Math.abs(i - 5) < 3 ? 0.27 : 0.34, long = Math.abs(i - 5) === 2 ? 0.62 : 0.5, x = Math.sin(a) * 1.28, z = Math.cos(a) * 0.95, y = up ? -1 : 1; const tooth = new SphereGeometry(1, 20, 16), spot = tooth.getAttribute('position'); for (let k = 0; k < spot.count; k++) { const px = spot.getX(k), py = spot.getY(k), pz = spot.getZ(k), sq = (n: number) => Math.sign(n) * Math.abs(n) ** 0.55, cusp = Math.abs(i - 5) > 2 && py * y > 0 ? 0.08 * Math.cos(px * 5) * Math.cos(pz * 5) : 0; spot.setXYZ(k, sq(px) * wide / 2, sq(py) * long / 2 + cusp * y, sq(pz) * (Math.abs(i - 5) > 2 ? 0.16 : 0.085)) } tooth.computeVertexNormals(); kit.shape(tooth, i === 7 && !up ? '#e8c65a' : '#dfe6f2', [x, y * long * 0.42, z], [0, a, 0]) } return kit.build() }, up = one(true), down = one(false)
    const gum = (up: boolean) => { const line = new CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const a = (i - 6) / 6 * 1.6; return new Vector3(Math.sin(a) * 1.32, (up ? 1 : -1) * 0.1, Math.cos(a) * 0.98) })); return alive(new TubeGeometry(line, 48, 0.21, 12)) }
    const lick = new SphereGeometry(1, 40, 30), spot = lick.getAttribute('position'); for (let i = 0; i < spot.count; i++) { const x = spot.getX(i), y = spot.getY(i), z = spot.getZ(i); spot.setXYZ(i, x * 0.98, y * 0.36 - (y > 0 ? 0.13 * Math.exp(-x * x * 40) : 0) + (z < 0 ? -z * z * 0.25 : 0), z * 2.3) } lick.computeVertexNormals()
    // Somebody was having these straightened. It is the first good thing about any of this: there is something to get hold of
    const brace = (up: boolean) => { const kit = new Kit(), y = up ? -0.16 : 0.16; for (let i = 0; i < 9; i++) { const a = (i - 4) / 5.4 * 1.45; kit.shape(new RoundedBoxGeometry(0.13, 0.13, 0.05, 2, 0.015), '#c9ced1', [Math.sin(a) * 1.13, y, Math.cos(a) * 0.82], [0, a, 0]).ball(0.022, i % 2 ? '#ff5cb8' : '#4fdcff', [Math.sin(a) * 1.1, y, Math.cos(a) * 0.79]) } for (const x of [-0.42, 0.42]) { kit.shape(new TubeGeometry(new CatmullRomCurve3([[-0.17, 0, 0], [-0.17, 0, -0.17], [0.17, 0, -0.17], [0.17, 0, 0]].map(p => new Vector3(...p as [number, number, number])), false, 'catmullrom', 0.08), 30, 0.03, 10), '#ffc93c', [x, y, 0.8]) } kit.shape(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const a = (i - 6) / 8 * 1.45; return new Vector3(Math.sin(a) * 1.1, y, Math.cos(a) * 0.79) })), 40, 0.012, 6), '#aab3b9', [0, 0, 0]); return kit.build() }
    return { ironUp: brace(true), ironDown: brace(false), up, down, high: gum(true), low: gum(false), lick: alive(lick), drop: alive(new LatheGeometry([[0.0001, -0.85], [0.15, -0.8], [0.23, -0.66], [0.21, -0.48], [0.13, -0.3], [0.11, -0.12], [0.18, 0], [0.4, 0.14]].map(([x, y]) => new Vector2(x, y)), 26)) }
  }, []), enamel = useMemo(() => plastic({ color: '#cfdcf4', roughness: 0.18, envMapIntensity: 0.8 }), []), metal = useMemo(() => plastic({ roughness: 0.25, metalness: 0.55, envMapIntensity: 0.9 }), [])
  useEffect(() => () => { for (const g of Object.values(shapes)) g.dispose(); enamel.dispose(); metal.dispose() }, [shapes, enamel, metal])
  useFrame(({ clock }) => {
    const g = colossal.gut, t = clock.elapsedTime; if (!g) return; const shut = g.way && g.been < 2 ? Math.min(1, Math.max(0, (TEETH.waits - g.way.wait) / 0.9)) : 1, pulled = jaws.open(g.who), hard = jaws.strain(g.who), open = Math.max(1 - shut ** 2, pulled), chew = shut >= 1 ? 0.03 * Math.max(0, Math.sin(t * 1.6)) : 0; if (top.current) top.current.position.y = at0.y + 0.44 + open * TEETH.opens + chew + (hard ? Math.sin(t * 47) * 0.008 : 0); if (jaw.current) jaw.current.position.y = at0.y - 0.44 - open * TEETH.opens - chew - (hard ? Math.sin(t * 43) * 0.008 : 0); if (light.current) { light.current.scale.y = Math.max(0.001, open); light.current.visible = open > 0.01 }
    if (tongue.current) { tongue.current.rotation.set(0.05 + (1 - open) * 0.16 + Math.sin(t * 1.9) * 0.02, 0, Math.sin(t * 1.3) * 0.05) } if (dangle.current) dangle.current.rotation.set(Math.sin(t * 2.3) * 0.2 + (g.way ? 0.3 * Math.sin(t * 24) * shut : 0), 0, Math.sin(t * 1.7) * 0.16)
  })
  return <group name="mouth">
    {([[top, shapes.up, shapes.high, shapes.ironUp], [jaw, shapes.down, shapes.low, shapes.ironDown]] as const).map(([ref, teeth, gum, iron], i) => <group key={i} ref={ref} position={[at0.x, at0.y, at0.z - 0.35]}><mesh geometry={teeth} material={enamel} raycast={nothing} /><mesh geometry={iron} material={metal} raycast={nothing} /><mesh geometry={gum} material={lump} position={[0, i ? -0.12 : 0.12, 0]} raycast={nothing} /></group>)}
    <mesh ref={light} position={[at0.x, at0.y, at0.z + 0.74]} rotation={[0, Math.PI, 0]} raycast={nothing}><planeGeometry args={[2.2, 1.3]} /><meshBasicMaterial map={outside()} color={[1.25, 1.2, 1.1]} toneMapped={false} fog={false} /></mesh>
    <group ref={tongue} position={[0.3, at0.y - 1.4, at0.z - 2.1]}><mesh geometry={shapes.lick} material={lump} raycast={nothing} /></group>
    <group ref={dangle} position={[0.12, 39.75, GUT.z + 0.95]}><mesh geometry={shapes.drop} material={lump} raycast={nothing} /></group>
  </group>
}

// ---- A bootlace, and lunch ----------------------------------------------------------------------------------
/** Down the middle of the throat, and then straight down, to about where somebody could jump for it if the tide were in */
function Bootlace() {
  const made = useMemo(() => { const points: Vector3[] = []; for (let s = SLIDE.from + 0.8; s < SLIDE.to + 6; s += 1.1) { const p = new Vector3(); stomach.middle(s, p); if (p.y < LACE.high + 1 && points.length) break; points.push(p.add(w.set(Math.sin(s * 1.7) * 0.07, 0, Math.cos(s * 1.3) * 0.07))) } for (let y = LACE.high; y > LACE.low; y -= 1.4) points.push(new Vector3(LACE.x + Math.sin(y) * 0.05, y, LACE.z + Math.cos(y * 1.3) * 0.05)); points.push(new Vector3(LACE.x, LACE.low - 0.2, LACE.z)); const line = new CatmullRomCurve3(points), kit = new Kit(); for (let i = 0; i < 2; i++) { const twist = new CatmullRomCurve3(Array.from({ length: 160 }, (_, k) => { const p = line.getPointAt(k / 159), a = k * 0.9 + i * Math.PI; return p.add(w.set(Math.cos(a) * 0.045, 0, Math.sin(a) * 0.045)) })); kit.shape(new TubeGeometry(twist, 420, 0.062, 7), i ? '#e9e4d8' : '#c4412c', [0, 0, 0]) }
    for (let y = LACE.low + 1; y < LACE.high; y += 1.6) kit.ball(0.17, '#d8cfb8', [LACE.x, y, LACE.z]); kit.tube([0.085, 0.075, 0.6], '#d5a13a', [LACE.x, LACE.low - 0.45, LACE.z]); return kit.build() }, []), skin = useMemo(() => plastic({ roughness: 0.85, envMapIntensity: 0.15, emissive: '#1c2f66', emissiveIntensity: 0.5 }), []); useEffect(() => () => { made.dispose(); skin.dispose() }, [made, skin])
  return <mesh geometry={made} material={skin} raycast={nothing} frustumCulled={false} name="bootlace" />
}
/** Everything else they have had: bricks, and whatever was parked too near them. It bobs. */
const MOUTHFULS = 16, brickTints = () => TINTS.map(t => plastic({ color: t, roughness: 0.3, envMapIntensity: 0.25 }))
function Swallowed() {
  const bricks = useRef<Array<Mesh | null>>([]), cars = useRef<Array<Group | null>>([]), tints = useMemo(brickTints, []), skin = useMemo(() => plastic({ envMapIntensity: 0.3 }), []), fleet = useMemo(() => HOMES.map(({ kind }, i) => ({ kind, ...rideShape(kind, rideTint(i)) })), []), dir = useMemo(() => new Vector3(), [])
  useEffect(() => () => { for (const m of [...tints, skin]) m.dispose(); for (const f of fleet) for (const g of [f.body, f.glass, f.spin, f.glow, f.tail, f.top]) g?.dispose() }, [tints, skin, fleet])
  useFrame(({ clock, camera }) => {
    const g = colossal.gut, t = clock.elapsedTime; if (!g) return; let n = 0; const seen = new Set<number>(), way = g.way
    for (const one of game.holds.get(g.who) ?? []) {
      if ('ride' in one) { const node = cars.current[one.ride]; seen.add(one.ride); if (!node) continue; node.visible = true; afloat(one.n, gut.clock, node.position); node.position.y -= 0.62 + (HOMES[one.ride].kind === 'plane' ? 1 : 0); node.rotation.set(Math.sin(t * 0.7 + one.n) * 0.13, one.n * 1.9 + t * 0.03, Math.cos(t * 0.8 + one.n) * 0.14); continue }
      const m = bricks.current[n]; if (!m) continue; n++; m.visible = true; m.geometry = shapeOf(one.brick); m.material = tints[one.tint]; afloat(one.n, gut.clock, m.position); m.position.y -= 0.12; m.rotation.set(Math.sin(t * 0.9 + one.n) * 0.4, one.n * 2.4 + t * 0.08, Math.cos(t * 0.6 + one.n * 2) * 0.4)
    }
    // Whoever is in one has it round them: nose up the throat, or nose to the teeth
    if (way?.car !== undefined) { const node = cars.current[way.car]; if (node) { seen.add(way.car); node.visible = true; if (way.up) { stomach.middle(way.along, v); stomach.middle(way.along - 1.2, dir); dir.sub(v).normalize() } else dir.set(0, 0, 1); node.quaternion.setFromUnitVectors(w.set(0, 0, -1), dir); if (!way.up) node.rotation.set(0, Math.PI, 0); camera.getWorldPosition(node.position).sub(w.set(...SEATS[HOMES[way.car].kind][0]).multiplyScalar(10).applyQuaternion(node.quaternion)) } }
    for (; n < MOUTHFULS; n++) { const m = bricks.current[n]; if (m) m.visible = false } cars.current.forEach((node, i) => { if (node && !seen.has(i)) node.visible = false })
  })
  return <group name="swallowed">{Array.from({ length: MOUTHFULS }, (_, i) => <mesh key={i} ref={m => { bricks.current[i] = m }} scale={10} visible={false} raycast={nothing} />)}
    {fleet.map((f, i) => <group key={i} ref={g => { cars.current[i] = g }} scale={10} visible={false}><mesh geometry={f.body} material={skin} raycast={nothing} />{f.spin && WHEELS[f.kind].map(({ at: p }, k) => <mesh key={k} geometry={f.spin!} material={skin} position={p} raycast={nothing} />)}{f.kind === 'heli' && f.spin && <mesh geometry={f.spin} material={skin} position={[0, 0.25, 0]} raycast={nothing} />}{f.top && <mesh geometry={f.top} material={skin} position={[0, 0.111, 0]} raycast={nothing} />}{f.glass && <mesh geometry={f.glass} raycast={nothing}><meshStandardMaterial vertexColors transparent opacity={0.3} roughness={0.05} side={2} depthWrite={false} /></mesh>}{f.glow && <mesh geometry={f.glow} raycast={nothing}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>}</group>)}</group>
}
// ---- Whoever was in here before ---------------------------------------------------------------------------
const DRAG = 7.5
/** Sat down with his back to it, one leg out, on what he says is his last one. It goes in the front and comes out of everywhere else. */
function Smoker() {
  const chin = useRef<Group>(null), arm = useRef<Group>(null), fore = useRef<Group>(null), hand = useRef<Group>(null), tip = useRef<Mesh>(null), ribs = useRef<Group>(null), wisp = useRef(0), told = useRef({ out: 0 }), stuff = useMemo(() => {
    // His hat is still on, and the packet is where he can reach it. The rest of them are round his feet.
    const kit = new Kit(), BAND = '#7c2f22'; kit.shape(new LatheGeometry([[0.0001, 0.2], [0.05, 0.215], [0.1, 0.2], [0.135, 0.175], [0.15, 0.03], [0.156, 0.018], [0.24, 0.004], [0.275, 0.018], [0.28, 0.024], [0.27, 0.026], [0.15, 0.014]].map(([x, y]) => new Vector2(x, y)), 36).scale(1, 1, 1.12), '#3d3f46', [0, 0, 0]).tube([0.154, 0.157, 0.04], BAND, [0, 0.046, 0], undefined, 36); const hat = kit.build()
    kit.box([0.055, 0.085, 0.022], '#f2efe6', [0, 0.0425, 0]).box([0.0555, 0.03, 0.0225], '#c8402c', [0, 0.07, 0]).box([0.0555, 0.004, 0.0226], '#2a2f34', [0, 0.045, 0]); for (const [i, x] of [-0.015, 0, 0.014].entries()) kit.tube([0.004, 0.004, 0.02], '#d9a45c', [x, 0.09 + i * 0.002, 0], undefined, 8); const packet = kit.build(), luck = luckOf(77)
    for (let i = 0; i < 17; i++) { const a = luck() * 6.3, r = 0.1 + luck() * 0.42; kit.tube([0.0042, 0.0042, 0.02], '#d9a45c', [Math.cos(a) * r, 0.005, Math.sin(a) * r], [Math.PI / 2, 0, luck() * 6], 8).tube([0.0045, 0.0036, 0.009], '#e9e6dd', [Math.cos(a) * r + 0.012, 0.0055, Math.sin(a) * r + 0.004], [Math.PI / 2, 0, luck() * 6], 8) } return { hat, packet, ends: kit.build() }
  }, []), felt = useMemo(() => plastic({ roughness: 0.92, envMapIntensity: 0.15 }), [])
  useEffect(() => () => { for (const g of Object.values(stuff)) g.dispose(); felt.dispose() }, [stuff, felt])
  useFrame(({ clock, camera }, dt) => {
    // ---- Up, a long one, down, hold it, and out
    const t = clock.elapsedTime, k = t % DRAG, ease = (a: number, b: number) => { const n = Math.min(1, Math.max(0, (k - a) / (b - a))); return n * n * (3 - 2 * n) }, up = ease(0.6, 1.7) * (1 - ease(3.2, 4.3)), pull = ease(1.7, 2.1) * (1 - ease(2.9, 3.2)), out = ease(4.3, 4.6) * (1 - ease(6, 6.8))
    if (arm.current) arm.current.rotation.set(-0.62 - up * 0.42, 0, 0.32 - up * 0.1); if (fore.current) fore.current.rotation.set(-0.75 - up * 1.4, 0, -up * 0.36); if (hand.current) hand.current.rotation.set(-0.35 + up * 0.35, 0, 0.1); if (ribs.current) ribs.current.scale.setScalar(1 + pull * 0.03 + Math.sin(t * 1.4) * 0.006)
    if (chin.current) { chin.current.getWorldPosition(w); camera.getWorldPosition(v); const near = v.distanceTo(w) < 4.6, side = near ? Math.max(-1, Math.min(1, Math.atan2(v.x - w.x, v.z - w.z) - SMOKER.yaw)) : 0; chin.current.rotation.y += (side * 0.8 - chin.current.rotation.y) * Math.min(1, dt * 2); chin.current.rotation.x = 0.06 - out * 0.22 + (near ? -0.06 : 0.05) + Math.sin(t * 0.7) * 0.02 }
    const lit = 0.55 + pull * 2.6 + Math.sin(t * 13) * 0.07; if (tip.current) { ((tip.current.material) as unknown as { color: Color }).color.setRGB(2.1 * lit, 0.42 * lit, 0.06 * lit); tip.current.getWorldPosition(w); lamp(w, '#ff7a2a', 0.5 + pull * 1.5, 1.4) }
    if ((wisp.current -= dt) <= 0 && tip.current) { wisp.current = 0.05; specks.add(w, v.set((Math.random() - 0.5) * 0.02, 0.16 + Math.random() * 0.05, (Math.random() - 0.5) * 0.02), { life: 1.8 + Math.random(), size: 0.008, grows: 0.05, drag: 0.35, colour: [0.42, 0.45, 0.52], alpha: 0.13 }) }
    if (out > 0.05 && chin.current && (told.current.out -= dt) <= 0) { told.current.out = 0.045; const s = Math.sin(SMOKER.yaw + chin.current.rotation.y), c = Math.cos(SMOKER.yaw + chin.current.rotation.y); chin.current.localToWorld(w.set(0, -0.1, 0.2)); specks.add(w, v.set(s * 0.5 + (Math.random() - 0.5) * 0.14, 0.05 + Math.random() * 0.08, c * 0.5 + (Math.random() - 0.5) * 0.14), { life: 1.5 + Math.random() * 1.2, size: 0.03, grows: 0.17, drag: 1.3, colour: [0.4, 0.43, 0.5], alpha: 0.1 * out }); // He has no lungs. It has to go somewhere.
      if (ribs.current && Math.random() < 0.7) { ribs.current.localToWorld(w.set((Math.random() - 0.5) * 0.34, (Math.random() - 0.3) * 0.3, 0.1)); specks.add(w, v.set((Math.random() - 0.5) * 0.12 + s * 0.06, 0.08, (Math.random() - 0.5) * 0.12 + c * 0.06), { life: 1.4 + Math.random(), size: 0.02, grows: 0.1, drag: 1, colour: [0.4, 0.43, 0.5], alpha: 0.1 }) } }
  })
  const limb = (of: 'upper' | 'fore', long: number, fat = 1.15) => <group position={[0, -long / 2, 0]} scale={[fat, long, fat]}><Bone of={`${of}-metre`} /></group>
  return <group position={SMOKER.at} rotation={[0, SMOKER.yaw, 0]} name="smoker">
    <group position={[0, -0.07, -0.05]} rotation={[-0.2, 0, 0.04]}>
      <group ref={ribs} position={[0, 0.36, 0]}><BoneTrunk /></group><group ref={chin} position={[0, 0.88, 0.05]}><Skull slack={0.12} /><SkullEyes colour="#ffb45e" /><group position={[0, 0.165, -0.024]} rotation={[-0.16, 0, 0.12]} scale={[1.2, 1.12, 1.2]}><mesh geometry={stuff.hat} material={felt} raycast={nothing} /></group></group>
      {/* The one he does it with */}
      <group ref={arm} position={[-0.24, 0.6, 0]}>{limb('upper', 0.3)}<group ref={fore} position={[0, -0.3, 0]}>{limb('fore', 0.28)}<group ref={hand} position={[0, -0.29, 0]}><group rotation={[-Math.PI / 2, 0, Math.PI / 2]} scale={0.9}><BoneHand /><group position={[-0.002, -0.016, -0.1]} rotation={[0, 0, 0.1]}><mesh position={[0, -0.03, 0]} raycast={nothing}><cylinderGeometry args={[0.0052, 0.0052, 0.03, 10]} /><meshStandardMaterial color="#d9a45c" roughness={0.9} /></mesh><mesh position={[0, 0.01, 0]} raycast={nothing}><cylinderGeometry args={[0.005, 0.005, 0.05, 10]} /><meshStandardMaterial color="#f2efe6" roughness={0.9} /></mesh><mesh ref={tip} position={[0, 0.038, 0]} raycast={nothing}><sphereGeometry args={[0.0062, 12, 8]} /><meshBasicMaterial toneMapped={false} /></mesh></group></group></group></group></group>
      <group position={[0.24, 0.6, 0]} rotation={[-0.35, 0, 0.3]}>{limb('upper', 0.3)}<group position={[0, -0.3, 0]} rotation={[-0.95, 0, -0.35]}>{limb('fore', 0.28)}<group position={[0, -0.3, 0]} rotation={[-0.2, 0, 0]}><group rotation={[-Math.PI / 2, 0, Math.PI / 2]} scale={[-0.9, 0.9, 0.9]}><BoneHand /></group></group></group></group>
    </group>
    {/* One leg out, one leg up */}
    <group position={[0.11, 0.09, 0]} rotation={[-1.5, 0, 0.14]}>{limb('upper', 0.44, 1.6)}<group position={[0, -0.45, 0]} rotation={[0.06, 0, 0]}>{limb('fore', 0.42, 1.4)}<Foot /></group></group>
    <group position={[-0.11, 0.09, 0]} rotation={[-2.32, 0, -0.12]}>{limb('upper', 0.44, 1.6)}<group position={[0, -0.45, 0]} rotation={[1.95, 0, 0]}>{limb('fore', 0.42, 1.4)}<Foot /></group></group>
    <group position={[0.36, 0.01, 0.24]} rotation={[0, 0.7, 0]}><mesh geometry={stuff.packet} material={felt} raycast={nothing} /></group><mesh geometry={stuff.ends} material={felt} position={[-0.3, 0.012, 0.42]} raycast={nothing} />
  </group>
}
const Foot = () => <group position={[0, -0.44, 0.03]} rotation={[0, Math.PI, 0]} scale={[0.95, 1, 1.5]}><BoneHand /></group>

// ---- The chest -------------------------------------------------------------------------------------------
/** Pushes a ball about until it is an organ */
const grown = (n: number, shape: (p: Vector3) => void) => { const g = ball(n), spot = g.getAttribute('position'), p = new Vector3(); for (let i = 0; i < spot.count; i++) { shape(p.fromBufferAttribute(spot, i)); spot.setXYZ(i, p.x, p.y, p.z) } g.computeVertexNormals(); return alive(g) }
const pipe = (points: readonly (readonly [number, number, number])[], r: number) => alive(new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p))), 40, r, 14))
const ORGAN_SHAPE: Record<Organ, () => BufferGeometry> = {
  // A point at the bottom, two lumps at the top, and a crease to say where one half of it stops
  heart: () => grown(24, p => { const low = Math.max(0, -p.y), high = Math.max(0, p.y); p.x *= 1 - low * 0.42; p.z *= 0.86 - low * 0.2; p.x += low * low * 0.2; p.y *= 1.06; p.y += high * 0.2 * Math.abs(p.x) - high * 0.12; const crease = Math.exp(-((p.x + p.y * 0.35) ** 2) * 60) * 0.07; p.multiplyScalar(1 - crease) }),
  'left-lung': () => grown(22, p => { p.y *= 1.32; p.x *= 0.82 - Math.max(0, p.y) * 0.18; p.z *= 0.86; if (p.x > 0) p.x *= 0.62; const slit = Math.exp(-((p.y + p.z * 0.5 + 0.1) ** 2) * 130) * 0.1; p.multiplyScalar(1 - slit) }),
  'right-lung': () => grown(22, p => { p.y *= 1.32; p.x *= 0.82 - Math.max(0, p.y) * 0.18; p.z *= 0.86; if (p.x < 0) p.x *= 0.62; const slit = (Math.exp(-((p.y + p.z * 0.5 + 0.35) ** 2) * 130) + Math.exp(-((p.y - 0.3) ** 2) * 130)) * 0.1; p.multiplyScalar(1 - slit) }),
  liver: () => grown(18, p => { p.x *= 1.15; p.y *= 0.66 + p.x * 0.16; p.z *= 0.86; p.multiplyScalar(1 - Math.exp(-((p.x - 0.35) ** 2) * 70) * 0.08) }),
  kidney: () => grown(16, p => { p.y *= 1.2; p.z *= 0.72; p.x *= 0.78; p.x += Math.exp(-p.y * p.y * 7) * (p.x < 0 ? 0.3 : 0.1) }),
}
/** One of the things they were keeping in there. Goes down like a balloon, and stays down. */
const p1 = new Vector3()
function OrganThere({ which, material }: { which: Organ; material: ShaderMaterial }) {
  const { at: spot, r } = ORGAN[which], root = useRef<Group>(null), i = ORGANS.indexOf(which), shape = useMemo(ORGAN_SHAPE[which], [which]), s = useRef({ left: -1, hit: 9, flat: 0, drip: 0 }), scars = useMemo(() => { const luck = luckOf(500 + i * 31); return Array.from({ length: 6 }, () => { const a = luck() * 6.3, y = luck() * 1.3 - 0.6, k = Math.sqrt(Math.max(0, 1 - y * y)); const way = new Vector3(Math.cos(a) * k, y, Math.sin(a) * k + 0.1).normalize(), at = shape.getAttribute('position'), best = new Vector3(); let close = -2; for (let n = 0; n < at.count; n++) { const d = p1.fromBufferAttribute(at, n).normalize().dot(way); if (d > close) { close = d; best.fromBufferAttribute(at, n) } } return best }) }, [i, shape]), cuts = useRef<(Mesh | null)[]>([])
  useEffect(() => () => shape.dispose(), [shape])
  useFrame(({ clock }, dt) => {
    const g = colossal.gut, node = root.current, x = s.current; if (!g || !node) return; const left = fight.organsOf(g.who)[i], t = clock.elapsedTime; if (x.left >= 0 && left < x.left) x.hit = 0; x.left = left; x.hit += dt; x.flat += ((left <= 0 ? 1 : 0) - x.flat) * Math.min(1, dt * 1.6); const hit = Math.exp(-x.hit * 5), beat = life.uBeat.value, breath = Math.sin(t * 1.1), full = 1 - x.flat
    const wide = which === 'heart' ? 1 + beat * 0.12 * full : which.endsWith('lung') ? 1 + breath * 0.045 * full : 1 + beat * 0.02 * full, shake = hit * 0.06 * Math.sin(x.hit * 55); node.scale.set(r * (wide + shake) * (1 + x.flat * 0.12), r * (wide - hit * 0.12) * (1 - x.flat * 0.62), r * (wide + shake) * (1 - x.flat * 0.2)); node.position.set(spot.x, spot.y - x.flat * r * 0.5, spot.z); node.rotation.z = x.flat * 0.25 + shake
    const { stands } = ORGAN[which], many = left <= 0 ? 6 : Math.ceil((1 - left / stands) * 6 - 0.01); cuts.current.forEach((c, k) => { if (c) c.visible = k < many })
    if (many && (x.drip -= dt) <= 0) { x.drip = 0.5 / many * (left <= 0 ? 0.3 : 1); const from2 = scars[Math.floor(Math.random() * many)]; specks.add(node.localToWorld(w.copy(from2)), v.set((Math.random() - 0.5) * 0.3, 0.2 * Math.random(), (Math.random() - 0.2) * 0.4), { life: 1.3, size: 0.035 + Math.random() * 0.04, falls: 5, drag: 0.3, colour: [0.08, 0.3, 1.2], alpha: 0.9 }) }
  })
  return <group ref={root} position={spot} scale={r} name={which}><mesh geometry={shape} material={material} raycast={nothing} />
    {scars.map((p, k) => <mesh key={k} ref={m => { cuts.current[k] = m }} position={p} quaternion={new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), p.clone().normalize())} scale={[0.05, 0.2, 0.06]} visible={false} raycast={nothing}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#02061f" emissive="#1236c8" emissiveIntensity={0.5} roughness={0.1} /></mesh>)}</group>
}
/** Ribs, a backbone, and everything that goes in and out of a heart */
function Cage({ lump }: { lump: ShaderMaterial }) {
  const { bones, pipes } = useMemo(() => {
    const kit = new Kit(), at0 = new Vector3(), side = new Vector3(), up = new Vector3(), d = new Vector3(), spot = new Vector3(), PALE = '#c4d2ea'
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      const along = 7.2 + i * 1.2; chest.middle(along, at0); const way = chest.rings.find(r => r.along >= along)!.way; up.set(0, 1, 0).addScaledVector(way, -way.y).normalize(); side.crossVectors(way, up); const line: Vector3[] = []; for (let k = 0; k <= 14; k++) { const a = (0.06 + k / 14 * 0.72) * Math.PI; d.copy(up).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a) * s).normalize(); spot.copy(at0); for (let n = 0; n < 40; n++) { const gone = -chest.skin(spot); if (gone < 0.06) break; spot.addScaledVector(d, gone) } line.push(spot.clone().addScaledVector(way, Math.sin(k / 14 * Math.PI) * 0.5)) } kit.shape(new TubeGeometry(new CatmullRomCurve3(line), 40, 0.2, 10), PALE, [0, 0, 0])
    }
    for (let i = 0; i < 13; i++) { const along = 6.4 + i * 0.85; chest.middle(along, at0); spot.copy(at0); for (let n = 0; n < 40; n++) { const gone = -chest.skin(spot); if (gone < 0.05) break; spot.y += gone } kit.shape(new SphereGeometry(1, 18, 14).scale(0.44, 0.34, 0.34), PALE, spot.toArray()).cone(0.14, 0.5, PALE, [spot.x, spot.y - 0.42, spot.z], [Math.PI, 0, 0]); for (const s of [-1, 1]) kit.cone(0.13, 0.55, PALE, [spot.x + s * 0.5, spot.y - 0.08, spot.z], [0, 0, -s * 1.7]) }
    const h = ORGAN.heart.at.clone().sub(CHEST), l = ORGAN['left-lung'].at.clone().sub(CHEST), r = ORGAN['right-lung'].at.clone().sub(CHEST), all = [
      pipe([[h.x - 0.2, h.y + 1.3, h.z], [h.x - 0.3, h.y + 2.9, h.z - 0.2], [h.x + 0.5, h.y + 3.9, h.z - 0.5], [h.x + 1.5, h.y + 3.2, h.z - 1.2], [h.x + 1.5, h.y + 0.6, h.z - 2.4], [h.x + 1.3, h.y - 4, h.z - 2.2]], 0.44), pipe([[h.x - 0.95, h.y + 0.9, h.z - 0.1], [h.x - 1.2, h.y + 3, h.z - 0.4], [h.x - 1.2, h.y + 9, h.z - 0.6]], 0.34),
      pipe([[h.x + 0.3, h.y + 1.2, h.z + 0.4], [h.x + 0.9, h.y + 2, h.z + 0.6], [r.x - 0.9, r.y + 0.6, r.z + 0.2]], 0.27), pipe([[h.x + 0.1, h.y + 1.25, h.z + 0.45], [h.x - 0.9, h.y + 2, h.z + 0.7], [l.x + 0.9, l.y + 0.6, l.z + 0.2]], 0.27), pipe([[0.1, 12.4, -3.4], [0, 9.5, -2.6], [-0.2, 8.2, -2]], 0.4), pipe([[-0.2, 8.3, -2.05], [-1.6, 7.3, -1.7], [l.x + 0.7, l.y + 1, l.z]], 0.28), pipe([[-0.2, 8.3, -2.05], [1.6, 7.3, -1.7], [r.x - 0.7, r.y + 1, r.z]], 0.28),
      pipe([[ORGAN.kidney.at.x - 0.5, ORGAN.kidney.at.y, ORGAN.kidney.at.z - CHEST.z], [1.6, 0.9, -0.6], [1.3, 0.5, h.z - 1.5]], 0.13), pipe([[ORGAN.liver.at.x + 0.7, ORGAN.liver.at.y + 0.2, ORGAN.liver.at.z - CHEST.z - 0.3], [-1.4, 1.2, 0], [h.x - 0.5, h.y - 1.2, h.z + 0.3]], 0.16),
    ]
    // Strings of it, from one side to the other, that nobody has ever tidied up
    const luck = luckOf(808); for (let i = 0; i < 15; i++) { chest.middle(5.5 + luck() * 11, at0); const ends = [0, 1].map(() => { spot.copy(at0); d.set(luck() - 0.5, luck() - 0.35, luck() - 0.5).normalize(); for (let n = 0; n < 40; n++) { const gone = -chest.skin(spot); if (gone < 0.05) break; spot.addScaledVector(d, gone) } return spot.clone() }); if (ends[0].distanceTo(ends[1]) > 6) continue; const mid = ends[0].clone().add(ends[1]).multiplyScalar(0.5); mid.y -= 0.4 + luck() * 0.8; all.push(alive(new TubeGeometry(new CatmullRomCurve3([ends[0], mid, ends[1]].map(p => p.clone().sub(CHEST))), 22, 0.03 + luck() * 0.06, 8))) }
    const pipes = mergeGeometries(all.map(g => { g.deleteAttribute('uv'); return g }))!; for (const g of all) g.dispose(); return { bones: kit.build(), pipes }
  }, []), bone = useMemo(() => plastic({ roughness: 0.42, envMapIntensity: 0.22, emissive: '#0b2a78', emissiveIntensity: 0.4 }), [])
  useEffect(() => () => { bones.dispose(); pipes.dispose(); bone.dispose() }, [bones, pipes, bone])
  return <><mesh geometry={bones} material={bone} raycast={nothing} /><mesh geometry={pipes} material={lump} position={CHEST} raycast={nothing} /></>
}
/** The way they came in. It is lit from the other side, which is how anybody finds it again. */
function Slit() {
  const root = useRef<Group>(null), shape = useMemo(() => { const g = new PlaneGeometry(2, 2, 14, 14), spot = g.getAttribute('position'); for (let i = 0; i < spot.count; i++) { const x = spot.getX(i), y = spot.getY(i), k = Math.sqrt(Math.max(0, 1 - y * y)); spot.setX(i, x * (0.1 + k * 0.42 + 0.05 * Math.sin(y * 17) * k)) } return g }, [])
  useEffect(() => () => shape.dispose(), [shape])
  useFrame(({ clock }) => root.current?.scale.set(1 + 0.12 * Math.sin(clock.elapsedTime * 1.7), 1, 1))
  return <group ref={root} position={[CUT.x, CUT.y, CUT.z + 0.45]} name="way-out"><mesh geometry={shape} rotation={[0, Math.PI, 0]} scale={0.72} raycast={nothing}><meshBasicMaterial color="#e9f6ff" toneMapped={false} side={DoubleSide} /></mesh><mesh geometry={shape} rotation={[0, Math.PI, 0]} scale={[1.05, 0.82, 1]} position={[0, 0, 0.02]} raycast={nothing}><meshBasicMaterial color="#3d8dff" transparent opacity={0.55} side={DoubleSide} /></mesh></group>
}

// ---- The white ones --------------------------------------------------------------------------------------
const MOST = 14
/** Not a ball. A ball does not have knees. */
function Whites() {
  const body = useMemo(() => {
    const lumpy = ball(9), spot = lumpy.getAttribute('position'), arms = Array.from({ length: 26 }, (_, i) => { const y = 1 - (i + 0.5) / 13, a = i * 2.39996, r = Math.sqrt(1 - y * y); return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r) }); for (let i = 0; i < spot.count; i++) { v.fromBufferAttribute(spot, i).normalize(); let k = 0; for (const a of arms) k = Math.max(k, Math.exp((v.dot(a) - 1) * 55)); v.multiplyScalar(0.72 + k * 0.36); spot.setXYZ(i, v.x, v.y, v.z) } lumpy.computeVertexNormals()
    const skin = new MeshStandardMaterial({ color: '#dfe9ff', roughness: 0.38, emissive: '#7fa4e8', emissiveIntensity: 0.32, transparent: true, opacity: 0.86, envMap: daylight(), envMapIntensity: 0.5 }), core = new MeshStandardMaterial({ color: '#4a34b8', roughness: 0.4, emissive: '#2a1a98', emissiveIntensity: 0.8 }); skin.onBeforeCompile = shader => { shader.uniforms.uTime = life.uTime; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', 'float own = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z; vec3 transformed = position * (1.0 + 0.09 * sin(uTime * 5.0 + position.y * 5.0 + own) + 0.06 * sin(uTime * 7.3 + position.x * 7.0));') }
    const make = (shape: BufferGeometry, m: MeshStandardMaterial, n: number) => { const mesh = new InstancedMesh(shape, m, n); mesh.count = 0; mesh.frustumCulled = false; mesh.raycast = nothing; return mesh }; return { out: make(lumpy, skin, MOST), core: make(new SphereGeometry(0.24, 14, 12), core, MOST * 3) }
  }, [])
  useEffect(() => () => { for (const m of Object.values(body)) { m.geometry.dispose(); (m.material as MeshStandardMaterial).dispose(); m.dispose() } }, [body])
  useFrame(() => {
    let n = 0; for (const { one: c } of cells.all()) { if (n >= MOST) break; const born = Math.min(1, c.age / 0.7), squash = Math.exp(-c.hit * 5), hurt = 0.78 + 0.22 * Math.min(1, c.left / CELL.left), r = CELL.r * born * hurt; q.setFromAxisAngle(w.set(Math.sin(c.n), Math.cos(c.n * 2), Math.sin(c.n * 3)).normalize(), c.age * 1.3); body.out.setMatrixAt(n, at.compose(c.at, q, v.set(r * (1 + squash * 0.5), r * (1 - squash * 0.5), r * (1 + squash * 0.5)))); for (let k = 0; k < 3; k++) { w.set(Math.sin(k * 2.1 + c.n) * 0.24, Math.cos(k * 2.6 + c.n) * 0.17, Math.sin(k * 4 + 1) * 0.2).applyQuaternion(q).multiplyScalar(r).add(c.at); body.core.setMatrixAt(n * 3 + k, at.compose(w, q, v.setScalar(r * 1.05))) } n++ }
    body.out.count = n; body.core.count = n * 3; if (n) { body.out.instanceMatrix.needsUpdate = true; body.core.instanceMatrix.needsUpdate = true }
  })
  return <><primitive object={body.core} /><primitive object={body.out} /></>
}
/** What is left of anybody when it is over: blue, in very small pieces, going up */
function Going() {
  const due = useRef(0)
  useFrame(({ camera }, dt) => { const g = colossal.gut; if (!g?.ends) { due.current = 0; return } camera.getWorldPosition(v); due.current += dt * 260; while (due.current >= 1) { due.current--; const a = Math.random() * 6.283, r = 0.25 + Math.random() * 0.5, h = -1.5 + Math.random() * 1.7; specks.add(w.set(v.x + Math.cos(a) * r, v.y + h, v.z + Math.sin(a) * r), new Vector3(-Math.sin(a) * 1.4 + Math.cos(a) * 0.5, 0.7 + Math.random() * 1.7, Math.cos(a) * 1.4 + Math.sin(a) * 0.5), { life: 0.35 + Math.random() * 0.5, size: 0.016 + Math.random() * 0.035, drag: 0.9, falls: -1.5, colour: Math.random() < 0.3 ? [1.2, 2.2, 2.8] : [0.12, 0.6, 2.3], hot: true }) } })
  return null
}
const HEARTBEAT = ORGAN.heart.at
/** Only there while there is somebody in it. Which of the two it is does not change without this being made again. */
export function ColossalGut() {
  const inChest = !!colossal.gut?.chest, bag = inChest ? chest : stomach, skin = useMemo(() => flesh(inChest ? 'chest' : 'lining'), [inChest]), hair = useMemo(() => flesh('hair'), []), lump = useMemo(() => flesh('lump'), []), sea = useMemo(acid, []), water = useRef<Mesh>(null), beat = useRef({ next: 0, at: 0, gurgle: 1.5, bubble: 0 })
  const walls = useMemo(() => wallOf(bag), [bag]), surface = useMemo(() => new PlaneGeometry(21, 19, 64, 58).rotateX(-Math.PI / 2), [])
  // Strings of something, off the ceiling
  const hairs = useMemo(() => {
    const luck = luckOf(4242), shape = new CapsuleGeometry(0.075, 0.85, 4, 8).translate(0, 0.5, 0), spot = shape.getAttribute('position'); for (let i = 0; i < spot.count; i++) { const y = spot.getY(i), k = 1 - 0.62 * Math.max(0, y); spot.setX(i, spot.getX(i) * k); spot.setZ(i, spot.getZ(i) * k) } shape.computeVertexNormals(); alive(shape)
    const mesh = new InstancedMesh(shape, hair, 90), way = new Vector3(), size = new Vector3(), last = bag.rings.length; let n = 0
    for (let tries = 0; tries < 500 && n < 90; tries++) { const ring = bag.rings[Math.floor((inChest ? 0.3 : 0.5) * last + luck() * (inChest ? 0.55 : 0.44) * last)]; v.copy(ring.at).add(w.set((luck() - 0.5) * ring.r * 1.5, 0, (luck() - 0.5) * ring.r * 1.5)); if (bag.skin(v) > -1) continue; for (let k = 0; k < 40; k++) { const gone = -bag.skin(v); if (gone < 0.02) break; v.y += gone } bag.inward(v, way, 0, last); if (way.y > -0.35) continue; mesh.setMatrixAt(n++, at.compose(v.addScaledVector(UP, 0.06), q.setFromUnitVectors(UP, w.set(0, -1, 0)), size.set(0.5 + luck() * 0.5, 0.9 + luck() * 2.6, 0.5 + luck() * 0.5))) }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false; mesh.raycast = nothing; return mesh
  }, [hair, bag, inChest])
  useEffect(() => () => { for (const g of [walls, surface, hairs.geometry]) g.dispose(); hairs.dispose(); for (const m of [skin, hair, lump, sea]) m.dispose() }, [walls, surface, hairs, skin, hair, lump, sea])
  useFrame(({ clock, camera }, dt) => {
    const t = clock.elapsedTime, b = beat.current, g = colossal.gut; if (!g) return; life.uTime.value = t; life.uTide.value = inChest ? -400 : tide(gut.clock) + GUT.y; life.uLean.value.copy(game.slosh.lean); camera.getWorldPosition(v)
    // ---- A heart: upstairs from a stomach, and right there in a chest. Goes faster the worse things are, and then it does not go.
    const organs = fight.organsOf(g.who), stopped = organs[0] <= 0, sore = inChest ? organs.filter((left, i) => left < ORGAN[ORGANS[i]].stands).length : g.sores.filter(s => s && performance.now() - s < 24000).length; if (!stopped && (b.next -= dt) <= 0) { b.next = 1.02 - Math.min(4, sore) * 0.15; b.at = t; from(inChest ? HEARTBEAT : { x: GUT.x + 2, y: v.y + 6, z: GUT.z - 3 }, () => playBigHeartSound(inChest ? 0.9 : 0.5)) }
    const since = t - b.at; life.uBeat.value = Math.exp(-since * 7) + Math.exp(-Math.abs(since - 0.27) * 11) * 0.6; const hit = Math.max(...g.sores.map(s => s ? Math.exp(-(performance.now() - s) / 320) : 0)); life.uGrip.value = Math.max(hit, !inChest && sore === 2 ? 0.25 + 0.2 * Math.sin(t * 9) : 0); if (inChest) lamp(HEARTBEAT, '#4aa6ff', stopped ? 0.12 : 0.75 + life.uBeat.value * 1.5, 11)
    if ((b.gurgle -= dt) <= 0) { b.gurgle = 2.4 + Math.random() * 4.5; const far = 3 + Math.random() * 5, a = Math.random() * 7; from({ x: v.x + Math.cos(a) * far, y: v.y - 1, z: v.z + Math.sin(a) * far }, () => playGurgleSound(0.5 + Math.random() * 0.3)) }
    if (water.current) water.current.position.y = life.uTide.value
    if (!inChest && (b.bubble -= dt) <= 0) { b.bubble = 0.07; w.set(GUT.x - 2.5 + (Math.random() - 0.5) * 9, life.uTide.value, GUT.z + 1 + (Math.random() - 0.5) * 9); if (bag.wall(w) < -0.2 && w.distanceTo(v) < 14) specks.add(w, w.set(0, 0.5, 0).clone(), { life: 0.5 + Math.random() * 0.7, size: 0.03 + Math.random() * 0.07, grows: 0.12, drag: 1, colour: [0.25, 1.1, 1.7], alpha: 0.55, hot: true }) }
  })
  return <group name={inChest ? 'chest' : 'gut'}>
    <mesh geometry={walls} material={skin} raycast={nothing} frustumCulled={false} /><primitive object={hairs} /><Whites /><Going />
    {inChest ? <><Cage lump={lump} /><Slit />{ORGANS.map(o => <OrganThere key={o} which={o} material={lump} />)}</> : <><mesh ref={water} geometry={surface} material={sea} position={[GUT.x - 3.6, 0, GUT.z + 0.6]} raycast={nothing} renderOrder={3} frustumCulled={false} />{SORES.map((_, i) => <Sore key={i} which={i} material={lump} />)}<Mouth lump={lump} /><Bootlace /><Swallowed /><Smoker /><Leftovers /></>}
  </group>
}
