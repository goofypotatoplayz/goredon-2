import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, DoubleSide, Euler, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, NormalBlending, Object3D, Quaternion, SphereGeometry, Vector3 } from 'three'
import type { Group, Mesh, MeshBasicMaterial, PointLight } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { blood } from '@/lib/blood'
import { ARM_BONE } from '@/lib/bones'
import { dice } from '@/lib/cargoTextures'
import { mallContact, mallFloor } from '@/lib/mall'
import { breath, readyClouds } from '@/lib/mallLook'
import { vrMultiplayer } from '@/lib/multiplayer'
import { Tumble } from '@/lib/tumble'
import { Bone, BoneHand, BoneTrunk } from './Bones'
import { Eyeball } from './Innards'
import { useFaceOf } from './PaintedFace'
import { FaceDrawing } from './RobotAvatar'
import { Rope } from './Rope'
import { halo } from './TheMonster'
import { gore, goreLight } from '@/lib/fleshTone'

const nothing = () => {}
/** Seconds: until there is nothing left on the bones, and until the bones find out */
export const RUNS = 4.5, DROPS = 4.72
/** How far down they have got by the time they are only bones. They had no legs to begin with. */
const SINK = 0.4
const HEAD_AT = 1.5, TRUNK_AT = 0.8, FRONT = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI)

type V = readonly [number, number, number]
/** Both arms, out in front the way they were when it took hold: shoulder, elbow, wrist. Their left is +X, since they face +Z. */
const ARMS = ([1, -1] as const).map(s => ({ s, shoulder: [s * 0.29, 1.18, 0] as V, elbow: [s * 0.42, 0.95, 0.06] as V, wrist: [s * 0.33, 0.98, 0.33] as V }))
const along = (a: V, b: V) => new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...b).sub(new Vector3(...a)).normalize())
const half = (a: V, b: V, t = 0.5): V => [MathUtils.lerp(a[0], b[0], t), MathUtils.lerp(a[1], b[1], t), MathUtils.lerp(a[2], b[2], t)]

// ---- The outside of them ------------------------------------------------------------------------

