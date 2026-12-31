import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, MeshStandardMaterial, Vector3 } from 'three'
import type { BufferGeometry, Group, Mesh, MeshBasicMaterial } from 'three'
import { type NutMode, type NutState } from '@/lib/nutCrewAI'
import type { NutKind } from '@/lib/nutNews'
import { eyelid, globe, nutBody, type NutLimb } from '@/lib/nutShapes'
import { overhead } from '@/lib/wet'

const nothing = () => {}
/** Lights them from nowhere, for when there is nothing else in the view and no light to see it by */
export const upClose = { value: 0 }
const NOISE = `uniform float upClose; varying float vMade; varying vec3 vHere; float tall;
float speck(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cloud(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(speck(i), speck(i + vec3(1,0,0)), f.x), mix(speck(i + vec3(0,1,0)), speck(i + vec3(1,1,0)), f.x), f.y), mix(mix(speck(i + vec3(0,0,1)), speck(i + vec3(1,0,1)), f.x), mix(speck(i + vec3(0,1,1)), speck(i + vec3(1,1,1)), f.x), f.y), f.z); }
float made(float k) { return 1. - step(.5, abs(vMade - k)); }
`
/** What each of the things in lib/nutShapes.ts is like after thirty years in a kitchen: how it shines, what has come off it, and what has got on it */
const WORN = `#include <color_fragment>
float big = cloud(vHere * 8.5), mid = cloud(vHere * 37. + big * 2.), fine = cloud(vHere * 170.), near = 1. - smoothstep(.25, 1.1, length(fwidth(vHere)) * 170.);
float gloss = .6, steel = 0.; tall = 0.;
if (vMade < .5) {
  float chip = smoothstep(.69, .74, mid * .62 + big * .38), lip = smoothstep(.6, .7, mid * .62 + big * .38) - chip, crack = (1. - smoothstep(.002, .013, abs(cloud(vHere * 11. + mid * .55) - .5))) * smoothstep(.45, .6, big), drip = cloud(vec3(vHere.x * 46., vHere.y * 3.2, vHere.z * 46.));
  diffuseColor.rgb *= mix(.5, 1.06, smoothstep(.22, .68, big)) * (1. - .42 * smoothstep(.56, .8, drip)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .5, vec3(.2, .165, .115), .7) * (.6 + .5 * fine), chip * .82); diffuseColor.rgb *= (1. - crack * .62) * (1. - lip * .3);
  gloss = mix(.36, .74, big) + chip * .25 + fine * near * .08; tall = -chip * .0011 - crack * .0014 + fine * near * .00022 + mid * .0009;
} else if (vMade < 1.5) {
  float rust = smoothstep(.46, .66, big * .5 + mid * .5); diffuseColor.rgb = mix(diffuseColor.rgb * (.7 + .3 * fine), mix(vec3(.2, .068, .022), vec3(.34, .15, .05), fine), rust * .82); steel = .92 - rust * .82; gloss = mix(.27 + .14 * mid, .86, rust); tall = rust * (.0006 + fine * near * .0006);
} else if (vMade < 2.5) {
  float weave = sin(vHere.y * 1150.) * sin((vHere.x + vHere.z) * 1150.) * (1. - smoothstep(.4, 1.6, length(fwidth(vHere)) * 1150.)), stain = smoothstep(.5, .74, big * .6 + mid * .4); diffuseColor.rgb *= (.82 + .2 * mid + .12 * weave) * (1. - stain * .5); gloss = .93 - stain * .25; tall = weave * .00026 + mid * .0013;
} else if (vMade < 3.5) { diffuseColor.rgb *= .75 + .5 * mid; gloss = .1 + .14 * big; tall = mid * .0008; }
else if (vMade < 4.5) { diffuseColor.rgb *= mix(vec3(.5, .33, .16), vec3(1.), smoothstep(.2, .62, mid)); gloss = .2 + .2 * mid; tall = mid * .0004; }
else { diffuseColor.rgb *= .75 + .4 * mid; gloss = .5 + .3 * big; }`
const BUMPED = `#include <normal_fragment_maps>
{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 slope = sign(det) * (dFdx(tall) * r1 + dFdy(tall) * r2); normal = normalize(abs(det) * normal - slope * 1.25); }`
let shell: MeshStandardMaterial | null = null
/** One material between the four of them, which knows what each part of them is meant to be */
export const coat = () => shell ??= Object.assign(new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, envMap: overhead(), envMapIntensity: 0.42 }), { onBeforeCompile: (shader: { uniforms: object; vertexShader: string; fragmentShader: string }) => {
  Object.assign(shader.uniforms, { upClose }); shader.vertexShader = `attribute float surface; varying float vMade; varying vec3 vHere;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMade = surface; vHere = position;')
  shader.fragmentShader = `${NOISE}${shader.fragmentShader}`.replace('#include <color_fragment>', WORN).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gloss, .06, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = steel;').replace('#include <normal_fragment_maps>', BUMPED).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * upClose * (.18 + 1.15 * pow(max(0., dot(normal, normalize(normalize(vViewPosition) + vec3(.25, .7, 0.)))), 1.6));')
} })
export interface Gait { /** Radians round a pair of steps */ step: number; speed: number; /** Lit from inside: 0 to 1 */ glare: number }
export const standing = (): Gait => ({ step: 0, speed: 0, glare: 0 })

/** Goes where it is told, late, and then a bit past it, the way a thing on rams does */
class Ram { at: number; private going = 0; constructor(at = 0) { this.at = at } to(want: number, dt: number, stiff = 150, loose = 15) { this.going += ((want - this.at) * stiff - this.going * loose) * dt; this.at += this.going * dt; return this.at } }
const chance = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }
/** Every so often something in there shorts out: nothing, and then a shudder */
const tic = (t: number, which: number) => { const beat = t * 0.9 + which * 3.7, k = beat - Math.floor(beat); return chance(Math.floor(beat) + which * 17) > 0.8 ? Math.sin(k * 74) * Math.exp(-k * 9) : 0 }
const look = new Vector3()

/** One of them, stood at the middle of wherever it is put, doing whatever `read` says it is doing */
export function NutFigure({ kind, read, gait, frames }: { /** Where its arms are, and what they bend at, for whoever is trying to have one off it */ frames?: Array<{ arm: Group | null; elbow: Group | null }>; kind: NutKind; read: () => Pick<NutState, 'mode' | 'time'>; gait: Gait }) {
  const { body, arm, leg, jaw, shoulder, hip, hinge, eye, ball, lid, iris, glow } = nutBody(kind), shapes = useMemo(() => ({ globe: globe(ball, iris, glow), lid: eyelid(ball, lid) }), [ball, iris, glow, lid]), odd = kind.length + kind.charCodeAt(0)
  const whole = useRef<Group>(null), top = useRef<Group>(null), mouth = useRef<Group>(null), arms = useRef<Array<Group | null>>([]), elbows = useRef<Array<Group | null>>([]), legs = useRef<Array<Group | null>>([]), knees = useRef<Array<Group | null>>([]), eyes = useRef<Array<Group | null>>([]), lamps = useRef<Array<Mesh | null>>([]), upper = useRef<Array<Mesh | null>>([]), lower = useRef<Array<Mesh | null>>([])
  const rams = useMemo(() => ({ lean: new Ram(), roll: new Ram(), gape: new Ram(), hop: new Ram(), reach: [new Ram(), new Ram()], out: [new Ram(0.12), new Ram(0.12)], bend: [new Ram(0.2), new Ram(0.2)], into: new Ram(), lids: 0, turn: 0, tip: 0, next: 0, to: [0, 0] }), [])
  useFrame(({ clock, camera }, delta) => {
    const { mode, time } = read(), t = clock.elapsedTime, r = rams, dt = Math.min(delta, 0.033), g = gait, stride = Math.min(1, g.speed / 2.4), amp = (0.3 + stride * 0.26) * stride
    if (!whole.current || !top.current || !mouth.current) return
    const want = POSES[mode](time, t), still = mode === 'still', dead = mode === 'dead'
    if (!still) {
      const alive = +!dead, lean = r.lean.to(want.lean + stride * 0.1, dt, dead ? 400 : 110, dead ? 40 : 14), roll = r.roll.to(want.roll, dt, 110, 14), hop = r.hop.to(want.hop ?? 0, dt, 300, 30)
      // From one foot to the other, and down a bit in the middle of each, because now it has got knees
      whole.current.rotation.set(lean, 0, roll + Math.cos(g.step) * 0.045 * stride); whole.current.position.y = hop - hip[1] * (1 - Math.cos(Math.sin(g.step) * amp))
      top.current.rotation.set(tic(t, odd) * 0.05 * alive, Math.sin(g.step) * 0.09 * stride + tic(t, odd + 5) * 0.11 * alive, tic(t, odd + 2) * 0.05 * alive)
      mouth.current.rotation.x = Math.max(0, r.gape.to(want.gape + Math.abs(tic(t, odd + 9)) * 0.3 * alive, dt, 420, 26))
      for (const i of [0, 1]) {
        const turn = g.step + i * Math.PI, up = Math.max(0, -Math.cos(turn)) * stride, knee = up * 0.95 + (dead ? Math.min(0.8, time * 1.6) * (i ? 1 : 0.5) : 0); legs.current[i]?.rotation.set(Math.sin(turn) * amp - knee * 0.48, 0, 0); knees.current[i]?.rotation.set(knee, 0, 0)
        const bend = Math.max(0, r.bend[i].to((want.bend?.[i] ?? 0.24) + stride * 0.3, dt, 170, 15) + tic(t, odd + i * 4 + 1) * 0.22 * alive), reach = r.reach[i].to(want.reach[i], dt, 170, 15); arms.current[i]?.rotation.set(-reach + bend * 0.5 - Math.sin(turn) * amp * 0.7, 0, (i ? -1 : 1) * r.out[i].to(want.out ?? 0.12, dt)); elbows.current[i]?.rotation.set(-bend, 0, -r.into.to(want.into ?? 0, dt / 2, 170, 15))
      }
    }
    // ---- The eyes go on working when nothing else does. They find you, stop, and find you again
    if (t > r.next && !dead) { r.next = t + 0.25 + chance(t) * 0.9; look.copy(camera.position); if (camera.parent) camera.getWorldPosition(look); top.current.worldToLocal(look); look.y -= eye[1]; look.z -= eye[2]; r.to = look.z > 0.1 ? [MathUtils.clamp(Math.atan2(look.x, look.z), -0.62, 0.62), MathUtils.clamp(-Math.atan2(look.y, Math.hypot(look.x, look.z)), -0.42, 0.42)] : [0, 0.05] }
    r.turn = MathUtils.damp(r.turn, r.to[0], 26, dt); r.tip = MathUtils.damp(r.tip, r.to[1], 26, dt)
    const phase = (t * 0.24 + odd * 0.31) % 1, wide = mode === 'attack' || mode === 'charge' ? 1 : 0, shut = dead ? 0.55 : still ? 0 : phase > 0.965 ? 1 : 0; r.lids = MathUtils.damp(r.lids, shut, 30, dt)
    const bright = dead ? Math.max(0, 0.7 - time) * +(Math.random() > 0.5) : (0.5 + g.glare * 2.6) * (g.glare > 0.4 ? 0.75 + 0.25 * Math.sin(t * 5.3) : 1) * (Math.abs(tic(t, odd)) > 0.3 ? 0.35 : 1)
    for (const i of [0, 1]) {
      // One of the pair is always a little behind, and one of the lids has never come all the way up
      const lazy = i ? 0.8 : 1, droop = i ? 0.2 : 0, open = (0.78 - droop + wide * 0.3) * (1 - r.lids); eyes.current[i]?.rotation.set(r.tip * lazy, r.turn * lazy + (i ? 0.05 : -0.03), 0); if (upper.current[i]) upper.current[i]!.rotation.x = -open - 0.02; if (lower.current[i]) lower.current[i]!.rotation.x = Math.PI + open * 0.72
      const n = lamps.current[i]; if (n) { n.visible = bright > 0.02; (n.material as MeshBasicMaterial).color.set(glow).multiplyScalar(bright * 1.5); n.scale.setScalar(1 + g.glare * 0.7) }
    }
  })
  const piece = (shape: BufferGeometry) => <mesh geometry={shape} material={coat()} dispose={null} raycast={nothing} />
  const limb = (n: NutLimb, i: number, joints: typeof knees) => <>{piece(n.upper)}<group ref={x => { joints.current[i] = x; if (frames && joints === elbows) (frames[i] ??= { arm: null, elbow: null }).elbow = x }} position={[0, -n.joint, 0]}>{piece(n.lower)}</group></>
  return <group ref={whole} name={`nut-${kind}`}>
    {([1, -1] as const).map((s, i) => <group key={s} ref={n => { legs.current[i] = n }} position={[s * hip[0], hip[1], hip[2]]}>{limb(leg, i, knees)}</group>)}
    <group ref={top}>
      {piece(body)}
      <group ref={mouth} position={hinge}>{piece(jaw)}</group>
      {([1, -1] as const).map((s, i) => <group key={s} ref={n => { arms.current[i] = n; if (frames) (frames[i] ??= { arm: null, elbow: null }).arm = n }} position={[s * shoulder[0], shoulder[1], shoulder[2]]} scale={[s, 1, 1]}>{limb(arm[i], i, elbows)}</group>)}
      {([1, -1] as const).map((s, i) => <group key={s} position={[s * eye[0], eye[1], eye[2]]}>
        <group ref={n => { eyes.current[i] = n }}>{piece(shapes.globe)}<mesh ref={n => { lamps.current[i] = n }} position={[0, 0, ball * 0.985]} raycast={nothing}><circleGeometry args={[iris * 0.42, 14]} /><meshBasicMaterial toneMapped={false} fog={false} polygonOffset polygonOffsetFactor={-2} /></mesh></group>
        <mesh ref={n => { upper.current[i] = n }} geometry={shapes.lid} material={coat()} raycast={nothing} dispose={null} /><mesh ref={n => { lower.current[i] = n }} geometry={shapes.lid} material={coat()} raycast={nothing} dispose={null} />
      </group>)}
    </group>
  </group>
}
interface Pose { lean: number; roll: number; gape: number; reach: [number, number]; out?: number; /** Elbows */ bend?: [number, number]; /** Forearms, across the front of it */ into?: number; hop?: number }
const rest: Pose = { lean: 0, roll: 0, gape: 0.05, reach: [0.05, 0.05] }
/** What each thing they do looks like, from how long they have been at it and what the clock says */
const POSES: Record<NutMode, (time: number, clock: number) => Pose> = {
  idle: (_, t) => ({ ...rest, roll: Math.sin(t * 0.6) * 0.03 }), walk: () => ({ ...rest, gape: 0.1 }), still: () => rest, wait: (_, t) => ({ ...rest, lean: 0.12, roll: Math.sin(t * 0.9) * 0.09, gape: 0.16 }),
  drum: time => ({ lean: 0.05, roll: Math.sin(time * 13) * 0.03, gape: 0.15 + 0.2 * Math.max(0, Math.sin(time * 26)), reach: [0.75 + 0.4 * Math.max(0, Math.sin(time * 26)), 0.75 + 0.4 * Math.max(0, -Math.sin(time * 26))], out: -0.12, bend: [0.8, 0.8], into: 0.85 }),
  charge: (_, t) => ({ lean: 0.26, roll: 0, gape: 0.62 + 0.08 * Math.sin(t * 21), reach: [1.35 + 0.12 * Math.sin(t * 17), 1.35 + 0.12 * Math.cos(t * 19)], out: 0.06, bend: [0.55, 0.75], into: 0.2 }), bang: time => ({ lean: time < 0.25 ? 0.5 : -0.16, roll: Math.sin(time * 9) * 0.12 * Math.exp(-time * 2), gape: 0.5, reach: [1.9, 1.9], out: 0.35, bend: [0.7, 0.7] }),
  duct: () => rest, window: (time, t) => ({ lean: 0.17, roll: 0.2 * Math.sin(t * 0.8), gape: 0.12 + 0.06 * time, reach: [2.1 + 0.25 * Math.max(0, Math.sin(t * 7)), 1.95], out: 0.34, bend: [0.8, 0.6] }), flee: () => ({ lean: 0.2, roll: 0, gape: 0.3, reach: [2.6, 2.6], out: 0.5, bend: [1.3, 1.1] }),
  gloat: (_, t) => ({ lean: 0.05, roll: Math.sin(t * 1.5) * 0.12, gape: 0.1 + 0.1 * Math.max(0, Math.sin(t * 1.5)), reach: [0.1, 0.6 + 0.3 * Math.sin(t * 3)], bend: [0.25, 1.5 + 0.3 * Math.sin(t * 3)] }),
  attack: (time, t) => ({ lean: 0.2 + 0.1 * Math.sin(t * 43), roll: 0.09 * Math.sin(t * 37), gape: Math.min(0.95, time * 9), reach: [1.75 + 0.2 * Math.sin(t * 31), 1.75 + 0.2 * Math.cos(t * 29)], out: 0.02, bend: [0.5 + 0.3 * Math.sin(t * 27), 0.6], into: 0.3 }), dead: time => ({ lean: -Math.min(1.45, (time * 2.3) ** 2), roll: 0.2, gape: 0.9, reach: [0.4, 1.2], out: 0.7, bend: [0.3, 1.3], hop: -Math.min(0.1, time * 0.2) }),
}
/** Seconds of one lying about before whatever is left of it is swept up */
export const LIES = 7
export const seen = (mode: NutMode, time: number) => mode !== 'duct' && !(mode === 'dead' && time > LIES)
