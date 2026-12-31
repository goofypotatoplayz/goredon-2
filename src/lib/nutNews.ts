/** What anybody upstairs can ask of whoever is running the night. On its own, so that a packet can be read without building a restaurant. */
export const NUTS = ['peanut', 'wally', 'sammy', 'pip'] as const
export type NutKind = typeof NUTS[number]
export const BUTTONS = ['door-0', 'door-1', 'light-0', 'light-1', 'cam-1', 'cam-2', 'cam-3', 'cam-4', 'lure'] as const
export type OfficeButton = typeof BUTTONS[number]
export type NutNews =
  | { kind: 'nut'; what: 'press'; button: OfficeButton }
  /** `worth` is in the same money as a gun's damage */
  | { kind: 'nut'; what: 'hit'; which: NutKind; worth: number }
  /** Seconds of torch, in the face */
  | { kind: 'nut'; what: 'flash'; seconds: number }
/** More than any one of them could be hit for at once */
const MOST = 200
export function readNutNews(v: Record<string, unknown>): NutNews | null {
  const num = (n: unknown, most: number): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= most
  if (v.what === 'press') return BUTTONS.includes(v.button as OfficeButton) ? { kind: 'nut', what: 'press', button: v.button as OfficeButton } : null
  if (v.what === 'hit') return NUTS.includes(v.which as NutKind) && num(v.worth, MOST) ? { kind: 'nut', what: 'hit', which: v.which as NutKind, worth: v.worth } : null
  return v.what === 'flash' && num(v.seconds, 1) ? { kind: 'nut', what: 'flash', seconds: v.seconds } : null
}
