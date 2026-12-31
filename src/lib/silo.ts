import { Vector3 } from 'three'
import { arc, box, drum, propBox, solidProps, type Block, type Bore, type Lamp, type Plane, type Prop, type PropKind, type Skin, type Spot } from './blocks'
import { BODY_RADIUS, collideSolids, solidContact, solidFloor, solidGrid, type Solid } from './solids'

/**
 * THE MISSILE SILO. A shaft forty metres deep with a rusting missile stood in it, catwalks round that, and rooms cut into
 * the rock on every side. It is on the same map as the mall and the beach shop, a long way north of both, so a match there
 * starts and ends the same way. Everything in here is measured from the middle of the shaft, at the bottom, and moved
 * into place at the end. Going round is in degrees, from south (+z) towards east (+x).
 */
export const SILO = { x: 0, z: -190, /** Of the shaft, and how thick its wall is */ r: 11, wall: 0.8, top: 41.4, /** Underneath the doors */ doors: 40.2, /** Water at the bottom */ water: 1.62, /** The trench under the missile, where the exhaust went down: how far across, and how far down. Nobody has seen the bottom of it since. */ pit: { r: 5.95, deep: 4.6 } }
/** The catwalks, from the bottom up. The control room is on `e`. */
export const LEVEL = { a: 5, b: 11, c: 17, d: 23, e: 29, f: 35 } as const
/** How far out a catwalk starts */
export const RIM = 8.4
export const MISSILE = { r: 1.5, /** Where its skin has been taken off */ bare: [16.2, 19.6], /** Where it gets narrower, and where it now stops */ neck: 27.2, end: 31.6, thin: 1.1 } as const
/** The gap between the doors overhead: from here to here, going east */
export const GAP = [-2.2, 1.4] as const
/** Which way moonlight is going when it comes through that gap */
export const SILO_BEAM = new Vector3(0.16, -1, 0.1).normalize()
/** The liner is further out again: src/lib/liner.ts */
export const inSilo = (z: number) => z < -110 && z > -300

const D = Math.PI / 180
/** Repeatable, so everybody climbs round the same silo */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** A place so far out from the middle, so far round */
export const round = (deg: number, r: number) => ({ x: Math.sin(deg * D) * r, z: Math.cos(deg * D) * r })
const blocks: Block[] = [], planes: Plane[] = [], bores: Bore[] = [], props: Prop[] = [], solids: Solid[] = []
/** Boxes of air. Nobody can be anywhere that is not in one of these or the shaft, however hard they were thrown. */
export interface Zone { id: string; x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }
export const ZONES: Zone[] = []
const ring = (skin: Skin, tint: string, r0: number, r1: number, from: number, to: number, bottom: number, top: number, faces?: string) => arc(skin, tint, r0, r1, from * D, to * D, bottom, top, faces)
const unseen = (s: Solid) => { solids.push(s) }
/** A box turned to face so far round, in the shaft */
const turned = (skin: Skin, tint: string, deg: number, r: number, hx: number, hz: number, bottom: number, top: number, faces?: string): Block => ({ ...round(deg, r), skin, tint, hx, hz, bottom, top, yaw: deg * D, ...(faces !== undefined && { faces }) })

// ---- The shaft ---------------------------------------------------------------------------------
export interface Hole { at: number; half: number; low: number; high: number }
const door = (at: number, low: number, half = 1, tall = 2.4): Hole => ({ at, half: Math.asin(half / SILO.r) / D, low, high: low + tall })
export const WINDOW: Hole = { at: -7.5, half: 18.5, low: LEVEL.e + 0.95, high: LEVEL.e + 2.5 }
export const HOLES: readonly Hole[] = [door(90, 0, 1.5, 3.6), door(270, 0, 1.5, 3.6), door(180, LEVEL.a), door(270, LEVEL.a), door(0, LEVEL.b), door(180, LEVEL.c), door(90, LEVEL.e), door(270, LEVEL.e), door(20.6, LEVEL.e), WINDOW, door(180, LEVEL.f)]
{
  const cuts = [...new Set([0, SILO.top, 9, 21, ...HOLES.flatMap(h => [h.low, h.high])])].sort((a, b) => a - b), r1 = SILO.r + SILO.wall
  for (let i = 0; i < cuts.length - 1; i++) {
    const low = cuts[i], high = cuts[i + 1], open = HOLES.filter(h => h.low < high && h.high > low).sort((a, b) => a.at - b.at), tint = ['#e6e0d4', '#d9d3c8', '#cfcac0', '#ded8cc'][i % 4]
    if (!open.length) { blocks.push({ ...drum('formwork', tint, 0, 0, r1, low, high), hole: SILO.r, faces: 'i' }); continue }
    open.forEach((h, k) => { const next = open[(k + 1) % open.length], to = next.at - next.half + (k + 1 < open.length ? 0 : 360); blocks.push(ring('formwork', tint, SILO.r, r1, h.at + h.half, to, low, high, 'ie')) })
  }
  // Over and under each opening, a lip of its own
  for (const h of HOLES) { blocks.push(ring('formwork', '#c9c4b8', SILO.r - 0.01, r1, h.at - h.half, h.at + h.half, h.high - 0.02, h.high + 0.1, 'bi')); if (h === WINDOW) blocks.push(ring('formwork', '#c9c4b8', SILO.r - 0.04, r1, h.at - h.half - 0.4, h.at + h.half + 0.4, h.low - 0.12, h.low + 0.01, 'bit')) }
  // What is left of the control room's window: thick, filthy, and still in its frame
  const from = WINDOW.at - WINDOW.half, to = WINDOW.at + WINDOW.half, panes = 5, each = (to - from) / panes
  for (let i = 0; i < panes; i++) {
    const a = from + i * each
    blocks.push(ring('glass', '#ffffff', SILO.r + 0.3, SILO.r + 0.36, a, a + each, WINDOW.low, WINDOW.high, 'i'))
    if (i) blocks.push(ring('army', '#b9b7a4', SILO.r + 0.22, SILO.r + 0.46, a - 0.35, a + 0.35, WINDOW.low, WINDOW.high))
  }
  for (const y of [WINDOW.low, WINDOW.high - 0.09]) blocks.push(ring('army', '#b9b7a4', SILO.r + 0.2, SILO.r + 0.48, from, to, y, y + 0.09))
}
// The doors at the top. Somebody got them this far open and no further.
blocks.push(box('hull', '#a8a49a', -12.2, GAP[0], -12.2, 12.2, SILO.doors, SILO.top, 'b'), box('hull', '#b4aea2', GAP[1], 12.2, -12.2, 12.2, SILO.doors + 0.12, SILO.top, 'b'))
blocks.push(box('hazard', '#ffffff', GAP[0] - 0.02, GAP[0] + 0.05, -11.5, 11.5, SILO.doors - 0.05, SILO.top, 'Xb'), box('hazard', '#ffffff', GAP[1] - 0.05, GAP[1] + 0.02, -11.5, 11.5, SILO.doors + 0.06, SILO.top, 'xb'))
for (const [x, w] of [[-9.2, 0.3], [-5.4, 0.36], [5, 0.36], [8.6, 0.3]]) blocks.push(box('tread', '#c9c2b8', x - w / 2, x + w / 2, -11, 11, SILO.doors - 0.42, SILO.doors + 0.1, 'xXb'))

/** Rails for `solids` only: src/lib/siloKit.ts draws them */
export interface Rail { /** Round the middle at `r`, or straight along `line` */ r?: number; from: number; to: number; line?: [number, number, number, number]; y: number; /** How high it has got by the far end */ y2: number }
export const RAILS: Rail[] = []
const rail = (r: number, from: number, to: number, y: number, y2 = y) => {
  if (to - from < 1) return
  RAILS.push({ r, from, to, y, y2 })
  const parts = y === y2 ? 1 : Math.max(1, Math.round(Math.abs(y2 - y) / 0.6)), each = (to - from) / parts
  // Bars, not panels, so a hand goes through and closes on one
  for (let i = 0; i < parts; i++) for (const h of [0.5, 0.98]) { const at = y + (y2 - y) * (i + 0.5) / parts; unseen(ring('metal', '', r - 0.035, r + 0.035, from + i * each, from + (i + 1) * each, at + h - 0.04 - (parts > 1 ? 0.15 : 0), at + h + 0.03 + (parts > 1 ? 0.15 : 0))) }
}
const straightRail = (x0: number, z0: number, x1: number, z1: number, y: number) => {
  RAILS.push({ line: [x0, z0, x1, z1], from: 0, to: 0, y, y2: y })
  const long = Math.hypot(x1 - x0, z1 - z0)
  for (const h of [0.5, 0.98]) unseen({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: 0.035, hz: long / 2, yaw: Math.atan2(x1 - x0, z1 - z0), bottom: y + h - 0.04, top: y + h + 0.03 })
}

