import { useEffect } from 'react'
import { Quaternion, Vector3 } from 'three'
import { deckUnder, mallContact } from './mall'
import { inLiner, LINER } from './liner'
import { inSilo, SILO } from './silo'
import { inPark, PARK } from './park'
import { ARCADE, inArcade } from './arcade'
import { inWarzone, WARZONE } from './warzone'
import { inLaboratory, LAB } from './laboratory'
import { inManor, MANOR } from './manor'
import { inStreet, STREET } from './stripmall'
import { inWest, WEST } from './wildwest'
import { inSandbox, SANDBOX } from './sandbox'
import { smoke } from './burstsOf'
import { dryness, faceOf, lieOn, MIRRORED, Ring, runOf, skid, Strand, TILE, type Touch } from './gore'
import { litterOf, MANNERS, type Litter } from './goreShapes'
import type { Ground } from './ground'
import { ease } from './ease'
import { FEEL } from './tuning'

/** Shared, fixed-size pools for everything that bleeds: the dummy, the goose and his victims. */
const DROPS = 2000, CHUNKS = 300, ORGANS = 80, STRANDS = 60, DRIPS = 60
/** Specks go quickest, so the big splats, pools, runs down walls and what people have walked about do not have to share with them */
const SMALL = new Ring(0, 320), BIG = new Ring(320, 230), POOLS = new Ring(550, 85), RUNS = new Ring(635, 175), PRINTS = new Ring(810, 190), SPLATS = 1000
/** The most of any one thing that a single call may ask for, so that one bad moment never empties a whole pool */
const MOST_SPRAY = 620, MOST_GIBS = 170
const FLOOR = 0.031 // Just above the deck's trim, so splats are never hidden by it
/** Where drops hit a wall. The cargo ship is no simple box, so there they only ever land on the deck. */
const ROOMS = { ship: { x: 8.68, front: -17.7, back: 15.7 }, cargo: { x: 60, front: -70, back: 70 }, mall: { x: 45.95, front: -57.95, back: 145.4 }, /** Everywhere else. It has its own idea of where the walls are, and says so (./ground.ts). */ open: { x: 1e6, front: -1e6, back: 1e6 } }
/** The far end of wherever this is: the silo is on the same map as the mall, out beyond the end of it */
const frontOf = (z: number) => WALLS !== ROOMS.mall ? WALLS.front : inSilo(z) ? SILO.z - 27 : inLiner(z) ? LINER.z + LINER.bow - 3 : inPark(z) ? PARK.z - 96 : inArcade(z) ? ARCADE.z + ARCADE.north : inWarzone(z) ? WARZONE.z - WARZONE.south : inLaboratory(z) ? LAB.z - LAB.south : inStreet(z) ? STREET.z - STREET.south : inWest(z) ? WEST.z - WEST.south : inManor(z) ? MANOR.z - MANOR.south : inSandbox(z) ? SANDBOX.z - SANDBOX.half : WALLS.front
/** The mall has an upstairs, and the silo has six of them. Everywhere else the deck is at nothing. */
const DECKS: Partial<Record<keyof typeof ROOMS, (x: number, y: number, z: number) => number>> = { mall: deckUnder }
/** Everything else in there there is to hit, on the way to the floor */
const TOUCH: Partial<Record<keyof typeof ROOMS, Touch>> = { mall: mallContact }
let touch: Touch | undefined
let deckAt: ((x: number, y: number, z: number) => number) | undefined
const deckOf = (p: Vector3) => deckAt ? deckAt(p.x, p.y, p.z) : 0
let WALLS = ROOMS.ship

export interface Drop { position: Vector3; velocity: Vector3; size: number; life: number; /** The last place it was known to be in the clear */ seen: Vector3; clear: boolean; /** The floor under it, when anybody last looked. Not a number until somebody has. */ deck: number; /** Off a ceiling, on its own */ drip: boolean }
/** One flat mark. It lies along its own Y, `long` times as far as it is wide. */
export interface Splat { position: Vector3; turn: Quaternion; size: number; full: number; growth: number; age: number; tile: number; alive: boolean; long: number; /** 0 to 1: how much of it there is left to see */ strength: number; /** Something will be wanting its place shortly */ going: boolean; /** Runs: where it started, which way is down, and how far that is */ top: Vector3; down: Vector3; far: number; /** The floor at the bottom of it */ foot: number; /** Whoever draws it has not seen it like this yet */ fresh: boolean; done: boolean }
/** Pieces of him that are recognisably something */
export const ORGAN_KINDS = ['heart', 'liver', 'kidney', 'lung', 'eye', 'rib', 'brain', 'tooth', 'gut'] as const
export type OrganKind = typeof ORGAN_KINDS[number]
export interface Chunk { position: Vector3; velocity: Vector3; turn: Quaternion; spin: Vector3; size: number; alive: boolean; resting: boolean; shade: number; kind: Litter; age: number; /** Seconds it has left on a wall, or 0 for not being on one */ stuck: number; slid: number; /** What it is leaving behind it on the way down */ trail: number; lie: Quaternion; seen: Vector3 }
export interface Organ extends Chunk { kind: OrganKind }
/** Somewhere on a ceiling that has not finished */
export interface Drip { at: Vector3; left: number; wait: number; every: number }

