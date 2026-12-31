import { CHALLENGE_FRICTION, LAVA_RISE } from './challengeWorld'
import { CHALLENGE_REWARDS, type ChallengeDifficulty } from './dailyReset'

/** The shaft is hard enough. These are for people who have said it is not. What each adds goes on top of the ordinary reward, all of them at once if you like. */
export const CURSES = {
  dark: { name: 'Pitch black', note: 'Every lamp is out. You have a torch.', bonus: 0.5 },
  arm: { name: 'One arm', note: 'The left one stays at the bottom. Walking is slower without it.', bonus: 1 },
  fast: { name: 'Hyper-speed monsters', note: 'The melt climbs a third faster on Hard and up, and Mr. Peanut climbs after you on all of them.', bonus: 0.75 },
  slip: { name: 'Slippery floors', note: 'Somebody has oiled every pad. Stopping is up to you.', bonus: 0.5 },
} as const
export type Curse = keyof typeof CURSES
export const CURSE_IDS = Object.keys(CURSES) as Curse[]
const isCurse = (v: unknown): v is Curse => CURSE_IDS.includes(v as Curse)

/** What the day's reward is multiplied by. None is 1, and all four is 3.75. */
export const timesFor = (on: readonly Curse[]) => CURSE_IDS.reduce((sum, id) => sum + (on.includes(id) ? CURSES[id].bonus : 0), 1)
export const MOST_TIMES = timesFor(CURSE_IDS)
/** As it is written on things: ×2.25, ×2 */
export const timesText = (times: number) => `×${Number(times.toFixed(2))}`
/** Whole DNA, and never less than the climb was worth to start with, or more than all four of them */
export const payFor = (difficulty: ChallengeDifficulty, times = 1) => Math.round(CHALLENGE_REWARDS[difficulty].dna * Math.min(MOST_TIMES, Math.max(1, Number.isFinite(times) ? times : 1)))

// ---- What each one does to the shaft --------------------------------------------------------------
/** With oil on. Walls are still walls: this is floors, and whatever a hand is flat on. */
const OILED: Partial<Record<keyof typeof CHALLENGE_FRICTION, number>> = { ground: 2.6, walking: 0.9, sliding: 0.45, hand: 3 }
export const gripOf = (what: keyof typeof CHALLENGE_FRICTION, on: readonly Curse[]) => on.includes('slip') && OILED[what] || CHALLENGE_FRICTION[what]
export const HYPER = 1.35
export const lavaRise = (difficulty: ChallengeDifficulty, on: readonly Curse[]) => LAVA_RISE[difficulty] * (on.includes('fast') ? HYPER : 1)

// ---- This player's climbing -----------------------------------------------------------------------
/** Climbs in a row before it shows */
export const GOLDEN = 3
const WANTED = 'ap3x-curses', STREAK = 'ap3x-climb-streak', AWAY = 'ap3x-climb-running'
export interface ClimbState { /** Ticked */ wanted: readonly Curse[]; /** Actually in force: what was ticked when they set off */ on: readonly Curse[]; running: boolean; streak: number }
const NOBODY: ClimbState = { wanted: [], on: [], running: false, streak: 0 }
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Which curses, how far through a climb, and how many in a row. */
export class Climb {
  private state = NOBODY
  private listeners = new Set<() => void>()
  /** They are at the top with a hand on the button, and it has not finished counting. Nothing that happens now is a failure. */
  private paying = false
  private left = false
  constructor(private store: Store | null) {
    const read = (key: string) => { try { return store?.getItem(key) ?? null } catch { return null } }
    let wanted: Curse[] = []; try { const v: unknown = JSON.parse(read(WANTED) ?? '[]'); if (Array.isArray(v)) wanted = CURSE_IDS.filter(id => v.includes(id)) } catch { /* Somebody has been in there with a pen */ }
    // Shutting the game halfway up is a way of leaving
    const dodged = read(AWAY) === '1', streak = dodged ? 0 : Math.min(9999, Math.max(0, Math.floor(Number(read(STREAK)) || 0)))
    if (dodged) { this.write(STREAK, '0'); this.write(AWAY, null) }
    this.state = { wanted, on: wanted, running: false, streak }
  }
  private write(key: string, value: string | null) { try { if (value === null) this.store?.removeItem(key); else this.store?.setItem(key, value) } catch { /* This visit only */ } }
  private set(next: Partial<ClimbState>) { this.state = { ...this.state, ...next }; this.listeners.forEach(tell => tell()) }
  readonly get = () => this.state
  readonly before = () => NOBODY
  readonly subscribe = (tell: () => void) => { this.listeners.add(tell); return () => { this.listeners.delete(tell) } }
  has = (id: Curse) => this.state.on.includes(id)
  get golden() { return this.state.streak >= GOLDEN }
  /** What this climb is worth, by what was in force for all of it */
  get times() { return timesFor(this.state.on) }

  /** Halfway up is no time to change your mind. It counts from the next start. */
  toggle(id: Curse) {
    if (!isCurse(id)) return
    const { wanted, running } = this.state, next = CURSE_IDS.filter(c => c === id ? !wanted.includes(c) : wanted.includes(c))
    this.write(WANTED, JSON.stringify(next)); this.set({ wanted: next, ...(!running && { on: next }) })
  }
  /** Off the bottom pad. From here it either finishes or it does not. */
  begin() { if (this.state.running) return; this.paying = this.left = false; this.write(AWAY, '1'); this.set({ running: true, on: this.state.wanted }) }
  private end(streak: number) { this.paying = this.left = false; this.write(AWAY, null); this.write(STREAK, String(streak)); this.set({ running: false, on: this.state.wanted, streak }) }
  /** Burnt, or caught. Says how many in a row that was the end of. */
  fail() { if (!this.state.running || this.paying) return 0; const { streak } = this.state; this.end(0); return streak }
  /** Gone somewhere else */
  leave() { if (this.paying) { this.left = true; return 0 } return this.fail() }
  press() { if (this.state.running) this.paying = true }
  win() { if (this.state.running) this.end(this.state.streak + 1); return this.state.streak }
  /** The button would not pay. They still climbed it, so they can press it again, or go home none the worse. */
  jammed() { if (!this.paying) return; const { left } = this; this.paying = false; if (left) this.end(this.state.streak) }
}
export const climb = new Climb(typeof window === 'undefined' ? null : (() => { try { return window.localStorage } catch { return null } })())
