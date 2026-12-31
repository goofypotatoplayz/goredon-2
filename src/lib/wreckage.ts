import type { Vector3 } from 'three'

/**
 * WHAT COMES DOWN WHEN SOMETHING HITS IT. Whichever map is up and has anything in it that breaks puts itself in here,
 * and whatever is doing the hitting (a claw, a shell, a bullet on its fourth wall) only ever has to know about this.
 */
export interface Breakable {
  /** Something hit, here, going that way, this hard: a fist is 1, a shell about 3. Says whether anything gave. */
  strike(at: Vector3, way: Vector3, power: number): boolean
}
let here: Breakable | null = null
export const wreckage = {
  /** Put one up. Gives back a way of taking it down again. */
  use(it: Breakable) { here = it; return () => { if (here === it) here = null } },
  strike: (at: Vector3, way: Vector3, power: number) => here?.strike(at, way, power) ?? false,
}
