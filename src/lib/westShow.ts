import { Color, Quaternion, Vector3 } from 'three'
import { burst, smoke, sparks } from './burstsOf'
import { jolt } from './cameraFeel'
import { from, playBoomSound, playClangSound, playPaneSound, playPianoHurtSound, playRubbleSound, playTimberSound, playToppleSound, playTorrentSound } from './gameSounds'
import { WEST } from './westKit'
import { STUFF, type Fall, type Part, type Way } from './westRuin'
import { borrow, giveBack, pose, showAll } from './westPoses'
import { westTown, wildwestDeck, wildwestLight } from './wildwest'

/**
 * WHAT IT LOOKS LIKE WHEN SOMETHING GIVES. Whatever was hit comes apart there and then. Whatever was stood on it hangs about for
 * a moment, works out what has happened, and follows. Towers and trees go over in one piece, away from whoever hit them, and
 * come apart when they get there.
 */
export type Shape = Way['shape']
export const POOLS: Record<Shape, number> = { splinter: 340, shard: 130, lump: 190, stave: 90, scrap: 60 }
export interface Bit { on: boolean; at: Vector3; going: Vector3; turn: Quaternion; spin: Vector3; size: Vector3; colour: Color; floor: number; age: number; still: boolean; look: number }
export const bits = Object.fromEntries((Object.keys(POOLS) as Shape[]).map(k => [k, { next: 0, all: Array.from({ length: POOLS[k] }, (): Bit => ({ on: false, at: new Vector3(), going: new Vector3(), turn: new Quaternion(), spin: new Vector3(), size: new Vector3(), colour: new Color(), floor: 0, age: 0, still: false, look: 0 })) }])) as Record<Shape, { next: number; all: Bit[] }>
const p = new Vector3(), q = new Quaternion(), r = new Quaternion(), v = new Vector3(), w = new Vector3(), up = new Vector3(0, 1, 0), light = new Color(), LASTS = 17, rnd = (n: number) => (Math.random() - 0.5) * 2 * n
/** Where in it a bit of it is, going by what it is made of */
function inside(part: Part, out: Vector3) {
  const s = part.solids.length ? westTown.solids[part.solids[Math.floor(Math.random() * part.solids.length)]] : null; if (!s) { const b = part.box; return out.set(b.x0 + Math.random() * (b.x1 - b.x0), b.y0 + Math.random() * (b.y1 - b.y0), b.z0 + Math.random() * (b.z1 - b.z0)) }
  const x = rnd(s.hx * 0.9), z = rnd(s.hz * 0.9), c = Math.cos(s.yaw ?? 0), n = Math.sin(s.yaw ?? 0); return out.set(s.x + x * c + z * n, s.bottom + Math.random() * (s.top - s.bottom), s.z - x * n + z * c)
}
const sizes: Record<Shape, (out: Vector3) => Vector3> = { splinter: o => o.set(0.1 + Math.random() * 0.2, 0.035 + Math.random() * 0.03, 0.4 + Math.random() * 1), shard: o => o.setScalar(0.1 + Math.random() * 0.2), lump: o => o.set(0.14 + Math.random() * 0.3, 0.12 + Math.random() * 0.2, 0.14 + Math.random() * 0.3), stave: o => o.set(0.13 + Math.random() * 0.05, 0.035, 0.6 + Math.random() * 0.3), scrap: o => o.set(0.2 + Math.random() * 0.3, 0.03, 0.2 + Math.random() * 0.4) }
/** Comes to pieces, from wherever it has got to: turned that far about there, and moved */
function shatter(part: Part, way: Vector3, power: number, at?: { turn: Quaternion; about: Vector3; by: Vector3 }) {
  const { bits: many, shape, colour, dust } = STUFF[part.what], b = part.box, big = Math.max(0.35, Math.min(1.7, Math.cbrt(Math.max(0.02, (b.x1 - b.x0) * (b.y1 - b.y0) * (b.z1 - b.z0))) / 1.3)), n = Math.max(2, Math.round(many * big)), pool = bits[shape], y0 = b.y0
  const move = (o: Vector3) => at ? o.sub(at.about).applyQuaternion(at.turn).add(at.about).add(at.by) : o
  inside(part, w); move(w); wildwestLight(w.x + WEST.x, Math.max(w.y, 0.3), w.z + WEST.z, light)
  for (let i = 0; i < n; i++) {
    const o = pool.all[pool.next]; pool.next = (pool.next + 1) % pool.all.length; move(inside(part, o.at)); o.at.x += WEST.x; o.at.z += WEST.z; o.on = true; o.still = false; o.age = Math.random() * 3; o.look = 0
    o.going.copy(way).multiplyScalar((1.2 + Math.random() * 2.4) * Math.min(3, power)).add(v.set(rnd(1.6), 0.8 + Math.random() * 2.6, rnd(1.6))); o.turn.setFromAxisAngle(v.set(rnd(1), rnd(1), rnd(1)).normalize(), Math.random() * 6); o.spin.set(rnd(9), rnd(7), rnd(9)); sizes[shape](o.size).multiplyScalar(0.75 + big * 0.3)
    const k = 0.72 + Math.random() * 0.5; o.colour.setRGB(colour[0] * light.r * k, colour[1] * light.g * k, colour[2] * light.b * k); o.floor = wildwestDeck(o.at.x, Math.max(y0 + 0.4, o.at.y + 0.3), o.at.z)
  }
  p.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2); move(p); p.x += WEST.x; p.z += WEST.z
  if (part.what !== 'glass') smoke(p, v.copy(way).multiplyScalar(0.7).setY(0.35), { many: Math.max(1, Math.round(2.4 * big)), size: 0.55 * big + 0.16, grows: 1.3 + big, life: 2.1 + big, colour: [dust[0] * light.r * 0.8, dust[1] * light.g * 0.8, dust[2] * light.b * 0.8], alpha: 0.4, wide: 0.5 * big })
  return p
}

