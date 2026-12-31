import { Vector3 } from 'three'
import { from, playBonnetSound } from './gameSounds'
import { buzz } from './haptics'
import { vrMultiplayer } from './multiplayer'
import { CARS, startle, STREET } from './stripmall'

const at = new Vector3()
/** Hits a car, here and in everybody else's game. It makes the noise a car makes when it is hit, and then the other one. */
export function setOff(which: number, mine: boolean, hard = 0.6) {
  const car = CARS[which]; if (!car) return false
  if (mine) { from(at.set(STREET.x + car.x, 0.9, STREET.z + car.z), () => playBonnetSound(Math.min(1, 0.4 + hard * 0.6))); buzz('both', 0.5, 90) }
  if (!startle(which, performance.now())) return false
  if (mine) vrMultiplayer.play({ kind: 'alarm', which }); else from(at.set(STREET.x + car.x, 0.9, STREET.z + car.z), () => playBonnetSound(0.7))
  return true
}