/** All of it in one piece, `thin` metres inside itself */
function hide(thin: number): BufferGeometry {
  const put = (shape: BufferGeometry, at: V, turn?: Quaternion) => { if (turn) shape.applyQuaternion(turn); shape.translate(...at); return shape }, limb = (a: V, b: V, r: number) => put(new CapsuleGeometry(r - thin, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 8, 20, 12), half(a, b), along(a, b))
  const all = [put(new SphereGeometry(0.262 - thin, 56, 44), [0, HEAD_AT, 0]), put(new CapsuleGeometry(0.115 - thin, 0.14, 4, 24, 5), [0, 1.24, 0]), put(new CapsuleGeometry(0.248 - thin, 0.26, 14, 52, 16), [0, 0.96, 0]), ...ARMS.flatMap(({ shoulder, elbow, wrist, s }) => [limb(shoulder, elbow, 0.084), limb(elbow, wrist, 0.072), put(new SphereGeometry(0.086 - thin, 18, 14), half(elbow, wrist, 1.2)), ...[-0.045, 0, 0.045].map(x => put(new CapsuleGeometry(0.024 - thin * 0.4, 0.09, 4, 9, 4), [wrist[0] + x - s * 0.03, wrist[1] - 0.012, wrist[2] + 0.17], new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 1.75)))])]
  const out = mergeGeometries(all.map(g => { for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name); return g })); all.forEach(g => g.dispose()); return out
}
let outside: BufferGeometry | null = null, under: BufferGeometry | null = null
const NOISE = /* glsl */`
float hash3( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float lumps( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( hash3( i ), hash3( i + vec3( 1, 0, 0 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 0 ) ), hash3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( hash3( i + vec3( 0, 0, 1 ) ), hash3( i + vec3( 1, 0, 1 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 1 ) ), hash3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`
/** Goes up in blisters, then lets go in runs, some a long way ahead of others, and opens wherever it has been stretched too far */
function dripping(colour: Color, meat: boolean, uniforms: Record<string, { value: number }>) {
  const m = new MeshStandardMaterial({ color: colour, roughness: meat ? 0.16 : 0.3, metalness: 0, side: DoubleSide })
  m.onBeforeCompile = shader => {
    readyClouds(); Object.assign(shader.uniforms, uniforms, { uCloud: breath.cloud })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', /* glsl */`#include <common>
      uniform float uMelt, uFloor, uClock; varying vec3 vSkin; varying float vRun;
      ${NOISE}
      vec3 going( vec3 p, vec3 n, out float run ) {
        float streak = lumps( vec3( p.x * 13.0, p.y * 1.7, p.z * 13.0 ) + 7.0 ), broad = lumps( vec3( p.x * 4.0, p.y * 1.1, p.z * 4.0 ) );
        float boil = smoothstep( 0.42, 0.8, lumps( p * 21.0 + vec3( 0.0, uClock * 0.35, 0.0 ) ) ) * smoothstep( 0.0, 0.14, uMelt ) * ( 1.0 - smoothstep( 0.55, 0.8, uMelt ) );
        run = clamp( uMelt * 1.75 - 0.12 - 0.5 * streak - 0.28 * broad, 0.0, 1.0 ); run *= run * ( 1.6 - 0.6 * run );
        vec3 q = p + n * boil * ${meat ? '0.014' : '0.034'}; float fall = ( q.y - uFloor ) * run;
        // What is on its way down hangs off what is not, and what gets there goes sideways
        q.y -= fall; float low = smoothstep( 0.4, 0.0, q.y - uFloor ) * run; q.xz *= 1.0 + run * 0.16 + low * ( 0.6 + 1.2 * streak ); q.xz += n.xz * run * 0.05 * sin( q.y * 21.0 + streak * 30.0 ) * ( 1.0 - low );
        q.y = max( q.y, uFloor + 0.012 + 0.02 * streak ); return q;
      }`).replace('#include <beginnormal_vertex>', /* glsl */`
        vSkin = position; vec3 gone0 = going( position, normal, vRun ); float spare;
        vec3 t0 = normalize( abs( normal.y ) > 0.9 ? cross( normal, vec3( 1, 0, 0 ) ) : cross( normal, vec3( 0, 1, 0 ) ) ), b0 = cross( normal, t0 );
        vec3 objectNormal = cross( going( position + t0 * 0.012, normal, spare ) - gone0, going( position + b0 * 0.012, normal, spare ) - gone0 ); objectNormal = length( objectNormal ) > 1e-9 ? normalize( objectNormal ) : normal;`).replace('#include <begin_vertex>', 'vec3 transformed = gone0;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uMelt, uHot; uniform sampler2D uCloud; varying vec3 vSkin; varying float vRun;\n${NOISE}`).replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      float grain = 0.5 * ( texture2D( uCloud, vec2( vSkin.x + vSkin.z * 0.7, vSkin.y * 0.4 ) * 2.3 ).r + texture2D( uCloud, vec2( vSkin.z - vSkin.x * 0.6, vSkin.y * 0.5 ) * 3.7 + 0.4 ).r );
      float weave = 0.55 * lumps( vec3( vSkin.x * 11.0, vSkin.y * 4.2, vSkin.z * 11.0 ) ) + 0.45 * grain;
      float torn = mix( -0.2, 1.05, smoothstep( ${meat ? '0.42, 1.0' : '0.16, 0.82'}, uMelt ) ), left = weave - torn; if ( left < 0.0 ) discard;
      float lip = 1.0 - smoothstep( 0.0, ${meat ? '0.05' : '0.085'}, left ), sore = smoothstep( 0.4, 0.7, texture2D( uCloud, vec2( vSkin.x + vSkin.z, vSkin.y ) * 1.7 ).r ) * smoothstep( 0.0, 0.2, uMelt );
      ${meat ? `diffuseColor.rgb *= 0.5 + texture2D( uCloud, vec2( vSkin.x + vSkin.z * 0.7, vSkin.y * 0.12 ) * 5.0 ).r; diffuseColor.rgb = mix( diffuseColor.rgb, ${goreLight('0.32, 0.45, 0.85')}, 0.35 * lip );`
        : `diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.62, 0.42, 0.5 ), sore * 0.75 ); diffuseColor.rgb = mix( diffuseColor.rgb, ${goreLight('0.015, 0.04, 0.22')}, max( lip * 0.9, 0.45 * smoothstep( 0.3, 1.0, vRun ) ) ); if ( ! gl_FrontFacing ) diffuseColor.rgb = ${goreLight('0.02, 0.05, 0.26')};`}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 0.1, clamp( vRun + lip, 0.0, 1.0 ) );')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3( 1.0, 0.2, 0.02 ) * uHot * ( ${meat ? '0.25' : '0.12'} + 1.4 * lip ) * ( 0.4 + 0.8 * weave );`)
  }
  m.customProgramCacheKey = () => `dripping${meat}`
  return m
}
/** Something that used to be round. Splits where it has nowhere else to go, and curls at the edge. */
function puddleShape(wide: number, deep: number, tall: number, seed: number, points = 88) {
  const shape = new SphereGeometry(1, points, 12), at = shape.getAttribute('position') as BufferAttribute, r = dice(seed), k = Array.from({ length: 5 }, () => r() * 6.28)
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), a = Math.atan2(z, x), d = Math.hypot(x, z)
    const edge = 1 + 0.13 * Math.sin(a * 3 + k[0]) + 0.09 * Math.sin(a * 5 + k[1]) + 0.07 * Math.sin(a * 11 + k[2]) + 0.2 * Math.max(0, Math.sin(a * 2.5 + k[3])) ** 9
    at.setXYZ(i, x * wide * edge, (y > 0 ? y * (0.7 + 0.2 * Math.sin(a * 7 + d * 9 + k[4]) * d) + 0.2 * d ** 8 : y * 0.1) * tall, z * deep * edge)
  }
  shape.computeVertexNormals(); return shape
}

