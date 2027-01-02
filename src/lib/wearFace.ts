import { toast } from 'sonner'
import { faceStudio, myFace, readFrames } from './facePaint'

/** Puts on whatever is on the painting table, and keeps it. Gives false when it cannot be worn. */
export function wearPaintedFace(): boolean {
  const { eyes, mouth, frames } = faceStudio().look(), paint = frames && readFrames(frames)
  if (frames && !paint) { toast.error('That is more paint than a face can hold', { description: 'Rub some of the fine detail out and try again.' }); return false }
  const kept = myFace.set({ eyes, mouth, on: !!paint, ...(paint && { frames: paint }) })
  toast('Saved. That is your face now.', { description: kept ? 'Everybody in your room can see it.' : 'This browser would not keep it, so it only lasts until you leave.' })
  return true
}
