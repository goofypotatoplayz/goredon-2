import { BufferAttribute, BufferGeometry, Color, Euler, IcosahedronGeometry, Matrix4, Quaternion, ShapeUtils, Vector2, Vector3 } from 'three'
import { ARCADE, CABINET, CABINETS, CLAW, CLAWS, DUCTS, EXITS, FRAME_DECKS, GAPS, HOCKEY, LANES, LUMPS, NOOK, PANELS, PINBALLS, PIT, PLINTH, RACERS, ROOMS, SHELVES, TABLES, WALL, ARCADE_LAMPS, type Cabinet, type Room } from './arcade'
import { BLOCKS, WING_ROOMS } from './arcadeWings'
import { HOISTED, LOFT_BLOCKS } from './arcadeLoft'
import { loft } from './arcadeLoftKit'
import { wings } from './arcadeWingKit'
import { doorAt, marqueeAt, noticeAt, PAINT, panelAt, REPEATS, screenAt, sideAt, type Notice, type Pattern } from './arcadeSheets'
import { dice } from './cargoTextures'

type V = readonly [number, number, number]
type Cut = readonly [number, number, number, number]
/** What each piece is drawn with. The last three give off their own light and take none of anybody else's. */
export type Skin = Pattern | /** Printed on a machine, or stuck to a wall */ 'machine' | 'notice' | 'glass' | /** The same two sheets, lit from behind */ 'screen' | 'sign'
export const GLOWS = new Set<Skin>(['screen', 'sign'])
/** What a light behind something does: burns, dies, takes turns between two pictures, or throws the picture about */
export const STEADY = 0, DYING = 1, PLAYING = 2, STATIC = 3
interface Pile { pos: number[]; nor: number[]; uv: number[]; tint: number[]; blink: number[]; index: number[] }

/** Folds everything in the arcade out of flat pieces. Nothing shares a corner with the piece next to it, so every edge is as sharp as it looks. */
export class Cutter<S extends string = Skin> {
  readonly piles = new Map<S, Pile>()
  /** How many metres of each are on one picture of it */
  constructor(private readonly repeats: Partial<Record<string, number>> = REPEATS) {}
  private base = new Matrix4()
  private flick: readonly [number, number] = [STEADY, 0]
  private colour = new Color()
  private p = new Vector3()
  private n = new Vector3()
  stand(x: number, y: number, z: number, yaw = 0) { this.base.makeRotationY(yaw).setPosition(x, y, z); return this }
  /** Knocked over, from wherever it was stood: about its own x, then moved */
  tip(turn: V, by: V = [0, 0, 0]) { this.base.multiply(new Matrix4().compose(new Vector3(...by), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1))); return this }
  blink(kind: number, phase = 0) { this.flick = [kind, phase]; return this }
  private pile(skin: S) { let p = this.piles.get(skin); if (!p) this.piles.set(skin, p = { pos: [], nor: [], uv: [], tint: [], blink: [], index: [] }); return p }
  private put(to: Pile, x: number, y: number, z: number, u: number, v: number) { this.p.set(x, y, z).applyMatrix4(this.base); to.pos.push(this.p.x, this.p.y, this.p.z); to.nor.push(this.n.x, this.n.y, this.n.z); to.uv.push(u, v); to.tint.push(this.colour.r, this.colour.g, this.colour.b); to.blink.push(...this.flick) }
  /** A flat piece from `a`, going `u` one way and `v` the other, seen from the side u × v points to. `every` is how far apart its corners are, for light to land on. */
  sheet(skin: S, a: V, u: V, v: V, tint: string = '#ffffff', at?: Cut, every = 9, shift: readonly [number, number] = [0, 0]) {
    const to = this.pile(skin), lu = Math.hypot(...u), lv = Math.hypot(...v), nu = Math.max(1, Math.round(lu / every)), nv = Math.max(1, Math.round(lv / every)), first = to.pos.length / 3, size = this.repeats[skin] ?? 1
    this.colour.set(tint); this.n.set(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]).normalize().transformDirection(this.base)
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv; this.put(to, a[0] + u[0] * s + v[0] * t, a[1] + u[1] * s + v[1] * t, a[2] + u[2] * s + v[2] * t, at ? at[0] + (at[1] - at[0]) * s : (s * lu + shift[0]) / size, at ? at[2] + (at[3] - at[2]) * t : (t * lv + shift[1]) / size); if (i < nu && j < nv) { const n = first + j * (nu + 1) + i; to.index.push(n, n + 1, n + nu + 2, n, n + nu + 2, n + nu + 1) } }
    return this
  }
  /** Any flat outline, going round to the left */
  plate(skin: S, points: readonly V[], tint: string, uv: (p: V) => readonly [number, number]) {
    const to = this.pile(skin), first = to.pos.length / 3, [a, b, c] = points.map(p => new Vector3(...p)); this.colour.set(tint)
    // Flattened along whichever way it faces most
    const n = b.clone().sub(a).cross(c.clone().sub(b)); let area = new Vector3(); points.forEach((p, i) => { area = area.add(new Vector3(...p).cross(new Vector3(...points[(i + 1) % points.length]))) }); if (area.dot(n) < 0) n.negate(); n.normalize()
    const flat = points.map(p => Math.abs(n.x) > 0.6 ? new Vector2(p[2] * -Math.sign(n.x), p[1]) : Math.abs(n.y) > 0.6 ? new Vector2(p[0], p[2] * -Math.sign(n.y)) : new Vector2(p[0] * Math.sign(n.z), p[1])); this.n.copy(n).transformDirection(this.base)
    for (const p of points) this.put(to, ...p, ...uv(p)); for (const t of ShapeUtils.triangulateShape(flat, [])) to.index.push(...t.map(i => first + i)); return this
  }
  box(skin: S, [w, h, d]: V, at: V, tint = '#ffffff', turn: V = [0, 0, 0], leave = '', every = 9) {
    const was = this.base.clone(); this.tip(turn, at); const x = w / 2, y = h / 2, z = d / 2
    if (!leave.includes('z')) this.sheet(skin, [-x, -y, z], [w, 0, 0], [0, h, 0], tint, undefined, every); if (!leave.includes('Z')) this.sheet(skin, [x, -y, -z], [-w, 0, 0], [0, h, 0], tint, undefined, every)
    if (!leave.includes('x')) this.sheet(skin, [x, -y, z], [0, 0, -d], [0, h, 0], tint, undefined, every); if (!leave.includes('X')) this.sheet(skin, [-x, -y, -z], [0, 0, d], [0, h, 0], tint, undefined, every)
    if (!leave.includes('t')) this.sheet(skin, [-x, y, z], [w, 0, 0], [0, 0, -d], tint, undefined, every); if (!leave.includes('b')) this.sheet(skin, [-x, -y, -z], [w, 0, 0], [0, 0, d], tint, undefined, every)
    this.base.copy(was); return this
  }
  /** Something round, more or less */
  rod(skin: S, a: V, b: V, r: number, tint = '#ffffff', sides = 6, r2 = r, ends = true) {
    const from = new Vector3(...a), way = new Vector3(...b).sub(from), long = way.length(), was = this.base.clone(), turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize()); this.base.multiply(new Matrix4().compose(from, turn, new Vector3(1, 1, 1)))
    for (let i = 0; i < sides; i++) { const p = i / sides * Math.PI * 2, q = (i + 1) / sides * Math.PI * 2, A: V = [Math.sin(p) * r, 0, Math.cos(p) * r], B: V = [Math.sin(q) * r, 0, Math.cos(q) * r], C: V = [Math.sin(q) * r2, long, Math.cos(q) * r2], D: V = [Math.sin(p) * r2, long, Math.cos(p) * r2]; this.plate(skin, r2 > 0.0001 ? [A, B, C, D] : [A, B, C], tint, p => [p[0] * 1.6 + p[2] * 1.6, p[1] * 1.6]) }
    if (ends) { const ring = (k: number, y: number, back: boolean): V[] => { const out = Array.from({ length: sides }, (_, i): V => { const p = i / sides * Math.PI * 2; return [Math.sin(p) * k, y, Math.cos(p) * k] }); return back ? out.reverse() : out }; if (r2 > 0.002) this.plate(skin, ring(r2, long, false), tint, p => [p[0], p[2]]); this.plate(skin, ring(r, 0, true), tint, p => [p[0], p[2]]) }
    this.base.copy(was); return this
  }
  /** Twenty sides, or eighty, and not one more */
  ball(skin: S, r: V, at: V, tint = '#ffffff', detail = 0, turn: V = [0, 0, 0]) {
    const to = this.pile(skin), shape = new IcosahedronGeometry(1, detail), p = shape.getAttribute('position'), m = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...r)), c = [new Vector3(), new Vector3(), new Vector3()]; this.colour.set(tint)
    for (let i = 0; i < p.count; i += 3) { const first = to.pos.length / 3; c.forEach((v, k) => v.fromBufferAttribute(p, i + k).applyMatrix4(m)); this.n.copy(c[1]).sub(c[0]).cross(new Vector3().subVectors(c[2], c[0])).normalize().transformDirection(this.base); for (const v of c) this.put(to, v.x, v.y, v.z, v.x * 2 + v.z, v.y * 2); to.index.push(first, first + 1, first + 2) }
    shape.dispose(); return this
  }
  /** A bit of wire, in straight lengths */
  wire(points: readonly V[], r: number, tint: string, sides = 3) { for (let i = 1; i < points.length; i++) this.rod('flat' as S, points[i - 1], points[i], r, tint, sides, r, false); return this }
  notice(id: Notice, at: V, wide: number, tall: number, yaw = 0, lit = false, tint = '#ffffff', roll = 0) { const was = this.base.clone(); this.tip([0, yaw, 0], at); if (roll) this.tip([0, 0, roll]); this.sheet((lit ? 'sign' : 'notice') as S, [-wide / 2, -tall / 2, 0], [wide, 0, 0], [0, tall, 0], tint, noticeAt(id), 0.5); this.base.copy(was); return this }
  build() {
    return [...this.piles].map(([skin, p]) => { const shape = new BufferGeometry(); for (const [name, data, n] of [['position', p.pos, 3], ['normal', p.nor, 3], ['uv', p.uv, 2], ['color', p.tint, 3], ['aBlink', p.blink, 2]] as const) if (name !== 'aBlink' || GLOWS.has(skin as Skin)) shape.setAttribute(name, new BufferAttribute(Float32Array.from(data), n)); shape.setIndex(p.index); return { skin, shape } })
  }
}