// ---- What was holding it up ---------------------------------------------------------------------

interface Part { of: 'skull' | 'trunk' | 'upper' | 'fore' | 'hand' | 'jaw'; at: V; turn: Quaternion; /** When it gives up */ when: number; rest: number; long?: V; ends?: Quaternion; push: V }
const PARTS: readonly Part[] = [
  { of: 'skull', at: [0, HEAD_AT, 0], turn: new Quaternion(), when: DROPS + 0.16, rest: 0.19, ends: new Quaternion().setFromEuler(new Euler(-0.22, 0, 0.5)), push: [0.25, 0.3, 0.75] }, { of: 'trunk', at: [0, TRUNK_AT, 0], turn: new Quaternion(), when: DROPS + 0.05, rest: 0.13, long: [0, 1, 0.12], push: [0, 0, 0.32] },
  ...ARMS.flatMap(({ s, shoulder, elbow, wrist }): Part[] => [
    { of: 'upper', at: half(shoulder, elbow), turn: along(elbow, shoulder), when: DROPS - 0.12 + (s > 0 ? 0 : 0.2), rest: 0.04, long: [0, 1, 0], push: [s * 0.4, 0, 0.1] },
    { of: 'fore', at: half(elbow, wrist), turn: along(wrist, elbow), when: DROPS - 0.2 + (s > 0 ? 0 : 0.16), rest: 0.035, long: [0, 1, 0], push: [s * 0.3, 0.2, 0.5] },
    { of: 'hand', at: wrist, turn: FRONT, when: s > 0 ? 3.9 : 4.25, rest: 0.02, long: [0, 0, 1], push: [s * 0.1, 0, 0.3] },
  ]),
]
const Look = ({ of, s }: { of: Part['of']; s: number }) => of === 'skull' ? <Bone of="skull" fresh /> : of === 'trunk' ? <BoneTrunk fresh /> : of === 'hand' ? <group scale={[s, 1, 1]}><BoneHand fresh /></group> : of === 'jaw' ? <Bone of="jaw" fresh /> : <group scale={[1, 0.27 / ARM_BONE, 1]}><Bone of={of} fresh /></group>
/** When each of the jaw's hinges goes: open, one side, and then the other */
const SNAPS = [1.7, 2.6, 3.3] as const
/** Where the strings come from, and how thick they are */
const RUNNELS = 46, DROOLS = 26
const EYES = [{ x: 0.078, out: 1.35, falls: 3.15 }, { x: -0.078, out: 2.25, falls: 3.75 }] as const

