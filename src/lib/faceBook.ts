import { isFaceId, myFace, readFrames, type FaceFrames } from './facePaint'

/**
 * Everybody's painted faces. A face is far too big to send twenty times a second, so players only say which one they are
 * wearing, and whoever has not seen it asks for it once.
 */
export class FaceBook {
  private pages = new Map<string, { id: string; frames: FaceFrames }>()
  private asked = new Map<string, number>()
  private listeners = new Set<() => void>()
  private wearing: (player: string) => string | undefined
  private me: string
  constructor(me: string, wearing: (player: string) => string | undefined) { this.me = me; this.wearing = wearing; myFace.subscribe(() => this.notify()) }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  notify() { this.listeners.forEach(listener => listener()) }
  /** The face to draw on somebody, or null for the plain one */
  of(player: string | null): FaceFrames | null {
    if (!player) return null
    if (player === this.me) return myFace.worn()
    const page = this.pages.get(player)
    return page && page.id === this.wearing(player) ? page.frames : null
  }
  /** Whether to ask for this one: it is new, and nobody asked a moment ago */
  wants(player: string, face: string | undefined, now: number) {
    if (!face || this.pages.get(player)?.id === face || now - (this.asked.get(player) ?? -Infinity) < 3000) return false
    this.asked.set(player, now)
    return true
  }
  receive(player: string, value: unknown) {
    const v = value as { id?: unknown; frames?: unknown } | null | undefined, frames = readFrames(v?.frames)
    if (!frames || !isFaceId(v?.id)) return
    this.pages.set(player, { id: v.id, frames }); this.notify()
  }
  forget(player: string) { this.asked.delete(player); this.pages.delete(player) }
}