const drops: Drop[] = Array.from({ length: DROPS }, () => ({ position: new Vector3(), velocity: new Vector3(), size: 0, life: 0, seen: new Vector3(), clear: false, deck: NaN, drip: false }))
const splats: Splat[] = Array.from({ length: SPLATS }, () => ({ position: new Vector3(), turn: new Quaternion(), size: 0, full: 0, growth: 1, age: 0, tile: 0, alive: false, long: 1, strength: 1, going: false, top: new Vector3(), down: new Vector3(), far: 0, foot: 0, fresh: false, done: true }))
const newChunk = (): Chunk => ({ position: new Vector3(), velocity: new Vector3(), turn: new Quaternion(), spin: new Vector3(), size: 0, alive: false, resting: false, shade: 0, kind: 'meat', age: 0, stuck: 0, slid: 0, trail: -1, lie: new Quaternion(), seen: new Vector3() })
const chunks: Chunk[] = Array.from({ length: CHUNKS }, newChunk), organs: Organ[] = Array.from({ length: ORGANS }, () => ({ ...newChunk(), kind: 'heart' as const })), loose: Chunk[] = [...chunks, ...organs]
const strands = Array.from({ length: STRANDS }, () => new Strand()), drips: Drip[] = Array.from({ length: DRIPS }, () => ({ at: new Vector3(), left: 0, wait: 0, every: 1 }))
/** Half-thickness each organ rests on */
const ORGAN_SIZE: Record<OrganKind, number> = { heart: 0.05, liver: 0.045, kidney: 0.035, lung: 0.045, eye: 0.034, rib: 0.014, brain: 0.05, tooth: 0.01, gut: 0.03 }
/** Longer than they are wide, and nothing stops standing on its end */
const LONG: Partial<Record<Litter, true>> = { splinter: true, spine: true, tooth: true }
const next = { drop: 0, chunk: 0, organ: 0, strand: 0, drip: 0, look: 0, turn: 0 }
const spinTurn = new Quaternion(), axis = new Vector3(), up = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), way = new Vector3(), face = new Vector3(), normal = new Vector3(), still = new Vector3(), probe = new Vector3(), from = new Vector3(), flung = new Vector3(), clearing = new Vector3(), landed = new Vector3(), facing = new Vector3()
/** How many places in the air may be asked about in one frame. There are a thousand solid things in some of these. */
const LOOKS = 150
/** Anybody who wants to know when somebody comes apart near them */
const near = new Set<(at: Vector3, much: number) => void>()

function jitter(out: Vector3, amount: number) {
  out.x += (Math.random() - 0.5) * amount; out.y += (Math.random() - 0.5) * amount; out.z += (Math.random() - 0.5) * amount
  return out
}

/** The one way anything flat gets on to anything. Everything on a surface starts here. */
function mark(ring: Ring, at: Vector3, facing: Vector3, along: Vector3, { full, growth, long = 1, tile, spin = 0, strength = 1, start = 0.01 }: { full: number; growth: number; long?: number; tile: number; spin?: number; strength?: number; start?: number }) {
  const i = ring.take(), s = splats[i]
  // A hair of height for each one stops overlapping ones from flickering
  s.position.copy(at).addScaledVector(facing, (i % 60) * 0.00012); lieOn(facing, along, s.turn, spin)
  s.full = full; s.growth = growth; s.size = start; s.age = 0; s.tile = tile; s.long = long; s.strength = strength; s.alive = s.fresh = true; s.going = s.done = false; s.far = 0
  // Whatever is next but a few had better start going
  for (let k = 0; k < 6; k++) splats[ring.from + (ring.head + k) % ring.size].going = true
  s.going = false
  return s
}
const splat = (at: Vector3, facing: Vector3, full: number, growth: number) => mark(full > 0.11 ? BIG : SMALL, at, facing, still, { full, growth, tile: TILE.splat + Math.floor(Math.random() * 4), spin: Math.random() * Math.PI * 2, start: growth > 5 ? full * 0.5 : 0.01 })

