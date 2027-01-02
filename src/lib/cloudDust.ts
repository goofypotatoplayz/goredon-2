/**
 * WHAT COMES OFF ON ANYBODY WHO WALKS ABOUT ON A CLOUD. It is not much at a time. It gets up their arms, and it stays there for as long as they stay up here; anywhere
 * else it is gone in a couple of minutes. Nobody has ever got all the way to white.
 */
const KEY = 'ap3x-cloud-dust', /** How many different amounts of it anybody can see */ STEPS = 12
class Dust {
  /** 0 to 1 */
  k = 0
  private shown = 0; private saved = 0
  private readonly listeners = new Set<() => void>()
  constructor() { try { const was = Number(localStorage.getItem(KEY)); if (was > 0 && was <= 1) { this.k = this.saved = was; this.shown = this.step } } catch { /* A clean pair of arms */ } }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  /** In whole steps, which is how it is drawn and how everybody else is told */
  get step() { return Math.round(this.k * STEPS) }
  get = () => this.shown
  /** One footstep in it, or one hand. There is less room for the next lot every time. */
  add(much = 1) { this.set(this.k + 0.011 * much * (1.1 - this.k)) }
  fade(seconds: number) { if (this.k > 0) this.set(Math.max(0, this.k - seconds / 150)) }
  private set(k: number) { this.k = Math.min(1, k); if (Math.abs(this.k - this.saved) > 0.04 || !this.k && this.saved) { this.saved = this.k; try { localStorage.setItem(KEY, this.k.toFixed(2)) } catch { /* This visit only */ } } if (this.step !== this.shown) { this.shown = this.step; this.listeners.forEach(l => l()) } }
}
export const dust = new Dust()
export const DUSTY = STEPS
/** What colour that makes them. Faintly: it is still their arm. */
export function dusted(colour: string, step: number) {
  if (!step) return colour; const k = Math.min(1, step / STEPS) * 0.5, n = parseInt(colour.replace('#', '').slice(0, 6), 16); if (!Number.isFinite(n) || colour[0] !== '#' || colour.length < 7) return colour
  const to = [0xf4, 0xf1, 0xea], from = [n >> 16 & 255, n >> 8 & 255, n & 255]; return `#${from.map((v, i) => Math.round(v + (to[i] - v) * k).toString(16).padStart(2, '0')).join('')}`
}
