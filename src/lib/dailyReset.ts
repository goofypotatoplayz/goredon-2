export type ChallengeDifficulty = 'easy' | 'hard' | 'impossible'

export const CHALLENGE_REWARDS = {
  easy: { dna: 100, label: 'The short climb', height: 14 },
  hard: { dna: 500, label: 'The long climb', height: 34 },
  impossible: { dna: 1000, label: 'The whole shaft', height: 58 },
} as const

const STORAGE_NEON_UNLOCKED = 'ap3x-neon-slider-unlocked'
const STORAGE_NEON_GLOW = 'ap3x-neon-glow-level'
const STORAGE_CLAIM_PREFIX = 'ap3x-challenge-claimed-'

/**
 * Returns current date/time parts in America/Los_Angeles (Pacific Time)
 */
export function getPacificTimeParts(now = new Date()): {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
} {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
  })
  const parts = dtf.formatToParts(now)
  const map: Record<string, number> = {}
  parts.forEach(p => {
    if (p.type !== 'literal') map[p.type] = parseInt(p.value, 10)
  })
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour,
    minute: map.minute,
    second: map.second,
  }
}

/**
 * Returns a deterministic ID for the current Pacific 12:00 PM period.
 * Changes every day exactly at 12:00 PM Pacific Time.
 */
export function getCurrentPacificPeriodId(now = new Date()): string {
  const pt = getPacificTimeParts(now)
  if (pt.hour >= 12) {
    // Current period started today at 12:00 PM PT
    return `${pt.year}-${String(pt.month).padStart(2, '0')}-${String(pt.day).padStart(2, '0')}`
  }
  // Current period started yesterday at 12:00 PM PT
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const yPt = getPacificTimeParts(yesterday)
  return `${yPt.year}-${String(yPt.month).padStart(2, '0')}-${String(yPt.day).padStart(2, '0')}`
}

/**
 * Calculates hours and minutes remaining until the next 12:00 PM Pacific Time reset.
 */
export function getTimeUntilNextPacific12PM(now = new Date()): string {
  const pt = getPacificTimeParts(now)
  let hoursLeft: number
  let minutesLeft: number

  if (pt.hour < 12) {
    hoursLeft = 11 - pt.hour
    minutesLeft = 60 - pt.minute
  } else {
    hoursLeft = 23 - pt.hour + 12
    minutesLeft = 60 - pt.minute
  }

  if (minutesLeft === 60) {
    hoursLeft += 1
    minutesLeft = 0
  }

  if (hoursLeft <= 0 && minutesLeft <= 0) return 'Resetting now'
  return `${hoursLeft}h ${minutesLeft}m`
}

/**
 * Checks if the daily DNA reward for a difficulty is available to claim today.
 */
export function isChallengeRewardClaimable(difficulty: ChallengeDifficulty): boolean {
  if (typeof window === 'undefined') return true
  const currentPeriod = getCurrentPacificPeriodId()
  const lastClaimedPeriod = localStorage.getItem(`${STORAGE_CLAIM_PREFIX}${difficulty}`)
  return lastClaimedPeriod !== currentPeriod
}

export interface ChallengeReward {
  /** 0 when today's DNA for this course was already claimed. */
  dna: number
  /** True only the first time Impossible is beaten. */
  unlocked: boolean
}

/** Records a finished course. Call this only once its DNA is safely saved. */
export function markChallengeBeaten(difficulty: ChallengeDifficulty) {
  localStorage.setItem(`${STORAGE_CLAIM_PREFIX}${difficulty}`, getCurrentPacificPeriodId())
  if (difficulty === 'impossible') localStorage.setItem(STORAGE_NEON_UNLOCKED, 'true')
}

/**
 * Whether Impossible has ever been beaten on this browser.
 * That permanently unlocks both the neon glow slider and the demon horns.
 */
export function isImpossibleBeaten(): boolean {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(STORAGE_NEON_UNLOCKED) === 'true'
}

/** Surface brightness at 100% on the glow bar. Much higher and the body burns out into a flat shape. */
export const GLOW_STRENGTH = 0.95

/**
 * Gets saved neon glow intensity (0.0 to 1.0).
 */
export function getSavedNeonGlow(): number {
  if (typeof window === 'undefined') return 0
  const val = parseFloat(localStorage.getItem(STORAGE_NEON_GLOW) || '0')
  return isNaN(val) ? 0 : Math.max(0, Math.min(1, val))
}

/**
 * Saves neon glow intensity (0.0 to 1.0).
 */
export function saveNeonGlow(intensity: number) {
  if (typeof window === 'undefined') return
  const clamped = Math.max(0, Math.min(1, intensity))
  localStorage.setItem(STORAGE_NEON_GLOW, String(clamped))
}
