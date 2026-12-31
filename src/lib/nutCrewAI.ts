import { Vector3 } from 'three'
import { castRay } from './cargoLayout'
import { NUTS, type NutKind } from './nutNews'
import { COSTS, GalleySecurityOffice, OUTAGE, readOffice, type OfficeState } from './galleySecurityOffice'
import { AT_WINDOW, CAMS, DOORS, doorSolids, DUCT, isUpstairs, nutFloor, nutNav, POSTS, roomUp, RUN_UP, screensUp, UP, type Spot } from './nuthouse'

/**
 * THE STAFF. Four of them, and they were never told the place had shut.
 *
 * Mr. Peanut only moves when nobody is looking. Wally drums, and then he runs. Sammy goes where the ducts go, unless he can hear
 * children. Pip comes to the window and waits, and does not like a torch in his face.
 *
 * One player's game does all their thinking, on the same mesh and at the same time as everybody else's. The rest are told.
 */
export { NUTS, type NutKind } from './nutNews'
export const NUT_FACTS: Record<NutKind, { name: string; health: number; /** Across the middle, and to the top */ wide: number; tall: number; walk: number }> = {
  peanut: { name: 'Mr. Peanut', health: 160, wide: 0.44, tall: 2.1, walk: 2.5 }, wally: { name: 'Wally the Walnut', health: 140, wide: 0.5, tall: 1.75, walk: 1.9 },
  sammy: { name: 'Sammy Cashew', health: 90, wide: 0.36, tall: 1.5, walk: 2.2 }, pip: { name: 'Pip the Pistachio', health: 60, wide: 0.32, tall: 1.2, walk: 3 },
}
/** Between them, for one of them, in DNA. Either end can happen. */
export const bounty = (random: () => number = Math.random) => 50 + Math.min(50, Math.floor(random() * 51))
export const NUT = {
  respawn: 60, /** Seconds from being got hold of to that being that */ attack: 0.9, reach: 1.05, /** After somebody first comes up the stairs, before anybody clocks on */ grace: 9,
  /** Mr. Peanut: how far off to one side still counts as looking, as a cosine, and how far away */ seen: 0.62, sees: 17, waits: 6, sulks: 11,
  /** Wally: seconds of drumming, metres a second, and how long he has a sit down for */ drums: 3.2, charge: 7.5, rests: [15, 26],
  /** Sammy: seconds in the kitchen, and seconds in the duct */ cooks: [13, 22], duct: 7.5,
  /** Pip: seconds hiding, seconds at the window, and seconds of torch he will put up with */ hides: [14, 24], window: 9, torch: 0.35, bolts: 6,
} as const

/** What one of them is up to. `still` is only ever Mr. Peanut, and only ever because of you. */
export const NUT_MODES = ['idle', 'walk', 'still', 'wait', 'drum', 'charge', 'bang', 'duct', 'window', 'flee', 'gloat', 'attack', 'dead'] as const
export type NutMode = typeof NUT_MODES[number]
export interface NutState extends Spot { kind: NutKind; y: number; yaw: number; mode: NutMode; /** Seconds of that so far */ time: number; health: number; /** How many times they have been taken apart */ life: number; /** How many people they have got */ kills: number; /** Who they have hold of */ target?: string; /** Who took them apart, and what for */ by?: string; pay?: number }
export interface Patron extends Spot { id: string; /** Their feet */ y: number; /** Which way they are looking */ ax: number; ay: number; az: number; /** Out of it: dead, or on the way */ down?: boolean }
export interface NightState { nuts: NutState[]; office: OfficeState }

