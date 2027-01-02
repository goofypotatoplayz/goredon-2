import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, MathUtils, Matrix4, Quaternion, SphereGeometry, Vector3, Vector4 } from 'three'
import type { BufferGeometry, InstancedMesh, Mesh, WebGLProgramParametersWithUniforms } from 'three'
import { playSnapSound } from '@/lib/gameSounds'
import { brokenBone } from '@/lib/goreShapes'
import { MOST_MARKS } from '@/lib/beating'
import { boneEnd, fringe, newHang, noodles, sway, tuft, wobble } from '@/lib/noodle'
import { FleshMaterial } from './SyntheticInterior'
import { either, gore, goreLight } from '@/lib/fleshTone'
import { BUMPED, FLESH_NOISE, fleshy } from '@/lib/fleshShader'

/** The first six places are wherever something has come off. The rest are wherever somebody has been hit. */
export const TORN_AT = 6
const WOUNDS = TORN_AT + MOST_MARKS
/** Where one piece of skin is bleeding: a point in the mesh's own space, and how far the blood has run (0 to 1). */
export type Wounds = Vector4[]
export const createWounds = (): Wounds => Array.from({ length: WOUNDS }, () => new Vector4(0, 0, 0, 0))

/** What to do to any skin for it to soak through around `wounds`, with blood running down from them: raw and open in the middle, and sore for some way round. */
export const bleeding = (wounds: Wounds, trickles = 9, spread = 1) => (shader: WebGLProgramParametersWithUniforms) => {
  shader.uniforms.wounds = { value: wounds }
  shader.uniforms.trickles = { value: trickles }
  shader.uniforms.spread = { value: spread }
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vSkin;\nuniform float spread;\nuniform vec4 wounds[${WOUNDS}];`)
    // Wherever it has been hit, it has gone in
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSkin = position;\nfor (int i = ${TORN_AT}; i < ${WOUNDS}; i++) if (wounds[i].w > 0.0) { float dent = distance(position, wounds[i].xyz) / (0.1 * spread); transformed -= normal * wounds[i].w * 0.05 * spread * exp(-dent * dent); }`)
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vSkin;
      uniform float trickles;
      uniform float spread;
      uniform vec4 wounds[${WOUNDS}];
      ${FLESH_NOISE}
      float skinHash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
      float skinNoise(vec3 p) { return sin(p.x * 41.0 + p.y * 17.0) * sin(p.y * 37.0 + p.z * 23.0) * 0.6 + sin(p.z * 71.0 - p.x * 53.0 + p.y * 29.0) * 0.4; }
      // How wet it is, how open, and how sore
      vec3 soaked() {
        vec3 soak = vec3(0.0);
        float turn = atan(vSkin.x, vSkin.z) * trickles;
        float lane = floor(turn), across = abs(fract(turn) - 0.5) * 2.0;
        for (int i = 0; i < ${WOUNDS}; i++) {
          float amount = wounds[i].w;
          if (amount <= 0.0) continue;
          vec3 off = vSkin - wounds[i].xyz;
          // Nowhere near this one, and not underneath it either
          if (dot(off.xz, off.xz) > 0.056 * spread * spread || off.y > 0.24 * spread || -off.y > max(0.24 * spread, 0.47 * amount)) continue;
          float ragged = length(off) / spread + skinNoise(vSkin) * 0.022;
          // A blow is only sore to begin with. It bleeds when there has been another one on top of it.
          float bleeds = i < ${TORN_AT} ? 1.0 : smoothstep(0.25, 0.6, amount) * (0.35 + 0.65 * smoothstep(0.3, 0.62, meatNoise(vSkin * 34.0 + float(i))));
          soak.x = max(soak.x, bleeds * smoothstep(0.05 + 0.085 * amount, 0.03 + 0.05 * amount, ragged));
          float torn = ragged + (meatNoise(vSkin * 48.0) - 0.5) * 0.02;
          soak.y = max(soak.y, smoothstep(0.03 + 0.03 * amount, 0.008 + 0.014 * amount, torn) * smoothstep(0.3, 0.55, amount));
          soak.z = max(soak.z, smoothstep(0.21, 0.05, ragged) * min(1.0, amount * 1.4));
          // Separate trickles, each running its own distance down the body
          if (i >= ${TORN_AT} && amount < 0.45) continue;
          float trickle = (0.06 + 0.4 * skinHash(lane + float(i) * 7.0)) * amount;
          float width = 0.95 - 0.45 * clamp(-off.y / trickle, 0.0, 1.0);
          if (off.y < 0.03 && -off.y < trickle && length(off.xz) < 0.2 * spread && skinHash(lane * 3.1) > 0.2)
            soak.x = max(soak.x, smoothstep(width, width - 0.25, across));
        }
        return soak;
      }`)
    .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 soaking = soaked(); float soak = soaking.x, open = soaking.y;
      float raw = 0.5, clot = 0.5;
      // Most of anybody, most of the time, has nothing the matter with it
      if (soak + open + soaking.z > 0.001) {
      raw = meatNoise(vec3(vSkin.x * 420.0, vSkin.y * 60.0, vSkin.z * 420.0)); clot = meatNoise(vSkin * 60.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * ${either('vec3(0.84, 0.36, 0.38)', 'vec3(0.7, 0.74, 0.95)')}, soaking.z * (0.45 + 0.35 * clot));
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(${goreLight('0.012, 0.05, 0.36')}, ${goreLight('0.004, 0.015, 0.13')}, 0.5 + 0.5 * skinNoise(vSkin * 0.6)) * (0.75 + 0.5 * clot), soak * 0.95);
      // Skin first, then what is under it, then what is under that
      diffuseColor.rgb = mix(diffuseColor.rgb, ${either('vec3(0.62, 0.27, 0.15)', 'vec3(0.2, 0.42, 0.66)')}, smoothstep(0.05, 0.45, open) * (1.0 - smoothstep(0.45, 0.95, open)) * 0.7);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(${either('vec3(0.2, 0.008, 0.008)', 'vec3(0.006, 0.02, 0.16)')}, ${either('vec3(0.55, 0.075, 0.05)', 'vec3(0.04, 0.16, 0.6)')}, raw), smoothstep(0.5, 0.85, open)); }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.07 + 0.16 * clot, max(soak, open));')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.03, max(soak, soaking.z * 0.7));')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nfloat skinHigh = open * (raw * 0.35 - 0.7) + soak * clot * 0.35;\n${BUMPED('skinHigh', '0.0042')}`)
}
/** Skin that can be bled through. The dummy is covered in it, and so is everybody else. */
export function BloodySkin({ color, wounds, trickles = 9, spread = 1, metalness = 0.4, roughness = 0.48, attach, glow = 0 }: { color: string; wounds: Wounds; /** Runs of blood around the body; thin limbs need fewer */ trickles?: number; /** How far each stain reaches */ spread?: number; metalness?: number; roughness?: number; attach?: string; /** How much of it is lit from inside */ glow?: number }) {
  const compile = useMemo(() => bleeding(wounds, trickles, spread), [wounds, trickles, spread])
  return <meshStandardMaterial attach={attach} color={color} metalness={metalness} roughness={roughness} emissive={color} emissiveIntensity={glow} onBeforeCompile={compile} customProgramCacheKey={() => 'bloody-skin'} />
}

