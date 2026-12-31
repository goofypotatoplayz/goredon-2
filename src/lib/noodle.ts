import { BufferAttribute, BufferGeometry, Color, MathUtils, Vector3 } from 'three'
import type { WebGLProgramParametersWithUniforms } from 'three'
import { gore } from './fleshTone'

/**
 * What everybody is full of. Every ragged edge in the game is made of these: soft tubes with round ends, still fixed at one
 * end, that hang whichever way is down and never quite stop moving. Nothing that comes out of anybody has a point on it.
 */
export interface Noodle {
  root: Vector3
  /** Which way it comes out */
  way: Vector3
  long: number
  /** How thick it is where it is still attached */
  r: number
  /** How much thinner it is by the far end: 0 is not at all */
  thin?: number
  /** A drop hanging off the end, as a share of its thickness */
  drop?: number
  /** Pinched along its length, like gut: how many times */
  pinched?: number
  /** How far it gives way to its own weight: 0 stands up straight, 1 hangs */
  limp?: number
  colour?: string
}

const AROUND = 7
/** How thick one is, `t` of the way along: never comes to a point, and never ends in a flat face */
export function thickness({ r, thin = 0.5, drop = 0, pinched = 0, long }: Noodle, t: number): number {
  const body = r * (1 - thin * t) * (1 - (pinched ? 0.28 * Math.abs(Math.sin(t * Math.PI * pinched)) ** 6 : 0)), bead = r * drop * Math.exp(-(((t - 0.93) / 0.07) ** 2)), whole = body + bead
  // The last of it is half a ball
  const cap = Math.min(0.5, whole / Math.max(long, 1e-4)), left = (1 - t) / cap
  return left >= 1 ? whole : whole * Math.sqrt(Math.max(0, 1 - (1 - left) ** 2))
}

/** Any number of them as one shape, for one draw */
export function noodles(list: readonly Noodle[], rings = 12): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], root: number[] = [], way: number[] = [], run: number[] = [], paint: number[] = [], index: number[] = []
  const y = new Vector3(), x = new Vector3(), z = new Vector3(), spoke = new Vector3(), colour = new Color()
  list.forEach((n, which) => {
    y.copy(n.way).normalize(); x.set(Math.abs(y.x) > 0.8 ? 0 : 1, 0, Math.abs(y.x) > 0.8 ? 1 : 0).cross(y).normalize(); z.crossVectors(x, y)
    colour.set(n.colour ?? '#ffffff')
    const start = pos.length / 3
    for (let ring = 0; ring <= rings; ring++) {
      // More rings where it rounds off
      const s = ring / rings, t = s < 0.7 ? s / 0.7 * 0.8 : MathUtils.lerp(0.8, 1, Math.sin((s - 0.7) / 0.3 * Math.PI / 2)), r = thickness(n, t)
      for (let side = 0; side <= AROUND; side++) {
        const a = side / AROUND * Math.PI * 2
        spoke.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a))
        pos.push(n.root.x + y.x * t * n.long + spoke.x * r, n.root.y + y.y * t * n.long + spoke.y * r, n.root.z + y.z * t * n.long + spoke.z * r)
        // Towards the very end it faces forwards
        const end = MathUtils.smoothstep(t, 1 - Math.min(0.5, n.r / n.long), 1)
        nor.push(...spoke.multiplyScalar(1 - end * 0.85).addScaledVector(y, end).normalize().toArray())
        uv.push(side / AROUND, t * n.long * 3); root.push(n.root.x, n.root.y, n.root.z); way.push(y.x, y.y, y.z); run.push(t, n.long, which * 2.399, n.limp ?? 0.9); paint.push(colour.r, colour.g, colour.b)
        if (ring < rings && side < AROUND) { const i = start + ring * (AROUND + 1) + side, j = i + AROUND + 1; index.push(i, j, i + 1, i + 1, j, j + 1) }
      }
    }
  })
  const shape = new BufferGeometry()
  for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['root', root, 3], ['way', way, 3], ['run', run, 4], ['color', paint, 3]] as const) shape.setAttribute(name, new BufferAttribute(Float32Array.from(data), size))
  shape.setIndex(index); shape.computeBoundingSphere()
  // They move about, so there has to be room for them to
  if (shape.boundingSphere) shape.boundingSphere.radius *= 2
  return shape
}