// ---- The building --------------------------------------------------------------------------------
const FINE = 0.55, /** The wings are four times the size and nowhere near as busy */ COARSE = 0.75, inWing = (r: Room) => WING_ROOMS.includes(r)
/** How far up the big room he papered: as high as the gallery */
const LOFT_RAIL = 3.7
function building(c: Cutter) {
  c.stand(0, 0, 0)
  for (const r of ROOMS) {
    c.sheet(r.floor, [r.x0, 0, r.z1], [r.x1 - r.x0, 0, 0], [0, 0, r.z0 - r.z1], r.paint ?? (r.floor === 'block' ? '#8c867e' : '#ffffff'), undefined, inWing(r) ? COARSE : FINE, [r.x0, -r.z1]); c.sheet(r.over ?? 'tiles', [r.x0, r.h, r.z0], [r.x1 - r.x0, 0, 0], [0, 0, r.z1 - r.z0], r.id === 'hall' ? '#544e54' : r.was ? '#6c6662' : r.over ? '#8a8680' : '#b8b2c0', undefined, r.was ? 1.4 : inWing(r) ? 1.3 : 0.8, [r.x0, r.z0])
  }
  // Both sides of every wall, as far up as the ceiling on that side. Two colours, and a stripe where they meet.
  const face = (p: typeof PANELS[number], side: 1 | -1, room: Room) => {
    const a = Math.max(p.from, p.on === 'x' ? room.x0 : room.z0), b = Math.min(p.to, p.on === 'x' ? room.x1 : room.z1); let high = Math.min(p.high, room.h); if (b - a < 0.02 || high - p.low < 0.02) return
    const at = p.line + side * WALL / 2, fine = inWing(room) ? COARSE : FINE, strip = (low: number, top: number, skin: Skin, tint: string, out = 0, every = fine) => { low = Math.max(low, p.low); top = Math.min(top, high); if (top - low < 0.005) return; const o = at + side * out; if (p.on === 'x') c.sheet(skin, side > 0 ? [a, low, o] : [b, low, o], [side > 0 ? b - a : a - b, 0, 0], [0, top - low, 0], tint, undefined, every, [side > 0 ? a : -b, low]); else c.sheet(skin, side > 0 ? [o, low, b] : [o, low, a], [0, 0, side > 0 ? a - b : b - a], [0, top - low, 0], tint, undefined, every, [side > 0 ? -b : a, low]) }
    // Over where the false ceiling was: the iron it hung on, and then whatever was behind it, blacker the further up it goes. In the big room that was panelling, and gilt.
    if (room.was) {
      const up = room.was, mid = up + (room.h - up) * 0.5, bare = room.id === 'hall'
      if (bare) { strip(LOFT_RAIL, LOFT_RAIL + 0.12, 'flat', '#3a2226', 0.02); strip(LOFT_RAIL + 0.12, 6.1, 'panel', '#8a6068', 0, 0.9); strip(6.1, 6.24, 'flat', '#7a6030', 0.03); strip(6.24, 7.7, 'block', '#665c62', 0, 1.1); strip(7.7, 9.4, 'block', '#3e383e', 0, 1.3) }
      else { strip(up, up + 0.06, 'flat', '#4c4844', 0.03); strip(up + 0.06, mid, 'block', '#7a7268', 0, 1); strip(mid, 20, 'block', '#524c46', 0, 1.2) }
      high = Math.min(high, bare ? LOFT_RAIL : up); if (high - p.low < 0.02) return
    }
    if (room.wall === 'wall' && inWing(room)) { strip(0, 0.14, 'flat', '#1a120e', 0.012); strip(0.14, 1.02, 'panel', '#b89888'); strip(1.02, 1.1, 'flat', '#3a2418', 0.02); strip(1.1, 9, 'wall', room.tint) }
    else if (room.wall === 'panel' || room.wall === 'laminate' && inWing(room)) { strip(0, 0.12, 'flat', '#1a120e', 0.012); strip(0.12, 9, room.wall, room.tint) }
    else if (room.wall === 'wall') { strip(0, 0.12, 'flat', '#0e0b12', 0.012); strip(0.12, 1.06, 'wall', '#5a5068'); strip(1.06, 1.12, 'flat', '#ff4fa8', 0.006); strip(1.12, 1.16, 'flat', '#1a1228', 0.006); strip(1.16, 1.22, 'flat', '#3fd8d0', 0.006); strip(1.22, 9, 'wall', room.tint) }
    else if (room.wall === 'block') { strip(0, 1.1, 'block', '#6f7a70'); strip(1.1, 9, 'block', room.tint) } else strip(0, 9, room.wall, room.tint)
  }
  for (const p of PANELS) for (const side of [1, -1] as const) for (const room of ROOMS) { const edge = side > 0 ? p.on === 'x' ? room.z0 : room.x0 : p.on === 'x' ? room.z1 : room.x1; if (Math.abs(edge - p.line) < 0.01) face(p, side, room) }
  // The insides of the doorways, and something round each to say it is one
  for (const d of GAPS) {
    const long = WALL + 0.06, tint = '#17131c', put = (at: number, y: number, w: number, h: number) => d.on === 'x' ? c.box('flat', [w, h, long], [at, y, d.line], tint) : c.box('flat', [long, h, w], [d.line, y, at], tint)
    put(d.at - d.half - 0.02, (d.low + d.high) / 2, 0.07, d.high - d.low + 0.06); put(d.at + d.half + 0.02, (d.low + d.high) / 2, 0.07, d.high - d.low + 0.06); put(d.at, d.high + 0.02, d.half * 2 + 0.1, 0.07)
  }
  for (const d of DUCTS) { c.box('flat', [d.x1 - d.x0, 0.42, d.half * 2], [(d.x0 + d.x1) / 2, d.y + 0.21, d.z], '#55505c', [0, 0, 0], '', 0.9); for (let x = d.x0 + 1.2; x < d.x1; x += 2.4) { c.box('flat', [0.05, 0.47, d.half * 2 + 0.05], [x, d.y + 0.21, d.z], '#3c3842'); for (const s of [-1, 1]) c.rod('flat', [x, d.y + 0.4, d.z + s * d.half], [x, ROOMS[0].h, d.z + s * d.half], 0.012, '#24212a', 3, 0.012, false) } }
  // The tiles that nobody has swept up
  const r = dice(44); for (const [x, z] of [[-9.3, -4.5], [2.4, 0.9], [8.7, 3.2], [-5.1, 7.9], [11.2, -8.2]] as const) for (let k = 0; k < 2; k++) c.box('tiles', [0.7 - k * 0.24, 0.03, 0.62 - k * 0.2], [x + 0.4 + (r() - 0.5) * k, 0.03 + k * 0.03, z + 0.5 + (r() - 0.5) * k], '#b8b2c0', [0.03, r() * 6, 0.05])
}