const DOWN = new Vector3(0, -1, 0)
/** Any number of loose wet ends in one draw. They hang straight down however whatever they are fixed to is lying. */
export function Noodles({ shape, color = '#ffffff', shake, wet = true, glow }: { /** Not meat at all, and lit from inside */ glow?: string; shape: BufferGeometry; /** On top of whatever colours they have already */ color?: string; /** 1 is the way they always move */ shake?: () => number; wet?: boolean }) {
  const mesh = useRef<Mesh>(null), hang = useMemo(newHang, []), turn = useMemo(() => new Quaternion(), []), s = useMemo(() => ({ at: new Vector3(), was: new Vector3(), speed: new Vector3(), lag: new Vector3(), swing: new Vector3(), here: false }), [])
  const compile = useMemo(() => (shader: WebGLProgramParametersWithUniforms) => { wobble(shader, hang); if (wet && !glow) fleshy(shader, { fat: 0.7 }) }, [hang, wet, glow])
  useFrame(({ clock }, delta) => {
    if (!mesh.current) return
    sway.value = clock.elapsedTime
    // Whatever it is on goes first, and then they catch up, and then they go too far
    const dt = Math.min(delta, 0.04); mesh.current.getWorldPosition(s.at)
    if (!s.here || s.at.distanceToSquared(s.was) > 1) { s.here = true; s.lag.copy(s.at); s.speed.set(0, 0, 0) }
    s.was.copy(s.at); s.swing.copy(s.at).sub(s.lag); s.speed.addScaledVector(s.swing, 210 * dt).multiplyScalar(Math.exp(-7 * dt)); s.lag.addScaledVector(s.speed, dt); s.swing.clampLength(0, 0.4)
    hang.down.value.copy(DOWN).addScaledVector(s.swing, -4.5).normalize().applyQuaternion(mesh.current.getWorldQuaternion(turn).invert())
    if (shake) hang.shake.value = shake()
  })
  if (glow) return <mesh ref={mesh} geometry={shape} raycast={ignoreRaycast}><meshStandardMaterial vertexColors color={glow} roughness={0.06} emissive={glow} emissiveIntensity={0.9} transparent opacity={0.8} onBeforeCompile={compile} customProgramCacheKey={() => 'noodles-glow'} /></mesh>
  return <mesh ref={mesh} geometry={shape} raycast={ignoreRaycast}><meshStandardMaterial vertexColors color={color} roughness={wet ? 0.16 : 0.42} metalness={0.02} emissive={either('#2a0403', '#0a2a90')} emissiveIntensity={wet ? 0.16 : 0.05} onBeforeCompile={compile} customProgramCacheKey={() => wet ? 'noodles-wet' : 'noodles'} /></mesh>
}