/** Whatever is under a place and still wet, deepest first */
function poolAt(x: number, y: number, z: number, share = 0.62): Splat | null {
  let best: Splat | null = null
  for (let i = POOLS.from; i < POOLS.from + POOLS.size; i++) { const s = splats[i]; if (s.alive && Math.abs(s.position.y - y) < 0.09 && Math.hypot(s.position.x - x, s.position.z - z) < s.size * share && (!best || s.size > best.size)) best = s }
  return best
}
/** More for a pool. It gets wider by however much that is, and it has to start drying all over again. */
function feed(pool: Splat, size: number) { pool.full = Math.min(1.9, Math.sqrt(pool.full ** 2 + size ** 2)); pool.age *= Math.max(0.3, 1 - size * 3); pool.growth = Math.max(pool.growth, 0.3); pool.done = false; pool.fresh = true }

/** Down a wall, from wherever it landed, for as long as there is any */
function run(at: Vector3, facing: Vector3, wide: number, far: number) {
  const most = at.y - deckOf(at) - FLOOR; if (most < 0.06) return
  const s = mark(RUNS, at, facing, up, { full: wide, growth: 0, tile: TILE.run, start: wide }); s.top.copy(s.position); s.down.copy(DOWN).addScaledVector(facing, facing.y).normalize(); s.far = Math.min(far, most); s.foot = deckOf(s.top) + FLOOR + 0.03; s.long = 1
}
/** How many more of each there is room for just now. One bad moment is not allowed to wipe out what it did half a second ago. */
const FULL = { big: 150, small: 260, runs: 120 }, room = { ...FULL }
/** How much of it there is wall for. Nothing hangs in the air off the side of a machine. */
function fits(at: Vector3, facing: Vector3, full: number) {
  if (!touch) return 1
  axis.set(facing.z, 0, -facing.x); if (axis.lengthSq() < 0.01) axis.set(1, 0, 0); axis.normalize(); way.crossVectors(facing, axis)
  for (const share of [1, 0.55, 0.3]) { let on = true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (on) on = !!touch(from.copy(at).addScaledVector(facing, -0.05).addScaledVector(axis, a * full * share).addScaledVector(way, b * full * share)); if (on) return share }
  return 0.25
}
/** A drop has got to something. What it leaves depends on how it was going at the time. */
function land(at: Vector3, facing: Vector3, going: Vector3, size: number, drip = false) {
  let full = Math.min(0.42, size * (7 + Math.random() * 9)); const flat = facing.y > 0.7
  if (flat) {
    const pool = poolAt(at.x, at.y, at.z)
    if (pool) { feed(pool, full * 0.16); return }
    if (drip) { blood.pool(at, 0.07 + size * 3, true); return }
  }
  if (!flat && full > 0.09) full *= fits(at, facing, full)
  // The floor always gets plenty. It is walls and ceilings that are worth keeping a place for.
  if (full > 0.11) { if (room.big < (flat ? 45 : 1)) full = 0.05 + Math.random() * 0.05; else room.big-- }
  if (full <= 0.11) { if (room.small < 1) return; room.small-- }
  const long = Math.min(3, skid(going, facing, way)), slid = long > 1.55 && full > 0.03
  mark(full > 0.11 ? BIG : SMALL, at, facing, way, { full: full / Math.sqrt(long), growth: 14, long, tile: (slid ? TILE.streak : TILE.splat) + Math.floor(Math.random() * (slid ? 2 : 4)), spin: slid ? (Math.random() - 0.5) * 0.2 : long > 1.15 ? 0 : Math.random() * 6.3, start: full * 0.5 })
  if (full < 0.075) return
  if (Math.abs(facing.y) < 0.5) { if (room.runs >= 1 && Math.random() < (full > 0.11 ? 0.7 : 0.3)) { room.runs--; run(probe.copy(at).setY(at.y - full * 0.2), facing, 0.01 + full * (0.05 + Math.random() * 0.07), 0.12 + Math.random() ** 2 * full * 7) } }
  else if (facing.y < -0.5 && Math.random() < 0.5) hang(at, full)
}
/** Up there, it is only a matter of time */
function hang(at: Vector3, much: number) { const d = drips[next.drip++ % DRIPS]; d.at.copy(at); d.left = 6 + much * 90 * Math.random(); d.every = 0.12 + Math.random() * 0.3; d.wait = d.every }
/** The front of whatever is at a place in the air, if it is in something. `clear` is anywhere it was not. */
function surface(at: Vector3, clear: Vector3 | null): boolean {
  const hit = touch?.(at); if (!hit) return false
  normal.copy(hit); probe.copy(at)
  if (clear) from.copy(clear); else from.copy(at).addScaledVector(normal, 0.24)
  faceOf(touch!, from, probe, normal, face); face.addScaledVector(normal, 0.006)
  return true
}
/** Off the outside of the map, which is not in the list of things there are to hit */
function outside(p: Vector3) {
  if (Math.abs(p.x) > WALLS.x) { normal.set(-Math.sign(p.x), 0, 0); p.x = Math.sign(p.x) * WALLS.x } else if (p.z < frontOf(p.z) || p.z > WALLS.back) { normal.set(0, 0, p.z < 0 ? 1 : -1); p.z = p.z < 0 ? frontOf(p.z) : WALLS.back } else return false
  return true
}
const hazed = { at: -1, left: 0 }
/** Wet, and going quickly enough that some of it never comes down as drops */
function haze(at: Vector3, direction: Vector3, count: number, speed: number) {
  if (speed < 4.4 || count < 6) return
  // One thing happening makes one cloud, however many calls it takes
  if (blood.time - hazed.at > 0.12) hazed.left = 9
  hazed.at = blood.time; const many = Math.min(hazed.left, 1 + Math.round(count / 30), Math.round(5 * ease.level)); hazed.left -= many
  if (many > 0) smoke(at, way.copy(direction).normalize().multiplyScalar(speed * 0.16).setY(way.y * 0.6 + 0.12), { many, size: 0.09 + Math.min(0.12, count * 0.0011), grows: 0.55 + speed * 0.05, life: 1.1, colour: [0.016, 0.045, 0.17], alpha: count < 12 ? 0.12 : 0.17, wide: 0.14 })
  // And it goes on whatever is behind them, as a great many dots
  if (count < 20 || !touch) return
  way.copy(direction).normalize()
  for (let far = 0.3; far < 3; far += 0.27) if (surface(axis.copy(at).addScaledVector(way, far), far > 0.3 ? still.copy(axis).addScaledVector(way, -0.27) : null)) { mark(SMALL, face, normal, way, { full: 0.12 + far * 0.13, growth: 0, tile: TILE.spray, start: 0.12 + far * 0.13, spin: Math.random() * 6.3 }); break }
  still.set(0, 0, 0)
}