// ---- Stairs, round the inside of the catwalks --------------------------------------------------
export const INNER = 6.5, STEP = 3.25
const LANDING = 10
/** Each starts at the foot of `from` and turns towards `way`. `foot` and `head` are where its landings are. */
export const FLIGHTS = [
  { low: 0.9, high: LEVEL.a, foot: 200, way: 1, steps: 14 }, { low: LEVEL.a, high: LEVEL.b, foot: 120, way: -1, steps: 20 }, { low: LEVEL.b, high: LEVEL.c, foot: 300, way: 1, steps: 20 },
  { low: LEVEL.c, high: LEVEL.d, foot: 150, way: -1, steps: 20 }, { low: LEVEL.d, high: LEVEL.e, foot: 240, way: -1, steps: 20 }, { low: LEVEL.e, high: LEVEL.f, foot: 120, way: -1, steps: 20 },
] as const
/** Where a rim has to be left open, by height */
const openings = new Map<number, [number, number][]>()
const opened = (y: number, a: number, b: number) => { openings.set(y, [...(openings.get(y) ?? []), [Math.min(a, b), Math.max(a, b)]]) }
for (const f of FLIGHTS) {
  const rise = (f.high - f.low) / f.steps, end = f.foot + f.way * STEP * f.steps, sort = (a: number, b: number): [number, number] => [Math.min(a, b), Math.max(a, b)]
  for (let i = 0; i < f.steps - 1; i++) { const a = f.foot + f.way * STEP * i, top = f.low + rise * (i + 1); blocks.push(ring('tread', i % 3 ? '#e2dcd2' : '#cbc4b8', INNER, RIM - 0.05, ...sort(a - f.way * 0.5, a + f.way * STEP), top - 0.07, top, 'tbeio')) }
  // A place to stand at each end
  const foot = sort(f.foot, f.foot - f.way * LANDING), head = sort(end - f.way * STEP, end + f.way * LANDING)
  if (f.low > 1) { blocks.push(ring('tread', '#d8d1c6', INNER, RIM + 0.02, ...foot, f.low - 0.1, f.low)); rail(INNER + 0.04, ...foot, f.low) }
  blocks.push(ring('tread', '#d8d1c6', INNER, RIM + 0.02, ...head, f.high - 0.1, f.high)); rail(INNER + 0.04, ...head, f.high)
  opened(f.low, ...foot); opened(f.high, ...head)
  const [from, to] = sort(f.foot, end - f.way * STEP), [y, y2] = f.way > 0 ? [f.low + 0.15, f.high - 0.15] : [f.high - 0.15, f.low + 0.15]
  rail(INNER + 0.04, from, to, y, y2); rail(RIM - 0.1, f.way > 0 ? from : from + 2, f.way > 0 ? to - 2 : to, y, y2)
  // Closed off where a landing sticks out past the stairs
  for (const [deg, h] of [[f.low > 1 ? f.foot - f.way * LANDING : NaN, f.low], [end + f.way * LANDING, f.high]]) if (!Number.isNaN(deg)) { const a = round(deg, INNER + 0.05), b = round(deg, RIM - 0.05); straightRail(a.x, a.z, b.x, b.z, h) }
}

// ---- Catwalks. None of them goes all the way round any more. -----------------------------------
/** `whole` lengths have rails and somewhere to go. The others are only there to be swung from. */
export const DECKS: { y: number; from: number; to: number; whole: boolean }[] = [
  { y: LEVEL.a, from: 24, to: 316, whole: true }, { y: LEVEL.b, from: -72, to: 72, whole: true }, { y: LEVEL.b, from: 142, to: 198, whole: false }, { y: LEVEL.c, from: -22, to: 202, whole: true }, { y: LEVEL.c, from: 262, to: 286, whole: false },
  { y: LEVEL.d, from: 62, to: 262, whole: true }, { y: LEVEL.d, from: 304, to: 330, whole: false }, { y: LEVEL.e, from: -114, to: 196, whole: true }, { y: LEVEL.f, from: 32, to: 204, whole: true }, { y: LEVEL.f, from: 252, to: 304, whole: false },
]
for (const { y, from, to, whole } of DECKS) {
  const parts = Math.max(1, Math.round((to - from) / 24)), each = (to - from) / parts
  for (let i = 0; i < parts; i++) blocks.push(ring('grate', ['#e8e0d4', '#d2cabf', '#ddd3c4', '#c6bdb0'][(i * 3 + Math.round(y)) % 4], RIM, SILO.r + 0.04, from + i * each, from + (i + 1) * each, y - 0.06, y, 't'))
  // The channel each length sits in
  blocks.push(ring('tread', '#c2bab0', RIM - 0.03, RIM + 0.05, from, to, y - 0.2, y + 0.005)); blocks.push(ring('tread', '#b5ada2', SILO.r - 0.12, SILO.r, from, to, y - 0.2, y - 0.062, 'ibe'))
  for (let i = 0; i <= parts; i++) blocks.push(turned('tread', '#b8b0a6', from + i * each + (i === 0 ? 0.3 : i === parts ? -0.3 : 0), (RIM + SILO.r) / 2, 0.04, (SILO.r - RIM) / 2, y - 0.2, y - 0.061, 'xXb'))
  if (!whole) continue
  let at = from
  const gone = [...(openings.get(y) ?? [])].map(([a, b]): [number, number] => { while (b < from) { a += 360; b += 360 } while (a > to) { a -= 360; b -= 360 } return [a, b] }).sort((a, b) => a[0] - b[0])
  for (const [a, b] of gone) { rail(RIM, at, a - 0.2, y); at = b + 0.2 }
  rail(RIM, at, to, y)
  for (const deg of [from + 0.4, to - 0.4]) { const a = round(deg, RIM + 0.05), b = round(deg, SILO.r - 0.1); straightRail(a.x, a.z, b.x, b.z, y) }
}

// ---- The missile, and what is holding it up ----------------------------------------------------
const { r: FAT, bare, neck, end: STUMP, thin } = MISSILE
{
  const [low, high] = bare, plates = [5.7, 8.4, 11.2, 13.8, low]
  for (let i = 0; i < plates.length - 1; i++) blocks.push(drum('hull', ['#e9e3d6', '#d6cfc0', '#e2dbcc', '#cdc5b6'][i], 0, 0, FAT, plates[i], plates[i + 1]))
  // Tanks, where the plates have been cut away
  blocks.push(drum('army', '#a9a08a', 0, 0, 1.12, low, high))
  for (const y of [low + 0.02, 17.3, 18.5, high - 0.12]) blocks.push({ ...drum('tread', '#cfc6b8', 0, 0, FAT - 0.02, y, y + 0.1), hole: 1.3 })
  for (const [a, b, t] of [[high, 22.2, '#e4dccd'], [22.2, 24.8, '#cfc7b8'], [24.8, neck, '#ddd5c6']] as const) blocks.push(drum('hull', t, 0, 0, FAT, a, b))
  blocks.push(drum('tread', '#b9b1a4', 0, 0, 1.28, neck, neck + 0.35), drum('hull', '#d3cbbb', 0, 0, thin, neck + 0.35, 29.9))
  // Half a skin round the top of it, and nothing inside
  blocks.push(ring('hull', '#c8c0b1', thin - 0.05, thin, 60, 285, 29.9, STUMP), drum('tread', '#a69e92', 0, 0, 0.42, 29.9, 30.9))
  // The ring it stands on, on four legs in the water
  blocks.push({ ...drum('tread', '#c4bcb0', 0, 0, 2.9, LEVEL.a - 0.35, LEVEL.a), hole: 1.25 }, { ...drum('hazard', '#d6d0c4', 0, 0, 2.94, LEVEL.a - 0.42, LEVEL.a - 0.2), hole: 2.88 })
  for (const deg of [42, 138, 222, 318]) { const p = round(deg, 2.35); blocks.push(drum('bunker', '#d4cec2', p.x, p.z, 0.38, -SILO.pit.deep, LEVEL.a - 0.35), drum('tread', '#b8b0a4', p.x, p.z, 0.5, LEVEL.a - 0.6, LEVEL.a - 0.35)) }
  // One block of concrete, all the way up from the bottom of the trench, with a wedge on it: anybody who can swim can climb out on that
  blocks.push(box('bunker', '#b3aea1', -2.5, 2.5, -1.75, 1.75, -SILO.pit.deep, 0, 'xXzZ'))
  // Sheds the blast either way, into the tunnels. Steps to anybody running, a slope to look at.
  for (let i = 0; i < 7; i++) unseen(box('bunker', '', -2.5 + i * 0.34, 2.5 - i * 0.34, -1.75, 1.75, i * 0.3, (i + 1) * 0.3))
}
/** Straight out to the missile from a catwalk */
export const BRIDGES = [{ deg: 62, y: LEVEL.a, from: 2.8, to: RIM }, { deg: 100, y: LEVEL.c, from: 3.4, to: RIM }, { deg: 310, y: LEVEL.e, from: 2.7, to: RIM }] as const
for (const b of BRIDGES) {
  const r = (b.from + b.to) / 2, half = (b.to - b.from) / 2 + 0.03
  blocks.push(turned('grate', '#dcd3c5', b.deg, r, 0.7, half, b.y - 0.06, b.y - 0.002, 't')); for (const s of [-1, 1]) { const off = round(b.deg + 90, s * 0.7), p = round(b.deg, r); blocks.push({ ...turned('tread', '#bab2a7', b.deg, r, 0.04, half, b.y - 0.22, b.y + 0.02), x: p.x + off.x, z: p.z + off.z }); const a = round(b.deg, b.from + 0.1), c = round(b.deg, b.to - 0.05); straightRail(a.x + off.x, a.z + off.z, c.x + off.x, c.z + off.z, b.y) }
}
/** Rings of grating round the missile itself, most of the way */
export const COLLARS = [{ y: LEVEL.c, r0: 1.56, r1: 3.5, from: 40, to: 214 }, { y: LEVEL.e, r0: 1.16, r1: 2.8, from: 226, to: 408 }] as const
for (const c of COLLARS) { blocks.push(ring('grate', '#d8cfc1', c.r0, c.r1, c.from, c.to, c.y - 0.06, c.y, 't'), ring('tread', '#bdb5aa', c.r1 - 0.05, c.r1 + 0.03, c.from, c.to, c.y - 0.2, c.y + 0.005)); const bridge = BRIDGES.find(b => b.y === c.y)!, half = 14; rail(c.r1, c.from, bridge.deg - half, c.y); rail(c.r1, bridge.deg + half, c.to, c.y) }
// Let the bridges on to the catwalks: whatever rail was across the end of one has been cut out
for (let i = solids.length - 1; i >= 0; i--) { const s = solids[i]; if (s.arc && Math.abs(s.hole! + 0.035 - RIM) < 0.01) for (const b of BRIDGES) if (s.bottom > b.y && s.top < b.y + 1.2) cutRail(i, b.deg) }
function cutRail(i: number, deg: number) {
  const s = solids[i], [a, b] = s.arc!, mid = (a + b) / 2, at = deg * D + Math.round((mid - deg * D) / (Math.PI * 2)) * Math.PI * 2, half = 5 * D
  if (at < a || at > b) return
  solids.splice(i, 1, { ...s, arc: [a, at - half] }, { ...s, arc: [at + half, b] })
}
for (const r of [...RAILS]) if (r.r === RIM) for (const b of BRIDGES) if (b.y === r.y) { const at = b.deg + Math.round(((r.from + r.to) / 2 - b.deg) / 360) * 360; if (at > r.from && at < r.to) { RAILS.push({ ...r, from: at + 5 }); r.to = at - 5 } }

