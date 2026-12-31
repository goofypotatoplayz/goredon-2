/**
 * LAST CALL. Everybody sits down, three cups come out, and one of them is a mistake. Whoever is pointed at drinks. Whoever is pointed
 * at and does not is seen to. It goes round until there is one of you, who may leave.
 *
 * Only the rules are in here. One player's game runs a `Host`; everybody else is told how it is going and never which cup it was.
 */
export const CUPS = 3, MOST_GUESTS = 20
/** Seconds. The Waiter keeps to these as well (components/TheWaiter.tsx), so what he does and what happens never drift apart. */
export const PACE = {
  wait: 14, joined: 6, deal: 4.9, point: 2.3, pointed: 0.7, clock: 10,
  /** One neck, start to finish, and how far into it the noise is */
  snap: 4.6, crack: 1.95,
  /** From the first mouthful to a head on the table and a moment's silence */
  poison: 8.6, settle: 2.2, over: 11,
  /** What the bell leaves on the clock, and how long he takes over moving two cups. The clock waits for him. */
  rush: 3, swap: 2.2,
} as const

export type Phase = 'waiting' | 'dealing' | 'pointing' | 'drinking' | 'snapping' | 'settling' | 'over'
const PHASES: readonly Phase[] = ['waiting', 'dealing', 'pointing', 'drinking', 'snapping', 'settling', 'over']
export type Fate = 'poison' | 'neck' | 'left'
export interface Guest { id: string; seat: number; fate?: Fate; /** Seconds since */ ago?: number }
/** Nothing on it says whether it is the one. That is the host's business until somebody has drunk it. */
export interface Cup { by?: string; hand?: 0 | 1; empty?: boolean }
export interface Supper {
  /** Which match this is, so that a new one is never mistaken for more of the last */
  n: number; round: number; phase: Phase; /** Seconds of it to go */ left: number
  chairs: number; guests: Guest[]; drinkers: string[]; /** Of those, who has */ drunk: string[]
  /** Out of time, in the order he gets to them, and which he is on */
  doomed: string[]; at: number
  cups: Cup[]; winner?: string; /** Nobody else came */ alone?: boolean
  /** Who hit the bell this round, and who has had their one swap this match */
  rung?: string; spent?: string[]
  /** The two he has hold of, and seconds until they are down again. Anybody can see which two. Nobody can see what is in them. */
  swap?: { a: number; b: number; left: number }
}
export const laid = (): Supper => ({ n: 0, round: 0, phase: 'waiting', left: PACE.wait, chairs: CHAIRS[0], guests: [], drinkers: [], drunk: [], doomed: [], at: 0, cups: [] })

// ---- The furniture ---------------------------------------------------------------------------------
/** Tables come in sizes. There is always one place more than there are chairs, and he stands in it. */
export const CHAIRS = [6, 10, 15, 20] as const
export const TABLE = { top: 0.8, thick: 0.07, /** Where the floor is for anybody sat down */ seat: 0.34, eyes: 0.85, gap: 0.28 } as const
export const ROOM = { half: 4.6, tall: 3.5, lamp: 2.52 } as const
export const seatRing = (chairs: number) => Math.max(1.2, (chairs + 1) * 0.6 / (Math.PI * 2))
export const tableRadius = (chairs: number) => seatRing(chairs) - TABLE.gap
/** Which way round the table a seat is. Nought is his. Somebody sat at an angle has it for a yaw, and that has them looking at the middle. */
export const seatAngle = (seat: number, chairs: number) => (seat + 1) / (chairs + 1) * Math.PI * 2
export const seatSpot = (seat: number, chairs: number, out = 0) => { const yaw = seatAngle(seat, chairs), r = seatRing(chairs) + out; return { x: Math.sin(yaw) * r, z: Math.cos(yaw) * r, yaw } }
export const cupSpot = (cup: number) => { const a = Math.PI / 3 + cup * Math.PI * 2 / CUPS; return { x: Math.sin(a) * 0.27, y: TABLE.top, z: Math.cos(a) * 0.27 } }