export const blood = {
  drops, splats, chunks, organs, strands, drips, near,
  /** Seconds. What everything wet is dated by, so nothing has to be told every frame that it is a bit drier. */
  time: 0,
  /** Which map it is being kept inside */
  room: 'ship' as keyof typeof ROOMS,
  /** And what everybody else who is on it says they are on */
  map: 'ship',
  /** What there is to stand on, under a place */
  deck(x: number, y: number, z: number) { return deckAt ? deckAt(x, y, z) : 0 },
  /** Throw droplets from a point along a direction (metres per second). */
  spray(at: Vector3, direction: Vector3, { count = 12, speed = 2.4, spread = 0.6, size = 0.012 } = {}) {
    // A drip is a drip. Anything more than that comes out as hard as the dial says.
    const many = count < 3 ? count : Math.min(MOST_SPRAY, Math.round(count * FEEL.gore.blood * ease.level)), thick = FEEL.gore.thick
    for (let i = 0; i < many; i++) {
      const drop = drops[next.drop++ % DROPS]
      drop.position.copy(at); drop.clear = drop.drip = false; drop.deck = NaN
      jitter(drop.velocity.copy(direction).normalize(), spread * 2).normalize().multiplyScalar(speed * (0.45 + Math.random() * 0.75))
      drop.size = size * thick * (0.22 + Math.random() ** 3 * 0.95)
      drop.life = 4
    }
    haze(at, direction, count, speed)
    if (count >= 20) for (const tell of near) tell(at, count * size)
  },
  /** A burst in every direction, mostly upward */
  burst(at: Vector3, count: number, speed = 2.6, size = 0.014) {
    blood.spray(at, up, { count, speed, spread: 1.3, size })
    // Nothing goes off that hard and is only wet
    if (count >= 50 && speed >= 5) { blood.gibs(at, Math.min(12, Math.round(count / 9)), speed * 0.6); if (count < 200) blood.pool(at, 0.3 + count * 0.003) }
    if (count >= 80) blood.paint(at, 2 + Math.min(2.4, speed * 0.35), Math.min(16, Math.round(count / 14)))
  },
  /** Whatever has been pulled off somebody, leaking: harder with each beat of the heart, and a puddle under it. Call it every frame. */
  leak(at: Vector3, aim: Vector3, dt: number, /** 1 is an arm */ power = 1) {
    const beat = Math.max(0, Math.sin(performance.now() / 1000 * 7.5 + at.x * 0.2)) ** 3, owed = dt * power * (7 + beat * 46)
    const count = Math.floor(owed) + (Math.random() < owed % 1 ? 1 : 0)
    if (count) blood.spray(at, aim, { count, speed: 0.35 + beat * 1.5 * Math.min(1, power), spread: 0.35, size: 0.013 + 0.006 * power })
    if (Math.random() < dt * power * 0.55) blood.pool(at, 0.1 + Math.random() * 0.16 * power)
  },
  /** Blood that slowly spreads across the deck below a point */
  pool(at: Vector3, size: number, /** It landed exactly there */ exact = false) {
    const wide = exact ? 0 : 0.12 + size * 0.22, x = at.x + (Math.random() - 0.5) * wide, z = at.z + (Math.random() - 0.5) * wide, y = deckOf(at) + FLOOR, there = exact ? at.y : y
    // Over a pit there is nothing for it to be a pool on
    if (!Number.isFinite(there) || at.y - there > 30) return
    let over = 0, first: Splat | null = null
    for (let i = POOLS.from; i < POOLS.from + POOLS.size; i++) { const s = splats[i]; if (!s.alive || Math.abs(s.position.y - there) > 0.09) continue; const far = Math.hypot(s.position.x - x, s.position.z - z); if (far < Math.max(s.full, size) * 0.7) { over++; if (!first || s.full > first.full) first = s } }
    // Into one that is there already, unless that would leave it looking like a coin
    if (first && (over > 2 || size < first.full * 0.6)) { feed(first, size * 0.5); return }
    mark(POOLS, still.set(x, there, z), up, way.set(0, 0, 0), { full: size, growth: 0.32, tile: TILE.pool + Math.floor(Math.random() * 2), spin: Math.random() * 6.3, start: size * 0.3, long: 0.8 + Math.random() * 0.4 }); still.set(0, 0, 0)
  },
  /** How wet it is under somebody's hem or the palm of a hand: 0 is dry, or was a while ago */
  wetAt(x: number, y: number, z: number): number {
    const pool = poolAt(x, y, z, 0.75); if (pool) return 1 - dryness(pool.age, pool.full)
    for (let i = BIG.from; i < BIG.from + BIG.size; i++) { const s = splats[i]; if (s.alive && s.full > 0.14 && s.age < 20 && Math.abs(s.position.y - y) < 0.09 && Math.hypot(s.position.x - x, s.position.z - z) < s.size * 0.6) return 0.55 * (1 - dryness(s.age, s.full)) }
    return 0
  },
  /** The front of whatever a hand is on, and which way that faces. Says whether it is on anything. */
  front(at: Vector3, out: Vector3, facing: Vector3): boolean { if (!surface(at, null)) return false; out.copy(face); facing.copy(normal); return true },
  /** The mark of something that was pressed on a surface. `along` is the way its fingers, or its toes, were pointing. */
  print(at: Vector3, facing: Vector3, along: Vector3, what: 'hand' | 'claw' | 'foot', wide: number, strength: number, left = false) { mark(PRINTS, at, facing, along, { full: wide, growth: 0, tile: TILE[what] + (left ? MIRRORED : 0), start: wide, strength, spin: (Math.random() - 0.5) * 0.24 }) },
  /** The mark of something that was dragged from one place to another */
  smear(a: Vector3, b: Vector3, facing: Vector3, wide: number, strength: number) {
    const far = way.copy(b).sub(a).length(); if (far < 0.02) return
    mark(PRINTS, probe.copy(a).add(b).multiplyScalar(0.5), facing, way, { full: wide, growth: 0, long: Math.max(0.5, far * 0.95 / wide), tile: TILE.smear + Math.floor(Math.random() * 2) + (Math.random() < 0.5 ? MIRRORED : 0), start: wide, strength })
  },
  /** Whatever is nearest to a place in the air, hit with something wet. Nothing happens if there is nothing there. */
  slap(at: Vector3, going: Vector3, size: number) { if (surface(at, null)) land(face, normal, going, size) },
  /** All over everything round about, all at once: looks outwards every way there is, and whatever it finds first gets a faceful, and runs */
  paint(at: Vector3, reach: number, many: number, size = 0.032) {
    const rays = Math.round(many * FEEL.gore.paint); if (!touch) return
    for (let i = 0; i < rays; i++) {
      const a = (i + Math.random()) / rays * Math.PI * 2, rise = (Math.random() - 0.35) * 1.5
      flung.set(Math.sin(a), rise, Math.cos(a)).normalize(); clearing.copy(at)
      for (let far = 0.25; far < reach; far += 0.22) {
        if (!surface(way.copy(at).addScaledVector(flung, far), clearing)) { clearing.copy(at).addScaledVector(flung, far); continue }
        // The floor gets plenty as it is
        if (normal.y < 0.7) { landed.copy(face); facing.copy(normal); land(landed, facing, flung.multiplyScalar(6), size * (1 - far / reach * 0.55) * (0.6 + Math.random() * 0.7)) }
        break
      }
    }
  },
  /** Lumps of flesh that tumble, land and stay */
  gibs(at: Vector3, some: number, speed = 2) {
    const count = Math.min(MOST_GIBS, Math.round(some * FEEL.gore.bits))
    for (let i = 0; i < count; i++) {
      const chunk = chunks[next.chunk++ % CHUNKS]
      jitter(chunk.position.copy(at), 0.08)
      jitter(chunk.velocity.set(0, speed * (0.6 + Math.random() * 0.6), 0), speed * 1.5)
      chunk.kind = litterOf(Math.random()); chunk.size = chunk.kind === 'tooth' ? 0.012 : (0.014 + Math.random() ** 2 * 0.036) * (Math.random() < 0.14 ? 1.7 : 1); start(chunk) // One in seven is a proper piece
    }
    for (let i = 0; i < Math.min(12, Math.floor(count / 6 + Math.random() * 0.6)); i++) { jitter(way.set(0, speed * 0.8, 0), speed * 2); strands[next.strand++ % STRANDS].fling(at, way, 0.22 + Math.random() ** 2 * 0.6, 0.006 + Math.random() * 0.01) }
  },
  /** An organ slithers out and lands with a splat */
  organ(at: Vector3, kind: OrganKind, speed = 1.6) {
    const organ = organs[next.organ++ % ORGANS]
    jitter(organ.position.copy(at), 0.06)
    jitter(organ.velocity.set(0, speed * 0.8, 0), speed * 1.7)
    organ.size = ORGAN_SIZE[kind]; organ.kind = kind; start(organ)
  },
  /** Wash some of it away: whatever is anywhere that this says it is */
  wash(where: (at: Vector3) => boolean) {
    for (const s of splats) if (s.alive && where(s.position)) { s.alive = false; s.fresh = true } for (const d of drops) if (d.life > 0 && where(d.position)) d.life = 0; for (const c of loose) if (c.alive && where(c.position)) c.alive = false; for (const s of strands) if (s.alive && where(s.at[0])) s.alive = false; for (const d of drips) if (d.left > 0 && where(d.at)) d.left = 0
  },
  /** Wash everything away */
  clear() {
    drops.forEach(drop => { drop.life = 0 }); splats.forEach(s => { s.alive = false; s.fresh = true }); loose.forEach(c => { c.alive = false }); strands.forEach(s => { s.alive = false }); drips.forEach(d => { d.left = 0 }); Object.assign(room, FULL)
  },
  update(dt: number) {
    blood.time += dt; room.big = Math.min(FULL.big, room.big + dt * 11); room.small = Math.min(FULL.small, room.small + dt * 24); room.runs = Math.min(FULL.runs, room.runs + dt * 9)
    // Only the big ones are worth asking about, and a different few of them each time
    let looks = LOOKS; const first = next.look, turn = ++next.turn
    for (let i = 0; i < DROPS; i++) {
      const drop = drops[i]
      if (drop.life <= 0) continue
      drop.life -= dt
      drop.velocity.y -= 9.81 * dt
      drop.velocity.multiplyScalar(Math.exp(-0.35 * dt))
      drop.position.addScaledVector(drop.velocity, dt)
      // Nothing on its way up has got to the floor, and there are a great many of these to ask about
      // and what was under one a moment ago mostly still is, so only one in three of them gets a fresh answer
      const p = drop.position, falling = drop.velocity.y <= 0; if (falling && (drop.deck !== drop.deck || (i + turn) % 3 === 0)) drop.deck = deckOf(p)
      let ground = falling ? drop.deck + FLOOR : -Infinity
      // It might have gone over the edge of it since
      if (p.y < ground) ground = (drop.deck = deckOf(p)) + FLOOR
      // It was over an upper deck a moment ago if it is only just under it now
      if (p.y < ground) {
        drop.life = 0; p.y = ground
        // Big drops always mark the deck; fine spray only sometimes, or it would push out the big splats
        if (drop.size > 0.006 || Math.random() < 0.12) land(p, up, drop.velocity, drop.size, drop.drip)
      } else if (outside(p)) { drop.life = 0; land(p, normal, drop.velocity, drop.size) }
    }
    if (touch) for (let k = 0; k < DROPS && looks > 0; k++) {
      const i = (first + k) % DROPS, drop = drops[i]; next.look = i + 1
      if (drop.life <= 0 || drop.size < 0.0055) continue
      looks--
      if (!surface(drop.position, drop.clear ? drop.seen : null)) { drop.seen.copy(drop.position); drop.clear = true; continue }
      // Leaving is not the same as arriving, or a ceiling would never let go of anything
      if (drop.velocity.dot(normal) > 0) continue
      // The floor it can find for itself
      if (normal.y > 0.7 && face.y < deckOf(drop.position) + 0.3) continue
      drop.life = 0; land(face, normal, drop.velocity, drop.size)
    }
    for (const d of drips) if (d.left > 0) {
      d.left -= dt; d.wait -= dt
      if (d.wait > 0) continue
      d.every *= 1.17; d.wait = d.every * (0.7 + Math.random() * 0.6)
      const drop = drops[next.drop++ % DROPS]; drop.position.copy(d.at); drop.position.y -= 0.03; drop.velocity.set(0, 0, 0); drop.size = 0.008 + Math.random() * 0.006; drop.life = 4; drop.drip = true; drop.clear = false; drop.deck = NaN
    }
    for (let i = 0; i < SPLATS; i++) {
      const s = splats[i]; if (!s.alive) continue
      s.age += dt
      if (s.going) { s.strength -= dt * 0.9; s.fresh = true; if (s.strength <= 0) { s.alive = false; continue } }
      if (s.done) continue
      if (s.far > 0) {
        const long = Math.max(s.full * 2, runOf(s.age, s.far, i)); s.position.copy(s.top).addScaledVector(s.down, long / 2); s.long = long / (s.full * 2); s.fresh = true
        if (s.age > 14) { s.done = true } else if (s.age < 9 && s.top.y - long < s.foot) { s.done = true; if (Math.random() < 0.6) blood.pool(s.top, 0.05 + s.full * 2) }
        continue
      }
      if (s.growth > 0) { s.size += (s.full - s.size) * (1 - Math.exp(-s.growth * dt)); s.fresh = true; if (s.full - s.size < 0.002) { s.size = s.full; s.done = true } } else s.done = true
    }
    for (const organ of organs) {
      if (!organ.alive) continue
      // Drips as it flies, then keeps leaking where it lies
      if (!organ.resting && organ.size > 0.02 && Math.random() < dt * 30) blood.spray(organ.position, up, { count: 1, speed: 0.5, size: 0.012 })
      if (organ.resting && organ.size > 0.03 && organ.age < 6 && Math.random() < dt * 0.7) blood.pool(organ.position, organ.size * 3.2)
    }
    for (const chunk of loose) if (chunk.alive) { chunk.age += dt; if (!chunk.resting) { if (chunk.stuck <= 0 && chunk.age < 2.5 && MANNERS[chunk.kind].wet > 0.6 && Math.random() < dt * 22) comet(chunk); tumble(chunk, dt) } else if (chunk.age < 60 && LONG[chunk.kind]) chunk.turn.slerp(chunk.lie, 1 - Math.exp(-12 * dt)) }
    const thin = Math.min(dt, 1 / 50)
    for (const strand of strands) strand.step(thin, at => deckOf(at) + FLOOR, clings)
  },
}
const clings = (at: Vector3, sticks: boolean) => {
  if (!surface(at, null) || normal.y > 0.7 || way.copy(at).sub(face).dot(normal) > 0.03) { if (outside(at)) { if (sticks) splat(at, normal, 0.07, 9); return true } return false }
  at.copy(face); if (sticks) splat(face, normal, 0.05 + Math.random() * 0.06, 9); return true
}
function start(chunk: Chunk) { jitter(chunk.spin.set(0, 0, 0), 22); chunk.shade = Math.random(); chunk.alive = true; chunk.resting = false; chunk.stuck = chunk.slid = chunk.age = 0; chunk.trail = -1; chunk.seen.copy(chunk.position) }
/** Anything wet that is on its way somewhere leaves a string of it all the way there */
function comet(chunk: Chunk) {
  const drop = drops[next.drop++ % DROPS]
  drop.position.copy(chunk.position); drop.velocity.copy(chunk.velocity).multiplyScalar(0.35); jitter(drop.velocity, 0.5)
  drop.size = 0.006 + Math.min(0.012, chunk.size * 0.2) * Math.random(); drop.life = 3; drop.clear = drop.drip = false; drop.deck = NaN
}
/** Turns over, bounces if it is hard, stays where it is if it is not, and comes down the wall in its own time */
function tumble(chunk: Chunk, dt: number) {
  const { bounce, sticks, slides, wet } = MANNERS[chunk.kind], p = chunk.position, v = chunk.velocity
  if (chunk.stuck > 0) {
    chunk.stuck -= dt
    const slow = 0.34 * slides * Math.exp(-chunk.age * 0.35) * (0.55 + 0.45 * Math.sin(chunk.age * 5 + chunk.shade * 9)); chunk.slid += slow * dt; p.y -= slow * dt
    const s = splats[chunk.trail]
    // Still the same mark, and not somebody else's by now
    if (s?.alive && s.top.x === chunk.seen.x && s.top.z === chunk.seen.z && chunk.slid > s.full) { s.long = chunk.slid / (s.full * 2); s.position.copy(s.top); s.position.y -= chunk.slid / 2; s.fresh = true }
    if (chunk.stuck <= 0 || p.y < deckOf(p) + chunk.size) { chunk.stuck = 0; v.set(0, -0.1, 0); chunk.trail = -2; jitter(chunk.spin, 6) }
    return
  }
  v.y -= 9.81 * dt; p.addScaledVector(v, dt)
  const turn = chunk.spin.length() * dt
  if (turn > 0) chunk.turn.premultiply(spinTurn.setFromAxisAngle(axis.copy(chunk.spin).normalize(), turn))
  let deck = deckOf(p)
  // Not twice: whatever has just come off a wall is still leaning on it
  if (chunk.trail !== -2 && (surface(p, null) || (normal.set(0, 1, 0), outside(p) && !!face.copy(p)))) {
    const off = chunk.size * 0.55 + 0.02
    if (normal.y > 0.7) deck = Math.max(deck, face.y - 0.006)
    // A hand would be touching it from here. This is a good deal smaller than a hand.
    else if (way.copy(p).sub(face).dot(normal) < off && v.dot(normal) < 0) {
      const hard = v.length()
      p.copy(face).addScaledVector(normal, off)
      if (wet > 0.3 && hard > 1.4) land(face, normal, v, (0.006 + chunk.size * 0.24) * wet)
      if (hard > 0.8 && Math.random() < sticks && chunk.size < 0.07) {
        chunk.stuck = normal.y < -0.5 ? 0.5 + Math.random() * 7 : 1 + Math.random() ** 2 * 45; chunk.age = 0; chunk.spin.set(0, 0, 0)
        if (normal.y > -0.5) { const s = mark(RUNS, face, normal, up, { full: Math.max(0.03, chunk.size * 1.5), growth: 0, tile: TILE.smear + Math.floor(Math.random() * 2), long: 0.4, start: Math.max(0.03, chunk.size * 1.5) }); s.top.copy(s.position); chunk.seen.copy(s.top); chunk.trail = splats.indexOf(s) }
        return
      }
      // Off it again, with less of everything
      v.addScaledVector(normal, -(1 + bounce) * v.dot(normal)); v.multiplyScalar(0.55 + bounce * 0.5); chunk.spin.multiplyScalar(0.6)
    }
  }
  // Wedged in between two things, which is as good as lying down
  if (chunk.age > 5 && v.lengthSq() < 0.3) { chunk.resting = true; chunk.lie.copy(chunk.turn) }
  const floor = deck + chunk.size * 0.6
  if (p.y < floor) {
    p.y = floor
    if (Math.abs(v.y) < 0.7 + bounce) {
      chunk.resting = true
      if (LONG[chunk.kind]) { axis.set(0, 1, 0).applyQuaternion(chunk.turn); way.copy(axis).setY(0); if (way.lengthSq() < 1e-4) way.set(1, 0, 0); chunk.lie.setFromUnitVectors(axis, way.normalize()).multiply(chunk.turn) }
      if (wet > 0.15) splat(axis.set(p.x, deck + FLOOR, p.z), up, chunk.size * 4.5 * (0.4 + wet * 0.6), 1.5)
    } else {
      if (wet > 0.6 && Math.hypot(v.x, v.z) > 1.6) land(axis.set(p.x, deck + FLOOR, p.z), up, v, 0.004 + chunk.size * 0.2)
      v.y *= -bounce * 1.3; v.x *= 0.4 + bounce * 0.7; v.z *= 0.4 + bounce * 0.7; chunk.spin.multiplyScalar(0.4 + bounce)
    }
  }
}

