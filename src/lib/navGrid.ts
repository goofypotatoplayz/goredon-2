import type { Solid } from './solids'

export interface Spot { x: number; z: number }
/** A place to go by way of. `y` is only there when it is up on top of something. */
export interface Step extends Spot { y?: number }
/** What can be climbed, and how much room there is above a spot */
export interface Climbing { solids: readonly Solid[]; headroom: (spot: Spot, top: number) => number }

const CELL = 0.5
/** How much further than its height a climb feels, so nothing climbs what it could simply walk round */
const EFFORT = 2.2, MOUNT = 1.2
/** How close a body gets to the side of something while climbing it */
const CLING = 0.3
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const

/** Finds ways across the deck for a body of the given radius. */
export class NavGrid {
  private columns: number
  private rows: number
  private blocked: boolean[]
  /** Height of the top of whatever can be stood on here, or 0 */
  private tops: Float64Array
  private climbs = new Map<number, { to: number; cost: number; edge: Spot }[]>()

  constructor(private bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, solids: readonly Solid[], radius: number, ceiling: number, /** Rules out places that are not part of the deck at all */ allowed: (spot: Spot) => boolean = () => true, climbing?: Climbing) {
    this.columns = Math.floor((bounds.maxX - bounds.minX) / CELL) + 1
    this.rows = Math.floor((bounds.maxZ - bounds.minZ) / CELL) + 1
    this.blocked = Array.from({ length: this.columns * this.rows }, (_, i) => {
      const { x, z } = this.centre(i)
      return !allowed({ x, z }) || solids.some(s => {
        if (s.bottom > ceiling || s.top < 0.3) return false
        const dx = x - s.x, dz = z - s.z
        if (s.round) return Math.hypot(dx, dz) < s.hx + radius
        const cos = Math.cos(s.yaw ?? 0), sin = Math.sin(s.yaw ?? 0)
        const outX = Math.max(0, Math.abs(dx * cos - dz * sin) - s.hx), outZ = Math.max(0, Math.abs(dx * sin + dz * cos) - s.hz)
        return Math.hypot(outX, outZ) < radius
      })
    })
    this.closeOffPockets()
    this.tops = new Float64Array(this.blocked.length)
    if (climbing) this.findClimbs(solids, climbing, allowed)
  }

