import { ClientOnly } from '@tanstack/react-router'
import type { ReactNode } from 'react'

/** The page is drawn once ahead of time, with no browser about. Whatever cannot do without one goes in here, and `fallback` is there until it turns up. */
export function BrowserOnly({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  return <ClientOnly fallback={fallback}>{children}</ClientOnly>
}
