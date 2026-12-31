import { mod } from './mod'

/**
 * THE OWNER. There is one, ever: whoever got to the stand upstairs on the bus first with the right four digits. It is the server that says who (netlify/functions/owner.mts),
 * and nobody is the owner in here until it has. Everything a moderator can do, a crown, all the DNA there is and every Monster, and a switch to put the lot away.
 */
export type OwnerState = { /** The server says so */ yes: boolean; /** And they are not having a look at the game as anybody else would */ on: boolean; key: string | null }
export type OwnerAnswer = 'owner' | 'wrong' | 'taken' | 'busy' | 'lost'
export const OWNER_CODE = 4, OWNER_KEY = 12

const KEPT = 'ap3x-owner', ASKED = 'ap3x-owner-asked'
const nobody: OwnerState = { yes: false, on: false, key: null }
const read = (where: string) => { try { return localStorage.getItem(where) } catch { return null } }
const keep = (where: string, what: string | null) => { try { if (what === null) localStorage.removeItem(where); else localStorage.setItem(where, what) } catch { /* This visit only */ } }
const isKey = (key: unknown): key is string => typeof key === 'string' && new RegExp(`^\\d{${OWNER_KEY}}$`).test(key)
function kept(): { key: string; on: boolean } | null {
  try { const was = JSON.parse(read(KEPT) ?? 'null') as { key?: unknown; on?: unknown } | null; return was && isKey(was.key) ? { key: was.key, on: was.on !== false } : null } catch { return null }
}
/** Twelve digits off the dice, all of them fair */
export const newKey = () => Array.from(crypto.getRandomValues(new Uint32Array(OWNER_KEY)), n => n % 10).join('')

let now: OwnerState = nobody
const listeners = new Set<() => void>()
const set = (next: OwnerState) => { now = next; mod.lend(next.yes && next.on); listeners.forEach(tell => tell()) }

async function ask(body: { key: string; code?: string }): Promise<OwnerAnswer> {
  try {
    const reply = await fetch('/api/owner', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) })
    if (reply.status === 429) return 'busy'
    const says = (await reply.json().catch(() => null) as { says?: unknown } | null)?.says
    return says === 'owner' || says === 'wrong' || says === 'taken' ? says : 'lost'
  } catch { return 'lost' }
}

export const owner = {
  get: () => now,
  subscribe: (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell) } },
  /** Four digits is somebody trying to be the owner. Twelve is the owner, on something they have not played on before. */
  async enter(digits: string): Promise<OwnerAnswer> {
    if (digits.length !== OWNER_CODE && !isKey(digits)) return 'wrong'
    const claiming = digits.length === OWNER_CODE
    // The same key until there is an answer, or losing the reply would lose the crown
    const asked = read(ASKED), key = claiming ? isKey(asked) ? asked : newKey() : digits; if (claiming) keep(ASKED, key)
    const says = await ask(claiming ? { key, code: digits } : { key })
    if (says !== 'lost' && says !== 'busy') keep(ASKED, null)
    if (says === 'owner') { keep(KEPT, JSON.stringify({ key, on: true })); set({ yes: true, on: true, key }) }
    return says
  },
  /** On the way in. Nobody is taken at their browser's word for it. */
  async remember(wait: (ms: number) => Promise<unknown> = ms => new Promise(done => setTimeout(done, ms))) {
    for (let go = 0; go < 6 && !now.yes; go++) {
      const was = kept(); if (!was) return
      const says = await ask({ key: was.key }); if (now.yes) return
      if (says === 'owner') { set({ yes: true, on: was.on, key: was.key }); return }
      if (says === 'wrong') { keep(KEPT, null); return }
      await wait(4000 * 2 ** go)
    }
  },
  /** The switch. Off is a perfectly ordinary player, with whatever they really had. */
  use(on: boolean) { if (!now.yes || now.on === on) return; keep(KEPT, JSON.stringify({ key: now.key, on })); set({ ...now, on }) },
  /** For tests */
  forget() { keep(KEPT, null); keep(ASKED, null); set(nobody) },
}
export const isOwning = () => now.yes && now.on
/** Something that costs DNA, done with all of it there is, and none of it coming out of what is really in the bank */
export function onTheHouse<T extends { coins: number | string }>(save: T, spend: (save: T) => T, free = isOwning()): T { return free ? { ...spend({ ...save, coins: Infinity }), coins: save.coins } : spend(save) }
/** Four at a time, for reading out */
export const spaced = (key: string) => key.replace(/(\d{4})(?=\d)/g, '$1 ')
/** The DNA on every screen */
export const dnaText = (coins: number) => coins === Infinity ? '∞' : coins.toLocaleString('en-GB')