/** Torn end of a limb, pointing up the Y axis, for a limb of radius 1. Nobody tears the same way twice, or not until the fourth time. */
function buildStump(which: number) {
  // Raw meat, with the bone it was wrapped round standing out of it
  const dome = new SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), points = dome.getAttribute('position'), lean = which * 2.1
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i), a = Math.atan2(z, x), far = Math.hypot(x, z)
    // Bundles of muscle, each a little proud of the ones beside it, and more of it left up one side than the other
    const lump = 1 + 0.2 * Math.abs(Math.sin(a * (3 + which * 0.5) + far * 2)) * far + 0.09 * Math.sin(x * 11 - z * 9 + which), left = 1 + 0.55 * Math.sin(a + lean) * far, pit = 1 - 0.45 * Math.exp(-far * far * 9)
    points.setXYZ(i, x * (0.93 + 0.05 * lump), y * 0.36 * lump * left * pit, z * (0.93 + 0.05 * lump))
  }
  dome.computeVertexNormals()
  // One long rag of skin that very nearly held, and a vein or two nobody has told
  const flap = fringe({ seed: 71 + which * 7, count: 3, radius: 0.95, long: [1.2, 2.9], r: [0.2, 0.34], lean: 0.9, colours: ['#ffffff', '#dfe6f4'], limp: 0.95, drop: 0, thin: 0.35 }).slice(0, 1 + which % 2)
  return {
    flesh: dome,
    loose: noodles([...tuft({ seed: 5 + which * 11, count: 11, spread: 0.72, long: [0.7, 3.4 + which * 0.7], r: [0.06, 0.17], base: 0.2 }), ...tuft({ seed: 15 + which * 5, count: 2, spread: 0.4, long: [3, 5.2], r: [0.05, 0.08], base: 0.2, pinched: 3 }), ...fringe({ seed: 9 + which * 13, count: 14, radius: 0.86, long: [0.4, 2.3], r: [0.06, 0.13], lean: 0.8 })]),
    skin: noodles([...fringe({ seed: 21 + which * 17, count: 13, radius: 0.97, long: [0.22, 1.1], r: [0.11, 0.2], lean: 0.95, colours: ['#ffffff', '#e8ecf6', '#cfd8ee'], limp: 0.75, drop: 0.1, thin: 0.25 }), ...flap], 8),
    // It came out of its socket, or it did not
    bone: which % 3 === 1 ? boneEnd(0.23) : brokenBone(0.25), whole: which % 3 === 1, lean: [0.1 * Math.sin(lean), 0, 0.12 * Math.cos(lean)] as [number, number, number],
  }
}
const stumps: ReturnType<typeof buildStump>[] = []
let turns = 0
const stumpShapes = (which: number) => stumps[which] ??= buildStump(which)
const KINDS = 3
export const BONE = either('#e6d9bd', '#dfe3dc')