/** Keeps blood inside the map being played for as long as that map is on screen */
export function useBloodBounds(room: keyof typeof ROOMS) {
  useEffect(() => { WALLS = ROOMS[room]; deckAt = DECKS[room]; touch = TOUCH[room]; blood.room = blood.map = room; return () => { WALLS = ROOMS.ship; deckAt = touch = undefined; blood.room = blood.map = 'ship' } }, [room])
}
/** The same for anywhere that was never given a list of its own: whatever people stand on and bump into there, blood does as well */
export function useBloodGround(map: string, ground: Ground) {
  useEffect(() => { onGround(map, ground); return () => { WALLS = ROOMS.ship; deckAt = touch = undefined; blood.room = blood.map = 'ship' } }, [map, ground])
}
/** `useBloodGround`, for a test */
export function onGround(map: string, ground: Ground) {
  const known = map === 'ship' || map === 'cargo' ? map : 'open', at = new Vector3()
  WALLS = ROOMS[known]; blood.room = known; blood.map = map; touch = ground.contact
  // The ship is all on the one level, and asking about it properly is the dearest question in the game
  deckAt = map === 'ship' ? undefined : (x, y, z) => ground.floor(at.set(x, y, z))
}
/** The same thing for a test, which has nothing to mount it on */
export function boundTo(room: keyof typeof ROOMS) { WALLS = ROOMS[room]; deckAt = DECKS[room]; touch = TOUCH[room]; blood.room = blood.map = room }
