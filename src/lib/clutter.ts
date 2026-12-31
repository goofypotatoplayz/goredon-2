import { Quaternion, Vector3 } from 'three'
import { dice } from './cargoTextures'
import { SORTS } from './loose'
import { mallContact, mallFloor, spawnsOf, waitingSpot, type Venue } from './mall'
import { briefTurn, type ThingKind, type ThingNews } from './playNews'

/** Rubbish, for picking up and throwing. None of it does anything to anybody. */
const FOUND: Record<Venue | 'shop', readonly ThingKind[]> = {
  manor: ['bottle', 'cup', 'plank', 'bottle', 'tin', 'plank'],
  mall: ['cup', 'can', 'bottle', 'tin', 'spanner', 'cup'], silo: ['spanner', 'can', 'tin', 'plank', 'cup', 'spanner'], arcade: ['cup', 'can', 'bottle', 'cup', 'can', 'spanner'], liner: ['bottle', 'cup', 'plank', 'tin', 'bottle', 'spanner'], park: ['can', 'bottle', 'cup', 'plank', 'brick', 'can'], warzone: ['brick', 'plank', 'tin', 'bottle', 'brick', 'can'], laboratory: ['bottle', 'cup', 'tin', 'spanner', 'bottle', 'can'], stripmall: ['can', 'bottle', 'cup', 'brick', 'can', 'tin'], wildwest: ['bottle', 'tin', 'plank', 'bottle', 'cup', 'plank'], shop: ['cup', 'bottle', 'can'],
}
const MANY = 34, at = new Vector3(), UP = new Vector3(0, 1, 0)
const made = new Map<Venue | 'shop', ThingNews[]>()
/** What is lying about in a place before anybody touches it: the same things, in the same places, in everybody's game */
export function clutterIn(place: Venue | 'shop'): ThingNews[] {
  const had = made.get(place); if (had) return had
  const r = dice(place.length * 97 + place.charCodeAt(0)), spots = place === 'shop' ? [0, 3, 6].map(waitingSpot) : spawnsOf(place), out: ThingNews[] = [], kinds = FOUND[place], many = place === 'shop' ? 6 : MANY
  for (let tries = 0; out.length < many && tries < many * 14; tries++) {
    const from = spots[Math.floor(r() * spots.length)], a = r() * Math.PI * 2, d = 0.7 + r() * 2.6, kind = kinds[out.length % kinds.length], x = from.x + Math.sin(a) * d, z = from.z + Math.cos(a) * d
    // On the same floor it was dropped on, with nothing standing where it is and nothing between it and somebody's foot
    if (Math.abs(mallFloor(at.set(x, from.y + 0.2, z)) - from.y) > 0.02) continue
    let clear = true; for (let s = 0.25; s <= 1 && clear; s += 0.25) for (const y of [0.16, 0.5]) if (mallContact(at.set(from.x + (x - from.x) * s, from.y + y, from.z + (z - from.z) * s))) clear = false
    if (!clear || out.some(t => Math.hypot(t.at[0] - x, t.at[2] - z) < 0.35)) continue
    const { rest, long } = SORTS[kind], turn = new Quaternion().setFromAxisAngle(UP, r() * 6.28)
    // Half the tall things have been knocked over already
    if (long === UP || long?.y) turn.multiply(new Quaternion().setFromAxisAngle(at.set(1, 0, 0), Math.PI / 2))
    out.push({ id: `c:${place}:${out.length}`, kind, at: [x, from.y + rest, z], turn: briefTurn(turn), going: [0, 0, 0], spin: [0, 0, 0], colour: ['#c8c2b0', '#a8443a', '#4a6a7c', '#7c8a4c', '#c89a3c'][Math.floor(r() * 5)] })
  }
  made.set(place, out); return out
}