// ---- The machines --------------------------------------------------------------------------------
const W = CABINET.wide, half = CABINET.deep / 2, TALL = CABINET.tall
/** One of them from the side: how far forward, how high */
const PROFILE = [[-half, 0], [0.33, 0], [0.33, 0.74], [half, 0.8], [half, 0.93], [0.16, 1.05], [0, 1.58], [0.34, 1.66], [0.3, TALL], [-half, TALL]] as const
function machine(c: Cutter, m: Cabinet, i: number) {
  c.stand(m.x, m.y ?? 0, m.z, m.yaw); if (m.down) c.tip([m.down > 0 ? -Math.PI / 2 : Math.PI / 2, 0, 0], [0, half, m.down > 0 ? TALL / 2 : -TALL / 2])
  const [paint, trim] = PAINT[m.game], [u0, u1, v0, v1] = sideAt(m.game), x = W / 2, points = PROFILE.map(([z, y]) => [z, y] as const)
  for (const s of [1, -1]) c.plate('machine', (s > 0 ? [...points].reverse() : points).map(([z, y]): V => [s * x, y, z]), '#ffffff', p => [u0 + (u1 - u0) * (s > 0 ? half - p[2] : p[2] + half) / (half * 2), v0 + (v1 - v0) * p[1] / TALL])
  // Up the front of it, a piece at a time
  const strip = (skin: Skin, a: number, b: number, tint: string, at?: Cut, pad = 0, out = 0) => { const [z0, y0] = PROFILE[a], [z1, y1] = PROFILE[b], dz = z1 - z0, dy = y1 - y0, l = Math.hypot(dz, dy), nz = dy / l, ny = -dz / l, k = pad / l; c.sheet(skin, [-x + pad, y0 + dy * k + ny * out, z0 + dz * k + nz * out], [W - pad * 2, 0, 0], [0, dy * (1 - 2 * k), dz * (1 - 2 * k)], tint, at) }
  strip('flat', 1, 2, '#1a181e'); strip('machine', 1, 2, '#ffffff', doorAt(m.game), 0.1, 0.012); strip('flat', 2, 3, '#0c0b0e'); strip('flat', 3, 4, trim); strip('machine', 4, 5, '#ffffff', panelAt(m.game)); strip('flat', 5, 6, '#0a090c'); strip('flat', 6, 7, '#0a090c'); strip('flat', 8, 9, paint); strip('flat', 9, 0, '#24202a')
  // Its picture, and its name in lights
  const kind = m.screen === 10 || m.screen === 11 ? STATIC : m.screen < 13 ? PLAYING : STEADY; c.blink(kind, (i * 0.37) % 1); strip(m.dead ? 'machine' : 'screen', 5, 6, '#ffffff', screenAt(m.screen), 0.055, 0.006)
  c.blink(i % 9 === 4 ? DYING : STEADY, (i * 0.61) % 1); strip(m.dead ? 'machine' : 'screen', 7, 8, m.dead ? '#8a8490' : '#ffffff', marqueeAt(m.game), 0, 0.003); c.blink(STEADY)
  // A stick to hold on to
  const top: V = [-0.17, 1.12, 0.3]; if (i % 7 !== 3) { c.rod('flat', [-0.18, 0.99, 0.29], top, 0.012, '#8a8690', 4, 0.012, false); c.ball('flat', [0.032, 0.032, 0.032], top, ['#d83a2a', '#e8b02a', '#1c1a20'][i % 3]) }
  if (i % 11 === 6) c.notice('brokenOff', [0.02, 1.3, 0.13], 0.42, 0.17, 0, false, '#ffffff', 0.08)
}
const TOYS = ['#d8483a', '#e8b83a', '#4a8ad8', '#58a858', '#c05aa8', '#e8dcc8', '#8a5a34'] as const
/** Something out of a claw machine: a body, a head, two ears, and an expression if anybody ever sewed one on */
function toy(c: Cutter, x: number, y: number, z: number, s: number, r: () => number, up = false) {
  const tint = TOYS[Math.floor(r() * 7)], a = up ? 0 : (r() - 0.5) * 2.6, turn: V = [a, r() * 6, up ? 0 : (r() - 0.5) * 2.4], was: V = [x, y, z], q = new Quaternion().setFromEuler(new Euler(...turn)), at = (p: V): V => { const v = new Vector3(...p).multiplyScalar(s).applyQuaternion(q); return [v.x + was[0], v.y + was[1], v.z + was[2]] }
  c.ball('flat', [0.075 * s, 0.085 * s, 0.065 * s], at([0, 0, 0]), tint, 0, turn).ball('flat', [0.06 * s, 0.055 * s, 0.055 * s], at([0, 0.12, 0.01]), tint, 0, turn); for (const e of [-1, 1]) c.box('flat', [0.03 * s, 0.05 * s, 0.015 * s], at([e * 0.045, 0.175, 0]), tint, turn).box('flat', [0.014 * s, 0.014 * s, 0.01 * s], at([e * 0.022, 0.13, 0.062]), '#0c0a0e', turn)
}
function claws(c: Cutter) {
  const r = dice(777), { half: h, sill, glass, tall } = CLAW
  CLAWS.forEach((m, i) => {
    const paint = ['#b83a64', '#2f7a8a', '#b88a2a', '#6a4ab0'][i]; c.stand(m.x, 0, m.z, m.yaw)
    c.box('flat', [h * 2, sill, h * 2], [0, sill / 2, 0], paint, [0, 0, 0], 't', 0.5).box('flat', [h * 2, tall - glass, h * 2], [0, (tall + glass) / 2, 0], paint, [0, 0, 0], '', 0.5).sheet('flat', [-h + 0.03, sill, h - 0.03], [h * 2 - 0.06, 0, 0], [0, 0, -h * 2 + 0.06], '#1c1824')
    for (const x of [-1, 1]) for (const z of [-1, 1]) c.box('flat', [0.05, glass - sill, 0.05], [x * (h - 0.025), (glass + sill) / 2, z * (h - 0.025)], '#c8c2b4')
    c.sheet('flat', [-h + 0.05, sill, -h + 0.03], [h * 2 - 0.1, 0, 0], [0, glass - sill, 0], '#3a2c50'); c.blink(i === 1 ? DYING : STEADY, i * 0.3).notice('prizes', [0, (tall + glass) / 2, h + 0.008], 0.9, 0.26, 0, true).blink(STEADY); c.notice('posterD', [0, 0.36, h + 0.008], 0.34, 0.5)
    // The way out, and the box for the money
    c.box('flat', [0.34, 0.06, 0.1], [0.2, 0.72, h + 0.03], '#141218').rod('flat', [-0.24, 0.76, h + 0.05], [-0.24, 0.9, h + 0.07], 0.012, '#8a8690', 4).ball('flat', [0.03, 0.03, 0.03], [-0.24, 0.91, h + 0.07], '#d83a2a')
    for (let n = 0; n < 34 * m.full; n++) { const d = Math.sqrt(r()) * 0.38, a = r() * 7; toy(c, Math.cos(a) * d, sill + 0.06 + r() * 0.24 * m.full * (1 - d), Math.sin(a) * d, 0.72 + r() * 0.35, r) }
    // The claw, which has never held on to anything in its life
    const cx = (r() - 0.5) * 0.5, cz = (r() - 0.5) * 0.4, low = 1.42 + r() * 0.14; c.box('flat', [0.9, 0.03, 0.04], [0, glass - 0.03, cz], '#8a8690').box('flat', [0.12, 0.07, 0.12], [cx, glass - 0.06, cz], '#5a5664').rod('flat', [cx, low, cz], [cx, glass - 0.08, cz], 0.008, '#a8a4b0', 4, 0.008, false).rod('flat', [cx, low - 0.06, cz], [cx, low, cz], 0.045, '#b8b4c0', 6)
    for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283 + i, s = Math.sin(a), t = Math.cos(a); c.wire([[cx + s * 0.03, low - 0.05, cz + t * 0.03], [cx + s * 0.11, low - 0.12, cz + t * 0.11], [cx + s * 0.05, low - 0.22, cz + t * 0.05]], 0.011, '#c8c4d0', 4) }
    for (const s of [0, 1, 2, 3]) if (s !== 2) { const a = s * Math.PI / 2; c.sheet('glass', [Math.sin(a) * h - Math.cos(a) * (h - 0.05), sill, Math.cos(a) * h + Math.sin(a) * (h - 0.05)], [Math.cos(a) * (h - 0.05) * 2, 0, -Math.sin(a) * (h - 0.05) * 2], [0, glass - sill, 0], '#9ab8d0') }
  })
  // And the one that is missing: four bolts, four stumps, a dent in the carpet and everything that was in it
  c.stand(PLINTH.x, 0, PLINTH.z); c.box('flat', [PLINTH.half * 2, PLINTH.top, PLINTH.half * 2], [0, PLINTH.top / 2, 0], '#4a4048', [0, 0, 0], 'b', 0.4)
  for (const x of [-1, 1]) for (const z of [-1, 1]) { c.box('flat', [0.09, 0.1 + r() * 0.3, 0.09], [x * 0.5, PLINTH.top + 0.08, z * 0.5], '#7a4a30', [(r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6]); c.rod('flat', [x * 0.62, PLINTH.top, z * 0.62], [x * 0.62, PLINTH.top + 0.05, z * 0.62], 0.03, '#8a8088', 6) }
  c.wire([[0, PLINTH.top, 0], [0.2, PLINTH.top + 0.25, 0.1], [0.5, 0.2, 0.5], [0.95, 0.02, 0.8], [1.7, 0.015, 0.7]], 0.018, '#0e0c10', 4).wire([[-0.1, PLINTH.top, 0.1], [-0.3, PLINTH.top + 0.2, 0.2], [-0.8, 0.02, 0.9], [-1.1, 0.015, 1.5]], 0.012, '#a8602c', 4).wire([[0, PLINTH.top, -0.1], [0.1, PLINTH.top + 0.16, -0.3], [0.3, 0.05, -0.95], [0.1, 0.015, -1.4]], 0.012, '#a8602c', 4)
  for (let i = 0; i < 16; i++) { const a = r() * 7, d = 0.9 + r() * 1.7; toy(c, Math.cos(a) * d, 0.06, Math.sin(a) * d * 0.7, 0.8 + r() * 0.4, r) } for (let i = 0; i < 16; i++) { const a = r() * 7, d = 0.75 + r() * 0.9, s = 0.05 + r() * 0.1; c.plate('glass', [[Math.cos(a) * d, 0.012, Math.sin(a) * d], [Math.cos(a) * d + s, 0.012, Math.sin(a) * d + s * 0.4], [Math.cos(a) * d + s * 0.3, 0.012, Math.sin(a) * d - s]], '#cfe4f0', () => [0, 0]) }
}
function bigToys(c: Cutter) {
  for (const m of RACERS) {
    c.stand(m.x, 0, m.z, m.yaw); c.box('flat', [1.24, 0.95, 0.9], [0, 0.475, -0.55], '#7a1c24', [0, 0, 0], 'b', 0.6).box('flat', [1.24, 0.8, 0.5], [0, 1.35, -0.75], '#7a1c24', [0, 0, 0], '', 0.6).box('flat', [0.98, 0.45, 1.2], [0, 0.25, 0.75], '#1c1a22', [0, 0, 0], '', 0.6).box('flat', [0.7, 0.7, 0.16], [0, 0.82, 1.2], '#8a2028', [-0.16, 0, 0]).box('flat', [0.6, 0.12, 0.6], [0, 0.52, 0.86], '#8a2028')
    c.blink(PLAYING, 0.2).sheet('screen', [-0.42, 1.02, -0.485], [0.84, 0, 0], [0, 0.62, -0.02], '#ffffff', screenAt(4)).blink(STEADY).sheet('screen', [-0.6, 1.72, -0.48], [1.2, 0, 0], [0, 0.24, 0], '#ffffff', marqueeAt(4)); c.box('flat', [1.24, 0.3, 0.3], [0, 1.84, -0.66], '#1c1a22')
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, b = (k + 1) / 8 * 6.283; c.rod('flat', [Math.cos(a) * 0.15, 0.98 + Math.sin(a) * 0.14, 0 - Math.sin(a) * 0.05], [Math.cos(b) * 0.15, 0.98 + Math.sin(b) * 0.14, 0 - Math.sin(b) * 0.05], 0.018, '#0e0d11', 4) } c.rod('flat', [0, 0.92, -0.12], [0, 0.98, 0], 0.03, '#0e0d11', 5)
  }
  PINBALLS.forEach((m, i) => { c.stand(m.x, 0, m.z, m.yaw); const paint = ['#2a5a8a', '#8a3a5a', '#3a6a3a', '#7a5a1c', '#4a3a7a'][i]; for (const x of [-0.26, 0.26]) for (const z of [-0.58, 0.58]) c.rod('flat', [x, 0, z], [x * 0.98, 0.72, z], 0.022, '#8a8690', 4); c.box('flat', [0.62, 0.26, 1.32], [0, 0.84, 0], paint, [0.07, 0, 0], '', 0.6); c.tip([0.07, 0, 0], [0, 0.975, 0]).sheet('notice', [-0.27, 0.002, 0.6], [0.54, 0, 0], [0, 0, -1.1], '#ffffff', noticeAt('playfield')).sheet('glass', [-0.29, 0.03, 0.63], [0.58, 0, 0], [0, 0, -1.2], '#9ab8d0'); c.stand(m.x, 0, m.z, m.yaw).box('flat', [0.66, 0.74, 0.24], [0, 1.35, -0.56], paint, [0, 0, 0], '', 0.6); c.blink(i === 3 ? DYING : STEADY, i * 0.23).sheet('screen', [-0.29, 1.06, -0.435], [0.58, 0, 0], [0, 0.6, 0], i % 2 ? '#ffffff' : '#d0c8e0', screenAt([0, 5, 7, 8, 3][i])).blink(STEADY) })
  const { hx, hz, top } = HOCKEY; c.stand(HOCKEY.x, 0, HOCKEY.z); c.box('flat', [hx * 2 - 0.5, top - 0.2, hz * 2 - 0.4], [0, (top - 0.2) / 2, 0], '#1c2438').box('flat', [hx * 2, 0.2, hz * 2], [0, top - 0.1, 0], '#2a4a8a', [0, 0, 0], 't', 0.6).sheet('notice', [-hx + 0.07, top - 0.02, hz - 0.07], [hx * 2 - 0.14, 0, 0], [0, 0, -hz * 2 + 0.14], '#ffffff', noticeAt('hockey'), 0.5); for (const s of [-1, 1]) { c.box('flat', [hx * 2, 0.07, 0.07], [0, top + 0.02, s * (hz - 0.035)], '#c8c0b0').box('flat', [0.07, 0.07, hz * 2], [s * (hx - 0.035), top + 0.02, 0], '#c8c0b0').rod('flat', [s * 0.7, top - 0.02, s * 0.2], [s * 0.7, top + 0.04, s * 0.2], 0.06, s > 0 ? '#d83a2a' : '#3a78c8', 7) } c.rod('flat', [0.2, top - 0.015, -0.3], [0.2, top, -0.3], 0.045, '#f0a030', 7)
}

