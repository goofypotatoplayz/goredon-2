/**
 * THE WHITE ROOM PEOPLE PAINT THEIR FACES IN, which is not anywhere. While somebody is in it the body they left behind hangs there with nobody behind the
 * eyes, nobody can hear them, and they have a pencil where one hand was and a watch where the other was. Whoever wants in or out asks here.
 */
export type Side = 'left' | 'right'
export interface InRoom { open: boolean; /** On a headset, rather than on a page */ headset: boolean; /** Whichever hand has got the pencil */ hand: Side }
const KEY = 'ap3x-pencil-hand'
const savedHand = (): Side => { try { return localStorage.getItem(KEY) === 'left' ? 'left' : 'right' } catch { return 'right' } }
const NOWHERE: InRoom = { open: false, headset: false, hand: 'right' }
let now: InRoom | null = null
const listeners = new Set<() => void>()
const change = (next: InRoom) => { now = next; listeners.forEach(listener => listener()) }
export const easel = {
  get: () => now ??= typeof localStorage === 'undefined' ? NOWHERE : { ...NOWHERE, hand: savedHand() },
  isOpen: () => easel.get().open,
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  enter(headset: boolean) { if (!easel.get().open) change({ ...easel.get(), open: true, headset }) },
  leave() { if (easel.get().open) change({ ...easel.get(), open: false }) },
  /** Gives them the pencil in the other one */
  swap() { const hand = easel.get().hand === 'left' ? 'right' : 'left'; try { localStorage.setItem(KEY, hand) } catch { /* Until they leave, then */ } change({ ...easel.get(), hand }) },
}

/** How far the head of a body with nobody in it hangs down, in radians, and how far the whole of it drops */
export const LIMP = { nod: 1.02, loll: 0.3, sinks: 0.3 } as const
