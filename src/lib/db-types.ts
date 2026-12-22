// Auto-generated from your database schema — do not edit by hand.
// Regenerates automatically whenever a table is created or altered.

export type PlayerCosmeticsRow = {
  id: string
  userId: string
  coins: number | string
  partyHatOwned: boolean
  equippedCosmetic: string
  createdAt: string
  updatedAt: string
  capOwned: boolean
  crownOwned: boolean
  bodyColor: string
  plushieOwned: boolean
  plushieEquipped: boolean
  beltItems: string
}

export type UsersRow = {
  id: string
  email: string
  emailVerified: number | string | null
  displayName: string | null
  avatarUrl: string | null
  phone: string | null
  phoneVerified: number | string | null
  role: string | null
  metadata: string | null
  createdAt: string
  updatedAt: string
  lastSignIn: string
}