// ---- The other rooms -----------------------------------------------------------------------------
const OLD_ROOMS = ROOMS.length - WING_ROOMS.length
function rooms(c: Cutter) {
  const r = dice(515)
  c.stand(0, 0, 0)
  for (const [x, z, hx, hz, bottom, top, tint, yaw] of LUMPS) { c.stand(x, 0, z, yaw ?? 0); const crate = /^#[67]/.test(tint) && hx < 0.95; c.box(crate ? 'laminate' : 'flat', [hx * 2, top - bottom, hz * 2], [0, (top + bottom) / 2, 0], crate ? '#d8c8b0' : tint, [0, 0, 0], bottom ? '' : 'b', 0.6); if (crate) c.box('flat', [hx * 2 + 0.008, 0.06, hz * 2 + 0.008], [0, (top + bottom) / 2, 0], '#a8966c', [0, 0, 0], 'tb') }
  c.stand(0, 0, 0)
  // Cola, change, and the desk
  for (const [x, z, s] of [[-7.9, 9.61, -1], [12.6, -9.61, 1]] as const) { c.blink(s > 0 ? DYING : STEADY, 0.4).notice('vend', [x, 1.02, z], 0.8, 1.6, s > 0 ? 0 : Math.PI, true).blink(STEADY) }
  c.notice('change', [-2.3, 1.3, -9.67], 0.66, 0.24, 0, true).notice('meter', [-2.3, 0.95, -9.67], 0.5, 0.36, 0, true).notice('change', [-4.9, 1.3, 11.31], 0.66, 0.24, 0).notice('meter', [-4.9, 0.95, 11.31], 0.5, 0.36, 0)
  c.notice('tickets', [3.49, 0.7, 13.1], 1.4, 0.36, -Math.PI / 2, true); c.box('flat', [0.9, 0.06, 2.7], [3.9, 1.08, 13.1], '#2a2030'); c.notice('missing', [3.48, 1.32, 13.9], 0.3, 0.3, -Math.PI / 2)
  c.box('flat', [2.6, 0.5, 0.14], [-3.6, 0.7, 15.22], '#8a323c')
  // The front doors: glass, a chain, and boards from the outside
  for (const s of [-1, 1]) { c.box('flat', [1.1, 2.3, 0.06], [s * 0.57, 1.15, 15.31], '#0a0c12').box('flat', [0.07, 2.3, 0.1], [s * 1.1, 1.15, 15.29], '#8a8690').box('flat', [0.06, 2.3, 0.1], [s * 0.05, 1.15, 15.29], '#8a8690'); for (let k = 0; k < 3; k++) c.box('laminate', [1.25, 0.17, 0.03], [s * 0.55, 0.65 + k * 0.62, 15.25], '#c8b8a0', [0, 0, (r() - 0.5) * 0.3]) } c.wire([[-0.2, 1.14, 15.2], [-0.05, 1.02, 15.18], [0.1, 1.03, 15.18], [0.22, 1.15, 15.2]], 0.018, '#6a6670', 4)
  c.notice('name', [0.2, 4.5, 10.32], 6.4, 1.2, Math.PI, true).box('flat', [6.7, 0.12, 0.12], [0.2, 5.16, 10.28], '#2a2030').box('flat', [6.7, 0.12, 0.12], [0.2, 3.84, 10.28], '#2a2030')
  for (const e of EXITS) { c.stand(e.x, e.y, e.z, e.yaw); c.box('flat', [0.62, 0.32, 0.08], [0, 0, 0], '#1a1214').notice('exit', [0, 0, 0.045], 0.54, 0.26, 0, true) } c.stand(0, 0, 0)
  // Notices
  for (const [id, x, y, z, yaw, k] of [['posterA', -6.6, 1.8, -10.33, 0, 1], ['posterB', 6.9, 1.85, -10.33, 0, 1], ['posterC', -13.83, 1.8, -7.4, Math.PI / 2, 1], ['posterA', 13.83, 1.8, 6.2, -Math.PI / 2, 1], ['posterD', 13.83, 1.8, 7.5, -Math.PI / 2, 1], ['posterB', -13.83, 1.8, 8.4, Math.PI / 2, 1], ['posterC', 2.9, 1.7, 10.67, 0, 1], ['posterA', -9, 1.7, 10.33, Math.PI, 1]] as const) c.notice(id, [x, y, z], 0.72 * k, 1.08 * k, yaw, false, '#ffffff', (r() - 0.5) * 0.08)
  c.notice('rules', [-3.6, 1.9, 10.33], 1.3, 0.93, Math.PI).notice('rules', [4.6, 1.9, 15.33], 1.3, 0.93, Math.PI)
  for (const [x, z, yaw] of [[-8.7, -10.33, 0], [8.3, -10.33, 0], [13.83, 2.2, -Math.PI / 2], [20.4, -2.17, Math.PI], [-20, -10.33, 0]] as const) c.notice('staff', [x, 1.6, z], 0.5, 0.25, yaw); c.notice('ladies', [11.6, 1.75, 10.33], 0.42, 0.28, Math.PI).notice('ladies', [6.17 - 0.34, 1.75, 12.5], 0.42, 0.28, -Math.PI / 2)
  // ---- Kevin's seventh
  c.notice('party', [-19, 2.35, -10.33], 3.4, 0.85, 0, false, '#ffffff', -0.05).notice('face', [-23.83, 1.95, -5.2], 1.1, 1.1, Math.PI / 2)
  for (const [i, t] of TABLES.entries()) { c.stand(t.x, 0, t.z); c.box('flat', [1, 0.05, 1.8], [0, 0.715, 0], '#e8e0c8', [0, 0, 0], '', 0.6).box('flat', [0.3, 0.68, 1.2], [0, 0.34, 0], '#3a343c'); for (const s of [-1, 1]) for (const k of [-0.5, 0.5]) { if (r() < 0.25) continue; const x = s * 0.78, over = r() < 0.2; c.stand(t.x + x, 0, t.z + k + (r() - 0.5) * 0.2, r() * 0.6 + (s > 0 ? Math.PI / 2 : -Math.PI / 2)); if (over) c.tip([1.5, 0, 0], [0, 0.16, 0]); const tint = TOYS[Math.floor(r() * 4)]; c.box('flat', [0.34, 0.04, 0.34], [0, 0.4, 0], tint).box('flat', [0.34, 0.36, 0.03], [0, 0.62, -0.16], tint); for (const a of [-1, 1]) for (const b of [-1, 1]) c.rod('flat', [a * 0.15, 0, b * 0.15], [a * 0.13, 0.4, b * 0.13], 0.014, '#8a8690', 3, 0.014, false) }
    c.stand(t.x, 0, t.z); for (let k = 0; k < 4; k++) { const x = k % 2 ? 0.3 : -0.3, z = k < 2 ? -0.5 : 0.5; c.rod('flat', [x, 0.742, z], [x, 0.75, z], 0.11, '#f4ece0', 7); if (r() < 0.7) c.rod('flat', [x * 0.4, 0.74, z + 0.2], [x * 0.4, 0.84, z + 0.2], 0.03, ['#d83a2a', '#3a78c8'][k % 2], 5, 0.038); if (r() < 0.6) c.rod('flat', [x, 0.75, z], [x + (r() - 0.5) * 0.06, 0.95, z], 0.07, TOYS[Math.floor(r() * 5)], 6, 0.0) }
    if (!i) { c.box('flat', [0.44, 0.18, 0.44], [0, 0.83, 0], '#f0d8dc').sheet('notice', [-0.22, 0.922, 0.22], [0.44, 0, 0], [0, 0, -0.44], '#ffffff', noticeAt('cake')); for (let k = 0; k < 7; k++) c.rod('flat', [-0.15 + k * 0.05, 0.92, 0.02 * (k % 2)], [-0.15 + k * 0.05, 1.01, 0.02 * (k % 2)], 0.007, TOYS[k % 5], 3); c.box('flat', [0.16, 0.2, 0.2], [0.18, 0.84, 0.16], '#6a2c34') }
  }
  c.stand(0, 0, 0); for (let i = 0; i < 26; i++) { const up = r() < 0.55, x = -23.4 + r() * 8.8, z = -10 + r() * 9.4, y = up ? 4.58 : 0.12, tint = TOYS[Math.floor(r() * 6)]; c.ball('flat', [0.14, 0.17, 0.14], [x, y, z], tint, 1); c.wire(up ? [[x, y - 0.17, z], [x + 0.03, y - 1.1, z + 0.03], [x - 0.02, y - 2.2, z]] : [[x, 0.02, z + 0.12], [x + 0.3, 0.01, z + 0.3]], 0.004, '#e8e0d0') } for (let i = 0; i < 9; i++) { const a = i / 9, b = (i + 1) / 9, z = -5.2; for (const [x, k] of [[a, 0], [b, 1]] as const) void x, void k; const drop = (t: number) => 4.1 - Math.sin(t * Math.PI) * 0.7; c.rod('flat', [-23.8 + a * 9.6, drop(a), z], [-23.8 + b * 9.6, drop(b), z], 0.02, ['#d83a2a', '#e8b83a', '#4a8ad8'][i % 3], 4) }
  // ---- The deep end
  { const { x0, x1, z0, z1, wall, balls } = PIT, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2
    c.box('flat', [x1 - x0, wall, 0.24], [mx, wall / 2, z0], '#3a78c8', [0, 0, 0], 'b', 0.6).box('flat', [0.24, wall, z1 - z0], [x1, wall / 2, mz], '#d8483a', [0, 0, 0], 'b', 0.6).box('flat', [x1 - x0, wall, 0.24], [mx, wall / 2, z1 + 0.1], '#e8b83a', [0, 0, 0], 'b', 0.6); c.sheet('ballpit', [x0 - 0.2, balls, z1], [x1 - x0 + 0.2, 0, 0], [0, 0, z0 - z1], '#ffffff', undefined, 0.6)
    for (let i = 0; i < 150; i++) { const out = i > 118, x = out ? x1 + 0.3 + r() * 2.2 : x0 + r() * (x1 - x0 - 0.2), z = out ? z0 - 1.6 + r() * 8 : z0 + 0.2 + r() * (z1 - z0 - 0.3); c.ball('flat', [0.055, 0.055, 0.055], [x, out ? 0.055 : balls + 0.015, z], ['#c43a3a', '#d8a02c', '#3a78c8', '#3f9e4a', '#b4458e'][i % 5], 0, [i, i * 2, 0]) }
    // An arm. It is only a shop dummy's. Probably.
    c.rod('flat', [-19.4, balls - 0.1, 7.6], [-19.3, balls + 0.34, 7.5], 0.05, '#c8a890', 6, 0.04).ball('flat', [0.05, 0.07, 0.03], [-19.28, balls + 0.4, 7.48], '#c8a890'); for (let k = 0; k < 4; k++) c.rod('flat', [-19.31 + k * 0.02, balls + 0.44, 7.48], [-19.32 + k * 0.026, balls + 0.53, 7.46 + k * 0.006], 0.009, '#c8a890', 3)
    for (const d of FRAME_DECKS) { c.box('flat', [d.x1 - d.x0, 0.12, d.z1 - d.z0], [(d.x0 + d.x1) / 2, d.y - 0.06, (d.z0 + d.z1) / 2], '#4a8a58', [0, 0, 0], '', 0.7); for (const x of [d.x0 + 0.08, d.x1 - 0.08]) for (const z of [d.z0 + 0.08, d.z1 - 0.08]) c.rod('flat', [x, 0, z], [x, 5.2, z], 0.07, '#e8b83a', 6, 0.07, false); for (const z of [d.z0 + 0.08, d.z1 - 0.08]) for (let k = 0; k < 9; k++) { const x = d.x0 + 0.1 + (d.x1 - d.x0 - 0.2) * k / 8; if (z > d.z0 + 1) c.rod('flat', [x, d.y, z], [x, d.y + 1.1, z], 0.008, '#1c1a20', 3, 0.008, false) } }
  }
  // ---- Skee-ball
  for (let i = 0; i < LANES.count; i++) { const x = LANES.from + i * LANES.wide; c.stand(x, 0, 0); c.box('laminate', [0.84, 0.5, 2.35], [0, 0.25, 13.075], '#ffffff', [0, 0, 0], 'b', 0.7).sheet('laminate', [-0.34, 0.51, 14.25], [0, 0, -2.35], [0.68, 0, 0], '#e8c890', undefined, 0.7); for (const s of [-1, 1]) c.box('flat', [0.08, 0.16, 2.35], [s * 0.38, 0.56, 13.075], '#a83a3a'); c.sheet('flat', [0.34, 0.51, 14], [-0.68, 0, 0], [0, 0.24, 0.34], '#c8a878').box('flat', [0.9, 1.9, 0.9], [0, 0.95, 14.75], '#2a2436', [0, 0, 0], 'bZ', 0.7); c.blink(i === 2 || i === 5 ? DYING : STEADY, i * 0.19); c.notice('skee', [0, 1.16, 14.292], 0.8, 1.15, Math.PI, i !== 3 && i !== 6).blink(STEADY); if (i % 3 !== 1) for (let k = 0; k < 3; k++) c.ball('flat', [0.045, 0.045, 0.045], [-0.2 + k * 0.1, 0.555, 12.05], '#8a5a34', 0) }
  c.stand(0, 0, 0)
  // ---- Prizes: nothing under four hundred tickets
  c.box('flat', [0.84, 0.08, 3.4], [14, 1.04, -5.2], '#e8d8f0', [0, 0, 0], '', 0.6); c.sheet('sign', [13.84, 2.52, -6.2], [0, 0, 2], [0, 0.5, 0], '#ffffff', noticeAt('prizes'))
  for (const [k, s] of SHELVES.entries()) for (let y = 0; y < 5; y++) { c.box('flat', [s.hx * 2, 0.04, s.hz * 2], [s.x, 0.2 + y * 0.48, s.z], '#c8b8d8'); const along = Math.max(s.hx, s.hz), n = Math.round(along * 5); for (let i = 0; i < n; i++) if (r() < 0.62) { const t = (i + 0.5) / n * 2 - 1; toy(c, s.x + (k ? t * along : -0.04), 0.31 + y * 0.48, s.z + (k ? -0.04 : t * along), 1 + r() * 0.5, r, true) } } c.box('flat', [0.03, 2.2, 4.4], [22.86, 1.1, -7.6], '#4a3a5a').box('flat', [4, 2.2, 0.03], [17.8, 1.1, -2.2], '#4a3a5a')
  // The one everybody wanted, still up on the wall
  { const t: V = [18.6, 1.9, -10.1]; c.ball('flat', [0.42, 0.5, 0.3], t, '#e8a8c0', 1).ball('flat', [0.34, 0.32, 0.28], [t[0], t[1] + 0.62, t[2] + 0.05], '#e8a8c0', 1); for (const s of [-1, 1]) c.box('flat', [0.13, 0.5, 0.07], [t[0] + s * 0.17, t[1] + 1.02, t[2]], '#e8a8c0', [0, 0, -s * 0.16]).box('flat', [0.06, 0.06, 0.03], [t[0] + s * 0.12, t[1] + 0.68, t[2] + 0.33], '#0c0a0e').ball('flat', [0.13, 0.26, 0.13], [t[0] + s * 0.3, t[1] - 0.5, t[2] + 0.2], '#e8a8c0', 0, [0.6, 0, s * 0.3]) }
  // ---- The workshop
  c.box('flat', [4.9, 0.05, 0.9], [18.4, 0.92, 9.75], '#7a6a50').box('flat', [0.8, 0.05, 3.3], [22.45, 0.92, 6.9], '#7a6a50'); for (let i = 0; i < 22; i++) { const x = 16.3 + r() * 4.2, z = 9.5 + r() * 0.4; if (i % 3) c.box('flat', [0.04 + r() * 0.16, 0.03 + r() * 0.1, 0.04 + r() * 0.12], [x, 0.98, z], ['#6a6670', '#8a4a2c', '#3a4a3a', '#a89a50'][i % 4], [0, r() * 6, 0]); else c.rod('flat', [x, 0.96, z], [x + 0.2 * (r() - 0.5), 0.965, z + 0.16], 0.012, '#a8a4b0', 4) }
  for (const [x, yaw] of [[17, 0.2], [19.8, -0.3]] as const) { c.stand(x, 0.95, 9.9, yaw + Math.PI); c.box('flat', [0.5, 0.42, 0.4], [0, 0.22, 0], '#1c1a20'); c.blink(STATIC, x).sheet('screen', [-0.2, 0.07, 0.205], [0.4, 0, 0], [0, 0.31, 0], '#ffffff', screenAt(x < 18 ? 11 : 10)).blink(STEADY) } c.stand(0, 0, 0)
  // Four spare arms on hooks. There were six.
  for (let i = 0; i < 6; i++) { const z = 5.6 + i * 0.5, x = 22.75; c.rod('flat', [x + 0.1, 2.25, z], [x - 0.12, 2.25, z], 0.014, '#8a8690', 4); if (i === 1 || i === 4) continue; c.rod('flat', [x - 0.08, 2.24, z], [x - 0.1, 1.78, z + 0.02], 0.03, '#8a5438', 5).ball('flat', [0.045, 0.045, 0.045], [x - 0.1, 1.76, z + 0.02], '#6a6670').rod('flat', [x - 0.1, 1.74, z + 0.02], [x - 0.13, 1.36, z - 0.02], 0.024, '#7a4a30', 5); for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283; c.wire([[x - 0.13, 1.36, z - 0.02], [x - 0.13 + Math.sin(a) * 0.07, 1.28, z - 0.02 + Math.cos(a) * 0.07], [x - 0.13 + Math.sin(a) * 0.03, 1.18, z - 0.02 + Math.cos(a) * 0.03]], 0.009, '#a8a4b0', 4) } }
  for (let i = 0; i < 9; i++) { const x = 15 + r() * 6.5, z = -0.4 + r() * 8.6; c.wire([[x, 0.014, z], [x + (r() - 0.5) * 1.2, 0.014, z + (r() - 0.5) * 1.2], [x + (r() - 0.5) * 1.8, 0.014, z + (r() - 0.5) * 1.8]], 0.014, ['#a8602c', '#0e0c10', '#5a2418'][i % 3], 4) } for (let i = 0; i < 40; i++) c.box('flat', [0.02 + r() * 0.07, 0.015 + r() * 0.03, 0.02 + r() * 0.07], [15 + r() * 7, 0.02, -1 + r() * 10], ['#8a4a2c', '#6a6670', '#4a3a34'][i % 3], [0, r() * 6, 0])
  // ---- Toilets
  for (const x of [12.9, 11.5]) c.box('flat', [0.4, 0.42, 0.16], [x, 0.64, 15.22], '#c8d2ca').rod('flat', [x, 0.44, 14.95], [x, 0.47, 14.95], 0.2, '#e0e8e0', 8); c.box('flat', [2.2, 0.9, 0.02], [8.2, 1.65, 15.33], '#3a4a50'); c.plate('flat', [[8.4, 1.4, 15.31], [8, 1.7, 15.31], [8.6, 2, 15.31]], '#141c20', p => [p[0], p[1]]); for (const x of [7.6, 8.8]) c.box('flat', [0.44, 0.03, 0.34], [x, 0.885, 15.12], '#5a665e').rod('flat', [x, 0.88, 15.3], [x, 1.02, 15.24], 0.018, '#a8a4b0', 4)
  // ---- Along the passage, and everywhere
  c.stand(0, 0, 0); for (const z of [-13.7, -13.4]) c.rod('flat', [-23.8, 2.5, z], [22.8, 2.5, z], 0.055, z < -13.5 ? '#7a4a30' : '#55606a', 6, 0.055, false)
  for (let i = 0; i < 150; i++) { const room = ROOMS[i % 3 ? 0 : i % OLD_ROOMS], x = room.x0 + 0.4 + r() * (room.x1 - room.x0 - 0.8), z = room.z0 + 0.4 + r() * (room.z1 - room.z0 - 0.8), k = i % 5, y = r() * 6; c.stand(x, 0, z, y); if (k < 2) c.sheet('flat', [0, 0.008, 0], [0.05, 0, 0], [0, 0, -0.11 - r() * 0.5], ['#e8b83a', '#d86a8a'][k]); else if (k === 2) c.rod('flat', [0, 0.034, 0], [0.12, 0.034, 0], 0.033, ['#a8241c', '#8a8690', '#2a6a8a'][i % 3], 6); else if (k === 3) c.rod('flat', [0, 0.008, 0], [0, 0.012, 0], 0.013, '#b8a05a', 6); else c.box('flat', [0.1, 0.09, 0.1], [0, 0.045, 0], '#e8e0d0', [0, 0, 0.1]) } c.stand(0, 0, 0)
}