/** Whoever Molten put his hand on. The outside of them goes first, and it takes its time. What was inside is there until the match is over. */
export function Melted({ owner, colour, at, yaw }: { owner: string; colour: string; at: Vector3; aim?: Vector3; yaw: number }) {
  const root = useRef<Group>(null), hides = useRef<Group>(null), face = useRef<Group>(null), nodes = useRef<(Group | null)[]>([]), jaw = useRef<Group>(null), eyes = useRef<(Group | null)[]>([]), puddle = useRef<Group>(null), scum = useRef<Mesh>(null), strings = useRef<InstancedMesh>(null), boils = useRef<InstancedMesh>(null), steam = useRef<Group>(null), light = useRef<PointLight>(null), age = useRef(0), paint = useFaceOf(owner)
  const made = useMemo(() => {
    const r = dice(Math.abs(Math.round(at.x * 83 + at.z * 37)) + 3), skin = new Color(colour), uniforms = { uMelt: { value: 0 }, uFloor: { value: 0 }, uClock: { value: 0 }, uHot: { value: 0 } }
    return {
      uniforms, skin: dripping(skin, false, uniforms), meat: dripping(new Color(gore('#1b3a9c')), true, uniforms), wet: new MeshStandardMaterial({ color: skin.clone().multiplyScalar(0.5).lerp(new Color(gore('#0c1f6e')), 0.4), roughness: 0.12 }), pool: puddleShape(0.74, 0.66, 0.05, Math.floor(r() * 900)), stain: puddleShape(1.02, 0.92, 0.012, Math.floor(r() * 900)), soup: new MeshStandardMaterial({ color: skin.clone().multiplyScalar(0.34).lerp(new Color(gore('#0b1c66')), 0.45), roughness: 0.1 }), dark: new MeshStandardMaterial({ color: gore('#081338'), roughness: 0.22 }),
      jaw: { drop: null as Tumble | null, open: 0.05, over: 0 }, loose: PARTS.map(() => null as Tumble | null),
      strings: Array.from({ length: RUNNELS }, (_, i) => { const a = r() * 6.28, head = i % 3 === 0, arm = i % 3 === 1; const [x, y, z] = head ? [Math.sin(a) * 0.17, HEAD_AT - 0.16 - r() * 0.05, Math.cos(a) * 0.16 + 0.03] : arm ? (s => half(s % 2 ? ARMS[0].elbow : ARMS[1].elbow, s % 2 ? ARMS[0].wrist : ARMS[1].wrist, r() * 1.1))(i) : [Math.sin(a) * 0.23, 0.78 + r() * 0.25, Math.cos(a) * 0.2]; return { x, y: y - 0.05, z, when: 0.7 + r() * 2.1, long: 0.22 + r() * 0.6, r: 0.006 + r() * 0.012, pace: 0.55 + r() * 0.8, last: 3.6 + r() * 1.3, over: 0 } }),
      boils: Array.from({ length: DROOLS }, () => ({ a: r() * 6.28, d: Math.sqrt(r()) * 0.6, s: 0.03 + r() * 0.06, from: r() * 3, pace: 0.6 + r() * 0.9, was: 0 })), steam: Array.from({ length: 9 }, () => ({ x: (r() - 0.5) * 0.7, z: (r() - 0.5) * 0.6, from: r() * 2.4, up: 0.45 + r() * 0.4, turn: r() * 6 })),
      eyes: EYES.map(() => ({ at: new Vector3(), speed: new Vector3(), swing: 0, down: false, set: false })), put: new Object3D(), place: new Matrix4(), world: new Matrix4(), spare: new Vector3(), scale: new Vector3(), turn: new Quaternion(),
    }
  }, [at, colour])
  useEffect(() => () => { for (const m of [made.skin, made.meat, made.wet, made.soup, made.dark]) m.dispose(); made.pool.dispose(); made.stain.dispose() }, [made])
  useFrame(({ clock, camera }, delta) => {
    const r = root.current; if (!r) return
    const a = age.current += Math.min(delta, 0.05), melt = Math.min(1, a / RUNS), done = a > RUNS + 0.2, now = clock.elapsedTime
    // Whoever it is does not get to see it from the inside
    const mine = a < 6 && owner === vrMultiplayer.localId && camera.getWorldPosition(spit).setY(at.y).distanceTo(at) < 1.3
    const sunk = SINK * MathUtils.smoothstep(a, 0.6, DROPS), shake = Math.exp(-a * 0.35) * (a < DROPS ? 1 : 0)
    r.position.set(at.x + Math.sin(now * 31) * 0.008 * shake, at.y - sunk, at.z + Math.sin(now * 27 + 2) * 0.008 * shake); r.rotation.set(0.1 * MathUtils.smoothstep(a, 1, 4) + Math.sin(a * 2.1) * 0.05, yaw + Math.PI + Math.sin(a * 1.3) * 0.07, Math.sin(a * 1.7) * 0.07); r.updateMatrixWorld()
    const u = made.uniforms; u.uMelt.value = melt; u.uFloor.value = sunk; u.uClock.value = a; const hot = u.uHot.value = Math.exp(-a * 0.75) * (0.85 + 0.15 * Math.sin(now * 13)) * 0.8
    if (hides.current) hides.current.visible = !done && !mine
    // The face goes with it: down the front of him, longer all the time, still looking surprised
    if (face.current) { const f = face.current, go = MathUtils.clamp((a - 0.75) / 2.7, 0, 1), slid = go * go * (1.7 - 0.7 * go); f.visible = a < 2.55 && !mine; f.position.set(0.05 * slid, MathUtils.lerp(HEAD_AT, 0.5, slid), MathUtils.lerp(0.004, 0.06, Math.sin(Math.min(1, slid * 1.6) * Math.PI / 2))); f.scale.set(1 + 0.12 * Math.sin(slid * 3) - 0.35 * slid, 1 + slid * 1.5, 1 + 0.05 * slid); f.rotation.set(0.25 * slid, 0, -0.3 * slid) }
    // Bones, and when each of them stops being any use
    PARTS.forEach((part, i) => {
      const node = nodes.current[i]; if (!node) return; node.visible = !mine && (part.of !== 'hand' || a > 1)
      if (a < part.when) { made.place.compose(made.spare.set(...part.at), part.turn, made.scale.set(1, 1, 1)); made.world.multiplyMatrices(r.matrixWorld, made.place).decompose(node.position, node.quaternion, made.scale); return }
      let fall = made.loose[i]; if (fall?.still) return
      fall ??= made.loose[i] = new Tumble({ at: node.position, turn: node.quaternion, speed: new Vector3(...part.push).applyQuaternion(r.quaternion), spin: new Vector3(part.push[2] * 2.6, 0, -part.push[0] * 2.4).applyQuaternion(r.quaternion), rest: part.rest, ends: part.ends, long: part.long && new Vector3(...part.long), bounce: 0.24 })
      const hit = fall.step(delta, mallFloor, wall); node.position.copy(fall.at); node.quaternion.copy(fall.turn); if (hit > 0.8) blood.spray(node.position, way.set(0, 1, 0), { count: Math.round(3 + part.rest * 40), speed: 1.3, spread: 1, size: 0.012 })
    })
    if (jaw.current) {
      const j = made.jaw, n = jaw.current; n.visible = !mine
      if (a < SNAPS[2]) { const open = a < SNAPS[0] ? 0.12 + 0.12 * Math.abs(Math.sin(a * 11)) + a * 0.09 : 0.62, over = a < SNAPS[1] ? 0 : 0.7; j.open = MathUtils.damp(j.open, open + 0.05 * Math.sin(a * 6), 16, delta); j.over = MathUtils.damp(j.over, over + 0.1 * Math.sin(a * 5), 13, delta); made.turn.setFromAxisAngle(way.set(1, 0, 0), j.open).multiply(roll.setFromAxisAngle(way.set(0, 0, 1), j.over)); made.place.compose(made.spare.set(j.over * 0.05, HEAD_AT - j.over * 0.06, j.open * 0.02), made.turn, made.scale.set(1, 1, 1)); made.world.multiplyMatrices(r.matrixWorld, made.place).decompose(n.position, n.quaternion, made.scale) }
      else { j.drop ??= new Tumble({ at: n.position, turn: n.quaternion, speed: new Vector3(0.1, 0.2, 0.6).applyQuaternion(r.quaternion), spin: new Vector3(4, 1, 3), rest: -0.0, bounce: 0.3 }); j.drop.rest = 0.17; if (!j.drop.still) { j.drop.step(delta, mallFloor, wall); n.position.copy(j.drop.at); n.quaternion.copy(j.drop.turn) } }
    }
    // Eyes come out, hang about for a bit, and go
    EYES.forEach((eye, i) => {
      const e = made.eyes[i], n = eyes.current[i]; if (!n) return; n.visible = !mine && a < 7; if (e.down) return
      const from = socket(made.spare, i, r)
      if (a < eye.out) { n.position.copy(from); n.quaternion.copy(r.quaternion); e.set = false; return }
      const t = a - eye.out, hang = Math.min(0.34, 0.07 + t * 0.26)
      if (a < eye.falls) { e.swing += delta * 5.4; way.set(Math.sin(e.swing + i) * 0.09 * Math.exp(-t * 0.5), -hang, 0.075 + Math.sin(e.swing * 0.8) * 0.03).applyQuaternion(r.quaternion); way.y = Math.min(way.y, -hang * 0.8); const k = 1 - Math.exp(-9 * delta); e.speed.copy(n.position); n.position.lerp(from.add(way), k); e.speed.subVectors(n.position, e.speed).divideScalar(Math.max(delta, 0.004)); n.rotateX(delta * (1.6 * Math.exp(-t))); return }
      e.speed.y -= 9.81 * delta; n.position.addScaledVector(e.speed, delta); n.rotateX(delta * 5); if (n.position.y < at.y + 0.06) { n.position.y = at.y + 0.045; e.down = true; blood.spray(n.position, way.set(0, 1, 0), { count: 14, speed: 1.4, spread: 1, size: 0.012 }) }
    })
    // Strings: each one gets longer until it is only held together by itself, and then it is not
    if (strings.current) {
      const mesh = strings.current; mesh.visible = !done && !mine
      if (mesh.visible) { made.strings.forEach((d, i) => { const o = made.put, t = (a - d.when) * d.pace; if (t < 0 || a > d.last) o.scale.setScalar(0); else { const k = t % 1, far = Math.min(d.y - sunk - 0.02, d.long * (0.15 + 0.85 * k * k) * (1 + melt)), thin = d.r * (1.15 - 0.55 * k); if (k < d.over) { spit.set(d.x, d.y - far, d.z).applyMatrix4(r.matrixWorld); blood.spray(spit, way.set(0, -1, 0), { count: 2, speed: 0.5, spread: 0.3, size: 0.015 }) } d.over = k; o.position.set(d.x, d.y - melt * 0.05 - far / 2, d.z); o.scale.set(thin, far / 2, thin) } o.updateMatrix(); mesh.setMatrixAt(i, o.matrix) }); mesh.instanceMatrix.needsUpdate = true }
    }
    // The floor, and what it thinks of it
    if (puddle.current && scum.current) { const s = 0.16 + 0.84 * MathUtils.smoothstep(a, 0.5, 4.4), soaked = MathUtils.smoothstep(a, 6, 14); puddle.current.scale.set(s, 1, s); scum.current.scale.set(1 - soaked * 0.12, Math.max(0.12, 1 - soaked * 0.88), 1 - soaked * 0.12); made.soup.emissive.setRGB(1, 0.17, 0.015); made.soup.emissiveIntensity = hot * 0.35 }
    if (boils.current) {
      const mesh = boils.current, calm = 1 - MathUtils.smoothstep(a, 5, 9.5); mesh.visible = a < 9.5
      if (mesh.visible) { made.boils.forEach((b, i) => { const o = made.put, t = (a - 1 - b.from * 0.4) * b.pace, k = t % 1, s = 0.2 + 0.8 * MathUtils.smoothstep(a, 0.5, 4.4); if (t < 0) o.scale.setScalar(0); else { const big = b.s * calm * Math.sin(Math.min(1, k * 1.12) * Math.PI * 0.62) * (k > 0.9 ? Math.max(0, 1 - (k - 0.9) * 10) : 1); if (k < b.was && calm > 0.3 && Math.random() < 0.5) blood.spray(spit.set(at.x + Math.sin(b.a) * b.d * s, at.y + 0.06, at.z + Math.cos(b.a) * b.d * s), way.set(0, 1, 0), { count: 3, speed: 1.1, spread: 0.6, size: 0.01 }); b.was = k; o.position.set(Math.sin(b.a) * b.d * s, 0.03, Math.cos(b.a) * b.d * s); o.scale.setScalar(big) } o.updateMatrix(); mesh.setMatrixAt(i, o.matrix) }); mesh.instanceMatrix.needsUpdate = true }
    }
    if (steam.current) { steam.current.visible = a < 11; const much = MathUtils.smoothstep(a, 0.2, 1.4) * (1 - MathUtils.smoothstep(a, 6, 11)); steam.current.children.forEach((puff, i) => { const p = made.steam[i], k = ((a + p.from) * p.up * 0.62) % 1; puff.position.set(p.x * (1 + k), 0.15 + k * 1.9, p.z * (1 + k)); puff.scale.setScalar(0.35 + k * 1.1); puff.quaternion.copy(camera.getWorldQuaternion(made.turn)).multiply(roll.setFromAxisAngle(way.set(0, 0, 1), p.turn + a * 0.2)); ((puff as Mesh).material as MeshBasicMaterial).opacity = Math.sin(k * Math.PI) * 0.17 * much }) }
    if (light.current) light.current.intensity = hot * (mine ? 0.4 : 2.6)
    if (a < RUNS && Math.random() < delta * 15) blood.spray(spit.set((Math.random() - 0.5) * 0.4, 0.8 + Math.random() * 0.7 * (1 - melt), (Math.random() - 0.5) * 0.4).applyMatrix4(r.matrixWorld), way.set(Math.random() - 0.5, 0.1, Math.random() - 0.5), { count: 2, speed: 1.1, spread: 0.7, size: 0.014 })
  })
  const spin = made.turn
  return <group name="melted">
    <group ref={root} position={at} rotation={[0, yaw + Math.PI, 0]}>
      <group ref={hides}><mesh geometry={outside ??= hide(0)} material={made.skin} dispose={null} castShadow frustumCulled={false} raycast={nothing} /><mesh geometry={under ??= hide(0.022)} material={made.meat} dispose={null} frustumCulled={false} raycast={nothing} /></group>
      <group ref={face} position={[0, HEAD_AT, 0]}><FaceDrawing speaking={0} radius={0.27} paint={paint} surprised /></group>
      <instancedMesh ref={strings} args={[undefined, undefined, RUNNELS]} material={made.wet} frustumCulled={false} raycast={nothing}><sphereGeometry args={[1, 8, 12]} /></instancedMesh>
    </group>
    {PARTS.map(({ of }, i) => <group key={i} ref={g => { nodes.current[i] = g }} name={`bone-${of}`}><Look of={of} s={i > 4 ? 1 : -1} /></group>)}
    <group ref={jaw} name="bone-jaw"><Bone of="jaw" fresh /></group>
    {EYES.map(({ out, falls }, i) => <group key={i}><group ref={g => { eyes.current[i] = g }}><Eyeball radius={0.044} nerve={false} /></group>
      <Rope kind="nerve" links={8} link={0.034} r={0.0085} floor={mallFloor} tie={(from, to) => { const a = age.current, n = eyes.current[i]; if (!n || !root.current || !n.visible || a < out) return 'gone'; socket(from, i, root.current); to.copy(n.position); return a < falls ? 'both' : a < falls + 0.03 ? 'start' : 'loose' }} /></group>)}
    <group position={at}><group ref={puddle}><mesh ref={scum} geometry={made.pool} material={made.soup} position={[0, 0.012, 0]} receiveShadow raycast={nothing} /><mesh geometry={made.stain} material={made.dark} position={[0.04, 0.005, 0.03]} receiveShadow raycast={nothing} /></group>
      <instancedMesh ref={boils} args={[undefined, undefined, DROOLS]} material={made.soup} frustumCulled={false} raycast={nothing}><sphereGeometry args={[1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62]} /></instancedMesh>
      <group ref={steam} quaternion={spin}>{made.steam.map((_, i) => <mesh key={i} raycast={nothing}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={halo()} color={gore('#5d6c86')} transparent opacity={0} depthWrite={false} blending={i % 3 ? AdditiveBlending : NormalBlending} alphaMap={halo()} /></mesh>)}</group>
      <pointLight ref={light} position={[0, 0.6, 0]} color="#ff6a22" intensity={0} distance={5} decay={1.9} /></group>
  </group>
}
const spit = new Vector3(), way = new Vector3(), roll = new Quaternion(), wall = (at: Vector3) => !!mallContact(at)
/** Where one of their eyes goes, wherever their head has got to */
const socket = (out: Vector3, i: number, root: Object3D) => out.set(EYES[i].x, HEAD_AT + 0.008, 0.185).applyMatrix4(root.matrixWorld)
