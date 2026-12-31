import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import { callAt, MUTTERS, ROARS } from '@/lib/beastCalls'
import type { Beast } from '@/lib/beasts'
import { from } from '@/lib/gameSounds'
import { seedOf } from '@/lib/loose'
import { mallRun } from '@/lib/mallRun'
import { vrMultiplayer } from '@/lib/multiplayer'

/** Everybody in the sandbox who is a Monster, making the noises that go with it, from wherever they are */
export function BeastCalls({ active }: { active: boolean }) {
  const last = useRef(new Map<string, { n: number; as: Beast }>()), eye = useMemo(() => new Vector3(), []), at = useMemo(() => new Vector3(), [])
  useFrame(({ camera }) => {
    if (!active) return
    camera.getWorldPosition(eye); const now = Date.now(), heard = last.current
    const say = (id: string, as: Beast | null | undefined, x: number, y: number, z: number, own: boolean) => {
      if (!as) { heard.delete(id); return }
      const { n, roar } = callAt(seedOf(id), now), was = heard.get(id); if (was?.n === n && was.as === as) return
      heard.set(id, { n, as }); if (vrMultiplayer.blocked.has(id)) return
      // Turning into one is worth a roar, whatever the clock says
      const loud = own ? 0.45 : Math.max(0, 1 - at.set(x, y, z).distanceTo(eye) / 42) ** 1.3, call = (!was || was.as !== as || roar ? ROARS : MUTTERS)[as]
      if (own) call(loud); else if (loud > 0.03) from({ x, y, z }, () => call(loud))
    }
    say(vrMultiplayer.localId, mallRun.form, eye.x, eye.y, eye.z, true)
    for (const [id, p] of vrMultiplayer.players) if (id !== vrMultiplayer.localId) say(id, p.map === 'sandbox' && !p.hunt?.burst ? p.hunt?.as : null, ...p.head.position, false)
    for (const id of heard.keys()) if (id !== vrMultiplayer.localId && !vrMultiplayer.players.has(id)) heard.delete(id)
  })
  return null
}