// ---- Somebody who is on his break ----------------------------------------------------------------
const BONE = '#d8ccaa', OLD = '#b8a884'
/** In his own space: sitting down with his back to the wall, looking along +z. Where the lit end of it is comes back to whoever asked. */
export const EMBER: V = [0.265, 0.93, 0.475]
export function skeleton(c: Cutter) {
  const bone = (a: V, b: V, r: number, tint = BONE) => c.rod('flat', a, b, r, tint, 5, r * 0.8, false).ball('flat', [r * 1.5, r * 1.35, r * 1.5], a, tint).ball('flat', [r * 1.35, r * 1.2, r * 1.35], b, tint)
  // Pelvis, spine, and ribs with nothing behind them
  c.box('flat', [0.25, 0.1, 0.12], [0, 0.09, 0], OLD, [0.2, 0, 0]).box('flat', [0.09, 0.13, 0.05], [-0.1, 0.14, 0], BONE, [0, 0, 0.4]).box('flat', [0.09, 0.13, 0.05], [0.1, 0.14, 0], BONE, [0, 0, -0.4])
  for (let i = 0; i < 9; i++) c.box('flat', [0.05, 0.036, 0.055], [0.004 * i, 0.17 + i * 0.05, -0.02 - Math.sin(i / 9 * 3) * 0.03], i % 2 ? OLD : BONE)
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { if (i === 4 && s > 0) continue; const y = 0.56 - i * 0.048, w = [0.1, 0.135, 0.15, 0.155, 0.145, 0.12][i]; c.wire([[s * 0.02, y, -0.05], [s * w, y - 0.012, -0.02], [s * w * 0.98, y - 0.035, 0.06], [s * 0.03, y - 0.05, 0.105]], 0.0115, i % 2 ? OLD : BONE, 4) } c.box('flat', [0.045, 0.2, 0.018], [0, 0.42, 0.108], BONE, [0.06, 0, 0])
  for (const s of [-1, 1]) { bone([s * 0.02, 0.6, 0.02], [s * 0.19, 0.6, -0.02], 0.014); c.box('flat', [0.1, 0.13, 0.016], [s * 0.12, 0.52, -0.075], OLD, [0, 0, s * 0.2]) }
  // Head on one side. He has been here a while.
  const was = c; was.rod('flat', [0.03, 0.62, -0.02], [0.045, 0.7, 0], 0.02, BONE, 5); const h: V = [0.06, 0.8, 0.02], turn: V = [-0.06, 0.12, -0.14]
  c.ball('flat', [0.1, 0.105, 0.118], h, BONE, 1, turn).box('flat', [0.115, 0.08, 0.07], [h[0] - 0.01, h[1] - 0.075, h[2] + 0.075], BONE, turn).box('flat', [0.098, 0.028, 0.075], [h[0] - 0.022, h[1] - 0.142, h[2] + 0.062], OLD, [0.18, 0.12, -0.14])
  for (const s of [-1, 1]) c.box('flat', [0.044, 0.04, 0.03], [h[0] + s * 0.041, h[1] - 0.018 - s * 0.006, h[2] + 0.106], '#0a0708', turn); c.box('flat', [0.018, 0.026, 0.02], [h[0] - 0.006, h[1] - 0.057, h[2] + 0.112], '#0a0708', turn); for (let k = 0; k < 6; k++) c.box('flat', [0.011, 0.018, 0.01], [h[0] - 0.045 + k * 0.0145, h[1] - 0.116 - k * 0.002, h[2] + 0.108], '#e8e0c4', turn)
  // One leg out, one knee up, and his arm across it
  bone([-0.09, 0.09, 0.03], [-0.14, 0.09, 0.47], 0.026); bone([-0.14, 0.08, 0.5], [-0.17, 0.06, 0.9], 0.021); c.box('flat', [0.07, 0.17, 0.05], [-0.175, 0.1, 0.94], OLD, [0.3, 0, 0.1]).box('flat', [0.06, 0.07, 0.04], [-0.18, 0.19, 0.965], BONE, [0.4, 0, 0.1]); bone([0.09, 0.1, 0.03], [0.17, 0.5, 0.27], 0.026); bone([0.17, 0.49, 0.3], [0.165, 0.06, 0.42], 0.021); c.box('flat', [0.07, 0.05, 0.19], [0.165, 0.03, 0.48], OLD)
  bone([-0.2, 0.59, -0.02], [-0.27, 0.32, 0.03], 0.019); bone([-0.27, 0.31, 0.04], [-0.24, 0.07, 0.17], 0.015); c.box('flat', [0.055, 0.016, 0.07], [-0.24, 0.03, 0.21], BONE); for (let k = 0; k < 4; k++) c.rod('flat', [-0.262 + k * 0.016, 0.024, 0.24], [-0.268 + k * 0.021, 0.012, 0.315], 0.007, BONE, 3)
  bone([0.2, 0.59, -0.02], [0.3, 0.48, 0.19], 0.019); bone([0.3, 0.49, 0.21], [0.24, 0.72, 0.38], 0.015); c.box('flat', [0.05, 0.06, 0.02], [0.24, 0.77, 0.4], BONE, [0.5, 0, 0.1]); for (let k = 0; k < 4; k++) c.wire([[0.222 + k * 0.014, 0.79, 0.415], [0.222 + k * 0.016, 0.85 + (k < 2 ? 0.03 : -0.01), 0.43 + (k < 2 ? 0.01 : 0.03)], [0.225 + k * 0.016, k < 2 ? 0.93 : 0.82, k < 2 ? 0.45 : 0.45]], 0.0068, BONE, 3)
  // It has been lit since 1987
  c.rod('flat', [0.236, 0.905, 0.42], [EMBER[0], EMBER[1], EMBER[2]], 0.0075, '#f0e8d8', 5).rod('flat', [0.226, 0.897, 0.402], [0.236, 0.905, 0.42], 0.0078, '#c88a4a', 5)
  // His cap, his badge, what he has got through so far, and something to drink
  c.rod('flat', [-0.5, 0, 0.1], [-0.5, 0.025, 0.1], 0.08, '#8a8690', 8, 0.095); for (let i = 0; i < 13; i++) { const a = i * 2.4, d = i < 7 ? 0.05 : 0.1 + i * 0.012; c.rod('flat', [-0.5 + Math.cos(a) * d, i < 7 ? 0.03 : 0.008, 0.1 + Math.sin(a) * d], [-0.5 + Math.cos(a) * d + 0.024, i < 7 ? 0.046 : 0.008, 0.1 + Math.sin(a) * d + 0.014], 0.007, i % 3 ? '#e8dcc0' : '#c88a4a', 4) } c.rod('flat', [0.48, 0, 0.12], [0.48, 0.12, 0.12], 0.035, '#a8241c', 7).box('flat', [0.06, 0.09, 0.025], [-0.36, 0.013, 0.36], '#d8d0c0', [-1.57, 0, 0.5]).box('flat', [0.06, 0.03, 0.027], [-0.352, 0.014, 0.33], '#a8241c', [-1.57, 0, 0.5]); c.box('flat', [0.05, 0.028, 0.006], [-0.075, 0.5, 0.115], '#c8b878')
}

