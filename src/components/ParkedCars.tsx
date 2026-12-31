import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, EquirectangularReflectionMapping, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector3, type BufferGeometry } from 'three'
import { CAR_KINDS, carShape, type CarKind } from '@/lib/carShape'
import { lightIn, shaded, type Mood, type Yard } from '@/lib/yard'
import { nothing } from './MallParts'

export interface Parked { x: number; z: number; yaw: number; tint: string; van?: boolean }
/** Metres past which nobody can tell, so it is a good deal fewer pieces */
const CLOSE = 17, FAR = 74
/** What there is to see in the side of a car at night: a row of windows, a few lamps, and a lot of nothing */
function nightSheet() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const pen = c.getContext('2d')!, sky = pen.createLinearGradient(0, 0, 0, 128); sky.addColorStop(0, '#1b2233'); sky.addColorStop(0.44, '#39425a'); sky.addColorStop(0.5, '#15171c'); sky.addColorStop(1, '#08090b'); pen.fillStyle = sky; pen.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 26; i++) { const x = i * 10, h = 8 + (i * 37 % 17); pen.fillStyle = '#0b0d12'; pen.fillRect(x, 62 - h, 9, h + 4); if (i % 3 === 0) { pen.fillStyle = i % 2 ? '#ffd27a' : '#b8d8e0'; pen.fillRect(x + 3, 58 - h * 0.6, 2, 3) } }
  for (const [x, y, r, tint] of [[30, 30, 13, '#ffb060'], [96, 24, 15, '#ffb060'], [164, 32, 12, '#ffb060'], [226, 26, 14, '#ffb060'], [128, 54, 9, '#ff3a6a'], [200, 55, 8, '#4ac8ff']] as const) { const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#fff4dc'); g.addColorStop(0.22, tint); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2) }
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.mapping = EquirectangularReflectionMapping; return map
}
/** Six ways a side of it can face, at each end of it: how much light there is on that */
const WAYS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const
function lightOn(car: Parked, yard: Yard, mood: Mood) {
  const s = Math.sin(car.yaw), c = Math.cos(car.yaw), out = new Color(), indoors = !mood.bright.some(b => b > 0)
  return [-1.3, 1.3].flatMap(end => WAYS.map(([x, y, z]) => { const lx = x * 0.98, ly = 0.8 + y * 0.7, lz = end + z * 1.05, wx = car.x + lx * c + lz * s, wz = car.z - lx * s + lz * c; lightIn(yard, mood, wx, ly, wz, [x * c + z * s, y, z * c - x * s], out, indoors || shaded(yard.solids, wx, ly + 1.3, wz, mood.sun)); return new Vector3(out.r, out.g, out.b) }))
}
const NOISE = /* glsl */`
varying vec3 vSpot; varying vec2 vCoat; varying vec3 vLight; uniform vec3 uTint; uniform float uSeed; uniform float uRust;
float spot3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float cloud(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(spot3(i), spot3(i + vec3(1,0,0)), f.x), mix(spot3(i + vec3(0,1,0)), spot3(i + vec3(1,1,0)), f.x), f.y), mix(mix(spot3(i + vec3(0,0,1)), spot3(i + vec3(1,0,1)), f.x), mix(spot3(i + vec3(0,1,1)), spot3(i + vec3(1,1,1)), f.x), f.y), f.z); }
`
/** Paint, trim and glass all at once: what the light is doing round it, whatever is shining in it, and what the salt has done to the sills */
function carSkin(car: Parked, seed: number, light: Vector3[], env: CanvasTexture) {
  const skin = new MeshBasicMaterial({ vertexColors: true, envMap: env, reflectivity: 1 })
  skin.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uLit: { value: light }, uTint: { value: new Color(car.tint) }, uSeed: { value: seed * 7.31 }, uRust: { value: 0.25 + (seed * 0.37 % 1) * 0.75 } })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 coat; uniform vec3 uLit[12]; varying vec3 vSpot; varying vec2 vCoat; varying vec3 vLight;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vSpot = position; vCoat = coat; vec3 sq = normal * normal; float e = smoothstep(-1.7, 1.7, position.z); vLight = vec3(0.0);
