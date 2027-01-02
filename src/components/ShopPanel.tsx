import { useBelt } from '@/hooks/useBeltItems'
import { isWorn, type Cosmetic, type GearId, type Outfit, type Owned, type ShopAction } from '@/lib/cosmetics'
import { dnaText } from '@/lib/owner'
import survivorImage from '@/assets/shop/survivor.png'
import rotImage from '@/assets/shop/rot.png'
import { COSMETICS, SHOP, type ShopEntry, type ShopType } from '@/lib/shop'

const TYPE_STYLE: Record<ShopType, string> = {
  Cosmetic: 'bg-[var(--screen)] text-[var(--ink)]',
  Item: 'bg-[var(--text)] text-[var(--ink)]',
  Weapon: 'bg-[var(--warn)] text-[var(--ink)]',
  Gun: 'bg-[var(--warn)] text-[var(--ink)]',
}

/** The shop, or the player's own wardrobe: everything bought so far, with the demon horns alongside. */
export function ShopPanel({ cosmeticsOnly = false, coins, owned, equipped, outfit, plushieEquipped, gear, busy, failedAction, onAction }: {
  cosmeticsOnly?: boolean
  coins: number | null
  owned: Owned
  equipped: Cosmetic
  outfit: Outfit
  plushieEquipped: boolean
  gear: readonly GearId[]
  busy: boolean
  failedAction: ShopAction | null
  onAction: (action: ShopAction) => void
}) {
  const belt = useBelt()
  const hornsOwned = owned.horns
  const worn = { hat: equipped, clothes: outfit, plushie: plushieEquipped, gear }
  const entries: readonly ShopEntry[] = cosmeticsOnly ? COSMETICS.filter(entry => owned[entry.id]) : SHOP
  const press = (entry: ShopEntry) => {
    if (entry.type === 'Item') belt.buy(entry.id, entry.price)
    else if (entry.type === 'Gun') belt.buyShopGun(entry.id)
    else if (entry.id === 'random-knife') belt.take()
    else onAction(owned[entry.id] || entry.id === 'antenna' ? entry.id : `buy-${entry.id}`)
  }
  const status = (entry: ShopEntry) => {
    if (entry.type === 'Cosmetic' && owned[entry.id]) {
      return isWorn(entry.id, worn) ? 'On you. Take it off' : 'Yours. Put it on'
    }
    if (entry.type === 'Gun' && belt.guns.has(entry.id)) return belt.items.includes(entry.id) ? 'On your belt' : 'Yours. Have it back'
    return `${entry.price} DNA`
  }
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-[var(--text)]">{cosmeticsOnly ? 'Your pegs' : 'Off the back of the bus'}</p>
        <p className="text-sm font-semibold text-[var(--screen)]">{coins === null ? '—' : dnaText(coins)} DNA</p>
      </div>
      {cosmeticsOnly && <p className="text-xs text-[var(--text)]/75">{entries.length > 1 ? 'Bought once, yours for good.' : 'Nothing here yet. Jerry sells hats and coats out of the bus on the crew deck.'}</p>}
      <div className="grid grid-cols-2 gap-2">
        {entries.map(entry => (
          <button
            key={entry.id}
            type="button"
            disabled={busy || belt.busy}
            onClick={() => press(entry)}
            className={`key !p-2 text-left text-xs ${failedAction === `buy-${entry.id}` ? 'key-warn' : ''}`}
          >
            <span className="relative block">
              <img src={entry.image} alt="" className="mx-auto h-20 w-20 object-contain" />
              <span className={`absolute left-0 top-0 rounded px-1.5 py-0.5 text-xs font-bold ${TYPE_STYLE[entry.type]}`}>
                {entry.type === 'Cosmetic' ? 'Wear' : entry.type}
              </span>
            </span>
            <span className="mt-1 block text-sm">{entry.name}</span>
            {entry.type === 'Gun' && <span className="mt-0.5 block text-[11px] leading-snug text-[var(--text)]/80">{entry.trick}.</span>}
            <span className="mt-0.5 block text-[var(--screen)]">{status(entry)}</span>
          </button>
        ))}
        {cosmeticsOnly && (
          <button
            type="button"
            disabled={busy || !hornsOwned}
            onClick={() => onAction('horns')}
            className="key key-warn !p-2 text-left text-xs"
          >
            <span className="relative block">
              <svg viewBox="0 0 80 80" aria-hidden="true" className={`mx-auto h-20 w-20 ${hornsOwned ? '' : 'opacity-40'}`}>
                <path d="M31 62C14 56 8 38 20 16c0 14 6 24 19 29zM49 62c17-6 23-24 11-46 0 14-6 24-19 29z" fill="#a03c22" stroke="#e5b48a" strokeWidth="1.5" strokeLinejoin="round" />
              </svg>
              <span className="absolute left-0 top-0 rounded bg-[var(--warn)] px-1.5 py-0.5 text-xs font-bold text-[#050505]">Trophy</span>
            </span>
            <span className="mt-1 block text-sm">Demon horns</span>
            <span className="mt-0.5 block text-[#ffb3a6]">{hornsOwned ? (equipped === 'horns' ? 'On you. Take it off' : 'Yours. Put it on') : 'Top of Impossible'}</span>
          </button>
        )}
        {cosmeticsOnly && owned.ownercrown && (
          <button type="button" disabled={busy} onClick={() => onAction('ownercrown')} className="key !p-2 text-left text-xs">
            <span className="relative block">
              <svg viewBox="0 0 80 80" aria-hidden="true" className="mx-auto h-20 w-20">
                <defs><linearGradient id="owner-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff3b8" /><stop offset=".45" stopColor="#f2b92e" /><stop offset="1" stopColor="#a86a0c" /></linearGradient></defs>
                <path d="M10 56 6 22l17 16L40 10l17 28 17-16-4 34z" fill="url(#owner-gold)" stroke="#7a4c08" strokeWidth="1.5" strokeLinejoin="round" />
                <rect x="9" y="54" width="62" height="15" rx="2" fill="#5a0f1c" stroke="#f2b92e" strokeWidth="1.5" />
                <text x="40" y="65.5" textAnchor="middle" fontSize="12" fontWeight="900" letterSpacing="1" fill="#ffe9a0">OWNER</text>
                <circle cx="6" cy="21" r="4" fill="#58e6ff" /><circle cx="40" cy="9" r="5" fill="#ff3f6a" /><circle cx="74" cy="21" r="4" fill="#58e6ff" />
              </svg>
              <span className="absolute left-0 top-0 rounded bg-[#f2b92e] px-1.5 py-0.5 text-xs font-bold text-[#241501]">The only one</span>
            </span>
            <span className="mt-1 block text-sm">Owner&rsquo;s Crown</span>
            <span className="mt-0.5 block text-[#ffd86b]">{equipped === 'ownercrown' ? 'On you. Take it off' : 'Yours. Put it on'}</span>
          </button>
        )}
        {cosmeticsOnly && owned.modhat && (
          <button type="button" disabled={busy} onClick={() => onAction('modhat')} className="key !p-2 text-left text-xs">
            <span className="relative block">
              <svg viewBox="0 0 80 80" aria-hidden="true" className="mx-auto h-20 w-20">
                <path d="M14 48C14 24 26 14 41 14s27 10 27 34z" fill="#15181c" />
                <path d="M9 50c14-6 49-6 63 0 2 5-4 8-9 7-15-4-31-4-46 0-5 1-10-2-8-7z" fill="#0b0d0f" stroke="var(--screen)" strokeWidth="1.5" />
                <text x="41" y="41" textAnchor="middle" fontSize="19" fontWeight="900" fill="#f4f7f5">MOD</text>
              </svg>
              <span className="absolute left-0 top-0 rounded bg-[var(--screen)] px-1.5 py-0.5 text-xs font-bold text-[var(--ink)]">Staff</span>
            </span>
            <span className="mt-1 block text-sm">Moderator Hat</span>
            <span className="mt-0.5 block text-[var(--screen)]">{equipped === 'modhat' ? 'On you. Take it off' : 'Yours. Put it on'}</span>
          </button>
        )}
        {cosmeticsOnly && (
          <button type="button" disabled={busy || !owned.survivor} onClick={() => onAction('survivor')} className="key key-warn !p-2 text-left text-xs">
            <span className="relative block">
              <img src={survivorImage} alt="" className={`mx-auto h-20 w-20 object-contain ${owned.survivor ? '' : 'opacity-40 grayscale'}`} />
              <span className="absolute left-0 top-0 rounded bg-[var(--warn)] px-1.5 py-0.5 text-xs font-bold text-[#050505]">Trophy</span>
            </span>
            <span className="mt-1 block text-sm">BTM survivor</span>
            <span className="mt-0.5 block text-[#ffb3a6]">{owned.survivor ? (outfit === 'survivor' ? 'On you. Take it off' : 'Yours. Put it on') : 'Live through Be the Monster'}</span>
          </button>
        )}
        {cosmeticsOnly && (
          <button type="button" disabled={busy || !owned.rot} onClick={() => onAction('rot')} className="key key-warn !p-2 text-left text-xs">
            <span className="relative block">
              <img src={rotImage} alt="" className={`mx-auto h-20 w-20 object-contain ${owned.rot ? '' : 'opacity-40 grayscale'}`} />
              <span className="absolute left-0 top-0 rounded bg-[var(--warn)] px-1.5 py-0.5 text-xs font-bold text-[#050505]">Trophy</span>
            </span>
            <span className="mt-1 block text-sm">Rot</span>
            <span className="mt-0.5 block text-[#ffb3a6]">{owned.rot ? (outfit === 'rot' ? 'On you. Take it off' : 'Yours. Put it on') : '5 minutes alive on the cargo ship, outside the safe zone'}</span>
          </button>
        )}
      </div>
    </div>
  )
}
