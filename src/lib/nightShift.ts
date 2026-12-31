import { freshOffice, type OfficeState } from './galleySecurityOffice'
import type { NutState } from './nutCrewAI'
import type { NutKind, OfficeButton } from './nutNews'

/** Tonight, as this player's game sees it: read every frame by everything upstairs, whoever is doing the thinking */
export const nightShift = {
  office: freshOffice() as OfficeState,
  nuts: [] as readonly NutState[],
  /** Whether this player is up there at all */
  upstairs: false,
  /** The button in the middle of the view, near enough to press. F and the mouse are about that and nothing else until they look away. */
  aimed: null as OfficeButton | null,
  /** Tell whoever is running the night, which may be this game */
  press: (_button: OfficeButton) => {},
  hit: (_which: NutKind, _worth: number) => {},
  /** Points the ship's four real lights at whatever is round a place. Only for as long as it takes to have its picture taken. */
  light: (_at: { x: number; y: number; z: number }) => {},
}
export const BUTTON_TEXT: Record<OfficeButton, string> = { 'door-0': 'for the left door', 'door-1': 'for the right door', 'light-0': 'for the left hall light', 'light-1': 'for the right hall light', 'cam-1': 'to watch the stage', 'cam-2': 'to watch the dining room', 'cam-3': 'to watch the kitchen', 'cam-4': 'to watch the hallway', lure: 'to play them the tape' }
