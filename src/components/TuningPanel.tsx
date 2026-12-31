import { useState } from 'react'
import { toast } from 'sonner'
import { changedKnobs, KNOBS, resetTuning, saveTuning, tuningText } from '@/lib/tuning'

const GROUPS = [...new Set(KNOBS.map(k => k.group))]

/** The Inspector: every feel, balance and pacing number, live. Open the game with ?tune to get it. */
export function TuningPanel() {
  const [open, setOpen] = useState(true), [, redraw] = useState(0)
  const changed = changedKnobs(), update = () => { saveTuning(); redraw(n => n + 1) }
  const copy = async () => {
    try { await navigator.clipboard.writeText(tuningText()); toast.success('Copied', { description: 'Paste them into the files they name to keep them for everyone.' }) }
    catch { toast.error('The browser would not let me copy', { description: 'Select the text at the bottom of the panel instead.' }) }
  }
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="chip fixed left-5 top-28 z-40">Inspector{changed.length ? `, ${changed.length} changed` : ''}</button>
  return <section aria-label="Inspector" data-testid="tuning" onKeyDown={event => event.stopPropagation()} className="steel fixed bottom-20 left-4 top-28 z-40 flex w-[min(22rem,calc(100vw-2rem))] flex-col text-[#d9d0b8]">
    <header className="flex items-center justify-between gap-2 px-4 pb-2 pt-3">
      <p className="font-stencil text-2xl leading-none">Inspector</p>
      <button type="button" onClick={() => setOpen(false)} className="text-sm underline underline-offset-2">Tuck away</button>
    </header>
    <div className="watch-scrollbar min-h-0 flex-1 overflow-y-auto px-4">
      {GROUPS.map(group => <details key={group} open={group === 'Movement'} className="border-t border-[#d9d0b8]/20 py-2">
        <summary className="cursor-pointer text-lg font-semibold">{group}{KNOBS.some(k => k.group === group && changed.includes(k)) && <span className="ml-2 text-sm font-normal text-[#dcb84a]">changed</span>}</summary>
        {KNOBS.filter(k => k.group === group).map(k => {
          const value = k.get(), moved = changed.includes(k)
          return <label key={k.id} className="mt-1.5 grid grid-cols-[1fr_4.6rem] items-center gap-x-2 text-sm" title={k.id}>
            <span className={moved ? 'text-[#dcb84a]' : ''}>{k.label}</span>
            <input type="number" value={Number(value.toFixed(4))} step={k.step} min={k.min} max={k.max} onChange={event => { const next = Number(event.target.value); if (event.target.value !== '' && Number.isFinite(next)) { k.set(Math.min(k.max, Math.max(k.min, next))); update() } }} className="row-span-2 h-8 border border-[#d9d0b8]/30 bg-[#0e100f] px-1.5 text-right" />
            <input type="range" aria-label={k.label} min={k.min} max={k.max} step={k.step} value={value} onChange={event => { k.set(Number(event.target.value)); update() }} className="w-full accent-[#c9a227]" />
          </label>
        })}
      </details>)}
      {changed.length > 0 && <pre className="my-3 select-all whitespace-pre-wrap bg-[#0e100f] p-2 text-xs">{tuningText()}</pre>}
    </div>
    <footer className="flex gap-2 border-t border-[#d9d0b8]/20 p-3">
      <button type="button" onClick={() => void copy()} disabled={!changed.length} className="chip flex-1 disabled:opacity-40">Copy {changed.length || ''} changes</button>
      <button type="button" onClick={() => { resetTuning(); redraw(n => n + 1) }} disabled={!changed.length} className="chip disabled:opacity-40">Put back</button>
    </footer>
  </section>
}