/** Folded out of one sheet of greaseproof, and still on straight, more or less */
export function paperHat(c: Cutter) {
  const [x, y, z]: V = [0.05, 0.875, 0.015], CREAM = '#e4dcc4', turn = -0.14, half = 0.135, wide = 0.082
  const at = (a: number, b: number, d: number): V => [x + a * Math.cos(turn) - b * Math.sin(turn), y + a * Math.sin(turn) + b * Math.cos(turn), z + d]
  for (const s of [-1, 1]) for (const k of [-1, 1]) { const ring: V[] = [at(s * wide, 0, 0), at(s * wide * 0.55, 0, k * half), at(0, 0.1, k * half * 0.8), at(0, 0.125, 0)]; c.plate('flat', ring, CREAM, () => [0, 0]); c.plate('flat', [...ring].reverse(), '#bdb397', () => [0, 0]) }
  for (const s of [-1, 1]) for (const k of [-1, 1]) { const band: V[] = [at(s * wide * 1.03, 0.006, 0), at(s * wide * 0.58, 0.006, k * half * 1.02), at(s * wide * 0.54, 0.03, k * half * 1.01), at(s * wide * 0.96, 0.03, 0)]; c.plate('flat', band, '#b2281c', () => [0, 0]); c.plate('flat', [...band].reverse(), '#b2281c', () => [0, 0]) }
}

