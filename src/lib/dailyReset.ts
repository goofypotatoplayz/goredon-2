export type ChallengeDifficulty = 'easy' | 'hard' | 'impossible'

export const CHALLENGE_REWARDS = {
  easy: { dna: 100, label: 'Easy Climb', height: 22 },
  hard: { dna: 500, label: 'Hard Climb', height: 34 },
  impossible: { dna: 1000, label: 'Impossible Lava Climb', height: 46 },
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

/**
 * Claims the daily DNA reward for a difficulty and unlocks the Neon Slider if Impossible is beaten.
 */
export function claimChallengeReward(difficulty: ChallengeDifficulty): {
  dnaAwarded: number
  cosmeticUnlocked: boolean
} {
  const isClaimable = isChallengeRewardClaimable(difficulty)
  const currentPeriod = getCurrentPacificPeriodId()

  let dnaAwarded = 0
  let cosmeticUnlocked = false

  if (isClaimable) {
    dnaAwarded = CHALLENGE_REWARDS[difficulty].dna
    if (typeof window !== 'undefined') {
      localStorage.setItem(`${STORAGE_CLAIM_PREFIX}${difficulty}`, currentPeriod)
    }
  }

  // Check one-time Rare Neon Color Bar permanent unlock on Impossible
  if (difficulty === 'impossible') {
    if (!isNeonSliderUnlocked()) {
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_NEON_UNLOCKED, 'true')
      }
      cosmeticUnlocked = true
    }
  }

  return { dnaAwarded, cosmeticUnlocked }
}

/**
 * Checks if the Rare Neon Color Bar / Glow Slider is permanently unlocked.
 */
export function isNeonSliderUnlocked(): boolean {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(STORAGE_NEON_UNLOCKED) === 'true'
}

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
