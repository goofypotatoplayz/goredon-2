import { MathUtils, Vector3 } from 'three'
import type { Triple } from './btm'
import type { Play } from './playNews'
import { PARCEL, type ParcelNews } from './parcelNews'

/**
 * DNA in cardboard boxes, for one player and nobody else. It leaves the sender's wallet when they press the button, and after that the sender's game is
 * the only one that can say it has been spent: whoever it is for pulls the tag, the sender's game says `paid`, once, and only then does it turn up. If it
 * is never opened, because one of them has gone, the sender gets it back. So it is always in exactly one place, and never in two.
 */
export const PACKS = 4.6, /** Seconds: through the air, and two hops */ FLIES = 0.75, HOPS = [0.3, 0.17] as const, LANDED = FLIES + HOPS[0] + HOPS[1]
/** Seconds somebody can be missing for before what is theirs goes back */
const MISSING = 20, /** And before a box whose sender has gone goes with them */ LEFT = 4, /** And for a tag that has been pulled and not answered */ WAITS = 8
export interface Parcel { id: string; from: string; to: string; /** What they were called when it was made */ name: string; dna: number; out: Vector3; lands: Vector3; /** Seconds */ age: number; yaw: number; lost: number; /** Going off */ blown: boolean }
export interface Wallet { /** Takes it out. Says no by throwing, in words somebody can read. */ take: (dna: number) => Promise<void>; /** Puts it in */ give: (dna: number) => Promise<void> }
/** Who else there is. A parcel does not need to know any more about the room than this. */
export interface Room { me: string; map: string; nameOf: (id: string) => string | undefined; mapOf: (id: string) => string | undefined; play: (news: ParcelNews, to?: string) => void }
export type Came = { what: 'packing'; stand: number } | { what: 'made' | 'gone'; parcel: Parcel } | { what: 'blown'; parcel: Parcel } | { what: 'got'; parcel: Parcel; dna: number } | { what: 'empty'; parcel: Parcel } | { what: 'back'; dna: number; name: string }

