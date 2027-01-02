import { isFaceId, myFace, readFrames, readLook, type FaceFrames, type FaceLook } from './facePaint'

/**
 * Everybody's painted faces. A face is far too big to send twenty times a second, so players only say which one they are
 * wearing, and whoever has not seen it asks for it once. Whose eyes and whose mouth they have got goes in two letters, every time.
 */
export class FaceBook {
  private pages = new Map<string, { id: string; frames: FaceFrames }>()
  private asked = new Map<string, number>()
  private listeners = new Set<() => void>()
  private wearing: (player: string) => string | undefined
  private looks: (player: string) => string | undefined
  /** The same one twice is the same one, so that nothing gets drawn again for it */
  private made = new Map<string, { page: FaceFrames | null; look: FaceLook }>()
  private me: string
  constructor(me: string, wearing: (player: string) => string | undefined, looks: (player: string) => string | undefined = () => undefined) { this.me = me; this.wearing = wearing; this.looks = looks; myFace.subscribe(() => this.notify()) }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  notify() { this.listeners.forEach(listener => listener()) }
  /** The face to draw on somebody, or null for the plain one */
  of(player: string | null): FaceLook | null {
    if (!player) return null
    if (player === this.me) return myFace.worn()
    const has = this.pages.get(player), page = has && has.id === this.wearing(player) ? has.frames : null, code = this.looks(player), look = readLook(code)
    // Nothing to go on but paint: a game from before there was more than the one face
    if (!look && !page) return null
    const key = `${player} ${code}`, was = this.made.get(key); if (was?.page === page) return was.look
    const made: FaceLook = { eyes: look?.eyes ?? 'og', mouth: !look ? 'drawn' : look.mouth === 'drawn' && !page ? look.eyes : look.mouth, frames: page }
    this.made.set(key, { page, look: made }); return made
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
  forget(player: string) { this.asked.delete(player); this.pages.delete(player); for (const key of this.made.keys()) if (key.startsWith(`${player} `)) this.made.delete(key) }
}