/** The time, for all of them at once */
export const sway = { value: 0 }
export interface Hang { /** Which way is down, in the noodles' own space */ down: { value: Vector3 }; /** 1 is the way they always move. More is somebody pulling. */ shake: { value: number } }
export const newHang = (): Hang => ({ down: { value: new Vector3(0, -1, 0) }, shake: { value: 1 } })

/** Bends them in the vertex shader, so a hundred cost no more than one */
export function wobble(shader: WebGLProgramParametersWithUniforms, hang: Hang) {
  shader.uniforms.sway = sway; shader.uniforms.down = hang.down; shader.uniforms.shake = hang.shake
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec3 root; attribute vec3 way; attribute vec4 run;
      uniform float sway; uniform vec3 down; uniform float shake;
      vec3 noodleAside() { vec3 s = cross(way, vec3(0.31, 0.77, 0.55)); return normalize(s * cos(run.z) + cross(way, s) * sin(run.z)); }
      vec3 noodleAlong() {
        float h = run.w * smoothstep(0.0, 0.6, run.x);
        return normalize(mix(way, down, h) + noodleAside() * (0.9 * h * (1.0 - h) + 0.02));
      }
      // Turns what used to face along one way until it faces along another
      vec3 noodleTurn(vec3 v, vec3 a, vec3 b) { vec3 k = cross(a, b); float c = max(dot(a, b), -0.985); return v * c + cross(k, v) + k * dot(k, v) / (1.0 + c); }`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 noodleWay = noodleAlong();
      objectNormal = noodleTurn(objectNormal, way, noodleWay);`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 noodleSpoke = position - root - way * run.x * run.y;
      float slack = run.x * run.x * run.y * run.w * shake;
      vec3 noodleSide = noodleAside();
      transformed = root + noodleAlong() * run.x * run.y + noodleTurn(noodleSpoke, way, noodleAlong())
        + noodleSide * sin(sway * 3.3 + run.z + run.x * 3.4) * slack * 0.13
        + cross(noodleAlong(), noodleSide) * sin(sway * 2.3 + run.z * 1.7 + run.x * 5.1) * slack * 0.1;`)
}

const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** Wet insides, lightest first */
export const INSIDE = [gore('#a9c4ee'), gore('#6f97d6'), gore('#2c5ec6'), gore('#123a9c'), gore('#0a2472')] as const
/** A ragged edge: noodles all the way round a hole, leaning outwards. Lies in the XZ plane and opens up +Y. */
export function fringe({ seed, count, radius, deep = 1, long, r, lean = 0.6, colours = INSIDE, limp = 0.9, drop = 0.35, thin = 0.45 }: { seed: number; count: number; radius: number; /** How deep the hole is next to how wide */ deep?: number; long: readonly [number, number]; r: readonly [number, number]; /** 0 is straight up out of it, 1 is flat */ lean?: number; colours?: readonly string[]; limp?: number; drop?: number; thin?: number }): Noodle[] {
  const next = random(seed)
  return Array.from({ length: count }, (_, i): Noodle => {
    const a = (i + (next() - 0.5) * 0.7) / count * Math.PI * 2, out = new Vector3(Math.sin(a), 0, Math.cos(a) * deep), tilt = lean * (0.6 + next() * 0.8)
    return { root: out.clone().multiplyScalar(radius * (0.93 + next() * 0.1)), way: out.clone().normalize().multiplyScalar(tilt).add(new Vector3((next() - 0.5) * 0.3, 1 - tilt * 0.55, (next() - 0.5) * 0.3)).normalize(), long: long[0] + next() ** 1.7 * (long[1] - long[0]), r: r[0] + next() * (r[1] - r[0]), colour: colours[Math.floor(next() * colours.length)], limp: limp * (0.75 + next() * 0.3), drop, thin }
  })
}
/** Loose ends coming out of the middle of something */
export function tuft({ seed, count, spread, long, r, colours = INSIDE, limp = 1, pinched = 0, base = 0.1, thin = 0.4 }: { seed: number; count: number; spread: number; long: readonly [number, number]; r: readonly [number, number]; colours?: readonly string[]; limp?: number; pinched?: number; base?: number; thin?: number }): Noodle[] {
  const next = random(seed)
  return Array.from({ length: count }, (_, i): Noodle => {
    const a = i * 2.4 + next(), far = Math.sqrt((i + 0.5) / count) * spread
    return { root: new Vector3(Math.sin(a) * far, base, Math.cos(a) * far), way: new Vector3(Math.sin(a) * (0.35 + next() * 0.5), 0.75, Math.cos(a) * (0.35 + next() * 0.5)).normalize(), long: long[0] + next() ** 1.6 * (long[1] - long[0]), r: r[0] + next() * (r[1] - r[0]), colour: colours[Math.floor(next() * colours.length)], limp: limp * (0.8 + next() * 0.2), drop: 0.5, pinched, thin }
  })
}

// ---- Things that are not noodles -----------------------------------------------------------------
/** One end of a long bone: a shaft that swells into two knuckles. A unit long up +Y from the origin, `r` thick in the middle. Lathed, then dented. */
export function boneEnd(r: number, knob = 1.75, rows = 22, sides = 14): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = []
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, y = t < 0.6 ? t / 0.6 * 0.7 : 0.7 + Math.sin((t - 0.6) / 0.4 * Math.PI / 2) * 0.3
    // Straight, then out to the knuckle, then round over the top of it
    const swell = MathUtils.smoothstep(y, 0.55, 0.88) * (knob - 1), over = y > 0.86 ? Math.sqrt(Math.max(0, 1 - ((y - 0.86) / 0.14) ** 2)) : 1
    for (let i = 0; i <= sides; i++) {
      const a = i / sides * Math.PI * 2, two = 1 + swell * 0.42 * Math.cos(a * 2), groove = 1 - swell * 0.16 * Math.exp(-((Math.cos(a) * 3.2) ** 2)), k = r * (1 + swell) * over * two * groove * (1 + 0.03 * Math.sin(a * 3 + y * 9))
      pos.push(Math.cos(a) * k, y - (y > 0.8 ? 0.05 * swell * Math.exp(-((Math.cos(a) * 2.6) ** 2)) * over : 0), Math.sin(a) * k * 0.86); uv.push(i / sides, y)
      if (j < rows && i < sides) { const n = j * (sides + 1) + i; index.push(n, n + sides + 1, n + 1, n + 1, n + sides + 1, n + sides + 2) }
    }
  }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setIndex(index); shape.computeVertexNormals()
  return shape
}
/** One tooth, root at the origin, growing up +Y: a rounded block, worn flat at the biting end. A unit tall. */
export function toothShape(wide = 0.62, deep = 0.5, rows = 9, sides = 12): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = []
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, y = t, top = t > 0.72 ? Math.sqrt(Math.max(0, 1 - ((t - 0.72) / 0.28) ** 2.6)) : 1, waist = 0.74 + 0.26 * MathUtils.smoothstep(t, 0, 0.5)
    for (let i = 0; i <= sides; i++) {
      const a = i / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), square = (Math.abs(c) ** 3.4 + Math.abs(s) ** 3.4) ** (-1 / 3.4)
      pos.push(c * square * wide / 2 * waist * top, y, s * square * deep / 2 * waist * top * (1 - t * 0.25)); uv.push(i / sides, t)
      if (j < rows && i < sides) { const n = j * (sides + 1) + i; index.push(n, n + sides + 1, n + 1, n + 1, n + sides + 1, n + sides + 2) }
    }
  }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setIndex(index); shape.computeVertexNormals()
  return shape
}