// ---- Who is who ------------------------------------------------------------------------------------
export const living = (s: Supper) => s.guests.filter(g => !g.fate)
export const guestOf = (s: Supper, id: string | undefined) => s.guests.find(g => g.id === id)
const running = (s: Supper) => s.phase !== 'waiting' && s.phase !== 'over'
/** Out of it, or walked in halfway through. Either way they may watch, and they may not talk. */
export const isGhost = (s: Supper, id: string) => running(s) && (!guestOf(s, id) || !!guestOf(s, id)!.fate)
/** Allowed to touch the cups */
export const mayDrink = (s: Supper, id: string) => s.phase === 'drinking' && s.left > 0 && s.drinkers.includes(id) && !s.drunk.includes(id) && !guestOf(s, id)?.fate
/** The bell is only good for one thing, once a round, and never for more time */
export const mayRing = (s: Supper, id: string) => s.phase === 'drinking' && !s.rung && s.left > PACE.rush && !!guestOf(s, id) && !guestOf(s, id)!.fate
/** Nobody has touched it, and neither has he */
const untouched = (s: Supper) => s.cups.flatMap((c, i) => c.empty || c.by ? [] : [i])
/** One token each, a match. Not while the cups are still coming out, and not when there are not two of them left to move. */
export const maySwap = (s: Supper, id: string) => (s.phase === 'pointing' || s.phase === 'drinking') && s.left > 0 && !s.swap && !s.spent?.includes(id) && !!guestOf(s, id) && !guestOf(s, id)!.fate && untouched(s).length > 1
/** In his hands, so not in anybody else's */
export const isMoving = (s: Supper, cup: number) => !!s.swap && (s.swap.a === cup || s.swap.b === cup)
/** Two of them left, and both of them know it */
export const lastTwo = (s: Supper) => running(s) && !s.alone && living(s).length === 2
/** Seconds into whatever is going on */
export const into = (s: Supper) => lengthOf(s) - s.left
function lengthOf(s: Supper) {
  switch (s.phase) {
    case 'dealing': return PACE.deal
    case 'pointing': return s.drinkers.length * PACE.point + PACE.pointed
    case 'drinking': return PACE.clock
    case 'snapping': return PACE.snap
    case 'over': return PACE.over
    default: return s.left
  }
}
/** Who he is pointing at */
export const pointedAt = (s: Supper) => s.phase === 'pointing' ? s.drinkers[Math.min(s.drinkers.length - 1, Math.floor(into(s) / PACE.point))] : undefined

function some<T>(from: readonly T[], many: number, random: () => number): T[] {
  const left = [...from], out: T[] = []
  while (out.length < many && left.length) out.push(...left.splice(Math.floor(random() * left.length), 1))
  return out
}

/** Runs the table. */
export class Host {
  supper = laid()
  /** Which cup it is. Never sent to anybody. */
  private isPoisoned = -1
  constructor(private random: () => number = Math.random) {}

  /**
   * Whoever was running it has gone, and took the secret with them. Out of the cups nobody has touched, any of them could have been the
   * one, so picking again is every bit as fair as it was before.
   */
  adopt(s: Supper) {
    this.supper = structuredClone(s)
    const served = s.guests.some(g => g.fate === 'poison' && s.drunk.includes(g.id)), full = s.cups.flatMap((c, i) => c.empty ? [] : [i])
    this.isPoisoned = served || !full.length ? -1 : some(full, 1, this.random)[0]
  }

  step(dt: number, present: readonly string[]) {
    const s = this.supper
    if (s.swap) { s.swap.left -= dt; if (s.swap.left <= 0) this.swapped() } else s.left -= dt
    for (const g of s.guests) if (g.fate) g.ago = (g.ago ?? 0) + dt
    if (s.phase === 'waiting') { this.sit(present); return }
    if (s.alone && s.phase !== 'over' && present.some(id => !guestOf(s, id))) { this.clear(PACE.joined); this.sit(present); return }

    for (const g of s.guests) if (!g.fate && !present.includes(g.id)) { g.fate = 'left'; g.ago = 0; this.letGo(g.id) }
    if (s.phase === 'over') { if (s.left <= 0) { this.clear(PACE.joined); this.sit(present) } return }
    if (!living(s).length) { this.finish(); return }

    const due = s.drinkers.filter(id => !guestOf(s, id)?.fate && !s.drunk.includes(id)), last = !s.alone && living(s).length < 2
    if (s.phase === 'dealing' && s.left <= 0) due.length && !last ? this.go('pointing', due.length * PACE.point + PACE.pointed, { drinkers: due }) : this.settle()
    else if (s.phase === 'pointing') { s.at = Math.min(s.drinkers.length - 1, Math.floor(into(s) / PACE.point)); if (s.left <= 0) this.go('drinking', PACE.clock) }
    else if (s.phase === 'drinking') {
      if (!due.length || last) this.settle()
      else if (s.left <= 0) { s.cups.forEach(c => { delete c.by; delete c.hand }); this.go('snapping', PACE.snap, { doomed: due }) }
    } else if (s.phase === 'snapping') {
      const victim = guestOf(s, s.doomed[s.at])
      // Everybody else has gone home while he was getting hold of them. That makes them the winner, and he lets go.
      if (last && !victim?.fate) { this.settle(); return }
      if (victim && !victim.fate && into(s) >= PACE.crack) { victim.fate = 'neck'; victim.ago = 0 }
      if (s.left > 0 && victim?.fate !== 'left') return
      let next = s.at + 1
      while (next < s.doomed.length && guestOf(s, s.doomed[next])?.fate) next++
      if (next < s.doomed.length && !last) { s.at = next; s.left = PACE.snap } else this.settle()
    } else if (s.phase === 'settling' && s.left <= 0) this.round()
  }