/** Meat, a length of bone with its knuckle still on, and loose wet ends hanging off it. Points up its own Y axis. */
export function Stump({ radius, skinColor, bone = 1.5, shake }: { radius: number; skinColor: string; /** How far the bone sticks out, next to how thick the limb is */ bone?: number; shake?: () => number }) {
  const [which] = useState(() => turns++ % KINDS), parts = stumpShapes(which)
  return <group scale={radius}>
    <mesh geometry={parts.flesh} castShadow raycast={ignoreRaycast}><FleshMaterial wet /></mesh>
    <Noodles shape={parts.loose} shake={shake} /><Noodles shape={parts.skin} color={skinColor} wet={false} shake={shake} />
    {bone > 0 && <mesh geometry={parts.bone} scale={[1, bone * (parts.whole ? 1 : 0.92), 1]} rotation={parts.lean} castShadow raycast={ignoreRaycast}>{parts.whole ? <BoneMaterial /> : <meshStandardMaterial vertexColors roughness={0.36} metalness={0.02} emissive={either('#2a120a', '#1a2c60')} emissiveIntensity={0.1} />}</mesh>}
  </group>
}
/** Not white. Never white: it has been inside somebody. */
export const BoneMaterial = () => <meshStandardMaterial color={BONE} roughness={0.38} metalness={0.02} emissive={either('#2a120a', '#1a2c60')} emissiveIntensity={0.1} />
const UP = new Vector3(0, 1, 0)
const ignoreRaycast = () => {}

const LINKS = 12
/**
 * Strings of tissue still joining two things that have been pulled apart. They sag, stretch thin, and give way one at a time.
 * `ends` fills in both ends in the world and says how far apart is too far for the last of them.
 */