/** Off the top of it, hung on a chain, and left hanging */
export const NOSE = { deg: 252, r: 4.9, y: 30.6, tall: 2.5, wide: 0.82 } as const
unseen({ ...round(NOSE.deg, NOSE.r), hx: 0.62, hz: 0.62, round: true, bottom: NOSE.y, top: NOSE.y + 1.5 }); unseen({ ...round(NOSE.deg, NOSE.r), hx: 0.3, hz: 0.3, round: true, bottom: NOSE.y + 1.5, top: NOSE.y + NOSE.tall })
/** What it was lifted off with */
export const WINCH = { x: -0.4, z: -14.6 } as const
unseen({ ...WINCH, hx: 0.85, hz: 0.5, bottom: LEVEL.f, top: LEVEL.f + 1.1 })

// ---- Scaffolding, ladders, and everything hanging down -----------------------------------------
/** Up one side of the missile, from the water. Boards are missing where somebody burned them. */
export const SCAFFOLD = { deg: 226, r: 4.35, hx: 1.5, hz: 0.95, lifts: [0, 2.9, 5.8, 8.6, 11.4, 14.2, 17, 19.8, 22.6], top: 24.2 } as const
/** From its own measurements to the shaft's: `u` along it, `v` away from the missile */
export const onScaffold = (u: number, v: number) => { const c = round(SCAFFOLD.deg, SCAFFOLD.r + v), a = round(SCAFFOLD.deg + 90, u); return { x: c.x + a.x, z: c.z + a.z } }
{
  const { hx, hz, lifts, top, deg } = SCAFFOLD, pole = (u: number, v: number, a: number, b: number) => { const p = onScaffold(u, v); unseen({ ...p, hx: 0.04, hz: 0.04, round: true, bottom: a, top: b }) }
  for (const u of [-hx, 0, hx]) for (const v of [-hz, hz]) pole(u, v, -SILO.pit.deep, top - (u === 0 ? 1 : v > 0 ? 0.3 : 0))
  lifts.forEach((y, i) => { if (!i) return; for (const v of [-hz, hz]) { const p = onScaffold(0, v); unseen({ ...p, hx, hz: 0.035, yaw: deg * D, bottom: y - 0.07, top: y }); if (i % 2) unseen({ ...p, hx, hz: 0.035, yaw: deg * D, bottom: y + 0.95, top: y + 1.02 }) }
    for (let k = 0; k < 5; k++) { if ((i * 7 + k * 3) % 11 < 3) continue; const p = onScaffold(((i + k) % 3 - 1) * 0.12, -hz + 0.2 + k * 0.375); blocks.push({ ...p, skin: 'plank', tint: ['#a59a8a', '#8f8474', '#b5a996'][(i + k) % 3], hx: hx + 0.12, hz: 0.165, yaw: deg * D + ((i * 5 + k) % 4 - 1.5) * 0.008, bottom: y, top: y + 0.045 }) } })
}
/** Straight up, just off the edge of a catwalk, or against the wall */
export const LADDERS = [{ deg: 164, r: 8.22, low: 4.6, high: 12.1 }, { deg: 320, r: 8.22, low: 17.6, high: 30 }, { deg: 34, r: 8.22, low: 16.4, high: 24.4 }, { deg: 208, r: 10.8, low: 28.4, high: 40 }, { deg: 100, r: 10.8, low: 11.4, high: 16.8 }, { deg: 272, r: 8.22, low: 22.2, high: 28.8 }, { deg: 338, r: 10.8, low: 0.2, high: 5.8 }] as const
for (const l of LADDERS) for (let y = l.low; y < l.high; y += 0.36) unseen({ ...round(l.deg, l.r), hx: 0.24, hz: 0.022, yaw: l.deg * D, bottom: y - 0.022, top: y + 0.022 })
/** Thick enough to get a fist round. How far round and out, and where each starts and stops. */
export const LINES = ([[18, 4.6, 33.5, 9.2, 0.055], [24, 5.3, 39.8, 19.4, 0.08], [48, 3.9, 39.8, 6.4, 0.07], [82, 5.6, 28, 7.2, 0.05], [118, 4.4, 39.8, 13.6, 0.08], [140, 5.7, 39.8, 1.9, 0.06], [160, 4.9, 31, 5.6, 0.055], [178, 3.4, 39.8, 20.2, 0.08], [190, 5.9, 24.5, 6.4, 0.05], [262, 4.8, 39.8, 8.8, 0.08], [276, 5.8, 34, 2.4, 0.055], [292, 4.2, 28, 6.1, 0.07], [330, 5.4, 39.8, 12.4, 0.06], [342, 3.7, 27.4, 10.6, 0.05], [354, 6.1, 39.8, 30.6, 0.08], [66, 6.1, 22.4, 12.2, 0.05]] as const).map(([deg, r, high, low, thick]) => ({ deg, r, high, low, thick }))
for (const l of LINES) unseen({ ...round(l.deg, l.r), hx: l.thick, hz: l.thick, round: true, bottom: l.low, top: l.high })
// Pipes up the wall, in bunches, and ducts slung under the catwalks
for (const [deg, r, low, high, skin, tint] of [[36, 0.12, 0, 40, 'rust', '#ffffff'], [38.2, 0.09, 0, 40, 'army', '#b0ad98'], [40.6, 0.15, 0, 29, 'rust', '#d8cfc4'], [126, 0.11, 0, 40, 'army', '#c9b48a'], [128.4, 0.14, 0, 23, 'rust', '#e6ddd2'], [206, 0.1, 11, 40, 'rust', '#cfc4b8'], [301, 0.13, 0, 40, 'army', '#a4a796'], [303.6, 0.1, 0, 40, 'rust', '#ffffff'], [306.4, 0.16, 5, 35, 'army', '#b9a58c']] as const) blocks.push(drum(skin, tint, round(deg, SILO.r - r - 0.03).x, round(deg, SILO.r - r - 0.03).z, r, low, high))
for (const [y, from, to] of [[LEVEL.a, 96, 168], [LEVEL.b, -58, -14], [LEVEL.c, 30, 118], [LEVEL.d, 128, 224], [LEVEL.e, -100, -44], [LEVEL.f, 60, 140]]) { blocks.push(ring('metal', '#b9b4aa', 9.55, 10.35, from, to, y - 0.92, y - 0.36)); for (let d = from + 6; d < to; d += 15) blocks.push(ring('tread', '#b0a89c', 9.51, 10.39, d, d + 0.7, y - 0.96, y - 0.2)) }
blocks.push({ ...turned('metal', '#c4bfb4', 226, 10.42, 0.46, 0.44, LEVEL.a, 22.1), faces: 'xXzb' }); for (const y of [7.6, 10.4, 13.2, 16, 18.8, 21.4]) blocks.push(turned('tread', '#aaa297', 226, 10.42, 0.5, 0.48, y, y + 0.09))

// ---- The pit -----------------------------------------------------------------------------------
/** The trench. Falling forty metres into it is the only good way to fall forty metres. */
const pitRim = Array.from({ length: 48 }, (_, i): [number, number] => { const p = round(i * 7.5, SILO.pit.r); return [p.x, p.z] })
planes.push({ skin: 'bunker', tint: '#b8b4a8', x0: -SILO.r - 0.6, x1: SILO.r + 0.6, z0: -SILO.r - 0.6, z1: SILO.r + 0.6, y: 0, cuts: [pitRim] })
blocks.push({ ...drum('formwork', '#a9a597', 0, 0, SILO.pit.r + 0.3, -SILO.pit.deep, 0), hole: SILO.pit.r, faces: 'i' }, { ...drum('tread', '#b0a79a', 0, 0, SILO.pit.r + 0.16, -0.02, 0.05), hole: SILO.pit.r - 0.03 })
planes.push({ skin: 'bunker', tint: '#8f8b7e', x0: -SILO.pit.r, x1: SILO.pit.r, z0: -SILO.pit.r, z1: SILO.pit.r, y: -SILO.pit.deep, outline: pitRim })
/** Gratings over the drains, either side of the trench the exhaust went down */
export const LEDGES = [{ from: 112, to: 232, r: 6.2, stairs: [105, 98.5, 239, 245.5] }, { from: 298, to: 346, r: 7.4, stairs: [291.5, 285] }] as const
for (const { from, to, r, stairs } of LEDGES) {
  const parts = Math.round((to - from) / 24), each = (to - from) / parts
  for (let i = 0; i < parts; i++) blocks.push(ring('grate', ['#cfc2b0', '#b8ab99', '#c6b8a4'][i % 3], r, SILO.r + 0.04, from + i * each, from + (i + 1) * each, 0.84, 0.9, 't'), turned('tread', '#a39a8c', from + i * each, (r + SILO.r) / 2, 0.05, (SILO.r - r) / 2, 0.66, 0.838, 'xXb'))
  blocks.push(ring('bunker', '#c4bfb2', r - 0.12, r + 0.14, from - 0.5, to + 0.5, 0, 0.905)); for (const d of [from, to]) blocks.push(turned('bunker', '#c4bfb2', d, (r + SILO.r) / 2, 0.13, (SILO.r - r) / 2, 0, 0.904, 'xXt'))
  stairs.forEach((d, i) => { const before = i % 2 === 0, side = d < from ? 1 : -1; blocks.push(ring('bunker', '#bab5a8', r, SILO.r + 0.04, side > 0 ? d : d - 6.5, side > 0 ? d + 6.5 : d, 0, before ? 0.6 : 0.3, 'tei')) })
}