vLight += sq.x * (normal.x > 0.0 ? mix(uLit[0], uLit[6], e) : mix(uLit[1], uLit[7], e)); vLight += sq.y * (normal.y > 0.0 ? mix(uLit[2], uLit[8], e) : mix(uLit[3], uLit[9], e) * 0.4); vLight += sq.z * (normal.z > 0.0 ? mix(uLit[4], uLit[10], e) : mix(uLit[5], uLit[11], e));
vLight *= mix(0.34, 1.0, smoothstep(0.0, 0.72, position.y));`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${NOISE}`).replace('#include <color_fragment>', `float shine = vCoat.x; { vec3 p = vSpot + uSeed;
  float big = cloud(p * 2.3), fine = cloud(p * 17.0), grit = cloud(p * 61.0), low = 1.0 - smoothstep(0.24, 0.62, vSpot.y), hollow = smoothstep(0.55, 0.36, min(length(vSpot.yz - vec2(0.33, 1.42)), length(vSpot.yz - vec2(0.33, -1.42))));
  float eaten = vCoat.y * smoothstep(0.86, 0.98, big * 0.55 + fine * 0.3 + (low * 0.5 + hollow * 0.45) * uRust + grit * 0.12);
  vec3 paint = uTint * (0.82 + 0.36 * big); float flat_ = vCoat.y * smoothstep(0.5, 0.8, cloud(p * vec3(1.6, 0.5, 1.6) + 9.0)) * smoothstep(0.82, 1.0, vSpot.y); paint = mix(paint, vec3(dot(paint, vec3(0.33))) * 1.25 + 0.05, flat_ * 0.45);
  paint = mix(paint, mix(vec3(0.12, 0.045, 0.02), vec3(0.34, 0.14, 0.05), fine), eaten); vec3 tone = mix(vColor.rgb, paint, vCoat.y);
  float muck = clamp(low * 0.55 + (big - 0.5) * 0.4 + (grit - 0.5) * 0.24, 0.0, 0.8); tone = mix(tone, vec3(0.105, 0.09, 0.07), muck * (0.3 + 0.5 * low)); shine *= (1.0 - eaten) * (1.0 - muck * 0.8) * (1.0 - flat_ * 0.6);
  diffuseColor.rgb *= tone * vLight; }`).replace('#include <specularmap_fragment>', 'float specularStrength = shine * 1.0;').replace('#include <envmap_fragment>', `{ vec3 seen = normalize(vWorldPosition - cameraPosition), n = normalize(vWorldNormal), r = reflect(seen, n); float rim = pow(1.0 - max(0.0, -dot(seen, n)), 4.0); vec3 there = textureCube(envMap, envMapRotation * r).rgb; outgoingLight += there * specularStrength * (0.32 + 1.5 * rim); }`)
    // Which way it faces is wanted for every pixel, not only at the corners
    shader.vertexShader = `varying vec3 vWorldNormal;\n${shader.vertexShader.replace('varying vec3 vReflect;', '')}`.replace('#include <envmap_vertex>', 'vWorldPosition = worldPosition.xyz; vWorldNormal = normalize(mat3(modelMatrix) * normal);').replace('#include <envmap_pars_vertex>', 'varying vec3 vWorldPosition;')
    shader.fragmentShader = `varying vec3 vWorldNormal; varying vec3 vWorldPosition;\n${shader.fragmentShader}`.replace('#include <envmap_pars_fragment>', '')
  }
  skin.customProgramCacheKey = () => 'parked-car'; return skin
}
type Shapes = Record<CarKind, { near: BufferGeometry; far: BufferGeometry }>
let cut: Shapes | null = null
const shapes = () => cut ??= Object.fromEntries(CAR_KINDS.map(k => [k, { near: carShape(k), far: carShape(k, true) }])) as Shapes
export const kindOf = (car: Parked, i: number): CarKind => car.van ? 'van' : i % 3 === 1 ? 'hatch' : 'saloon'
/** Everybody's car, and what is under it. One draw each, and nothing at all for the ones in the fog. */
export function ParkedCars({ cars, yard, mood }: { cars: readonly Parked[]; yard: Yard; mood: Mood }) {
  const made = useMemo(() => {
    const env = nightSheet(), group = new Group(), all = shapes(); const list = cars.map((car, i) => { const kind = all[kindOf(car, i)], skin = carSkin(car, i + 1, lightOn(car, yard, mood), env), node = new Group(), near = new Mesh(kind.near, skin), far = new Mesh(kind.far, skin); near.raycast = far.raycast = nothing; node.position.set(car.x, 0, car.z); node.rotation.y = car.yaw; node.add(near, far); node.name = 'parked'; group.add(node); return { node, near, far, skin } }); return { env, group, list }
  }, [cars, yard, mood]), look = useRef({ wait: 0, eye: new Vector3() })
  useEffect(() => () => { made.env.dispose(); made.list.forEach(c => c.skin.dispose()) }, [made])
  useFrame(({ camera }) => { const s = look.current; if (--s.wait > 0) return; s.wait = 5; camera.getWorldPosition(s.eye); s.eye.x -= yard.x; s.eye.z -= yard.z; for (const c of made.list) { const d = c.node.position.distanceTo(s.eye); c.node.visible = d < FAR; c.near.visible = d < CLOSE; c.far.visible = d >= CLOSE } })
  return <primitive object={made.group} position={[yard.x, 0, yard.z]} />
}