  /** A hand round a cup. One each, and only for whoever has been asked. */
  take(id: string, cup: number, hand: 0 | 1) {
    const s = this.supper, c = s.cups[cup]
    if (!c || c.empty || isMoving(s, cup) || c.by && c.by !== id || !mayDrink(s, id)) return false
    this.letGo(id); c.by = id; c.hand = hand
    return true
  }
  putBack(id: string, cup: number) { if (this.supper.cups[cup]?.by === id) this.letGo(id) }
  /** Down it goes. Says which sort it was, to whoever is running this and nobody else. */
  drink(id: string, cup: number): 'safe' | 'poison' | null {
    const s = this.supper, c = s.cups[cup], guest = guestOf(s, id)
    if (!c || !guest || c.empty || isMoving(s, cup) || c.by && c.by !== id || !mayDrink(s, id)) return null
    this.letGo(id); c.empty = true; s.drunk.push(id)
    if (cup !== this.isPoisoned) return 'safe'
    guest.fate = 'poison'; guest.ago = 0
    return 'poison'
  }

  /** Somebody has hit the bell */
  ring(id: string) {
    const s = this.supper; if (!mayRing(s, id)) return false
    s.rung = id; s.left = PACE.rush
    return true
  }
  /** Somebody has paid him to move two. Which two is up to him. */
  swap(id: string) {
    const s = this.supper; if (!maySwap(s, id)) return false
    const [a, b] = some(untouched(s), 2, this.random)
    s.spent = [...s.spent ?? [], id]; s.swap = { a, b, left: PACE.swap }
    return true
  }
  /** Both down again. Whatever was in one of them is still in it, so it is somewhere else now. */
  private swapped() {
    const { swap } = this.supper; if (!swap) return
    delete this.supper.swap
    if (this.isPoisoned === swap.a) this.isPoisoned = swap.b; else if (this.isPoisoned === swap.b) this.isPoisoned = swap.a
  }

  private letGo(id: string) { for (const c of this.supper.cups) if (c.by === id) { delete c.by; delete c.hand } }
  private go(phase: Phase, left: number, more: Partial<Supper> = {}) { this.swapped(); Object.assign(this.supper, { phase, left, at: 0 }, more) }
  /** Nobody is hurried off. Whoever is still being ill gets to finish. */
  private settle() { this.go('settling', Math.max(PACE.settle, ...this.supper.guests.map(g => g.fate === 'poison' ? PACE.poison - (g.ago ?? 0) : 0))) }
  private clear(left: number) { const s = this.supper; Object.assign(s, { phase: 'waiting', left, round: 0, drinkers: [], drunk: [], doomed: [], cups: [], at: 0, guests: s.guests.filter(g => g.fate !== 'left').map(({ id, seat }) => ({ id, seat })) }); delete s.winner; delete s.alone; delete s.rung; delete s.spent; delete s.swap }

