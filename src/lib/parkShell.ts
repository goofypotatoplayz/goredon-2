import { BufferAttribute, BufferGeometry } from 'three'
import type { Skin } from './blocks'
import { DOORS, gapsIn, RESORT, ROOMS, SKYLIGHTS, WING_GLAZING, type Room, type RoomId } from './parkPlan'
import { oblong, WORN, type Gap, type Site, type V } from './parkTools'

/** What is overhead in each of them. The spa sees to its own, and the palm house has glass. */
const CEILINGS: Partial<Record<RoomId, readonly [Skin, string]>> = { caves: ['plaster', '#5f6b66'], drop: ['metal', '#77827c'], staff: ['ceiling', '#a39f8c'], stores: ['metal', '#80867c'], plant: ['metal', '#7b8078'], lockers: ['ceiling', '#aaa48e'], diving: ['formwork', '#8f938c'], sealife: ['formwork', '#4b5557'], kids: ['metal', '#8a9088'], fifty: ['metal', '#868d86'], cafe: ['plank', '#8d7f69'], kitchen: ['ceiling', '#a6a28d'], ballroom: ['plaster', '#a39a86'] }
/** The roofs that somebody can see the top of, out of the old building's windows or through the palm house */
const TOPS: readonly RoomId[] = ['kids', 'fifty', 'cafe', 'kitchen', 'ballroom', 'lockers']
/** How thick each room's own side of a wall is */
export const LEAF = 0.25

/** The four walls of everywhere, a lid on each, and the windows. */
export function shell(s: Site<RoomId>) {
  for (const [id, r] of Object.entries(ROOMS) as [RoomId, Room][]) {
    if (!r.walls.length) continue
    s.in(id); const top = r.high + 0.3
    for (const [way, edge, into] of [['x', r.z0, 1], ['x', r.z1, -1], ['z', r.x0, 1], ['z', r.x1, -1]] as const) {
      const [from, to] = way === 'x' ? [r.x0, r.x1] : [r.z0 + LEAF, r.z1 - LEAF], gaps: Gap[] = [...gapsIn(way, edge), ...WING_GLAZING.filter(g => g.way === way && g.at === edge && g.room === id)], face = `${way === 'x' ? into > 0 ? 'ZxX' : 'zxX' : into > 0 ? 'XzZ' : 'xzZ'}tb`
      let low = 0
      for (const [skin, tint, high] of r.walls) { const up = Math.min(high, top); s.wall(skin, tint, way, edge + into * LEAF / 2, from, to, low, up, LEAF, gaps, face); low = up }
    }
    const holes = SKYLIGHTS.filter(k => k.room === id), cuts = holes.map(k => oblong(k.x0, k.x1, k.z0, k.z1)), over = CEILINGS[id]
    if (over) s.flat(over[0], over[1], r.x0, r.x1, r.z0, r.z1, r.high, { down: true, ...(cuts.length && { cuts }) })
    for (const { x0, x1, z0, z1 } of holes) { const a = r.high - 0.28, b = r.high + 0.75; s.box('formwork', '#a4a59b', x0 - 0.2, x0, z0 - 0.2, z1 + 0.2, a, b, 'xXb').box('formwork', '#a4a59b', x1, x1 + 0.2, z0 - 0.2, z1 + 0.2, a, b, 'xXb').box('formwork', '#a4a59b', x0, x1, z0 - 0.2, z0, a, b, 'zZb').box('formwork', '#a4a59b', x0, x1, z1, z1 + 0.2, a, b, 'zZb') }
    if (TOPS.includes(id)) s.flat('screed', '#7c7a74', r.x0, r.x1, r.z0, r.z1, r.high + 0.45, { fine: 0.7, ...(cuts.length && { cuts }) })
  }
  // The outsides of two walls that are taller than what is in front of them
  s.in('diving').wall('formwork', '#9b9c93', 'x', -59.42, 21.5, 74, 3.6, 20.6, 0.16, [...WING_GLAZING.filter(g => g.at === -59.5), { from: 21.5, to: 44, low: 0, high: 9.3 }], 'Zt').wall('formwork', '#9b9c93', 'x', -30.58, 21.5, 62.5, 3.6, 22.4, 0.16, [{ from: 21.5, to: 44, low: 0, high: 9.3 }], 'zt')
  // Worn plates over the joins in the floor
  for (const d of DOORS) if (!d.low) { const m = 0.62; if (d.way === 'x') s.flat('tread', '#a39a8c', d.from, d.to, d.at - m, d.at + m, 0.006); else s.flat('tread', '#a39a8c', d.at - m, d.at + m, d.from, d.to, 0.006) }
  // Nobody goes any further than this
  const { west, east, north, south } = RESORT; s.block(west - 1.5, west, north - 1.5, south + 1.5, -6, 40).block(east, east + 1.5, north - 1.5, south + 1.5, -6, 40).block(west, east, north - 1.5, north, -6, 40).block(west, east, south, south + 1.5, -6, 40)
  windows(s)
}