/** Where a lit end is, in the arcade's own numbers */
export const emberAt = (): V => { const s = Math.sin(NOOK.yaw), k = Math.cos(NOOK.yaw); return [NOOK.x + EMBER[0] * k + EMBER[2] * s, EMBER[1], NOOK.z - EMBER[0] * s + EMBER[2] * k] }
/** What a flex comes down out of: the ceiling, or the underneath of whatever is in the way of it */
const over = (x: number, y: number, z: number) => [...BLOCKS, ...LOFT_BLOCKS].reduce((low, b) => !b.yaw && b.bottom > y && Math.abs(x - b.x) < b.hx && Math.abs(z - b.z) < b.hz ? Math.min(low, b.bottom) : low, ROOMS.find(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)?.h ?? 3)
/** Bulbs and tubes, as bright as they get. One piece for each lamp, in order, so the failing ones can fail. */
function lamps(c: Cutter) {
  ARCADE_LAMPS.forEach((l, i) => {
    const x = l.x - ARCADE.x, z = l.z - ARCADE.z; if (l.kind === 'exit' || l.kind === 'sign') return; c.stand(x, l.y, z, l.yaw ?? 0).blink(l.flicker ? DYING : STEADY, l.flicker ? -(i + 1) : 0)
    const at = noticeAt('clear'); if (l.kind === 'tube') { for (const s of Math.abs(Math.abs(x) - 13.7) < 0.1 || Math.abs(Math.abs(z) - 10.2) < 0.1 ? [0] : [-0.05, 0.05]) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.78, b = a + Math.PI / 2, q = 0.022; c.sheet('sign', [s + Math.sin(a) * q, Math.cos(a) * q, -0.75], [0, 0, 1.5], [Math.sin(b) * q - Math.sin(a) * q, Math.cos(b) * q - Math.cos(a) * q, 0], l.colour, at) } c.blink(STEADY).box('flat', [0.16, 0.05, 1.6], [0, 0.07, 0], '#3a3640'); const top = over(x, l.y, z) - l.y; if (top > 0.2 && Math.abs(Math.abs(x) - 13.7) > 0.1 && Math.abs(Math.abs(z) - 10.2) > 0.1) for (const e of [-0.6, 0.6]) c.rod('flat', [0, 0.09, e], [0, top, e], 0.01, '#141218', 3, 0.01, false) }
    else { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, b = a + Math.PI / 2, q = 0.05; c.sheet('sign', [Math.sin(a) * q, -0.06, Math.cos(a) * q], [Math.sin(b) * q - Math.sin(a) * q, 0, Math.cos(b) * q - Math.cos(a) * q], [0, 0.12, 0], l.colour, at) } c.sheet('sign', [-0.05, -0.06, -0.05], [0.1, 0, 0], [0, 0, 0.1], l.colour, at).blink(STEADY).rod('flat', [0, 0.06, 0], [0, over(x, l.y, z) - l.y, 0], 0.012, '#141218', 4, 0.012, false).rod('flat', [0, 0.05, 0], [0, 0.11, 0], 0.16, '#3a4a3c', 8, 0.05) }
  }); c.blink(STEADY)
}