// ---- Rooms cut into the rock -------------------------------------------------------------------
type Side = 'x' | 'X' | 'z' | 'Z'
interface Way { side: Side; at: number; half?: number; tall?: number; low?: number }
interface Room { id: string; x0: number; x1: number; z0: number; z1: number; y: number; h: number; wall: Skin; tint: string; floor: Skin; wash: string; ways: Way[]; /** Left open, on to the shaft */ open?: Side; /** Painted up to here */ dado?: Skin }
const THICK = 0.5
/** Steel round every doorway somebody can walk through upright. `yaw` is the way through. */
export const FRAMES: { x: number; y: number; z: number; deg: number; half: number; tall: number }[] = []
export const ROOMS: Room[] = [
  { id: 'control', x0: -5.5, x1: 5.5, z0: 11, z1: 18, y: LEVEL.e, h: 3, wall: 'bunker', tint: '#d9d6c6', floor: 'lino', wash: '#a8a596', open: 'z', dado: 'army', ways: [{ side: 'X', at: 15 }, { side: 'x', at: 15, half: 0.65, tall: 1.35 }] },
  { id: 'crew', x0: 17, x1: 28, z0: -6, z1: 6, y: LEVEL.e, h: 3, wall: 'bunker', tint: '#e2ddcd', floor: 'oilfloor', wash: '#d2cec4', dado: 'army', ways: [{ side: 'x', at: 0 }, { side: 'Z', at: 20.2 }, { side: 'z', at: 20.2 }] },
  { id: 'armory', x0: -27, x1: -17, z0: -5, z1: 5, y: LEVEL.e, h: 3, wall: 'formwork', tint: '#cfcabd', floor: 'oilfloor', wash: '#c4bfb4', ways: [{ side: 'X', at: 0 }, { side: 'Z', at: -19.05, half: 0.65, tall: 1.35 }] },
  { id: 'corner-south', x0: 18.6, x1: 21.8, z0: 13.4, z1: 16.6, y: LEVEL.e, h: 2.9, wall: 'formwork', tint: '#d2cdc0', floor: 'oilfloor', wash: '#cac5ba', ways: [{ side: 'z', at: 20.2 }, { side: 'x', at: 15 }] },
  { id: 'corner-north', x0: 18.6, x1: 21.8, z0: -17.6, z1: -14.4, y: LEVEL.e, h: 2.9, wall: 'formwork', tint: '#ccc7ba', floor: 'oilfloor', wash: '#cac5ba', ways: [{ side: 'Z', at: 20.2 }, { side: 'x', at: -16 }] },
  { id: 'crawl', x0: -18.4, x1: -6, z0: 14.35, z1: 15.65, y: LEVEL.e, h: 1.35, wall: 'formwork', tint: '#b8b3a6', floor: 'screed', wash: '#a8a396', ways: [{ side: 'x', at: 15, half: 0.65, tall: 1.35 }, { side: 'X', at: 15, half: 0.65, tall: 1.35 }] },
  { id: 'crawl-end', x0: -19.7, x1: -18.4, z0: 5.5, z1: 15.65, y: LEVEL.e, h: 1.35, wall: 'formwork', tint: '#b2ad9f', floor: 'screed', wash: '#a8a396', ways: [{ side: 'z', at: -19.05, half: 0.65, tall: 1.35 }, { side: 'X', at: 15, half: 0.65, tall: 1.35 }] },
  { id: 'generator', x0: -7.5, x1: 7.5, z0: -27, z1: -15, y: LEVEL.c, h: 4.4, wall: 'bunker', tint: '#cdc9bb', floor: 'oilfloor', wash: '#ffffff', dado: 'army', ways: [{ side: 'Z', at: 0 }, { side: 'X', at: -16 }] },
  { id: 'escape', x0: 8, x1: 11.4, z0: -27, z1: -15, y: LEVEL.c, h: 15.1, wall: 'formwork', tint: '#d0cbbf', floor: 'bunker', wash: '#bdb8ac', ways: [{ side: 'x', at: -16 }, { side: 'X', at: -16, low: LEVEL.e - LEVEL.c }] },
  { id: 'gallery', x0: -6, x1: 12.4, z0: -21.4, z1: -14, y: LEVEL.a, h: 3.2, wall: 'bunker', tint: '#c9c5b6', floor: 'oilfloor', wash: '#d8d3c8', ways: [{ side: 'Z', at: 0 }, { side: 'X', at: -19, half: 1.2, tall: 3.2 }] },
  { id: 'east-stair', x0: 12.4, x1: 20, z0: -20.2, z1: -17.8, y: 0, h: 8.2, wall: 'formwork', tint: '#c4bfb2', floor: 'bunker', wash: '#aaa598', ways: [{ side: 'x', at: -19, half: 1.2, tall: 8.2 }, { side: 'X', at: -19, half: 1.2, tall: 4 }] },
  { id: 'east-end', x0: 20, x1: 24, z0: -21.2, z1: -17, y: 0, h: 4.2, wall: 'formwork', tint: '#b9b4a6', floor: 'bunker', wash: '#a09b8e', ways: [{ side: 'x', at: -19, half: 1.2, tall: 4 }, { side: 'Z', at: 22, half: 1.5, tall: 3.6 }] },
  { id: 'east-turn', x0: 20, x1: 24, z0: -2.4, z1: 2.4, y: 0, h: 4.2, wall: 'formwork', tint: '#b4afa2', floor: 'bunker', wash: '#a09b8e', ways: [{ side: 'x', at: 0, half: 1.5, tall: 3.6 }, { side: 'z', at: 22, half: 1.5, tall: 3.6 }] },
  { id: 'west-end', x0: -35, x1: -31, z0: -2.2, z1: 5.6, y: 0, h: 4.2, wall: 'formwork', tint: '#b2ad9f', floor: 'bunker', wash: '#a09b8e', ways: [{ side: 'X', at: 0, half: 1.5, tall: 3.6 }, { side: 'X', at: 4.4, half: 1.2, tall: 4 }] },
  { id: 'west-stair', x0: -31, x1: -23.8, z0: 3.2, z1: 5.6, y: 0, h: 8.2, wall: 'formwork', tint: '#bfbaac', floor: 'bunker', wash: '#aaa598', ways: [{ side: 'x', at: 4.4, half: 1.2, tall: 4 }, { side: 'X', at: 4.4, half: 1.2, tall: 8.2 }] },
  { id: 'pump', x0: -23.8, x1: -16, z0: -4.4, z1: 5.6, y: LEVEL.a, h: 3.2, wall: 'bunker', tint: '#cbc7b8', floor: 'oilfloor', wash: '#cdc8bd', dado: 'army', ways: [{ side: 'X', at: 0 }, { side: 'x', at: 4.4, half: 1.2, tall: 3.2 }] },
  { id: 'valves', x0: -2, x1: 2, z0: 11.02, z1: 15, y: LEVEL.b, h: 2.6, wall: 'formwork', tint: '#bfbaad', floor: 'oilfloor', wash: '#b9b4a8', open: 'z', ways: [] },
  { id: 'winch', x0: -3, x1: 3, z0: -16, z1: -11.02, y: LEVEL.f, h: 3, wall: 'formwork', tint: '#c6c1b4', floor: 'oilfloor', wash: '#bdb8ac', open: 'Z', ways: [] },
]
/** Strips across a room that ends on the curve of the shaft, so its floor stops inside the wall and never pokes out of it */
const strips = (r: Room): [number, number, number, number][] => {
  if (!r.open) return [[r.x0, r.x1, r.z0, r.z1]]
  const s = r.open === 'z' ? 1 : -1, half = r.x1, cuts = half > 4 ? [[0, 2.5, 11.02], [2.5, 4, 10.85], [4, half, 10.35]] : [[0, half, 11.02]]
  return cuts.flatMap(([a, b, z]): [number, number, number, number][] => { const z0 = s > 0 ? z : r.z0, z1 = s > 0 ? r.z1 : -z; return a ? [[-b, -a, z0, z1], [a, b, z0, z1]] : [[-b, b, z0, z1]] })
}
for (const r of ROOMS) {
  const { x0, x1, z0, z1, y, h } = r, far = r.open === 'z' ? 10.3 : z0, near = r.open === 'Z' ? -10.3 : z1
  ZONES.push({ id: r.id, x0, x1, z0: far, z1: near, y0: y, y1: y + h })
  for (const [a, b, c, d] of strips(r)) {
    planes.push({ skin: r.floor, tint: r.wash, x0: a, x1: b, z0: c, z1: d, y }, { skin: 'bunker', tint: '#cfcbbd', x0: a, x1: b, z0: c, z1: d, y: y + h, down: true })
    if (y) unseen(box('bunker', '', a, b, c, d, y - 0.45, y))
    unseen(box('bunker', '', a, b, c, d, y + h, y + h + 0.45))
  }
  for (const side of ['x', 'X', 'z', 'Z'] as const) {
    if (r.open === side) continue
    const across = side === 'x' || side === 'X', out = side === 'x' || side === 'z' ? -1 : 1, base = side === 'x' ? x0 : side === 'X' ? x1 : side === 'z' ? z0 : z1, [from, to] = across ? [far, near] : [x0, x1], face = out < 0 ? side.toUpperCase() : side.toLowerCase(), ends = across ? 'zZ' : 'xX'
    const put = (a: number, b: number, bottom: number, top: number, faces: string, skin = r.wall, tint = r.tint, proud = 0) => { if (b - a < 0.01 || top - bottom < 0.01) return; const p = base - out * proud, q = base + out * (proud ? 0.05 : THICK); blocks.push(across ? box(skin, tint, Math.min(p, q), Math.max(p, q), a, b, bottom, top, faces) : box(skin, tint, a, b, Math.min(p, q), Math.max(p, q), bottom, top, faces)) }
    let at = from
    const ways = r.ways.filter(w => w.side === side).sort((a, b) => a.at - b.at)
    const dado = (a: number, b: number) => { if (r.dado) { put(a, b, y, y + 1.15, face, r.dado, '#b5b6a2', 0.012) } }
    for (const w of ways) {
      const half = w.half ?? 1, low = y + (w.low ?? 0), high = low + (w.tall ?? 2.4)
      put(at, w.at - half, y, y + h, face + ends); dado(at, w.at - half - 0.12)
      put(w.at - half, w.at + half, high, y + h, `${face}b`); put(w.at - half, w.at + half, y, low, `${face}t`)
      if (half === 1) FRAMES.push({ ...(across ? { x: base, z: w.at } : { x: w.at, z: base }), y: low, deg: { x: 90, X: 270, z: 0, Z: 180 }[side], half, tall: w.tall ?? 2.4 })
      // The sill, right through the wall
      if (!w.low) planes.push({ skin: r.floor, tint: r.wash, ...(across ? { x0: Math.min(base, base + out * THICK), x1: Math.max(base, base + out * THICK), z0: w.at - half, z1: w.at + half } : { z0: Math.min(base, base + out * THICK), z1: Math.max(base, base + out * THICK), x0: w.at - half, x1: w.at + half }), y })
      if (y || w.low) { const deep = [Math.min(base, base + out * THICK), Math.max(base, base + out * THICK)]; unseen(across ? box('bunker', '', deep[0], deep[1], w.at - half, w.at + half, low - 0.45, low) : box('bunker', '', w.at - half, w.at + half, deep[0], deep[1], low - 0.45, low)) }
      const pad = 0.06; ZONES.push({ id: r.id, y0: low, y1: high, ...(across ? { x0: base - THICK - pad, x1: base + THICK + pad, z0: w.at - half, z1: w.at + half } : { x0: w.at - half, x1: w.at + half, z0: base - THICK - pad, z1: base + THICK + pad }) })
      at = w.at + half
    }
    put(at, to, y, y + h, face + (ways.length ? ends : '')); dado(ways.length ? at + 0.12 : at, to)
  }
}
/** Tunnels between them. Round, lined with concrete, and just wide enough for something you would not want to meet in one. */
export const TUNNELS: readonly { id: string; along: 'x' | 'z'; from: number; to: number; at: number; y: number; big?: boolean; tint?: string }[] = [
  { id: 'east-way', along: 'x', from: 11.3, to: 16.55, at: 0, y: LEVEL.e }, { id: 'west-way', along: 'x', from: -16.55, to: -11.3, at: 0, y: LEVEL.e }, { id: 'south-way', along: 'z', from: 6.45, to: 12.95, at: 20.2, y: LEVEL.e }, { id: 'long-way', along: 'x', from: 5.95, to: 18.15, at: 15, y: LEVEL.e },
  { id: 'north-way', along: 'z', from: -13.95, to: -6.45, at: 20.2, y: LEVEL.e }, { id: 'top-way', along: 'x', from: 11.85, to: 18.15, at: -16, y: LEVEL.e }, { id: 'generator-way', along: 'z', from: -14.55, to: -11.3, at: 0, y: LEVEL.c },
  { id: 'pump-way', along: 'x', from: -15.55, to: -11.3, at: 0, y: LEVEL.a }, { id: 'gallery-way', along: 'z', from: -13.55, to: -11.3, at: 0, y: LEVEL.a },
  { id: 'west-exhaust', along: 'x', from: -30.55, to: -11.3, at: 0, y: 0, big: true, tint: '#a8a396' }, { id: 'east-exhaust', along: 'x', from: 11.3, to: 19.55, at: 0, y: 0, big: true, tint: '#aca79a' }, { id: 'far-exhaust', along: 'z', from: -16.55, to: -2.85, at: 22, y: 0, big: true, tint: '#a29d90' },
]
for (const t of TUNNELS) {
  const [r, up, half, high] = t.big ? [2.6, 1.6, 1.9, 3.9] : [1.7, 1.15, 1.25, 2.6], put = (a: number, b: number, bottom: number, top: number) => unseen(t.along === 'x' ? box('formwork', '', t.from, t.to, t.at + a, t.at + b, bottom, top) : box('formwork', '', t.at + a, t.at + b, t.from, t.to, bottom, top)), chord = Math.sqrt(r * r - up * up) + 0.02
  bores.push({ skin: 'formwork', tint: t.tint ?? '#d3cec1', along: t.along, from: t.from, to: t.to, at: t.at, y: t.y, r, up })
  // Ends short of the shaft: the catwalk, or the pit, carries on from there
  const [from, to] = Math.abs(t.from) === 11.3 ? [Math.sign(t.from) * 11.01, t.to] : Math.abs(t.to) === 11.3 ? [t.from, Math.sign(t.to) * 11.01] : [t.from, t.to], wide = (a: number, b: number, w: number) => t.along === 'x' ? { x0: a, x1: b, z0: t.at - w, z1: t.at + w } : { x0: t.at - w, x1: t.at + w, z0: a, z1: b }
  planes.push({ skin: t.big ? 'bunker' : 'oilfloor', tint: t.big ? '#9a9588' : '#c9c4b8', ...wide(from, to, chord), y: t.y ? t.y - 0.004 : 0.004 })
  if (t.y) { const f = wide(from, to, half); unseen(box('bunker', '', f.x0, f.x1, f.z0, f.z1, t.y - 0.45, t.y)) }
  put(-half - 0.6, -half, t.y, t.y + high); put(half, half + 0.6, t.y, t.y + high); put(-half - 0.6, half + 0.6, t.y + high, t.y + high + 0.4)
  // Round tunnel, square doorway: what is left over is the outside of the room's wall
  const [door, lintel] = t.big ? [1.5, 3.6] : [1, 2.4], end = (a: number, b: number, bottom: number, top: number, at: number, way: number) => { const p = Math.min(at - way * 0.07, at - way * 0.052), q = Math.max(at - way * 0.07, at - way * 0.052), face = t.along === 'x' ? way > 0 ? 'x' : 'X' : way > 0 ? 'z' : 'Z', tint = t.tint ?? '#d3cec1'; blocks.push(t.along === 'x' ? box('formwork', tint, p, q, t.at + a, t.at + b, bottom, top, face) : box('formwork', tint, t.at + a, t.at + b, p, q, bottom, top, face)) }
  for (const [at, way] of [[t.from, -1], [t.to, 1]]) if (Math.abs(at) !== 11.3) { end(-r, -door, t.y, t.y + up + r, at, way); end(door, r, t.y, t.y + up + r, at, way); end(-door, door, t.y + lintel, t.y + up + r, at, way) }
  const pad = wide(t.from - 0.3, t.to + 0.3, half); ZONES.push({ id: t.id, ...pad, y0: t.y, y1: t.y + high })
}
/** The ways through the shaft's own wall */
for (const h of HOLES) { if (h === WINDOW) continue; const at = h.at % 360, across = at === 90 || at === 270, half = Math.sin(h.half * D) * SILO.r; if (at === 20.6) { ZONES.push({ id: 'control', x0: 2.7, x1: 5.05, z0: 9.6, z1: 11.4, y0: h.low, y1: h.high }); continue } const c = round(at, 11.4); ZONES.push({ id: 'shaft', y0: h.low, y1: h.high, ...(across ? { x0: c.x - 0.9, x1: c.x + 0.9, z0: -half, z1: half } : { x0: -half, x1: half, z0: c.z - 0.9, z1: c.z + 0.9 }) }) }
// Up out of the exhaust tunnels, and up from the generators to the crew
for (const [from, way, z] of [[-30.9, 1, 4.4], [19.9, -1, -19]] as const) for (let i = 0; i < 17; i++) { const a = from + way * i * 0.42, b = a + way * (i === 16 ? 0.36 : 0.44), top = LEVEL.a * (i + 1) / 17; blocks.push(box('bunker', i % 2 ? '#c9c4b6' : '#bbb6a9', Math.min(a, b), Math.max(a, b), z - 1.2, z + 1.2, i === 16 ? 0 : Math.max(0, top - 0.7), top, way > 0 ? 'xt' : 'Xt')) }
for (let lane = 0; lane < 2; lane++) for (let i = 0; i < 20; i++) { const x0 = lane ? 9.9 : 8, a = lane ? -25.4 + i * 0.42 : -17 - i * 0.42, b = lane ? a + 0.44 : a - 0.44, top = LEVEL.c + lane * 6 + 0.3 * (i + 1); if (i < 19) blocks.push(box('bunker', i % 2 ? '#c4bfb2' : '#b6b1a4', x0, x0 + 1.5, Math.min(a, b), Math.max(a, b), Math.max(LEVEL.c, top - 0.62), top, lane ? 'ztb' : 'Ztb')) }
blocks.push(box('bunker', '#bdb8ab', 8, 11.4, -27, -24.98, 22.7, 23, 'tbZ'), box('bunker', '#bdb8ab', 8, 11.4, -17.42, -15, 28.7, 29, 'tbz'), box('formwork', '#c6c1b4', 9.5, 9.9, -25.4, -17, LEVEL.c, 30.05, 'xXzZt'))
straightRail(8, -17.38, 9.5, -17.38, LEVEL.e)
// Plinths, benches and partitions that are part of the building
blocks.push(box('army', '#b7b8a4', 24.4, 24.52, -6, -1.4, LEVEL.e, LEVEL.e + 2.2), box('army', '#aeb09c', 24.4, 24.52, 1.9, 6, LEVEL.e, LEVEL.e + 2.2), box('bunker', '#c2bdb0', -4.6, -0.6, -24.6, -20.4, LEVEL.c, LEVEL.c + 0.18), box('bunker', '#c2bdb0', 2, 5.8, -25, -22, LEVEL.c, LEVEL.c + 0.18), box('bunker', '#bcb7aa', -20.9, -18.3, -3.4, -1.7, LEVEL.a, LEVEL.a + 0.22))
blocks.push(box('army', '#a9ab96', -24.2, -24.1, -5, -0.9, LEVEL.e, LEVEL.e + 2.3), box('army', '#a9ab96', -4.6, 4.6, 16.4, 16.5, LEVEL.e + 2.1, LEVEL.e + 3, 'xXzZb'))
// The generators themselves: a block, a radiator and a drum each. The rest of them is in src/lib/siloKit.ts.
blocks.push(box('army', '#c3c1a8', -3.9, -1.3, -24, -21, LEVEL.c + 0.18, LEVEL.c + 1.65), box('metal', '#a8a49a', -3.8, -1.4, -21, -20.7, LEVEL.c + 0.3, LEVEL.c + 1.9), box('army', '#b3a77e', 2.5, 5.3, -24.5, -22.5, LEVEL.c + 0.18, LEVEL.c + 1.5), box('metal', '#9c988e', 5.3, 5.6, -24.4, -22.6, LEVEL.c + 0.3, LEVEL.c + 1.8))
blocks.push(drum('rust', '#e2d9cc', -21.9, -2.6, 0.7, LEVEL.a, LEVEL.a + 2.3), drum('army', '#b6b296', -4.4, -19.6, 0.85, LEVEL.a, LEVEL.a + 2.6), drum('rust', '#d2c7ba', -2.3, -20.1, 0.7, LEVEL.a, LEVEL.a + 2.6))
/** Bulkhead doors. None of them will shut again. `at` is the hinge, `yaw` where the leaf points. */
export const DOORS = [
  { x: 12.1, z: 1.05, y: LEVEL.e, yaw: 76 }, { x: -12.1, z: -1.05, y: LEVEL.e, yaw: 252 }, { x: 5.55, z: 13.9, y: LEVEL.e, yaw: 262 }, { x: 19.12, z: 5.95, y: LEVEL.e, yaw: 188 }, { x: 21.28, z: -5.95, y: LEVEL.e, yaw: 8 }, { x: -1.08, z: -12.1, y: LEVEL.c, yaw: 190 }, { x: 7.4, z: -14.96, y: LEVEL.c, yaw: 270 }, { x: -12.1, z: 1.08, y: LEVEL.a, yaw: 283 }, { x: 1.08, z: -12.1, y: LEVEL.a, yaw: 168 },
] as const
/** How wide, how tall and how thick a leaf is */
export const LEAF = { wide: 0.98, tall: 2.3, thick: 0.13 }
for (const d of DOORS) { const c = round(d.yaw, LEAF.wide / 2); unseen({ x: d.x + c.x, z: d.z + c.z, hx: LEAF.thick / 2, hz: LEAF.wide / 2, yaw: d.yaw * D, bottom: d.y, top: d.y + LEAF.tall }) }

