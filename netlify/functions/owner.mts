import type { Config } from '@netlify/functions'
import { scryptSync, timingSafeEqual } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { owner } from '../../db/schema.js'

/**
 * THE OWNER. Whoever gets the four digits right first has it, for good, and everybody after them is told it has gone.
 * Their browser makes up a twelve digit key and sends it along with the code. From then on the key is who they are: on another
 * machine they type that in instead. Saying the same thing twice is fine, so a claim that was heard but not answered is not lost.
 */
const SALT = 'gordon-owner-stand'
/** What the right four digits come to. It keeps them out of sight, and no more than that: there are only ten thousand to try. */
const CODE = 'fd748650db00057e0e3573667df702338182cf9d3578ff61e094b445870f3425'
const comesTo = (digits: string) => scryptSync(digits, SALT, 32).toString('hex')
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const answer = (says: 'owner' | 'wrong' | 'taken' | 'what', status: number) => Response.json({ says }, { status, headers: { 'cache-control': 'no-store' } })

export default async (req: Request) => {
  const said = await req.json().catch(() => null) as { code?: unknown; key?: unknown } | null, { code, key } = said ?? {}
  if (typeof key !== 'string' || !/^\d{12}$/.test(key) || code !== undefined && (typeof code !== 'string' || !/^\d{4}$/.test(code))) return answer('what', 400)
  if (typeof code === 'string' && !same(comesTo(code), CODE)) return answer('wrong', 403)
  const mine = comesTo(key)
  // Two people at the same moment is one insert that takes and one that does nothing
  if (code) await db.insert(owner).values({ seat: 1, keyHash: mine }).onConflictDoNothing()
  const [who] = await db.select().from(owner).where(eq(owner.seat, 1))
  return who && same(who.keyHash, mine) ? answer('owner', 200) : code ? answer('taken', 409) : answer('wrong', 403)
}

export const config: Config = { path: '/api/owner', method: 'POST', rateLimit: { windowSize: 60, windowLimit: 20, aggregateBy: ['ip', 'domain'] } }
