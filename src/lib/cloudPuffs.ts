import { dice } from './cargoTextures'
import type { Isle } from './clouds'

/** What every cloud is made of, worked out once from its number. ./cloudKit.ts draws them and ./clouds.ts makes them solid, and it is the same balls for both. */
export const puffSeed = (index: number) => 101 + index * 17
export interface Puff { x: number; y: number; z: number; r: number; /** How flat it is */ squash: number; /** Cut into this many: 2 for most of them */ fine: number }

/** Every ball in a cloud. Big ones under each of the places to stand, little ones falling off round the edge, and a few hanging down in the dark. */
export function puffsOf(isle: Isle, seed: number): Puff[] {
  const r = dice(seed), out: Puff[] = [], big = isle.pads[0].hx > 4, n = (a: number, b: number) => a + r() * (b - a)
  for (const p of isle.pads) {
    const top = p.up, cos = Math.cos(p.yaw), sin = Math.sin(p.yaw), place = (x: number, z: number) => ({ x: p.x + x * cos + z * sin, z: p.z - x * sin + z * cos })
    // Enough to cover the whole of the top of it, each at a place of its own
    const wide = Math.max(1, Math.round(p.hx / 2.5)), deep = Math.max(1, Math.round(p.hz / 2.5)), rx = p.hx / wide, rz = p.hz / deep
    for (let i = 0; i < wide; i++) for (let j = 0; j < deep; j++) { const at = place(-p.hx + rx * (2 * i + 1) + n(-0.25, 0.25) * rx, -p.hz + rz * (2 * j + 1) + n(-0.25, 0.25) * rz), size = Math.max(rx, rz) * n(1.38, 1.62), sq = n(0.62, 0.8); out.push({ ...at, r: size, squash: sq, y: top - size * sq * n(0.72, 0.84), fine: big ? 4 : 3 }) }
    const round = Math.round((p.hx + p.hz) * (big ? 1.05 : 1.7))
    for (let i = 0; i < round; i++) { const a = (i + r() * 0.8) / round * 6.283, size = n(0.55, 1.15) * Math.min(2.1, Math.max(0.75, Math.min(p.hx, p.hz) * 0.42)), at = place(Math.cos(a) * (p.hx + size * 0.18), Math.sin(a) * (p.hz + size * 0.18)); out.push({ ...at, r: size, squash: n(0.72, 0.98), y: top - size * n(0.62, 1.15), fine: 2 }) }
  }
  // It hangs off to one side. None of them hang straight.
  const lean = r() * 6.28, lx = Math.cos(lean), lz = Math.sin(lean), body = isle.pads[0], many = big ? 11 : 4
  for (let i = 0; i < many; i++) { const k = (i + 0.6) / many, size = Math.max(0.5, Math.min(body.hx, body.hz) * (0.72 - k * 0.5) * n(0.75, 1.15)), a = r() * 6.28, off = (1 - k) * Math.min(body.hx, body.hz) * 0.7; out.push({ x: Math.cos(a) * off + lx * k * body.hx * 0.45, z: Math.sin(a) * off + lz * k * body.hz * 0.45, r: size, squash: n(0.8, 1), y: -isle.deep * (0.3 + k * 0.75), fine: k < 0.5 && big ? 3 : 2 }) }
  return out
}
