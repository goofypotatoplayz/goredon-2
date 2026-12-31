import { BufferAttribute, BufferGeometry, MathUtils } from 'three'
import { dice } from './cargoTextures'

/**
 * THE ROYAL KNIGHT'S WINGS. They are not his, exactly: they are what was left on when the rest of the light was taken off him.
 * How they beat, and what one of them is made of. Drawn in src/components/KnightWings.tsx.
 */
type V = readonly [number, number, number]
/** Where the left one joins on, from the middle of his chest. The other is the same in a mirror. */
export const WING_ROOT = { x: 0.085, y: 0.17, z: -0.235 } as const
/** How far out the tip of one gets, before he was made any bigger */
export const WING_SPAN = 1.72
const smooth = MathUtils.smoothstep

/**
 * How far up a wing is held, in radians, that many seconds in. 0 `flying` is standing about: half shut, and breathing. 1 is in
 * the air: right up, and then down a good deal faster than it went up, two and a half times a second. The two are mixed, and not
 * the speed of it, so that taking off never makes it jump.
 */
export function flap(t: number, flying: number): number {
  const k = MathUtils.clamp(flying, 0, 1), idle = -0.12 + Math.sin(t * 1.5) * 0.075 + Math.sin(t * 0.63 + 1) * 0.03, a = t * Math.PI * 5, beat = 0.14 + Math.sin(a + 0.45 * Math.sin(a)) * 0.62
  return idle + (beat - idle) * k
}
/** How far back it is folded: well out of everybody's way on the ground, and nearly flat out in the air */
export const swept = (flying: number) => MathUtils.lerp(0.62, 0.2, MathUtils.clamp(flying, 0, 1))
/** What the outside of it is doing next to the rest, which is what the rest was doing a moment ago */
export const trailing = (t: number, flying: number) => (flap(t - 0.075 + 0.02 * (1 - flying), flying) - flap(t, flying)) * 0.5
/**
 * Whether he is in the air, 0 to 1, from nothing but where his head has been: metres his eyes are over the floor when he is only
 * standing there, metres they are now, and how fast he is going up, or down. Nobody has to be told anything.
 */
export const aloft = (stands: number, over: number, up: number) => MathUtils.clamp(smooth(over - stands, 0.35, 1.3) + smooth(Math.abs(up), 0.9, 2.6), 0, 1)

/** One wing, flat, going out along +x from its root with its front to +z. Every corner's colour is how much it glows, and what blue. */
export function wingShape(): BufferGeometry {
  const pos: number[] = [], colour: number[] = [], uv: number[] = [], index: number[] = [], r = dice(1511)
  // An arm up to the wrist of it, and a hand on from there
  const bone = (t: number): V => t < 0.5 ? [t * 0.8, 0.02 + Math.sin(t * Math.PI) * 0.52, 0] : [0.4 + (t - 0.5) * 0.92, 0.54 + Math.sin((t - 0.5) * Math.PI) * 0.17, 0]
  const paint = (long: number, across: number, row: number, dull: number): V => { const shaft = Math.exp(-((across / 0.16) ** 2)) * (1 - long * 0.7), root = 1 - smooth(long, 0, 0.35), tip = smooth(long, 0.72, 1), k = (0.5 + row * 0.2 + tip * 0.32) * dull * (1 - Math.abs(across) * 0.3); return [k * (0.05 + shaft * 0.3 + root * 0.24), k * (0.26 + shaft * 0.42 + root * 0.34 + tip * 0.12), k * (0.94 + shaft * 0.25)] }
  /** One feather: a quill down the middle, a bend, and here and there a place where it has come apart */
  const feather = (from: V, aim: number, long: number, wide: number, z: number, row: number) => {
    const steps = 15, base = pos.length / 3, split = r() < 0.4 ? 0.4 + r() * 0.4 : 9, bend = 0.2 + r() * 0.14, dull = 0.82 + r() * 0.26, x = Math.cos(aim), y = Math.sin(aim)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, w = wide * Math.min(1, 0.3 + t * 2.4) * Math.sqrt(1 - Math.max(0, (t - 0.7) / 0.302) ** 2), droop = -bend * t * t * long * 0.5
      for (const across of [-1, -0.5, 0, 0.5, 1]) { const torn = across > 0.9 && Math.abs(t - split) < 0.036 ? 0.72 : 1, side = across * w * torn * (across > 0 ? 1.15 : 0.8), back = Math.abs(across) * w * 0.9; const along = t * long - back * 0.35; pos.push(from[0] + x * along - y * side, from[1] + y * along + x * side + droop, from[2] + z - across ** 2 * 0.011 - Math.sin(t * Math.PI) * 0.018); uv.push(across * 0.5 + 0.5, t); colour.push(...paint(t, across, row, dull)) }
      if (i < steps) for (let k = 0; k < 4; k++) { const a = base + i * 5 + k; index.push(a, a + 5, a + 1, a + 1, a + 5, a + 6) }
    }
  }
  const rows = [{ many: 21, long: [0.5, 0.98], wide: 0.074, z: -0.018, from: 0.06 }, { many: 19, long: [0.3, 0.52], wide: 0.06, z: 0.004, from: 0.05 }, { many: 17, long: [0.16, 0.26], wide: 0.05, z: 0.02, from: 0.03 }, { many: 15, long: [0.09, 0.14], wide: 0.03, z: 0.032, from: 0 }] as const
  rows.forEach(({ many, long, wide, z, from }, row) => { for (let i = 0; i < many; i++) { const t = from + (1 - from) * i / (many - 1), out = smooth(t, 0.42, 1), aim = MathUtils.lerp(-1.95 + t * 0.5, 0.42 - row * 0.12, out ** 1.15), grown = 1 - 0.24 * smooth(t, 0.86, 1); feather(bone(t), aim, MathUtils.lerp(long[0], long[1], Math.min(1, t * 0.35 + out * 0.8)) * grown * (0.95 + r() * 0.1), wide * (0.94 + r() * 0.12), z - i * 0.0009, row * 0.5) } })
  // The front edge, which is what does the work
  for (const side of [1, -1]) { const base = pos.length / 3, many = 18; for (let i = 0; i <= many; i++) { const t = i / many, [x, y] = bone(t), b = bone(Math.min(1, t + 0.01)), a = bone(Math.max(0, t - 0.01)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, w = 0.034 * (1 - t * 0.72); for (const [k, deep] of [[-1, 0], [0, 1], [1, 0]] as const) { pos.push(x + nx * k * w, y + ny * k * w, side * deep * w * 0.95 + 0.012); uv.push(k * 0.5 + 0.5, t); const on = deep ? 1 : 0.7; colour.push(0.42 * on, 0.72 * on, 1.1 * on) } if (i < many) for (const k of [0, 1]) { const c = base + i * 3 + k; index.push(...(side > 0 ? [c, c + 3, c + 1, c + 1, c + 3, c + 4] : [c, c + 1, c + 3, c + 1, c + 4, c + 3])) } } }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setAttribute('color', new BufferAttribute(Float32Array.from(colour, v => Math.min(1, v)), 3)); shape.setIndex(index); shape.computeVertexNormals(); return shape
}
