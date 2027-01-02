import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three'
import { barnacles, blade, cable, flake, fresh, nail, plant, rag, tuft, type Bit, type Roll } from './beastGrowths'
import { AREAS, ceilingAt, GROWN, WALLS, type Spot } from './cargoLayout'
import { dice } from './cargoTextures'

/**
 * WHAT HAS COME DOWN. Cables out of the ceiling, lagging off the pipes, whatever was growing behind the panels, and everything that fell off and was kicked
 * against the nearest wall. Nobody can bump into any of it: what hangs stops well over everybody's head or hangs flat to a wall, and what lies about is no
 * higher than a shoe. Cut into squares, so what is behind you costs nothing.
 */
const DOWN = new Vector3(0, -1, 0)
const WIRES = ['#1b1a18', '#5f1c14', '#2b3a30', '#6a5420', '#23303c'] as const
export interface Loft { /** Somewhere it could hang from, and how high that is */ over: readonly { x: number; y: number; z: number }[]; /** A stretch of wall: where, which way it faces into the room, and how high up it goes */ walls: readonly { x: number; z: number; nx: number; nz: number; top: number }[]; /** How far down anything may come in the middle of a room */ clear: number; seed: number; /** It has somewhere for things to lie about */ litter?: boolean }
const pick = <T,>(r: Roll, from: readonly T[]) => from[Math.floor(r() * from.length) % from.length]
/** Cells this big each way */
export const SQUARE = 14
export function hangings({ over, walls, clear, seed, litter = true }: Loft): BufferGeometry[] {
  const r = dice(seed), cells = new Map<string, Bit>(), cell = (x: number, z: number) => { const id = `${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`; let b = cells.get(id); if (!b) cells.set(id, b = fresh()); return b }, at = new Vector3(), out = new Vector3()
  over.forEach((p, i) => {
    const room = p.y - clear; if (room < 0.25) return; const b = cell(p.x, p.z), kind = r()
    if (kind < 0.55) { // From here to wherever the next one came out
      const near = over.filter((q, j) => j !== i && Math.hypot(q.x - p.x, q.z - p.z) < 4.6 && Math.abs(q.y - p.y) < 0.4); if (!near.length) return
      for (let k = 0, n = 1 + Math.floor(r() * 3); k < n; k++) { const q = pick(r, near), sag = Math.min(room, 0.18 + r() * 0.7); plant(b, cable(r, new Vector3(q.x - p.x + (r() - 0.5) * 0.3, q.y - p.y, q.z - p.z + (r() - 0.5) * 0.3), out.set(0, 0, 0).clone(), 0.012 + r() * 0.02, pick(r, WIRES), '#0d0c0b', sag, 3), at.set(p.x, p.y, p.z), null, 0) }
    } else if (kind < 0.8) { // Cut, and left. A few of them together, and copper at the end.
      for (let k = 0, n = 2 + Math.floor(r() * 4); k < n; k++) { const long = Math.min(room, 0.3 + r() * r() * 1.5), end = new Vector3((r() - 0.5) * 0.35, -long, (r() - 0.5) * 0.35); plant(b, cable(r, end, out.set(r() - 0.5, 0, r() - 0.5).clone(), 0.008 + r() * 0.01, pick(r, WIRES), '#8a5a34', 0, 3, 5), at.set(p.x + (r() - 0.5) * 0.25, p.y, p.z + (r() - 0.5) * 0.25), null, 0) }
    } else { const long = Math.min(room, 0.35 + r() * 0.7); for (let k = 0; k < 2; k++) { const turn = r() * 6.28; plant(b, rag(r, long * (0.7 + r() * 0.3), 0.18 + r() * 0.3, '#6e6650', '#2a261c', DOWN, new Vector3(Math.sin(turn), 0, Math.cos(turn))), at.set(p.x + (r() - 0.5) * 0.3, p.y, p.z + (r() - 0.5) * 0.3), null, 0) } }
  })
  for (const w of walls) {
    const b = cell(w.x, w.z), kind = r(), face = out.set(w.nx, 0, w.nz).clone(), along = new Vector3(-w.nz, 0, w.nx)
    if (kind < 0.3) for (let k = 0, n = 2 + Math.floor(r() * 3); k < n; k++) plant(b, rag(r, 0.4 + r() * Math.min(1.5, w.top * 0.35), 0.1 + r() * 0.22, pick(r, ['#5a5138', '#4c4a3f', '#3d3222']), '#1b1812', DOWN, face), at.set(w.x, w.top - 0.05 - r() * 0.3, w.z).addScaledVector(along, (r() - 0.5) * 0.9).addScaledVector(face, 0.03), null, 0)
    else if (kind < 0.5) for (let k = 0, n = 3 + Math.floor(r() * 4); k < n; k++) { const long = Math.min(w.top * 0.7, 0.5 + r() * 1.6), end = new Vector3(along.x * (r() - 0.5) * 0.5, -long, along.z * (r() - 0.5) * 0.5); plant(b, cable(r, end, face.clone().multiplyScalar(0.1), 0.007 + r() * 0.012, pick(r, WIRES), '#171412', 0.02, 3, 5), at.set(w.x, w.top - 0.03, w.z).addScaledVector(along, (r() - 0.5) * 0.6).addScaledVector(face, 0.04), null, 0) }
    else if (kind < 0.72) for (let k = 0, n = 4 + Math.floor(r() * 5); k < n; k++) plant(b, r() < 0.6 ? flake(r, 0.07 + r() * 0.12, '#7a4f33', '#241610') : barnacles(r, 2, 0.03 + r() * 0.03), at.set(w.x, 0.15 + r() ** 2 * w.top * 0.8, w.z).addScaledVector(along, (r() - 0.5) * 0.8).addScaledVector(face, 0.005), face, r() * 6.28)
    else if (kind < 0.8) plant(b, tuft(r, 14, 0.3 + r() * 0.3, 0.006, '#20180f', '#54482f', 0.9), at.set(w.x, w.top - 0.02, w.z).addScaledVector(face, 0.05), DOWN, r() * 6.28)
    if (litter && r() < 0.62) for (let k = 0, n = 4 + Math.floor(r() * 7); k < n; k++) { // Kicked against the bottom of it
      const d = 0.06 + r() * r() * 0.55; at.set(w.x, 0.006, w.z).addScaledVector(along, (r() - 0.5) * 1.5).addScaledVector(face, d); const flat = new Vector3((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5).normalize(), what = r()
      if (what < 0.6) plant(b, flake(r, 0.035 + r() * 0.09, pick(r, ['#4b4338', '#5d3a26', '#6b6350']), '#17130f'), at, flat, r() * 6.28); else { const lie = new Vector3(r() - 0.5, 0.06, r() - 0.5).normalize(); at.y = 0.02; plant(b, what < 0.8 ? nail(r, 0.1 + r() * 0.25, 0.006 + r() * 0.006, '#4a3a30', false) : blade(r, 0.12 + r() * 0.2, 0.05, '#4a4036', '#2a211a'), at, lie, r() * 6.28) }
    }
  }
  return [...cells.values()].filter(b => b.i.length).map(b => { const g = new BufferGeometry(); for (const [name, data] of [['position', b.at], ['normal', b.n], ['color', b.c]] as const) g.setAttribute(name, new BufferAttribute(Float32Array.from(data), 3)); g.setIndex(new BufferAttribute(b.at.length / 3 > 65535 ? Uint32Array.from(b.i) : Uint16Array.from(b.i), 1)); g.computeBoundingSphere(); return g })
}
/** For somewhere that does its own lighting: works it into the colour of every corner, and then it is nobody's business which way any of it faces */
export function soak(shapes: readonly BufferGeometry[], lit: (x: number, y: number, z: number, out: Color) => Color, gain = 1) {
  const c = new Color(); for (const g of shapes) { const p = g.getAttribute('position'), n = g.getAttribute('normal'), t = g.getAttribute('color') as BufferAttribute; for (let i = 0; i < p.count; i++) { lit(p.getX(i), p.getY(i), p.getZ(i), c).multiplyScalar(gain * (0.72 + 0.38 * n.getY(i) + 0.12 * n.getX(i))); t.setXYZ(i, t.getX(i) * c.r, t.getY(i) * c.g, t.getZ(i) * c.b) } g.deleteAttribute('normal') } return shapes
}
/** The hold: everywhere but the rooms that grew, and where whoever is in charge keeps the cars */
export function holdLoft(away: (at: Spot) => boolean = () => false): Loft {
  const r = dice(811), over: { x: number; y: number; z: number }[] = [], walls: { x: number; z: number; nx: number; nz: number; top: number }[] = [], not = [...GROWN, 'garage', 'server']
  for (const a of AREAS) { if (not.includes(a.id)) continue; const xs = a.points.map(p => p.x), zs = a.points.map(p => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), many = Math.round((x1 - x0) * (z1 - z0) / 6); for (let i = 0; i < many; i++) { const p = { x: x0 + r() * (x1 - x0), z: z0 + r() * (z1 - z0) }, y = ceilingAt(p.x, p.z); if (Math.abs(y - a.height) < 0.01 && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([dx, dz]) => ceilingAt(p.x + dx, p.z + dz) === y) && !away(p)) over.push({ ...p, y: y - 0.02 }) } }
  for (const w of WALLS) { if (w.glass || w.bottom > 0.1 || w.area === 'spawn' || not.includes(w.area) || w.length < 0.9) continue; for (let t = 0.5 + r() * 0.4; t < w.length - 0.4; t += 1.3 + r() * 1.1) { const k = t / w.length, x = w.a.x + (w.b.x - w.a.x) * k, z = w.a.z + (w.b.z - w.a.z) * k; if (!away({ x: x + w.nx * 0.3, z: z + w.nz * 0.3 })) walls.push({ x, z, nx: w.nx, nz: w.nz, top: w.top }) } }
  return { over, walls, clear: 2.15, seed: 9127 }
}
/** The crew deck. They do at least sweep. */
export function deckLoft(): Loft {
  const r = dice(433), over = Array.from({ length: 64 }, () => ({ x: (r() - 0.5) * 16.6, y: 7.78, z: -17.4 + r() * 32.8 })), walls = [-1, 1].flatMap(side => Array.from({ length: 15 }, (_, i) => ({ x: side * 8.83, z: -16.6 + i * 2.2 + r() * 0.6, nx: -side, nz: 0, top: 7.7 }))); return { over, walls: walls.concat([-17.88, 15.88].flatMap(z => Array.from({ length: 7 }, (_, i) => ({ x: -7.4 + i * 2.4 + r() * 0.5, z, nx: 0, nz: z < 0 ? 1 : -1, top: 7.7 })))), clear: 4.9, seed: 3301, litter: false }
}
