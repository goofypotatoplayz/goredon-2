import { sql } from 'drizzle-orm'
import { check, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

/**
 * Who got to the owner stand first. One chair, and the database will not have a second one in the room: it can only be number 1, and there is only one of those.
 * What is kept is what their key comes to, never the key.
 */
export const owner = pgTable('owner', {
  seat: integer().primaryKey().default(1),
  keyHash: text('key_hash').notNull(),
  claimedAt: timestamp('claimed_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [check('owner_only_one', sql`${table.seat} = 1`)])
