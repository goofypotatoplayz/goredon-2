import type { NetworkPlayer, VRTransform } from './multiplayer'

/**
 * Where somebody is, twenty times a second, in as few bytes as it can be said in. Everything else about them (their name, their
 * hat, what is left of them) hardly ever changes, so that only goes out when it does, and about once a second in case it was missed.
 *
 * Six numbers to a place and a way round, a millimetre and a hundredth of a degree at a time. Hands nobody is tracking are left out.
 */
type Part = 'head' | 'leftHand' | 'rightHand'
const PARTS: readonly Part[] = ['head', 'leftHand', 'rightHand'], TURNS = 32767
export const WHOLE_EVERY = 900
const put = (view: DataView, from: number, { position, rotation }: VRTransform) => { for (let k = 0; k < 3; k++) view.setFloat32(from + k * 4, position[k], true); for (let k = 0; k < 4; k++) view.setInt16(from + 12 + k * 2, Math.round(Math.max(-1, Math.min(1, rotation[k])) * TURNS), true); return from + 20 }

export function packMove(p: NetworkPlayer): Uint8Array {
  const hands = (p.leftHand.visible ? 1 : 0) | (p.rightHand.visible ? 2 : 0), bytes = new Uint8Array(2 + 20 * (1 + (hands & 1) + (hands >> 1))), view = new DataView(bytes.buffer)
  view.setUint8(0, hands); view.setUint8(1, Math.round(Math.max(0, Math.min(1, p.speaking)) * 255))
  let from = 2; for (const part of PARTS) if (part === 'head' || p[part].visible) from = put(view, from, p[part])
  return bytes
}
/** Moves them there. Anything the wrong length, or not a number, and they stay where they were. */
export function readMove(p: NetworkPlayer, value: unknown): boolean {
  const bytes = value instanceof Uint8Array ? value : value instanceof ArrayBuffer ? new Uint8Array(value) : null; if (!bytes || bytes.length < 22) return false
  const hands = bytes[0] & 3; if (bytes.length !== 2 + 20 * (1 + (hands & 1) + (hands >> 1))) return false
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), read: VRTransform[] = []
  for (let from = 2; from < bytes.length; from += 20) {
    const position = [0, 4, 8].map(k => view.getFloat32(from + k, true)) as VRTransform['position'], rotation = [12, 14, 16, 18].map(k => view.getInt16(from + k, true) / TURNS) as VRTransform['rotation'], long = Math.hypot(...rotation)
    if (position.some(n => !Number.isFinite(n) || Math.abs(n) > 5000) || long < 0.5) return false
    read.push({ position, rotation: rotation.map(n => n / long) as VRTransform['rotation'], visible: true })
  }
  const head = read.shift()!; p.head = { ...head, visible: p.head.visible }
  p.leftHand = hands & 1 ? read.shift()! : { ...head, visible: false }; p.rightHand = hands & 2 ? read.shift()! : { ...head, visible: false }
  p.speaking = bytes[1] / 255; return true
}
const round = (n: number) => Math.round(n * 1e6) / 1e6 || 0, plain = <T extends VRTransform>(t: T): T => ({ ...t, position: t.position.map(round) as VRTransform['position'], rotation: t.rotation.map(round) as VRTransform['rotation'] })
/** Ready to be sent whole. A tilt that has all but finished settling is a number so small that PeerJS reads it back as an enormous one. */
export const steady = (p: NetworkPlayer): NetworkPlayer => ({ ...p, head: plain(p.head), leftHand: plain(p.leftHand), rightHand: plain(p.rightHand) })
/** Everything about them that is not where they are */
export const aboutThem = (p: NetworkPlayer): string => JSON.stringify(p, (key, value: unknown) => key === 'head' || key === 'leftHand' || key === 'rightHand' || key === 'speaking' || key === 'lastSeen' ? undefined : value)
