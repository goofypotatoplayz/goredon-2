import type { Vector3 } from 'three'
import { handContact, shipFloor } from '@/components/ShipCollision'
import { cloudContact, cloudFloor } from './clouds'
import { challengeContact, challengeFloor } from './challengeWorld'
import { cargoContact, cargoFloor } from './cargoLayout'
import { colossalContact, colossalFloor } from './colossal'
import { TABLE, tableRadius } from './lastCall'
import { table } from './lastCallTable'
import { mallContact, mallFloor } from './mall'
import type { NetworkPlayer } from './multiplayer'

/** What there is to stand on and bump into, wherever somebody is */
export interface Ground { contact: (at: Vector3) => Vector3 | null; floor: (at: Vector3) => number }
type GameMap = NetworkPlayer['map']
/** The sandbox is out past the arcade, and is stood on the same way as anywhere else in BTM */
export const inBtm = (map: string | undefined): boolean => map === 'mall' || map === 'sandbox'
const course = (level: 'easy' | 'hard' | 'impossible'): Ground => ({ contact: at => challengeContact(at, level), floor: at => challengeFloor(at, level) })
const GROUNDS: Record<GameMap, Ground> = { ship: { contact: handContact, floor: shipFloor }, cargo: { contact: cargoContact, floor: cargoFloor }, mall: { contact: mallContact, floor: mallFloor }, sandbox: { contact: mallContact, floor: mallFloor }, /** Nobody gets up. What they drop lands on the table, or under it. */ lastcall: { contact: () => null, floor: at => at.y > TABLE.top - 0.12 && Math.hypot(at.x, at.z) < tableRadius(table.supper.chairs) ? TABLE.top : 0 }, clouds: { contact: cloudContact, floor: cloudFloor }, colossal: { contact: colossalContact, floor: colossalFloor }, 'challenge-easy': course('easy'), 'challenge-hard': course('hard'), 'challenge-impossible': course('impossible') }
export const groundOf = (map: GameMap): Ground => GROUNDS[map]