/** There, and in one piece */
export const shootable = (n: Pick<NutState, 'mode'>) => n.mode !== 'dead' && n.mode !== 'duct'
const from = new Vector3(), aim = new Vector3(), metres = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z)
/** Whether there is nothing in the way, between two heights off that floor */
export function clearUp(a: Spot, b: Spot, high = 0.95, low = high): boolean {
  const far = Math.hypot(b.x - a.x, low - high, b.z - a.z); if (far < 0.05) return true
  return castRay(from.set(a.x, UP + high, a.z), aim.set((b.x - a.x) / far, (low - high) / far, (b.z - a.z) / far), far, screensUp) >= far - 0.02
}
const inOffice = (p: Spot) => roomUp(p.x, p.z)?.id === 'office'
/** Something with a face, looked at */
export function watched(p: Patron, at: Spot, tall = 1.2): boolean {
  const dx = at.x - p.x, dy = UP + tall - (p.y + 0.85), dz = at.z - p.z, far = Math.hypot(dx, dy, dz); if (far > NUT.sees) return false
  if (far > 0.5 && (dx * p.ax + dy * p.ay + dz * p.az) / far < NUT.seen) return false
  return clearUp(p, at, 0.85, tall)
}
/** On one of the monitors, which counts */
export function filmed(cam: number, at: Spot): boolean {
  const c = CAMS[cam - 1]; if (!c) return false
  const [x, y, z] = c.at, lx = c.look[0] - x, ly = c.look[1] - y, lz = c.look[2] - z, dx = at.x - x, dy = UP + 1.2 - y, dz = at.z - z, far = Math.hypot(dx, dy, dz)
  return (dx * lx + dy * ly + dz * lz) / far / Math.hypot(lx, ly, lz) > 0.7 && clearUp({ x, z }, at, y - UP, 1.2)
}

interface Mind { /** Seconds until they do whatever is next */ next: number; way: Spot[]; to: Spot | null; planned: number; side: 0 | 1; torch: number; leg: number }
type Went = 'there' | 'door' | 'going'
const between = ([low, high]: readonly [number, number], random: () => number) => low + (high - low) * random()

export class NutCrew {
  readonly office = new GalleySecurityOffice()
  states: NutState[]
  private minds: Record<NutKind, Mind>
  /** Seconds since the first of them came up the stairs, or nothing if there is nobody */
  private shift = -1

  constructor(private random: () => number = Math.random) {
    this.states = NUTS.map(kind => this.hired(kind, 0, 0)); this.minds = Object.fromEntries(NUTS.map(k => [k, this.fresh(k)])) as Record<NutKind, Mind>
  }
  private hired(kind: NutKind, life: number, kills: number): NutState { const { x, z, yaw } = POSTS[kind]; return { kind, x, z, y: nutFloor(x, z), yaw, mode: 'idle', time: 0, health: NUT_FACTS[kind].health, life, kills } }
  private fresh(kind: NutKind): Mind { return { next: kind === 'peanut' ? 3 : between(kind === 'wally' ? NUT.rests : kind === 'sammy' ? NUT.cooks : NUT.hides, this.random) * 0.7, way: [], to: null, planned: 0, side: this.random() < 0.5 ? 0 : 1, torch: 0, leg: 0 } }
  of(kind: NutKind) { return this.states[NUTS.indexOf(kind)] }
  adopt({ nuts, office }: NightState) { this.states = nuts.map(n => ({ ...n })); this.office.adopt(office); this.minds = Object.fromEntries(NUTS.map(k => [k, this.fresh(k)])) as Record<NutKind, Mind>; this.shift = NUT.grace }
  get told(): NightState { return { nuts: this.states, office: this.office.state } }

  /** Bullets, mostly. Says whether that was the end of them. */
  hit(kind: NutKind, worth: number, by: string): boolean {
    const n = this.of(kind); if (!shootable(n) || !(worth > 0)) return false
    n.health = Math.max(0, n.health - worth); if (n.health > 0) return false
    this.turn(n, 'dead'); n.life++; n.by = by; n.pay = bounty(this.random); n.target = undefined
    // Whoever turns the lights back on, it was not going to be him
    if (kind === 'peanut' && !this.office.lit) this.office.restore()
    return true
  }
  /** A torch, in the face. Only one of them minds. */
  flash(seconds: number) { const n = this.of('pip'); if (n.mode === 'window' || n.mode === 'wait') this.minds.pip.torch += Math.min(0.5, Math.max(0, seconds)) }

  step(dt: number, all: readonly Patron[]) {
    const people = all.filter(p => !p.down && isUpstairs(p.x, p.y, p.z))
    this.office.step(dt, people.length > 0)
    this.shift = people.length ? Math.max(0, this.shift) + dt : -1
    for (const n of this.states) {
      n.time += dt; const m = this.minds[n.kind]
      if (n.mode === 'dead') { if (n.time > NUT.respawn) { Object.assign(n, this.hired(n.kind, n.life, n.kills), { by: undefined, pay: undefined }); this.minds[n.kind] = this.fresh(n.kind) } continue }
      if (n.mode === 'attack') { if (n.time > NUT.attack + 0.5) { n.kills++; this.turn(n, 'flee'); n.target = undefined; m.next = 8; m.torch = 0; if (n.kind === 'peanut' && !this.office.lit) this.office.restore() } continue }
      if (!people.length || this.shift < NUT.grace || !this.office.lit && n.kind !== 'peanut') { this.goHome(n, m, dt, this.shift < 0 ? NUT_FACTS[n.kind].walk * 1.6 : 0); continue }
      if (n.kind === 'peanut') this.peanut(n, m, dt, people); else if (n.kind === 'wally') this.wally(n, m, dt, people); else if (n.kind === 'sammy') this.sammy(n, m, dt, people); else this.pip(n, m, dt, people)
      n.y = nutFloor(n.x, n.z)
    }
  }

