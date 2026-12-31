import { useId } from 'react'
import type { RefObject } from 'react'
import { MAX_NAME } from '@/lib/playerName'

/** Where a player types the name everyone else sees. Browsers cannot read it from the Meta account. */
export function NameForm({ value, error, onChange, onSave, onCancel, input, autoFocus, paper }: {
  value: string
  error: boolean
  onChange: (name: string) => void
  onSave: () => void
  onCancel?: () => void
  input?: RefObject<HTMLInputElement | null>
  autoFocus?: boolean
  /** Printed on the docket rather than on the wrist unit */
  paper?: boolean
}) {
  const id = useId()
  return <form onSubmit={event => { event.preventDefault(); onSave() }} onKeyDown={event => { if (event.key === 'Escape') onCancel?.() }}>
    <label htmlFor={id} className={`block text-base ${paper ? 'text-[#231f17]' : 'text-[#f1ead8]'}`}>Your Meta or display name</label>
    <div className="mt-2 flex gap-2">
      <input
        id={id}
        ref={input}
        value={value}
        onChange={event => onChange(event.target.value)}
        maxLength={MAX_NAME}
        autoFocus={autoFocus}
        autoComplete="nickname"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="done"
        aria-invalid={error}
        aria-describedby={`${id}-hint`}
        className={`h-11 min-w-0 flex-1 border-2 px-3 text-lg outline-none focus-visible:ring-2 ${paper ? 'bg-[#f1ead8]/50 font-marker text-2xl text-[#26418f] focus-visible:ring-[#26418f]/50' : 'bg-[#0e100f] text-[#f1ead8] focus-visible:ring-[#c9a227]/60'} ${error ? 'border-[#a8341f]' : paper ? 'border-[#231f17]/70' : 'border-[#6e6a5e]'}`}
      />
      <button type="submit" className={`h-11 shrink-0 px-4 text-base font-semibold transition-colors ${paper ? 'bg-[#231f17] text-[#f1ead8] hover:bg-[#3d3620]' : 'bg-[#c9a227] text-[#1c1a12] hover:bg-[#dab33a]'}`}>Save</button>
      {onCancel && <button type="button" onClick={onCancel} className="h-11 shrink-0 rounded-[2px] border border-[#a9a797]/35 px-3 text-sm text-[#a9a797] transition hover:text-[#f1ead8]">Cancel</button>}
    </div>
    <p id={`${id}-hint`} role={error ? 'alert' : undefined} className={`mt-2 text-sm ${error ? paper ? 'font-semibold text-[#8e2a17]' : 'text-[#e5a48f]' : paper ? 'text-[#231f17]/80' : 'text-[#a9a797]'}`}>{error ? 'Nobody boards without a name. Write one in.' : 'It floats over your head for everyone else. Kept on this device.'}</p>
  </form>
}