export interface Part { skin: Skin; /** Which of ROOMS it is in. Nothing is drawn for a room nobody can see into. */ room: number; shape: BufferGeometry }
/** Cuts a pile of pieces up by which room each of them is in, going by the middle of it and the side it is seen from */
function byRoom({ skin, shape }: { skin: Skin; shape: BufferGeometry }): Part[] {
  const p = shape.getAttribute('position').array, n = shape.getAttribute('normal').array, ix = shape.index!.array, lists: number[][] = ROOMS.map(() => []); let was = 0
  const inside = (i: number, x: number, z: number) => { const r = ROOMS[i]; return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 }
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3], x = (p[a] + p[b] + p[c]) / 3 + n[a] * 0.03, z = (p[a + 2] + p[b + 2] + p[c + 2]) / 3 + n[a + 2] * 0.03
    if (!inside(was, x, z)) { const at = ROOMS.findIndex((_, i) => inside(i, x, z)); if (at >= 0) was = at }
    lists[was].push(ix[t], ix[t + 1], ix[t + 2])
  }
  const to = new Int32Array(shape.getAttribute('position').count)
  return lists.flatMap((list, room) => {
    if (!list.length) return []
    to.fill(-1); const from: number[] = [], index = list.map(v => { if (to[v] < 0) { to[v] = from.length; from.push(v) } return to[v] }), part = new BufferGeometry()
    for (const [name, a] of Object.entries(shape.attributes)) { const size = a.itemSize, out = new Float32Array(from.length * size); from.forEach((v, i) => { for (let k = 0; k < size; k++) out[i * size + k] = a.array[v * size + k] }); part.setAttribute(name, new BufferAttribute(out, size)) }
    part.setIndex(index); return [{ skin, room, shape: part }]
  })
}
let made: Part[] | null = null
/** All of it, in the arcade's own numbers, a room at a time. What takes light comes first, in the order its light was written down. */
export function arcadeParts() {
  if (made) return made
  const c = new Cutter(); building(c); CABINETS.forEach((m, i) => machine(c, m, i)); claws(c); bigToys(c); rooms(c); wings(c); loft(c, ROOMS); machine(c, { ...HOISTED, game: 6, screen: 14, dead: true }, 5); c.stand(NOOK.x, 0, NOOK.z, NOOK.yaw); skeleton(c); lamps(c)
  const parts = c.build().flatMap(byRoom); return made = [...parts.filter(p => !GLOWS.has(p.skin) && p.skin !== 'glass'), ...parts.filter(p => p.skin === 'glass'), ...parts.filter(p => GLOWS.has(p.skin))]
}
export const takesLight = (skin: Skin) => !GLOWS.has(skin) && skin !== 'glass'
/** Changes when anything in here does, so nobody forgets to work the light out again */
export const arcadePrint = () => { let h = 2166136261; const take = (v: number) => { h = Math.imul(h ^ (Math.round(v * 1000) | 0), 16777619) }; for (const { skin, shape } of arcadeParts()) if (takesLight(skin)) { const p = shape.getAttribute('position').array; take(p.length); for (let i = 0; i < p.length; i += 7) take(p[i]) } for (const l of ARCADE_LAMPS) for (const v of [l.x, l.y, l.z, l.power, l.flicker]) take(v); return (h >>> 0).toString(16).padStart(8, '0') }
