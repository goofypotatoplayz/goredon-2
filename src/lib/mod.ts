import { Euler, Vector3 } from 'three'
import { landing } from './carry'
import type { Ground } from './ground'
import { FEEL } from './tuning'

/**
 * MODERATORS. Fourteen digits on the stand in the crew deck, and then flying, floating, walking through walls and not being there.
 * Normal view puts all of that away without forgetting the code, so a moderator can see what everybody else is seeing.
 */
export const POWERS = ['fly', 'hover', 'noclip', 'unseen'] as const
export type Power = typeof POWERS[number]
/** `on` is false while they are having a look at the game as anybody else would */
export type ModState = { unlocked: boolean; on: boolean; menu: boolean } & Record<Power, boolean>

const KEPT = 'ap3x-mod'
const calm = { fly: false, hover: false, noclip: false, unseen: false }
const locked: ModState = { unlocked: false, on: false, menu: false, ...calm }
const remembered = () => { try { return localStorage.getItem(KEPT) === '1' } catch { return false } }
const remember = (yes: boolean) => { try { if (yes) localStorage.setItem(KEPT, '1'); else localStorage.removeItem(KEPT) } catch { /* This visit only */ } }

/** The owner has the use of all of it without knowing the code, for as long as they are being the owner */
let lent = false
let now: ModState = typeof window !== 'undefined' && remembered() ? { ...locked, unlocked: true, on: true } : locked
const listeners = new Set<() => void>()
const set = (next: ModState) => { now = next; listeners.forEach(tell => tell()) }

export const mod = {
  get: () => now,
  subscribe: (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell) } },
  unlock() { remember(true); set({ ...locked, unlocked: true, on: true, menu: true }) },
  lock() { if (now.unlocked) { remember(false); set(lent ? { ...locked, unlocked: true } : locked) } },
  lend(yes: boolean) {
    if (lent === yes) return; lent = yes
    if (yes) { if (!now.on) set({ ...locked, unlocked: true, on: true }) } else if (!remembered()) set(locked)
  },
  /** The button on the stand: everything off, or back to work */
  preview(off: boolean) { if (now.unlocked && now.on === off) set({ ...locked, unlocked: true, on: !off, menu: !off }) },
  toggle(power: Power) { if (now.on) set({ ...now, [power]: !now[power] }) },
  showMenu(menu: boolean) { if (now.on && now.menu !== menu) set({ ...now, menu }) },
  /** Back to the title screen. Still a moderator, just not a floating one. */
  land() { if (now.menu || POWERS.some(p => now[p])) set({ ...now, ...calm, menu: false }) },
}

// ---- The code
export const CODE_LENGTH = 14
/**
 * What the right digits come to, and never the digits: anybody can read this file, in the repository or out of the browser.
 * Guessing is slow on purpose. `bun scripts/mod-code.ts <digits>` works out a new one.
 */
export const LOCK = { salt: 'gordon-crew-deck', rounds: 310_000, key: 'cc54cac32a3df69a8978d0072c3e7435392badd95dfa80e46bc524e0ab5c02c0' }
export async function keyOf(code: string) {
  const text = new TextEncoder(), raw = await crypto.subtle.importKey('raw', text.encode(code), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode(LOCK.salt), iterations: LOCK.rounds }, raw, 256)
  return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('')
}
export const codeFits = async (code: string) => code.length === CODE_LENGTH && await keyOf(code) === LOCK.key
/** One key on the pad. Digits stay text, because fourteen of them is a lot to ask of a number. */
export const typed = (code: string, key: string) => key === 'clear' ? '' : /^\d$/.test(key) && code.length < CODE_LENGTH ? code + key : code

// ---- Getting about
/** Eases `velocity` towards `going`, or to a stop when there is nowhere they are going. The same at any frame rate. */
export function drift(velocity: Vector3, going: Vector3 | null, dt: number) {
  const ease = 1 - Math.exp(-(going ? FEEL.mod.flyEase : FEEL.mod.hoverStop) * dt)
  if (going) return velocity.lerp(going, ease)
  velocity.multiplyScalar(1 - ease)
  return velocity.lengthSq() < 1e-4 ? velocity.set(0, 0, 0) : velocity
}
const facing = new Euler()
/** Flying on a keyboard: WASD whichever way the camera looks, Space for up and C for down. Not `leaning` keeps W level however far down they are looking. */
export function steerBy(out: Vector3, keys: ReadonlySet<string>, view: Euler, leaning: boolean) {
  const has = (key: string) => Number(keys.has(key))
  out.set(has('d') - has('a'), 0, has('s') - Math.max(has('w'), has('arrowup')))
  out.applyEuler(leaning ? view : facing.set(0, view.y, 0))
  out.y += has(' ') - Math.max(has('c'), has('arrowdown'))
  return out.clampLength(0, 1)
}
/** Noclip hands feel the floor being walked on, or a headset would have no way of moving, and nothing else at all */
export class FloorOnly {
  floor = 0
  /** Off the ground, so not even that */
  floating = false
  private readonly up = new Vector3()
  readonly contact = (at: Vector3) => !this.floating && at.y < this.floor + 0.12 ? this.up.set(0, 1, 0) : null
}
const v = new Vector3()
/** Noclip has just gone off. Null if they are somewhere they can be, or where to put them, or 'lost' if there is nowhere near. */
export function wayOut(feet: Vector3, tall: number, ground: Ground): Vector3 | 'lost' | null {
  if (![0.4, tall * 0.55, tall].some(up => ground.contact(v.set(feet.x, feet.y + up, feet.z)))) return null
  return landing(feet, tall, ground.contact, ground.floor) ?? 'lost'
}
