import type { Config } from '@netlify/functions'
import { scryptSync, timingSafeEqual } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { owner } from '../../db/schema.js'

/**
 * THE OWNER. The one place there was has been taken, and nothing in here can fill it, empty it or give it to anybody else: it only reads.
 * All it answers is whether a twelve digit key is the owner's. The key is who they are, on whatever they are playing on.
 */
const SALT = 'gordon-owner-stand'
const comesTo = (digits: string) => scryptSync(digits, SALT, 32).toString('hex')
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const answer = (says: 'owner' | 'wrong' | 'taken' | 'what', status: number) => Response.json({ says }, { status, headers: { 'cache-control': 'no-store' } })

export default async (req: Request) => {
  const said = await req.json().catch(() => null) as { code?: unknown; key?: unknown } | null, { code, key } = said ?? {}
  // Somebody with an old copy of the game still open, trying the stand that used to be on the bus
  if (code !== undefined) return answer('taken', 409)
  if (typeof key !== 'string' || !/^\d{12}$/.test(key)) return answer('what', 400)
  const mine = comesTo(key)
  const [who] = await db.select().from(owner).where(eq(owner.seat, 1))
  return who && same(who.keyHash, mine) ? answer('owner', 200) : answer('wrong', 403)
}

export const config: Config = { path: '/api/owner', method: 'POST', rateLimit: { windowSize: 60, windowLimit: 20, aggregateBy: ['ip', 'domain'] } }
