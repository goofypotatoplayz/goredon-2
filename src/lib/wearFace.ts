import { toast } from 'sonner'
import { faceStudio, myFace, readFrames } from './facePaint'

/** Puts on whatever is on the painting table. Gives false when it cannot be worn. */
export function wearPaintedFace(): boolean {
  const frames = readFrames(faceStudio().frames())
  if (!frames) { toast.error('That is more paint than a face can hold', { description: 'Rub some of the fine detail out of one of the three and try again.' }); return false }
  const kept = myFace.set({ on: true, frames })
  toast('That is your face now.', { description: kept ? 'Everybody in your room can see it.' : 'This browser would not save it, so it only lasts until you leave.' })
  return true
}
