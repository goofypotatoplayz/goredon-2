import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { uiClick } from '@/lib/uiAudio'

/** How long settings has to be held, on the page and on the wrist watch. */
export const SETTINGS_HOLD_MS = 2000

/** Has to be held down to switch on, filling up as it goes. A normal press switches it off again. */
export function HoldButton({ open, onOpen, onClose, className, children }: { open: boolean; onOpen: () => void; onClose: () => void; className: string; children: ReactNode }) {
  const [holding, setHolding] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** The press that opened the menu ends in a click too, and that one must not close it. */
  const spent = useRef(false)

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setHolding(false)
  }
  const begin = () => {
    cancel()
    spent.current = !open
    if (open) return
    uiClick()
    setHolding(true)
    timer.current = setTimeout(() => { cancel(); uiClick(); onOpen() }, SETTINGS_HOLD_MS)
  }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  return <button
    type="button"
    data-own-click
    aria-expanded={open}
    title={open ? undefined : 'Hold for 2 seconds'}
    className={`relative touch-none select-none overflow-hidden ${className}`}
    onPointerDown={event => { if (event.button === 0) begin() }}
    onPointerUp={cancel}
    onPointerLeave={cancel}
    onPointerCancel={cancel}
    onContextMenu={event => event.preventDefault()}
    onKeyDown={event => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      if (event.repeat) event.preventDefault()
      else { if (!open) event.preventDefault(); begin() }
    }}
    onKeyUp={cancel}
    onBlur={cancel}
    onClick={event => {
      if (spent.current) { spent.current = false; return }
      if (open) { uiClick(); onClose() }
      // Screen readers press without a pointer or key, so they cannot hold
      else if (event.detail === 0) { uiClick(); onOpen() }
    }}
  >
    <span aria-hidden className="absolute inset-0 origin-left bg-[var(--screen)]/45" style={{ transform: `scaleX(${holding ? 1 : 0})`, transition: holding ? `transform ${SETTINGS_HOLD_MS}ms linear` : 'transform 150ms ease-out' }} />
    <span className="relative">{children}</span>
  </button>
}