// ---- Things left behind ------------------------------------------------------------------------
const OVER = [Math.PI / 2, 0] as const, BACK = [-Math.PI / 2, 0] as const, SIDE = [0, Math.PI / 2] as const
const put = (k: PropKind, x: number, y: number, z: number, deg = 0, tip?: readonly [number, number], size?: number) => { props.push({ sheet: 'silo', k, x, y, z, yaw: deg * D, ...(tip && { tip }), ...(size && { size }) }) }
/** Against the shaft's wall, however big it is, so there is always room to run past. `turn` is from facing the middle. */
const tuck = (k: PropKind, deg: number, y: number, turn = 0, tip?: readonly [number, number], size?: number) => {
  put(k, 0, y, 0, deg + 180 + turn, tip, size)
  const prop = props[props.length - 1], b = propBox(prop), c = Math.cos(b.yaw!), s = Math.sin(b.yaw!), way = round(deg, 1), far = (r: number) => Math.max(...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => { const u = i * b.hx, v = j * b.hz; return Math.hypot(way.x * r + b.x + u * c + v * s, way.z * r + b.z - u * s + v * c) }))
  let r = SILO.r; while (far(r) > SILO.r - 0.04) r -= 0.02
  prop.x = way.x * r; prop.z = way.z * r
}
{
  const { a: A, b: B, c: C, d: E4, e: E, f: F } = LEVEL
  // Launch control. Consoles under the window, everybody's chair where they left it.
  put('consoleA', -3.5, E, 12.55, 6); put('consoleB', -1.9, E, 12.65, -2); put('consoleA', 0, E, 12.75, 3); put('consoleB', 1.6, E, 12.9, -9)
  put('swivel', -3.4, E, 13.6, 160); put('swivel', -1.2, E, 14.2, 40, OVER); put('swivel', 0.5, E, 13.8, 205); put('swivel', 2.9, E, 14.6, 80, SIDE)
  for (const [i, x] of [-4.6, -3.8, -3, -2.2, -1.4].entries()) put('computer', x, E, 17.62, 180 + (i % 2 ? 1.5 : -1)); put('computer', 0.6, E, 17.4, 168); put('computer', 1.7, E, 16.9, 95, OVER)
  put('filing', 4.9, E, 17.6, 180); put('filingOpen', 4.4, E, 17.55, 178); put('filing', 3.9, E, 17.62, 183); put('filing', 3, E, 16.9, 80, OVER); put('filing', -5.2, E, 16.35, 90); put('filingOpen', -5.18, E, 16.85, 92); put('desk', -2.6, E, 16.4, 176); put('telly', -3.2, E + 0.79, 16.4, 170); put('phone', -2.1, E + 0.8, 16.35, 190, BACK); put('scope', -1.9, E + 0.79, 16.55, 160); put('radio', -2.6, E + 0.79, 16.6, 172); put('binder', -3.3, E, 15.1, 40); put('clipboard', -2.9, E + 0.79, 16.2, 20)
  put('telly', 1.9, E, 15.6, 220, SIDE); put('telly', -4.7, E, 13.3, 40); put('mic', -1.9, E + 0.79, 12.95, 10); put('papers', -0.4, E, 15.2, 20); put('papers', 2.6, E, 13.6, 140); put('papers', -3.9, E, 14.6, 80); put('papers', 3.6, E, 16.1, 200); put('binder', 3.4, E, 15.6, 70, OVER); put('can', -1.8, E + 0.79, 16.2); put('can', 1.2, E, 16.2, 0, SIDE); put('bin', 4.95, E, 12.6, 20); put('wallLamp', 5.44, E + 2.1, 17, -90); put('alarm', -5.46, E + 2.3, 17, 90); put('cables', -1, E + 3, 16.2, 30); put('cables', 2.3, E + 3, 14.4, 100); put('cables', -4.3, E + 3, 14, 60, undefined, 0.8); put('boots', 4.9, E, 13.6, 200); put('gasmask', 5.4, E + 1.9, 16.4, -90)
  // Crew quarters: two rows of bunks and somebody's lockers
  for (const [x, z, deg] of [[26.9, -4.7, 90], [26.9, -2.5, 90], [26.9, 2.7, 91], [26.9, 4.9, 88]] as const) put('bed', x, E, z, deg)
  put('bed', 23.4, E, -4.6, 2); put('bed', 22.6, E, 4.1, 74, SIDE); for (const [i, k] of (['locker', 'lockerB', 'lockerOpen', 'locker', 'lockerB', 'locker'] as const).entries()) put(k, 27.72 - 3.86 - i * 0.0 + 0.0, E, 2.3 + i * 0.44, -90)
  for (const [i, k] of (['lockerB', 'locker', 'lockerOpen', 'lockerB'] as const).entries()) put(k, 17.3, E, 2 + i * 0.44, 90); for (const [i, k] of (['locker', 'lockerB', 'locker'] as const).entries()) put(k, 17.3, E, -4 - i * 0.44, 90); put('locker', 18.4, E, -3, 20, OVER)
  put('footlocker', 25.2, E, -4.4, 88); put('footlocker', 25.2, E, 2.9, 94); put('footlocker', 21.6, E, -3.6, 30); put('boots', 25.5, E, -2.2, 60); put('boots', 25.6, E, 4.3, 200, SIDE); put('radio', 21.6, E + 0.46, -3.6, 50); put('chair', 19.6, E, 3.1, 140); put('chair', 21.1, E, 1.9, 30, BACK); put('desk', 19.9, E, 4.9, 180); put('telly', 20.5, E + 0.79, 5, 190); put('can', 19.7, E + 0.79, 4.9); put('can', 19.4, E + 0.79, 5.1); put('papers', 20.6, E, 3.4, 60); put('trashbag', 23.9, E, 0.4, 100); put('bin', 18.2, E, 5.4, 10); put('gasmask', 24.3, E + 1.9, -3, -90); put('extinguisher', 17.2, E + 0.3, 1.5, 90); put('papers', 23, E, -1.6, 0); put('cables', 22.6, E + 3, 0.8, 20); put('binder', 26.2, E, 0.4, 20)
  // The armory. Racks, crates, and nothing left in any of them.
  put('shelving', -20.6, E, -4.55, 0); put('shelving', -23.2, E, -1.2, 92); put('rack', -26.6, E, -3.6, 90); put('rack', -26.6, E, -2.5, 91); put('rack', -26.55, E, 0.9, 88); for (const [i, k] of (['locker', 'lockerOpen', 'lockerB', 'locker', 'lockerOpen'] as const).entries()) put(k, -26.2 + i * 0.44, E, 4.72, 180)
  put('milcrate', -22.4, E, 2.6, 12); put('milcrate', -22.5, E + 0.3, 2.55, 6); put('milcrate', -21.4, E, 3.2, 70); put('milcrate', -25.4, E, 2.3, 40); put('ammo', -22.4, E + 0.6, 2.5, 30); put('ammo', -21, E, 1.9, 60); put('ammo', -20.7, E, 2.2, 10, SIDE); put('ammo', -26.5, E + 0.905, -2.5, 80); put('footlocker', -18.4, E, -4, 4); put('footlocker', -25, E, -1.8, 86); put('barrier', -18.3, E, 2.4, 78); put('gasmask', -24.0, E + 1.9, -3, 90); put('desk', -20.2, E, 0.9, 6); put('vice', -19.6, E + 0.79, 0.9, 20); put('toolbox', -20.6, E + 0.79, 0.9, 170); put('clipboard', -20.1, E + 0.79, 1, 30); put('papers', -21.6, E, -2.4, 30); put('drum', -17.6, E, 4.4, 0); put('boots', -25.2, E, 4, 150); put('trashbag', -17.7, E, -2.2, 0); put('can', -22.7, E, -0.2, 0, SIDE); put('cables', -21.3, E + 3, -1.4, 40)
  put('papers', -14, E, 15, 80); put('can', -10.4, E, 15.3, 0, SIDE); put('toolbox', -19.2, E, 11.6, 10); put('rubbleSmall', -16.5, E, 14.8, 30); put('boots', -19.3, E, 8, 70, SIDE); put('pipeA', -8, E + 1.28, 14.5, 0, SIDE)
  // Corners of the tunnels
  put('drumRed', 21.4, E, 16.2, 0); put('drum', 20.7, E, 16.2, 30); put('milcrate', 19.2, E, 16.1, 4); put('barrier', 21.2, E, 13.9, 84, undefined, 0.8); put('fusebox', 21.74, E + 1.6, 15.2, -90); put('cabinet', 21.4, E, -17.2, 200); put('storagecart', 21.3, E, -15.1, 92, undefined, 0.85); put('jerrycan', 19, E, -14.8, 40); put('ductRound', 12, E + 2.35, 15.75, 90, undefined, 0.6); put('phone', 18.66, E + 1.45, 13.9, 90)
  // The generators. One came apart, and nobody finished putting it back.
  put('compressor', 5.9, C, -18, 90); put('toolcart', 1, C, -21.2, 24); put('toolbox', 0.6, C, -22.4, 100); put('drumRed', -6.9, C, -26.4, 0); put('drumRed', -6.2, C, -26.5, 40); put('drum', -6.8, C, -25.6, 0); put('drum', -5.6, C, -25.9, 70, OVER); put('jerrycan', -5, C, -26.6, 10); put('jerrycan', -4.5, C, -26.5, 50); put('cabinetWide', -7.2, C, -19.6, 90); put('cabinetWide', -7.2, C, -18.6, 90); put('cabinet', -7.22, C, -17.8, 90); put('fusebox', -7.44, C + 1.7, -21.6, 90); put('storagecart', -4, C, -17.2, 12); put('drill', 6.8, C, -20.6, -90); put('ductFan', 1.2, C + 3.6, -26.92, 0); put('ductRound', -2.6, C + 4.03, -24, 0); put('ductRound', -2.6, C + 4.03, -22.6, 0); put('ductRound', -2.6, C + 4.03, -25.4, 0); put('cablesLong', -5.4, C + 4.4, -23.4, 20, undefined, 0.7); put('cables', 3.2, C + 4.4, -20, 60); put('chain', -0.8, C + 4.4, -22.6, 0); put('chain', 4.3, C + 4.4, -19.4, 20, undefined, 1.2); put('barrier', 3.4, C, -16.6, 24); put('papers', -5.6, C, -20.4, 30); put('stool', 0.4, C, -19.4, 30, SIDE); put('ammo', 6.6, C, -25.8, 20); put('wallLamp', 0, C + 2.9, -26.94, 0); put('extinguisher', 7.3, C + 0.4, -17.7, -90); put('cabinet', 6.9, C, -26.6, 0)
  put('trashbag', 11, C, -26.4, 0); put('drum', 8.5, C, -26.4, 20); put('chair', 11, C, -15.6, 200, BACK); put('milcrate', 10.9, C + 6, -26.6, 12)
  // Pumps and pipes
  put('compressor', -19.6, A + 0.22, -2.5, 92, undefined, 0.95); put('pipeValve', -22.9, A + 1.5, -4.2, 0); put('cabinetWide', -17, A, -4.1, 0); put('drum', -23.4, A, -3.9, 0); put('drum', -23.3, A, -0.9, 60); put('toolcart', -17.3, A, 2.8, 82); put('desk', -20, A, 5, 180); put('vice', -20.6, A + 0.79, 5, 200); put('toolbox', -19.4, A + 0.79, 5.1, 10); put('stool', -20, A, 4, 0); put('chain', -20.4, A + 3.2, 0.8, 0); put('cables', -18.5, A + 3.2, 1.5, 60); put('fusebox', -16.06, A + 1.6, 2.2, -90); put('jerrycan', -22.6, A, 1, 10); put('bin', -16.6, A, 5, 40); put('rubbleSmall', -22, A, 2.6, 60); put('papers', -18.4, A, 3.6, 10)
  // The cable gallery behind it
  put('shelving', 3.2, A, -21, 0); put('shelving', 6.2, A, -20.96, 2); put('rack', 8.2, A, -20.9, 0); put('rack', 9.3, A, -20.95, 3); put('storagecart', 7.6, A, -16.2, 40); put('milcrate', 10.9, A, -15, 10); put('milcrate', 10.8, A + 0.3, -15, 16); put('milcrate', 10.9, A, -15.9, 84); put('cement', 3.8, A, -15.2, 20); put('cement', 4.6, A, -15.3, 60); put('cement', 4.2, A + 0.17, -15.2, 40); put('handtruck', -5.2, A, -15.4, 140); put('drumRed', -5.5, A, -17.4, 0); put('drum', -5.5, A, -18.1, 0); put('barrier', 0.4, A, -18, 12); put('cablesLong', 5.6, A + 3.2, -18, 0, undefined, 0.55); put('cables', 1.6, A + 3.2, -17.2, 80); put('cables', 9.6, A + 3.2, -17, 10); put('desk', -3.1, A, -14.6, 0); put('telly', -3.6, A + 0.79, -14.7, 20); put('fusebox', 12.34, A + 1.6, -15.6, -90); put('ductRound', 3, A + 2.8, -19.6, 90); put('ductRound', 4.5, A + 2.8, -19.6, 90); put('ductRound', 6, A + 2.8, -19.6, 90); put('papers', 1.7, A, -16.4, 40)
  // Down in the exhaust tunnels, whatever the water left
  put('drum', -33.9, 0, -1.4, 20); put('drum', -34.3, 0, 1.6, 0, OVER); put('rubbleBig', -34.2, 0, 4.4, 30); put('rubbleSmall', -28.4, 0, 1.2, 0); put('rubbleSmall', -19.6, 0, -1.3, 80); put('barrier', -24.6, 0, 1.2, 84); put('trashbag', -16.2, 0, 1.4, 20); put('bin', 23.2, 0, 1.8, 30, SIDE); put('drumRed', 23.5, 0, -1.6, 0); put('rubbleBig', 23.2, 0, -8.4, 60, undefined, 0.8); put('rubbleSmall', 21, 0, -12.4, 0); put('drum', 23.4, 0, -20.6, 0); put('barrier', 14.9, 0, -1.2, 96); put('handtruck', 20.5, 0, 1.8, 40, BACK); put('cablesLong', -21, 4.0, -0.9, 0, undefined, 0.6); put('cables', 17, 4.0, 0.9, 30); put('chain', 22, 4.1, -6, 0, undefined, 0.9); put('jerrycan', 20.6, 0, -20.7, 0)
  put('rubbleBig', 5.1, 0, 5, 30); put('rubbleBig', -6.4, 0, 4.9, 130, undefined, 0.8); put('rubbleSmall', 6.6, 0, 3.6, 0); put('rubbleSmall', -4.2, 0, 7.2, 70); put('drum', 6.6, 0, 7.6, 0, OVER); put('drumRed', 5.2, 0, 8.6, 60); put('trashbag', -7.4, 0, 6.8, 0); put('barrier', 2.2, 0, 8.8, 12, BACK)
  tuck('milcrate', 150, 0.9, 81); tuck('drum', 222, 0.9, -9); tuck('drum', 215, 0.9, -9); tuck('bin', 176, 0.9, 9); tuck('cement', 330, 0.9, -90)
  // Along the catwalks
  tuck('toolbox', 150, A, 171); tuck('drumRed', 100, A, 81); tuck('milcrate', 206, A, -2); tuck('storagecart', 76, A, -90, undefined, 0.8); tuck('ammo', 290, A, -99); tuck('barrier', 306, A, -88); put('wallLamp', ...at(286, 10.94, A + 2.2), 286 + 180)
  tuck('drum', -46, B, -99); tuck('drum', -49.6, B, -99); tuck('toolcart', 28, B, 0, undefined, 0.85); tuck('jerrycan', 62, B, 99); put('fusebox', ...at(-20, 10.94, B + 1.6), 160); tuck('footlocker', 170, B, 90)
  tuck('milcrate', 60, C, 0); tuck('milcrate', 60, C + 0.3, -4); tuck('bin', 128, C, 81); tuck('trashbag', 132, C, 99); tuck('rubbleSmall', -8, C, -172); tuck('cabinet', 112, C, 0); put('phone', ...at(168, 10.94, C + 1.4), 348)
  tuck('compressor', 108, E4, -90, undefined, 0.9); tuck('drum', 200, E4, -9); tuck('storagecart', 150, E4, -90, undefined, 0.8); tuck('toolbox', 188, E4, 9); tuck('boots', 90, E4, -171); put('alarm', ...at(140, 10.94, E4 + 2.4), 320)
  tuck('swivel', 48, E, -9, SIDE); tuck('milcrate', 60, E, -90); tuck('drumRed', 296, E, -99); tuck('footlocker', 142, E, 92); tuck('papers', 30, E, -171); tuck('cabinetWide', 110, E, 0); put('wallLamp', ...at(78, 10.94, E + 2.2), 258); put('alarm', ...at(262, 10.94, E + 2.5), 82)
  tuck('drum', 76, F, 99); tuck('cement', 150, F, 90); tuck('cement', 152, F + 0.17, 81); tuck('handtruck', 196, F, -6); tuck('milcrate', 100, F, 94)
  put('footlocker', 0.9, B, 14.6, 4); put('drum', -1.5, B, 14.5, 0); put('pipeValve', -1.86, B + 1.7, 13, 90); put('pipeC', 1.86, B + 0.9, 13.6, -90); put('fusebox', 1.94, B + 1.6, 12.6, -90); put('can', 0.2, B, 13.8, 0, SIDE)
  put('milcrate', -2.3, F, -15.4, 10); put('drumRed', 2.5, F, -15.5, 0); put('toolbox', 0.8, F, -15.4, 40); put('chain', 1.6, F + 3, -14, 0); put('cablesLong', -1.8, F + 3, -13.6, 0, undefined, 0.6)
  for (const [deg, r, y, size] of [[277, 8.6, C, 1], [296, 8.6, F, 1.2]] as const) put('cablesLong', ...at(deg, r, y - 0.1), deg, undefined, size)
  function at(deg: number, r: number, y: number): [number, number, number] { const p = round(deg, r); return [p.x, y, p.z] }
  // Grit, rust and rubbish, in the corners where it gets swept to
  const mess = dice(6161), KINDS = ['can', 'papers', 'rubbleSmall', 'can', 'papers', 'binder', 'rubbleSmall'] as const
  for (const r of ROOMS) if (!r.id.startsWith('crawl') && !r.id.includes('stair') && r.id !== 'escape') { const n = Math.round((r.x1 - r.x0) * (r.z1 - r.z0) / 13); for (let i = 0; i < n; i++) put(KINDS[Math.floor(mess() * 7)], r.x0 + 0.5 + mess() * (r.x1 - r.x0 - 1), r.y, (r.open === 'z' ? 12 : r.z0 + 0.5) + mess() * ((r.open === 'Z' ? -12 : r.z1 - 0.5) - (r.open === 'z' ? 12 : r.z0 + 0.5)), mess() * 360, mess() < 0.4 ? SIDE : undefined) }
  for (const d of DECKS) for (let i = 0; i < (d.to - d.from) / 26; i++) put(mess() < 0.55 ? 'rubbleSmall' : 'can', ...at(d.from + mess() * (d.to - d.from), 10.2 + mess() * 0.6, d.y), mess() * 360, undefined, 0.5 + mess() * 0.5)
}

