export const MAX_NAME = 20
/** Shown for someone who is still on the start screen and has not typed a name yet */
export const NO_NAME = 'New player'

const STORAGE_NAME = 'playerName'
/** Where names were kept before players chose their own */
const OLD_STORAGE_NAME = 'ap3x-meta-username'
const MADE_UP = /^(Meta(Pilot|User)|VRPilot)[#_ -]?\d*$/i

export const cleanName = (name: string) => name.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, MAX_NAME).trim()

/** The name the player chose, or '' if they still have to. Never makes one up. */
export function getSavedName(): string {
  if (typeof window === 'undefined') return ''
  const saved = cleanName(localStorage.getItem(STORAGE_NAME) ?? '')
  if (saved) return saved
  // Keep a name someone typed on the multiplayer board, but not one the game invented for them
  const old = cleanName(localStorage.getItem(OLD_STORAGE_NAME) ?? '')
  if (!old || MADE_UP.test(old)) return ''
  localStorage.setItem(STORAGE_NAME, old)
  return old
}

export function saveName(name: string) {
  if (typeof window !== 'undefined') localStorage.setItem(STORAGE_NAME, cleanName(name))
}