/** A pane, or the bit of one that is still in the frame */
export const PALE: V = [0.8, 0.95, 0.9]
function windows(s: Site<RoomId>) {
  for (const g of WING_GLAZING) {
    s.in(g.room); if (g.way === 'x') s.block(g.from, g.to, g.at - 0.22, g.at + 0.22, g.low, g.high); else s.block(g.at - 0.22, g.at + 0.22, g.from, g.to, g.low, g.high)
    const p = (a: number, y: number): V => g.way === 'x' ? [a, y, g.at] : [g.at, y, a], w = (g.to - g.from) / g.panes, h = (g.high - g.low) / g.rows, luck = (i: number, j: number) => ((i * 7919 + j * 104729 + Math.round(g.from * 37) * 611) % 1009 + 1009) % 1009 / 1009
    s.draw((kit, own) => {
      for (let i = 0; i <= g.panes; i++) kit.between('rust', p(g.from + i * w, g.low), p(g.from + i * w, g.high), i % g.panes ? 0.035 : 0.055, 5, undefined, WORN)
      for (let j = 0; j <= g.rows; j++) kit.between('rust', p(g.from, g.low + j * h), p(g.to, g.low + j * h), 0.04, 5, undefined, WORN)
      for (let i = 0; i < g.panes; i++) for (let j = 0; j < g.rows; j++) { const a = g.from + i * w + 0.04, b = a + w - 0.08, y = g.low + j * h + 0.04, t = y + h - 0.08, k = luck(i, j); if (k > 0.24) own('glass', shard([p(a, y), p(b, y), p(b, t), p(a, t)])); else if (k > 0.08) own('glass', shard([p(a, y), p(b, y), p(a + (b - a) * k * 3.6, y + (t - y) * (0.3 + k * 2)) ])) }
    })
  }
  for (const [n, k] of SKYLIGHTS.entries()) {
    s.in(k.room); const y = ROOMS[k.room].high + 0.75, wide = k.x1 - k.x0, long = k.z1 - k.z0, across = Math.max(1, Math.round(wide / 1.6)), down = Math.max(1, Math.round(long / 2)), at = (i: number, j: number, u = 0, v = 0): V => [k.x0 + wide * (i + u) / across, y + 0.01, k.z0 + long * (j + v) / down]
    s.draw((kit, own) => {
      for (let i = 1; i < across; i++) kit.between('rust', at(i, 0), at(i, down), 0.04, 4, undefined, WORN); for (let j = 1; j < down; j++) kit.between('rust', at(0, j), at(across, j), 0.035, 4, undefined, WORN)
      for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) if (!skyGone(n, i, j)) own('glass', shard([at(i, j, 0.02, 0.02), at(i, j, 0.98, 0.02), at(i, j, 0.98, 0.98), at(i, j, 0.02, 0.98)])); else if ((i * 3 + j * 5 + n) % 4 === 0) own('glass', shard([at(i, j, 0.02, 0.02), at(i, j, 0.5, 0.02), at(i, j, 0.04, 0.7)]))
    })
  }
}
/** Whether a pane has gone from one of those: about a third of them */
export const skyGone = (n: number, i: number, j: number) => ((n * 7919 + i * 611953 + j * 104729) % 997) / 997 < 0.34
/** A flat piece of glass with these corners */
export function shard(points: readonly V[]) {
  const shape = new BufferGeometry(), at: number[] = [], uv: number[] = [], index: number[] = [], u = Math.abs(points[0][0] * 0.37 + points[0][1]) % 1, v = Math.abs(points[0][2] * 0.29 + points[0][1] * 0.7) % 1
  points.forEach((p, i) => { at.push(...p); uv.push(u + (i % 2) * 0.4, v + (i > 1 ? 0.4 : 0)) }); for (let i = 1; i < points.length - 1; i++) index.push(0, i, i + 1)
  const tint = new Float32Array(points.length * 3); for (let i = 0; i < points.length; i++) tint.set(PALE, i * 3)
  shape.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setAttribute('color', new BufferAttribute(tint, 3)); shape.setIndex(index); shape.computeVertexNormals(); return shape
}
