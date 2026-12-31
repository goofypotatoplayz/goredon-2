import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import { dice } from './cargoTextures'
import { SPAN } from './mallFaces'
import type { Joiner, Surface } from './mallLook'
import { RUSTED, WORN, type Slide, type V } from './parkTools'

/** What comes out of a mould at the waterpark: slides, whatever holds them up, and the bent sides of anything with water in it */
export interface Skinned { pos: number[]; nor: number[]; uv: number[]; tint: number[]; index: number[] }
export const start = (): Skinned => ({ pos: [], nor: [], uv: [], tint: [], index: [] })
export function finish({ pos, nor, uv, tint, index }: Skinned) { const shape = new BufferGeometry(); for (const [name, data, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', tint, 3]] as const) shape.setAttribute(name, new BufferAttribute(Float32Array.from(data), n)); shape.setIndex(index); return shape }
/** Laid out along a slide: which way is across it, and which is up out of it */
export function framed(s: Slide, i: number) { const way = s.way[i], side = new Vector3(-way.z, 0, way.x).normalize(), up = new Vector3().crossVectors(side, way).normalize(); if (up.y < 0) up.negate(); return { p: s.at[i], side, up } }
/** A slide: moulded in lengths, bolted end to end, and left out in the sun for thirty years */
export function chute(s: Slide, seed: number): BufferGeometry[] {
  const r = dice(seed), n = s.at.length - 1, most = s.tube ? Math.PI : Math.PI / 2 + 0.1, around = s.tube ? 18 : 12, step = 3, rows = Math.ceil(n / step), blot = Array.from({ length: rows + 1 }, () => 0.75 + r() * 0.4)
  return [1, -1].map(face => {
    const g = start(), q = new Vector3(), m = new Vector3(), out = s.r + (face < 0 ? 0.035 : 0)
    for (let k = 0; k <= rows; k++) {
      const i = Math.min(n, k * step), { p, side, up } = framed(s, i), length = Math.floor(s.far[i] / 2.6), fade = 0.86 + ((length * 37 + seed) % 11) / 11 * 0.24
      // Two metres in and it is as good as shut
      const dark = s.tube && face > 0 ? Math.max(0.035, Math.exp(-Math.min(s.far[i], s.far[n] - s.far[i]) / 1.5)) : 1
      for (let j = 0; j <= around; j++) {
        const a = -most + j / around * most * 2, sa = Math.sin(a), ca = Math.cos(a)
        m.copy(side).multiplyScalar(sa).addScaledVector(up, -ca); q.copy(p).addScaledVector(m, out)
        g.pos.push(q.x, q.y, q.z); g.nor.push(m.x * -face, m.y * -face, m.z * -face); g.uv.push(a * s.r / SPAN.fibre * face, s.far[i] / SPAN.fibre)
        // Bleached where the sun got at it, green down the middle where the water went
        const sun = face > 0 ? 0 : Math.max(0, -ca) * 0.35, slime = face > 0 ? Math.exp(-((a / 0.42) ** 2)) * blot[k] * 0.75 : Math.max(0, ca) * 0.3 * blot[k]
        for (let c = 0; c < 3; c++) g.tint.push((s.tint[c] * fade * (1 - sun) + sun * 0.95) * (1 - slime * [0.62, 0.42, 0.66][c]) * dark)
      }
    }
    for (let k = 0; k < rows; k++) for (let j = 0; j < around; j++) { const a = k * (around + 1) + j, b = a + around + 1; g.index.push(...(face > 0 ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1])) }
    return finish(g)
  })
}
/** A strip of wall that follows a line, and its top edge */
export function bank(line: readonly (readonly [number, number])[], inward: number, low: number, high: number, wide: number, [mx, mz]: readonly [number, number] = [0, 0]) {
  const n = line.length, wall = start(), top = start(); let far = 0
  for (let i = 0; i <= n; i++) {
    const [x, z] = line[i % n], [ax, az] = line[(i + n - 1) % n], [bx, bz] = line[(i + 1) % n], long = Math.hypot(bx - ax, bz - az), s = ((x - mx) * (bz - az) - (z - mz) * (bx - ax) > 0 ? 1 : -1) * inward, nx = -(bz - az) / long * s, nz = (bx - ax) / long * s, damp = 0.62 + ((i * 7) % 5) * 0.03
    for (const [y, t] of [[low, 0.4], [-0.42, damp], [high, 0.95]] as const) { wall.pos.push(x, y, z); wall.nor.push(nx, 0, nz); wall.uv.push(far / SPAN.pooltile, y / SPAN.pooltile); wall.tint.push(t * 0.86, t, t * 0.92) }
    for (const [o, y] of [[-0.045, high - 0.035], [-0.03, high], [wide, high], [wide + 0.015, high - 0.05]] as const) { top.pos.push(x - nx * o, y, z - nz * o); top.nor.push(0, 1, 0); top.uv.push(far / SPAN.paving, o / SPAN.paving); const joint = i % 2 ? 0.9 : 1.04; top.tint.push(joint, joint * 0.98, joint * 0.92) }
    far += Math.hypot(line[(i + 1) % n][0] - x, line[(i + 1) % n][1] - z)
  }
  const flip = (g: Skinned, across: number) => {
    for (let i = 0; i < n; i++) for (let j = 0; j < across - 1; j++) { const a = i * across + j, b = a + across; g.index.push(a, b, a + 1, a + 1, b, b + 1) }
    // Wound whichever way makes it face the way it says it faces
    const v = (k: number) => new Vector3().fromArray(g.pos, g.index[k] * 3), face = v(1).sub(v(0)).cross(v(2).sub(v(0))); if (face.dot(new Vector3().fromArray(g.nor, g.index[0] * 3)) < 0) for (let k = 0; k < g.index.length; k += 3) [g.index[k + 1], g.index[k + 2]] = [g.index[k + 2], g.index[k + 1]]
  }
  flip(wall, 3); flip(top, 4)
  return { wall: finish(wall), top: finish(top) }
}

/** Flanges where one length of a slide meets the next, and a rolled edge down each side of an open one */
export function trim(kit: Joiner, s: Slide, random: () => number) {
  const n = s.at.length - 1, edge: V = [s.tint[0] * 0.8, s.tint[1] * 0.8, s.tint[2] * 0.8], most = s.tube ? Math.PI : Math.PI / 2 + 0.1, hoop = (i: number, r: number, thick: number, skin: Surface, tint: V, from = -most, to = most, sides = 5) => { const { p, side, up } = framed(s, i), m = s.tube && to - from > 6 ? 18 : 9; kit.cord(skin, Array.from({ length: m + 1 }, (_, j): V => { const a = from + (to - from) * j / m, q = p.clone().addScaledVector(side, Math.sin(a) * r).addScaledVector(up, -Math.cos(a) * r); return [q.x, q.y, q.z] }), thick, tint, sides) }
  for (let i = 0; i <= n; i += Math.round(2.6 / 0.25)) hoop(i, s.r + 0.05, 0.034, 'fibre', edge)
  hoop(n, s.r + 0.03, 0.045, 'fibre', edge)
  if (!s.tube) for (const e of [-1, 1]) { const line: V[] = []; for (let i = 0; i <= n; i += 5) { const { p, side, up } = framed(s, Math.min(n, i)), q = p.clone().addScaledVector(side, Math.sin(most) * e * (s.r + 0.03)).addScaledVector(up, -Math.cos(most) * (s.r + 0.03)); line.push([q.x, q.y, q.z]) } kit.cord('fibre', line, 0.05, edge, 5) }
  // Snapped off: splinters, and glass mat hanging out of it
  if (s.broken) { const { p, side, up } = framed(s, n), way = s.way[n]; for (let j = 0; j < 9; j++) { const a = -1.4 + j * 0.35, q = p.clone().addScaledVector(side, Math.sin(a) * s.r).addScaledVector(up, -Math.cos(a) * s.r), l = 0.2 + random() * 0.7, e = q.clone().addScaledVector(way, l); kit.strap('fibre', [[q.x, q.y, q.z], [(q.x + e.x) / 2, (q.y + e.y) / 2 - 0.02, (q.z + e.z) / 2], [e.x, e.y - l * 0.25, e.z]], 0.12 + random() * 0.24, 0.02, [side.x, side.y, side.z], edge, 3) } }
}
/** The top of a pole, spread out to hold a slide */
export function cradle(kit: Joiner, s: Slide, p: { x: number; z: number; foot: number; top: number; bit: number }) {
  const { p: c, side, up } = framed(s, p.bit), at = (a: number, r: number): V => { const q = c.clone().addScaledVector(side, Math.sin(a) * r).addScaledVector(up, -Math.cos(a) * r); return [q.x, q.y, q.z] }
  kit.cord('rust', [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].map(a => at(a, s.r + 0.085)), 0.05, RUSTED, 5)
  for (const a of [-0.95, 0.95]) kit.between('rust', [c.x, p.top - 0.9, c.z], at(a, s.r + 0.09), 0.045, 6, undefined, WORN)
  kit.rod('rust', [0.2, 0.2, 0.03], [p.x, Math.max(0.17, p.foot + 0.02), p.z], undefined, 10, WORN)
}
