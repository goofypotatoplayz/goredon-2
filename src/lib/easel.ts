/** Whether the headset's painting board is out. The wrist watch asks for it; the room draws it. */
let out = false
const listeners = new Set<() => void>()
export const easel = {
  get: () => out,
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  set(next: boolean) { if (next === out) return; out = next; listeners.forEach(listener => listener()) },
}