  /** Everybody who is here has a chair, and keeps it */
  private sit(present: readonly string[]) {
    const s = this.supper, before = s.guests.length
    s.guests = s.guests.filter(g => present.includes(g.id))
    const fresh = present.filter(id => !guestOf(s, id)).slice(0, MOST_GUESTS - s.guests.length), need = s.guests.length + fresh.length
    const chairs = CHAIRS.find(c => c >= need) ?? MOST_GUESTS
    if (chairs !== s.chairs) { s.chairs = chairs; if (s.guests.some(g => g.seat >= chairs)) s.guests.forEach((g, i) => { g.seat = i }) }
    for (const id of fresh) {
      const free = Array.from({ length: s.chairs }, (_, i) => i).filter(i => !s.guests.some(g => g.seat === i))
      // As far from everybody else as there is, so two people sit across from each other and not in each other's laps
      const room = (seat: number) => Math.min(s.chairs, ...s.guests.map(g => { const d = Math.abs(g.seat - seat); return Math.min(d, s.chairs + 1 - d) }))
      s.guests.push({ id, seat: s.guests.length ? free.reduce((a, b) => room(b) > room(a) ? b : a) : Math.floor(s.chairs / 2) })
    }
    if (!s.guests.length) { s.left = PACE.wait; return }
    if (before && fresh.length) s.left = Math.max(s.left, PACE.joined)
    if (s.left > 0) return
    s.n++; s.round = 0; delete s.spent; if (s.guests.length === 1) s.alone = true
    this.round()
  }
  private round() {
    const s = this.supper, alive = living(s)
    if (alive.length < (s.alone ? 1 : 2)) { this.finish(); return }
    s.round++; delete s.rung
    this.isPoisoned = Math.floor(this.random() * CUPS)
    this.go('dealing', PACE.deal, { drinkers: some(alive.map(g => g.id), Math.min(CUPS, alive.length), this.random), drunk: [], doomed: [], cups: Array.from({ length: CUPS }, () => ({})) })
  }
  private finish() { const s = this.supper, [one] = living(s); this.go('over', PACE.over, { drinkers: [], doomed: [], cups: [] }); if (one && !s.alone) s.winner = one.id }
}

// ---- What gets sent --------------------------------------------------------------------------------
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64
const whole = (v: unknown, most: number) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= most
const ids = (v: unknown, most: number) => Array.isArray(v) && v.length <= most && v.every(isId) ? v as string[] : null
/** Somebody else's browser said this, so all of it is checked before anybody sits down to it */
export function readSupper(value: unknown): Supper | null {
  const v = value as Supper | null | undefined
  if (!v || typeof v !== 'object' || !PHASES.includes(v.phase) || !whole(v.n, 1e6) || !whole(v.round, 1e4) || !whole(v.at, CUPS)) return null
  if (typeof v.left !== 'number' || !(Math.abs(v.left) <= 60) || !CHAIRS.some(c => c === v.chairs)) return null
  const drinkers = ids(v.drinkers, CUPS), drunk = ids(v.drunk, CUPS), doomed = ids(v.doomed, CUPS)
  if (!drinkers || !drunk || !doomed || !Array.isArray(v.guests) || v.guests.length > MOST_GUESTS || !Array.isArray(v.cups) || v.cups.length > CUPS) return null
  const guests: Guest[] = []
  for (const g of v.guests) {
    if (!g || !isId(g.id) || !whole(g.seat, v.chairs - 1) || guests.some(o => o.seat === g.seat || o.id === g.id)) return null
    const fate = (['poison', 'neck', 'left'] as const).find(f => f === g.fate)
    guests.push({ id: g.id, seat: g.seat, ...(fate && { fate, ago: Math.min(600, Math.max(0, Number(g.ago) || 0)) }) })
  }
  const spent = ids(v.spent ?? [], MOST_GUESTS), swap = v.swap && whole(v.swap.a, v.cups.length - 1) && whole(v.swap.b, v.cups.length - 1) && v.swap.a !== v.swap.b && v.swap.left >= 0 && v.swap.left <= PACE.swap ? { a: v.swap.a, b: v.swap.b, left: v.swap.left } : null
  const cups = v.cups.map((c): Cup => ({ ...(isId(c?.by) && { by: c.by, hand: c.hand === 0 ? 0 as const : 1 as const }), ...(c?.empty === true && { empty: true }) }))
  return { n: v.n, round: v.round, phase: v.phase, left: v.left, chairs: v.chairs, guests, drinkers, drunk, doomed, at: v.at, cups, ...(isId(v.winner) && { winner: v.winner }), ...(v.alone === true && { alone: true }), ...(isId(v.rung) && { rung: v.rung }), ...(spent?.length && { spent }), ...(swap && { swap }) }
}
/** `bell` and `swap` are not about any cup in particular, and say so with a nought */
export type CupNews = { kind: 'cup'; what: 'take' | 'back' | 'lift' | 'drink' | 'bell' | 'swap'; cup: number; hand: 0 | 1 }
const DOES = ['take', 'back', 'lift', 'drink', 'bell', 'swap'] as const
export const readCupNews = (v: Record<string, unknown>): CupNews | null => { const what = DOES.find(d => d === v.what); return what && whole(v.cup, CUPS - 1) && (v.hand === 0 || v.hand === 1) ? { kind: 'cup', what, cup: v.cup as number, hand: v.hand } : null }
