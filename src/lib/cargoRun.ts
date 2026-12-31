import type { Outfit } from './cosmetics'
import type { Ruin } from './duel'
import type { MonsterKind, MonsterState } from './monster'
import type { Hold } from './monsterGrip'

export const FULL_HEALTH = 100
/** At or below this the screen turns red */
export const CRITICAL_HEALTH = 10

/** Something to press, and what it does. `button` is where it is: on a keyboard, under the fingers, or under the thumb. */
export interface Prompt { button: 'key' | 'grip' | 'face'; key: string; text: string }
export type Spot = 'hide' | 'leave' | 'rack'
/** Follows the player into a headset and back out: only the buttons that are really in their hands */
export function promptFor(spot: Spot, headset: boolean, gunPrice: number): Prompt {
  const text = spot === 'hide' ? 'to hide' : spot === 'leave' ? 'to get out' : `to take a gun, ${gunPrice} DNA`
  if (!headset) return { button: 'key', key: 'F', text }
  return spot === 'leave' ? { button: 'face', key: 'A / X', text } : { button: 'grip', key: 'GRIP', text }
}

/** What the screen and the headset display show. Changing it redraws only them. */
export interface CargoHud {
  health: number
  safe: boolean
  dying: boolean
  hidden: boolean
  /** What can be done right here */
  prompt: Prompt | null
  gun: { name: string; heat: number; locked: boolean; wait: number } | null
  /** Counts blows taken, to flash the screen */
  hurt: number
  /** What has hold of them, and how close they are to breaking free (0 to 1) */
  grip: { name: string; effort: number } | null
  /** Times they have torn loose of something and brought its claw marks away with them, up to 3. They wear off with the next life. */
  scratches: number
  /** Which parts of them have been shot to pieces */
  ruin: Ruin
}
/** Somebody's old body, where they left it */
export interface Remains { color: string; outfit: Outfit; x: number; y: number; z: number; yaw: number; /** Died on the floor rather than in the air */ lying: boolean }
export const MOST_SCRATCHES = 3
const fresh = (): CargoHud => ({ health: FULL_HEALTH, safe: true, dying: false, hidden: false, prompt: null, gun: null, hurt: 0, grip: null, scratches: 0, ruin: 0 })
let hud = fresh()
const listeners = new Set<() => void>()
export const cargoHud = {
  get: () => hud,
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  set(change: Partial<CargoHud>) {
    if ((Object.keys(change) as (keyof CargoHud)[]).every(key => hud[key] === change[key] || (key === 'gun' || key === 'grip' || key === 'prompt') && JSON.stringify(hud[key]) === JSON.stringify(change[key]))) return
    hud = { ...hud, ...change }
    listeners.forEach(listener => listener())
  },
}

/** This player's run on the cargo ship, read by everything that takes part in it every frame. */
export const cargoRun = {
  health: FULL_HEALTH,
  /** Which locker they are in, or -1 */
  locker: -1,
  dying: false,
  /** What friends with guns have left of them. Grows back behind the gate. */
  ruin: 0 as Ruin,
  /** Leaves a body lying about, for a while */
  leaveBody: (_whose: string, _body: Remains) => {},
  /** Where something has hold of them. Everyone else is told, to see it the same way. */
  hold: null as Hold | null,
  /** Presses of A nobody has counted yet */
  struggles: 0,
  /** The monsters as this game sees them */
  monsters: [] as readonly MonsterState[],
  /** Tells the monsters, wherever they are being run, about bullets that hit one and noise they may hear */
  hitMonster: (_kind: MonsterKind, _hits: number, _x: number, _z: number, _also?: { cold?: boolean; shove?: number }) => {},
  makeNoise: (_x: number, _z: number, _carries: number) => {},
  /** The end of them, all at once, and what everybody is going to say about it */
  slay: (_by: string, _how: readonly string[]) => {},
  /** The player's heart: 1 on each beat, fading to 0 */
  beat: 0,
  /** Kick of the last shot, 1 fading to 0 */
  recoil: 0,
  begin() {
    cargoRun.health = FULL_HEALTH; cargoRun.locker = -1; cargoRun.dying = false; cargoRun.ruin = 0; cargoRun.recoil = 0; cargoRun.beat = 0; cargoRun.hold = null; cargoRun.struggles = 0
    hud = { ...fresh() }; listeners.forEach(listener => listener())
  },
  /** One jolt of the screen, for being caught */
  flash() { cargoHud.set({ hurt: hud.hurt + 1 }) },
  /** Got away, but not in one piece */
  scratch() { cargoHud.set({ scratches: Math.min(MOST_SCRATCHES, hud.scratches + 1) }) },
  /** Slowly bleeds them while something has hold of them. Returns true when nothing is left. */
  drain(amount: number) {
    cargoRun.health = Math.max(0, cargoRun.health - amount)
    cargoHud.set({ health: Math.ceil(cargoRun.health) })
    return cargoRun.health <= 0
  },
}
