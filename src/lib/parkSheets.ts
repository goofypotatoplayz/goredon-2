import { FLOORS, FOYER, HALL } from './park'
import { paintMarks, placeOf, type Mark } from './siloSheets'

/** What the waterpark had written on it, by hand, by whoever was on that week */
const CREAM = '#d6ceb4', SEA = '#3f6a6e', BRICK = '#8c3a26', INK = '#1d1f1c'
export const PARK_MARKS = {
  waves: { box: [0, 0, 8, 2], ink: SEA, lines: ['WAVE HALL'], worn: 1.5 }, changing: { box: [8, 0, 8, 2], ink: SEA, lines: ['CHANGING'], worn: 1.7 },
  half: { box: [0, 2, 8, 3], ink: SEA, lines: ['WAVES', 'EVERY HALF HOUR. LISTEN FOR THE HORN.'], worn: 1.4 }, diving: { box: [8, 2, 8, 3], ink: BRICK, lines: ['NO DIVING', 'IT IS NOT AS DEEP AS IT LOOKS'], worn: 1.2 },
  out: { box: [0, 5, 4, 2], ink: BRICK, lines: ['WAY OUT'], worn: 1.7 }, shallow: { box: [4, 5, 4, 2], ink: INK, lines: ['0.5 m'], worn: 1.8 }, running: { box: [8, 5, 8, 2], ink: BRICK, lines: ['NO RUNNING'], worn: 1.6 },
  long: { box: [0, 7, 5, 2], ink: INK, lines: ['THE LONG ONE'], plate: '#8fb4b6', worn: 1.5 }, drain: { box: [5, 7, 6, 2], ink: CREAM, lines: ['STORM DRAIN'], plate: '#7d3c30', worn: 1.3 }, dark: { box: [11, 7, 5, 2], ink: CREAM, lines: ['LIGHTS OUT'], plate: '#33423a', worn: 1.2 },
  shut: { box: [0, 9, 6, 3], ink: BRICK, lines: ['CLOSED', 'WAITING FOR A PART'], plate: '#b6ab8c', worn: 0.9 }, snacks: { box: [6, 9, 10, 3], ink: BRICK, lines: ['SNACKS', 'CHIPS   ICES   HOT DOUGHNUTS'], plate: '#a8906a', worn: 1.8 },
  showers: { box: [0, 12, 6, 2], ink: SEA, lines: ['SHOWERS'], worn: 1.4 }, lockers: { box: [6, 12, 6, 2], ink: SEA, lines: ['LOCKERS'], worn: 1.5 }, lagoon: { box: [10, 14, 6, 2], ink: SEA, lines: ['THE LAGOON'], worn: 1.6 }, tickets: { box: [12, 12, 4, 2], ink: SEA, lines: ['TICKETS'], worn: 1.4 }, one: { box: [0, 14, 10, 2], ink: BRICK, lines: ['ONE AT A TIME'], plate: '#b6ab8c', worn: 1.5 },
} as const satisfies Record<string, Mark>
export type ParkMark = keyof typeof PARK_MARKS
export const parkSheet = () => paintMarks(PARK_MARKS)
export const parkMark = (id: ParkMark) => placeOf(PARK_MARKS[id])
/** Where each went: its middle, which way it faces (0 is south, 90 east), and how big it is. `lie` is flat on the floor. */
export const PARK_PLACED: readonly { id: ParkMark; x: number; y: number; z: number; deg: number; wide: number; tall: number; lie?: boolean; askew?: number }[] = [
  { id: 'waves', x: -6.6, y: 6.2, z: HALL.z1 + 0.51, deg: 0, wide: 7.2, tall: 1.8 }, { id: 'changing', x: -4.6, y: 2.86, z: 26.54, deg: 180, wide: 4.4, tall: 1.1 }, { id: 'half', x: -20.98, y: 6.5, z: -42.6, deg: 90, wide: 5, tall: 1.8 }, { id: 'diving', x: 0, y: 1.2, z: -55.575, deg: 0, wide: 3.6, tall: 1.35 },
  { id: 'lagoon', x: 56.78, y: 4.2, z: 2, deg: 270, wide: 3, tall: 0.72 }, { id: 'tickets', x: 11.4, y: 3.62, z: FOYER.z0 - 0.41, deg: 180, wide: 1.9, tall: 0.56 }, { id: 'out', x: 0, y: 3.2, z: FOYER.z1 - 0.13, deg: 180, wide: 2, tall: 0.6 }, { id: 'running', x: 7.4, y: 2.2, z: -26.02, deg: 180, wide: 3.4, tall: 0.85 }, { id: 'shallow', x: 0, y: 0.016, z: -30.7, deg: 180, wide: 1.3, tall: 0.65, lie: true },
  { id: 'long', x: 4.56, y: FLOORS[3] + 1.2, z: 3.2, deg: 270, wide: 1.5, tall: 0.6, askew: 0.05 }, { id: 'drain', x: 3.4, y: FLOORS[3] + 1.2, z: 4.56, deg: 180, wide: 1.6, tall: 0.55 }, { id: 'dark', x: 4.56, y: FLOORS[2] + 1.15, z: -0.4, deg: 270, wide: 1.4, tall: 0.56, askew: -0.12 }, { id: 'shut', x: 4.56, y: FLOORS[1] + 1.1, z: -0.3, deg: 270, wide: 1.2, tall: 0.6, askew: 0.2 },
  { id: 'one', x: 0.2, y: 2.3, z: 4.62, deg: 0, wide: 2.6, tall: 0.52, askew: -0.04 }, { id: 'snacks', x: -30.2, y: 2.5, z: 12.5, deg: 90, wide: 3.1, tall: 0.6 }, { id: 'showers', x: -5.49, y: 2.7, z: 38.4, deg: 90, wide: 1.5, tall: 0.5 }, { id: 'lockers', x: 5.49, y: 2.7, z: 31.5, deg: 270, wide: 1.5, tall: 0.5 },
  // And out in the wings, off the same stencils
  { id: 'lockers', x: 57.5, y: 2.8, z: -48, deg: 90, wide: 1.5, tall: 0.5 }, { id: 'showers', x: 60.5, y: 2.8, z: -56.7, deg: 270, wide: 1.5, tall: 0.5 }, { id: 'running', x: 84, y: 2.7, z: 20.26, deg: 0, wide: 3.4, tall: 0.85 }, { id: 'diving', x: 41, y: 2.1, z: -94.74, deg: 0, wide: 3.6, tall: 1.35 },
  { id: 'shut', x: -40.76, y: 2, z: 63, deg: 270, wide: 2.2, tall: 1.1, askew: 0.07 }, { id: 'snacks', x: 84.8, y: 3, z: 15.09, deg: 180, wide: 3.1, tall: 0.56 }, { id: 'out', x: 29.95, y: 3.2, z: 60.76, deg: 0, wide: 2, tall: 0.6 }, { id: 'changing', x: -92, y: 3, z: 32.26, deg: 0, wide: 3.6, tall: 0.9 },
]