  // ---- What each of them is like
  private peanut(n: NutState, m: Mind, dt: number, people: readonly Patron[]) {
    const { office } = this
    if (!office.lit) {
      // Everything is open. He takes his time, and then he does not, and it makes no difference who is looking.
      const dark = office.state.dark
      if (dark < OUTAGE.quiet) return
      if (dark < OUTAGE.quiet + OUTAGE.tune) { if (n.mode !== 'gloat') { this.turn(n, 'gloat'); n.x = DOORS[0].x; n.z = DOORS[0].out.z; n.yaw = 0 } return }
      const near = this.nearest(n, people); this.turn(n, 'charge'); this.go(n, m, near, 5, dt); this.grab(n, people); return
    }
    if (n.mode === 'gloat' || n.mode === 'charge') this.turn(n, 'walk')
    if (people.some(p => watched(p, n)) || filmed(office.state.cam, n)) { this.turn(n, 'still'); return }
    if (n.mode === 'flee') { if (this.go(n, m, POSTS.peanut, NUT_FACTS.peanut.walk * 1.4, dt) === 'there') { this.turn(n, 'idle'); n.yaw = POSTS.peanut.yaw } return }
    if (n.mode === 'idle' || n.mode === 'still') { if (n.mode === 'still') this.turn(n, 'walk'); else if ((m.next -= dt) > 0) return; else this.turn(n, 'walk') }
    if (this.grab(n, people)) return
    const near = this.nearest(n, people), went = this.stalk(n, m, near, NUT_FACTS.peanut.walk, dt)
    if (went === 'door') { this.turn(n, 'wait'); if (n.time > NUT.waits) { this.turn(n, 'flee'); m.side = m.side ? 0 : 1; m.next = NUT.sulks } } else this.turn(n, 'walk')
  }

  private wally(n: NutState, m: Mind, dt: number, people: readonly Patron[]) {
    const [door] = DOORS
    if (n.mode === 'idle') { if ((m.next -= dt) <= 0) this.turn(n, 'walk'); return }
    if (n.mode === 'walk') { if (this.grab(n, people)) return; if (this.go(n, m, RUN_UP, NUT_FACTS.wally.walk, dt) === 'there') { this.turn(n, 'drum'); m.leg = 0 } return }
    if (n.mode === 'drum') { n.yaw = turnTo(n.yaw, -Math.PI / 2, dt * 5); if (n.time > NUT.drums) this.turn(n, 'charge'); return }
    if (n.mode === 'charge') {
      if (this.grab(n, people)) return
      if (m.leg === 0) { if (this.straight(n, door.out, NUT.charge, dt)) m.leg = 1; return }
      if (this.office.state.doors[0]) { this.turn(n, 'bang'); this.office.spend(COSTS.bang); return }
      const inside = people.filter(inOffice)
      if (inside.length && n.time < 9) this.go(n, m, this.nearest(n, inside), NUT.charge * 0.8, dt); else this.turn(n, 'flee')
      return
    }
    if (n.mode === 'bang') { if (n.time > 1.6) this.turn(n, 'flee'); return }
    this.retire(n, m, dt, NUT.rests)
  }