  /** How far outside a solid a spot is, along the floor. 0 is on top of it. */
  private static outside(s: Solid, { x, z }: Spot) {
    const dx = x - s.x, dz = z - s.z, cos = Math.cos(s.yaw ?? 0), sin = Math.sin(s.yaw ?? 0)
    return s.round ? Math.max(0, Math.hypot(dx, dz) - s.hx) : Math.hypot(Math.max(0, Math.abs(dx * cos - dz * sin) - s.hx), Math.max(0, Math.abs(dx * sin + dz * cos) - s.hz))
  }
  /** Works out which tops can be stood on, and every way up and down between them and the floor */
  private findClimbs(solids: readonly Solid[], { solids: soft, headroom }: Climbing, allowed: (spot: Spot) => boolean) {
    const hard = solids.filter(s => !soft.includes(s) && s.top >= 0.3)
    /** Something that cannot be climbed is in the way of a body at this height */
    const shut = (spot: Spot, y: number, room: number) => hard.some(s => s.top > y + 0.3 && s.bottom < y + 2 && NavGrid.outside(s, spot) < room)
    this.blocked.forEach((_, i) => {
      const spot = this.centre(i), under = soft.filter(s => NavGrid.outside(s, spot) <= 0)
      if (!under.length || !allowed(spot)) return
      const top = Math.max(...under.map(s => s.top))
      if (headroom(spot, top) > 0 && !shut(spot, top, 0.35)) this.tops[i] = top
    })
    const level = (i: number) => this.tops[i] || (this.blocked[i] ? -1 : 0)
    this.tops.forEach((top, i) => {
      if (!top) return
      const column = i % this.columns, row = Math.floor(i / this.columns)
      for (const [dc, dr] of STEPS) for (let far = 1; far <= 4; far++) {
        const c = column + dc * far, r = row + dr * far, next = r * this.columns + c
        if (c < 0 || r < 0 || c >= this.columns || r >= this.rows) break
        const down = level(next)
        if (down < 0) { if (shut(this.centre(next), 0, 0.2)) break; continue } // Still over the edge of it, or a wall
        if (down >= top - 0.05) break
        const from = this.centre(i), to = this.centre(next), edge = { ...to }
        // Close enough to put its hands on it
        for (let t = 0; t <= 1; t += 0.05) { const x = to.x + (from.x - to.x) * t, z = to.z + (from.z - to.z) * t; if (soft.some(s => s.top > down + 0.3 && NavGrid.outside(s, { x, z }) < CLING)) break; edge.x = x; edge.z = z }
        const cost = Math.hypot(from.x - to.x, from.z - to.z) + MOUNT + (top - down) * EFFORT
        for (const [a, b] of [[i, next], [next, i]]) this.climbs.set(a, [...this.climbs.get(a) ?? [], { to: b, cost, edge }])
        break
      }
    })
    // Tops nobody can get to are no use to anyone
    const reached = new Set<number>(), open = [...this.climbs.keys()].filter(i => !this.tops[i])
    while (open.length) for (const { to } of this.climbs.get(open.pop()!) ?? []) if (this.tops[to] && !reached.has(to)) { const queue = [to]; reached.add(to); while (queue.length) { const at = queue.pop()!; open.push(at); for (const next of this.beside(at)) if (!reached.has(next) && Math.abs(this.tops[next] - this.tops[at]) < 0.05) { reached.add(next); queue.push(next) } } }
    this.tops.forEach((top, i) => { if (top && !reached.has(i)) this.tops[i] = 0 })
  }
  private beside(i: number) {
    const column = i % this.columns
    return [column + 1 < this.columns ? i + 1 : -1, column ? i - 1 : -1, i + this.columns, i - this.columns].filter(next => next >= 0 && next < this.blocked.length)
  }
  private cell({ x, z }: Spot) {
    const column = Math.round((x - this.bounds.minX) / CELL), row = Math.round((z - this.bounds.minZ) / CELL)
    return column >= 0 && row >= 0 && column < this.columns && row < this.rows ? row * this.columns + column : -1
  }
  /** The top of something it could be standing on here, at about this height. 0 for the floor. */
  ground(spot: Spot, y: number) { const top = this.tops[this.cell(spot)] ?? 0; return top <= y + 0.4 ? top : 0 }
  /** Somewhere up high to sit and watch from */
  perch(random: () => number): Step | null {
    const all = [...this.tops.keys()].filter(i => this.tops[i] > 0.6)
    if (!all.length) return null
    const i = all[Math.min(all.length - 1, Math.floor(random() * all.length))]
    return { ...this.centre(i), y: this.tops[i] }
  }
  /** The nearest top at about this height, if one is within reach of the spot */
  private nearestTop({ x, z, y = 0 }: Step): number {
    if (y < 0.35) return -1
    let best = -1, distance = 1.3
    this.tops.forEach((top, i) => { if (!top || Math.abs(top - y) > 0.6) return; const c = this.centre(i), d = Math.hypot(c.x - x, c.z - z); if (d < distance) { distance = d; best = i } })
    return best
  }

  /** Corners furniture has walled in look free but lead nowhere: anything that started in one could never leave. */
  private closeOffPockets() {
    const part = new Int32Array(this.blocked.length).fill(-1), sizes: number[] = []
    this.blocked.forEach((blocked, first) => {
      if (blocked || part[first] >= 0) return
      const open = [first], id = sizes.push(0) - 1
      part[first] = id
      while (open.length) {
        const i = open.pop()!, column = i % this.columns
        sizes[id]++
        for (const next of [column + 1 < this.columns ? i + 1 : -1, column ? i - 1 : -1, i + this.columns, i - this.columns]) {
          if (next < 0 || next >= part.length || this.blocked[next] || part[next] >= 0) continue
          part[next] = id; open.push(next)
        }
      }
    })
    const main = sizes.indexOf(Math.max(...sizes))
    this.blocked = this.blocked.map((blocked, i) => blocked || part[i] !== main)
  }

  private centre(i: number): Spot {
    return { x: this.bounds.minX + (i % this.columns) * CELL, z: this.bounds.minZ + Math.floor(i / this.columns) * CELL }
  }

  /** The free cell closest to a point, which may itself be inside something or out of bounds. */
  private nearest(spot: Spot): number {
    const column = Math.min(this.columns - 1, Math.max(0, Math.round((spot.x - this.bounds.minX) / CELL)))
    const row = Math.min(this.rows - 1, Math.max(0, Math.round((spot.z - this.bounds.minZ) / CELL)))
    const direct = row * this.columns + column
    if (!this.blocked[direct]) return direct
    let best = -1, distance = Infinity
    this.blocked.forEach((blocked, i) => {
      if (blocked) return
      const c = this.centre(i), d = Math.hypot(c.x - spot.x, c.z - spot.z)
      if (d < distance) { distance = d; best = i }
    })
    return best
  }

  isFree(spot: Spot) {
    const column = Math.round((spot.x - this.bounds.minX) / CELL), row = Math.round((spot.z - this.bounds.minZ) / CELL)
    return column >= 0 && row >= 0 && column < this.columns && row < this.rows && !this.blocked[row * this.columns + column]
  }