// ---- What still works --------------------------------------------------------------------------
const lamp = (x: number, y: number, z: number, power: number, flicker = 0, colour = '#ffcf94', yaw = 0): Lamp => ({ x, y, z, colour, power, kind: 'cage', flicker, yaw: yaw * D }), shaftLamp = (deg: number, y: number, power: number, flicker = 0, colour?: string) => { const p = round(deg, SILO.r - 0.24); return lamp(p.x, y, p.z, power, flicker, colour, deg + 180) }
const COLD = '#cfdccb', lampList: Lamp[] = [
  shaftLamp(256, 7.6, 9), shaftLamp(134, 8, 7, 0.6), shaftLamp(58, 13.8, 9), shaftLamp(-52, 13.6, 6, 0.7), shaftLamp(166, 19.8, 9), shaftLamp(14, 19.7, 7), shaftLamp(94, 25.8, 8), shaftLamp(216, 25.7, 8, 0.5), shaftLamp(34, 31.8, 9), shaftLamp(-76, 31.7, 8), shaftLamp(150, 31.8, 6, 0.6), shaftLamp(120, 37.6, 6), shaftLamp(194, 3.1, 6), shaftLamp(318, 3.2, 5, 0.6),
  lamp(-2.6, 31.75, 14.6, 6), lamp(2.9, 31.75, 16.2, 4, 0.6, COLD), lamp(20.4, 31.75, -0.6, 6.5), lamp(26, 31.75, 3.4, 3.6, 0.7), lamp(26.2, 31.75, -3.8, 3.4, 0, COLD), lamp(-20.4, 31.75, 0.4, 6), lamp(-25.4, 31.75, -2.9, 3, 0.6, COLD), lamp(20.2, 31.7, 15, 4.5), lamp(12, 31.4, 15, 2.6, 0.5), lamp(20.2, 31.7, -16, 4), lamp(15, 31.4, -16, 2.4), lamp(-14.2, 31.4, 0, 3, 0.5), lamp(14, 31.4, 0, 2.2),
  lamp(-3, 21.1, -19, 9), lamp(3.8, 21.1, -24, 8, 0.5), lamp(5, 21.1, -17, 5, 0, COLD), lamp(9.7, 31.8, -15.6, 8), lamp(9.7, 31.8, -25.6, 9), lamp(0, 19.4, -13, 2.2),
  lamp(-20, 7.95, 0.4, 7), lamp(-22.6, 7.95, 4.4, 3.4, 0.7), lamp(0.6, 7.95, -17.6, 7), lamp(8.8, 7.95, -17.6, 6, 0.5), lamp(-4, 7.95, -16, 3, 0, COLD),
  lamp(-33, 3.9, 2.2, 5), lamp(-22, 3.95, 0, 4, 0.5), lamp(-15.6, 3.95, 0, 3), lamp(22, 3.9, 0, 5, 0.4), lamp(22, 3.95, -9.6, 3.6), lamp(22, 3.9, -19.4, 4.4), lamp(16.2, 7.8, -19, 3.6), lamp(-27.4, 7.8, 4.4, 3.6), lamp(0, 13.4, 13.4, 3, 0.4), lamp(0, 37.8, -14, 4), lamp(-12.5, 30.2, 15, 1.1, 0.7), lamp(-19.05, 30.2, 10, 0.8),
]