  private sammy(n: NutState, m: Mind, dt: number, people: readonly Patron[]) {
    const { lure } = this.office.state, heard = lure.left > 0 ? CAMS[lure.cam - 1] : null
    if (n.mode === 'duct') {
      // He can hear it from in there, as well, and he comes straight back out
      if (heard) { Object.assign(n, DUCT.in); this.turn(n, 'walk'); m.next = between(NUT.cooks, this.random); return }
      if (n.time < NUT.duct) return
      const inside = people.filter(inOffice)
      if (!inside.length) { Object.assign(n, DUCT.in); this.turn(n, 'walk'); m.next = between(NUT.cooks, this.random); return }
      Object.assign(n, DUCT.out); n.yaw = Math.PI / 2; this.turn(n, 'charge'); return
    }
    if (n.mode === 'charge') { const inside = people.filter(inOffice); if (this.grab(n, people)) return; if (inside.length && n.time < 7) this.go(n, m, this.nearest(n, inside), 3.6, dt); else this.turn(n, 'flee'); return }
    if (n.mode === 'flee') { this.retire(n, m, dt, NUT.cooks); return }
    if (heard) { if (n.mode !== 'wait') { this.turn(n, 'walk'); if (this.go(n, m, heard.lure, NUT_FACTS.sammy.walk * 1.3, dt) !== 'going') this.turn(n, 'wait') } m.next = Math.max(m.next, 5); return }
    if (this.grab(n, people)) return
    // Anybody in his kitchen
    const caught = people.filter(p => roomUp(p.x, p.z)?.id === 'kitchen' && roomUp(n.x, n.z)?.id === 'kitchen' && metres(p, n) < 7 && clearUp(n, p))
    if (caught.length) { this.turn(n, 'walk'); this.go(n, m, this.nearest(n, caught), 2.9, dt); return }
    if ((m.next -= dt) <= 0) { this.turn(n, 'walk'); if (this.go(n, m, DUCT.in, NUT_FACTS.sammy.walk, dt) === 'there') this.turn(n, 'duct'); return }
    if (n.mode === 'idle' || n.mode === 'wait') { if (n.time > 2.4) { this.turn(n, 'walk'); m.leg = Math.floor(this.random() * STATIONS.length) } return }
    if (this.go(n, m, STATIONS[m.leg], NUT_FACTS.sammy.walk * 0.7, dt) !== 'going') this.turn(n, 'idle')
  }

  private pip(n: NutState, m: Mind, dt: number, people: readonly Patron[]) {
    if (m.torch > NUT.torch) { m.torch = 0; this.turn(n, 'flee') }
    if (n.mode === 'idle') { if ((m.next -= dt) <= 0) { this.turn(n, 'walk'); m.leg = 0 } return }
    if (n.mode === 'flee') { this.retire(n, m, dt, NUT.hides, NUT.bolts); return }
    if (this.grab(n, people)) return
    if (n.mode === 'window') {
      const near = this.nearest(n, people); n.yaw = turnTo(n.yaw, Math.atan2(near.x - n.x, near.z - n.z), dt * 4)
      if (n.time > NUT.window) { this.turn(n, 'walk'); m.leg = 1 } return
    }
    if (n.mode === 'bang') { if (n.time > 1) this.turn(n, 'flee'); return }
    if (n.mode === 'charge') { const inside = people.filter(inOffice); if (inside.length && n.time < 6) this.go(n, m, this.nearest(n, inside), 4.4, dt); else this.turn(n, 'flee'); return }
    if (m.leg === 0) { if (this.go(n, m, AT_WINDOW, NUT_FACTS.pip.walk, dt) === 'there') this.turn(n, 'window'); return }
    if (this.go(n, m, DOORS[1].out, NUT_FACTS.pip.walk, dt) === 'going') return
    if (this.office.state.doors[1]) { this.turn(n, 'bang'); this.office.spend(COSTS.nip) } else this.turn(n, 'charge')
  }

