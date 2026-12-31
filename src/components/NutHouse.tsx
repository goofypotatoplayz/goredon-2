import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, MathUtils, SphereGeometry, Vector3 } from 'three'
import type { Group, Light, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three'
import { Kit } from '@/lib/cargoKit'
import { dice, sheet } from '@/lib/cargoTextures'
import { nightShift } from '@/lib/nightShift'
import { DOORS, DUCT, FITTINGS, HATCH, HOUSE_LAMPS, isUpstairs, onStairs, PANTRY_BREAK, ROOMS, roomUp, SLABS, STAGE, STAIRS, STEPS, TALL, THICK, UP, WINDOW, type RoomId } from '@/lib/nuthouse'
import { FONTS, Text } from './GameText'
import { SmokeBreak } from './SmokeBreak'

const nothing = () => {}
type V = readonly [number, number, number]
/** Every room was done in a different year, by whoever was cheapest that year */
const TINT: Record<RoomId | 'stairs', string> = { office: '#9aa48c', 'left-hall': '#b59a72', 'front-hall': '#b59a72', 'right-hall': '#b59a72', dining: '#d9b184', kitchen: '#dfe4d6', pantry: '#a89a7c', stairs: '#b98a70' }

// ---- Pictures ------------------------------------------------------------------------------------
const grime = (pen: CanvasRenderingContext2D, w: number, h: number, many: number, seed: number) => { const r = dice(seed); for (let i = 0; i < many; i++) { const x = r() * w, y = r() * h, s = 8 + r() * 46, g = pen.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(28,18,8,${0.05 + r() * 0.13})`); g.addColorStop(1, 'rgba(28,18,8,0)'); pen.fillStyle = g; pen.fillRect(x - s, y - s, s * 2, s * 2) } }
/** As high as the room: red boards to the waist, and over that stripes, with him on every other one */
const paperSheet = () => sheet(512, 1024, pen => {
  for (let i = 0; i < 8; i++) { pen.fillStyle = i % 2 ? '#e9d9ae' : '#d8c08a'; pen.fillRect(i * 64, 0, 64, 1024) }
  pen.fillStyle = '#9c5a2c'; for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) { const x = i * 128 + 96, y = j * 104 + (i % 2) * 52 + 40; pen.save(); pen.translate(x, y); pen.rotate(0.3); pen.beginPath(); pen.ellipse(0, -9, 9, 11, 0, 0, 7); pen.ellipse(0, 8, 11, 13, 0, 0, 7); pen.fill(); pen.fillRect(-10, -24, 20, 3); pen.fillRect(-6, -34, 12, 11); pen.restore() }
  pen.fillStyle = '#6e1d16'; pen.fillRect(0, 700, 512, 324); for (let i = 0; i < 9; i++) { pen.fillStyle = 'rgba(0,0,0,0.38)'; pen.fillRect(i * 64 - 2, 716, 4, 308); pen.fillStyle = 'rgba(255,190,150,0.1)'; pen.fillRect(i * 64 + 3, 716, 3, 308) }
  pen.fillStyle = '#c49a52'; pen.fillRect(0, 690, 512, 14); pen.fillStyle = '#2a120c'; pen.fillRect(0, 704, 512, 5); pen.fillRect(0, 976, 512, 48); grime(pen, 512, 1024, 90, 41)
  const run = pen.createLinearGradient(0, 0, 0, 260); run.addColorStop(0, 'rgba(40,26,10,0.55)'); run.addColorStop(1, 'rgba(40,26,10,0)'); pen.fillStyle = run; pen.fillRect(0, 0, 512, 260)
})
const tileSheet = () => sheet(512, 512, pen => { const r = dice(12); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const k = 214 + r() * 30; pen.fillStyle = `rgb(${k},${k},${k - 12})`; pen.fillRect(i * 64, j * 64, 64, 64); pen.strokeStyle = '#5b554a'; pen.lineWidth = 4; pen.strokeRect(i * 64, j * 64, 64, 64) } grime(pen, 512, 512, 60, 9) })
const checkSheet = () => sheet(512, 512, pen => { const r = dice(77); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const k = 0.8 + r() * 0.2; pen.fillStyle = (i + j) % 2 ? `rgb(${30 * k},${26 * k},${24 * k})` : `rgb(${206 * k},${190 * k},${156 * k})`; pen.fillRect(i * 128, j * 128, 128, 128); pen.strokeStyle = 'rgba(0,0,0,0.5)'; pen.lineWidth = 2; pen.strokeRect(i * 128, j * 128, 128, 128) } grime(pen, 512, 512, 80, 23) })
const panelSheet = () => sheet(256, 256, pen => { pen.fillStyle = '#8d8673'; pen.fillRect(0, 0, 256, 256); const r = dice(5); for (let i = 0; i < 900; i++) { pen.fillStyle = `rgba(20,16,8,${r() * 0.3})`; pen.fillRect(r() * 256, r() * 256, 2, 2) } pen.strokeStyle = '#3f3a2e'; pen.lineWidth = 6; pen.strokeRect(0, 0, 256, 256); grime(pen, 256, 256, 16, 31) })

// ---- Shapes --------------------------------------------------------------------------------------
class Faces {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private tint: number[] = []; private index: number[] = []
  /** From `a`, one way and then the other, seen from the side those two turn towards */
  add(a: V, u: V, v: V, uv: readonly [number, number, number, number], tint: string) {
    const first = this.pos.length / 3, n = new Vector3(...u).cross(new Vector3(...v)).normalize(), c = new Color(tint)
    for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { this.pos.push(a[0] + u[0] * s + v[0] * t, a[1] + u[1] * s + v[1] * t, a[2] + u[2] * s + v[2] * t); this.nor.push(n.x, n.y, n.z); this.uv.push(uv[0] + (uv[2] - uv[0]) * s, uv[1] + (uv[3] - uv[1]) * t); this.tint.push(c.r, c.g, c.b) }
    this.index.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  build() { const g = new BufferGeometry(); for (const [name, data, size] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.tint, 3]] as const) g.setAttribute(name, new BufferAttribute(Float32Array.from(data), size)); g.setIndex(this.index); return g }
}
function buildWalls() {
  const paper = new Faces(), tile = new Faces(), well = new Faces()
  for (const s of SLABS) {
    const along = s.on === 'x', half = THICK / 2, mid = (s.from + s.to) / 2, tall = s.high - s.low
    for (const side of [1, -1] as const) {
      const [x, z] = along ? [mid, s.line + side * (half + 0.1)] : [s.line + side * (half + 0.1), mid], where = roomUp(x, z)?.id ?? (onStairs(x, z) ? 'stairs' : null)
      // Nobody is ever going to see the outside of it
      if (!where) continue
      const flip = along === side > 0, a = flip ? s.from : s.to, long = (flip ? 1 : -1) * (s.to - s.from), at = s.line + side * half, wall = where === 'kitchen' ? tile : where === 'stairs' ? well : paper, size = where === 'kitchen' ? 1.3 : 1.7, base = s.low < UP ? 0 : UP
      wall.add(along ? [a, s.low, at] : [at, s.low, a], along ? [long, 0, 0] : [0, 0, long], [0, tall, 0], [a / size, (s.low - base) / (where === 'kitchen' ? 1.3 : TALL), (a + long) / size, (s.high - base) / (where === 'kitchen' ? 1.3 : TALL)], TINT[where])
    }
    // The ends of it, wherever there is a way through, and the top and bottom of the ways through
    const trim = '#4a2c1c', end = (at: number, way: 1 | -1) => { const w = way * THICK; if (along) paper.add([at, s.low, s.line + way * half], [0, 0, -w], [0, tall, 0], [0, 0.02, 0.05, 0.03], trim); else paper.add([s.line - way * half, s.low, at], [w, 0, 0], [0, tall, 0], [0, 0.02, 0.05, 0.03], trim) }
    end(s.to, 1); end(s.from, -1)
    for (const [y, way] of [[s.high, 1], [s.low, -1]] as const) if (y > UP + 0.01 && y < UP + TALL - 0.01) { const [x0, x1, z0, z1] = along ? [s.from, s.to, s.line - half, s.line + half] : [s.line - half, s.line + half, s.from, s.to]; if (way > 0) paper.add([x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], [0, 0.02, 0.05, 0.03], trim); else paper.add([x0, y, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], [0, 0.02, 0.05, 0.03], trim) }
  }
  return { paper: paper.build(), tile: tile.build(), well: well.build() }
}
function buildDecks() {
  const check = new Faces(), plain = new Faces(), over = new Faces(), well = new Faces(), lid = (x0: number, x1: number, z0: number, z1: number, tint: string, on = over) => on.add([x0, UP + TALL, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], [x0 / 1.2, z0 / 1.2, x1 / 1.2, z1 / 1.2], tint)
  for (const r of ROOMS) { const floor = r.id === 'dining' || r.id.endsWith('hall') ? check : plain, size = floor === check ? 2.4 : 1.6; floor.add([r.x0, UP, r.z1], [r.x1 - r.x0, 0, 0], [0, 0, r.z0 - r.z1], [r.x0 / size, -r.z1 / size, r.x1 / size, -r.z0 / size], r.id === 'office' ? '#8c8f80' : r.id === 'pantry' ? '#8a7c60' : r.id === 'kitchen' ? '#b8b8a4' : '#ffffff'); lid(r.x0, r.x1, r.z0, r.z1, r.id === 'kitchen' ? '#c8c8b8' : '#a89880') }
  lid(STAIRS.x0, STAIRS.x1, STAIRS.z0, STAIRS.z1, '#8a7a66', well)
  return { check: check.build(), plain: plain.build(), over: over.build(), well: well.build() }
}
const RED = '#8a241a', WOOD = '#6a4128', DARK = '#1a1613', STEEL = '#8f979a', CREAM = '#e2d6b4', BRASS = '#b8923c'
/** Everything that is screwed down, in one piece */
function buildFittings() {
  const kit = new Kit(), r = dice(303)
  for (const f of FITTINGS) {
    kit.stand(f.x, f.z, 0, UP + (f.up ?? 0)); const { w, d, h } = f
    if (f.kind === 'table') { kit.tube([w / 2, w / 2, 0.035], CREAM, [0, h - 0.018, 0], [0, 0, 0], 26).ring(w / 2, 0.017, BRASS, [0, h - 0.018, 0], [Math.PI / 2, 0, 0]).tube([0.04, 0.04, h - 0.05], STEEL, [0, h / 2 - 0.02, 0], [0, 0, 0], 10).tube([0.2, 0.24, 0.03], STEEL, [0, 0.016, 0], [0, 0, 0], 18) }
    else if (f.kind === 'stool') { kit.tube([w / 2, w / 2 - 0.01, 0.07], RED, [0, h - 0.035, 0], [0, 0, 0], 18).ring(w / 2 - 0.004, 0.012, STEEL, [0, h - 0.066, 0], [Math.PI / 2, 0, 0]).tube([0.026, 0.026, h - 0.07], STEEL, [0, h / 2 - 0.035, 0], [0, 0, 0], 8).tube([0.13, 0.15, 0.02], STEEL, [0, 0.011, 0], [0, 0, 0], 14) }
    else if (f.kind === 'fryer') { kit.box([w - 0.04, h - 0.06, d - 0.06], STEEL, [0, h / 2 - 0.03, 0.02]).box([w - 0.01, 0.05, d], '#a8b0b2', [0, h - 0.026, 0]).box([w - 0.3, 0.012, d - 0.36], '#17110a', [0, h + 0.004, 0.02]).box([w - 0.16, 0.34, 0.02], '#5f6668', [0, h * 0.42, -d / 2 + 0.03]).tube([0.016, 0.016, w - 0.36], DARK, [0, h * 0.68, -d / 2 + 0.0], [0, 0, Math.PI / 2], 8); for (const s of [-1, 1]) kit.box([0.26, 0.09, 0.3], '#4e4a42', [s * 0.21, h + 0.05, 0.02 + s * 0.02]).tube([0.012, 0.012, 0.3], DARK, [s * 0.21, h + 0.1, -0.27], [1.35, 0, 0], 7).tube([0.026, 0.026, 0.02], RED, [s * 0.3, h * 0.84, -d / 2 + 0.03], [Math.PI / 2, 0, 0], 10); kit.box([w, 0.5, 0.05], '#6b7072', [0, h + 0.25, d / 2 - 0.03]) }
    else if (f.kind === 'prep') { kit.box([w, 0.045, d], '#a8b0b2', [0, h - 0.023, 0]).box([w - 0.2, 0.03, d - 0.14], '#6b7072', [0, 0.24, 0]); for (const s of [-1, 0, 1]) for (const t of [-1, 1]) kit.tube([0.026, 0.026, h - 0.04], STEEL, [s * (w / 2 - 0.08), h / 2 - 0.02, t * (d / 2 - 0.08)], [0, 0, 0], 8); for (let i = 0; i < 5; i++) kit.tube([0.12 + r() * 0.05, 0.1, 0.1 + r() * 0.12], i % 2 ? '#5a5d5c' : '#87726a', [-w / 2 + 0.4 + i * 0.75, 0.33, (r() - 0.5) * 0.3], [0, 0, 0], 16) }
    else if (f.kind === 'fridge') { kit.box([w - 0.05, h, d], '#c9cbbd', [0.02, h / 2, 0]).box([0.03, h - 0.12, d - 0.06], '#d9dacb', [-w / 2 + 0.02, h / 2 + 0.02, 0]).box([0.04, 0.5, 0.04], STEEL, [-w / 2 - 0.02, h * 0.55, d / 2 - 0.14]).box([0.01, 0.6, 0.18], '#6a2018', [-w / 2 + 0.001, h * 0.35, -0.18], [0.12, 0, 0]) }
    else if (f.kind === 'rack') {
      const deep = d > w, a = Math.max(w, d), b = Math.min(w, d), box = (size: V, tint: string, at: V) => deep ? kit.box([size[2], size[1], size[0]], tint, [at[2], at[1], at[0]]) : kit.box([...size] as [number, number, number], tint, [...at] as [number, number, number])
      for (let k = 0; k < 4; k++) { const y = 0.14 + k * 0.55; box([a, 0.026, b], '#5f5648', [0, y, 0]); if (k < 3) for (let i = 0; i * 0.3 < a - 0.3; i++) { const t = r(); if (t < 0.18) continue; const high = 0.16 + r() * 0.2, x = -a / 2 + 0.2 + i * 0.3; if (t < 0.55) kit.tube([0.085, 0.085, high], ['#a8443a', '#c89a3c', '#7c8a4c', CREAM][Math.floor(r() * 4)], deep ? [0, y + 0.014 + high / 2, x] : [x, y + 0.014 + high / 2, 0], [0, r() * 3, 0], 14); else box([0.24, high, b - 0.12], ['#a07c4c', '#8f6c40', '#b48e58'][Math.floor(r() * 3)], [x, y + 0.014 + high / 2, 0]) } }
      for (const s of [-1, 1]) for (const t of [-1, 1]) box([0.03, h, 0.03], '#4a463e', [s * (a / 2 - 0.02), h / 2, t * (b / 2 - 0.02)])
    } else if (f.kind === 'desk') { kit.box([w, 0.04, d], WOOD, [0, h - 0.02, 0]).box([w - 0.08, h - 0.05, 0.4], '#54331f', [0, h / 2 - 0.02, d / 2 - 0.24]).box([0.04, h - 0.04, d - 0.06], '#54331f', [-w / 2 + 0.04, h / 2 - 0.02, 0]); for (let i = 0; i < 5; i++) kit.box([0.2, 0.004, 0.28], i % 2 ? CREAM : '#d2c8a4', [0.05 + r() * 0.1, h + 0.004 + i * 0.004, -0.45 + r() * 0.12], [0, r() * 1.2, 0]); kit.tube([0.016, 0.075, 0.02], DARK, [-0.18, h + 0.01, 0.56], [0, 0, 0], 12).tube([0.01, 0.01, 0.3], DARK, [-0.18, h + 0.15, 0.56], [0, 0, -0.2], 6) }
    else if (f.kind === 'console') { kit.box([w, h - 0.02, d], '#3c4038', [0, h / 2 - 0.01, 0]).box([w + 0.04, 0.03, d + 0.04], '#22251f', [0, h - 0.004, 0]).box([0.01, 0.3, d - 0.3], '#2a2d27', [-w / 2 - 0.004, h * 0.45, 0]); for (let i = 0; i < 7; i++) kit.box([0.012, 0.02, d - 0.5], '#14160f', [-w / 2 - 0.01, h * 0.28 + i * 0.034, 0]) }
    else if (f.kind === 'till') { kit.box([w, h, d], RED, [0, h / 2, 0]).box([w + 0.04, 0.04, d + 0.04], CREAM, [0, h, 0]).box([0.36, 0.16, 0.3], '#4a4a44', [0.1, h + 0.1, 0]).box([0.3, 0.12, 0.03], DARK, [0.1, h + 0.24, 0.05], [-0.4, 0, 0]) }
    else if (f.kind === 'bin') { kit.box([w, h - 0.12, d], '#5f3a26', [0, h / 2 - 0.06, 0]).box([w + 0.03, 0.14, d + 0.03], RED, [0, h - 0.07, 0]).box([0.01, 0.16, 0.36], DARK, [-w / 2 - 0.014, h - 0.2, 0]) }
    else kit.box([w, h, d], '#a07c4c', [0, h / 2, 0], [0, 0.0, 0]).box([w + 0.004, 0.012, 0.07], '#c9b48a', [0, h + 0.002, 0]).box([0.07, h * 0.7, d + 0.006], '#c9b48a', [0, h * 0.62, 0])
  }
  // A stage, with a curtain that has not been shut since, and a name over it
  kit.stand(STAGE.x, STAGE.z, 0, UP); kit.box([STAGE.hx * 2, STAGE.tall, STAGE.hz * 2], '#4a2c1c', [0, STAGE.tall / 2, 0]).box([STAGE.hx * 2 + 0.02, 0.05, 0.03], BRASS, [0, STAGE.tall - 0.03, STAGE.hz + 0.006]); for (let i = 0; i < 16; i++) kit.box([0.01, 0.006, STAGE.hz * 2 - 0.02], '#2e1a10', [-3.75 + i * 0.5, STAGE.tall + 0.001, 0])
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) kit.tube([0.075 + (i % 2) * 0.03, 0.1 + (i % 2) * 0.03, 2.55], i % 2 ? '#6a120e' : '#841a14', [s * (3.86 - i * 0.13), STAGE.tall + 1.29, -1.18 + (i % 2) * 0.07 + i * 0.03], [0, 0, 0], 9)
  for (let i = 0; i < 29; i++) kit.tube([0.13, 0.09, 0.42], i % 2 ? '#6a120e' : '#841a14', [-3.85 + i * 0.275, 2.86, 1.16], [0, 0, 0], 9); kit.box([8, 0.06, 0.1], BRASS, [0, 3.09, 1.16])
  for (const [x, tint] of [[-2.8, '#c89a3c'], [0, '#c2402c'], [2.8, '#7c9a4c']] as const) kit.shape(new SphereGeometry(0.09, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), tint, [x, STAGE.tall, 1.2], [0.5, 0, 0])
  // The hatch, and what it all goes over
  kit.stand((HATCH.from + HATCH.to) / 2, HATCH.z, 0, UP); kit.box([HATCH.to - HATCH.from + 0.1, 0.04, 0.44], '#a8b0b2', [0, HATCH.low + 0.0, 0])
  // A grille on either end of the duct, hanging off by the one screw he left in
  for (const [x, y, z, yaw] of [[2.98 + 0.03, 0.5, DUCT.in.z, Math.PI / 2], [-4.82 + 0.03, 1.9, DUCT.out.z, Math.PI / 2]] as const) { kit.stand(x, z, yaw, UP + y); kit.box([0.78, 0.62, 0.05], '#4b4f4c', [0, 0, -0.03]).box([0.66, 0.5, 0.012], '#060606', [0, 0, 0.0]); for (let i = 0; i < 6; i++) kit.box([0.66, 0.026, 0.02], '#6b706c', [0.02, -0.2 + i * 0.08, 0.03 + i * 0.012], [0.3, 0, 0.06]) }
  // A frame round each door, with stripes, and one round the window
  for (const d of DOORS) { kit.stand(d.x, d.z, 0, UP); for (const s of [-1, 1]) { kit.box([0.11, d.high, 0.26], '#57544a', [s * (d.wide / 2 + 0.045), d.high / 2, 0]); for (let i = 0; i < 9; i++) kit.box([0.115, 0.1, 0.264], i % 2 ? '#c9a02c' : DARK, [s * (d.wide / 2 + 0.045), 0.12 + i * 0.245, 0], [0, 0, 0]) } kit.box([d.wide + 0.2, 0.16, 0.28], '#57544a', [0, d.high + 0.07, 0]) }
  kit.stand(WINDOW.x, (WINDOW.from + WINDOW.to) / 2, Math.PI / 2, UP); for (const y of [WINDOW.low, WINDOW.high]) kit.box([WINDOW.to - WINDOW.from + 0.14, 0.07, 0.24], '#57544a', [0, y, 0]); for (const s of [-1, 1]) kit.box([0.07, WINDOW.high - WINDOW.low, 0.24], '#57544a', [s * (WINDOW.to - WINDOW.from + 0.06) / 2, (WINDOW.low + WINDOW.high) / 2, 0])
  // Lamps: a tin shade each, and tubes where there is any work done
  for (const l of HOUSE_LAMPS) { kit.stand(l.x, l.z, 0, 0); if (l.on === 'stairs') { kit.box([0.2, 0.14, 0.1], '#57544a', [0, l.y + 0.3, 0]); continue } if (l.on === 'house' && l.z < 24) kit.tube([0.05, 0.24, 0.2], RED, [0, l.y + 0.12, 0], [0, 0, 0], 18).tube([0.008, 0.008, UP + TALL - l.y - 0.2], DARK, [0, (UP + TALL + l.y + 0.2) / 2, 0], [0, 0, 0], 5); else kit.box([1.2, 0.06, 0.16], '#57544a', [0, l.y + 0.14, 0]) }
  return kit.build()
}
function buildStairs() {
  const kit = new Kit(), wide = STAIRS.x1 - STAIRS.x0 - THICK, x = (STAIRS.x0 + STAIRS.x1) / 2
  STEPS.forEach((s, i) => { const last = i === STEPS.length - 1, deep = last ? STAIRS.z1 - s.z : s.deep; kit.stand(x, s.z + deep / 2, 0, 0); const thick = i ? 0.62 : s.top; kit.box([wide, thick, deep], '#4a3426', [0, s.top - thick / 2, 0]).box([wide * 0.62, 0.012, deep], RED, [0, s.top + 0.001, 0]).box([wide * 0.62, 0.29, 0.012], '#6e1a14', [0, s.top - 0.15, -deep / 2 - 0.004]).box([wide * 0.62, 0.024, 0.03], BRASS, [0, s.top - 0.004, -deep / 2 - 0.006]) })
  // A board across the way in, where one floor stops and the other has not started
  kit.stand(STAIRS.x0 + THICK / 4, 22.95, 0, UP).box([THICK / 2 + 0.02, 0.1, 2.1], '#4a3426', [0, -0.048, 0])
  for (const s of [-1, 1]) { kit.stand(x + s * (wide / 2 - 0.05), STAIRS.z0, 0, 0); const run = STAIRS.top - STAIRS.z0; kit.tube([0.026, 0.026, Math.hypot(run, UP)], BRASS, [0, UP / 2 + 0.78, run / 2], [Math.atan2(run, UP), 0, 0], 9) }
  return kit.build()
}

/** Where every bulb is, and what has to be working for it to be on */
function Bulbs() {
  const nodes = useRef<Array<Mesh | null>>([]), tint = useMemo(() => new Color(), [])
  useFrame(({ clock }) => nodes.current.forEach((n, i) => { if (n) (n.material as MeshBasicMaterial).color.copy(tint.set(HOUSE_LAMPS[i].colour).multiplyScalar(0.03 + houseLevel(i, clock.elapsedTime) * 1.5)) }))
  return <>{HOUSE_LAMPS.map((l, i) => { const tube = l.on !== 'stairs' && !(l.on === 'house' && l.z < 24); return <mesh key={i} ref={n => { nodes.current[i] = n }} position={[l.x, l.y + (l.on === 'stairs' ? 0.2 : tube ? 0.1 : 0.05), l.z]} raycast={nothing}>{tube ? <boxGeometry args={[1.1, 0.035, 0.07]} /> : <sphereGeometry args={[0.055, 10, 8]} />}<meshBasicMaterial toneMapped={false} /></mesh> })}</>
}
/** 0 to 1, for one of them, now */
export function houseLevel(i: number, t: number): number {
  const l = HOUSE_LAMPS[i], { dark, lights, power } = nightShift.office; if (l.on === 'stairs') return 0.8 + 0.2 * Math.sin(t * 2.1 + i)
  if (dark >= 0) return dark < 0.7 && Math.sin(dark * 61) > 0.2 ? 0.5 : 0
  if (l.on === 'left') return lights[0] ? 0.8 + 0.2 * Math.sign(Math.sin(t * 27)) : 0
  if (l.on === 'right') return lights[1] ? 0.8 + 0.2 * Math.sign(Math.sin(t * 31 + 1)) : 0
  // They get worse as there is less of it
  const tired = power < 25 && Math.sin(t * 9 + i * 2.4) * Math.sin(t * 23 + i) > 0.55 ? 0.35 : 1
  return tired * (0.93 + 0.07 * Math.sin(t * 11 + i * 3))
}

const NOTICES: readonly { at: V; yaw: number; size: number; font: string; colour: string; words: string; roll?: number }[] = [
  { at: [9, UP + 2.62, STAGE.z + 1.34], yaw: 0, size: 0.26, font: FONTS.stencil, colour: '#ffcf6a', words: "MR. PEANUT'S" }, { at: [16.55, UP + 2.5, STAIRS.z1 - 0.1], yaw: Math.PI, size: 0.3, font: FONTS.stencil, colour: '#ffcf6a', words: "MR. PEANUT'S" }, { at: [16.55, UP + 2.2, STAIRS.z1 - 0.1], yaw: Math.PI, size: 0.13, font: FONTS.marker, colour: '#e6dfcb', words: 'over 0 served since 1987', roll: 0.03 },
  { at: [14.98, UP + 2.62, 22.95], yaw: -Math.PI / 2, size: 0.15, font: FONTS.stencil, colour: '#d2553a', words: 'WAY OUT, IF YOU LIKE' }, { at: [12.5, UP + 2.55, HATCH.z - 0.1], yaw: Math.PI, size: 0.16, font: FONTS.stencil, colour: '#ffcf6a', words: 'STAFF. NOT YOU' }, { at: [7.2, UP + 2.3, HATCH.z - 0.1], yaw: Math.PI, size: 0.2, font: FONTS.stencil, colour: '#ffcf6a', words: 'ORDER HERE' },
  { at: [2.8, UP + 2.62, 21], yaw: -Math.PI / 2, size: 0.13, font: FONTS.stencil, colour: '#d2553a', words: 'SECURITY' }, { at: [3.0, UP + 2.62, 21], yaw: Math.PI / 2, size: 0.15, font: FONTS.stencil, colour: '#d2553a', words: 'SECURITY' }, { at: [2.98 + 0.01, UP + 2.4, 28.5], yaw: Math.PI / 2, size: 0.13, font: FONTS.stencil, colour: '#6a2018', words: 'DRY GOODS' }, { at: [3.0, UP + 1.75, 27.45], yaw: Math.PI / 2, size: 0.085, font: FONTS.marker, colour: '#2c2a24', words: 'somebody is smoking in there', roll: 0.05 },
  { at: [-4.81, UP + 1.35, 22.7], yaw: Math.PI / 2, size: 0.075, font: FONTS.marker, colour: '#efe6cc', words: 'NIGHTS:\n1. he stops if you look\n2. drums = left door\n3. play the tape for the cook\n4. torch for the little one\n5. do not run out', roll: 0.02 },
  { at: [-1.6, UP + 1.55, 23.31], yaw: Math.PI, size: 0.07, font: FONTS.marker, colour: '#efe6cc', words: 'who keeps leaving this open', roll: -0.03 }, { at: [6.5, UP + 1.75, 30.71], yaw: Math.PI, size: 0.1, font: FONTS.marker, colour: '#6a2018', words: 'CONTAINS NUTS', roll: 0.04 },
]
/** Everything upstairs that stays where it is, and the light on it */
export function NutHouse() {
  const { scene } = useThree(), root = useRef<Group>(null), sign = useRef<Group>(null), gloom = useRef(1), eye = useMemo(() => new Vector3(), [])
  const walls = useMemo(buildWalls, []), decks = useMemo(buildDecks, []), fittings = useMemo(buildFittings, []), stairs = useMemo(buildStairs, []), sheets = useMemo(() => ({ paper: paperSheet(), tile: tileSheet(), check: checkSheet(), panel: panelSheet() }), [])
  useEffect(() => () => { [walls.paper, walls.tile, walls.well, decks.well, decks.check, decks.plain, decks.over, fittings, stairs].forEach(g => g.dispose()); Object.values(sheets).forEach(t => t.dispose()) }, [walls, decks, fittings, stairs, sheets])
  const sky = useRef<{ light: Light; was: number }[]>([])
  useEffect(() => { sky.current = ['cargo-ambient', 'cargo-sky'].flatMap(name => { const light = scene.getObjectByName(name) as Light | undefined; return light ? [{ light, was: light.intensity }] : [] }); return () => sky.current.forEach(({ light, was }) => { light.intensity = was }) }, [scene])
  useFrame(({ camera }, delta) => {
    camera.getWorldPosition(eye); const up = nightShift.upstairs = isUpstairs(eye.x, eye.y - 0.5, eye.z), climbing = onStairs(eye.x, eye.z)
    const away = Math.hypot(eye.x - 16.5, eye.z - 13)
    // Nothing to draw, for anybody who cannot see further than the stairs
    if (root.current) root.current.visible = up || climbing || away < 3
    if (sign.current) sign.current.visible = up || climbing || away < 17
    // There is very little light up there that somebody is not paying for
    const out = nightShift.office.dark > 0.7
    gloom.current = MathUtils.damp(gloom.current, up ? out ? 0.05 : 0.34 : climbing ? 1 - Math.min(1, Math.max(0, (eye.y - 0.8) / UP)) * 0.6 : 1, out ? 9 : 2.4, Math.min(delta, 0.05))
    sky.current.forEach(({ light, was }) => { light.intensity = was * gloom.current })
  })
  const flat = (map: MeshStandardMaterial['map'], rough = 0.86) => <meshStandardMaterial map={map} vertexColors roughness={rough} metalness={0.02} />
  return <group name="nut-house">
    <group ref={root}>
      <mesh geometry={walls.paper} raycast={nothing}>{flat(sheets.paper)}</mesh><mesh geometry={walls.tile} raycast={nothing}>{flat(sheets.tile, 0.42)}</mesh>
      <mesh geometry={decks.check} raycast={nothing}>{flat(sheets.check, 0.4)}</mesh><mesh geometry={decks.plain} raycast={nothing}>{flat(sheets.tile, 0.5)}</mesh><mesh geometry={decks.over} raycast={nothing}>{flat(sheets.panel)}</mesh>
      <mesh geometry={fittings} raycast={nothing}><meshStandardMaterial vertexColors roughness={0.6} metalness={0.18} /></mesh>
      <mesh position={[WINDOW.x, UP + (WINDOW.low + WINDOW.high) / 2, (WINDOW.from + WINDOW.to) / 2]} rotation={[0, Math.PI / 2, 0]} raycast={nothing} renderOrder={4}><planeGeometry args={[WINDOW.to - WINDOW.from, WINDOW.high - WINDOW.low]} /><meshStandardMaterial color="#8fa89c" transparent opacity={0.13} roughness={0.08} metalness={0.4} depthWrite={false} side={DoubleSide} /></mesh>
      <Bulbs />
      {NOTICES.map((n, i) => <Text key={i} raycast={nothing} position={[...n.at]} rotation={[0, n.yaw, n.roll ?? 0]} font={n.font} fontSize={n.size} color={n.colour} anchorX="center" anchorY="middle" lineHeight={1.25}>{n.words}</Text>)}
      <SmokeBreak at={PANTRY_BREAK.at} yaw={PANTRY_BREAK.yaw} hat />
    </group>
    <group ref={sign}>
      <mesh geometry={walls.well} raycast={nothing}>{flat(sheets.paper)}</mesh><mesh geometry={decks.well} raycast={nothing}>{flat(sheets.panel)}</mesh>
      <mesh geometry={stairs} raycast={nothing}><meshStandardMaterial vertexColors roughness={0.7} metalness={0.1} /></mesh>
      <group position={[16.55, 3.62, STAIRS.z0 - 0.12]} rotation={[0, Math.PI, 0]}>
        <mesh raycast={nothing}><boxGeometry args={[2.5, 0.62, 0.08]} /><meshStandardMaterial color="#5e1712" roughness={0.6} /></mesh>
        <Text raycast={nothing} position={[0, 0.09, 0.045]} font={FONTS.stencil} fontSize={0.3} color="#ffcf6a" anchorX="center" anchorY="middle">MR. PEANUT'S</Text>
        <Text raycast={nothing} position={[0, -0.17, 0.045]} rotation={[0, 0, 0.015]} font={FONTS.marker} fontSize={0.12} color="#e6dfcb" anchorX="center" anchorY="middle">upstairs. night staff wanted, again</Text>
      </group>
    </group>
  </group>
}
