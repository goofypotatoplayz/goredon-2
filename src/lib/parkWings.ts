import { east } from './parkEast'
import { north } from './parkNorth'
import type { RoomId } from './parkPlan'
import { shell } from './parkShell'
import { south } from './parkSouth'
import { Site } from './parkTools'
import { west } from './parkWest'

/** Everything round the outside of the old waterpark, put up in the order it was built: walls first, then what is in each of them. */
export const WINGS = new Site<RoomId>('spa')
shell(WINGS); west(WINGS); north(WINGS); east(WINGS); south(WINGS)
