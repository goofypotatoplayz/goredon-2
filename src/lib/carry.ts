import { Vector3 } from 'three'
import type { Play } from './playNews'

/**
 * Being picked up by the front of your shirt. Whoever is doing it tells the person they are doing it to, and that person's own
 * game takes them wherever the hand goes, through walls if it has to, and puts them down somewhere they can stand.
 */
export type Hand = 0 | 1
/** Seconds between telling somebody they are still being held, and how long they go without hearing it before they are not */
export const REMIND = 0.4, FORGET = 1.5
/** Metres: how near a hand has to be to somebody's chest, and how far off they can get before it has clearly gone wrong */
export const GRAB = 0.34, FAR = 7
export const carry = {
  /** Who this player has in each hand */
  mine: [null, null] as [string | null, string | null],
  /** Who has this player, in which hand, and when they last said so */
  by: null as { who: string; hand: Hand; heard: number } | null,
  hear(who: string, play: Extract<Play, { kind: 'carry' }>, now: number): 'taken' | 'dropped' | null {
    if (play.on) {
      // Whoever got there first keeps them, and two people cannot carry each other
      if (carry.mine.includes(who) || carry.by && carry.by.who !== who) return null
      const fresh = !carry.by; carry.by = { who, hand: play.hand, heard: now }; return fresh ? 'taken' : null
    }
    if (carry.by?.who !== who) return null
    carry.by = null; return 'dropped'
  },
  /** Whoever it was has stopped saying so, or has gone */
  lapsed: (now: number) => !!carry.by && now - carry.by.heard > FORGET * 1000,
  reset() { carry.mine = [null, null]; carry.by = null },
}
/** Where somebody's eyes go when they are held up by the chest: above the hand, and a little beyond it */
export function hangsAt(hand: Vector3, holder: Vector3, out: Vector3): Vector3 { out.copy(hand).sub(holder).setY(0); if (out.lengthSq() < 0.01) out.set(0, 0, -1); return out.setLength(0.2).add(hand).setY(hand.y + 0.46) }
const v = new Vector3()
/** Somewhere to be put down: here if there is room to stand, or as near as there is any. Gives back nothing if there is none. */
export function landing(feet: Vector3, tall: number, contact: (at: Vector3) => Vector3 | null, floor: (at: Vector3) => number): Vector3 | null {
  const clear = (x: number, y: number, z: number) => { if (floor(v.set(x, y, z)) === -Infinity) return false; for (const up of [0.4, tall * 0.55, tall]) for (const [a, b] of [[0, 0], [0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]]) if (contact(v.set(x + a, y + up, z + b))) return false; return true }
  for (const lift of [0, 0.6]) for (let r = 0; r < 3; r += 0.4) for (let i = 0; i < (r ? 10 : 1); i++) { const a = i / 10 * Math.PI * 2, x = feet.x + Math.sin(a) * r, z = feet.z + Math.cos(a) * r; if (clear(x, feet.y + lift, z)) return new Vector3(x, feet.y + lift, z) }
  return null
}