export function Strands({ count = 11, ends, loud = 0.6 }: { count?: number; ends: (from: Vector3, to: Vector3) => number | null; loud?: number }) {
  const mesh = useRef<InstancedMesh>(null)
  const s = useMemo(() => ({
    from: new Vector3(), to: new Vector3(), a: new Vector3(), b: new Vector3(), along: new Vector3(), size: new Vector3(), turn: new Quaternion(), place: new Matrix4(), home: new Matrix4(),
    threads: Array.from({ length: count }, (_, i) => ({ snapped: 0, give: 0.35 + (i * 0.618 % 1) * 0.65, off: new Vector3(Math.cos(i * 2.4), Math.sin(i * 1.7) * 0.4, Math.sin(i * 2.4)).multiplyScalar(0.02 + (i * 0.37 % 1) * 0.045), thick: 0.0028 + (i * 0.41 % 1) * 0.0055, slack: 0.03 + (i * 0.73 % 1) * 0.12 })),
  }), [count])
  useFrame(({ clock }, delta) => {
    const node = mesh.current
    if (!node) return
    const most = ends(s.from, s.to)
    node.visible = most !== null
    if (most === null) return
    const apart = s.from.distanceTo(s.to), t = clock.elapsedTime
    s.home.copy(node.matrixWorld).invert()
    s.threads.forEach((thread, i) => {
      if (!thread.snapped && apart > most * thread.give) { thread.snapped = 0.001; playSnapSound(loud) }
      if (thread.snapped) thread.snapped = Math.min(1, thread.snapped + delta * 3.4)
      const point = (out: Vector3, at: number) => {
        out.copy(s.from).lerp(s.to, at).addScaledVector(thread.off, 1 + Math.sin(at * Math.PI) * 0.4)
        out.y = Math.max(0.012, out.y - Math.sin(at * Math.PI) * thread.slack * Math.max(0.12, 1 - apart / most))
        out.x += Math.sin(t * 3 + i) * Math.sin(at * Math.PI) * 0.006
        return out
      }
      for (let link = 0; link < LINKS; link++) {
        const lower = link < LINKS / 2, keep = 1 - thread.snapped * 0.82
        // Once it goes, each half springs back to the end it is still on
        const place = (k: number) => thread.snapped ? lower ? k * keep : 1 - (1 - k) * keep : k
        point(s.a, place(link / LINKS)); point(s.b, place((link + 1) / LINKS))
        const long = s.along.copy(s.b).sub(s.a).length(), middle = Math.abs((link + 0.5) / LINKS - 0.5) * 2
        s.turn.setFromUnitVectors(UP, s.along.divideScalar(Math.max(long, 1e-5)))
        // Thinnest in the middle, and thinner the further it is drawn out
        const thick = thread.thick * (0.35 + middle * 0.9) * MathUtils.lerp(1.35, 0.5, Math.min(1, apart / most))
        s.place.compose(s.a.lerp(s.b, 0.5), s.turn, s.size.set(thick, long * 1.08, thick)).premultiply(s.home)
        node.setMatrixAt(i * LINKS + link, s.place)
      }
    })
    node.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, count * LINKS]} frustumCulled={false} raycast={ignoreRaycast}><cylinderGeometry args={[1, 1, 1, 6]} /><meshStandardMaterial color={gore('#2a5cc4')} emissive={gore('#061c66')} emissiveIntensity={either(0.12, 0.3)} roughness={0.08} /></instancedMesh>
}

const limbAim = new Vector3()
/** A length of arm with the arm shot off it: bare bone between two ragged ends. Runs up +Y from the end nearer the body, `length` far or as far as `placeShotLimb` says. */
export function ShotLimb({ radius, color, length = 1, place }: { radius: number; color: string; length?: number; place?: (node: Group | null) => void }) {
  return <group ref={place}>
    <Stump radius={radius} skinColor={color} bone={0} />
    <group name="far" position={[0, length, 0]} rotation={[Math.PI, 0, 0]}><Stump radius={radius * 0.92} skinColor={color} bone={0} /></group>
    {/* Two bones, side by side, the way there are in there */}
    <group name="bone" position={[0, length / 2, 0]} scale={[1, length, 1]}>{[-0.2, 0.22].map((x, i) => <mesh key={x} position={[x * radius, 0, i * radius * 0.12]} castShadow raycast={ignoreRaycast}><cylinderGeometry args={[radius * (0.17 + i * 0.05), radius * (0.22 - i * 0.03), 1, 11]} /><BoneMaterial /></mesh>)}</group>
  </group>
}
/** Stretches one between two joints */
export function placeShotLimb(node: Group | null, start: Vector3, end: Vector3) {
  if (!node) return
  const length = Math.max(limbAim.copy(end).sub(start).length(), 0.001)
  node.position.copy(start); node.quaternion.setFromUnitVectors(UP, limbAim.divideScalar(length))
  for (const child of node.children) { if (child.name === 'far') child.position.y = length; else if (child.name === 'bone') { child.position.y = length / 2; child.scale.y = length } }
}