// ---- Where a match starts ----------------------------------------------------------------------
const facing = (x: number, z: number, y: number, tx: number, tz: number): Spot => ({ x, y, z, yaw: Math.atan2(x - tx, z - tz) }), rimSpot = (deg: number, y: number): Spot => { const p = round(deg, 9.6); return facing(p.x, p.z, y, 0, 0) }
/** The Monster comes up out of the exhaust tunnels, as deep as they go. Everybody else starts at the top of the shaft or in the rooms off it. */
const deep = [facing(-33, -0.6, 0, 0, 0), facing(-33, 4.2, 0, -33, -2), facing(22, -19, 0, 22, 0), facing(22, 0.6, 0, 22, -8)]
const high = [
  facing(3.7, 13.6, 29, -2, 14), facing(-1.6, 14.9, 29, 2, 12), facing(1.6, 14.9, 29, -2, 12), facing(-4.4, 15.1, 29, 2, 13), facing(18.6, 0.6, 29, 26, 0), facing(23, 2.2, 29, 18, 0), facing(25.4, -0.2, 29, 18, 0), facing(20.4, -2, 29, 20, 6), facing(-18.6, 0, 29, -25, 0), facing(-24.8, 0.4, 29, -18, 0), facing(-25.4, 3.6, 29, -20, 0), facing(-19.1, -2.4, 29, -19, 4),
  facing(20.2, 14.9, 29, 20, 0), facing(20.2, -16, 29, 20, 0), facing(9.7, -16, 29, 20, -16), facing(12, 15, 29, 20, 15), rimSpot(66, 35), rimSpot(120, 35), rimSpot(176, 35), rimSpot(-60, 29), rimSpot(100, 29), rimSpot(156, 29), facing(-12.2, 15, 29, -6, 15), facing(0, -13.6, 35, 0, 0), rimSpot(170, 23), facing(20.2, 9.6, 29, 20, 0),
]
/** How many of the places at the front of the list are the Monster's */
export const SILO_DEEP = deep.length