  snap(spot: Spot): Spot { return this.centre(this.nearest(spot)) }

  randomSpot(random: () => number): Spot {
    const free = this.blocked.flatMap((blocked, i) => blocked ? [] : [i])
    return this.centre(free[Math.min(free.length - 1, Math.floor(random() * free.length))])
  }

  /** Waypoints from one spot to as near another as the body fits. */
  path(from: Step, to: Step): Step[] {
    const high = this.nearestTop(from), up = this.nearestTop(to)
    // Most of a chase is in plain sight, where no search is needed
    if (high < 0 && up < 0 && this.isFree(from) && this.isFree(to) && this.clear(from, to)) return [{ x: to.x, z: to.z }]
    const start = high < 0 ? this.nearest(from) : high, goal = up < 0 ? this.nearest(to) : up
    if (start < 0 || goal < 0) return []
    const total = this.columns * this.rows
    const cost = new Float64Array(total).fill(Infinity), came = new Int32Array(total).fill(-1), done = new Uint8Array(total)
    const target = this.centre(goal)
    const guess = (i: number) => { const c = this.centre(i); return Math.hypot(c.x - target.x, c.z - target.z) }
    // A heap keeps the most promising cell on top, so big maps stay quick
    const heap: [number, number][] = [[guess(start), start]]
    const push = (item: [number, number]) => {
      let i = heap.push(item) - 1
      for (let up = (i - 1) >> 1; i > 0 && heap[up][0] > heap[i][0]; i = up, up = (i - 1) >> 1) [heap[up], heap[i]] = [heap[i], heap[up]]
    }
    const pop = () => {
      const top = heap[0], last = heap.pop()!
      if (heap.length) {
        heap[0] = last
        for (let i = 0; ;) {
          let low = i
          for (const child of [i * 2 + 1, i * 2 + 2]) if (child < heap.length && heap[child][0] < heap[low][0]) low = child
          if (low === i) break
          ;[heap[low], heap[i]] = [heap[i], heap[low]]; i = low
        }
      }
      return top[1]
    }
    cost[start] = 0
    while (heap.length) {
      const current = pop()
      if (current === goal) break
      if (done[current]) continue
      done[current] = 1
      const column = current % this.columns, row = Math.floor(current / this.columns)
      for (const [dc, dr] of STEPS) {
        const c = column + dc, r = row + dr
        if (c < 0 || r < 0 || c >= this.columns || r >= this.rows) continue
        const next = r * this.columns + c
        if (done[next]) continue
        if (this.tops[current] ? Math.abs(this.tops[next] - this.tops[current]) > 0.05 : this.blocked[next]) continue
        // No squeezing diagonally past a corner
        if (dc && dr && !this.tops[current] && (this.blocked[row * this.columns + c] || this.blocked[r * this.columns + column])) continue
        const reached = cost[current] + CELL * (dc && dr ? Math.SQRT2 : 1)
        if (reached >= cost[next]) continue
        cost[next] = reached; came[next] = current; push([reached + guess(next), next])
      }
      for (const { to: next, cost: more } of this.climbs.get(current) ?? []) {
        const reached = cost[current] + more
        if (done[next] || reached >= cost[next]) continue
        cost[next] = reached; came[next] = current; push([reached + guess(next), next])
      }
    }
    if (goal !== start && came[goal] < 0) return []
    const cells = [goal]
    while (cells[0] !== start) cells.unshift(came[cells[0]])
    const points: Step[] = []
    cells.forEach((i, n) => {
      const last = cells[n - 1], y = this.tops[i]
      if (n && Math.abs(y - this.tops[last]) > 0.05) {
        // Up: to the side of it, straight up, and over the top. Down: over the side.
        const { edge } = this.climbs.get(last)!.find(climb => climb.to === i)!, low = Math.min(y, this.tops[last])
        points.push({ ...edge, ...low && { y: low } })
        if (y > low) points.push({ ...edge, y })
      }
      points.push({ ...this.centre(i), ...y && { y } })
    })
    if (up < 0 && this.isFree(to)) points.push({ x: to.x, z: to.z })
    // Cut corners wherever there is a clear straight line
    const smooth: Step[] = []
    for (let at = 0; at < points.length - 1;) {
      let reach = Math.min(points.length - 1, at + 40)
      while (reach > at + 1 && !(points.slice(at, reach + 1).every(p => !p.y) && this.clear(points[at], points[reach]))) reach--
      smooth.push(points[reach]); at = reach
    }
    return smooth
  }

  private clear(a: Spot, b: Spot) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (CELL / 12))
    for (let i = 0; i <= steps; i++) if (!this.isFree({ x: a.x + (b.x - a.x) * i / steps, z: a.z + (b.z - a.z) * i / steps })) return false
    return true
  }
}
