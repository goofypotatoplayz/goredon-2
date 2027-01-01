import { mod } from './mod'

/**
 * THE OWNER. There is one, ever, and the place has been taken: whoever got there first has it for good, and nobody else can be let in. It is the
 * server that says who (netlify/functions/owner.mts), and nobody is the owner in here until it has. Everything a moderator can do, a crown, all the DNA
 * there is and every Monster, and a switch on the watch to put the lot away.
 */
export type OwnerState = { /** The server says so */ yes: boolean; /** And they are not having a look at the game as anybody else would */ on: boolean; key: string | null }
export type OwnerAnswer = 'owner' | 'wrong' | 'busy' | 'lost'
export const OWNER_KEY = 12

/** `ASKED` is a key that was sent off back when the place was still going, and never answered. It may well be the owner's. */
const KEPT = 'ap3x-owner', ASKED = 'ap3x-owner-asked'
const nobody: OwnerState = { yes: false, on: false, key: null }
const read = (where: string) => { try { return localStorage.getItem(where) } catch { return null } }
const keep = (where: string, what: string | null) => { try { if (what === null) localStorage.removeItem(where); else localStorage.setItem(where, what) } catch { /* This visit only */ } }
const isKey = (key: unknown): key is string => typeof key === 'string' && new RegExp(`^\\d{${OWNER_KEY}}$`).test(key)
const asked = () => { const key = read(ASKED); return isKey(key) ? { key, on: true } : null }
function kept(): { key: string; on: boolean } | null {
  try { const was = JSON.parse(read(KEPT) ?? 'null') as { key?: unknown; on?: unknown } | null; return was && isKey(was.key) ? { key: was.key, on: was.on !== false } : asked() } catch { return asked() }
}

let now: OwnerState = nobody
const listeners = new Set<() => void>()
const set = (next: OwnerState) => { now = next; mod.lend(next.yes && next.on); listeners.forEach(tell => tell()) }

async function ask(key: string): Promise<OwnerAnswer> {
  try {
    const reply = await fetch('/api/owner', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key }), signal: AbortSignal.timeout(15_000) })
    if (reply.status === 429) return 'busy'
    const says = (await reply.json().catch(() => null) as { says?: unknown } | null)?.says
    return says === 'owner' || says === 'wrong' ? says : 'lost'
  } catch { return 'lost' }
}

const remembered = (key: string, on: boolean) => { keep(KEPT, JSON.stringify({ key, on })); keep(ASKED, null); set({ yes: true, on, key }) }

export const owner = {
  get: () => now,
  subscribe: (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell) } },
  /** The owner, on something they have not played on before. It only ever finds the one there is. */
  async restore(key: string): Promise<OwnerAnswer> {
    if (!isKey(key)) return 'wrong'
    const says = await ask(key); if (says === 'owner') remembered(key, true)
    return says
  },
  /** On the way in. Nobody is taken at their browser's word for it. */
  async remember(wait: (ms: number) => Promise<unknown> = ms => new Promise(done => setTimeout(done, ms))) {
    for (let go = 0; go < 6 && !now.yes; go++) {
      const was = kept(); if (!was) return
      const says = await ask(was.key); if (now.yes) return
      if (says === 'owner') { remembered(was.key, was.on); return }
      if (says === 'wrong') { keep(KEPT, null); keep(ASKED, null); return }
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