/** Money that is in a box somewhere. Kept, so that shutting the page does not lose it. */
interface Owed { id: string; dna: number; who: string; seen: number }
const KEY = 'ap3x-parcels-v1', STALE = 20_000
export interface Shelf { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void }
const readOwed = (shelf: Shelf): Owed[] => { try { const v: unknown = JSON.parse(shelf.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((o): o is Owed => !!o && typeof o.id === 'string' && Number.isInteger(o.dna) && o.dna > 0 && o.dna <= PARCEL.most && typeof o.who === 'string' && Number.isFinite(o.seen)) : [] } catch { return [] } }
const writeOwed = (shelf: Shelf, owed: Owed[]) => { try { shelf.setItem(KEY, JSON.stringify(owed)) } catch { /* It is still in the box. It just will not survive the page being shut. */ } }

export class Parcels {
  readonly all = new Map<string, Parcel>()
  /** Somebody else's clock for each machine: when it was started */
  readonly busy = new Map<number, number>()
  readonly hear = new Set<(came: Came) => void>()
  /** Mine: what is in each one */
  private readonly mine = new Map<string, { dna: number; to: string; name: string }>()
  /** Tags I have pulled, and have not been answered about */
  private readonly asked = new Map<string, { parcel: Parcel; left: number }>()
  private made = 0
  constructor(private readonly room: () => Room, private readonly wallet: () => Wallet | null, private readonly shelf: () => Shelf | null, private readonly who: () => string, private readonly now = () => Date.now()) {}
  private tell(came: Came) { for (const hear of this.hear) hear(came) }
  private owe(change: (owed: Owed[]) => Owed[]) { const shelf = this.shelf(); if (shelf) writeOwed(shelf, change(readOwed(shelf))) }
  /** How many of mine are lying about */
  get out() { return this.mine.size }

  /** Takes the money, and says what the box will be called. Throws if there is not enough, or too many of them about already. */
  async fill(to: string, dna: number): Promise<string> {
    const wallet = this.wallet(), { nameOf, me } = this.room(), name = nameOf(to)
    if (!wallet) throw new Error('Still finding your things.')
    if (!name) throw new Error('They have gone.')
    if (!Number.isInteger(dna) || dna < 1 || dna > PARCEL.most) throw new Error('Put some DNA in it first.')
    if (this.mine.size >= PARCEL.out) throw new Error('Wait for somebody to open one.')
    const id = `${me}.${this.now().toString(36)}.${(this.made++).toString(36)}`; this.mine.set(id, { dna, to, name })
    try { await wallet.take(dna) } catch (error) { this.mine.delete(id); throw error }
    this.owe(owed => [...owed, { id, dna, who: this.who(), seen: this.now() }]); return id
  }
  start(stand: number) { this.busy.set(stand, this.now()); this.tell({ what: 'packing', stand }); this.room().play({ kind: 'dna', what: 'packing', stand }) }
  /** Seconds into it, or nothing if it is not doing anything */
  packing(stand: number) { const since = this.busy.get(stand), t = since === undefined ? -1 : (this.now() - since) / 1000; return t >= 0 && t < PACKS ? t : null }
  /** It is packed, and here it comes */
  send(id: string, out: Vector3, lands: Vector3) {
    const held = this.mine.get(id); if (!held) return
    const round = (v: Vector3): Triple => v.toArray().map(n => Math.round(n * 1000) / 1000) as Triple, { me, play } = this.room(); this.put({ kind: 'dna', what: 'made', id, to: held.to, dna: held.dna, out: round(out), lands: round(lands), old: false }, me, held.name); play({ kind: 'dna', what: 'made', id, to: held.to, dna: held.dna, out: round(out), lands: round(lands), old: false })
  }
  private put(news: Extract<ParcelNews, { what: 'made' }>, from: string, name: string) {
    if (this.all.has(news.id)) return
    // Nobody fills a room with them, whatever their game says
    let theirs = 0; for (const p of this.all.values()) if (p.from === from && !p.blown) theirs++; if (theirs >= PARCEL.out) return
    let n = 0; for (const c of news.id) n = (n * 31 + c.charCodeAt(0)) % 997
    const parcel: Parcel = { id: news.id, from, to: news.to, name, dna: news.dna, out: new Vector3(...news.out), lands: new Vector3(...news.lands), age: news.old ? LANDED + 1 : 0, yaw: (n / 997 - 0.5) * 0.7, lost: 0, blown: false }
    this.all.set(parcel.id, parcel); this.tell({ what: 'made', parcel })
  }
  /** The tag has come off in this player's hand. Only ever does anything to one that is for them. */
  pull(id: string) {
    const p = this.all.get(id), { me, play } = this.room(); if (!p || p.blown || p.to !== me) return false
    this.blow(p); if (p.from !== me) this.asked.set(id, { parcel: p, left: WAITS })
    play({ kind: 'dna', what: 'pull', id }); if (p.from === me) void this.pay(p, me)
    return true
  }
  private blow(p: Parcel) { p.blown = true; this.all.delete(p.id); this.tell({ what: 'blown', parcel: p }) }
  /** Out of the box for good. True the first time, and never again. */
  private settle(id: string) { const had = this.mine.delete(id); if (had) this.owe(owed => owed.filter(o => o.id !== id)); return had }
  private async pay(p: Parcel, to: string) { const { me, play } = this.room(); if (!this.settle(p.id)) return; if (to === me) await this.got(p); else play({ kind: 'dna', what: 'paid', id: p.id }, to) }
  private async got(p: Parcel) { await this.wallet()?.give(p.dna); this.tell({ what: 'got', parcel: p, dna: p.dna }) }
  /** Back where it came from, with or without a box to take it out of */
  private async recall(id: string) {
    const held = this.mine.get(id); if (!held || !this.settle(id)) return
    const p = this.all.get(id); if (p) { this.all.delete(id); this.tell({ what: 'gone', parcel: p }) }
    this.room().play({ kind: 'dna', what: 'gone', id }); await this.wallet()?.give(held.dna); this.tell({ what: 'back', dna: held.dna, name: held.name })
  }
  hears(from: string, play: Play) {
    const { me, nameOf, play: say } = this.room()
    if (play.kind === 'hello') { for (const p of this.all.values()) if (p.from === me && this.mine.has(p.id)) say({ kind: 'dna', what: 'made', id: p.id, to: p.to, dna: p.dna, out: p.out.toArray() as Triple, lands: p.lands.toArray() as Triple, old: true }, from); return }
    if (play.kind !== 'dna') return
    if (play.what === 'packing') { if (this.packing(play.stand) === null) { this.busy.set(play.stand, this.now()); this.tell({ what: 'packing', stand: play.stand }) } return }
    if (play.what === 'made') { this.put(play, from, nameOf(play.to) ?? 'SOMEBODY'); return }
    if (play.what === 'paid') { const a = this.asked.get(play.id); if (a && a.parcel.from === from) { this.asked.delete(play.id); void this.got(a.parcel) } return }
    const p = this.all.get(play.id); if (!p) return
    if (play.what === 'pull') { if (p.to !== from) return; this.blow(p); if (p.from === me) void this.pay(p, from) }
    else if (p.from === from) { this.all.delete(p.id); this.tell({ what: 'gone', parcel: p }) }
  }
  private beat = 0
  step(dt: number) {
    const { me, map, mapOf } = this.room()
    for (const p of [...this.all.values()]) {
      p.age += dt; const sender = p.from === me, there = sender ? mapOf(p.to) !== undefined || p.to === me : mapOf(p.from) === map; p.lost = there ? 0 : p.lost + dt
      if (sender ? p.lost > MISSING : p.lost > LEFT) { if (sender) void this.recall(p.id); else { this.all.delete(p.id); this.tell({ what: 'gone', parcel: p }) } }
    }
    for (const [id, a] of this.asked) if ((a.left -= dt) <= 0) { this.asked.delete(id); this.tell({ what: 'empty', parcel: a.parcel }) }
    if ((this.beat -= dt) > 0) return; this.beat = 5
    // Still here, so nobody else with this wallet open should be giving any of it back
    if (this.mine.size) this.owe(owed => owed.map(o => this.mine.has(o.id) ? { ...o, seen: this.now() } : o)); void this.salvage()
  }
  /** Anything left in a box by a page that was shut before it was opened */
  async salvage() {
    const shelf = this.shelf(), wallet = this.wallet(), who = this.who(); if (!shelf || !wallet) return
    const lost = readOwed(shelf).filter(o => o.who === who && !this.mine.has(o.id) && this.now() - o.seen > STALE); if (!lost.length) return
    this.owe(owed => owed.filter(o => !lost.some(l => l.id === o.id))); const dna = lost.reduce((n, o) => n + o.dna, 0)
    try { await wallet.give(dna); this.tell({ what: 'back', dna, name: '' }) } catch { this.owe(owed => [...owed, ...lost]) }
  }
  /** Off somewhere else. Whatever is still in a box comes too. */
  async leave() { for (const id of [...this.mine.keys()]) await this.recall(id); this.all.clear(); this.busy.clear() }
}

const ease = (k: number) => k * k * (3 - 2 * k)
/** Where one is, that long after it came out. Everybody's works out the same, so nobody has to be told twice. */
export function flight(p: Pick<Parcel, 'out' | 'lands' | 'age' | 'yaw'>, to: { at: Vector3; yaw: number; tip: number }) {
  const t = Math.min(p.age, LANDED), { out, lands } = p, far = Math.hypot(lands.x - out.x, lands.z - out.z), along = Math.min(1, t / FLIES) * 0.86 + ease(MathUtils.clamp((t - FLIES) / (LANDED - FLIES), 0, 1)) * 0.14
  to.at.lerpVectors(out, lands, along); to.tip = 0
  if (t < FLIES) { const k = t / FLIES, up = Math.max(0.5, far * 0.3); to.at.y = MathUtils.lerp(out.y, lands.y, k) + 4 * up * k * (1 - k); to.tip = (1 - k) * Math.PI * 2 }
  else { const a = t - FLIES, k = a < HOPS[0] ? a / HOPS[0] : Math.min(1, (a - HOPS[0]) / HOPS[1]); to.at.y = lands.y + 4 * (a < HOPS[0] ? 0.09 : 0.03) * k * (1 - k); to.tip = Math.sin(k * Math.PI) * (a < HOPS[0] ? 0.16 : -0.07) }
  to.yaw = Math.atan2(lands.x - out.x, lands.z - out.z) + p.yaw * Math.min(1, t / LANDED); return to
}

/** The tag on its bit of string. It hangs, it swings, it lies on the floor, and it goes wherever it is pulled. */
export class TagLine {
  readonly knots: Vector3[]; private readonly was: Vector3[]; private old = 0
  constructor(readonly length = 0.2, readonly many = 6) { this.knots = Array.from({ length: many }, () => new Vector3()); this.was = this.knots.map(k => k.clone()) }
  put(at: Vector3) { this.knots.forEach((k, i) => { k.copy(at); k.y -= i * this.length / (this.many - 1); this.was[i].copy(k) }) }
  get end() { return this.knots[this.many - 1] }
  /** `pulled` is where a hand has the end of it. What comes back is how hard: metres further than it goes. */
  step(dt: number, tied: Vector3, floor: number, pulled: Vector3 | null, /** The side of the box, which it hangs against and does not go through */ out?: { at: Vector3; side: Vector3; r: number }) {
    this.old = Math.min(0.1, this.old + dt); const h = 1 / 90, link = this.length / (this.many - 1)
    while (this.old >= h) {
      this.old -= h
      this.knots.forEach((k, i) => { const w = this.was[i], x = k.x - w.x, y = k.y - w.y, z = k.z - w.z; w.copy(k); k.x += x * 0.985; k.y += y * 0.985 - 9.8 * h * h; k.z += z * 0.985 })
      for (let n = 0; n < 12; n++) {
        this.knots[0].copy(tied); if (pulled) this.end.copy(pulled)
        for (let i = 1; i < this.many; i++) { const a = this.knots[i - 1], b = this.knots[i], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, far = Math.hypot(x, y, z) || 1e-6, off = (far - link) / far / 2; a.x += x * off; a.y += y * off; a.z += z * off; b.x -= x * off; b.y -= y * off; b.z -= z * off }
        for (const k of this.knots) { if (k.y < floor + 0.008) { k.y = floor + 0.008 } if (out && k.y < out.at.y) { const deep = out.r - (k.x - out.at.x) * out.side.x - (k.z - out.at.z) * out.side.z; if (deep > 0 && deep < out.r) { k.x += out.side.x * deep; k.z += out.side.z * deep } } }
      }
      this.knots[0].copy(tied); if (pulled) this.end.copy(pulled)
    }
    return pulled ? Math.max(0, pulled.distanceTo(tied) - this.length) : 0
  }
}
/** Metres past the end of the string it takes to have one off */
export const COMES_OFF = 0.09