// ---- All of it, where it really is -------------------------------------------------------------
const move = <T extends { x: number; z: number }>(list: readonly T[]) => list.map(o => ({ ...o, x: o.x + SILO.x, z: o.z + SILO.z }))
export const siloBlocks: Block[] = move(blocks), siloPlanes: Plane[] = planes.map(p => ({ ...p, z0: p.z0 + SILO.z, z1: p.z1 + SILO.z, ...(p.outline && { outline: p.outline.map(([x, z]): [number, number] => [x + SILO.x, z + SILO.z]) }), ...(p.cuts && { cuts: p.cuts.map(c => c.map(([x, z]): [number, number] => [x + SILO.x, z + SILO.z])) }) })), siloBores: Bore[] = bores.map(b => b.along === 'x' ? { ...b, at: b.at + SILO.z } : { ...b, from: b.from + SILO.z, to: b.to + SILO.z }), siloProps: Prop[] = move(props)
export const SILO_LAMPS: Lamp[] = move(lampList), SILO_SPAWNS: Spot[] = move([...deep, ...high])
/** Places the light is measured as well, for whatever moves about where nothing is lying to go by */
export const PROBES: { x: number; y: number; z: number }[] = move([
  ...[1.4, 6.4, 12.4, 18.4, 24.4, 30.4, 36.4].flatMap(y => [9.6, 4.6].flatMap((r, i) => Array.from({ length: i ? 5 : 9 }, (_, k) => ({ ...round(k * 360 / (i ? 5 : 9) + y * 7, r), y })))),
  ...[-0.8, -3.2].flatMap((y, i) => Array.from({ length: 6 }, (_, k) => ({ ...round(k * 60 + i * 30, 4.5), y }))),
  ...ROOMS.flatMap(r => { const out: { x: number; y: number; z: number }[] = []; for (let x = r.x0 + Math.min(1, (r.x1 - r.x0) / 2); x < r.x1; x += 2.8) for (let z = (r.open === 'z' ? 12.2 : r.z0) + Math.min(1, (r.z1 - r.z0) / 2); z < r.z1; z += 2.8) out.push({ x, z, y: r.y + Math.min(1.1, r.h / 2) }); return out }),
  ...TUNNELS.flatMap(t => { const out: { x: number; y: number; z: number }[] = []; for (let a = t.from + 1; a < t.to; a += 2.6) out.push(t.along === 'x' ? { x: a, z: t.at, y: t.y + 1.1 } : { x: t.at, z: a, y: t.y + 1.1 }); return out }),
  ...[19, 22, 25, 28].map((y, i) => ({ x: 8.7 + i % 2 * 1.9, y, z: -21 })),
])

// ---- Bumping into it ---------------------------------------------------------------------------
export const siloSolids: Solid[] = [...siloBlocks.map(({ skin: _s, tint: _t, faces: _f, unseen: _u, ...s }) => s), ...move(solids), ...solidProps(siloProps)]
const near = solidGrid(siloSolids, SILO.x, SILO.z)
/** Which part of it somewhere is in, or null for solid rock */
export function siloZone(x: number, y: number, z: number, slack = 0.02): string | null {
  const px = x - SILO.x, pz = z - SILO.z
  if (Math.hypot(px, pz) < SILO.r + slack && y < SILO.top) return 'shaft'
  for (const r of ZONES) if (px > r.x0 - slack && px < r.x1 + slack && pz > r.z0 - slack && pz < r.z1 + slack && y > r.y0 - 0.6 && y < r.y1 + 0.2) return r.id
  return null
}
/** The ground, or the bottom of the trench */
const under = (p: { x: number; z: number }) => Math.hypot(p.x - SILO.x, p.z - SILO.z) < SILO.pit.r ? -SILO.pit.deep : 0
export function siloContact(point: Vector3): Vector3 | null {
  if (point.y < under(point) + 0.12) return new Vector3(0, 1, 0)
  if (point.y > SILO.doors - 0.12) return new Vector3(0, -1, 0)
  return solidContact(point, near(point))
}
export const siloFloor = (position: Vector3) => Math.max(under(position), solidFloor(position, position.y, near(position)))
export function collideSilo(position: Vector3, previous: Vector3, velocity: Vector3, height: number, radius = BODY_RADIUS): number {
  if (position.y > SILO.doors - height) { position.y = SILO.doors - height; velocity.y = Math.min(0, velocity.y) }
  const { floor } = collideSolids(position, previous, velocity, near(previous), height, radius)
  // Nobody is ever left inside the rock
  if (!siloZone(position.x, position.y, position.z) && siloZone(previous.x, previous.y, previous.z)) { position.x = previous.x; position.z = previous.z; velocity.x = velocity.z = 0; return Math.max(under(position), solidFloor(position, previous.y, near(previous), radius)) }
  return Math.max(under(position), floor)
}
const drop = new Vector3()
/** What something falling here lands on */
export function siloDeck(x: number, y: number, z: number) { drop.set(x, y, z); return Math.max(under(drop), solidFloor(drop, y - 0.27, near(drop), 0.01)) }
