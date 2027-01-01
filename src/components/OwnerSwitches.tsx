import { useState, useSyncExternalStore } from 'react'
import { owner, spaced } from '@/lib/owner'

const LIT = { background: '#f2b92e', color: '#241501' }

/** What the owner can switch, on the page. It is in the watch and in the menu on 8, and still there when it is off, or there would be no way back. */
export function OwnerSwitches({ crownOn, onCrown, onSwitch }: { crownOn: boolean; onCrown: () => void; onSwitch?: (on: boolean) => void }) {
  const { yes, on, key } = useSyncExternalStore(owner.subscribe, owner.get, owner.get), [telling, setTelling] = useState(false)
  if (!yes) return null
  return <div className="grid gap-1.5">
    <button type="button" aria-pressed={on} onClick={event => { owner.use(!on); onSwitch?.(!on); event.currentTarget.blur() }} className="key text-left" style={on ? LIT : undefined}>
      <span className="flex justify-between text-sm font-medium"><span>Owner rank</span><span>{on ? 'On' : 'Off'}</span></span>
      <span className="block text-xs opacity-75">{on ? 'Infinite DNA, every monster, and moderator powers' : 'Just a player. Everything is put away'}</span>
    </button>
    {on && <button type="button" aria-pressed={crownOn} onClick={event => { onCrown(); event.currentTarget.blur() }} className="key text-left" style={crownOn ? LIT : undefined}>
      <span className="flex justify-between text-sm font-medium"><span>Owner&rsquo;s crown</span><span>{crownOn ? 'On' : 'Off'}</span></span>
      <span className="block text-xs opacity-75">There is only one of these</span>
    </button>}
    <button type="button" onClick={event => { setTelling(!telling); event.currentTarget.blur() }} className="key text-left">
      <span className="flex justify-between text-sm font-medium"><span>Owner key</span><span>{telling ? 'Hide' : 'Show'}</span></span>
      <span className="block text-xs opacity-75">{telling && key ? <><b className="block select-all pointer-events-auto text-base tracking-wider">{spaced(key)}</b>Type it into the moderator keypad upstairs on the bus, on anything else you play on, and press enter. Tell nobody.</> : 'For playing on something else'}</span>
    </button>
  </div>
}