// ---- On its way down ------------------------------------------------------------------------------
interface Going { part: Part; slot: number; /** Seconds */ at: number; way: Vector3; /** For anything going over all together: what about, and which way */ over: { about: Vector3; axis: Vector3 } | null; drop: number; loud: boolean }
let going: Going[] = [], clock = 0
const PIANOS = new Set(westTown.parts.filter(({ what, box: b }) => what === 'crate' && [[-34.6, -12.7], [-42.6, 23.2]].some(([x, z]) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y0 < 1)).map(o => o.id)), OVER = 1.65
/** What is heard for one part of it coming apart there */
function noise(part: Part, at: Vector3, hard: number) { from(at, near => { const loud = hard * near; if (PIANOS.has(part.id)) playPianoHurtSound(loud); else switch (part.what) { case 'glass': playPaneSound(loud * 0.8); break; case 'adobe': case 'stone': playRubbleSound(loud); break; case 'iron': playClangSound(loud); break; case 'cloth': playTimberSound(loud * 0.25); break; case 'water': playTorrentSound(loud); playTimberSound(loud); break; case 'powder': playBoomSound(near); break; default: playTimberSound(loud) } }, 90) }
const eye = new Vector3(); export const watch = (at: Vector3) => { eye.copy(at) }
const shake = (at: Vector3, much: number, far: number) => { const d = at.distanceTo(eye); if (d < far) jolt(much * (1 - d / far)) }
/** Two thousand gallons, all at once, in every direction */
function spill(at: Vector3) { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; smoke(at, v.set(Math.sin(a) * 4.2, 1.2 + Math.random() * 1.6, Math.cos(a) * 4.2), { many: 2, size: 0.7, grows: 1.6, life: 1.4, colour: [0.62, 0.74, 0.8], alpha: 0.5, wide: 0.6 }) } puddles.push({ at: at.clone(), born: clock }) }
/** What is left of it on the ground */
export const puddles: { at: Vector3; born: number }[] = []
/** All of that has just gone. `at` is where it was hit, in the world, and `way` is which way whatever hit it was going. */
export function perform(falls: readonly Fall[], at: Vector3, way: Vector3, power: number) {
  let loud = 0; const flat = v.copy(way).setY(0); if (flat.lengthSq() < 1e-4) flat.set(0.6, 0, 0.8); flat.normalize(); const axis = new Vector3(flat.z, 0, -flat.x), lying = falls.filter(f => f.part.falls === 'topple' && !(f.hit && f.part.high < 0.5 && falls.length === 1 && f.part.what !== 'log')), over = lying.length ? { axis, about: new Vector3() } : null
  if (over) { let n = 0, y = 1e9; for (const { part: { box: b } } of lying) { over.about.x += (b.x0 + b.x1) / 2; over.about.z += (b.z0 + b.z1) / 2; n++; y = Math.min(y, b.y0) } over.about.x = over.about.x / n + flat.x * 0.4; over.about.z = over.about.z / n + flat.z * 0.4; over.about.y = y; w.copy(over.about).setX(over.about.x + WEST.x).setZ(over.about.z + WEST.z); if (lying.length > 1 || lying[0].part.box.y1 - lying[0].part.box.y0 > 3) from(w, near => playToppleSound(near), 120) }
  const push = way.clone().normalize()
  for (const { part, hit, after } of falls) {
    if (part.what === 'powder') { shatter(part, up, 1.6); const c = p.clone(); burst(c, 1.9); from(c, () => playBoomSound(1)); shake(c, 0.8, 26); continue }
    const lies = over && lying.some(f => f.part === part)
    if (hit && !lies) { const c = shatter(part, push, power); if (loud++ < 4) noise(part, c, Math.min(1.2, 0.6 + power * 0.2)); if (part.what === 'water') spill(c); shake(c, Math.min(0.34, power * 0.07), 12); continue }
    const slot = borrow(part.id); if (slot < 0) { shatter(part, push, 0.5); giveBack(part.id, 0); continue }
    const b = part.box, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; pose(slot, r.identity(), 0, 0, 0); going.push({ part, slot, at: clock + (lies ? 0 : after), way: push, over: lies ? over : null, drop: Math.max(0, b.y0 - wildwestDeck(x + WEST.x, Math.max(b.y0, WEST.wash + 0.5), z + WEST.z)), loud: (part.what === 'water' || loud++ < 7) })
  }
  smoke(at, v.copy(push).multiplyScalar(0.5), { many: 2, size: 0.3, grows: 1, life: 1.1, colour: [0.6, 0.48, 0.34], alpha: 0.35, wide: 0.2 })
}
/** Hit, and not impressed */
let knocked = 0
export function shrug(at: Vector3, way: Vector3, power: number, part: Part) {
  if (clock - knocked < 0.07) return; knocked = clock; const { dust, shape } = STUFF[part.what]; v.copy(way).negate().multiplyScalar(0.8).setY(0.5)
  if (part.what === 'iron') { sparks(at, v, 6, 2.4); from(at, near => playClangSound(0.4 * near), 40) } else { smoke(at, v, { many: 1, size: 0.16 + power * 0.05, grows: 0.8, life: 0.9, colour: [dust[0], dust[1] * 0.9, dust[2] * 0.8], alpha: 0.4, wide: 0.12 }); from(at, near => shape === 'lump' ? playRubbleSound(0.25 * near) : playTimberSound(0.3 * near), 40) }
  const pool = bits[shape]; for (let i = 0; i < 2; i++) { const o = pool.all[pool.next]; pool.next = (pool.next + 1) % pool.all.length; o.at.copy(at); o.on = true; o.still = false; o.look = 0; o.age = LASTS - 4; o.going.copy(v).multiplyScalar(2).add(p.set(rnd(1), rnd(1) + 1, rnd(1))); o.spin.set(rnd(9), rnd(9), rnd(9)); sizes[shape](o.size).multiplyScalar(0.4); wildwestLight(at.x, at.y, at.z, light); const c = STUFF[part.what].colour; o.colour.setRGB(c[0] * light.r, c[1] * light.g, c[2] * light.b); o.floor = wildwestDeck(at.x, at.y + 0.2, at.z) }
}
/** A frame of it */
export function play(dt: number) {
  clock += dt
  if (going.length) going = going.filter(g => {
    const t = clock - g.at; if (t < 0) return true; const { box: b } = g.part, x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2, z = (b.z0 + b.z1) / 2
    if (g.over) { const a = Math.min(1, t / OVER) ** 2.3 * Math.PI * 0.49; q.setFromAxisAngle(g.over.axis, a); const { about: o } = g.over; if (t < OVER) { pose(g.slot, q, o.x, o.y, o.z); return true } const c = shatter(g.part, g.way, 1.1, { turn: q, about: o, by: w.set(0, 0, 0).clone() }); if (g.part.what === 'water') spill(c.clone().setY(o.y + 0.5)); if (g.loud) { noise(g.part, c, 0.7); shake(c, 0.45, 24) } }
    else { const fell = 4.9 * t * t, lean = Math.min(0.5, t * 0.6) * ((g.part.id % 5) - 2) * 0.4; q.setFromAxisAngle(v.set(g.way.z || 0.3, 0, -g.way.x || 0.2).normalize(), lean); if (fell < g.drop) { pose(g.slot, q, x, y, z, g.way.x * t * 0.5, -fell, g.way.z * t * 0.5); return true } const c = shatter(g.part, up, 0.55, { turn: q, about: new Vector3(x, y, z), by: new Vector3(g.way.x * t * 0.5, -g.drop, g.way.z * t * 0.5) }); if (g.loud) { noise(g.part, c, 0.62); shake(c, 0.2, 12) } }
    giveBack(g.part.id, g.slot); return false
  })
  for (const { all } of Object.values(bits)) for (const o of all) {
    if (!o.on) continue; o.age += dt; if (o.age > LASTS) { o.on = false; continue } if (o.still) continue
    o.going.y -= 9.8 * dt; o.at.addScaledVector(o.going, dt); const turn = o.spin.length() * dt; if (turn > 1e-4) o.turn.premultiply(q.setFromAxisAngle(v.copy(o.spin).normalize(), turn))
    if ((o.look += dt) > 0.3 && o.going.y < 0) { o.look = 0; o.floor = wildwestDeck(o.at.x, o.at.y + 0.25, o.at.z) }
    const rest = o.floor + o.size.y * 0.5 + 0.01; if (o.at.y < rest) { o.at.y = rest; if (o.going.y < -1.1) { o.going.y *= -0.3; o.going.x *= 0.55; o.going.z *= 0.55; o.spin.multiplyScalar(0.5) } else { o.going.set(0, 0, 0); o.still = true; /* Flat on its back, whichever way it was pointing */ v.set(0, 0, 1).applyQuaternion(o.turn); o.turn.setFromAxisAngle(up, Math.atan2(v.x, v.z)) } }
  }
}
/** How much of one there still is to see */
export const left = (o: Bit) => o.on ? Math.min(1, (LASTS - o.age) / 1.4) : 0
/** Nothing ever happened */
export function clearShow() { going = []; puddles.length = 0; for (const { all } of Object.values(bits)) for (const o of all) o.on = false; showAll() }
export const busy = () => going.length > 0 || Object.values(bits).some(b => b.all.some(o => o.on))