  // ---- What they all do
  private turn(n: NutState, mode: NutMode) { if (n.mode === mode) return; n.mode = mode; n.time = 0; this.minds[n.kind].to = null }
  private nearest<P extends Spot>(n: Spot, people: readonly P[]): P { return people.reduce((a, b) => metres(b, n) < metres(a, n) ? b : a) }
  private retire(n: NutState, m: Mind, dt: number, rest: readonly [number, number], fast = NUT_FACTS[n.kind].walk * 1.3) { const post = POSTS[n.kind]; if (this.go(n, m, post, fast, dt) !== 'going') { this.turn(n, 'idle'); n.yaw = post.yaw; m.next = between(rest, this.random); m.torch = 0 } }
  private goHome(n: NutState, m: Mind, dt: number, fast: number) {
    if (n.mode === 'idle') return
    if (n.mode === 'duct' || n.mode === 'gloat') Object.assign(n, { x: POSTS[n.kind].x, z: POSTS[n.kind].z })
    if (fast) this.retire(n, m, dt, [4, 9], fast); else this.turn(n, 'idle')
    n.y = nutFloor(n.x, n.z)
  }
  /** Gets hold of whoever is close enough, if there is nothing between them */
  private grab(n: NutState, people: readonly Patron[]): boolean {
    for (const p of people) if (metres(n, p) < NUT.reach && Math.abs(p.y - n.y) < 1.1 && clearUp(n, p)) { n.yaw = Math.atan2(p.x - n.x, p.z - n.z); this.turn(n, 'attack'); n.target = p.id; return true }
    return false
  }
  /** After somebody, and by way of a door if that is where they are */
  private stalk(n: NutState, m: Mind, p: Patron, fast: number, dt: number): Went {
    if (!inOffice(p) || inOffice(n)) return this.go(n, m, p, fast, dt)
    const door = DOORS[m.side]
    if (metres(n, door.out) > 0.7 && metres(n, door.in) > 1.5) return this.go(n, m, door.out, fast, dt) === 'door' ? 'door' : 'going'
    if (this.office.state.doors[m.side]) { n.yaw = turnTo(n.yaw, m.side ? Math.PI : 0, dt * 6); return 'door' }
    this.step1(n, door.in, fast, dt); return 'going'
  }
  private go(n: NutState, m: Mind, to: Spot, fast: number, dt: number): Went {
    if (metres(n, to) < 0.45) return 'there'
    m.planned -= dt
    if (!m.to || metres(m.to, to) > 0.7 || m.planned <= 0) { m.way = nutNav().path(n, to); m.to = { x: to.x, z: to.z }; m.planned = 1.1 }
    while (m.way.length > 1 && metres(n, m.way[0]) < 0.3) m.way.shift()
    const next = m.way[0]; if (!next) return 'there'
    if (metres(n, next) < 0.2) return 'there'
    return this.step1(n, next, fast, dt) ? 'going' : 'door'
  }
  private straight(n: NutState, to: Spot, fast: number, dt: number) { this.step1(n, to, fast, dt); return metres(n, to) < 0.35 }
  /** One step. Nobody walks through a shut door, whatever they were built out of. */
  private step1(n: NutState, to: Spot, fast: number, dt: number): boolean {
    const dx = to.x - n.x, dz = to.z - n.z, far = Math.hypot(dx, dz); if (far < 1e-4) return true
    const by = Math.min(far, fast * dt), x = n.x + dx / far * by, z = n.z + dz / far * by
    n.yaw = turnTo(n.yaw, Math.atan2(dx, dz), dt * (4 + fast))
    if (doorSolids.some(d => !d.gone && Math.abs(x - d.x) < d.hx + 0.2 && Math.abs(z - d.z) < 0.45 && Math.abs(z - d.z) < Math.abs(n.z - d.z) + 1e-6)) return false
    n.x = x; n.z = z; return true
  }
}
const STATIONS: readonly Spot[] = [{ x: 6.4, z: 29.2 }, { x: 10.4, z: 29 }, { x: 12.6, z: 26.4 }, { x: 5.2, z: 25.7 }, { x: 9.1, z: 25.9 }]
export const turnTo = (yaw: number, to: number, by: number) => { let d = (to - yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return yaw + Math.sign(d) * Math.min(Math.abs(d), by) }

const num = (v: unknown, low: number, high: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= low && v <= high
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 80
/** Another game's word for how the night is going. All of it, or none of it. */
export function readNight(value: unknown): NightState | null {
  const v = value as Partial<NightState> | null | undefined, office = readOffice(v?.office)
  if (!v || !office || !Array.isArray(v.nuts) || v.nuts.length !== NUTS.length) return null
  const nuts: NutState[] = []
  for (const [i, n] of (v.nuts as Partial<NutState>[]).entries()) {
    if (!n || n.kind !== NUTS[i] || !num(n.x, -6, 19) || !num(n.z, 12, 32) || !num(n.y, UP - 0.1, UP + 2) || !num(n.yaw, -1000, 1000) || !NUT_MODES.includes(n.mode as NutMode) || !num(n.time, 0, 1e6) || !num(n.health, 0, NUT_FACTS[n.kind].health) || !Number.isSafeInteger(n.life) || !Number.isSafeInteger(n.kills)) return null
    nuts.push({ kind: n.kind, x: n.x, z: n.z, y: n.y, yaw: n.yaw, mode: n.mode!, time: n.time, health: n.health, life: n.life!, kills: n.kills!, ...(isId(n.target) && { target: n.target }), ...(isId(n.by) && { by: n.by }), ...(Number.isInteger(n.pay) && num(n.pay, 50, 100) && { pay: n.pay }) })
  }
  return { nuts, office }
}
