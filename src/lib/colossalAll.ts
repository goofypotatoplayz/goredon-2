import { bedroom } from './colossalBedroom'
import { bots } from './colossalBots'
import { cells } from './colossalCells'
import { fight } from './colossalFight'
import { extras } from './colossalExtras'
import { game } from './colossalGame'
import { drivers, rigs } from './colossalRigs'
import { vac } from './colossalVac'

/** EVERYTHING ELSE THAT GOES ON IN COLOSSAL, told to join in. In one place, so that none of them has to be first. */
for (const one of [fight, cells, bots, bedroom, vac, extras, drivers]) if (!game.also.includes(one)) game.also.push(one)
export { bedroom, bots, cells, extras, fight, game, rigs, vac }
