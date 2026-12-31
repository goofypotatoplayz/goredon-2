import { useSyncExternalStore } from 'react'
import { comfort } from '@/lib/comfort'
import { bloodColour, setBloodColour } from '@/lib/fleshTone'
import { buzz } from '@/lib/haptics'

/** What each player can turn down for their own stomach and hands */
export function ComfortControls() {
  const now = useSyncExternalStore(comfort.subscribe, comfort.get, comfort.get)
  return <details className="mt-3 border border-[var(--screen)]/20 bg-black/35 p-3 text-[var(--text)]">
    <summary className="cursor-pointer text-base">Shake and comfort</summary>
    <label className="mt-3 block text-sm" htmlFor="comfort-shake">Camera shake on a flat screen, {Math.round(now.shake * 100)}%
      <input id="comfort-shake" type="range" min="0" max="1" step="0.05" value={now.shake} onChange={event => comfort.set({ shake: Number(event.target.value) })} className="mt-1 w-full accent-[var(--screen)]" />
    </label>
    <label className="mt-2 block text-sm" htmlFor="comfort-haptics">Controller rumble, {Math.round(now.haptics * 100)}%
      <input id="comfort-haptics" type="range" min="0" max="1" step="0.05" value={now.haptics} onChange={event => { comfort.set({ haptics: Number(event.target.value) }); buzz('both', 0.7, 60) }} className="mt-1 w-full accent-[var(--screen)]" />
    </label>
    <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={now.tunnel} onChange={event => comfort.set({ tunnel: event.target.checked })} className="size-4 accent-[var(--screen)]" />Darken the edges when I move fast in VR</label>
    <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={bloodColour === 'blue'} onChange={event => setBloodColour(event.target.checked ? 'blue' : 'red')} className="size-4 accent-[var(--screen)]" />Blue blood, the way it used to be. Starts the game again</label>
    <p className="mt-2 text-sm text-[var(--quiet)]">A headset's view is never shaken, whatever this says.</p>
  </details>
}
